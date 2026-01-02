import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class AntennaPatternPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "RF · beamform",
            badge: "STEER",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.theta = Math.random() * Math.PI * 2;
        this.target = Math.random() * Math.PI * 2;
        this.lock = 0.4 + Math.random() * 0.4;
        this.beamIdx = Math.floor(Math.random() * 64);
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        c.fillStyle = "rgba(0,255,204,0.014)";
        const off = Math.floor((t * 50) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // steering dynamics
        const steerSpeed = 0.55 + 0.25 * Math.sin(t * 0.2);
        this.theta += dt * steerSpeed;
        if (this.theta > Math.PI * 2) this.theta -= Math.PI * 2;

        // target meanders
        this.target += dt * (0.18 * Math.sin(t * 0.33) + 0.08 * Math.cos(t * 0.9));
        this.lock = clamp01(lerp(this.lock, 0.25 + 0.75 * (0.5 + 0.5 * Math.cos(this.theta - this.target)), 1 - Math.pow(0.001, dt)));

        // occasionally switch beam index
        if ((Math.sin(t * 0.35) + Math.sin(t * 0.11 + 2)) > 1.75 && Math.random() < 0.04) {
            this.beamIdx = (this.beamIdx + 1 + Math.floor(Math.random() * 5)) % 128;
        }

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        const cx = x0 + W / 2, cy = y0 + H / 2;
        const R = Math.min(W, H) * 0.40;

        // rings
        c.strokeStyle = "rgba(0,255,204,0.07)";
        c.lineWidth = 2;
        for (let k = 1; k <= 4; k++) {
            c.beginPath(); c.arc(cx, cy, R * (k / 4), 0, Math.PI * 2); c.stroke();
        }
        // cross axes
        c.strokeStyle = "rgba(0,255,204,0.09)";
        c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke();
        c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();

        // radiation pattern curve (mainlobe + sidelobes + nulls)
        const m = this.theta;
        c.strokeStyle = `rgba(0,255,204,${0.10 + 0.18 * (0.5 + 0.5 * Math.sin(t * 3.0))})`;
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i <= 360; i++) {
            const a = (i / 360) * Math.PI * 2;
            // directional gain model
            const d = Math.cos(a - m);
            let g = Math.max(0, d);
            g = Math.pow(g, 6.0);                       // narrow mainlobe
            g += 0.12 * Math.pow(Math.max(0, Math.cos(3 * (a - m))), 10);  // sidelobes
            g *= (0.75 + 0.25 * Math.sin(t * 0.7 + a * 2));   // shimmer
            g = clamp01(g);

            const rr = R * (0.18 + 0.82 * g);
            const px = cx + Math.cos(a) * rr;
            const py = cy + Math.sin(a) * rr;

            if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath();
        c.stroke();

        // beam direction line
        c.strokeStyle = `rgba(0,255,204,${0.16 + 0.22 * this.lock})`;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(m) * R * 0.98, cy + Math.sin(m) * R * 0.98);
        c.stroke();

        // target marker with fade lock
        const tx = cx + Math.cos(this.target) * R * 0.88;
        const ty = cy + Math.sin(this.target) * R * 0.88;
        c.fillStyle = `rgba(0,255,204,${0.10 + 0.35 * this.lock})`;
        c.beginPath(); c.arc(tx, ty, 4, 0, Math.PI * 2); c.fill();
        c.fillStyle = `rgba(0,255,204,${0.03 + 0.08 * this.lock})`;
        c.beginPath(); c.arc(tx, ty, 18, 0, Math.PI * 2); c.fill();

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`beam ${String(this.beamIdx).padStart(3, "0")}`, x0 + 8, 16);
        c.fillText(`steer ${(m / Math.PI * 180).toFixed(0)}°`, x0 + 120, 16);
        c.fillText(`lock ${(this.lock * 100).toFixed(0)}%`, x0 + 260, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.lock < 0.35 && blink > 0.35) ? "SEARCH" : "STEER";
    }
}
