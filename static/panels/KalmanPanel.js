import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class KalmanPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "EST · kalman",
            badge: "NOM",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.N = 140;
        this.res = new Float32Array(this.N);
        for (let i = 0; i < this.N; i++) this.res[i] = 0;

        this.covA = 0.22;        // covariance scale
        this.innov = 0.30;       // innovation norm
        this.bias = 0.0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        c.fillStyle = "rgba(0,255,204,0.014)";
        const off = Math.floor((t * 55) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // synth residual bursts (spikes)
        const spike = (Math.sin(t * 1.1) + Math.sin(t * 0.47 + 1.7) + Math.sin(t * 0.23 + 0.2));
        const burst = spike > 2.4 ? 1 : 0;
        const e = (Math.random() - 0.5) * 0.15 + (burst ? (Math.random() * 1.3) : 0);

        // shift + insert
        for (let i = 0; i < this.N - 1; i++) this.res[i] = this.res[i + 1] * 0.985;
        this.res[this.N - 1] = clamp01(0.5 + e);

        // innovation norm and covariance ellipse size
        this.innov = lerp(this.innov, clamp01(0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.55)) + (burst ? 0.35 : 0)), 1 - Math.pow(0.001, dt));
        this.covA = lerp(this.covA, clamp01(0.12 + 0.45 * (1 - this.innov) + 0.08 * Math.sin(t * 0.9)), 1 - Math.pow(0.001, dt));
        this.bias = lerp(this.bias, 0.15 * Math.sin(t * 0.22), 1 - Math.pow(0.001, dt));

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // split: left residual time-series, right covariance ellipse
        const mid = x0 + W * 0.62;
        c.strokeStyle = "rgba(0,255,204,0.08)";
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(mid, y0); c.lineTo(mid, y0 + H); c.stroke();

        // residual plot area
        const rx0 = x0 + 8, ry0 = y0 + 8, rW = (mid - x0) - 16, rH = H - 16;
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1;
        for (let i = 1; i < 6; i++) {
            const yy = ry0 + rH * i / 6;
            c.beginPath(); c.moveTo(rx0, yy); c.lineTo(rx0 + rW, yy); c.stroke();
        }

        c.strokeStyle = "rgba(0,255,204,0.20)";
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i < this.N; i++) {
            const px = rx0 + (rW * i / (this.N - 1));
            const v = this.res[i];
            const py = ry0 + (1 - v) * rH;
            if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();

        // spikes highlight
        const last = this.res[this.N - 1];
        const px = rx0 + rW;
        const py = ry0 + (1 - last) * rH;
        c.fillStyle = `rgba(0,255,204,${0.25 + 0.35 * (burst ? 1 : 0)})`;
        c.beginPath(); c.arc(px, py, 3, 0, Math.PI * 2); c.fill();

        // covariance ellipse (right side)
        const ex0 = mid + 8;
        const eW = (x0 + W) - ex0 - 8;
        const eCx = ex0 + eW / 2;
        const eCy = y0 + H / 2;
        const R = Math.min(eW, H) * 0.34;

        // axes
        c.strokeStyle = "rgba(0,255,204,0.08)";
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(eCx - R * 1.1, eCy); c.lineTo(eCx + R * 1.1, eCy); c.stroke();
        c.beginPath(); c.moveTo(eCx, eCy - R * 1.1); c.lineTo(eCx, eCy + R * 1.1); c.stroke();

        // ellipse changes with covariance + innovation
        const ang = t * 0.22 + this.bias;
        const a = R * (0.55 + 0.85 * this.covA);
        const b = R * (0.22 + 0.55 * (1 - this.innov));
        const glow = 0.10 + 0.24 * (0.5 + 0.5 * Math.sin(t * 3.2));

        c.fillStyle = `rgba(0,255,204,${0.03 + 0.05 * glow})`;
        c.beginPath();
        c.ellipse(eCx, eCy, a * 1.2, b * 1.2, ang, 0, Math.PI * 2);
        c.fill();

        c.strokeStyle = `rgba(0,255,204,${0.14 + glow})`;
        c.lineWidth = 3;
        c.beginPath();
        c.ellipse(eCx, eCy, a, b, ang, 0, Math.PI * 2);
        c.stroke();

        // state point moves inside ellipse
        const sx = eCx + Math.cos(t * 0.9 + 1.2) * a * 0.35;
        const sy = eCy + Math.sin(t * 0.8 + 0.2) * b * 0.35;
        c.fillStyle = `rgba(0,255,204,${0.25 + 0.25 * (0.5 + 0.5 * Math.sin(t * 6))})`;
        c.beginPath(); c.arc(sx, sy, 3, 0, Math.PI * 2); c.fill();

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`innov ${(this.innov * 100).toFixed(0)}%`, x0 + 8, 16);
        c.fillText(`cov ${(this.covA * 100).toFixed(0)}%`, x0 + 140, 16);
        c.fillText(`resid ${(last * 100).toFixed(0)}`, x0 + 260, 16);

        const warn = (burst && last > 0.75) || (this.innov > 0.78);
        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = warn ? (blink > 0.35 ? "WARN" : "NOM") : "NOM";
    }
}
