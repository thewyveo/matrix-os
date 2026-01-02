import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

export class PhysicsRelativityLensPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "PHYS · spacetime lens",
            badge: "GR",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);

        // ✅ info text overlay
        this.info = document.createElement("div");
        this.info.style.position = "absolute";
        this.info.style.left = "10px";
        this.info.style.bottom = "8px";
        this.info.style.font = "11px monospace";
        this.info.style.color = "rgba(0,255,204,0.65)";
        this.info.style.pointerEvents = "none";
        this.info.style.whiteSpace = "pre";
        this.info.textContent = "ANOMALIES: ARCS · RINGS · LENSING";

        content.appendChild(this.info);

        grid.appendChild(root);

        this.ctx = this.canvas.getContext("2d");

        this.stars = Array.from({ length: 220 }, () => ({
            x: Math.random(),
            y: Math.random(),
            b: 0.25 + Math.random() * 0.75,
            tw: Math.random() * 6
        }));

        this.rings = [];
        this.flash = 0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        const cx = w * 0.5 + Math.sin(t * 0.45) * w * 0.10;
        const cy = h * 0.5 + Math.cos(t * 0.40) * h * 0.08;

        const L = 0.95 + 0.45 * Math.sin(t * 0.55) + 0.12 * Math.sin(t * 2.2);

        if (Math.random() < dt * 0.18) {
            this.rings.push({
                x: cx + (Math.random() - 0.5) * w * 0.25,
                y: cy + (Math.random() - 0.5) * h * 0.25,
                r: 8,
                a: 1.0,
                vr: 140 + Math.random() * 220
            });
            this.flash = Math.min(1.0, this.flash + 0.6);
        }
        this.flash = Math.max(0, this.flash - dt * 1.8);

        c.strokeStyle = `rgba(0,255,204,${0.11 + this.flash * 0.08})`;
        c.lineWidth = 1;

        const step = Math.max(16, Math.floor(Math.min(w, h) / 15));
        const warpK = (L * 17000);

        const warp = (x, y) => {
            const dx = x - cx, dy = y - cy;
            const r2 = dx * dx + dy * dy + 1400;
            const s = warpK / r2;
            const twist = 0.0012 * Math.sin(t * 0.8);
            const wx = x + dx * s * 0.002 + (-dy) * twist * (1 + 9000 / r2);
            const wy = y + dy * s * 0.002 + (dx) * twist * (1 + 9000 / r2);
            return { wx, wy };
        };

        for (let y = 0; y <= h; y += step) {
            c.beginPath();
            for (let x = 0; x <= w; x += 10) {
                const { wx, wy } = warp(x, y);
                if (x === 0) c.moveTo(wx, wy); else c.lineTo(wx, wy);
            }
            c.stroke();
        }

        for (let x = 0; x <= w; x += step) {
            c.beginPath();
            for (let y = 0; y <= h; y += 10) {
                const { wx, wy } = warp(x, y);
                if (y === 0) c.moveTo(wx, wy); else c.lineTo(wx, wy);
            }
            c.stroke();
        }

        for (const s of this.stars) {
            s.tw += dt * (0.5 + s.b * 1.5);
            const px = s.x * w, py = s.y * h;
            const { wx, wy } = warp(px, py);

            const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.tw));
            const a = (0.04 + 0.14 * s.b) * twinkle * (1 + this.flash * 0.6);

            c.fillStyle = `rgba(0,255,204,${a})`;
            c.beginPath();
            c.arc(wx, wy, 0.6 + 1.4 * s.b, 0, Math.PI * 2);
            c.fill();
        }

        const ring = Math.min(w, h) * (0.18 + 0.03 * Math.sin(t * 1.2));
        c.strokeStyle = `rgba(0,255,204,${0.30 + this.flash * 0.20})`;
        c.lineWidth = 2.2;
        c.beginPath(); c.arc(cx, cy, ring, 0, Math.PI * 2); c.stroke();

        c.strokeStyle = `rgba(0,255,204,${0.10 + this.flash * 0.12})`;
        c.lineWidth = 1.4;
        c.beginPath(); c.arc(cx, cy, ring * 1.28, 0, Math.PI * 2); c.stroke();

        const scan = (t * 0.42) % 1;
        c.strokeStyle = `rgba(0,255,204,${0.06 + 0.08 * Math.sin(t * 2.2)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, scan * h);
        c.lineTo(w, scan * h);
        c.stroke();

        for (const r of this.rings) {
            r.r += r.vr * dt;
            r.a -= dt * 0.9;
            c.strokeStyle = `rgba(0,255,204,${0.22 * r.a})`;
            c.lineWidth = 2;
            c.beginPath();
            c.arc(r.x, r.y, r.r, 0, Math.PI * 2);
            c.stroke();
        }
        this.rings = this.rings.filter(r => r.a > 0);

        c.fillStyle = `rgba(0,255,204,${0.55 + this.flash * 0.25})`;
        c.beginPath();
        c.arc(cx, cy, 6.0, 0, Math.PI * 2);
        c.fill();

        this.badgeEl.textContent = `GR ${L.toFixed(2)}${this.flash > 0.25 ? " · EVT" : ""}`;
    }
}
