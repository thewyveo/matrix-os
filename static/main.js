import { shuffle } from "./util/rng.js";
import { createLoop } from "./util/loop.js";

import { SpherePanel } from "./panels/SpherePanel.js";
import { CombinedFieldPanel } from "./panels/CombinedFieldPanel.js";
import { SignalPanel } from "./panels/SignalPanel.js";
import { MapAStarPanel } from "./panels/MapAStarPanel.js";
import { RadarPanel } from "./panels/RadarPanel.js";
import { CodePanel } from "./panels/CodePanel.js";
import { AnalyticsPanel } from "./panels/AnalyticsPanel.js";
import { PhysicsPhaseTrailsPanel } from "./panels/PhysicsPhaseTrailsPanel.js";
import { PhysicsFieldLinesPanel } from "./panels/PhysicsFieldLinesPanel.js";
import { PhysicsRelativityLensPanel } from "./panels/PhysicsRelativityLensPanel.js";
import { ConsolePanel } from "./panels/ConsolePanel.js";

import { SmithChartPanel } from "./panels/SmithChartPanel.js";
import { MindMapNNPanel } from "./panels/MindMapNNPanel.js";
import { AerospaceMultiPanel } from "./panels/AerospaceMultiPanel.js";
import { NeoRainPanel } from "./panels/NeoRainPanel.js";
import { HistogramComboPanel } from "./panels/HistogramComboPanel.js";
import { SystemGaugesPanel } from "./panels/SystemGaugesPanel.js";

import { NeuralLayerFlowPanel } from "./panels/NeuralLayerFlowPanel.js";

import { AnatomyPanel } from "./panels/AnatomyPanel.js";
import { SigintSpectrogramPanel } from "./panels/SigintSpectrogramPanel.js";
import { ConstellationPanel } from "./panels/ConstellationPanel.js";
import { EyeDiagramPanel } from "./panels/EyeDiagramPanel.js";

import { FFTPanel } from "./panels/FFTPanel.js";
import { AntennaPatternPanel } from "./panels/AntennaPatternPanel.js";
import { KalmanPanel } from "./panels/KalmanPanel.js";

import { LCSFieldPanel } from "./panels/LCSFieldPanel.js";
import { SlamPanel } from "./panels/SlamPanel.js";
import { TernaryPanel } from "./panels/TernaryPanel.js";
import { BifurcationPanel } from "./panels/BifurcationPanel.js";

import { ProcessTreePanel } from "./panels/ProcessTreePanel.js";
import { PacketStreamPanel } from "./panels/PacketStreamPanel.js";

import { PlasmaSpectrogramPanel } from "./panels/PlasmaSpectrogramPanel.js";
import { OrbitTelemetryPanel } from "./panels/OrbitTelemetryPanel.js";
import { QuantumLatticePanel } from "./panels/QuantumLatticePanel.js";
import { AsciiEyePinnedPanel } from "./panels/AsciiEyePinnedPanel.js";

const grid = document.getElementById("grid");
const clockEl = document.getElementById("clock");
const errorsEl = document.getElementById("errors");

function logErr(msg) {
    if (!errorsEl) return;
    errorsEl.style.display = "block";
    errorsEl.textContent += msg + "\n";
}

let timeScale = 1.0;
window.addEventListener("wheel", (e) => {
    timeScale += e.deltaY * -0.00035;
    timeScale = Math.max(0.25, Math.min(3.0, timeScale));
});

