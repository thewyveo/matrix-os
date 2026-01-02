import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

export class NeuralLayerFlowPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "NN · layer flow (thinking)",
            badge: "FWD",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        // layers like papers
        this.layerSizes = [10, 24, 32, 16, 8];
        this.activePath = []; // list of edges {L,i -> L+1,j}
        this.pathT = 0;
        this.pathIdx = 0;

        this.sparkA = 0;
        this.lastEnd = null;

        this.reseed();
    }

    reseed() {
        this.activePath = [];
        // build a sequential “edge chain” across layers
        let prev = randInt(0, this.layerSizes[0] - 1);
        for (let L = 0; L < this.layerSizes.length - 1; L++) {
            const next = randInt(0, this.layerSizes[L + 1] - 1);
            this.activePath.push({ L, a: prev, b: next });
            prev = next;
        }
        this.pathIdx = 0;
        this.pathT = 0;
        this.sparkA = 1.0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.fillStyle = "rgba(0,0,0,0.18)";
        c.fillRect(0, 0, w, h);

        const pad = 18;
        const left = pad, right = w - pad;
        const top = pad + 10, bottom = h - pad;
        const L = this.layerSizes.length;

        // positions
        const layerX = (l) => left + (right - left) * (l / (L - 1));
        const nodeY = (l, i) => {
            const n = this.layerSizes[l];
            if (n === 1) return (top + bottom) / 2;
            return top + (bottom - top) * (i / (n - 1));
        };

        // advance active edge chain
        this.pathT += dt;
        // each segment lights for a short time
        const segDur = 0.12; // quick thinking
        while (this.pathT > segDur) {
            this.pathT -= segDur;
            this.pathIdx++;
            this.sparkA = 1.0;
            if (this.pathIdx >= this.activePath.length) {
                // sometimes continue from last end to a fresh reseed
                this.reseed();
                break;
            }
        }
        this.sparkA = Math.max(0, this.sparkA - dt * 2.5);

        // draw faint full connectivity (sparse)
        c.strokeStyle = "rgba(0,255,204,0.05)";
        c.lineWidth = 1;
        for (let l = 0; l < L - 1; l++) {
            for (let i = 0; i < this.layerSizes[l]; i++) {
                // only connect to a few targets for speed/clean look
                for (let k = 0; k < 3; k++) {
                    const j = (i * 7 + k * 5 + l * 11) % this.layerSizes[l + 1];
                    c.beginPath();
                    c.moveTo(layerX(l), nodeY(l, i));
                    c.lineTo(layerX(l + 1), nodeY(l + 1, j));
                    c.stroke();
                }
            }
        }

        // draw nodes
        for (let l = 0; l < L; l++) {
            for (let i = 0; i < this.layerSizes[l]; i++) {
                const x = layerX(l);
                const y = nodeY(l, i);
                c.fillStyle = "rgba(0,255,204,0.16)";
                c.beginPath(); c.arc(x, y, 5.5, 0, Math.PI * 2); c.fill();
                c.fillStyle = "rgba(0,255,204,0.32)";
                c.beginPath(); c.arc(x, y, 2.0, 0, Math.PI * 2); c.fill();
            }
        }

        // active edges chain up to current segment
        const glowEdge = (alpha, lw, upto) => {
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = lw;
            for (let k = 0; k < upto; k++) {
                const e = this.activePath[k];
                const x1 = layerX(e.L), y1 = nodeY(e.L, e.a);
                const x2 = layerX(e.L + 1), y2 = nodeY(e.L + 1, e.b);
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x2, y2);
                c.stroke();
            }
        };

        // previous completed edges (dim glow)
        glowEdge(0.10, 6.0, this.pathIdx);
        glowEdge(0.18, 3.0, this.pathIdx);

        // current edge (bright + pulsing)
        if (this.pathIdx < this.activePath.length) {
            const e = this.activePath[this.pathIdx];
            const x1 = layerX(e.L), y1 = nodeY(e.L, e.a);
            const x2 = layerX(e.L + 1), y2 = nodeY(e.L + 1, e.b);

            const pulse = 0.5 + 0.5 * Math.sin(t * 10.0);
            const a = 0.45 + 0.35 * pulse + 0.25 * this.sparkA;

            c.strokeStyle = `rgba(0,255,204,${a * 0.35})`;
            c.lineWidth = 10;
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();

            c.strokeStyle = `rgba(0,255,204,${a})`;
            c.lineWidth = 3;
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();

            c.fillStyle = `rgba(0,255,204,${a})`;
            c.beginPath(); c.arc(x2, y2, 4.0 + 2.0 * pulse, 0, Math.PI * 2); c.fill();
        }

        // labels top
        c.fillStyle = "rgba(0,255,204,0.55)";
        c.font = `${Math.max(10, Math.floor(w / 70))}px monospace`;
        for (let l = 0; l < L; l++) {
            c.fillText(`L${l}:${this.layerSizes[l]}`, layerX(l) - 18, pad);
        }

        this.badgeEl.textContent = `FWD · hop ${Math.min(this.pathIdx + 1, this.activePath.length)}/${this.activePath.length}`;
    }
}
