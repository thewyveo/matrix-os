import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class PhysicsFieldLinesPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "PHYS · dynamic field tracers (diverse)",
            badge: "E×∇",
            spanX, spanY
        });
        this.root = root;
        this.root.classList.add("no-scanlines");
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);

        this.ctx = this.canvas.getContext("2d");

        this.tracers = [];
        const N = 110;
        for (let i = 0; i < N; i++) {
            const mode = ["line", "spark", "ribbon"][Math.floor(Math.random() * 3)];
            this.tracers.push({
                x: Math.random(),
                y: Math.random(),
                life: 0.35 + Math.random() * 0.95,
                dir: Math.random() < 0.5 ? 1 : -1,
                speed: 0.18 + Math.random() * 0.55,
                mode,
                hue: 0, // keeps same palette (we’ll just change opacity)
                jitter: Math.random() * 2 * Math.PI,
                width: mode === "ribbon" ? (1.0 + Math.random() * 2.2) : (0.8 + Math.random() * 1.6),
                tail: [],
            });
        }

        this.flash = 0;
    }

    // time-varying multi-charge field + curl noise
    field(px, py, charges, t) {
        let fx = 0, fy = 0;

        for (const ch of charges) {
            const dx = px - ch.x;
            const dy = py - ch.y;
            const r2 = dx * dx + dy * dy + 0.0018;
            const inv = ch.q / r2;
            fx += dx * inv;
            fy += dy * inv;
        }

        // “curl-ish” drift (makes it feel alive + prevents uniformity)
        const s = 0.18 + 0.10 * Math.sin(t * 0.55);
        fx += Math.sin((px * 7.0 + py * 5.5) + t * 1.65) * s;
        fy += Math.cos((px * 6.2 - py * 6.7) - t * 1.35) * s;

        // shearing component
        const shear = 0.10 * Math.sin(t * 0.9);
        fx += (py - 0.5) * shear;
        fy -= (px - 0.5) * shear;

        return { fx, fy };
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // cinematic persistence
        c.fillStyle = "rgba(0,0,0,0.14)";
        c.fillRect(0, 0, w, h);

        // occasional global flash burst
        if (Math.random() < dt * 0.22) this.flash = 1.0;
        this.flash = Math.max(0, this.flash - dt * 1.5);

        // moving charges (more variety)
        const charges = [
            { x: 0.28 + 0.10 * Math.sin(t * 0.72), y: 0.52 + 0.12 * Math.cos(t * 0.48), q: 1.9 },
            { x: 0.72 + 0.10 * Math.cos(t * 0.60), y: 0.48 + 0.12 * Math.sin(t * 0.52), q: -1.9 },
            { x: 0.52 + 0.15 * Math.sin(t * 0.28 + 1.1), y: 0.30 + 0.10 * Math.cos(t * 0.86 + 0.3), q: 0.9 * Math.sin(t * 0.55) },
            { x: 0.50 + 0.18 * Math.cos(t * 0.31 + 2.3), y: 0.70 + 0.08 * Math.sin(t * 0.77 + 1.9), q: -0.7 * Math.cos(t * 0.6) }
        ];

        // background “vector field sample arrows”
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1;
        const sx = 10, sy = 8;
        for (let j = 1; j < sy; j++) {
            for (let i = 1; i < sx; i++) {
                const px = i / (sx);
                const py = j / (sy);
                const { fx, fy } = this.field(px, py, charges, t);
                const mag = Math.hypot(fx, fy) + 1e-6;
                const ax = fx / mag, ay = fy / mag;
                const x0 = px * w, y0 = py * h;
                const L = 10;
                c.beginPath();
                c.moveTo(x0, y0);
                c.lineTo(x0 + ax * L, y0 + ay * L);
                c.stroke();
            }
        }

        // tracers
        for (const tr of this.tracers) {
            tr.life -= dt * (0.09 + 0.08 * Math.random());
            if (tr.life <= 0) {
                tr.x = Math.random();
                tr.y = Math.random();
                tr.life = 0.35 + Math.random() * 1.0;
                tr.dir = Math.random() < 0.5 ? 1 : -1;
                tr.speed = 0.18 + Math.random() * 0.65;
                tr.mode = ["line", "spark", "ribbon"][Math.floor(Math.random() * 3)];
                tr.width = tr.mode === "ribbon" ? (1.2 + Math.random() * 2.4) : (0.8 + Math.random() * 1.6);
                tr.tail.length = 0;
            }

            let x = tr.x, y = tr.y;
            const steps = tr.mode === "spark" ? 10 : (tr.mode === "ribbon" ? 22 : 16);

            // stroke intensity
            const glow = 0.12 + 0.50 * tr.life;
            const flashBoost = this.flash * 0.35;

            // Build path
            const pts = [];
            pts.push({ x, y });

            for (let i = 0; i < steps; i++) {
                const { fx, fy } = this.field(x, y, charges, t);
                const mag = Math.hypot(fx, fy) + 1e-6;

                // jitter and curvature diversity
                tr.jitter += dt * (0.8 + tr.speed * 1.4);
                const jx = Math.sin(tr.jitter + i * 0.7) * 0.06;
                const jy = Math.cos(tr.jitter - i * 0.6) * 0.06;

                x += (fx / mag + jx) * dt * tr.speed * tr.dir;
                y += (fy / mag + jy) * dt * tr.speed * tr.dir;

                // wrap
                if (x < 0) x += 1; if (x > 1) x -= 1;
                if (y < 0) y += 1; if (y > 1) y -= 1;

                pts.push({ x, y });
            }

            // add tail history for ribbons
            tr.tail.push(pts[pts.length - 1]);
            if (tr.tail.length > 26) tr.tail.shift();

            // draw main line (multiple passes for glow)
            const drawPath = (alpha, lw) => {
                c.strokeStyle = `rgba(0,255,204,${alpha})`;
                c.lineWidth = lw;
                c.beginPath();
                for (let i = 0; i < pts.length; i++) {
                    const p = pts[i];
                    const X = p.x * w, Y = p.y * h;
                    if (i === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
                }
                c.stroke();
            };

            drawPath((0.08 + glow * 0.12 + flashBoost), tr.width * 4.2);
            drawPath((0.12 + glow * 0.18 + flashBoost), tr.width * 2.3);
            drawPath((0.22 + glow * 0.28 + flashBoost), tr.width * 1.2);

            // extra visuals by mode
            if (tr.mode === "spark") {
                // sparks: draw dot bursts along path
                const head = pts[pts.length - 1];
                c.fillStyle = `rgba(0,255,204,${0.45 + glow * 0.35 + flashBoost})`;
                c.beginPath(); c.arc(head.x * w, head.y * h, 2.0 + 3.0 * tr.life, 0, Math.PI * 2); c.fill();
            } else if (tr.mode === "ribbon") {
                // ribbon: show a trailing polyline
                c.strokeStyle = `rgba(0,255,204,${0.10 + 0.18 * tr.life})`;
                c.lineWidth = 2.2;
                c.beginPath();
                for (let i = 0; i < tr.tail.length; i++) {
                    const p = tr.tail[i];
                    const X = p.x * w, Y = p.y * h;
                    if (i === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
                }
                c.stroke();
            }

            tr.x = pts[pts.length - 1].x;
            tr.y = pts[pts.length - 1].y;
        }

        // charge markers (with pulsing rings)
        for (const ch of charges) {
            const cx = ch.x * w, cy = ch.y * h;
            const sign = ch.q >= 0 ? 1 : -1;
            const a = ch.q >= 0 ? 0.70 : 0.35;

            c.fillStyle = `rgba(0,255,204,${a + this.flash * 0.18})`;
            c.beginPath(); c.arc(cx, cy, 6.0, 0, Math.PI * 2); c.fill();

            const rings = 3;
            for (let k = 1; k <= rings; k++) {
                const rr = 10 + k * 10 + 6 * Math.sin(t * 1.3 + k + sign);
                c.strokeStyle = `rgba(0,255,204,${0.05 + 0.05 * k + this.flash * 0.10})`;
                c.lineWidth = 1;
                c.beginPath(); c.arc(cx, cy, rr, 0, Math.PI * 2); c.stroke();
            }
        }

        const mood = 0.5 + 0.5 * Math.sin(t * 1.1);
        this.badgeEl.textContent = (this.flash > 0.35 || mood > 0.86) ? "E×∇ BURST" : "E×∇ LIVE";
    }
}
