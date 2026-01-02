import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }

export class ProcessTreePanel {
    constructor({ grid, spanX = 1, spanY = 2 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "SYS · process tree",
            badge: "RUN",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        this.canvas = document.createElement("canvas");
        content.appendChild(this.canvas);
        grid.appendChild(root);
        this.ctx = this.canvas.getContext("2d");

        // build a fake tree
        const levels = [1, 3, 6, 10, 16, 22];
        this.nodes = [];
        let id = 0;

        const mkName = (i) => {
            const names = [
                "systemd", "kthreadd", "journald", "dbus-daemon", "networkd", "sshd", "zsh", "node",
                "python", "chrome", "Xorg", "pipewire", "docker", "containerd", "pulseaudio",
                "tmux", "git", "code", "redis", "postgres", "nginx", "atlas", "kerneld", "vpnkit",
                "ollama", "nvidia-persist", "chronyd", "cupsd", "wpa_supplicant", "bluetoothd"
            ];
            return names[(i * 7 + Math.floor(Math.random() * names.length)) % names.length];
        };

        this.nodes.push({ id: id++, parent: -1, lvl: 0, name: "init", cpu: 0.08, mem: 0.12, io: 0.1, x: 0, y: 0 });
        let prevLevelIdx = [0];

        for (let lvl = 1; lvl < levels.length; lvl++) {
            const count = levels[lvl];
            const idx = [];
            for (let k = 0; k < count; k++) {
                const parent = prevLevelIdx[Math.floor(Math.random() * prevLevelIdx.length)];
                const nm = mkName(id);
                this.nodes.push({
                    id: id++,
                    parent,
                    lvl,
                    name: nm,
                    cpu: Math.random() * 0.25,
                    mem: 0.05 + Math.random() * 0.28,
                    io: Math.random() * 0.18,
                    x: 0, y: 0
                });
                idx.push(this.nodes.length - 1);
            }
            prevLevelIdx = idx;
        }

        // active highlights
        this.activeA = 0;
        this.activeB = 1;
        this.tick = 0;

        // syscall feed
        this.feed = [];
        this.feedMax = 64; // will be trimmed based on available height
        this.seq = 1000 + Math.floor(Math.random() * 9000);
        this.bad = 0;

        this.syscalls = [
            "openat", "read", "write", "futex", "epoll_wait", "poll", "mmap", "munmap",
            "clone", "execve", "ioctl", "connect", "sendto", "recvfrom", "statx", "getrandom",
            "nanosleep", "clock_gettime", "prlimit64", "rt_sigaction", "sched_yield", "accept4",
            "getsockopt", "setsockopt", "renameat", "unlinkat", "pipe2", "dup3"
        ];

        this.paths = [
            "/proc/self/stat", "/etc/hosts", "/dev/urandom", "/var/log/syslog", "/run/systemd/resolve/stub-resolv.conf",
            "/tmp/.cache", "/home/kayra/.zshrc", "/usr/lib/libc.so", "/dev/dri/card0", "/var/lib/docker/overlay2",
            "/usr/bin/python3.10", "/usr/bin/node", "/usr/lib/libm.so", "/etc/resolv.conf", "/var/run/dbus/system_bus_socket",
            "/var/run/docker.sock", "/dev/null", "/proc/meminfo", "/sys/devices/system/cpu"
        ];
    }

    pushFeed(t, pid, name) {
        const sc = this.syscalls[Math.floor(Math.random() * this.syscalls.length)];
        const p = this.paths[Math.floor(Math.random() * this.paths.length)];
        const err = (Math.random() < 0.06);
        const ret = err ? "-EACCES" : "0";
        const lat = (0.05 + Math.random() * 3.2).toFixed(2);
        this.seq++;

        const d = new Date();
        const hh = String(d.getHours()).padStart(2, "0");
        const mm = String(d.getMinutes()).padStart(2, "0");
        const ss = String(d.getSeconds()).padStart(2, "0");
        const ms = String(Math.floor((t * 1000) % 1000)).padStart(3, "0");

        const line = `${hh}:${mm}:${ss}.${ms}  #${this.seq}  pid=${pid}  ${name}  ${sc}("${p}") = ${ret}  Δ${lat}ms`;
        this.feed.push({ line, err, ttl: err ? 2.4 : 1.6 });
        if (err) this.bad = 1.0;
    }

    update({ dt, t, mouseX = 0, mouseY = 0 }) {
        fitCanvasToCSS(this.canvas);
        const c = this.ctx;
        const w = this.canvas.width, h = this.canvas.height;

        // background
        c.fillStyle = "rgba(0,0,0,0.50)";
        c.fillRect(0, 0, w, h);

        // scanlines
        c.fillStyle = "rgba(0,255,204,0.012)";
        const sl = Math.floor((t * 55) % 3);
        for (let y = sl; y < h; y += 3) c.fillRect(0, y, w, 1);

        const x0 = 10, y0 = 26, W = w - 20, H = h - 40;
        c.strokeStyle = "rgba(0,255,204,0.14)";
        c.lineWidth = 2;
        c.strokeRect(x0, y0, W, H);

        // --- internal mini frames (tree top + syscalls bottom) ---
        const pad = 10;
        const gap = 10;

        const topH = Math.floor((H - pad * 2 - gap) * 0.54);
        const botH = (H - pad * 2 - gap) - topH;

        const top = { x: x0 + pad, y: y0 + pad, w: W - pad * 2, h: topH };
        const bot = { x: x0 + pad, y: y0 + pad + topH + gap, w: W - pad * 2, h: botH };

        // frames
        c.strokeStyle = "rgba(0,255,204,0.10)";
        c.lineWidth = 2;
        c.strokeRect(top.x, top.y, top.w, top.h);
        c.strokeRect(bot.x, bot.y, bot.w, bot.h);

        // titles inside mini frames (clipped)
        c.save();
        c.beginPath(); c.rect(top.x, top.y, top.w, top.h); c.clip();
        c.fillStyle = "rgba(0,255,204,0.55)";
        c.font = "11px monospace";
        c.fillText("TREE", top.x + 8, top.y + 16);
        c.restore();

        c.save();
        c.beginPath(); c.rect(bot.x, bot.y, bot.w, bot.h); c.clip();
        c.fillStyle = "rgba(0,255,204,0.55)";
        c.font = "11px monospace";
        c.fillText("SYSCALL LOG", bot.x + 8, bot.y + 16);
        c.restore();

        // --- update active nodes + feed ---
        this.tick += dt;
        // ensure bottom never empty: always push a few lines at start + steady rate
        const linesPerSec = 10; // dense
        let emit = linesPerSec * dt;
        if (this.feed.length < 8) emit += 6;

        while (emit > 0) {
            if (Math.random() < Math.min(1, emit)) {
                this.activeA = Math.floor(Math.random() * this.nodes.length);
                this.activeB = Math.floor(Math.random() * this.nodes.length);

                const a = this.nodes[this.activeA];
                const b = this.nodes[this.activeB];
                const pidA = (200 + (a.id * 7) % 9800);
                const pidB = (200 + (b.id * 7) % 9800);
                this.pushFeed(t, pidA, a.name);
                if (Math.random() < 0.7) this.pushFeed(t, pidB, b.name);
            }
            emit -= 1;
        }

        // decay anomaly
        this.bad *= Math.pow(0.985, dt * 60);

        // update feed TTL and trim
        for (let i = this.feed.length - 1; i >= 0; i--) {
            this.feed[i].ttl -= dt;
            if (this.feed[i].ttl <= 0) this.feed.splice(i, 1);
        }

        // --- TREE DRAW (CLIPPED to top mini frame) ---
        c.save();
        c.beginPath(); c.rect(top.x, top.y, top.w, top.h); c.clip();

        // grid lines
        c.strokeStyle = "rgba(0,255,204,0.05)";
        c.lineWidth = 1;
        for (let i = 1; i < 6; i++) {
            const yy = top.y + (top.h * i / 6);
            c.beginPath(); c.moveTo(top.x, yy); c.lineTo(top.x + top.w, yy); c.stroke();
        }

        // layout by level within top frame
        const maxLvl = Math.max(...this.nodes.map(n => n.lvl));
        const lvlX = (lvl) => top.x + 20 + (top.w - 40) * (lvl / (maxLvl || 1));
        const lvlCounts = new Array(maxLvl + 1).fill(0);
        for (const n of this.nodes) lvlCounts[n.lvl]++;

        const lvlIndex = new Array(maxLvl + 1).fill(0);
        for (const n of this.nodes) {
            const i = lvlIndex[n.lvl]++;
            const count = lvlCounts[n.lvl];
            const yy = top.y + 26 + (top.h - 44) * ((i + 0.5) / Math.max(1, count));
            n.x = lvlX(n.lvl);
            n.y = yy;
        }

        // edges
        c.strokeStyle = "rgba(0,255,204,0.06)";
        c.lineWidth = 1.5;
        for (const n of this.nodes) {
            if (n.parent < 0) continue;
            const p = this.nodes[n.parent];
            c.beginPath();
            c.moveTo(p.x, p.y);
            const mxp = (p.x + n.x) * 0.5;
            c.lineTo(mxp, p.y);
            c.lineTo(mxp, n.y);
            c.lineTo(n.x, n.y);
            c.stroke();
        }

        // hover highlight (within top only)
        const mx = top.x + (mouseX + 1) * 0.5 * top.w;
        const my = top.y + (1 - (mouseY + 1) * 0.5) * top.h;
        let hover = -1, best = 1e9;
        for (let i = 0; i < this.nodes.length; i++) {
            const n = this.nodes[i];
            const d = (n.x - mx) ** 2 + (n.y - my) ** 2;
            if (d < best) { best = d; hover = i; }
        }
        const hoverN = (best < 18 * 18) ? this.nodes[hover] : null;

        // nodes + labels
        const actA = this.nodes[this.activeA];
        const actB = this.nodes[this.activeB];

        for (const n of this.nodes) {
            n.cpu = clamp01(n.cpu + (Math.random() - 0.5) * 0.04 * dt + 0.01 * Math.sin(t * 0.6 + n.id) * dt);
            n.mem = clamp01(n.mem + (Math.random() - 0.5) * 0.02 * dt);
            n.io = clamp01(n.io + (Math.random() - 0.5) * 0.03 * dt);

            const isAct = (n === actA) || (n === actB);
            const isHover = (hoverN === n);

            const pulse = isAct ? (0.5 + 0.5 * Math.sin(t * 10)) : 0;
            const baseA = isHover ? 0.30 : 0.12;
            const a = baseA + (isAct ? (0.18 + 0.26 * pulse) : 0);

            c.fillStyle = `rgba(0,255,204,${a})`;
            c.beginPath();
            c.arc(n.x, n.y, isAct ? 3.1 : (isHover ? 2.6 : 1.8), 0, Math.PI * 2);
            c.fill();

            if (isAct || isHover) {
                c.fillStyle = `rgba(0,255,204,${(isAct ? 0.08 : 0.05) + 0.06 * pulse})`;
                c.beginPath();
                c.arc(n.x, n.y, isAct ? 13 : 10, 0, Math.PI * 2);
                c.fill();
            }

            // keep labels from overflowing: draw fewer and shorter, still clipped
            if (n.lvl <= 2 || isAct || isHover) {
                c.fillStyle = "rgba(0,255,204,0.55)";
                c.font = "11px monospace";
                const pid = (200 + (n.id * 7) % 9800);
                const txt = `${n.name}(${pid})`;
                c.fillText(txt, n.x + 8, n.y + 4);

                // tiny cpu/mem bars
                const bx = n.x + 8;
                const by = n.y + 8;
                const bw = 52;
                c.fillStyle = "rgba(0,255,204,0.08)";
                c.fillRect(bx, by, bw, 3);
                c.fillRect(bx, by + 5, bw, 3);
                c.fillStyle = `rgba(0,255,204,${0.10 + 0.25 * (n.cpu)})`;
                c.fillRect(bx, by, bw * n.cpu, 3);
                c.fillStyle = `rgba(0,255,204,${0.08 + 0.22 * (n.mem)})`;
                c.fillRect(bx, by + 5, bw * n.mem, 3);
            }
        }

        c.restore(); // end top clip

        // --- SYSCALL LOG (CLIPPED to bottom mini frame) ---
        c.save();
        c.beginPath(); c.rect(bot.x, bot.y, bot.w, bot.h); c.clip();

        // background fill inside log
        c.fillStyle = "rgba(0,0,0,0.30)";
        c.fillRect(bot.x + 1, bot.y + 1, bot.w - 2, bot.h - 2);

        // compute how many lines fit and keep feed length accordingly
        const lineH = 13;
        const textTop = bot.y + 24;
        const usable = bot.h - 30;
        const linesFit = Math.max(4, Math.floor(usable / lineH));
        this.feedMax = linesFit;

        // if feed too short, pad by emitting a few immediately
        while (this.feed.length < Math.min(8, this.feedMax)) {
            const n = this.nodes[Math.floor(Math.random() * this.nodes.length)];
            this.pushFeed(t, (200 + (n.id * 7) % 9800), n.name);
        }

        // trim to fit
        while (this.feed.length > this.feedMax) this.feed.shift();

        c.font = "11px monospace";
        for (let i = 0; i < this.feed.length; i++) {
            const y = textTop + i * lineH;
            const item = this.feed[i];
            const alpha = item.err ? 0.80 : 0.48;
            c.fillStyle = `rgba(0,255,204,${alpha})`;
            c.fillText(item.line, bot.x + 10, y);
        }

        // subtle cursor
        const blink = 0.5 + 0.5 * Math.sin(t * 10);
        c.fillStyle = `rgba(0,255,204,${0.10 + 0.22 * blink})`;
        c.fillRect(bot.x + 10, bot.y + bot.h - 10, 14, 2);

        c.restore(); // end bottom clip

        // HUD (top bar of the whole panel)
        const load = clamp01(0.35 + 0.30 * Math.sin(t * 0.23) + 0.15 * Math.sin(t * 0.91));
        const io = clamp01(0.25 + 0.30 * Math.sin(t * 0.17 + 1.2) + 0.10 * Math.random());
        const actPid = actA ? (200 + (actA.id * 7) % 9800) : 0;
        c.fillStyle = "rgba(0,255,204,0.60)";
        c.font = "11px monospace";
        c.fillText(`load ${(load * 100).toFixed(0)}%`, x0 + 8, 16);
        c.fillText(`io ${(io * 100).toFixed(0)}%`, x0 + 140, 16);
        c.fillText(`active pid ${actPid}`, x0 + 260, 16);

        // badge state
        if (this.bad > 0.2 && (0.5 + 0.5 * Math.sin(t * 10)) > 0.35) this.badgeEl.textContent = "WARN";
        else this.badgeEl.textContent = "RUN";
    }
}
