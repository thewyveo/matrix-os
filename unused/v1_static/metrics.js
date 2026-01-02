// static/metrics.js
const terminal = document.getElementById("terminal");

let metricSource = null;
export function setMetricSource(fn) {
    metricSource = fn;
}

export function updateMetrics() {
    const m = metricSource ? metricSource() : {
        entropy: Math.random() * 10,
        attention: Math.random(),
        hallucination: Math.random(),
        process: "overmind"
    };

    terminal.innerText =
        `entropy: ${Number(m.entropy).toFixed(3)}
attention: ${Number(m.attention).toFixed(3)}
hallucination_index: ${Number(m.hallucination).toFixed(3)}
process: ${m.process}`;
}
