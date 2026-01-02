import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class SigintSpectrogramPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "SIG · audio decode",
            badge: "LOCK",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        // internal low-res buffer (FAST)
        this.bufW = 260;     // columns
        this.bufH = 120;     // bins
        this.img = new ImageData(this.bufW, this.bufH);
        this.data = this.img.data; // Uint8ClampedArray

        // state
        this.lock = 0.6 + Math.random() * 0.3;
        this.snr = 14 + Math.random() * 10;
        this.form1 = 0.22;
        this.form2 = 0.48;
        this.form3 = 0.72;

        // small helper canvas to blit
        this.off = document.createElement("canvas");
        this.off.width = this.bufW;
        this.off.height = this.bufH;
        this.offCtx = this.off.getContext("2d", { willReadFrequently: false });

        // init to black
        for (let i = 0; i < this.data.length; i += 4) {
            this.data[i] = 0; this.data[i + 1] = 0; this.data[i + 2] = 0; this.data[i + 3] = 255;
        }
    }

    _setPixel(x, y, r, g, b, a) {
        const i = (y * this.bufW + x) * 4;
        this.data[i] = r; this.data[i + 1] = g; this.data[i + 2] = b; this.data[i + 3] = a;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // background + scanlines (cheap)
        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);
        c.fillStyle = "rgba(0,255,204,0.014)";
        const off = Math.floor((t * 55) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // update signal stats
        const n = () => (Math.random() - 0.5);
        this.lock = clamp01(this.lock + n() * 0.18 * dt + (0.70 + 0.20 * Math.sin(t * 0.22) - this.lock) * 0.06 * dt);
        this.snr = lerp(this.snr, 10 + 22 * this.lock + 3 * Math.sin(t * 0.7), 1 - Math.pow(0.001, dt));

        this.form1 = clamp01(this.form1 + 0.02 * Math.sin(t * 0.35) * dt);
        this.form2 = clamp01(this.form2 + 0.03 * Math.sin(t * 0.29 + 1.2) * dt);
        this.form3 = clamp01(this.form3 + 0.03 * Math.sin(t * 0.24 + 2.4) * dt);

        // ===== FAST scroll: shift image 1px left =====
        // Copy each row left by 1 pixel (RGBA = 4 bytes)
        // Complexity: bufW*bufH but with typed array copies per row (fast)
        const rowBytes = this.bufW * 4;
        for (let y = 0; y < this.bufH; y++) {
            const base = y * rowBytes;
            this.data.copyWithin(base, base + 4, base + rowBytes);
        }

        // ===== Write newest column at x = bufW-1 =====
        const x = this.bufW - 1;

        for (let yi = 0; yi < this.bufH; yi++) {
            const f = 1 - (yi / (this.bufH - 1)); // low->high
            let e = 0.06 + 0.07 * Math.random() + 0.12 * (1 - f);

            const carrier = 0.18 + 0.10 * Math.sin(t * 0.6);
            e += 0.22 * Math.exp(-Math.pow((f - 0.10 - carrier * 0.03 * Math.sin(t * 0.9)) / 0.010, 2));
            e += 0.16 * Math.exp(-Math.pow((f - 0.18) / 0.014, 2));

            const f1 = this.form1, f2 = this.form2, f3 = this.form3;
            const fw = 0.025 + 0.012 * (1 - this.lock);
            e += 0.42 * this.lock * Math.exp(-Math.pow((f - f1) / fw, 2));
            e += 0.34 * this.lock * Math.exp(-Math.pow((f - f2) / (fw * 0.95)), 2);
            e += 0.28 * this.lock * Math.exp(-Math.pow((f - f3) / (fw * 1.05)), 2);

            const burst = 0.5 + 0.5 * Math.sin(t * 2.2 + yi * 0.08);
            e += (burst > 0.93 ? 0.35 * burst : 0);

            e = clamp01(e);

            // intensity -> color (green-cyan glow)
            const a = 255;
            const g = Math.floor(lerp(10, 255, 0.25 + 0.75 * e));
            const b = Math.floor(lerp(0, 220, e));
            const r = 0;

            // fade: keep background dark when low energy
            const scale = 0.18 + 0.82 * e;
            this._setPixel(x, yi, Math.floor(r * scale), Math.floor(g * scale), Math.floor(b * scale), a);
        }

        // commit buffer to offscreen and draw scaled
        this.offCtx.putImageData(this.img, 0, 0);

        const x0 = 10, y0 = 24, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // draw scaled spectrogram
        c.globalAlpha = 1.0;
        c.imageSmoothingEnabled = true;
        c.drawImage(this.off, x0, y0, W, H);

        // overlay formant curves (cheap)
        const drawForm = (base, sp, amp, alpha) => {
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = 2;
            c.beginPath();
            for (let px = 0; px < W; px += 2) {
                const tt = (t * 0.6 + px * 0.004);
                const f = clamp01(base + amp * Math.sin(tt * sp));
                const yy = y0 + (1 - f) * H;
                if (px === 0) c.moveTo(x0 + px, yy); else c.lineTo(x0 + px, yy);
            }
            c.stroke();
        };
        drawForm(this.form1, 0.8, 0.02, 0.40);
        drawForm(this.form2, 0.6, 0.02, 0.30);
        drawForm(this.form3, 0.5, 0.02, 0.25);

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`SNR ${this.snr.toFixed(1)} dB`, x0 + 8, 16);
        c.fillText(`LOCK ${(this.lock * 100).toFixed(0)}%`, x0 + 120, 16);
        c.fillText(`F1 ${(this.form1 * 8.0).toFixed(2)}k`, x0 + 220, 16);
        c.fillText(`F2 ${(this.form2 * 8.0).toFixed(2)}k`, x0 + 320, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.lock < 0.45 && blink > 0.2) ? "UNLOCK" : "LOCK";
    }
}
