import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class PlasmaSpectrogramPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "SIG · plasma spectrogram",
            badge: "FFT",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.cols = 0;
        this.rows = 0;
        this.buf = null;
        this.phase = Math.random() * 10;
        this.peaks = [0.18, 0.42, 0.73];
    }

    ensure(W, H) {
        const cols = Math.max(80, Math.floor(W / 3));
        const rows = Math.max(60, Math.floor(H / 3));
        if (!this.buf || this.cols !== cols || this.rows !== rows) {
            this.cols = cols;
            this.rows = rows;
            this.buf = new Float32Array(cols * rows);
            this.buf.fill(0);
        }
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

        this.ensure(W, H);
        const cols = this.cols, rows = this.rows;

        // drift peaks
        this.phase += dt * 0.6;
        for (let i = 0; i < this.peaks.length; i++) {
            this.peaks[i] += 0.015 * Math.sin(t * (0.15 + i * 0.08) + i * 1.7) * dt;
            this.peaks[i] = clamp01(this.peaks[i]);
        }

        // shift left
        for (let y = 0; y < rows; y++) {
            const base = y * cols;
            for (let x = 0; x < cols - 1; x++) {
                this.buf[base + x] = this.buf[base + x + 1] * 0.985;
            }
        }

        // new rightmost column
        const xR = cols - 1;
        const bpm = 0.5 + 0.5 * Math.sin(t * 0.25);
        const burst = (Math.sin(t * 1.7) + Math.sin(t * 2.3 + 1.2) + Math.sin(t * 0.8 + 2.6));
        const spike = burst > 2.2 ? 1.0 : 0.0;

        let total = 0;
        for (let y = 0; y < rows; y++) {
            const f = y / (rows - 1);
            let v = 0;

            for (let k = 0; k < this.peaks.length; k++) {
                const p = this.peaks[k];
                const d = (f - p);
                v += Math.exp(-(d * d) / (0.002 + 0.002 * k)) * (0.55 - 0.10 * k);
            }

            v += 0.10 * Math.sin((f * 30) + t * 1.1) + 0.06 * Math.cos((f * 18) - t * 0.8);
            v += 0.08 * (Math.random() - 0.5);

            v *= 0.65 + 0.35 * bpm;
            if (spike) v += 0.55 * Math.exp(-((f - 0.52) ** 2) / 0.0015);

            v = clamp01(v);
            this.buf[y * cols + xR] = v;
            total += v;
        }

        const cw = W / cols, ch = H / rows;

        c.fillStyle = "rgba(0,255,204,0.02)";
        c.fillRect(x0 + 2, y0 + 2, W - 4, H - 4);

        for (let y = 0; y < rows; y++) {
            const yy = rows - 1 - y;
            for (let x = 0; x < cols; x++) {
                const v = this.buf[y * cols + x];
                if (v < 0.05) continue;
                const a = 0.03 + 0.28 * v;
                c.fillStyle = `rgba(0,255,204,${a})`;
                c.fillRect(x0 + x * cw, y0 + yy * ch, cw + 0.5, ch + 0.5);
            }
        }

        const avg = total / rows;
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`bins ${cols}×${rows}`, x0 + 8, 16);
        c.fillText(`energy ${(avg * 100).toFixed(0)}%`, x0 + 160, 16);
        c.fillText(`peaks ${this.peaks.map(p => p.toFixed(2)).join(" ")}`, x0 + 290, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (spike && blink > 0.35) ? "BURST" : "FFT";
    }
}
