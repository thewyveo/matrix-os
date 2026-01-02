import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class EyeDiagramPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "CLK · eye diagram",
            badge: "PLL",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.lock = 0.68 + Math.random() * 0.2;
        this.jitter = 0.18;
        this.pll = 1.0;

        // mouse-driven focus state (smoothed)
        this.mx = 0.0;
        this.my = 0.0;
    }

    update({ dt, t, mouseX = 0, mouseY = 0 }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // smooth mouse
        const mLerp = 1 - Math.pow(0.0008, dt);
        this.mx += (mouseX - this.mx) * mLerp;
        this.my += (mouseY - this.my) * mLerp;

        // map mouse into [0..1]
        const m01x = clamp01((this.mx + 1) * 0.5);
        const m01y = clamp01((this.my + 1) * 0.5);

        // background
        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.015)";
        const off = Math.floor((t * 45) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // base dynamics
        const n = () => (Math.random() - 0.5);
        this.lock = clamp01(this.lock + n() * 0.20 * dt + (0.72 + 0.18 * Math.sin(t * 0.18) - this.lock) * 0.05 * dt);

        // mouse affects "timing offset" + "threshold window" + "jitter emphasis"
        // - X: timing offset & crosshair position (like sampling phase)
        // - Y: jitter boost (down increases jitter) + eye opening target
        const timingOffset = (m01x - 0.5) * 0.22;          // -0.11..+0.11 UI periods
        const jitterMul = lerp(1.75, 0.65, m01y);          // top -> stable, bottom -> jittery
        const openTarget = lerp(0.50, 0.92, m01y);         // top -> open, bottom -> closed

        this.jitter = clamp01(lerp(this.jitter, (0.05 + 0.30 * (1 - this.lock) + 0.05 * Math.sin(t * 0.9)) * jitterMul, 1 - Math.pow(0.001, dt)));
        this.pll = lerp(this.pll, this.lock > 0.55 ? 1.0 : 0.0, 1 - Math.pow(0.001, dt));

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        const cx = x0 + W / 2, cy = y0 + H / 2;

        // grid
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1;
        for (let i = 1; i < 6; i++) {
            const xx = x0 + W * i / 6;
            const yy = y0 + H * i / 6;
            c.beginPath(); c.moveTo(xx, y0); c.lineTo(xx, y0 + H); c.stroke();
            c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + W, yy); c.stroke();
        }
        c.strokeStyle = "rgba(0,255,204,0.10)";
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(cx, y0); c.lineTo(cx, y0 + H); c.stroke();
        c.beginPath(); c.moveTo(x0, cy); c.lineTo(x0 + W, cy); c.stroke();

        // eye drawing: many traces
        const traces = 115;
        const samples = 140;
        const amp = H * 0.34;
        const baseA = 0.02 + 0.06 * this.lock;

        // flare only when unstable
        const flare = (this.lock < 0.55) ? (0.5 + 0.5 * Math.sin(t * 12)) : 0;

        for (let tr = 0; tr < traces; tr++) {
            const phase = (tr / traces) * Math.PI * 2;
            const jit = this.jitter * (0.5 + Math.random()) * 0.65;

            // random symbol transition
            const sym0 = (Math.random() < 0.5) ? -1 : 1;
            const sym1 = (Math.random() < 0.5) ? -1 : 1;

            c.strokeStyle = `rgba(0,255,204,${baseA + 0.05 * flare})`;
            c.lineWidth = 1.2;
            c.beginPath();

            for (let i = 0; i < samples; i++) {
                const u = i / (samples - 1);
                const x = u * 2; // two bit periods in model-space

                // edge position + jitter + mouse timing offset
                const edge = (0.95 + timingOffset) + 0.15 * Math.sin(t * 0.8 + phase) + (Math.random() - 0.5) * jit;
                const k = 10 + 30 * this.lock;
                const s = 1 / (1 + Math.exp(-k * (x - edge)));

                let y = (1 - s) * sym0 + s * sym1;

                // ringing / ISI
                y += (1 - this.lock) * 0.25 * Math.sin((x * 2.4 + t * 1.2 + phase) * 3.0) * Math.exp(-x * 0.9);
                y += 0.06 * Math.sin(t * 2.0 + phase * 1.3 + x * 7.0);

                const px = x0 + u * W;
                const py = cy - y * amp;

                if (i === 0) c.moveTo(px, py);
                else c.lineTo(px, py);
            }
            c.stroke();
        }

        // mouse crosshair inside plot
        const mxp = x0 + m01x * W;
        const myp = y0 + (1 - m01y) * H;

        c.strokeStyle = "rgba(0,255,204,0.16)";
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(mxp, y0); c.lineTo(mxp, y0 + H); c.stroke();
        c.beginPath(); c.moveTo(x0, myp); c.lineTo(x0 + W, myp); c.stroke();

        c.fillStyle = "rgba(0,255,204,0.45)";
        c.beginPath(); c.arc(mxp, myp, 3, 0, Math.PI * 2); c.fill();

        // “eye opening” box follows mouse Y (sampling threshold region)
        const open = clamp01(lerp(this.lock, openTarget, 0.35));
        c.strokeStyle = `rgba(0,255,204,${0.10 + 0.18 * (0.5 + 0.5 * Math.sin(t * 6.0))})`;
        c.lineWidth = 2;
        const boxW = W * 0.26;
        const boxH = H * (0.12 + 0.26 * open);
        const boxX = clamp01(m01x) * W;
        c.strokeRect((x0 + boxX) - boxW / 2, cy - boxH / 2, boxW, boxH);

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`PLL ${this.pll > 0.5 ? "LOCK" : "SEARCH"}`, x0 + 8, 16);
        c.fillText(`JITTER ${(this.jitter * 100).toFixed(1)}%`, x0 + 130, 16);
        c.fillText(`PHASE ${(timingOffset).toFixed(3)}`, x0 + 270, 16);
        c.fillText(`EYE ${(open * 100).toFixed(0)}%`, x0 + 380, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.pll < 0.5 && blink > 0.35) ? "SEARCH" : "PLL";
    }
}
