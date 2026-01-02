import { makeWindow, fitCanvasToCSS } from "../util/dom.js";

export class SpherePanel {
    constructor({ grid, spanX = 1, spanY = 1 }) {
        const { root, content, badgeEl } = makeWindow({
            title: "SPHERE · lattice shell",
            badge: "GPU",
            spanX, spanY
        });
        this.root = root;
        this.badgeEl = badgeEl;

        // content wrapper so we can overlay HUD
        this.wrap = document.createElement("div");
        this.wrap.style.position = "absolute";
        this.wrap.style.inset = "0";
        content.appendChild(this.wrap);

        this.canvas = document.createElement("canvas");
        this.wrap.appendChild(this.canvas);
        grid.appendChild(root);

        // HUD overlay
        this.hud = document.createElement("div");
        this.hud.style.position = "absolute";
        this.hud.style.inset = "0";
        this.hud.style.pointerEvents = "none";
        this.hud.style.fontSize = "11px";
        this.hud.style.color = "rgba(0,255,204,0.75)";
        this.hud.style.textShadow = "0 0 10px rgba(0,255,204,0.2)";
        this.wrap.appendChild(this.hud);

        const mk = (pos) => {
            const d = document.createElement("div");
            d.style.position = "absolute";
            d.style[pos[0]] = "8px";
            d.style[pos[1]] = "8px";
            d.style.whiteSpace = "pre";
            d.style.opacity = "0.9";
            this.hud.appendChild(d);
            return d;
        };
        this.hTL = mk(["left", "top"]);
        this.hTR = mk(["right", "top"]);
        this.hBL = mk(["left", "bottom"]);
        this.hBR = mk(["right", "bottom"]);

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x050608, 0.10);

        this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
        this.camera.position.set(0, 0.8, 6);

        const ambient = new THREE.AmbientLight(0xffffff, 0.35);
        this.scene.add(ambient);

        const dir = new THREE.DirectionalLight(0xffffff, 0.35);
        dir.position.set(8, 10, 6);
        this.scene.add(dir);

        const geo = new THREE.SphereGeometry(2.2, 44, 44);
        const mat = new THREE.MeshBasicMaterial({ wireframe: true, color: 0x00ffcc });
        this.sphere = new THREE.Mesh(geo, mat);
        this.sphere.position.y = 0.2;
        this.scene.add(this.sphere);

        // points on shell
        const pts = [];
        for (let i = 0; i < 1500; i++) {
            const u = Math.random(), v = Math.random();
            const theta = 2 * Math.PI * u;
            const phi = Math.acos(2 * v - 1);
            const r = 2.2;
            pts.push(new THREE.Vector3(
                r * Math.sin(phi) * Math.cos(theta),
                r * Math.cos(phi),
                r * Math.sin(phi) * Math.sin(theta)
            ));
        }
        const pgeo = new THREE.BufferGeometry().setFromPoints(pts);
        const pmat = new THREE.PointsMaterial({ size: 0.05, color: 0x00ffaa, transparent: true, opacity: 0.8 });
        this.points = new THREE.Points(pgeo, pmat);
        this.points.position.copy(this.sphere.position);
        this.scene.add(this.points);

        // add a few “anchor nodes” + labeled edges
        this.anchors = [
            { name: "N0", p: new THREE.Vector3(1.6, 1.0, 0.6) },
            { name: "N7", p: new THREE.Vector3(-1.3, 0.4, -1.2) },
            { name: "KX", p: new THREE.Vector3(0.2, -1.2, 1.7) },
            { name: "β3", p: new THREE.Vector3(-0.4, 1.4, 1.4) }
        ];

