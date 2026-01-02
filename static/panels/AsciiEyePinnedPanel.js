import { makeWindow } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

export class AsciiEyePinnedPanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "EYE · retinal glyph",
            badge: "OBSERVE",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.root.dataset.pinned = "top-right";

        content.style.overflow = "hidden";
        content.style.height = "100%";
        content.style.minHeight = "0";
        content.style.display = "flex";

        this.wrap = document.createElement("div");
        this.wrap.style.flex = "1";
        this.wrap.style.display = "flex";
        this.wrap.style.alignItems = "center";
        this.wrap.style.justifyContent = "center";
        this.wrap.style.padding = "8px";
        this.wrap.style.overflow = "hidden";
        content.appendChild(this.wrap);

        this.pre = document.createElement("pre");
        this.pre.style.margin = "0";
        this.pre.style.padding = "0";
        this.pre.style.lineHeight = "1.05";
        this.pre.style.fontSize = "11px";
        this.pre.style.whiteSpace = "pre";
        this.pre.style.userSelect = "none";
        this.pre.style.color = "rgba(0,255,204,0.80)";
        this.pre.style.textShadow = "0 0 10px rgba(0,255,204,0.10)";
        this.wrap.appendChild(this.pre);

        grid.appendChild(root);

        this.w = 56;
        this.h = 22;

        this.mouse = { x: 0, y: 0 };
        window.addEventListener("mousemove", (e) => {
            this.mouse.x = e.clientX / Math.max(1, window.innerWidth);
            this.mouse.y = e.clientY / Math.max(1, window.innerHeight);
        });

        this.scan = 0;
        this.blink = 4;
    }

    update({ dt, t }) {
        // pupil breathing: 15s per loop (big -> small -> big)
        const period = 15.0;
        const phase = (t % period) / period;                 // 0..1
        const breathe = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2); // smooth 0..1..0

        // set pupil size range (tune these if you want more/less dilation)
        const pupilMin = 5;
        const pupilMax = 7;
        const pupilR = pupilMin + (pupilMax - pupilMin) * breathe;

        const shine = 0.5 + 0.5 * Math.sin(t * 3.2);
        this.scan = (this.scan + dt * 18) % this.h;

        if (Math.random() < dt * 0.05) this.blink = 1.0;
        this.blink *= Math.pow(0.88, dt * 60);

        const cx = Math.floor(this.w * 0.52);
        const cy = Math.floor(this.h * 0.52);

        const lid = this.blink;
        const lidTop = Math.floor((this.h * 0.18) * lid);
        const lidBot = Math.floor((this.h * 0.18) * lid);

        // mouse tracks gaze ONLY (not pupil size)
        const gazeX = (this.mouse.x - 0.5) * 2;
        const gazeY = (this.mouse.y - 0.5) * 2;
        const gxo = Math.round(gazeX * 2.2);
        const gyo = Math.round(gazeY * 1.4);
        const icx = cx + gxo;
        const icy = cy + gyo;

        const scleraRamp = "   ..,:;";
        const irisRamp = " .:-=+*#%@";
        const ringRamp = " .:-=+*#%@@@";

        // ✅ stronger correction -> more circular pupil/iris in ASCII cells
        // If still elliptical, bump this up (1.70–1.95 usually nails it)
        const aspectY = 1.85;

        const lines = [];
        for (let y = 0; y < this.h; y++) {
            let row = "";
            for (let x = 0; x < this.w; x++) {
                if (y < lidTop || y > this.h - 1 - lidBot) { row += " "; continue; }

                const ex = (x - cx) / (this.w * 0.42);
                const ey = (y - cy) / (this.h * 0.26);

                const almond = (ex * ex + ey * ey * 1.35);
                if (almond > 1.02) { row += " "; continue; }

                // iris coords (Y-corrected)
                const ix = (x - icx) / (this.w * 0.22);
                const iy = ((y - icy) / (this.h * 0.22)) * aspectY;
                const iris = ix * ix + iy * iy;

                // pupil coords (Y-corrected)
                const px = (x - icx) / (pupilR);
                const py = ((y - icy) / (pupilR)) * aspectY;
                const pupil = px * px + py * py;

                const scanBand = Math.exp(-((y - this.scan) ** 2) / 8.0) * 0.25;

                // highlight (keep stable even with aspect; no “secondary void”)
                const hx = x - (icx - 6);
                const hy = (y - (icy - 3)); // keep unscaled in screen space
                const hl = Math.exp(-(hx * hx + hy * hy) / 18.0) * (0.5 + 0.6 * shine);

                const rim = Math.exp(-((almond - 0.98) ** 2) / 0.0009);

                const vein = 0.5 + 0.5 * Math.sin((x * 0.9 + y * 1.7) + t * 0.9);
                const grain = 0.5 + 0.5 * Math.sin((x * 2.2 - y * 1.4) + t * 0.6);

                // black void pupil core
                if (pupil < 0.78) { row += " "; continue; }

                // pupil ring
                if (pupil < 1.0) {
                    row += (pupil < 0.88) ? "@" : "%";
                    continue;
                }

                // iris
                if (iris < 1.0) {
                    const ring = clamp01((iris - 0.72) / 0.28);

                    const theta = Math.atan2((y - icy), (x - icx));
                    const str = 0.5 + 0.5 * Math.sin(theta * 16 + t * 0.7);
                    const grit = 0.5 + 0.5 * Math.sin((x * 0.35 - y * 0.55) + t * 0.9);

                    let shade = 0.25 + 0.55 * (0.65 * str + 0.35 * grit);

                    const core = clamp01((0.55 - iris) / 0.55);
                    shade *= (0.85 - 0.25 * core);

                    if (scanBand > 0.16) shade += 0.12;

                    // specular highlight uses bright chars (never space)
                    if (hl > 0.62) { row += "'"; continue; }
                    if (hl > 0.48) { row += "."; continue; }
                    if (hl > 0.38) { row += ":"; continue; }

                    shade = clamp01(shade);
                    const rampStr = (ring > 0.55) ? ringRamp : irisRamp;
                    const idx = Math.floor(shade * (rampStr.length - 1));
                    row += rampStr[idx];
                    continue;
                }

                // sclera
                const scl = clamp01(1.0 - almond);
                let shade = 0.18 + 0.55 * scl;
                shade -= 0.10 * clamp01((ey + 0.55) / 0.35);

                if (vein > 0.80 && grain > 0.55) shade -= 0.18;
                if (vein < 0.20 && grain > 0.60) shade -= 0.10;

                shade += scanBand * 0.30;
                if (rim > 0.55) shade -= 0.18;
                shade = clamp01(shade);

                let ch = scleraRamp[Math.floor(shade * (scleraRamp.length - 1))];
                if (ch === " " && grain > 0.60) ch = ".";
                if (rim > 0.75) ch = "=";
                else if (rim > 0.60) ch = "-";

                row += ch;
            }
            lines.push(row);
        }

        // HUD
        const hud1 = ` pupil=${pupilR.toFixed(1)}  cycle=${Math.floor(breathe * 100)}% `;
        const hud2 = ` gaze=( ${this.mouse.x.toFixed(2)} , ${this.mouse.y.toFixed(2)} ) `;
        lines[1] = lines[1].substring(0, 2) + hud1.padEnd(this.w - 4).substring(0, this.w - 4) + lines[1].substring(this.w - 2);
        lines[this.h - 2] = lines[this.h - 2].substring(0, 2) + hud2.padEnd(this.w - 4).substring(0, this.w - 4) + lines[this.h - 2].substring(this.w - 2);

        this.pre.textContent = lines.join("\n");

        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        this.badgeEl.textContent = (blink > 0.65 && breathe > 0.65) ? "DILATE" : "OBSERVE";
    }
}
