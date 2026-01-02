import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class AnalyticsPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "ANALYTICS · heterogeneous channels",
            badge: "OK",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);

        this.ctx = this.canvas.getContext("2d");

        // each tile has a “behavior profile”
        this.tiles = [
            { name: "entropy", mode: "drift", v: 0.45 },
            { name: "load", mode: "bursty", v: 0.30 },
            { name: "attn", mode: "stickyHi", v: 0.78 },
            { name: "cache", mode: "noisy", v: 0.55 },
            { name: "io", mode: "spiky", v: 0.20 },
            { name: "drift", mode: "stable", v: 0.62 },
        ];
    }

    stepTile(tile, dt, t) {
        const n = (Math.random() - 0.5);
        if (tile.mode === "stable") {
            tile.v += (0.62 - tile.v) * (1 - Math.pow(0.03, dt));
            tile.v += n * 0.01;
        }
        if (tile.mode === "noisy") {
            tile.v += n * 0.08;
            tile.v += (0.55 - tile.v) * (1 - Math.pow(0.08, dt));
        }
        if (tile.mode === "drift") {
            const target = 0.35 + 0.25 * Math.sin(t * 0.6);
            tile.v += (target - tile.v) * (1 - Math.pow(0.05, dt));
            tile.v += n * 0.02;
        }
        if (tile.mode === "bursty") {
            // mostly low, sometimes ramps up
            const base = 0.25 + 0.08 * Math.sin(t * 0.4);
            tile.v += (base - tile.v) * (1 - Math.pow(0.08, dt));
            if (Math.random() < dt * 0.9) tile.v += 0.35 * Math.random();
            tile.v += n * 0.03;
        }
        if (tile.mode === "spiky") {
            tile.v += (0.18 - tile.v) * (1 - Math.pow(0.10, dt));
            if (Math.random() < dt * 0.6) tile.v += 0.65 * Math.random();
            tile.v += n * 0.02;
        }
        if (tile.mode === "stickyHi") {
            // hangs around high values but occasionally dips
            const base = 0.78 + 0.10 * Math.sin(t * 0.3);
            tile.v += (base - tile.v) * (1 - Math.pow(0.04, dt));
            if (Math.random() < dt * 0.35) tile.v -= 0.25 * Math.random();
            tile.v += n * 0.015;
        }
        tile.v = clamp01(tile.v);
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        for (const tile of this.tiles) this.stepTile(tile, dt, t);

        const cols = 2;
        const pad = 10;
        const rows = Math.ceil(this.tiles.length / cols);
        const tw = (w - pad * (cols + 1)) / cols;
        const th = (h - pad * (rows + 1)) / rows;

        c.font = `${Math.max(12, Math.floor(w / 28))}px monospace`;

        let warn = 0;
        for (let i = 0; i < this.tiles.length; i++) {
            const r = Math.floor(i / cols);
            const col = i % cols;
            const x = pad + col * (tw + pad);
            const y = pad + r * (th + pad);

            const { name, v } = this.tiles[i];
            if (v > 0.88) warn++;

            c.fillStyle = "rgba(0,0,0,0.35)";
            c.fillRect(x, y, tw, th);

            c.strokeStyle = "rgba(0,255,204,0.18)";
            c.strokeRect(x, y, tw, th);

            c.fillStyle = "rgba(0,255,204,0.85)";
            c.fillText(name, x + 10, y + 18);

            // bar
            c.strokeStyle = "rgba(0,255,204,0.22)";
            c.strokeRect(x + 10, y + th - 18, tw - 20, 10);

            const a = 0.22 + v * 0.25;
            c.fillStyle = `rgba(0,255,204,${a})`;
            c.fillRect(x + 10, y + th - 18, (tw - 20) * v, 10);

            c.fillStyle = "rgba(0,255,204,0.65)";
            c.fillText(v.toFixed(3), x + 10, y + th - 26);

            // small “mode label”
            c.fillStyle = "rgba(0,255,204,0.38)";
            c.fillText(this.tiles[i].mode, x + 10, y + 34);
        }

        this.badgeEl.textContent = warn ? `WARN ${warn}` : "OK";
    }
}
