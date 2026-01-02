import { makeWindow } from "../util/dom.js";

export class CodePanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "KERNEL TRACE · live patch stream",
            badge: "RW",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.pre = document.createElement("div");
        this.pre.className = "textpane";
        content.appendChild(this.pre);
        grid.appendChild(root);

        this.base = [
            "fn tick(dt, t) -> void {",
            "  let entropy = clamp01(noise(t*0.7));",
            "  let attn    = sigmoid(sin(t*1.3) + cos(t*0.4));",
            "  let load    = 0.5 + 0.5*sin(t*0.9 + entropy);",
            "  if (entropy > 0.82) emit(\"WARN: divergence\");",
            "  render.lattice.rotate(dt*(0.22+entropy));",
            "  render.field.fuse(attn, entropy);",
            "  solver.step(dt);",
            "  net.flush(load);",
            "}",
            "",
            "// patch queue:",
            "apply_dampener(entropy, k=0.18);",
            "rotate_keys(seed=t*0.013);",
            "sched.timeslice = lerp(12ms, 4ms, load);"
        ];

        this.scroll = 0;
        this.cursor = 0;
        this.lastMut = 0;
    }

    update({ dt, t }) {
        this.scroll += dt * 0.9;
        this.lastMut += dt;

        // occasionally mutate one line to feel “live”
        if (this.lastMut > 0.35) {
            this.lastMut = 0;
            const i = 1 + Math.floor(Math.random() * 8);
            const variants = [
                `  let entropy = clamp01(noise(t*${(0.6 + 0.3 * Math.random()).toFixed(2)}));`,
                `  let attn    = sigmoid(sin(t*${(1.1 + 0.6 * Math.random()).toFixed(2)}) + cos(t*0.4));`,
                `  let load    = 0.5 + 0.5*sin(t*${(0.7 + 0.6 * Math.random()).toFixed(2)} + entropy);`,
                `  if (entropy > ${(0.76 + 0.12 * Math.random()).toFixed(2)}) emit("WARN: divergence");`
            ];
            this.base[i] = variants[Math.floor(Math.random() * variants.length)];
        }

        // active line highlight sweeps down
        const active = 1 + Math.floor((t * 2.0) % 9);

        // render with pseudo-highlight (prefix marker)
        const lines = this.base.slice();
        lines[active] = "▶ " + lines[active];
        for (let i = 0; i < lines.length; i++) {
            if (i !== active && lines[i].startsWith("▶ ")) lines[i] = lines[i].slice(2);
        }

        const caret = (Math.floor(t * 2) % 2) ? "▍" : " ";
        const status = (0.5 + 0.5 * Math.sin(t * 1.6)) > 0.86 ? "LOCK" : "LIVE";

        this.pre.textContent =
            lines.join("\n") +
            `\n\n// cursor ${caret}\n// status ${status}  pid=${Math.floor(100 + 50 * Math.sin(t * 0.7))}`;

        this.badgeEl.textContent = status === "LOCK" ? "RW · LOCK" : "RW";
    }
}
