import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class FFTPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "RF · fft analysis",
            badge: "PEAK",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.N = 160;
        this.spec = new Float32Array(this.N);
        this.peak = new Float32Array(this.N);
        for (let i = 0; i < this.N; i++) { this.spec[i] = 0.08; this.peak[i] = 0.12; }

        this.cursor = Math.random();
        this.lock = 0.7;
        this.center = 0.45 + Math.random() * 0.2;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // background
        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.014)";
        const off = Math.floor((t * 55) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // drift signals
        this.lock = clamp01(lerp(this.lock, 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.18 + 1.1)), 1 - Math.pow(0.001, dt)));
        this.center = clamp01(this.center + 0.03 * Math.sin(t * 0.15) * dt);

        // synth spectrum: noise floor + peaks + sidebands
        for (let i = 0; i < this.N; i++) {
            const f = i / (this.N - 1);
            let e = 0.06 + 0.10 * Math.random() + 0.08 * (1 - f);

            const p0 = 0.22 * Math.exp(-Math.pow((f - this.center) / 0.020, 2));
            const p1 = 0.18 * Math.exp(-Math.pow((f - (this.center + 0.11)) / 0.018, 2));
            const p2 = 0.14 * Math.exp(-Math.pow((f - (this.center - 0.14)) / 0.022, 2));

            const sb = 0.10 * (0.5 + 0.5 * Math.sin(t * 1.6 + f * 14));
            e += (p0 + p1 + p2) * (0.8 + 0.6 * this.lock) + sb * (0.3 + 0.6 * this.lock);

            // smooth update
            this.spec[i] = lerp(this.spec[i], clamp01(e), 0.25);

            // peak hold
            this.peak[i] = Math.max(this.peak[i] * Math.pow(0.998, dt * 60), this.spec[i]);
        }

        // layout
        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // grid
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1;
        for (let i = 1; i < 6; i++) {
            const xx = x0 + W * i / 6;
            const yy = y0 + H * i / 6;
            c.beginPath(); c.moveTo(xx, y0); c.lineTo(xx, y0 + H); c.stroke();
            c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + W, yy); c.stroke();
        }

        // bars
        const bw = W / this.N;
        for (let i = 0; i < this.N; i++) {
            const e = this.spec[i];
            const ph = this.peak[i];
            const bh = e * (H * 0.92);
            const px = x0 + i * bw;
            const py = y0 + H - bh;

            c.fillStyle = `rgba(0,255,204,${0.03 + 0.18 * e})`;
            c.fillRect(px, py, Math.max(1, bw * 0.85), bh);

            // peak hold line
            const pbh = ph * (H * 0.92);
            const ppy = y0 + H - pbh;
            c.fillStyle = "rgba(0,255,204,0.22)";
            c.fillRect(px, ppy, Math.max(1, bw * 0.85), 2);
        }

        // harmonic markers
        c.strokeStyle = "rgba(0,255,204,0.12)";
        c.lineWidth = 2;
        const marks = [this.center, this.center + 0.11, this.center - 0.14, this.center + 0.22];
        for (const m of marks) {
            const xx = x0 + clamp01(m) * W;
            c.beginPath(); c.moveTo(xx, y0); c.lineTo(xx, y0 + H); c.stroke();
        }

        // cursor
        this.cursor = (this.cursor + dt * 0.05) % 1;
        const cx = x0 + this.cursor * W;
        c.strokeStyle = "rgba(0,255,204,0.18)";
        c.lineWidth = 3;
        c.beginPath(); c.moveTo(cx, y0); c.lineTo(cx, y0 + H); c.stroke();

        // HUD
        const snr = 8 + 25 * this.lock;
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`SNR ${snr.toFixed(1)} dB`, x0 + 8, 16);
        c.fillText(`CENTER ${this.center.toFixed(3)}`, x0 + 150, 16);
        c.fillText(`PEAK-HOLD`, x0 + 320, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.lock < 0.45 && blink > 0.3) ? "NOISY" : "PEAK";
    }
}
