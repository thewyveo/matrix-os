import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

export class RadarPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "RADAR · sweep + persistent echoes",
            badge: "PING",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);

        this.ctx = this.canvas.getContext("2d");

        this.targets = Array.from({ length: 22 }, () => ({
            a: Math.random() * Math.PI * 2,
            r: 0.15 + Math.random() * 0.8,
            p: Math.random(),
            intensity: 0.18 + Math.random() * 0.12 // base
        }));
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;
        const cx = w / 2, cy = h / 2;
        const R = Math.min(w, h) * 0.42;

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        // rings
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 1;
        for (let i = 1; i <= 4; i++) {
            c.beginPath();
            c.arc(cx, cy, R * (i / 4), 0, Math.PI * 2);
            c.stroke();
        }

        // crosshair
        c.beginPath(); c.moveTo(cx - R, cy); c.lineTo(cx + R, cy); c.stroke();
        c.beginPath(); c.moveTo(cx, cy - R); c.lineTo(cx, cy + R); c.stroke();

        const ang = (t * 0.9) % (Math.PI * 2);

        // sweep wedge
        for (let k = 0; k < 28; k++) {
            const a2 = ang - k * 0.03;
            const alpha = 0.10 * (1 - k / 28);
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(cx, cy);
            c.lineTo(cx + Math.cos(a2) * R, cy + Math.sin(a2) * R);
            c.stroke();
        }

        // main sweep line
        c.strokeStyle = "rgba(0,255,204,0.8)";
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
        c.stroke();

        // targets with persistent intensity decay
        let echoes = 0;
        for (const tg of this.targets) {
            tg.a += dt * (0.08 * (tg.p - 0.5));
            const x = cx + Math.cos(tg.a) * R * tg.r;
            const y = cy + Math.sin(tg.a) * R * tg.r;

            const diff = Math.atan2(Math.sin(tg.a - ang), Math.cos(tg.a - ang));
            const hit = Math.abs(diff) < 0.06;

            // when hit: bump intensity
            if (hit) {
                tg.intensity = Math.min(1.0, tg.intensity + 0.55);
                echoes++;
            } else {
                // decay slowly back to baseline
                const base = 0.18 + 0.10 * tg.p;
                tg.intensity += (base - tg.intensity) * (1 - Math.pow(0.02, dt)); // smooth decay
            }

            // draw target with glow layers
            c.fillStyle = `rgba(0,255,204,${0.10 + tg.intensity * 0.22})`;
            c.beginPath(); c.arc(x, y, 7.0, 0, Math.PI * 2); c.fill();

            c.fillStyle = `rgba(0,255,204,${0.18 + tg.intensity * 0.55})`;
            c.beginPath(); c.arc(x, y, 3.0, 0, Math.PI * 2); c.fill();
        }

        this.badgeEl.textContent = echoes ? `ECHO ${echoes}` : "PING";
    }
}
