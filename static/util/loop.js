export function createLoop(update) {
    let last = performance.now();
    let t = 0;

    function frame(now) {
        const dt = Math.min(0.033, (now - last) / 1000);
        last = now;
        t += dt;
        update(dt, t);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}
