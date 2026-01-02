// static/panels.js
export function createPanels(scene) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.9
    });

    const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), mat);
    panel.position.set(7.5, 4.2, 1.0);
    scene.add(panel);

    // tiny secondary panel
    const panel2 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.2), mat.clone());
    panel2.position.set(7.8, 2.1, -2.0);
    panel2.material.map = texture;
    scene.add(panel2);

    function draw(t) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // background
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // border
        ctx.strokeStyle = "rgba(0,255,204,0.6)";
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

        ctx.fillStyle = "#00ffcc";
        ctx.font = "18px monospace";
        ctx.fillText("POSTHUMAN.OS / telemetry", 20, 42);

        ctx.font = "16px monospace";
        ctx.fillText("kernel: entropy.kernel", 20, 72);
        ctx.fillText("daemon: overmind", 20, 98);

        // fake bars
        const bar = (label, v, y) => {
            ctx.fillStyle = "rgba(0,255,204,0.85)";
            ctx.fillText(label, 20, y);
            ctx.strokeStyle = "rgba(0,255,204,0.35)";
            ctx.strokeRect(170, y - 14, 300, 14);
            ctx.fillStyle = "rgba(0,255,204,0.55)";
            ctx.fillRect(170, y - 14, 300 * v, 14);
        };

        bar("entropy", 0.5 + 0.5 * Math.sin(t * 0.7), 140);
        bar("load", 0.5 + 0.5 * Math.sin(t * 1.1 + 1.5), 170);
        bar("attn", 0.5 + 0.5 * Math.sin(t * 0.9 + 3.3), 200);

        texture.needsUpdate = true;
    }

    return {
        update(dt, t, wobble) {
            draw(t);

            // float drift
            panel.position.y = 4.2 + Math.sin(t * 0.6) * 0.35;
            panel.position.z = 1.0 + Math.cos(t * 0.5) * 0.35;
            panel.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.05;

            panel2.position.y = 2.1 + Math.sin(t * 0.7 + 2) * 0.25;
            panel2.rotation.y = -0.25 + Math.sin(t * 0.35 + 1.2) * 0.05;

            // slightly more transparent with entropy
            panel.material.opacity = 0.9 - wobble * 0.25;
            panel2.material.opacity = 0.85 - wobble * 0.25;
        }
    };
}
