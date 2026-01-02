import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

export class SignalPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "SIGNAL · telemetry × oscilloscope × spectrum",
            badge: "SYNC",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.tele = new Array(260).fill(0);
        this.osc = new Array(260).fill(0);
        this.spec = new Array(260).fill(0); // “spectrum envelope” / energy band
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        const teleV =
            0.62 * Math.sin(t * 1.05) +
            0.22 * Math.sin(t * 2.9 + 1.1) +
            0.16 * Math.cos(t * 5.2);

        const oscV =
            0.55 * Math.sin(t * 3.2) +
            0.22 * Math.sin(t * 7.6 + 0.8) +
            0.12 * Math.cos(t * 12.0);

        // fake “energy/spectrum” trace derived from amplitude interaction
        const energy = Math.tanh(Math.abs(teleV) * 0.9 + Math.abs(oscV) * 0.7 + 0.35 * Math.abs(Math.sin(t * 9.0)));
        const specV = (energy * 2 - 1) * 0.55;

        this.tele.shift(); this.tele.push(teleV);
        this.osc.shift(); this.osc.push(oscV);
        this.spec.shift(); this.spec.push(specV);

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        // baseline
        c.strokeStyle = "rgba(0,255,204,0.12)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(10, h * 0.5);
        c.lineTo(w - 10, h * 0.5);
        c.stroke();

        // vertical faint ticks
        c.strokeStyle = "rgba(0,255,204,0.06)";
        for (let i = 0; i < 12; i++) {
            const x = 10 + (w - 20) * (i / 11);
            c.beginPath(); c.moveTo(x, h * 0.18); c.lineTo(x, h * 0.82); c.stroke();
        }

        const drawTrace = (buf, amp, alpha, lw) => {
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = lw;
            c.beginPath();
            for (let i = 0; i < buf.length; i++) {
                const x = 10 + (w - 20) * (i / (buf.length - 1));
                const y = h * 0.5 - buf[i] * (h * amp);
                if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
            }
            c.stroke();
        };

        // TELEMETRY (soft wide)
        drawTrace(this.tele, 0.28, 0.18, 6.0);
        drawTrace(this.tele, 0.28, 0.32, 3.2);
        drawTrace(this.tele, 0.28, 0.70, 1.8);

        // OSC (sharper)
        drawTrace(this.osc, 0.18, 0.12, 4.6);
        drawTrace(this.osc, 0.18, 0.24, 2.7);
        drawTrace(this.osc, 0.18, 0.52, 1.5);

        // SPECTRUM / ENERGY ENVELOPE (thick “band”)
        drawTrace(this.spec, 0.12, 0.10, 10.0);
        drawTrace(this.spec, 0.12, 0.18, 5.0);
        drawTrace(this.spec, 0.12, 0.30, 2.4);

        // little dots
        c.fillStyle = "rgba(0,255,204,0.55)";
        for (let i = 0; i < this.tele.length; i += 22) {
            const x = 10 + (w - 20) * (i / (this.tele.length - 1));
            const y = h * 0.5 - this.tele[i] * (h * 0.28);
            c.beginPath(); c.arc(x, y, 2.1, 0, Math.PI * 2); c.fill();
        }

        const sync = 0.5 + 0.5 * Math.sin(t * 1.8);
        this.badgeEl.textContent = sync > 0.86 ? "SYNC · LOCK" : "SYNC";
    }
}
