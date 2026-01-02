import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class ConstellationPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "MOD · qam view",
            badge: "LOCK",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        // choose scheme
        this.scheme = Math.random() < 0.5 ? "QPSK" : "16QAM";
        this.lock = 0.65 + Math.random() * 0.25;
        this.snr = 15 + Math.random() * 10;
        this.evm = 6 + Math.random() * 6;

        this.points = new Array(900).fill(0).map(() => ({ x: 0, y: 0, a: 0 }));
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // background
        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.016)";
        const off = Math.floor((t * 45) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // update lock + metrics
        const n = () => (Math.random() - 0.5);
        this.lock = clamp01(this.lock + n() * 0.20 * dt + (0.70 + 0.20 * Math.sin(t * 0.22) - this.lock) * 0.06 * dt);
        this.snr = lerp(this.snr, 8 + 26 * this.lock + 2 * Math.sin(t * 0.7), 1 - Math.pow(0.001, dt));
        this.evm = lerp(this.evm, 18 - 14 * this.lock + 1.2 * Math.sin(t * 1.3), 1 - Math.pow(0.001, dt));

        // plot area
        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        const cx = x0 + W / 2, cy = y0 + H / 2;
        const R = Math.min(W, H) * 0.42;

        // grid
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1;
        for (let k = -4; k <= 4; k++) {
            const xx = cx + (k / 4) * R;
            const yy = cy + (k / 4) * R;
            c.beginPath(); c.moveTo(xx, y0); c.lineTo(xx, y0 + H); c.stroke();
            c.beginPath(); c.moveTo(x0, yy); c.lineTo(x0 + W, yy); c.stroke();
        }

        // axes
        c.strokeStyle = "rgba(0,255,204,0.10)";
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(cx, y0); c.lineTo(cx, y0 + H); c.stroke();
        c.beginPath(); c.moveTo(x0, cy); c.lineTo(x0 + W, cy); c.stroke();

        // target symbol positions
        const targets = [];
        if (this.scheme === "QPSK") {
            const s = 0.78;
            targets.push([s, s], [s, -s], [-s, s], [-s, -s]);
        } else {
            const lv = [-0.9, -0.3, 0.3, 0.9];
            for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) targets.push([lv[i], lv[j]]);
        }

        // draw ideal targets
        c.fillStyle = "rgba(0,255,204,0.12)";
        for (const [tx, ty] of targets) {
            c.beginPath();
            c.arc(cx + tx * R, cy - ty * R, 3, 0, Math.PI * 2);
            c.fill();
        }

        // noise scale (shrinks when locked)
        const noise = (1 - this.lock) * 0.55 + 0.08;
        const drift = 0.10 * (0.5 + 0.5 * Math.sin(t * 0.35));

        // animate points
        for (let i = 0; i < this.points.length; i++) {
            const p = this.points[i];
            const id = i % targets.length;
            const [tx, ty] = targets[id];

            // gaussian-ish noise from sums of uniforms
            const g = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2);
            const nx = g() * noise * 0.22;
            const ny = g() * noise * 0.22;

            // slight rotation drift when unlocky
            const rot = (0.18 * (1 - this.lock)) * Math.sin(t * 0.6);
            const rx = tx * Math.cos(rot) - ty * Math.sin(rot);
            const ry = tx * Math.sin(rot) + ty * Math.cos(rot);

            // amplitude imbalance
            const ax = 1 + 0.10 * Math.sin(t * 0.9 + 1.2) * (1 - this.lock);
            const ay = 1 + 0.10 * Math.sin(t * 0.8 + 2.2) * (1 - this.lock);

            p.x = lerp(p.x, (rx * ax + nx + drift * 0.05 * Math.sin(t * 2 + i * 0.01)), 0.25);
            p.y = lerp(p.y, (ry * ay + ny + drift * 0.05 * Math.cos(t * 2 + i * 0.013)), 0.25);
            p.a = lerp(p.a, 0.12 + 0.25 * this.lock, 0.15);

            const px = cx + p.x * R;
            const py = cy - p.y * R;

            c.fillStyle = `rgba(0,255,204,${p.a})`;
            c.fillRect(px, py, 1.2, 1.2);
        }

        // occasionally flash an edge “lock event”
        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        if (this.lock > 0.72 && blink > 0.88) {
            c.strokeStyle = "rgba(0,255,204,0.25)";
            c.lineWidth = 3;
            c.strokeRect(x0 + 6, y0 + 6, W - 12, H - 12);
        }

        // HUD labels
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`${this.scheme}`, x0 + 8, 16);
        c.fillText(`SNR ${this.snr.toFixed(1)}dB`, x0 + 92, 16);
        c.fillText(`EVM ${this.evm.toFixed(1)}%`, x0 + 210, 16);
        c.fillText(`LOCK ${(this.lock * 100).toFixed(0)}%`, x0 + 320, 16);

        this.badgeEl.textContent = (this.lock < 0.48 && blink > 0.25) ? "UNLOCK" : "LOCK";
    }
}
