// static/scene.js
export function initScene() {
    const canvas = document.getElementById("bg");

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);

    const camera = new THREE.PerspectiveCamera(
        60,
        window.innerWidth / window.innerHeight,
        0.1,
        2000
    );

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    // lights (subtle; still mostly wireframe)
    const ambient = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(ambient);

    const dir = new THREE.DirectionalLight(0xffffff, 0.35);
    dir.position.set(10, 20, 10);
    scene.add(dir);

    camera.position.set(0, 5, 14);

    const clock = new THREE.Clock();

    window.addEventListener("resize", () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    function animate(tick) {
        const loop = () => {
            requestAnimationFrame(loop);
            const dt = Math.min(clock.getDelta(), 0.033);
            const t = clock.elapsedTime;
            tick?.(dt, t);
            renderer.render(scene, camera);
        };
        loop();
    }

    return { scene, camera, renderer, animate };
}
