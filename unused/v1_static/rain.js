// static/rain.js
export function createRain(scene) {
    const count = 5000;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        const ix = i * 3;
        pos[ix + 0] = (Math.random() - 0.5) * 70;
        pos[ix + 1] = (Math.random() - 0.5) * 50 + 15;
        pos[ix + 2] = (Math.random() - 0.5) * 70;

        // initial velocity
        vel[ix + 0] = (Math.random() - 0.5) * 0.5;
        vel[ix + 1] = - (0.8 + Math.random() * 1.6);
        vel[ix + 2] = (Math.random() - 0.5) * 0.5;
    }

    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));

    const mat = new THREE.PointsMaterial({
        size: 0.06,
        color: 0x00ff66,
        transparent: true,
        opacity: 0.75
    });

    const points = new THREE.Points(geo, mat);
    points.position.set(0, 0, 0);
    scene.add(points);

    function flowField(x, z, t) {
        // simple swirl field around origin
        const r = Math.sqrt(x * x + z * z) + 0.0001;
        const tx = -z / r;
        const tz = x / r;
        const strength = 0.6 + 0.4 * Math.sin(t * 0.6 + r * 0.08);
        return { fx: tx * strength, fz: tz * strength };
    }

    return {
        update(dt, t, wobble) {
            const arr = geo.attributes.position.array;

            for (let i = 0; i < count; i++) {
                const ix = i * 3;
                let x = arr[ix + 0];
                let y = arr[ix + 1];
                let z = arr[ix + 2];

                const f = flowField(x, z, t);
                // apply flow + fall
                x += (vel[ix + 0] + f.fx * (0.6 + wobble)) * dt * 6.0;
                z += (vel[ix + 2] + f.fz * (0.6 + wobble)) * dt * 6.0;
                y += vel[ix + 1] * dt * (8.0 + wobble * 10.0);

                // wrap
                if (y < -20) {
                    y = 30 + Math.random() * 25;
                    x = (Math.random() - 0.5) * 70;
                    z = (Math.random() - 0.5) * 70;
                }

                arr[ix + 0] = x;
                arr[ix + 1] = y;
                arr[ix + 2] = z;
            }

            geo.attributes.position.needsUpdate = true;

            // global rotation adds depth
            points.rotation.y += dt * 0.03;
            mat.opacity = 0.62 + 0.2 * Math.sin(t * 0.5);
        }
    };
}
