import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class LCSFieldPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "FLUID · lcs field",
            badge: "RIDGE",
            spanX, spanY
        });

        this.root = root;
        this.root.classList.add("no-scanlines");
        this.root.classList.add("panel-lcs");
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);

        this.ctx = this.canvas.getContext("2d");

        // Offscreen buffer (will be kept 1:1 with plot size)
        this.off = document.createElement("canvas");
        this.offCtx = this.off.getContext("2d");

        // Particles
        this.P = [];
        const N = 1800;
        for (let i = 0; i < N; i++) {
            this.P.push({
                x: Math.random(),
                y: Math.random(),
                life: Math.random() * 1.0,
                s: 0.6 + Math.random() * 1.4,
                a: 0.06 + Math.random() * 0.10
            });
        }

        this.ridge = 0;
    }

    field(x, y, t) {
        const cx1 = 0.35 + 0.05 * Math.sin(t * 0.17);
        const cy1 = 0.55 + 0.06 * Math.cos(t * 0.13);
        const cx2 = 0.70 + 0.06 * Math.cos(t * 0.11);
        const cy2 = 0.35 + 0.05 * Math.sin(t * 0.15);

        const dx1 = x - cx1, dy1 = y - cy1;
        const dx2 = x - cx2, dy2 = y - cy2;

        const r1 = dx1 * dx1 + dy1 * dy1 + 0.0009;
        const r2 = dx2 * dx2 + dy2 * dy2 + 0.0009;

        let vx = (-dy1) / r1 * 0.010 + (dy2) / r2 * 0.008;
        let vy = (dx1) / r1 * 0.010 + (-dx2) / r2 * 0.008;

        vx += 0.008 * Math.sin((y * 6.0) + t * 0.5) + 0.006 * Math.cos((x * 5.0) - t * 0.4);
        vy += 0.007 * Math.cos((x * 6.0) + t * 0.45) - 0.006 * Math.sin((y * 5.5) - t * 0.35);

        return { vx, vy };
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // Visible plot rect
        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;

        // ✅ Make offscreen buffer EXACTLY the plot size (no scaling artifacts)
        const ow = Math.max(1, Math.floor(W));
        const oh = Math.max(1, Math.floor(H));
        if (this.off.width !== ow || this.off.height !== oh) {
            this.off.width = ow;
            this.off.height = oh;
            this.offCtx.fillStyle = "rgba(0,0,0,1)";
            this.offCtx.fillRect(0, 0, ow, oh);
        }

        const oc = this.offCtx;

        // Fade accumulation buffer (slightly stronger to prevent band build-up)
        oc.globalCompositeOperation = "source-over";
        oc.fillStyle = "rgba(0,0,0,0.09)";
        oc.fillRect(0, 0, ow, oh);

        // Advect + draw
        const steps = 2;
        let ridgeScore = 0;

        for (const p of this.P) {
            for (let s = 0; s < steps; s++) {
                const f = this.field(p.x, p.y, t);
                const sp = p.s * dt * 0.55;

                const ox = p.x, oy = p.y;
                p.x += f.vx * sp;
                p.y += f.vy * sp;

                // Wrap
                if (p.x < 0) p.x += 1; if (p.x > 1) p.x -= 1;
                if (p.y < 0) p.y += 1; if (p.y > 1) p.y -= 1;

                const x1 = ox * ow, y1 = oy * oh;
                const x2 = p.x * ow, y2 = p.y * oh;

                const v = Math.hypot(f.vx, f.vy);
                ridgeScore += v;

                const a = p.a * (0.35 + 22 * v);
                oc.strokeStyle = `rgba(0,255,204,${clamp01(a)})`;
                oc.lineWidth = 1;
                oc.beginPath();
                oc.moveTo(x1, y1);
                oc.lineTo(x2, y2);
                oc.stroke();
            }

            p.life -= dt * 0.08;
            if (p.life <= 0) {
                p.life = 0.6 + Math.random() * 1.2;
                p.x = Math.random();
                p.y = Math.random();
                p.s = 0.6 + Math.random() * 1.6;
                p.a = 0.06 + Math.random() * 0.12;
            }
        }

        this.ridge = 0.92 * this.ridge + 0.08 * clamp01(ridgeScore / (this.P.length * 0.03));

        // Main background
        c.globalCompositeOperation = "source-over";
        c.fillStyle = "rgba(0,0,0,0.55)";
        c.fillRect(0, 0, w, h);

        // Outer frame
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // ✅ Blit without smoothing (removes banding/striping)
        c.globalAlpha = 1.0;
        c.imageSmoothingEnabled = false;
        c.drawImage(this.off, (x0 | 0), (y0 | 0), (W | 0), (H | 0));

        // Subtle inner glow frame
        c.strokeStyle = "rgba(0,255,204,0.08)";
        c.lineWidth = 2;
        c.strokeRect(x0 + 6, y0 + 6, W - 12, H - 12);

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`ridge ${(this.ridge * 100).toFixed(0)}%`, x0 + 8, 16);
        c.fillText(`advect ${this.P.length}`, x0 + 140, 16);
        c.fillText(`sep-lines active`, x0 + 260, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.ridge > 0.72 && blink > 0.3) ? "ACTIVE" : "RIDGE";
    }
}
