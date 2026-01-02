// static/network.js
export function createNetwork(scene) {
    const N = 300;
    const nodes = [];
    const velocities = [];
    const group = new THREE.Group();

    // Zone: behind/around the sphere
    const center = new THREE.Vector3(0, 2.0, 0);

    for (let i = 0; i < N; i++) {
        const node = new THREE.Mesh(
            new THREE.SphereGeometry(0.075, 10, 10),
            new THREE.MeshBasicMaterial({ color: 0x00ffaa })
        );

        const radius = 6 + Math.random() * 6;
        const a = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.5) * 4;

        node.position.set(
            center.x + Math.cos(a) * radius,
            center.y + y,
            center.z + Math.sin(a) * radius
        );

        nodes.push(node);
        velocities.push(new THREE.Vector3(
            (Math.random() - 0.5) * 0.8,
            (Math.random() - 0.5) * 0.5,
            (Math.random() - 0.5) * 0.8
        ));

        group.add(node);
    }

    // Edges: connect near neighbors
    const edges = [];
    const maxEdgesPerNode = 2;

    for (let i = 0; i < N; i++) {
        let edgesMade = 0;
        for (let j = i + 1; j < N && edgesMade < maxEdgesPerNode; j++) {
            const d = nodes[i].position.distanceTo(nodes[j].position);
            if (d < 6.5 && Math.random() < 0.22) {
                const geo = new THREE.BufferGeometry();
                const pos = new Float32Array(6);
                geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
                const mat = new THREE.LineBasicMaterial({ color: 0x004444, transparent: true, opacity: 0.9 });
                const line = new THREE.Line(geo, mat);

                edges.push({ i, j, line, phase: Math.random() * 10 });
                group.add(line);
                edgesMade++;
            }
        }
    }

    scene.add(group);

    // signal "pulses" as small sprites moving along random edges
    const pulses = [];
    for (let k = 0; k < 20; k++) {
        const p = new THREE.Mesh(
            new THREE.SphereGeometry(0.04, 10, 10),
            new THREE.MeshBasicMaterial({ color: 0x00ffcc })
        );
        p.userData.edge = edges[Math.floor(Math.random() * edges.length)];
        p.userData.u = Math.random();
        p.userData.speed = 0.25 + Math.random() * 0.65;
        group.add(p);
        pulses.push(p);
    }

    let attention = 0.9;

    return {
        getAttention() { return attention; },

        update(dt, t, wobble) {
            // drift nodes
            for (let i = 0; i < N; i++) {
                const v = velocities[i];
                const n = nodes[i];

                // mild curl noise-ish drift
                v.x += Math.sin(t * 0.7 + i) * 0.002;
                v.z += Math.cos(t * 0.6 + i) * 0.002;

                n.position.addScaledVector(v, dt);

                // keep in a soft shell
                const to = n.position.clone().sub(center);
                const r = to.length();
                const target = 7.5 + Math.sin(t * 0.4) * 0.6;
                if (r > 12.5) v.multiplyScalar(0.92);
                if (r > target) {
                    to.normalize();
                    n.position.addScaledVector(to, -dt * (0.9 + wobble));
                }
            }

            // update edge geometry + pulsing alpha
            for (const e of edges) {
                const a = nodes[e.i].position;
                const b = nodes[e.j].position;

                const arr = e.line.geometry.attributes.position.array;
                arr[0] = a.x; arr[1] = a.y; arr[2] = a.z;
                arr[3] = b.x; arr[4] = b.y; arr[5] = b.z;
                e.line.geometry.attributes.position.needsUpdate = true;

                e.phase += dt * (2.0 + wobble * 4.0);
                const glow = 0.55 + 0.35 * Math.sin(e.phase);
                e.line.material.opacity = 0.55 + glow * 0.8;
            }

            // move pulses along edges
            for (const p of pulses) {
                const e = p.userData.edge;
                if (!e) continue;

                p.userData.u += dt * p.userData.speed * (1.0 + wobble * 0.8);
                if (p.userData.u > 1) {
                    p.userData.u = 0;
                    p.userData.edge = edges[Math.floor(Math.random() * edges.length)];
                }

                const a = nodes[p.userData.edge.i].position;
                const b = nodes[p.userData.edge.j].position;
                p.position.lerpVectors(a, b, p.userData.u);
            }

            // derive a fake attention value from motion
            attention = 0.5 + 0.5 * Math.sin(t * 0.9) * (0.6 + 0.4 * (1 - wobble));
        }
    };
}