        const nodeGeo = new THREE.SphereGeometry(0.08, 12, 12);
        const nodeMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc });
        for (const a of this.anchors) {
            const m = new THREE.Mesh(nodeGeo, nodeMat);
            m.position.copy(a.p).add(this.sphere.position);
            this.scene.add(m);
            a.mesh = m;
        }

        const edgeMat = new THREE.LineBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.25 });
        const mkEdge = (A, B) => {
            const g = new THREE.BufferGeometry().setFromPoints([A.mesh.position, B.mesh.position]);
            const l = new THREE.Line(g, edgeMat);
            this.scene.add(l);
            return l;
        };

        this.edges = [
            mkEdge(this.anchors[0], this.anchors[1]),
            mkEdge(this.anchors[1], this.anchors[2]),
            mkEdge(this.anchors[2], this.anchors[3]),
            mkEdge(this.anchors[3], this.anchors[0])
        ];
    }

    update({ dt, t, mouseX, mouseY }) {
        const resized = fitCanvasToCSS(this.canvas);
        if (resized) {
            const w = this.canvas.width, h = this.canvas.height;
            this.renderer.setSize(w, h, false);
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
        }

        // parallax camera
        this.camera.position.x = mouseX * 0.9;
        this.camera.position.y = 0.8 + mouseY * 0.5;
        this.camera.lookAt(0, 0.2, 0);

        // motion
        this.sphere.rotation.y += dt * 0.35;
        this.sphere.rotation.x += dt * 0.18;
        this.points.rotation.y -= dt * 0.12;
        this.points.rotation.x += dt * 0.06;

        const s = 1 + Math.sin(t * 1.2) * 0.01;
        this.sphere.scale.set(s, s, s);

        // keep anchors glued to sphere surface as it rotates
        for (const a of this.anchors) {
            a.mesh.position.copy(a.p).add(this.sphere.position);
        }
        // edges update (line geometry)
        for (const e of this.edges) {
            e.geometry.setFromPoints([e.geometry.userData?.A || e.geometry.attributes.position,]); // noop protection
            // easiest: just rebuild from current endpoints:
            const pts = e.geometry.attributes.position.array;
            // not reliable if old; rebuild:
        }
        // rebuild edges cleanly:
        for (let i = 0; i < this.edges.length; i++) {
            const A = this.anchors[i].mesh.position;
            const B = this.anchors[(i + 1) % this.anchors.length].mesh.position;
            this.edges[i].geometry.setFromPoints([A, B]);
            this.edges[i].material.opacity = 0.18 + 0.12 * (0.5 + 0.5 * Math.sin(t * 2.1 + i));
        }

        this.renderer.render(this.scene, this.camera);

        // HUD text
        const entropy = 0.5 + 0.5 * Math.sin(t * 0.7);
        const attn = 0.5 + 0.5 * Math.cos(t * 0.9 + 0.4);
        const load = 0.5 + 0.5 * Math.sin(t * 1.1 + 1.3);

        this.hTL.textContent =
            `core: lattice.kernel
clk:  ${(220 + 30 * Math.sin(t * 0.8)).toFixed(1)} Hz
temp: ${(42 + 8 * Math.sin(t * 0.4)).toFixed(1)} C`;

        this.hTR.textContent =
            `entropy: ${entropy.toFixed(3)}
attn:    ${attn.toFixed(3)}
load:    ${load.toFixed(3)}`;

        // obfuscated link labels
        const obf = (seed) => {
            const s = "xkq9m2v7r1b0a6c8d3e5f4";
            let out = "";
            for (let i = 0; i < 8; i++) {
                const idx = Math.floor((Math.sin(seed * 10 + i) * 0.5 + 0.5) * s.length);
                out += s[idx];
            }
            return out;
        };

        this.hBL.textContent =
            `links:
  ${this.anchors[0].name} → ${this.anchors[1].name} :: ${obf(t * 0.9)}
  ${this.anchors[1].name} → ${this.anchors[2].name} :: ${obf(t * 1.1)}`;

        this.hBR.textContent =
            `status:
  sync: ${(0.5 + 0.5 * Math.sin(t * 1.8)) > 0.86 ? "LOCK" : "OK"}
  io:   ${(0.5 + 0.5 * Math.sin(t * 1.2 + 2.2)) > 0.70 ? "burst" : "idle"}`;

        const v = 0.6 + 0.4 * Math.sin(t * 2.3);
        this.badgeEl.textContent = v > 0.85 ? "GPU · SYNC" : "GPU";
    }
}
