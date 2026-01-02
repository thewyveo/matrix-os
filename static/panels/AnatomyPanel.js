import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function hash01(n) {
    // deterministic-ish pseudo noise
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
}

export class AnatomyPanel {
    constructor({ grid, spanX = 2, spanY = 2 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "BIO · synthetic scan",
            badge: "SCAN",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.scan = 0;
        this.hr = 68;
        this.temp = 36.7;
        this.oxy = 97;
        this.stress = 0.25;
        this.warn = 0;
        this.idA = Math.floor(100000 + Math.random() * 900000);
        this.idB = Math.floor(10000 + Math.random() * 90000);
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // background
        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.52)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.018)";
        const off = Math.floor((t * 55) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // animated vertical scan
        this.scan = (this.scan + dt * 0.24) % 1;

        // vitals drift
        const n = () => (Math.random() - 0.5);
        this.stress = clamp01(this.stress + n() * 0.10 * dt + (0.30 + 0.15 * Math.sin(t * 0.35) - this.stress) * 0.06 * dt);
        this.hr = lerp(this.hr, 62 + 22 * (0.5 + 0.5 * Math.sin(t * 0.9 + this.stress * 1.8)) + 6 * Math.sin(t * 2.3), 1 - Math.pow(0.001, dt));
        this.temp = lerp(this.temp, 36.3 + 1.2 * (0.5 + 0.5 * Math.sin(t * 0.22 + 1.1)) + 0.2 * Math.sin(t * 1.7), 1 - Math.pow(0.001, dt));
        this.oxy = lerp(this.oxy, 96 + 2 * (0.5 + 0.5 * Math.sin(t * 0.28 + 0.4)) - 1.2 * this.stress, 1 - Math.pow(0.001, dt));

        const danger = (this.hr > 95 || this.temp > 37.8 || this.oxy < 94);
        this.warn = clamp01(this.warn + (danger ? dt * 0.8 : -dt * 0.6));

        // layout
        const pad = 12;
        const headerH = 0; // window header is outside canvas; content starts clean
        const cx = w * 0.56;
        const cy = h * 0.54;
        const scale = Math.min(w, h) * 0.38;

        // ====== HUD micro text blocks ======
        const hudText = (x, y, lines, alpha = 0.55, size = 11) => {
            c.fillStyle = `rgba(0,255,204,${alpha})`;
            c.font = `${size}px monospace`;
            for (let i = 0; i < lines.length; i++) {
                c.fillText(lines[i], x, y + i * (size + 2));
            }
        };

        const drawFrame = (x, y, W, H, a = 0.16) => {
            c.strokeStyle = `rgba(0,255,204,${a})`;
            c.lineWidth = 2;
            c.strokeRect(x, y, W, H);
            const s = 12;
            c.strokeStyle = `rgba(0,255,204,${a * 1.2})`;
            c.beginPath();
            c.moveTo(x, y + s); c.lineTo(x, y); c.lineTo(x + s, y);
            c.moveTo(x + W - s, y); c.lineTo(x + W, y); c.lineTo(x + W, y + s);
            c.moveTo(x, y + H - s); c.lineTo(x, y + H); c.lineTo(x + s, y + H);
            c.moveTo(x + W - s, y + H); c.lineTo(x + W, y + H); c.lineTo(x + W, y + H - s);
            c.stroke();
        };

        // ====== anatomy wireframe (torso + head) ======
        const G = (a) => `rgba(0,255,204,${a})`;
        const R = (a) => `rgba(255,80,80,${a})`;
        const Y = (a) => `rgba(255,220,120,${a})`;

        const line = (x1, y1, x2, y2, style, width = 2) => {
            c.strokeStyle = style;
            c.lineWidth = width;
            c.beginPath();
            c.moveTo(x1, y1);
            c.lineTo(x2, y2);
            c.stroke();
        };

        const poly = (pts, style, width = 2, close = false) => {
            c.strokeStyle = style;
            c.lineWidth = width;
            c.beginPath();
            c.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
            if (close) c.closePath();
            c.stroke();
        };

        const glowDot = (x, y, r, alpha = 0.6) => {
            c.fillStyle = G(alpha);
            c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
            c.fillStyle = G(alpha * 0.20);
            c.beginPath(); c.arc(x, y, r * 3.2, 0, Math.PI * 2); c.fill();
        };

        // silhouette guides
        const neckY = cy - scale * 0.72;
        const headY = cy - scale * 0.92;
        const chestY = cy - scale * 0.50;
        const waistY = cy + scale * 0.25;

        // wireframe ribs
        c.strokeStyle = G(0.22);
        c.lineWidth = 2;
        for (let k = 0; k < 8; k++) {
            const yy = chestY + k * (scale * 0.09);
            const rx = scale * (0.40 - k * 0.02);
            c.beginPath();
            c.ellipse(cx, yy, rx, rx * 0.33, 0, Math.PI * 0.12, Math.PI * 0.88);
            c.stroke();
            c.beginPath();
            c.ellipse(cx, yy, rx, rx * 0.33, 0, Math.PI * 1.12, Math.PI * 1.88);
            c.stroke();
        }

        // torso outline
        poly([
            [cx - scale * 0.42, neckY],
            [cx - scale * 0.55, chestY],
            [cx - scale * 0.52, waistY],
            [cx - scale * 0.20, cy + scale * 0.72],
            [cx + scale * 0.20, cy + scale * 0.72],
            [cx + scale * 0.52, waistY],
            [cx + scale * 0.55, chestY],
            [cx + scale * 0.42, neckY],
        ], G(0.35), 2, true);

        // neck + head (simple synth skull)
        poly([
            [cx - scale * 0.12, neckY],
            [cx - scale * 0.18, neckY - scale * 0.10],
            [cx - scale * 0.14, headY],
            [cx, headY - scale * 0.08],
            [cx + scale * 0.14, headY],
            [cx + scale * 0.18, neckY - scale * 0.10],
            [cx + scale * 0.12, neckY],
        ], G(0.30), 2, true);

        // ocular sensor
        const eyePulse = 0.5 + 0.5 * Math.sin(t * 6.5);
        c.fillStyle = R(0.35 + 0.35 * eyePulse);
        c.beginPath();
        c.ellipse(cx + scale * 0.06, headY + scale * 0.10, scale * 0.10, scale * 0.06, 0.1, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = R(0.45);
        c.lineWidth = 2;
        c.stroke();

        // clavicles + spine
        line(cx - scale * 0.30, neckY + scale * 0.10, cx + scale * 0.30, neckY + scale * 0.10, G(0.22), 2);
        line(cx, neckY + scale * 0.10, cx, cy + scale * 0.68, G(0.18), 2);

        // ====== organs highlight (lungs + heart) ======
        const organPulse = 0.5 + 0.5 * Math.sin(t * 3.2 + this.stress * 2.0);
        const scanX = (this.scan * 1.4 - 0.2) * w;

        // lungs
        const lungA = 0.12 + 0.22 * organPulse;
        c.fillStyle = `rgba(255,80,80,${lungA})`;
        c.beginPath();
        c.ellipse(cx - scale * 0.18, chestY + scale * 0.14, scale * 0.16, scale * 0.22, -0.1, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.ellipse(cx + scale * 0.18, chestY + scale * 0.14, scale * 0.16, scale * 0.22, 0.1, 0, Math.PI * 2);
        c.fill();

        // heart
        const heartA = 0.14 + 0.30 * (0.5 + 0.5 * Math.sin(t * 2.2));
        c.fillStyle = `rgba(255,80,80,${heartA})`;
        c.beginPath();
        c.ellipse(cx + scale * 0.02, chestY + scale * 0.26, scale * 0.10, scale * 0.10, 0, 0, Math.PI * 2);
        c.fill();

        // vascular lines
        c.strokeStyle = `rgba(255,80,80,${0.10 + 0.12 * organPulse})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(cx + scale * 0.02, chestY + scale * 0.26);
        c.bezierCurveTo(cx + scale * 0.10, chestY + scale * 0.08, cx + scale * 0.22, neckY + scale * 0.12, cx + scale * 0.14, neckY - scale * 0.06);
        c.stroke();
        c.beginPath();
        c.moveTo(cx + scale * 0.02, chestY + scale * 0.26);
        c.bezierCurveTo(cx - scale * 0.08, chestY + scale * 0.06, cx - scale * 0.26, neckY + scale * 0.14, cx - scale * 0.12, neckY - scale * 0.06);
        c.stroke();

        // ====== scan beam ======
        const beamW = Math.max(18, Math.floor(w * 0.02));
        const beamA = 0.05 + 0.08 * (0.5 + 0.5 * Math.sin(t * 8.0));
        c.fillStyle = `rgba(0,255,204,${beamA})`;
        c.fillRect(scanX - beamW * 0.5, 0, beamW, h);

        // scan edge glow
        c.strokeStyle = `rgba(0,255,204,${0.10 + 0.15 * beamA})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(scanX, 0);
        c.lineTo(scanX, h);
        c.stroke();

        // ====== side HUD frames + bars ======
        const leftPanelW = Math.max(160, Math.floor(w * 0.34));
        const leftPanelH = Math.max(110, Math.floor(h * 0.22));
        drawFrame(pad, pad, leftPanelW, leftPanelH, 0.12);

        const bar = (x, y, W, H, val, label, accent = false) => {
            c.fillStyle = "rgba(0,0,0,0.25)";
            c.fillRect(x, y, W, H);
            c.strokeStyle = "rgba(0,255,204,0.14)";
            c.strokeRect(x, y, W, H);

            const segs = 16;
            for (let i = 0; i < segs; i++) {
                const f0 = i / segs, f1 = (i + 1) / segs;
                const on = val > f0;
                const blink = 0.5 + 0.5 * Math.sin(t * 6 + i * 0.6);
                const a = on ? (0.04 + 0.11 * blink) : 0.02;
                c.fillStyle = accent ? `rgba(255,80,80,${a})` : `rgba(0,255,204,${a})`;
                c.fillRect(x + W * f0 + 1, y + 1, W * (f1 - f0) - 2, H - 2);
            }

            c.fillStyle = "rgba(0,255,204,0.55)";
            c.font = "10px monospace";
            c.fillText(label, x, y - 2);
        };

        hudText(pad + 10, pad + 18, [
            `[NAME]  Flynn.J`,
            `[Mp]    ${this.idA}`,
            `[Gt]    ${this.idB}`,
            `mode    synth-scan`
        ], 0.55, 11);

        // vitals bars (bottom-left-ish)
        const bx = pad + 10;
        const by = pad + leftPanelH + 24;
        bar(bx, by, leftPanelW - 20, 12, clamp01((this.hr - 50) / 80), "HR", true);
        bar(bx, by + 22, leftPanelW - 20, 12, clamp01((this.temp - 35.5) / 3.0), "TEMP", true);
        bar(bx, by + 44, leftPanelW - 20, 12, clamp01(this.oxy / 100), "O2", false);
        bar(bx, by + 66, leftPanelW - 20, 12, clamp01(1 - this.stress), "STAB", false);

        // right-lower diagnostics block
        const rpW = Math.max(170, Math.floor(w * 0.32));
        const rpH = Math.max(120, Math.floor(h * 0.24));
        const rpX = w - rpW - pad;
        const rpY = h - rpH - pad;
        drawFrame(rpX, rpY, rpW, rpH, 0.12);

        // tiny graph inside diagnostics
        c.save();
        c.beginPath();
        c.rect(rpX + 10, rpY + 28, rpW - 20, rpH - 40);
        c.clip();

        c.strokeStyle = "rgba(0,255,204,0.10)";
        c.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
            const yy = rpY + 28 + (rpH - 40) * i / 5;
            c.beginPath();
            c.moveTo(rpX + 10, yy);
            c.lineTo(rpX + rpW - 10, yy);
            c.stroke();
        }

        c.strokeStyle = "rgba(0,255,204,0.20)";
        c.lineWidth = 1.6;
        c.beginPath();
        for (let i = 0; i < 80; i++) {
            const px = rpX + 10 + (rpW - 20) * i / 79;
            const v = 0.5 + 0.32 * Math.sin(t * 0.8 + i * 0.12) + 0.12 * Math.sin(t * 3.2 + i * 0.04);
            const py = rpY + 28 + (1 - v) * (rpH - 40);
            if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.stroke();

        // moving marker
        const p = (t * 0.35) % 1;
        const mx = rpX + 10 + (rpW - 20) * p;
        c.strokeStyle = "rgba(0,255,204,0.22)";
        c.beginPath(); c.moveTo(mx, rpY + 28); c.lineTo(mx, rpY + rpH - 12); c.stroke();

        c.restore();

        hudText(rpX + 10, rpY + 18, [
            `Hg ${(this.hr).toFixed(0)}`,
            `Hp ${(this.oxy).toFixed(0)}`,
            `Ez ${(this.temp).toFixed(1)}`,
            `W0 ${(this.stress * 100).toFixed(0)}`
        ], 0.55, 11);

        // arrows + callouts (like your reference image)
        const arrow = (x1, y1, x2, y2, style) => {
            c.strokeStyle = style;
            c.lineWidth = 2;
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
            const ang = Math.atan2(y2 - y1, x2 - x1);
            const ah = 10;
            c.beginPath();
            c.moveTo(x2, y2);
            c.lineTo(x2 - Math.cos(ang - 0.4) * ah, y2 - Math.sin(ang - 0.4) * ah);
            c.lineTo(x2 - Math.cos(ang + 0.4) * ah, y2 - Math.sin(ang + 0.4) * ah);
            c.closePath();
            c.fillStyle = style;
            c.fill();
        };

        const callA = pad + leftPanelW + 18;
        arrow(callA, chestY + scale * 0.26, cx + scale * 0.02, chestY + scale * 0.26, "rgba(255,80,80,0.50)");
        c.fillStyle = "rgba(255,220,120,0.65)";
        c.font = "11px monospace";
        c.fillText("CARDIAC NODE", callA, chestY + scale * 0.26 - 8);

        const callB = pad + leftPanelW + 18;
        arrow(callB, chestY + scale * 0.10, cx - scale * 0.18, chestY + scale * 0.14, "rgba(255,80,80,0.40)");
        c.fillStyle = "rgba(255,220,120,0.55)";
        c.fillText("PULMONARY GRID", callB, chestY + scale * 0.10 - 8);

        // small random sensor nodes on outline
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + t * 0.12;
            const px = cx + Math.cos(a) * scale * 0.54;
            const py = chestY + Math.sin(a) * scale * 0.18 + i * 2;
            glowDot(px, py, 2.2, 0.35);
        }

        // footer
        c.fillStyle = "rgba(0,255,204,0.45)";
        c.font = "10px monospace";
        c.fillText(`scanline=${this.scan.toFixed(3)}  anomalies=${(this.warn * 100).toFixed(0)}%  checksum=${Math.floor(hash01(t) * 9999)}`, pad, h - 10);

        // badge
        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (this.warn > 0.55 && blink > 0.3) ? "WARN" : "SCAN";
    }
}
