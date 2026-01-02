// static/attractor.js
export function createAttractor(scene) {
    const points = [];
    let x = 0.1, y = 0, z = 0;
    const a = 10, b = 28, c = 8 / 3;

    for (let i = 0; i < 4500; i++) {
        const dx = a * (y - x) * 0.006;
        const dy = (x * (b - z) - y) * 0.006;
        const dz = (x * y - c * z) * 0.006;
        x += dx; y += dy; z += dz;
        points.push(new THREE.Vector3(x * 0.045, y * 0.045, z * 0.045));
    }

    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.PointsMaterial({ size: 0.02, color: 0x00ffff, transparent: true, opacity: 0.8 });
    const attractor = new THREE.Points(geo, mat);

    // Zone: left side
    attractor.position.set(-8.5, 1.2, -2.0);
    attractor.scale.set(1.1, 1.1, 1.1);
    scene.add(attractor);

    return {
        update(dt, t, wobble) {
            attractor.rotation.y += dt * (0.15 + wobble * 0.25);
            attractor.rotation.x += dt * 0.05;
            mat.opacity = 0.65 + 0.25 * Math.sin(t * 0.9);
        }
    };
}
