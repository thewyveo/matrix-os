import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

const glyphs = "アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789<>[]=+*#";
function pickGlyph() { return glyphs[Math.floor(Math.random() * glyphs.length)]; }

export class NeoRainPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "NEO-RAIN · shards + packets",
            badge: "STREAM",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.cols = [];
        this.packets = []; // diagonal “data packets”
    }

    initCols(w) {
        const count = Math.floor(w / 14);
        this.cols = Array.from({ length: count }, (_, i) => ({
            x: i,
            y: Math.random() * 50,
            v: 10 + Math.random() * 40,
            density: 0.45 + Math.random() * 0.55,
            glitch: Math.random(),
            mode: ["classic", "shard", "burst"][Math.floor(Math.random() * 3)]
        }));
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        if (!this.cols.length) this.initCols(w);

        // persistence
        c.fillStyle = "rgba(0,0,0,0.18)";
        c.fillRect(0, 0, w, h);

        const fontSize = 12;
        c.font = `${fontSize}px monospace`;

        // spawn diagonal packets sometimes (different from classical)
        if (Math.random() < dt * 0.35) {
            this.packets.push({
                x: -50,
                y: Math.random() * h,
                vx: 160 + Math.random() * 220,
                vy: -40 + Math.random() * 80,
                a: 1.0,
                txt: Array.from({ length: 8 + Math.floor(Math.random() * 10) }, pickGlyph).join("")
            });
        }

        // draw columns
        for (const col of this.cols) {
            col.y += col.v * dt * (0.9 + 0.3 * Math.sin(t * 0.6 + col.x));
            col.glitch = Math.max(0, col.glitch - dt * 0.2);
            if (Math.random() < dt * 0.03) col.glitch = 1.0;

            const x = col.x * 14 + 6;
            if (col.y * fontSize > h + 80) {
                col.y = -Math.random() * 30;
                col.v = 10 + Math.random() * 55;
                col.mode = ["classic", "shard", "burst"][Math.floor(Math.random() * 3)];
            }

            const len = 10 + Math.floor(Math.random() * 18);
            for (let k = 0; k < len; k++) {
                if (Math.random() > col.density) continue;

                const y = (col.y - k) * fontSize;
                if (y < -20 || y > h + 20) continue;

                const head = (k === 0);
                const a = head ? 0.75 : (0.08 + 0.18 * (1 - k / len));
                const g = pickGlyph();

                // modes:
                // classic: normal fall
                // shard: jumpy x offsets
                // burst: sporadic bright bursts
                let dx = 0;
                let aa = a;

                if (col.mode === "shard") {
                    dx = (Math.sin(t * 8 + k + col.x) * 0.5 + 0.5) * (col.glitch * 10);
                    aa *= 1.0 + 0.6 * col.glitch;
                } else if (col.mode === "burst") {
                    if (Math.random() < 0.02 + 0.15 * col.glitch) aa = Math.min(1, aa + 0.55);
                }

                c.fillStyle = `rgba(0,255,204,${aa})`;
                c.fillText(g, x + dx, y);
            }
        }

        // draw diagonal packets (data frames)
        for (const p of this.packets) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.a -= dt * 0.35;

            c.fillStyle = `rgba(0,255,204,${0.20 * p.a})`;
            c.fillRect(p.x - 10, p.y - 14, 10 + p.txt.length * 8, 20);

            c.fillStyle = `rgba(0,255,204,${0.55 * p.a})`;
            c.fillText(p.txt, p.x, p.y);

            // trailing “checksum”
            c.fillStyle = `rgba(0,255,204,${0.30 * p.a})`;
            c.fillText(Math.random().toString(16).slice(2, 8), p.x + p.txt.length * 8 + 10, p.y);
        }
        this.packets = this.packets.filter(p => p.a > 0);

        const burst = this.packets.length;
        this.badgeEl.textContent = burst > 4 ? "STREAM · BURST" : "STREAM";
    }
}
