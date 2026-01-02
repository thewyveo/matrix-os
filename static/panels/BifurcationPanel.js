import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class BifurcationPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "CHAOS · param sweep",
            badge: "λ",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        // offscreen accumulation buffer
        this.off = document.createElement("canvas");
        this.offCtx = this.off.getContext("2d");

        this.lambda = 2.9 + Math.random() * 0.9; // 2.9..3.8
        this.dir = 1;
        this.x = Math.random();
        this.stable = 0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;

        const ow = Math.max(320, Math.floor(W));
        const oh = Math.max(200, Math.floor(H));
        if (this.off.width !== ow || this.off.height !== oh) {
            this.off.width = ow; this.off.height = oh;
            this.offCtx.fillStyle = "rgba(0,0,0,1)";
            this.offCtx.fillRect(0, 0, ow, oh);
        }

        const oc = this.offCtx;

        // ✅ LESS fade so trails persist + look brighter
        oc.fillStyle = "rgba(0,0,0,0.028)";
        oc.fillRect(0, 0, ow, oh);

        // scroll left by 1 px
        const img = oc.getImageData(1, 0, ow - 1, oh);
        oc.putImageData(img, 0, 0);
        oc.fillStyle = "rgba(0,0,0,1)";
        oc.fillRect(ow - 1, 0, 1, oh);

        // sweep lambda
        const speed = dt * 0.32; // a bit faster scan feels better visually
        this.lambda += this.dir * speed;
        if (this.lambda > 3.98) { this.lambda = 3.98; this.dir = -1; }
        if (this.lambda < 2.85) { this.lambda = 2.85; this.dir = +1; }

        const r = this.lambda;
        let x = this.x;

        // burn-in
        for (let i = 0; i < 36; i++) x = r * x * (1 - x);

        // plot K samples on right edge (bright core + halo)
        let stableHits = 0;
        const K = 88;

        for (let i = 0; i < K; i++) {
            x = r * x * (1 - x);

            const x2 = r * x * (1 - x);
            if (Math.abs(x2 - x) < 0.0015) stableHits++;

            const yy = (1 - x) * (oh - 1);

            // ✅ BRIGHTER alpha ramp
            const a = 0.22 + 0.50 * (i / K);     // 0.22..0.72
            const a2 = 0.10 + 0.22 * (i / K);    // halo

            // halo (slightly bigger)
            oc.fillStyle = `rgba(0,255,204,${a2})`;
            oc.fillRect(ow - 1, yy - 1, 1, 3);

            // core pixel
            oc.fillStyle = `rgba(0,255,204,${a})`;
            oc.fillRect(ow - 1, yy, 1, 1);

            // occasional “spark” for chaotic regions
            if (i > K * 0.65 && Math.random() < 0.08) {
                oc.fillStyle = "rgba(0,255,204,0.65)";
                oc.fillRect(ow - 1, yy, 2, 1);
            }
        }

        this.x = x;

        const stab = clamp01(stableHits / (K * 0.65));
        this.stable = 0.9 * this.stable + 0.1 * stab;

        // draw main
        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.012)";
        const off = Math.floor((t * 52) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // frame
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // blit plot
        c.imageSmoothingEnabled = true;
        c.drawImage(this.off, x0, y0, W, H);

        // stabilized orbit flash
        const flash = (this.stable > 0.6) ? (0.5 + 0.5 * Math.sin(t * 10)) : 0;
        if (flash > 0.75) {
            c.strokeStyle = "rgba(0,255,204,0.26)";
            c.lineWidth = 3;
            c.strokeRect(x0 + 10, y0 + 10, W - 20, H - 20);
        }

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`λ ${this.lambda.toFixed(3)}`, x0 + 8, 16);
        c.fillText(`stable ${(this.stable * 100).toFixed(0)}%`, x0 + 140, 16);
        c.fillText(`bifurcation scan`, x0 + 300, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.stable > 0.65 && blink > 0.35) ? "STABLE" : "λ";
    }
}
