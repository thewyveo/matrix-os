import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function dist2(a, b) { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }

export class PhysicsPhaseTrailsPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "PHYS · phase manifold",
            badge: "CHAOS",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);

        this.ctx = this.canvas.getContext("2d");

        // ✅ fewer trails (less crowded)
        this.trails = Array.from({ length: 3 }, (_, i) => ({
            pts: [],
            phase: Math.random() * 10,
            gain: 0.22 + i * 0.06,
            slip: 0
        }));

        this.headFlash = 0; // only triggered by head coincidence
        this.flashPts = []; // brief rings at coincidence
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // lighter persistence so it doesn't fill up
        c.fillStyle = "rgba(0,0,0,0.22)";
        c.fillRect(0, 0, w, h);

        // background grid (fainter)
        c.strokeStyle = "rgba(0,255,204,0.045)";
        c.lineWidth = 1;
        for (let i = 1; i < 10; i++) {
            c.beginPath(); c.moveTo(i * w / 10, 0); c.lineTo(i * w / 10, h); c.stroke();
            c.beginPath(); c.moveTo(0, i * h / 10); c.lineTo(w, i * h / 10); c.stroke();
        }

        const heads = [];

        for (let i = 0; i < this.trails.length; i++) {
            const tr = this.trails[i];
            tr.phase += dt * (0.78 + i * 0.20);

            // keep points shorter
            const maxLen = 420;
            const a =
                Math.sin(t * (1.00 + i * 0.13) + tr.phase) +
                0.35 * Math.sin(t * (2.35 + i * 0.18) + 1.3) +
                0.20 * Math.sin(t * (4.20 + i * 0.10));

            const b =
                Math.cos(t * (0.88 + i * 0.11) - tr.phase * 0.7) +
                0.35 * Math.sin(t * (2.05 + i * 0.16) + 1.9) +
                0.18 * Math.cos(t * (3.70 + i * 0.12));

            const ang = 0.26 * Math.sin(t * 0.42);
            const x0 = a * (0.90 - 0.10 * i);
            const y0 = b * (0.90 - 0.10 * i);
            const xr = x0 * Math.cos(ang) - y0 * Math.sin(ang);
            const yr = x0 * Math.sin(ang) + y0 * Math.cos(ang);

            const x = (0.5 + tr.gain * xr) * w;
            const y = (0.5 + tr.gain * yr) * h;

            tr.pts.push({ x, y });
            if (tr.pts.length > maxLen) tr.pts.shift();

            // draw (no constant flare)
            c.strokeStyle = `rgba(0,255,204,${0.10 + 0.05 * i})`;
            c.lineWidth = 5;
            c.beginPath();
            for (let k = 0; k < tr.pts.length; k++) {
                const p = tr.pts[k];
                if (k === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
            }
            c.stroke();

            c.strokeStyle = `rgba(0,255,204,${0.22 + 0.06 * i})`;
            c.lineWidth = 1.6;
            c.beginPath();
            for (let k = 0; k < tr.pts.length; k++) {
                const p = tr.pts[k];
                if (k === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
            }
            c.stroke();

            // head marker
            c.fillStyle = "rgba(0,255,204,0.55)";
            c.beginPath(); c.arc(x, y, 2.8, 0, Math.PI * 2); c.fill();

            heads.push({ x, y });
        }

        // ✅ head coincidence triggers strong pulse ONLY then
        const thr2 = Math.pow(Math.min(w, h) * 0.018, 2);
        let coincident = false;
        for (let i = 0; i < heads.length; i++) {
            for (let j = i + 1; j < heads.length; j++) {
                if (dist2(heads[i], heads[j]) < thr2) {
                    coincident = true;
                    const mx = (heads[i].x + heads[j].x) / 2;
                    const my = (heads[i].y + heads[j].y) / 2;
                    this.flashPts.push({ x: mx, y: my, a: 1.0 });
                }
            }
        }

        if (coincident) this.headFlash = 1.0;
        this.headFlash = Math.max(0, this.headFlash - dt * 2.8);

        // draw pulse overlay only if coincident recently
        if (this.headFlash > 0) {
            const p = this.headFlash;
            c.strokeStyle = `rgba(0,255,204,${0.35 * p})`;
            c.lineWidth = 2.5;
            c.beginPath();
            c.arc(w / 2, h / 2, (0.18 + 0.10 * (1 - p)) * Math.min(w, h), 0, Math.PI * 2);
            c.stroke();
        }

        for (const f of this.flashPts) {
            const rr = (10 + 34 * (1 - f.a)) * (0.7 + 0.6 * Math.sin(t * 7.0));
            c.strokeStyle = `rgba(0,255,204,${0.34 * f.a})`;
            c.lineWidth = 2;
            c.beginPath(); c.arc(f.x, f.y, rr, 0, Math.PI * 2); c.stroke();
            f.a -= dt * 2.2;
        }
        this.flashPts = this.flashPts.filter(f => f.a > 0);

        this.badgeEl.textContent = this.headFlash > 0.2 ? "CHAOS · COINCIDE" : "CHAOS";
    }
}