const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
window.addEventListener("mousemove", (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

function updateClock() {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    clockEl.textContent = `${hh}:${mm}:${ss}  ts=${timeScale.toFixed(2)}`;
}
setInterval(updateClock, 250);
updateClock();

const panelDefs = [
    { cls: SpherePanel, spanX: 1, spanY: 1 },
    { cls: CombinedFieldPanel, spanX: 1, spanY: 1 },
    { cls: SignalPanel, spanX: 1, spanY: 1 },
    { cls: MapAStarPanel, spanX: 2, spanY: 1 },
    { cls: RadarPanel, spanX: 1, spanY: 1 },
    { cls: CodePanel, spanX: 1, spanY: 1 },
    { cls: AnalyticsPanel, spanX: 1, spanY: 1 },
    { cls: PhysicsPhaseTrailsPanel, spanX: 1, spanY: 1 },
    { cls: PhysicsFieldLinesPanel, spanX: 1, spanY: 1 },
    { cls: PhysicsRelativityLensPanel, spanX: 1, spanY: 1 },
    { cls: ConsolePanel, spanX: 2, spanY: 1 },

    { cls: SmithChartPanel, spanX: 1, spanY: 1 },
    { cls: MindMapNNPanel, spanX: 2, spanY: 1 },
    { cls: NeuralLayerFlowPanel, spanX: 2, spanY: 1 },

    { cls: AerospaceMultiPanel, spanX: 2, spanY: 1 },
    { cls: NeoRainPanel, spanX: 1, spanY: 1 },
    { cls: HistogramComboPanel, spanX: 2, spanY: 1 },
    { cls: SystemGaugesPanel, spanX: 1, spanY: 1 },

    { cls: AnatomyPanel, spanX: 2, spanY: 2 },
    { cls: SigintSpectrogramPanel, spanX: 1, spanY: 1 },
    { cls: ConstellationPanel, spanX: 1, spanY: 1 },
    { cls: EyeDiagramPanel, spanX: 2, spanY: 1 },

    { cls: FFTPanel, spanX: 2, spanY: 1 },
    { cls: AntennaPatternPanel, spanX: 1, spanY: 1 },
    { cls: KalmanPanel, spanX: 2, spanY: 1 },

    { cls: LCSFieldPanel, spanX: 1, spanY: 1 },
    { cls: SlamPanel, spanX: 1, spanY: 1 },
    { cls: TernaryPanel, spanX: 1, spanY: 1 },
    { cls: BifurcationPanel, spanX: 1, spanY: 1 },

    { cls: ProcessTreePanel, spanX: 1, spanY: 2 },
    { cls: PacketStreamPanel, spanX: 1, spanY: 1 },

    { cls: PlasmaSpectrogramPanel, spanX: 1, spanY: 1 },
    { cls: OrbitTelemetryPanel, spanX: 1, spanY: 1 },
    { cls: QuantumLatticePanel, spanX: 1, spanY: 1 },
];

// ✅ create pinned eye ONCE
let pinnedEye = null;
try {
    pinnedEye = new AsciiEyePinnedPanel({ grid, spanX: 1, spanY: 1 });

    // pin to top-right dynamically
    const cs = getComputedStyle(grid);
    const cols = (cs.gridTemplateColumns || "").split(" ").filter(Boolean).length || 4;
    pinnedEye.root.style.gridColumn = `${cols} / span 1`;
    pinnedEye.root.style.gridRow = `1 / span 1`;
} catch (e) {
    logErr("[PINNED EYE FAILED] " + (e && e.stack ? e.stack : String(e)));
}

// shuffle rest
shuffle(panelDefs, Math.random);

const panels = [];
if (pinnedEye) panels.push(pinnedEye);

// create others safely so one broken panel can't kill the whole UI
for (const def of panelDefs) {
    try {
        panels.push(new def.cls({ grid, spanX: def.spanX, spanY: def.spanY }));
    } catch (e) {
        logErr(`[PANEL FAILED] ${def.cls?.name || "Unknown"}: ` + (e && e.stack ? e.stack : String(e)));
    }
}

createLoop((dt, t) => {
    const lerp = 1 - Math.pow(0.0005, dt);
    mouse.sx += (mouse.x - mouse.sx) * lerp;
    mouse.sy += (mouse.y - mouse.sy) * lerp;

    const ctx = {
        dt: dt * timeScale,
        t,
        timeScale,
        mouseX: mouse.sx,
        mouseY: mouse.sy
    };

    for (const p of panels) {
        try { p.update(ctx); }
        catch (e) { logErr(`[UPDATE FAILED] ${p.constructor?.name || "Unknown"}: ` + (e && e.stack ? e.stack : String(e))); }
    }
});
