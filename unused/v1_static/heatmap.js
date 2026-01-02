// static/heatmap.js
export function createHeatmap(scene) {
    const geo = new THREE.PlaneGeometry(26, 26, 120, 120);
    const mat = new THREE.MeshBasicMaterial({
        wireframe: true,
        color: 0x083a66,
        transparent: true,
        opacity: 0.95
    });

    const plane = new THREE.Mesh(geo, mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -3.5;
    scene.add(plane);

    const base = geo.attributes.position.array.slice(); // copy for reference

    // fake metric
    let halluc = 0.3;

    function height(x, z, t, wobble) {
        // layered waves
        const w1 = Math.sin((x * 0.35) + t * 1.2) * 0.78;
        const w2 = Math.cos((z * 0.28) - t * 0.9) * 0.54;
        const w3 = Math.sin((x + z) * 0.18 + t * 1.7) * 0.62;

        // occasional “spike”
        const spike = Math.exp(-((x - 2.5) ** 2 + (z + 1.0) ** 2) * 0.08) * (0.7 + 0.3 * Math.sin(t * 2.0));

        return (w1 + w2 + w3 + spike) * (0.7 + wobble * 1.1);
    }

    return {
        getHallucination() { return halluc; },

        update(dt, t, wobble) {
            const arr = geo.attributes.position.array;

            for (let i = 0; i < arr.length; i += 3) {
                const x = base[i + 0];
                const y0 = base[i + 1];
                const z = base[i + 2];

                arr[i + 1] = y0 + height(x, z, t, wobble);
            }

            geo.attributes.position.needsUpdate = true;

            // “hallucination” tied to turbulence
            halluc = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.7)) * (0.5 + wobble * 0.5);

            // subtle breathing opacity
            mat.opacity = 0.82 + 0.12 * Math.sin(t * 0.8);
        }
    };
}
