import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class SystemGaugesPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "SYS · gauges + power",
            badge: "OK",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.cpu = 0.55;
        this.mem = 0.35;
        this.net = 0.20;
        this.bat = 0.72;

        this.bus = 12.1;
        this.temp = 52;

        this.spark = new Array(90).fill(0.2);
        this.io = new Array(90).fill(0.1);
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // background
        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.018)";
        const off = Math.floor((t * 30) % 3);
        for (let y = off; y < h; y += 3) c.fillRect(0, y, w, 1);

        // signals
        const n = () => (Math.random() - 0.5);
        this.cpu = clamp01(this.cpu + n() * 0.12 * dt + (0.65 + 0.20 * Math.sin(t * 0.75) - this.cpu) * 0.08 * dt);
        this.mem = clamp01(this.mem + n() * 0.07 * dt + (0.50 + 0.14 * Math.sin(t * 0.33 + 1.0) - this.mem) * 0.05 * dt);
        this.net = clamp01(this.net + n() * 0.14 * dt + (0.18 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.35 + 2.0)) - this.net) * 0.09 * dt);
        this.bat = clamp01(this.bat + (0.68 - this.bat) * 0.02 * dt + n() * 0.01 * dt);

        this.bus = lerp(this.bus, 12.0 + 0.6 * Math.sin(t * 0.25) + 0.2 * Math.sin(t * 1.9), 1 - Math.pow(0.001, dt));
        this.temp = lerp(this.temp, 50 + 10 * (0.5 + 0.5 * Math.sin(t * 0.18 + 1.2)) + 3 * Math.sin(t * 0.9), 1 - Math.pow(0.001, dt));

        this.spark.shift(); this.spark.push(this.cpu * 0.6 + this.mem * 0.4);
        this.io.shift(); this.io.push(this.net * 0.9 + 0.1 * (0.5 + 0.5 * Math.sin(t * 3.5)));

        // ========= layout =========
        const pad = 12;
        const headerSafeTop = pad;          // canvas already inside window content
        const footerSafeBot = 10;
        const topH = Math.max(110, Math.floor(h * 0.56));     // top region
        const bottomY = topH + 8;
        const bottomH = h - bottomY - footerSafeBot;

        // Left column for battery + mem/net
        const leftW = Math.max(210, Math.floor(w * 0.52));
        const rightX = leftW + pad;         // CPU dial column starts here
        const rightW = w - rightX - pad;

        // Battery box (top-left)
        const batX = pad;
        const batY = headerSafeTop;
        const batW = leftW - pad;
        const batH = Math.max(82, Math.floor(topH * 0.38));

        // MEM/NET rings region (under battery, side-by-side)
        const ringsY = batY + batH + 10;
        const ringsH = topH - (ringsY - headerSafeTop) - 6;
        const ringGap = 12;
        const ringCellW = Math.floor((leftW - pad - ringGap) / 2);
        const ringR = Math.floor(Math.min(ringCellW, ringsH) * 0.38);
        const memCx = pad + ringCellW / 2;
        const netCx = pad + ringCellW + ringGap + ringCellW / 2;
        const ringCy = ringsY + ringsH / 2;

        // CPU dial (right side)
        const dialCx = rightX + rightW / 2;
        const dialCy = headerSafeTop + topH * 0.50;
        const dialR = Math.floor(Math.min(rightW, topH) * 0.38);

        // Bottom bars (stacked)
        const barX = pad;
        const barW = w - pad * 2;
        const barH = Math.max(46, Math.floor(bottomH * 0.42));
        const bar1Y = bottomY + 8;
        const bar2Y = bar1Y + barH + 10;

        // ========= drawing helpers =========
        const hudRect = (x, y, W, H, a = 0.14) => {
            c.strokeStyle = `rgba(0,255,204,${a})`;
            c.lineWidth = 2;
            c.strokeRect(x, y, W, H);
            // tiny corner brackets
            const s = 12;
            c.strokeStyle = `rgba(0,255,204,${a * 1.2})`;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(x, y + s); c.lineTo(x, y); c.lineTo(x + s, y);
            c.moveTo(x + W - s, y); c.lineTo(x + W, y); c.lineTo(x + W, y + s);
            c.moveTo(x, y + H - s); c.lineTo(x, y + H); c.lineTo(x + s, y + H);
            c.moveTo(x + W - s, y + H); c.lineTo(x + W, y + H); c.lineTo(x + W, y + H - s);
            c.stroke();
        };

        const drawBattery = () => {
            hudRect(batX, batY, batW, batH, 0.18);

            // terminal nub
            c.strokeStyle = "rgba(0,255,204,0.18)";
            c.lineWidth = 2;
            c.strokeRect(batX + batW, batY + batH * 0.30, 8, batH * 0.40);

            // segments
            const segs = 10;
            const innerX = batX + 6, innerY = batY + 24;
            const innerW = batW - 12, innerH = batH - 34;
            for (let i = 0; i < segs; i++) {
                const frac0 = i / segs, frac1 = (i + 1) / segs;
                const filled = (this.bat > frac0);
                const blink = 0.5 + 0.5 * Math.sin(t * 6 + i);
                const alpha = filled ? (0.05 + 0.14 * blink) : 0.02;
                c.fillStyle = `rgba(0,255,204,${alpha})`;
                c.fillRect(innerX + innerW * frac0 + 1, innerY + 1, innerW * (frac1 - frac0) - 2, innerH - 2);
                c.strokeStyle = "rgba(0,255,204,0.08)";
                c.strokeRect(innerX + innerW * frac0, innerY, innerW * (frac1 - frac0), innerH);
            }

            c.fillStyle = "rgba(0,255,204,0.70)";
            c.font = "11px monospace";
            c.fillText(`BAT ${(this.bat * 100).toFixed(0)}%`, batX + 10, batY + 16);

            c.fillStyle = "rgba(0,255,204,0.45)";
            c.font = "10px monospace";
            c.fillText(`BUS ${this.bus.toFixed(1)}V`, batX + 10, batY + batH - 10);
            c.fillText(`TEMP ${this.temp.toFixed(0)}C`, batX + 90, batY + batH - 10);

            // animated status stripe under battery
            const stripeY = batY + batH + 6;
            c.fillStyle = "rgba(0,255,204,0.05)";
            c.fillRect(batX, stripeY, batW + 18, 8);
            const sPos = ((t * 80) % (batW + 18));
            c.fillStyle = "rgba(0,255,204,0.14)";
            c.fillRect(batX + sPos - 50, stripeY, 50, 8);
        };

        const drawRing = (cx, cy, R, val, label, phase) => {
            // frame circle
            c.strokeStyle = "rgba(0,255,204,0.10)";
            c.lineWidth = 10;
            c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();

            // ticks
            c.strokeStyle = "rgba(0,255,204,0.07)";
            c.lineWidth = 2;
            for (let k = 0; k < 12; k++) {
                const a = (k / 12) * Math.PI * 2;
                c.beginPath();
                c.moveTo(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.78);
                c.lineTo(cx + Math.cos(a) * R * 0.94, cy + Math.sin(a) * R * 0.94);
                c.stroke();
            }

            // progress arc
            const glow = 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.4 + phase));
            c.strokeStyle = `rgba(0,255,204,${0.18 + glow * 0.40})`;
            c.lineWidth = 10;
            c.beginPath();
            c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * val);
            c.stroke();

            // label below ring
            c.fillStyle = "rgba(0,255,204,0.70)";
            c.font = "11px monospace";
            const txt = `${label} ${(val * 100).toFixed(0)}%`;
            c.fillText(txt, cx - c.measureText(txt).width / 2, cy + R + 16);
        };

        const drawDial = () => {
            // dial container
            const boxX = rightX;
            const boxY = headerSafeTop;
            const boxW = rightW;
            const boxH = topH;
            hudRect(boxX, boxY, boxW, boxH, 0.10);

            // base arc
            c.strokeStyle = "rgba(0,255,204,0.10)";
            c.lineWidth = 12;
            c.beginPath();
            c.arc(dialCx, dialCy, dialR, Math.PI * 0.75, Math.PI * 2.25);
            c.stroke();

            // segmented arc
            const segCount = 18;
            for (let i = 0; i < segCount; i++) {
                const a0 = Math.PI * (0.75 + 1.5 * (i / segCount));
                const a1 = Math.PI * (0.75 + 1.5 * ((i + 0.7) / segCount));
                const on = (i / segCount) < this.cpu;
                const blink = 0.5 + 0.5 * Math.sin(t * 8 + i * 0.5);
                const alpha = on ? (0.08 + 0.18 * blink) : 0.03;
                c.strokeStyle = `rgba(0,255,204,${alpha})`;
                c.lineWidth = 10;
                c.beginPath();
                c.arc(dialCx, dialCy, dialR, a0, a1);
                c.stroke();
            }

            // needle
            const ang = Math.PI * (0.75 + 1.5 * this.cpu);
            const pulse = 0.5 + 0.5 * Math.sin(t * 6.2);
            c.strokeStyle = `rgba(0,255,204,${0.35 + 0.35 * pulse})`;
            c.lineWidth = 5;
            c.beginPath();
            c.moveTo(dialCx, dialCy);
            c.lineTo(dialCx + Math.cos(ang) * dialR * 0.95, dialCy + Math.sin(ang) * dialR * 0.95);
            c.stroke();

            // hub
            c.fillStyle = "rgba(0,255,204,0.65)";
            c.beginPath(); c.arc(dialCx, dialCy, 5, 0, Math.PI * 2); c.fill();

            // text
            c.fillStyle = "rgba(0,255,204,0.70)";
            c.font = "11px monospace";
            c.fillText(`CPU ${(this.cpu * 100).toFixed(0)}%`, boxX + 10, boxY + 18);

            c.fillStyle = "rgba(0,255,204,0.45)";
            c.font = "10px monospace";
            c.fillText(`dvfs: adaptive`, boxX + 10, boxY + 34);
            c.fillText(`rt_sched: on`, boxX + 10, boxY + 48);

            // tiny moving arc flare
            const sweep = (t * 1.1) % (Math.PI * 2);
            c.strokeStyle = `rgba(0,255,204,${0.05 + 0.12 * (0.5 + 0.5 * Math.sin(t * 4.2))})`;
            c.lineWidth = 7;
            c.beginPath();
            c.arc(dialCx, dialCy, dialR * 0.86, sweep, sweep + 0.30);
            c.stroke();
        };

        const sparkBox = (x, y, W, H, arr, label) => {
            c.fillStyle = "rgba(0,0,0,0.20)";
            c.fillRect(x, y, W, H);
            hudRect(x, y, W, H, 0.10);

            c.fillStyle = "rgba(0,255,204,0.55)";
            c.font = "10px monospace";
            c.fillText(label, x + 8, y + 16);

            c.strokeStyle = "rgba(0,255,204,0.18)";
            c.lineWidth = 1.5;
            c.beginPath();
            for (let i = 0; i < arr.length; i++) {
                const px = x + 8 + (W - 16) * i / (arr.length - 1);
                const py = y + H - 8 - arr[i] * (H - 24);
                if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
            }
            c.stroke();

            const p = (t * 0.65) % 1;
            const idx = Math.floor(p * (arr.length - 1));
            const px = x + 8 + (W - 16) * idx / (arr.length - 1);
            const py = y + H - 8 - arr[idx] * (H - 24);
            c.fillStyle = "rgba(0,255,204,0.65)";
            c.beginPath(); c.arc(px, py, 2.5, 0, Math.PI * 2); c.fill();
        };

        // ========= render =========
        drawBattery();

        // rings container outline (left section)
        hudRect(pad, ringsY, leftW - pad, ringsH, 0.08);
        drawRing(memCx, ringCy, ringR, this.mem, "MEM", 0.0);
        drawRing(netCx, ringCy, ringR, this.net, "NET", 1.6);

        drawDial();

        // bottom bars
        sparkBox(barX, bar1Y, barW, barH, this.spark, "SCHED LOAD");
        sparkBox(barX, bar2Y, barW, barH, this.io, "IO/NET BURST");

        // footer text
        c.fillStyle = "rgba(0,255,204,0.45)";
        c.font = "10px monospace";
        const status = (this.cpu > 0.88 || this.net > 0.86) ? "WARN: THROTTLE / LINK" : "STABLE: NOMINAL";
        c.fillText(`kernel: rt_sched · dvfs: adaptive · ${status}`, pad, h - 10);

        const warn = (this.cpu > 0.88 || this.net > 0.86) ? "WARN" : "OK";
        this.badgeEl.textContent = warn;
    }
}
