import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

export class CombinedFieldPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "FIELD · interference × attention",
            badge: "FUSED",
            spanX, spanY
        });

        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);

        this.ctx = this.canvas.getContext("2d");

        // persistent “attention hotspots” that drift slowly
        this.hot = Array.from({ length: 6 }, () => ({
            x: Math.random(),
            y: Math.random(),
            vx: (Math.random() - 0.5) * 0.02,
            vy: (Math.random() - 0.5) * 0.02,
            w: 0.25 + Math.random() * 0.35
        }));
    }

    update({ dt, t, mouseX, mouseY }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // soft persistence
        c.fillStyle = "rgba(0,0,0,0.22)";
        c.fillRect(0, 0, w, h);

        // drift hotspots
        for (const H of this.hot) {
            H.x += H.vx * dt;
            H.y += H.vy * dt;
            if (H.x < 0) { H.x = 0; H.vx *= -1; }
            if (H.x > 1) { H.x = 1; H.vx *= -1; }
            if (H.y < 0) { H.y = 0; H.vy *= -1; }
            if (H.y > 1) { H.y = 1; H.vy *= -1; }
        }

        // wave sources: 2 main + mouse “probe”
        const s1 = { x: 0.30 * w + Math.sin(t * 0.55) * w * 0.10, y: 0.40 * h + Math.cos(t * 0.45) * h * 0.06 };
        const s2 = { x: 0.70 * w + Math.cos(t * 0.50) * w * 0.10, y: 0.60 * h + Math.sin(t * 0.40) * h * 0.06 };
        const s3 = { x: (0.5 + 0.35 * mouseX) * w, y: (0.5 - 0.35 * mouseY) * h };

        const gx = 56, gy = 36;
        const cw = w / gx, ch = h / gy;

        // fused field per cell:
        //  - interference phase waves
        //  - attention gaussian hotspots
        //  - micro-noise shimmer
        for (let y = 0; y < gy; y++) {
            for (let x = 0; x < gx; x++) {
                const px = (x + 0.5) * cw;
                const py = (y + 0.5) * ch;

                const r1 = Math.hypot(px - s1.x, py - s1.y) + 0.001;
                const r2 = Math.hypot(px - s2.x, py - s2.y) + 0.001;
                const r3 = Math.hypot(px - s3.x, py - s3.y) + 0.001;

                const wave =
                    0.95 * Math.sin(r1 * 0.060 - t * 3.10) +
                    0.85 * Math.sin(r2 * 0.058 - t * 2.75) +
                    0.55 * Math.sin(r3 * 0.070 - t * 3.80);

                let attn = 0;
                for (const H of this.hot) {
                    const dx = (px / w) - H.x;
                    const dy = (py / h) - H.y;
                    const d2 = dx * dx + dy * dy;
                    attn += Math.exp(-d2 / (H.w * H.w));
                }
                attn = Math.min(1.5, attn);

                const shimmer = Math.sin((x * 0.7 + y * 0.9) + t * 6.0) * 0.08;

                // fuse
                const fused = 0.55 * (wave * 0.5 + 0.5) + 0.45 * Math.min(1, attn * 0.65) + shimmer;
                const v = Math.max(0, Math.min(1, fused));

                const a = 0.03 + v * 0.28;
                c.fillStyle = `rgba(0,255,204,${a})`;
                c.fillRect(x * cw, y * ch, cw + 0.5, ch + 0.5);
            }
        }

        // grid overlay
        c.strokeStyle = "rgba(0,255,204,0.10)";
        c.lineWidth = 1;
        for (let i = 0; i <= gx; i += 2) {
            c.beginPath();
            c.moveTo(i * cw, 0);
            c.lineTo(i * cw, h);
            c.stroke();
        }
        for (let j = 0; j <= gy; j += 2) {
            c.beginPath();
            c.moveTo(0, j * ch);
            c.lineTo(w, j * ch);
            c.stroke();
        }

        // sources markers
        const dot = (x, y, alpha) => {
            c.fillStyle = `rgba(0,255,204,${alpha})`;
            c.beginPath();
            c.arc(x, y, 4.5, 0, Math.PI * 2);
            c.fill();
        };
        dot(s1.x, s1.y, 0.65);
        dot(s2.x, s2.y, 0.55);
        dot(s3.x, s3.y, 0.85);

        const peak = 0.5 + 0.5 * Math.sin(t * 1.2);
        this.badgeEl.textContent = peak > 0.85 ? "FUSED · PEAK" : "FUSED";
    }
}
