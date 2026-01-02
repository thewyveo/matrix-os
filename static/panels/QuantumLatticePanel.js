import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class QuantumLatticePanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "Q · lattice / interference",
            badge: "Ψ",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.ph = Math.random() * 10;
        this.hot = 0;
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

        // stochastic flashes
        if (Math.random() < dt * 0.18) this.hot = 1.0;
        this.hot *= Math.pow(0.90, dt * 60);

        const nx = 34, ny = 26;
        const cw = W / nx, ch = H / ny;

        const f1x = 0.22 + 0.06 * Math.sin(t * 0.3);
        const f1y = 0.60 + 0.08 * Math.cos(t * 0.24);
        const f2x = 0.78 + 0.06 * Math.cos(t * 0.28);
        const f2y = 0.42 + 0.08 * Math.sin(t * 0.22);

        for (let j = 0; j < ny; j++) {
            for (let i = 0; i < nx; i++) {
                const u = (i + 0.5) / nx;
                const v = (j + 0.5) / ny;

                const d1 = Math.hypot(u - f1x, v - f1y);
                const d2 = Math.hypot(u - f2x, v - f2y);

                // interference
                const k = 22.0;
                const phase = k * (d1 - d2) + t * 1.2;
                let amp = 0.5 + 0.5 * Math.cos(phase);

                // lattice modulation
                amp *= 0.75 + 0.25 * Math.cos((u * 10 + t * 0.2)) * Math.cos((v * 10 - t * 0.18));

                // add rare spark
                if (this.hot > 0.4) amp += 0.25 * Math.exp(-((u - 0.5) ** 2 + (v - 0.5) ** 2) / 0.08);

                amp = clamp01(amp);

                const a = 0.02 + 0.24 * amp + 0.10 * this.hot * amp;
                if (a < 0.03) continue;

                c.fillStyle = `rgba(0,255,204,${a})`;
                c.fillRect(x0 + i * cw, y0 + j * ch, cw + 0.6, ch + 0.6);
            }
        }

        // focal markers
        c.strokeStyle = "rgba(0,255,204,0.20)";
        c.lineWidth = 2;
        c.beginPath(); c.arc(x0 + f1x * W, y0 + f1y * H, 10, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(x0 + f2x * W, y0 + f2y * H, 10, 0, Math.PI * 2); c.stroke();

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`k=22  Δφ live`, x0 + 8, 16);
        c.fillText(`nodes ${nx}×${ny}`, x0 + 150, 16);
        c.fillText(`spark ${(this.hot * 100).toFixed(0)}%`, x0 + 280, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.hot > 0.35 && blink > 0.3) ? "Ψ BURST" : "Ψ";
    }
}
