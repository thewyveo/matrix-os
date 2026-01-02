import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class PacketStreamPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "NET · packet stream",
            badge: "RX",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.lanes = 6;
        this.pkts = [];
        this.rate = 0.0;
        this.rx = 0.0;
        this.tx = 0.0;
        this.drop = 0.0;

        this.ports = [22, 53, 80, 443, 3000, 5432, 6379, 8080, 9200, 27017];
    }

    spawn(t) {
        const lane = Math.floor(Math.random() * this.lanes);
        const dir = (Math.random() < 0.55) ? 1 : -1;
        const port = this.ports[Math.floor(Math.random() * this.ports.length)];
        const size = 40 + Math.floor(Math.random() * 1400);
        const ttl = 2.2 + Math.random() * 1.5;

        this.pkts.push({
            lane, dir, port, size,
            x: (dir > 0) ? -0.2 : 1.2,
            v: (0.25 + Math.random() * 0.55) * (dir > 0 ? 1 : -1),
            a: 0.16 + Math.random() * 0.22,
            life: ttl,
            hot: 0
        });
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        c.fillStyle = "rgba(0,255,204,0.012)";
        const off = Math.floor((t * 55) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // lane layout
        const laneH = (H - 18) / this.lanes;
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1;
        for (let i = 1; i < this.lanes; i++) {
            const yy = y0 + 9 + i * laneH;
            c.beginPath(); c.moveTo(x0 + 8, yy); c.lineTo(x0 + W - 8, yy); c.stroke();
        }

        // traffic intensity
        const burst = (Math.sin(t * 0.9) + Math.sin(t * 1.7 + 1.1) + Math.sin(t * 0.33 + 0.4));
        const targetRate = 0.6 + 1.8 * (0.5 + 0.5 * Math.sin(t * 0.22)) + (burst > 2.4 ? 1.2 : 0);
        this.rate = lerp(this.rate, targetRate, 1 - Math.pow(0.001, dt));

        // spawn packets
        let sp = this.rate * dt * 3.2;
        while (sp > 0) {
            if (Math.random() < Math.min(1, sp)) this.spawn(t);
            sp -= 1;
        }

        // update / draw packets
        let rx = 0, tx = 0, dr = 0;

        for (let i = this.pkts.length - 1; i >= 0; i--) {
            const p = this.pkts[i];
            p.life -= dt;
            p.hot *= Math.pow(0.90, dt * 60);

            p.x += p.v * dt;
            const yy = y0 + 9 + (p.lane + 0.5) * laneH;

            // occasionally mark a packet as "hot"
            if (Math.random() < 0.02) p.hot = 1.0;

            const px = x0 + p.x * W;
            const bw = 10 + Math.log2(1 + p.size) * 3.0;
            const bh = 7 + (p.size / 1500) * 6;

            // drop simulation
            const dropNow = (Math.random() < 0.0015) || (p.port === 22 && Math.random() < 0.002);
            if (dropNow) {
                dr += 1;
                c.fillStyle = "rgba(0,255,204,0.18)";
                c.fillRect(px - 6, yy - 12, 2, 24);
                p.life = -1;
            } else {
                if (p.dir > 0) tx += p.size; else rx += p.size;
            }

            // draw body
            const a = p.a + 0.18 * p.hot;
            c.fillStyle = `rgba(0,255,204,${a})`;
            c.fillRect(px, yy - bh / 2, bw, bh);

            // glow cap
            c.fillStyle = `rgba(0,255,204,${0.05 + 0.10 * p.hot})`;
            c.fillRect(px - 2, yy - bh / 2 - 4, bw + 4, bh + 8);

            // port label
            c.fillStyle = "rgba(0,255,204,0.48)";
            c.font = "10px monospace";
            c.fillText(`:${p.port}`, px + 2, yy - 8);

            // remove
            if (p.life <= 0 || p.x < -0.35 || p.x > 1.35) this.pkts.splice(i, 1);
        }

        // integrate metrics
        this.rx = lerp(this.rx, rx, 1 - Math.pow(0.0008, dt));
        this.tx = lerp(this.tx, tx, 1 - Math.pow(0.0008, dt));
        this.drop = lerp(this.drop, dr, 1 - Math.pow(0.01, dt));

        // mini throughput bars bottom
        const barY = y0 + H - 10;
        const rxN = clamp01(this.rx / 42000);
        const txN = clamp01(this.tx / 42000);

        c.fillStyle = "rgba(0,255,204,0.08)";
        c.fillRect(x0 + 10, barY, W - 20, 3);
        c.fillStyle = `rgba(0,255,204,${0.12 + 0.28 * rxN})`;
        c.fillRect(x0 + 10, barY, (W - 20) * rxN, 3);

        c.fillStyle = "rgba(0,255,204,0.06)";
        c.fillRect(x0 + 10, barY - 6, W - 20, 2);
        c.fillStyle = `rgba(0,255,204,${0.10 + 0.24 * txN})`;
        c.fillRect(x0 + 10, barY - 6, (W - 20) * txN, 2);

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`rx ${Math.floor(this.rx / 1024)} KB/s`, x0 + 8, 16);
        c.fillText(`tx ${Math.floor(this.tx / 1024)} KB/s`, x0 + 160, 16);
        c.fillText(`drop ${this.drop.toFixed(1)}`, x0 + 310, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.drop > 0.8 && blink > 0.35) ? "DROP" : "RX";
    }
}
