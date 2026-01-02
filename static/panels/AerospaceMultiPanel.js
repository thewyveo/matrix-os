import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class AerospaceMultiPanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "AERO · avionics composite",
            badge: "NAV",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        this.vibHist = new Array(140).fill(0);

        // soft state for "annunciators"
        this.alert = 0;
        this.busV = 27.8;
        this.temp = 54.0;
    }

    update({ dt, t }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        c.clearRect(0, 0, w, h);
        c.fillStyle = "rgba(0,0,0,0.45)";
        c.fillRect(0, 0, w, h);

        // ====== subtle sci-fi overlays (scanlines + vignette) ======
        c.fillStyle = "rgba(0,255,204,0.02)";
        for (let y = 0; y < h; y += 3) {
            c.fillRect(0, y, w, 1);
        }
        // vignette
        const vg = c.createRadialGradient(w * 0.5, h * 0.55, Math.min(w, h) * 0.2, w * 0.5, h * 0.55, Math.min(w, h) * 0.9);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, "rgba(0,0,0,0.35)");
        c.fillStyle = vg;
        c.fillRect(0, 0, w, h);

        const pad = 12;
        const mw = (w - pad * 3) / 2;
        const mh = (h - pad * 3) / 2;

        const hudBrackets = (x, y, W, H, alpha = 0.18) => {
            c.strokeStyle = `rgba(0,255,204,${alpha})`;
            c.lineWidth = 2;
            const s = 14;
            // corners
            c.beginPath();
            c.moveTo(x, y + s); c.lineTo(x, y); c.lineTo(x + s, y);
            c.moveTo(x + W - s, y); c.lineTo(x + W, y); c.lineTo(x + W, y + s);
            c.moveTo(x, y + H - s); c.lineTo(x, y + H); c.lineTo(x + s, y + H);
            c.moveTo(x + W - s, y + H); c.lineTo(x + W, y + H); c.lineTo(x + W, y + H - s);
            c.stroke();
        };

        const microText = (x, y, lines, alpha = 0.55) => {
            c.fillStyle = `rgba(0,255,204,${alpha})`;
            c.font = "10px monospace";
            for (let i = 0; i < lines.length; i++) {
                c.fillText(lines[i], x, y + i * 12);
            }
        };

        const panel = (ix, iy, label, drawFn) => {
            const x = pad + ix * (mw + pad);
            const y = pad + iy * (mh + pad);

            c.fillStyle = "rgba(0,0,0,0.35)";
            c.fillRect(x, y, mw, mh);
            c.strokeStyle = "rgba(0,255,204,0.18)";
            c.lineWidth = 1.5;
            c.strokeRect(x, y, mw, mh);

            hudBrackets(x + 2, y + 2, mw - 4, mh - 4, 0.12);

            // header label (not clipped)
            c.fillStyle = "rgba(0,255,204,0.65)";
            c.font = `${Math.max(11, Math.floor(mw / 16))}px monospace`;
            c.fillText(label, x + 10, y + 18);

            // small animated chevrons on the right
            const chevx = x + mw - 54;
            const chevy = y + 12;
            const chevp = 0.5 + 0.5 * Math.sin(t * 3.0 + ix * 1.2 + iy * 0.7);
            c.strokeStyle = `rgba(0,255,204,${0.08 + 0.16 * chevp})`;
            c.lineWidth = 2;
            for (let k = 0; k < 3; k++) {
                const ox = chevx + k * 10;
                c.beginPath();
                c.moveTo(ox, chevy);
                c.lineTo(ox + 8, chevy + 6);
                c.lineTo(ox, chevy + 12);
                c.stroke();
            }

            // clip inner drawing area under header
            const clipTop = y + 26;
            c.save();
            c.beginPath();
            c.rect(x + 1, clipTop, mw - 2, (y + mh - 1) - clipTop);
            c.clip();

            drawFn(x, y, mw, mh, clipTop);

            c.restore();

            return { x, y, W: mw, H: mh, clipTop };
        };

        // ====== compute some shared avionics signals ======
        const roll = Math.sin(t * 0.7) * 0.85;
        const pitch = Math.sin(t * 0.5) * 0.38;
        const alt = 12000 + 1200 * Math.sin(t * 0.28) + 300 * Math.sin(t * 1.2);
        const vsi = 1600 * Math.sin(t * 0.85) + 250 * Math.sin(t * 2.1 + 0.4);
        const hdg = (t * 0.35) % (Math.PI * 2);

        // "bus voltage / temp" drift
        this.busV = lerp(this.busV, 27.4 + 0.8 * Math.sin(t * 0.22) + 0.25 * Math.sin(t * 1.7), 1 - Math.pow(0.001, dt));
        this.temp = lerp(this.temp, 52 + 6 * (0.5 + 0.5 * Math.sin(t * 0.18 + 1.3)) + 3 * Math.sin(t * 0.9), 1 - Math.pow(0.001, dt));

        // alert logic
        const vibVal =
            0.55 * Math.sin(t * 1.4) +
            0.25 * Math.sin(t * 3.5 + 0.4) +
            0.18 * Math.cos(t * 7.0);
        const vibEnergy = Math.min(1, Math.abs(vibVal));
        this.alert = clamp01(this.alert + (vibEnergy > 0.85 ? dt * 0.9 : -dt * 0.6));

        // ====== ATT ======
        panel(0, 0, "ATT", (x, y, W, H, clipTop) => {
            const cx = x + W / 2, cy = y + H / 2;

            // horizon tape (clipped automatically)
            c.save();
            c.translate(cx, cy);
            c.rotate(roll);

            c.strokeStyle = "rgba(0,255,204,0.26)";
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(-W, pitch * H);
            c.lineTo(W, pitch * H);
            c.stroke();

            // pitch ladder
            c.strokeStyle = "rgba(0,255,204,0.10)";
            c.lineWidth = 1;
            for (let k = -6; k <= 6; k++) {
                const yy = pitch * H + k * 10;
                const len = (k % 2 === 0) ? W * 0.35 : W * 0.22;
                c.beginPath();
                c.moveTo(-len, yy);
                c.lineTo(len, yy);
                c.stroke();
            }

            // artificial "bank arc"
            c.strokeStyle = "rgba(0,255,204,0.12)";
            c.lineWidth = 2;
            c.beginPath();
            c.arc(0, -H * 0.22, Math.min(W, H) * 0.34, Math.PI * 0.08, Math.PI * 0.92);
            c.stroke();

            c.restore();

            // fixed reticle
            c.strokeStyle = "rgba(0,255,204,0.55)";
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(cx - 18, cy); c.lineTo(cx - 6, cy);
            c.moveTo(cx + 6, cy); c.lineTo(cx + 18, cy);
            c.moveTo(cx, cy - 8); c.lineTo(cx, cy + 8);
            c.stroke();

            microText(x + 10, clipTop + 8, [
                `ROLL ${(roll * 57.3).toFixed(1)}°`,
                `PITCH ${(pitch * 57.3).toFixed(1)}°`,
                `BUS ${this.busV.toFixed(1)}V`
            ], 0.45);
        });

        // ====== ALT with embedded VSI mini-mini panel ======
        panel(1, 0, "ALT", (x, y, W, H, clipTop) => {
            // big ALT box
            const tx = x + 10;
            const ty = clipTop + 6;
            const TW = W * 0.58;
            const TH = (y + H - 14) - ty;

            c.strokeStyle = "rgba(0,255,204,0.22)";
            c.lineWidth = 2;
            c.strokeRect(tx, ty, TW, TH);

            // alt ticks
            c.strokeStyle = "rgba(0,255,204,0.10)";
            c.lineWidth = 1;
            for (let i = 0; i < 9; i++) {
                const yy = ty + (TH * i / 8);
                c.beginPath(); c.moveTo(tx, yy); c.lineTo(tx + TW, yy); c.stroke();
            }

            // moving alt band
            const p = 0.5 + 0.45 * Math.sin(t * 0.28);
            const py = ty + (1 - p) * TH;
            c.fillStyle = "rgba(0,255,204,0.18)";
            c.fillRect(tx, py - 10, TW, 20);

            // digital readout
            c.fillStyle = "rgba(0,255,204,0.72)";
            c.font = `${Math.max(11, Math.floor(W / 18))}px monospace`;
            c.fillText(`${alt.toFixed(0)} ft`, tx + 10, y + H - 10);

            // ===== VSI mini-mini panel on the right =====
            const bx = x + W * 0.72;
            const by = ty;
            const bW = W * 0.24;
            const bH = TH;

            // frame
            c.fillStyle = "rgba(0,0,0,0.22)";
            c.fillRect(bx, by, bW, bH);
            c.strokeStyle = "rgba(0,255,204,0.22)";
            c.lineWidth = 2;
            c.strokeRect(bx, by, bW, bH);

            // ✅ VSI title INSIDE its own panel (will never overflow)
            c.fillStyle = "rgba(0,255,204,0.62)";
            c.font = `${Math.max(10, Math.floor(W / 22))}px monospace`;
            c.fillText("VSI", bx + 6, by + 16);

            // clip VSI interior below its title
            const vsiTop = by + 22;
            c.save();
            c.beginPath();
            c.rect(bx + 1, vsiTop, bW - 2, (by + bH - 1) - vsiTop);
            c.clip();

            // center line
            const mid = vsiTop + (bH - (vsiTop - by)) / 2;
            c.strokeStyle = "rgba(0,255,204,0.10)";
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(bx + 4, mid);
            c.lineTo(bx + bW - 4, mid);
            c.stroke();

            // bar
            const v = Math.max(-1, Math.min(1, vsi / 2500));
            const barH = (bH - (vsiTop - by)) * 0.40;
            const bhh = v * barH;

            // glow
            const pulse = 0.5 + 0.5 * Math.sin(t * 6.0);
            c.fillStyle = `rgba(0,255,204,${0.10 + 0.10 * pulse})`;
            c.fillRect(bx + 6, mid, bW - 12, -bhh);

            c.strokeStyle = `rgba(0,255,204,${0.20 + 0.30 * pulse})`;
            c.lineWidth = 2;
            c.strokeRect(bx + 6, mid - bhh, bW - 12, bhh);

            // tiny spark line
            c.strokeStyle = "rgba(0,255,204,0.22)";
            c.lineWidth = 1;
            c.beginPath();
            for (let i = 0; i < 26; i++) {
                const xx = bx + 6 + (bW - 12) * i / 25;
                const yy = mid + (Math.sin(t * 1.2 + i * 0.35) * 0.12 + Math.sin(t * 3.4 + i * 0.1) * 0.05) * (bH * 0.18);
                if (i === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
            }
            c.stroke();

            c.restore();

            // VSI numeric (inside panel)
            c.fillStyle = "rgba(0,255,204,0.55)";
            c.font = "10px monospace";
            c.fillText(`${vsi.toFixed(0)} fpm`, bx + 6, by + bH - 8);

            // extra microtext left side
            microText(tx + 8, ty + 18, [
                `QNH 1013`,
                `TAT ${(this.temp).toFixed(0)}C`,
                `MODE ALT-HOLD`
            ], 0.35);
        });

        // ====== NAV ======
        panel(0, 1, "NAV", (x, y, W, H, clipTop) => {
            const cx = x + W / 2, cy = y + H / 2;
            const R = Math.min(W, H) * 0.38;

            // ring
            c.strokeStyle = "rgba(0,255,204,0.18)";
            c.lineWidth = 2;
            c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();

            // heading pointer
            c.strokeStyle = "rgba(0,255,204,0.50)";
            c.lineWidth = 2.5;
            c.beginPath();
            c.moveTo(cx, cy);
            c.lineTo(cx + Math.cos(hdg) * R, cy + Math.sin(hdg) * R);
            c.stroke();

            // sweep arc glow
            const sweep = (t * 0.9) % (Math.PI * 2);
            c.strokeStyle = `rgba(0,255,204,${0.06 + 0.10 * (0.5 + 0.5 * Math.sin(t * 4.2))})`;
            c.lineWidth = 6;
            c.beginPath();
            c.arc(cx, cy, R * 0.92, sweep, sweep + 0.35);
            c.stroke();

            // contacts
            for (let k = 0; k < 7; k++) {
                const a = sweep + k * 0.72;
                const rr = R * (0.25 + 0.09 * k);
                const px = cx + Math.cos(a) * rr;
                const py = cy + Math.sin(a) * rr;
                const fade = 0.10 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.0 + k));
                c.fillStyle = `rgba(0,255,204,${fade})`;
                c.beginPath(); c.arc(px, py, 4, 0, Math.PI * 2); c.fill();
            }

            microText(x + 10, clipTop + 8, [
                `HDG ${(hdg * 57.3).toFixed(0)}°`,
                `TRK ${((hdg * 57.3 + 8 * Math.sin(t * 0.6))).toFixed(0)}°`,
                `DME ${(12.0 + 0.8 * Math.sin(t * 0.2)).toFixed(1)}`
            ], 0.40);
        });

        // ====== VIB (fancier) ======
        panel(1, 1, "VIB", (x, y, W, H, clipTop) => {
            // history
            this.vibHist.shift();
            this.vibHist.push(vibEnergy);

            // baseline grid
            c.strokeStyle = "rgba(0,255,204,0.06)";
            c.lineWidth = 1;
            for (let i = 0; i < 6; i++) {
                const yy = clipTop + (H - (clipTop - y) - 10) * i / 5;
                c.beginPath();
                c.moveTo(x + 10, yy);
                c.lineTo(x + W - 10, yy);
                c.stroke();
            }

            // waveform
            c.strokeStyle = "rgba(0,255,204,0.18)";
            c.lineWidth = 1.5;
            c.beginPath();
            for (let i = 0; i < this.vibHist.length; i++) {
                const px = x + 10 + (W - 20) * i / (this.vibHist.length - 1);
                const py = y + H - 12 - this.vibHist[i] * (H - 40);
                if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
            }
            c.stroke();

            // fill glow
            c.fillStyle = "rgba(0,255,204,0.10)";
            c.beginPath();
            c.moveTo(x + 10, y + H - 12);
            for (let i = 0; i < this.vibHist.length; i++) {
                const px = x + 10 + (W - 20) * i / (this.vibHist.length - 1);
                const py = y + H - 12 - this.vibHist[i] * (H - 40);
                c.lineTo(px, py);
            }
            c.lineTo(x + W - 10, y + H - 12);
            c.closePath();
            c.fill();

            // threat band
            const thr = 0.82;
            const thrY = y + H - 12 - thr * (H - 40);
            c.fillStyle = "rgba(0,255,204,0.06)";
            c.fillRect(x + 10, thrY - 6, W - 20, 12);
            c.strokeStyle = "rgba(0,255,204,0.12)";
            c.strokeRect(x + 10, thrY - 6, W - 20, 12);

            // alert tag
            if (this.alert > 0.15) {
                const blink = 0.5 + 0.5 * Math.sin(t * 10.0);
                c.fillStyle = `rgba(0,255,204,${0.10 + 0.18 * blink})`;
                c.fillRect(x + 10, clipTop + 8, 110, 18);
                c.fillStyle = `rgba(0,255,204,${0.55 + 0.35 * blink})`;
                c.font = "11px monospace";
                c.fillText("ANNUNCIATOR: VIB", x + 16, clipTop + 22);
            }

            microText(x + 10, y + H - 30, [
                `RMS ${(0.15 + 0.85 * vibEnergy).toFixed(2)}`,
                `thr ${(thr).toFixed(2)}`,
            ], 0.45);
        });

        // ====== overall badge ======
        const warnBlink = (this.alert > 0.55) ? (0.5 + 0.5 * Math.sin(t * 10.0)) : 0;
        this.badgeEl.textContent = (this.alert > 0.55 && warnBlink > 0.35) ? "NAV · ALERT" : "NAV";
    }
}
