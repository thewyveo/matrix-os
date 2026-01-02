import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class TernaryPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "STAT · mixture model",
            badge: "DRIFT",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.N = 900;
        this.p = new Array(this.N).fill(0).map(() => this.randBary());

        this.c1 = this.randBary();
        this.c2 = this.randBary();
        this.c3 = this.randBary();

        this.ent = 0.4;
        this.drift = 0.0;
    }

    randBary() {
        let a = Math.random(), b = Math.random(), c = Math.random();
        const s = a + b + c;
        return { a: a / s, b: b / s, c: c / s };
    }

    toXY(bary, A, B, C) {
        // barycentric -> cartesian
        const x = bary.a * A.x + bary.b * B.x + bary.c * C.x;
        const y = bary.a * A.y + bary.b * B.y + bary.c * C.y;
        return { x, y };
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        c.fillStyle = "rgba(0,255,204,0.012)";
        const off = Math.floor((t * 52) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        const pad = 14;
        const triW = W - pad * 2;
        const triH = H - pad * 2;

        // triangle vertices
        const A = { x: x0 + pad + triW * 0.50, y: y0 + pad + triH * 0.10 };
        const B = { x: x0 + pad + triW * 0.12, y: y0 + pad + triH * 0.90 };
        const Cc = { x: x0 + pad + triW * 0.88, y: y0 + pad + triH * 0.90 };

        // triangle frame
        c.strokeStyle = "rgba(0,255,204,0.12)";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.lineTo(Cc.x, Cc.y); c.closePath();
        c.stroke();

        // grid lines inside triangle
        c.strokeStyle = "rgba(0,255,204,0.05)";
        c.lineWidth = 1;
        for (let k = 1; k < 6; k++) {
            const f = k / 6;
            // lines parallel to BC (vary a)
            const P1 = this.toXY({ a: f, b: 1 - f, c: 0 }, A, B, Cc);
            const P2 = this.toXY({ a: f, b: 0, c: 1 - f }, A, B, Cc);
            c.beginPath(); c.moveTo(P1.x, P1.y); c.lineTo(P2.x, P2.y); c.stroke();

            // lines parallel to AC (vary b)
            const Q1 = this.toXY({ a: 1 - f, b: f, c: 0 }, A, B, Cc);
            const Q2 = this.toXY({ a: 0, b: f, c: 1 - f }, A, B, Cc);
            c.beginPath(); c.moveTo(Q1.x, Q1.y); c.lineTo(Q2.x, Q2.y); c.stroke();

            // lines parallel to AB (vary c)
            const R1 = this.toXY({ a: 1 - f, b: 0, c: f }, A, B, Cc);
            const R2 = this.toXY({ a: 0, b: 1 - f, c: f }, A, B, Cc);
            c.beginPath(); c.moveTo(R1.x, R1.y); c.lineTo(R2.x, R2.y); c.stroke();
        }

        // drift cluster centers gently
        const wob = (b, sp, ph) => clamp01(b + 0.08 * Math.sin(t * sp + ph));
        const renorm = (x, y, z) => {
            x = clamp01(x); y = clamp01(y); z = clamp01(z);
            const s = x + y + z + 1e-9;
            return { a: x / s, b: y / s, c: z / s };
        };

        this.c1 = renorm(wob(this.c1.a, 0.18, 0.2), wob(this.c1.b, 0.15, 1.3), wob(this.c1.c, 0.16, 2.1));
        this.c2 = renorm(wob(this.c2.a, 0.14, 2.2), wob(this.c2.b, 0.17, 0.8), wob(this.c2.c, 0.13, 1.7));
        this.c3 = renorm(wob(this.c3.a, 0.16, 1.1), wob(this.c3.b, 0.14, 2.5), wob(this.c3.c, 0.19, 0.4));

        // point updates: softly attracted to nearest centroid, plus noise
        let driftAcc = 0;
        for (let i = 0; i < this.N; i++) {
            const p = this.p[i];

            // choose nearest centroid by L2 in bary space
            const d1 = (p.a - this.c1.a) ** 2 + (p.b - this.c1.b) ** 2 + (p.c - this.c1.c) ** 2;
            const d2 = (p.a - this.c2.a) ** 2 + (p.b - this.c2.b) ** 2 + (p.c - this.c2.c) ** 2;
            const d3 = (p.a - this.c3.a) ** 2 + (p.b - this.c3.b) ** 2 + (p.c - this.c3.c) ** 2;
            let tgt = this.c1; let d = d1;
            if (d2 < d) { d = d2; tgt = this.c2; }
            if (d3 < d) { d = d3; tgt = this.c3; }

            const k = 0.35;
            const na = (Math.random() - 0.5) * 0.02;
            const nb = (Math.random() - 0.5) * 0.02;
            const nc = (Math.random() - 0.5) * 0.02;

            p.a = lerp(p.a, tgt.a, k * dt) + na;
            p.b = lerp(p.b, tgt.b, k * dt) + nb;
            p.c = lerp(p.c, tgt.c, k * dt) + nc;

            // renormalize
            const s = Math.max(1e-9, p.a + p.b + p.c);
            p.a /= s; p.b /= s; p.c /= s;

            driftAcc += Math.sqrt(d);
        }

        this.drift = 0.92 * this.drift + 0.08 * clamp01(driftAcc / this.N);

        // entropy estimate from centroid mixture weights (fake but plausible)
        const w1 = this.c1.a, w2 = this.c2.b, w3 = this.c3.c;
        const ws = w1 + w2 + w3 + 1e-9;
        const q1 = w1 / ws, q2 = w2 / ws, q3 = w3 / ws;
        const Hs = -(q1 * Math.log(q1 + 1e-9) + q2 * Math.log(q2 + 1e-9) + q3 * Math.log(q3 + 1e-9)) / Math.log(3);
        this.ent = 0.9 * this.ent + 0.1 * Hs;

        // draw points
        c.save();
        c.beginPath();
        c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.lineTo(Cc.x, Cc.y); c.closePath();
        c.clip();

        for (let i = 0; i < this.N; i++) {
            const p = this.p[i];
            const q = this.toXY(p, A, B, Cc);
            c.fillStyle = "rgba(0,255,204,0.10)";
            c.fillRect(q.x, q.y, 1.2, 1.2);
        }

        // centroids
        const drawCent = (bary, alpha) => {
            const q = this.toXY(bary, A, B, Cc);
            c.fillStyle = `rgba(0,255,204,${alpha})`;
            c.beginPath(); c.arc(q.x, q.y, 3.2, 0, Math.PI * 2); c.fill();
            c.fillStyle = `rgba(0,255,204,${alpha * 0.20})`;
            c.beginPath(); c.arc(q.x, q.y, 16, 0, Math.PI * 2); c.fill();
        };
        drawCent(this.c1, 0.28);
        drawCent(this.c2, 0.24);
        drawCent(this.c3, 0.22);

        c.restore();

        // vertex labels
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText("A", A.x - 4, A.y - 8);
        c.fillText("B", B.x - 12, B.y + 14);
        c.fillText("C", Cc.x + 6, Cc.y + 14);

        // HUD
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`entropy ${(this.ent * 100).toFixed(0)}%`, x0 + 8, 16);
        c.fillText(`drift ${(this.drift * 100).toFixed(0)}%`, x0 + 160, 16);
        c.fillText(`clusters 3`, x0 + 300, 16);

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.drift > 0.55 && blink > 0.35) ? "SHIFT" : "DRIFT";
    }
}
