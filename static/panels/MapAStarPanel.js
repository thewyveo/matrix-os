import { makeWindow, fitCanvasToCSS } from "../util/dom.js";
function key(x, y) { return `${x},${y}`; }

function astar(grid, W, H, start, goal) {
    const open = [];
    const came = new Map();
    const g = new Map();
    const f = new Map();
    function h(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }

    const sk = key(start.x, start.y);
    g.set(sk, 0);
    f.set(sk, h(start, goal));
    open.push(start);
    const inOpen = new Set([sk]);
    const visited = new Set();

    while (open.length) {
        let bestIdx = 0;
        let best = open[0];
        let bestF = f.get(key(best.x, best.y)) ?? Infinity;
        for (let i = 1; i < open.length; i++) {
            const n = open[i];
            const nf = f.get(key(n.x, n.y)) ?? Infinity;
            if (nf < bestF) { bestF = nf; bestIdx = i; best = n; }
        }
        open.splice(bestIdx, 1);
        inOpen.delete(key(best.x, best.y));

        const bk = key(best.x, best.y);
        visited.add(bk);

        if (best.x === goal.x && best.y === goal.y) {
            const path = [];
            let curK = key(goal.x, goal.y);
            while (curK) {
                const [cx, cy] = curK.split(",").map(Number);
                path.push({ x: cx, y: cy });
                curK = came.get(curK);
            }
            path.reverse();
            return { path, visited };
        }

        const neighbors = [
            { x: best.x + 1, y: best.y }, { x: best.x - 1, y: best.y },
            { x: best.x, y: best.y + 1 }, { x: best.x, y: best.y - 1 },
        ];

        for (const nb of neighbors) {
            if (nb.x < 0 || nb.y < 0 || nb.x >= W || nb.y >= H) continue;
            if (grid[nb.y][nb.x] === 1) continue;

            const nk = key(nb.x, nb.y);
            const curG = g.get(bk) ?? Infinity;
            const tent = curG + 1;

            if (tent < (g.get(nk) ?? Infinity)) {
                came.set(nk, bk);
                g.set(nk, tent);
                f.set(nk, tent + h(nb, goal));
                if (!inOpen.has(nk)) {
                    open.push(nb);
                    inOpen.add(nk);
                }
            }
        }
    }
    return { path: null, visited };
}

export class MapAStarPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "MAP · builder + A* animated reveal",
            badge: "PATH",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.W = 48;
        this.H = 24;
        this.grid = [];
        this.start = { x: 1, y: 1 };
        this.goal = { x: this.W - 2, y: this.H - 2 };

        this.path = null;
        this.visited = new Set();

        this.revealIdx = 0;
        this.revealTimer = 0;

        this.state = "reveal";
        this.stateT = 0;

        this.rebuild();
    }

    rebuild() {
        this.grid = Array.from({ length: this.H }, () => Array(this.W).fill(0));
        for (let k = 0; k < 85; k++) {
            const rx = Math.floor(Math.random() * this.W);
            const ry = Math.floor(Math.random() * this.H);
            const rw = 1 + Math.floor(Math.random() * 7);
            const rh = 1 + Math.floor(Math.random() * 4);
            for (let y = ry; y < ry + rh; y++) {
                for (let x = rx; x < rx + rw; x++) {
                    if (x >= 0 && y >= 0 && x < this.W && y < this.H) this.grid[y][x] = 1;
                }
            }
        }

        this.start = { x: 1, y: 1 };
        this.goal = { x: this.W - 2, y: this.H - 2 };
        this.grid[this.start.y][this.start.x] = 0;
        this.grid[this.goal.y][this.goal.x] = 0;

        const res = astar(this.grid, this.W, this.H, this.start, this.goal);
        this.path = res.path;
        this.visited = res.visited;

        if (!this.path) return this.rebuild();

        this.revealIdx = 0;
        this.revealTimer = 0;
        this.state = "reveal";
        this.stateT = 0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        const cellW = w / this.W;
        const cellH = h / this.H;

        this.stateT += dt;

        if (this.state === "reveal") {
            this.revealTimer += dt;
            while (this.revealTimer >= 0.02) {
                this.revealTimer -= 0.02;
                this.revealIdx = Math.min(this.path.length, this.revealIdx + 1);
                if (this.revealIdx >= this.path.length) {
                    this.state = "hold";
                    this.stateT = 0;
                    break;
                }
            }
        } else if (this.state === "hold") {
            // ✅ 3× faster move-on: 1.6 -> 0.53
            if (this.stateT > 0.1) {
                this.state = "rebuild";
                this.stateT = 0;
            }
        } else if (this.state === "rebuild") {
            if (this.stateT > 0.10) this.rebuild();
        }

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        for (let y = 0; y < this.H; y++) {
            for (let x = 0; x < this.W; x++) {
                if (this.grid[y][x] === 1) {
                    c.fillStyle = "rgba(0,255,204,0.08)";
                    c.fillRect(x * cellW, y * cellH, cellW, cellH);
                }
            }
        }

        const shimmer = 0.06 + 0.06 * (0.5 + 0.5 * Math.sin(t * 5.0));
        c.fillStyle = `rgba(0,255,204,${shimmer})`;
        let count = 0;
        for (const vk of this.visited) {
            if ((count++ % 6) !== 0) continue;
            const [vx, vy] = vk.split(",").map(Number);
            c.fillRect(vx * cellW, vy * cellH, cellW, cellH);
        }

        if (this.path) {
            const pulse = 0.65 + 0.35 * Math.sin(t * 4.2);
            const alpha = this.state === "hold" ? (0.30 + 0.45 * pulse) : (0.18 + 0.55 * pulse);

            c.fillStyle = `rgba(0,255,204,${alpha})`;
            for (let i = 0; i < this.revealIdx; i++) {
                const p = this.path[i];
                c.fillRect(p.x * cellW, p.y * cellH, cellW, cellH);
            }

            if (this.state === "reveal" && this.revealIdx < this.path.length) {
                const p = this.path[this.revealIdx];
                c.fillStyle = "rgba(0,255,204,0.95)";
                c.fillRect(p.x * cellW, p.y * cellH, cellW, cellH);
            }
        }

        c.fillStyle = "rgba(0,255,204,0.65)";
        c.fillRect(this.start.x * cellW, this.start.y * cellH, cellW, cellH);
        c.fillStyle = "rgba(0,255,204,0.95)";
        c.fillRect(this.goal.x * cellW, this.goal.y * cellH, cellW, cellH);

        c.strokeStyle = "rgba(0,255,204,0.08)";
        c.lineWidth = 1;
        for (let x = 0; x <= this.W; x += 2) {
            c.beginPath(); c.moveTo(x * cellW, 0); c.lineTo(x * cellW, h); c.stroke();
        }
        for (let y = 0; y <= this.H; y += 2) {
            c.beginPath(); c.moveTo(0, y * cellH); c.lineTo(w, y * cellH); c.stroke();
        }

        this.badgeEl.textContent = this.path ? `PATH ${this.path.length} · step ${this.revealIdx}` : "NO PATH";
    }
}
