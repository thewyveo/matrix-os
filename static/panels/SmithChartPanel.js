import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

export class SmithChartPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "RF · smith chart (Γ-plane)",
            badge: "S11",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.trace = [];
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        const cx = w / 2, cy = h / 2;
        const R = Math.min(w, h) * 0.40;

        // ✅ stronger outer circle
        c.strokeStyle = "rgba(0,255,204,0.32)";
        c.lineWidth = 2.4;
        c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();

        // resistance circles
        c.strokeStyle = "rgba(0,255,204,0.16)";
        c.lineWidth = 1.3;
        const rs = [0, 0.2, 0.5, 1, 2, 5];
        for (const r of rs) {
            const ccx = (r / (r + 1)) * R + cx;
            const rr = (1 / (r + 1)) * R;
            c.beginPath(); c.arc(ccx, cy, rr, 0, Math.PI * 2); c.stroke();
        }

        // reactance arcs
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 1.2;
        const xs = [0.2, 0.5, 1, 2, 5];
        for (const x of xs) {
            const ccx = cx + R;
            const ccyP = cy - (R / x);
            const rad = Math.abs(R / x);
            c.beginPath(); c.arc(ccx, ccyP, rad, Math.PI * 0.55, Math.PI * 1.45); c.stroke();

            const ccyN = cy + (R / x);
            c.beginPath(); c.arc(ccx, ccyN, rad, Math.PI * 0.55, Math.PI * 1.45); c.stroke();
        }

        const gR = 0.55 * Math.sin(t * 0.85) + 0.22 * Math.sin(t * 2.6 + 0.8);
        const gI = 0.55 * Math.cos(t * 0.78) + 0.18 * Math.sin(t * 3.1 + 1.7);
        const mag = Math.hypot(gR, gI);
        const scale = mag > 0.98 ? (0.98 / mag) : 1;
        const GR = gR * scale, GI = gI * scale;

        const px = cx + GR * R;
        const py = cy - GI * R;

        this.trace.push({ x: px, y: py });
        if (this.trace.length > 240) this.trace.shift();

        const draw = (alpha, lw) => {
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = lw;
            c.beginPath();
            for (let i = 0; i < this.trace.length; i++) {
                const p = this.trace[i];
                if (i === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
            }
            c.stroke();
        };
        draw(0.12, 8);
        draw(0.26, 3);
        draw(0.58, 1.6);

        const pulse = 0.5 + 0.5 * Math.sin(t * 6.0);
        c.fillStyle = `rgba(0,255,204,${0.55 + 0.35 * pulse})`;
        c.beginPath(); c.arc(px, py, 3.0 + 2.0 * pulse, 0, Math.PI * 2); c.fill();

        this.badgeEl.textContent = `S11 |Γ|=${Math.hypot(GR, GI).toFixed(2)}`;
    }
}
