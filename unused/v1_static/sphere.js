// static/sphere.js
export function createSphere(scene) {
    const geometry = new THREE.SphereGeometry(3.2, 40, 40);
    const material = new THREE.MeshBasicMaterial({
        wireframe: true,
        color: 0x00ffcc
    });

    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.set(0, 2.3, 0);
    scene.add(sphere);

    // inner glow points on the sphere
    const pts = [];
    for (let i = 0; i < 1200; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const r = 3.2;
        pts.push(
            new THREE.Vector3(
                r * Math.sin(phi) * Math.cos(theta),
                r * Math.cos(phi),
                r * Math.sin(phi) * Math.sin(theta)
            )
        );
    }
    const pgeo = new THREE.BufferGeometry().setFromPoints(pts);
    const pmat = new THREE.PointsMaterial({ size: 0.045, color: 0x00ffaa });
    const points = new THREE.Points(pgeo, pmat);
    points.position.copy(sphere.position);
    scene.add(points);

    return {
        update(dt, t, wobble) {
            sphere.rotation.y += dt * (0.22 + wobble * 0.6);
            sphere.rotation.x += dt * (0.12 + wobble * 0.25);

            // subtle breathing
            const s = 1 + Math.sin(t * 1.3) * 0.05;
            sphere.scale.set(s, s, s);

            // points shimmer
            points.rotation.y -= dt * 0.08;
            points.rotation.x += dt * 0.05;
        }
    };
}
