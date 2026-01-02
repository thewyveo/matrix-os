import { makeWindow } from "../util/dom.js";

export class ConsolePanel {
    constructor({ grid, spanX = 2, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "CONSOLE · system log + shell",
            badge: "TAIL",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.pre = document.createElement("div");
        this.pre.className = "textpane";
        content.appendChild(this.pre);
        grid.appendChild(root);

        this.lines = [];
        this.acc = 0;

        this.msgs = [
            "overmindd[148]: sync ok",
            "kernel: entropy drift compensated",
            "netd: rx burst detected",
            "cache: eviction policy rotated",
            "solver: map reseeded",
            "viz: radar echo lock",
            "gpu: frame jitter within tolerance",
            "warn: gradient spike (soft)",
            "io: writeback complete",
            "daemon: heartbeat steady",
            "auth: token refresh skipped (dev)",
            "mem: allocator coalesced free blocks",
            "sched: timeslice adjusted",
            "fs: journal checkpointed",
            "trace: branch predictor divergence",
            "sysctl: vm.swappiness=12",
            "pipe: telemetry frame dropped (retry)"
        ];

        this.commands = [
            "cat /proc/entropy",
            "tail -f /var/log/overmind.log",
            "watch -n 0.2 sensors",
            "grep -R \"drift\" /var/log",
            "sudo systemctl status overmindd",
            "netstat -an | grep 443",
            "top -o cpu",
            "dmesg | tail -n 12"
        ];
    }

    push(line) {
        this.lines.push(line);
        if (this.lines.length > 22) this.lines.shift();
    }

    update({ dt, t }) {
        this.acc += dt;

        // frequent single-line logs
        while (this.acc > 0.14) {
            this.acc -= 0.14;
            const ts = new Date().toLocaleTimeString();
            const pick = this.msgs[Math.floor(Math.random() * this.msgs.length)];
            this.push(`[${ts}] ${pick}`);
        }

        // occasional “user command” + output burst
        if (Math.random() < dt * 0.15) {
            const cmd = this.commands[Math.floor(Math.random() * this.commands.length)];
            this.push(`kayra@matrix-os:~$ ${cmd}`);

            const outN = 2 + Math.floor(Math.random() * 4);
            for (let i = 0; i < outN; i++) {
                const v = (Math.random() * 1.0).toFixed(3);
                const tag = ["ok", "warn", "info", "dbg"][Math.floor(Math.random() * 4)];
                this.push(`  ${tag}: ${v}  :: ${Math.random().toString(16).slice(2, 10)}`);
            }
        }

        // rare stack-ish trace
        if (Math.random() < dt * 0.05) {
            this.push("panic: soft fault in entropy.kernel");
            this.push("  at kernel/entropy.js:73:15");
            this.push("  at scheduler/tick.js:41:9");
            this.push("  at mainloop/frame.js:118:3");
            this.push("recovered: applying dampener");
        }

        const caret = (Math.floor(t * 2) % 2) ? "▍" : " ";
        this.pre.textContent = this.lines.join("\n") + "\n" + caret;

        this.badgeEl.textContent = "TAIL";
    }
}
