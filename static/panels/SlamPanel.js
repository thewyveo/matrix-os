import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class SlamPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "NAV · slam map",
            badge: "POSE",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        // pseudo-3D points
        this.N = 1400;
        this.pts = new Array(this.N).fill(0).map(() => ({
            x: (Math.random() * 2 - 1),
            y: (Math.random() * 2 - 1),
            z: (Math.random() * 2 - 1),
            a: 0.05 + Math.random() * 0.18
        }));

        // pose graph nodes
        this.nodes = [];
        const M = 24;
        let px = 0, py = 0;
        for (let i = 0; i < M; i++) {
            px += (Math.random() * 2 - 1) * 0.12;
            py += (Math.random() * 2 - 1) * 0.12;
            this.nodes.push({ x: px, y: py, p: Math.random() });
        }

        this.yaw = Math.random() * Math.PI * 2;
        this.pitch = (Math.random() * 0.6 - 0.3);
        this.lock = 0.5 + Math.random() * 0.4;
        this.hit = 0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.012)";
        const off = Math.floor((t * 52) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        const cx = x0 + W / 2, cy = y0 + H / 2;
        const S = Math.min(W, H) * 0.42;

        // camera motion
        this.yaw += dt * 0.22;
        this.pitch = lerp(this.pitch, 0.18 * Math.sin(t * 0.22), 1 - Math.pow(0.001, dt));
        this.lock = clamp01(lerp(this.lock, 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.17 + 1.1)), 1 - Math.pow(0.001, dt)));

        // occasional plane "hit" marker pulse
        const trig = (Math.sin(t * 0.7) + Math.sin(t * 1.3 + 1.2) + Math.sin(t * 0.31 + 0.3));
        const hitNow = trig > 2.5 ? 1 : 0;
        this.hit = lerp(this.hit, hitNow, 1 - Math.pow(0.0002, dt));

        // projection helpers
        const cyaw = Math.cos(this.yaw), syaw = Math.sin(this.yaw);
        const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);

        function proj(P) {
            // rotate around Y (yaw)
            let x = P.x * cyaw + P.z * syaw;
            let z = -P.x * syaw + P.z * cyaw;
            let y = P.y;

            // rotate around X (pitch)
            let y2 = y * cp - z * sp;
            let z2 = y * sp + z * cp;

            // perspective
            const d = 2.6;
            const k = d / (d + z2);
            return { sx: x * k, sy: y2 * k, sz: z2, k };
        }

        // faint grid plane
        c.strokeStyle = "rgba(0,255,204,0.05)";
        c.lineWidth = 1;
        const gridN = 10;
        for (let i = -gridN; i <= gridN; i++) {
            const a = i / gridN;
            c.beginPath();
            c.moveTo(cx + (-1) * S, cy + a * S * 0.55);
            c.lineTo(cx + (1) * S, cy + a * S * 0.55);
            c.stroke();
        }

        // draw point cloud
        for (const p of this.pts) {
            const q = proj(p);
            const px = cx + q.sx * S;
            const py = cy - q.sy * S * 0.75;

            // depth fade
            const depth = clamp01((q.sz + 2.0) / 4.0);
            const a = p.a * (0.25 + 0.75 * depth);

            c.fillStyle = `rgba(0,255,204,${a})`;
            c.fillRect(px, py, 1.2, 1.2);
        }

        // plane detection line flashes
        if (this.hit > 0.15) {
            const a = 0.06 + 0.18 * this.hit * (0.5 + 0.5 * Math.sin(t * 10));
            c.strokeStyle = `rgba(0,255,204,${a})`;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(x0 + 12, cy + S * 0.18);
            c.lineTo(x0 + W - 12, cy - S * 0.12);
            c.stroke();
            c.beginPath();
            c.moveTo(x0 + 12, cy - S * 0.22);
            c.lineTo(x0 + W - 12, cy + S * 0.08);
            c.stroke();
        }

        // pose graph overlay (bottom-right)
        const pgW = Math.max(160, Math.floor(W * 0.30));
        const pgH = Math.max(90, Math.floor(H * 0.32));
        const pgX = x0 + W - pgW - 10;
        const pgY = y0 + H - pgH - 10;

        c.fillStyle = "rgba(0,0,0,0.35)";
        c.fillRect(pgX, pgY, pgW, pgH);
        c.strokeStyle = "rgba(0,255,204,0.10)";
        c.lineWidth = 2;
        c.strokeRect(pgX, pgY, pgW, pgH);

        // update node phases
        for (const n of this.nodes) n.p = (n.p + dt * 0.18) % 1;

        // edges
        c.strokeStyle = "rgba(0,255,204,0.08)";
        c.lineWidth = 1.5;
        for (let i = 1; i < this.nodes.length; i++) {
            const a = this.nodes[i - 1], b = this.nodes[i];
            const ax = pgX + pgW * 0.5 + a.x * pgW * 0.25;
            const ay = pgY + pgH * 0.5 + a.y * pgH * 0.25;
            const bx = pgX + pgW * 0.5 + b.x * pgW * 0.25;
            const by = pgY + pgH * 0.5 + b.y * pgH * 0.25;
            c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
        }

        // nodes (with a moving "active pose")
        const active = Math.floor((t * 1.2) % this.nodes.length);
        for (let i = 0; i < this.nodes.length; i++) {
            const n = this.nodes[i];
            const ax = pgX + pgW * 0.5 + n.x * pgW * 0.25;
            const ay = pgY + pgH * 0.5 + n.y * pgH * 0.25;
            const glow = (i === active) ? (0.25 + 0.25 * (0.5 + 0.5 * Math.sin(t * 9))) : 0.10;
            c.fillStyle = `rgba(0,255,204,${glow})`;
            c.beginPath(); c.arc(ax, ay, i === active ? 3.2 : 2.0, 0, Math.PI * 2); c.fill();
        }

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`pose ${(active).toString().padStart(2, "0")}/${this.nodes.length}`, x0 + 8, 16);
        c.fillText(`map pts ${this.N}`, x0 + 150, 16);
        c.fillText(`plane ${(this.hit * 100).toFixed(0)}%`, x0 + 280, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.lock < 0.45 && blink > 0.35) ? "DRIFT" : "POSE";
    }
}
