import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

export class HistogramComboPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "STATS · histogram × phase scatter",
            badge: "DIST",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.samples = [];
        this.scatter = [];
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        // generate samples
        const x =
            0.65 * Math.sin(t * 0.9) +
            0.35 * Math.sin(t * 2.7 + 0.8) +
            0.20 * Math.cos(t * 6.5);

        const y =
            0.60 * Math.cos(t * 0.78) +
            0.30 * Math.sin(t * 3.1 + 1.7) +
            0.22 * Math.cos(t * 5.7 + 0.2);

        this.samples.push(x);
        if (this.samples.length > 320) this.samples.shift();

        this.scatter.push({ x, y });
        if (this.scatter.length > 420) this.scatter.shift();

        // split: left histogram, right scatter
        const pad = 14;
        const mid = Math.floor(w * 0.45);

        // Histogram
        const hx = pad, hy = pad, hw = mid - pad * 2, hh = h - pad * 2;
        c.strokeStyle = "rgba(0,255,204,0.18)";
        c.strokeRect(hx, hy, hw, hh);

        const bins = 18;
        const counts = new Array(bins).fill(0);
        for (const s of this.samples) {
            const v = (s + 1) / 2; // map [-1,1] -> [0,1]
            const b = Math.max(0, Math.min(bins - 1, Math.floor(v * bins)));
            counts[b]++;
        }
        const maxC = Math.max(...counts, 1);

        for (let i = 0; i < bins; i++) {
            const bx = hx + i * (hw / bins);
            const bw = (hw / bins) - 2;
            const bh = (counts[i] / maxC) * (hh - 18);
            c.fillStyle = `rgba(0,255,204,${0.10 + 0.18 * (counts[i] / maxC)})`;
            c.fillRect(bx + 1, hy + hh - 10 - bh, bw, bh);
        }

        c.fillStyle = "rgba(0,255,204,0.55)";
        c.font = `${Math.max(10, Math.floor(w / 60))}px monospace`;
        c.fillText("hist(x)", hx + 8, hy + 16);

        // Scatter / phase portrait
        const sx = mid + pad, sy = pad, sw = w - mid - pad * 2, sh = h - pad * 2;
        c.strokeStyle = "rgba(0,255,204,0.18)";
        c.strokeRect(sx, sy, sw, sh);

        // crosshair
        c.strokeStyle = "rgba(0,255,204,0.08)";
        c.beginPath(); c.moveTo(sx + sw / 2, sy); c.lineTo(sx + sw / 2, sy + sh); c.stroke();
        c.beginPath(); c.moveTo(sx, sy + sh / 2); c.lineTo(sx + sw, sy + sh / 2); c.stroke();

        // scatter points with glow
        const drawPts = (alpha, r) => {
            c.fillStyle = `rgba(0,255,204,${alpha})`;
            for (let i = 0; i < this.scatter.length; i += 2) {
                const p = this.scatter[i];
                const px = sx + (p.x + 1) * 0.5 * sw;
                const py = sy + (1 - (p.y + 1) * 0.5) * sh;
                c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
            }
        };
        drawPts(0.06, 3.2);
        drawPts(0.12, 1.8);
        drawPts(0.25, 1.0);

        // head marker
        const head = this.scatter[this.scatter.length - 1];
        const px = sx + (head.x + 1) * 0.5 * sw;
        const py = sy + (1 - (head.y + 1) * 0.5) * sh;
        const pulse = 0.5 + 0.5 * Math.sin(t * 7.0);
        c.fillStyle = `rgba(0,255,204,${0.45 + 0.35 * pulse})`;
        c.beginPath(); c.arc(px, py, 2.5 + 2 * pulse, 0, Math.PI * 2); c.fill();

        c.fillStyle = "rgba(0,255,204,0.55)";
        c.fillText("phase(x,y)", sx + 8, sy + 16);

        const spread = (maxC / this.samples.length);
        this.badgeEl.textContent = `DIST · spread ${(spread * 100).toFixed(1)}%`;
    }
}
