function add(parent, tag, attrs = {}) {
    const box = document.createElementNS('http://www.w3.org/2000/svg', tag);
    set(box, attrs);
    parent.appendChild(box);
    return box;
}

function set(el, attrs) {
    for (const name in attrs) {
        if (name === 'text') {
            el.textContent = attrs[name];
        } else {
            el.setAttribute(name, attrs[name]);
        }
    }
}

function line(points) {
    return 'M' + points.map(p => p[0] + ' ' + p[1]).join('L');
}
function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
}
function kelvin(c) {
    return c + 273.15;
}
function index(T, z = 0) {
     return 1 + (1.000277 - 1) * (288.15 / T) * Math.exp(-z / 8400);
}
function indexSlope(T, dTdz, z = 0) {
    return -(index(T, z) - 1) * (dTdz / T + 1 / 8400);
}
function curve(dndz) {
    return dndz / 1.000277 + 1 / 6371000;
}

function lazily(draw) {
    let waiting = false;
    return () => {
        if (waiting) return;
        waiting = true;
        requestAnimationFrame(() => {
            waiting = false;
            draw();
        });
    };
}
function onResize(stage, redraw) {
    const size = { w: stage.clientWidth || 800, h: stage.clientHeight || 380 };
    new ResizeObserver(() => {
        size.w = stage.clientWidth;
        size.h = stage.clientHeight;
        redraw();
    }).observe(stage);
    return size;
}
function hookSlider(toy, format, redraw) {};
function makeKnob(parent, label, arrows) {};
function draggable(knob, stage, where, move, limits) {};