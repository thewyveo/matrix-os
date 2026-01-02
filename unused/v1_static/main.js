import { initScene } from "./scene.js";
import { addFog } from "./fog.js";
import { createSphere } from "./sphere.js";
import { createNetwork } from "./network.js";
import { createHeatmap } from "./heatmap.js";
import { createRain } from "./rain.js";
import { createPanels } from "./panels.js";
import { updateMetrics, setMetricSource } from "./metrics.js";

import { interaction } from "./interaction.js";
import { updateEntropy } from "./entropy.js";

const { scene, camera, animate } = initScene();
addFog(scene);

const sphere = createSphere(scene);
const network = createNetwork(scene);
const heatmap = createHeatmap(scene);
const rain = createRain(scene);
const panels = createPanels(scene);

setMetricSource(() => ({
    entropy: currentEntropy,
    attention: network.getAttention?.() ?? Math.random(),
    hallucination: heatmap.getHallucination?.() ?? Math.random(),
    process: "overmind"
}));

let currentEntropy = 0;

let camAngle = 0;
const camRadius = 16;

animate((dt, t) => {
    const idle = (Date.now() - interaction.lastMove) > 1400;
    currentEntropy = updateEntropy(!idle);

    const timeScale = interaction.timeScale;
    const sdt = dt * timeScale;

    camAngle += sdt * 0.15;

    // smooth mouse
    const lerp = 1 - Math.pow(0.0005, dt);
    interaction.smooth.x += (interaction.mouse.x - interaction.smooth.x) * lerp;
    interaction.smooth.y += (interaction.mouse.y - interaction.smooth.y) * lerp;

    // full 360°
    const mx = interaction.smooth.x * Math.PI;
    const my = interaction.smooth.y * 0.8;

    camera.position.x = Math.cos(camAngle + mx) * camRadius;
    camera.position.z = Math.sin(camAngle + mx) * camRadius;
    camera.position.y = 6.0 + Math.sin(t * 0.6) * 0.35 + my * 2.2;

    camera.lookAt(0, 1.2, 0);

    const wobble = currentEntropy * 0.6;

    sphere.update?.(sdt, t, wobble);
    network.update?.(sdt, t, wobble);
    heatmap.update?.(sdt, t, wobble);
    rain.update?.(sdt, t, wobble);
    panels.update?.(sdt, t, wobble);

    updateMetrics();
});
