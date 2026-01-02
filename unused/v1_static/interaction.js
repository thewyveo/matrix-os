// static/interaction.js
export const interaction = {
    // raw mouse in [-1, 1]
    mouse: new THREE.Vector2(0, 0),

    // smoothed mouse in [-1, 1]
    smooth: new THREE.Vector2(0, 0),

    timeScale: 1,
    lastMove: Date.now(),
    inside: true
};

function setMouseFromEvent(e) {
    interaction.mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    interaction.mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    interaction.lastMove = Date.now();
}

window.addEventListener("mousemove", (e) => {
    interaction.inside = true;
    setMouseFromEvent(e);
});

window.addEventListener("mouseenter", (e) => {
    interaction.inside = true;
    setMouseFromEvent(e);
});

window.addEventListener("mouseleave", () => {
    // freeze at last values instead of snapping on re-entry
    interaction.inside = false;
});

window.addEventListener("wheel", (e) => {
    interaction.timeScale += e.deltaY * -0.00035;
    interaction.timeScale = Math.max(0.25, Math.min(3.0, interaction.timeScale));
});
