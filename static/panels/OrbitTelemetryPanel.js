import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class OrbitTelemetryPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "ORB · telemetry/attitude",
            badge: "AOCS",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.hist = new Float32Array(240);
        this.hist2 = new Float32Array(240);
        this.hist3 = new Float32Array(240);
        this.p = 0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;
        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;

        c.fillStyle = "rgba(0,0,0,0.55)";
        c.fillRect(0, 0, w, h);

        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // update series (ring buffer)
        const n = this.hist.length;
        const i = this.p++ % n;

        const yaw = 0.5 + 0.42 * Math.sin(t * 0.8) + 0.06 * Math.sin(t * 6.2);
        const pitch = 0.5 + 0.35 * Math.sin(t * 0.6 + 1.2) + 0.07 * Math.cos(t * 5.1);
        const roll = 0.5 + 0.30 * Math.sin(t * 0.9 + 2.2) + 0.10 * Math.sin(t * 3.8 + 0.4);

        this.hist[i] = clamp01(yaw);
        this.hist2[i] = clamp01(pitch);
        this.hist3[i] = clamp01(roll);

        // draw axis grid (minimal)
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1;
        for (let k = 1; k < 5; k++) {
            const yy = y0 + (H * k / 5);
            c.beginPath(); c.moveTo(x0 + 8, yy); c.lineTo(x0 + W - 8, yy); c.stroke();
        }

        // draw 3 overlaid lines
        const drawLine = (arr, alpha) => {
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = 2;
            c.beginPath();
            for (let k = 0; k < n; k++) {
                const idx = (i + 1 + k) % n;
                const v = arr[idx];
                const xx = x0 + (k / (n - 1)) * W;
                const yy = y0 + (1 - v) * H;
                if (k === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
            }
            c.stroke();
        };

        drawLine(this.hist, 0.28);
        drawLine(this.hist2, 0.18);
        drawLine(this.hist3, 0.12);

        // attitude indicator (little horizon)
        const cx = x0 + W * 0.78;
        const cy = y0 + H * 0.28;
        const r = Math.min(W, H) * 0.18;

        c.fillStyle = "rgba(0,255,204,0.03)";
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
        c.strokeStyle = "rgba(0,255,204,0.16)";
        c.lineWidth = 2;
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();

        const a = (yaw - 0.5) * 1.8;
        c.save();
        c.translate(cx, cy);
        c.rotate(a);

        c.strokeStyle = "rgba(0,255,204,0.22)";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-r * 0.9, 0);
        c.lineTo(r * 0.9, 0);
        c.stroke();

        c.strokeStyle = "rgba(0,255,204,0.12)";
        for (let k = 1; k <= 3; k++) {
            const yy = k * r * 0.22;
            c.beginPath(); c.moveTo(-r * 0.55, yy); c.lineTo(r * 0.55, yy); c.stroke();
            c.beginPath(); c.moveTo(-r * 0.55, -yy); c.lineTo(r * 0.55, -yy); c.stroke();
        }
        c.restore();

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`yaw ${(yaw * 180 - 90).toFixed(1)}°`, x0 + 8, 16);
        c.fillText(`pit ${(pitch * 140 - 70).toFixed(1)}°`, x0 + 130, 16);
        c.fillText(`rol ${(roll * 140 - 70).toFixed(1)}°`, x0 + 250, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 9);
        this.badgeEl.textContent = blink > 0.2 ? "AOCS" : "HOLD";
    }
}
