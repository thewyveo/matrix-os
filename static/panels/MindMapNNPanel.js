import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

export class MindMapNNPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "NN · mindmap graph (active)",
            badge: "ATTN",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        // nodes + edges
        this.nodes = [];
        const N = 28;
        for (let i = 0; i < N; i++) {
            this.nodes.push({
                x: Math.random(),
                y: Math.random(),
                vx: (Math.random() - 0.5) * 0.05,
                vy: (Math.random() - 0.5) * 0.05,
                a: 0.2 + Math.random() * 0.3,
                pulse: Math.random() * 6,
                label: (Math.random() < 0.5 ? "tok" : "hid") + "-" + randInt(10, 99),
                heat: 0
            });
        }

        this.edges = [];
        for (let i = 0; i < N; i++) {
            const deg = 2 + randInt(0, 3);
            for (let k = 0; k < deg; k++) {
                const j = randInt(0, N - 1);
                if (j !== i) this.edges.push([i, j]);
            }
        }

        this.flashes = []; // {x,y,a}
    }

    update({ dt, t, mouseX, mouseY }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.fillStyle = "rgba(0,0,0,0.18)";
        c.fillRect(0, 0, w, h);

        // drift nodes
        for (const n of this.nodes) {
            n.vx += (Math.random() - 0.5) * 0.01 * dt;
            n.vy += (Math.random() - 0.5) * 0.01 * dt;
            // mild attraction to center (stability)
            const ax = (0.5 - n.x) * 0.03;
            const ay = (0.5 - n.y) * 0.03;
            n.vx += ax * dt; n.vy += ay * dt;

            // mild mouse influence
            n.vx += mouseX * 0.004 * dt;
            n.vy += -mouseY * 0.004 * dt;

            n.x += n.vx * dt;
            n.y += n.vy * dt;

            // clamp
            if (n.x < 0) { n.x = 0; n.vx *= -0.6 }
            if (n.x > 1) { n.x = 1; n.vx *= -0.6 }
            if (n.y < 0) { n.y = 0; n.vy *= -0.6 }
            if (n.y > 1) { n.y = 1; n.vy *= -0.6 }

            n.heat = Math.max(0, n.heat - dt * 0.8);
            n.pulse += dt * (0.7 + Math.random() * 0.4);
        }

        // randomly activate a path burst
        if (Math.random() < dt * 0.35) {
            const start = randInt(0, this.nodes.length - 1);
            const hop = randInt(0, this.edges.length - 1);
            const [a, b] = this.edges[hop];
            this.nodes[start].heat = 1.0;
            this.nodes[a].heat = 1.0;
            this.nodes[b].heat = 1.0;
            this.flashes.push({ x: (this.nodes[a].x + this.nodes[b].x) / 2, y: (this.nodes[a].y + this.nodes[b].y) / 2, a: 1.0 });
        }

        // draw edges (glow)
        const drawEdge = (alpha, lw) => {
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = lw;
            for (const [i, j] of this.edges) {
                const A = this.nodes[i], B = this.nodes[j];
                c.beginPath();
                c.moveTo(A.x * w, A.y * h);
                c.lineTo(B.x * w, B.y * h);
                c.stroke();
            }
        };
        drawEdge(0.05, 3.0);
        drawEdge(0.10, 1.6);

        // highlight edges near “hot” nodes
        c.strokeStyle = "rgba(0,255,204,0.28)";
        c.lineWidth = 2.2;
        for (const [i, j] of this.edges) {
            const A = this.nodes[i], B = this.nodes[j];
            const hot = (A.heat > 0.2 || B.heat > 0.2);
            if (!hot) continue;
            c.beginPath();
            c.moveTo(A.x * w, A.y * h);
            c.lineTo(B.x * w, B.y * h);
            c.stroke();
        }

        // draw nodes + labels
        c.font = `${Math.max(10, Math.floor(w / 42))}px monospace`;
        for (const n of this.nodes) {
            const x = n.x * w, y = n.y * h;
            const p = 0.5 + 0.5 * Math.sin(n.pulse);
            const a = 0.18 + 0.18 * p + 0.35 * n.heat;

            // node glow
            c.fillStyle = `rgba(0,255,204,${a * 0.35})`;
            c.beginPath(); c.arc(x, y, 10, 0, Math.PI * 2); c.fill();

            c.fillStyle = `rgba(0,255,204,${0.25 + 0.35 * n.heat + 0.15 * p})`;
            c.beginPath(); c.arc(x, y, 3.0 + 2.0 * p, 0, Math.PI * 2); c.fill();

            c.fillStyle = "rgba(0,255,204,0.55)";
            c.fillText(n.label, x + 8, y - 6);
        }

        // flashes
        for (const f of this.flashes) {
            const x = f.x * w, y = f.y * h;
            c.strokeStyle = `rgba(0,255,204,${0.28 * f.a})`;
            c.lineWidth = 2;
            c.beginPath(); c.arc(x, y, 12 + (1 - f.a) * 28, 0, Math.PI * 2); c.stroke();
            f.a -= dt * 1.4;
        }
        this.flashes = this.flashes.filter(f => f.a > 0);

        const hotCount = this.nodes.reduce((acc, n) => acc + (n.heat > 0.2), 0);
        this.badgeEl.textContent = hotCount > 8 ? "ATTN · BURST" : "ATTN";
    }
}
