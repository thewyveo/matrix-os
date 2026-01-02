export function makeWindow({ title, badge, spanX = 1, spanY = 1 }) {
    const root = document.createElement("div");
    root.className = "window";
    root.style.gridColumn = `span ${spanX}`;
    root.style.gridRow = `span ${spanY}`;

    const titlebar = document.createElement("div");
    titlebar.className = "titlebar";

    const t = document.createElement("div");
    t.className = "title";
    t.textContent = title;

    const b = document.createElement("div");
    b.className = "badge";
    b.textContent = badge || "RUNNING";

    titlebar.appendChild(t);
    titlebar.appendChild(b);

    const content = document.createElement("div");
    content.className = "content";

    root.appendChild(titlebar);
    root.appendChild(content);

    return { root, content, badgeEl: b };
}

export function fitCanvasToCSS(canvas, devicePixelRatioCap = 2) {
    const dpr = Math.min(window.devicePixelRatio || 1, devicePixelRatioCap);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width * dpr));
    const h = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        return true;
    }
    return false;
}
