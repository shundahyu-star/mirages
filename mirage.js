function add(parent, tag, attrs = {}) {
    const box = document.createElementNS('http://www.w3.org/2000/svg', tag);
    set(box, attrs);
    parent.appendChild(box);
    return box;
};

function set(el, attrs) {
    for (const name in attrs) {
        if (name === 'text') {
            el.textContent = attrs[name];
        } else {
            el.setAttribute(name, attrs[name]);
        }
    }
}
function line(points) {};
function clamp(v, min, max) {};
function kelvin(c) {};
function index(T, z = 0) {};
function indexSlope(T, dTdz, z = 0) {};
function curve(dndz) {};
function lazily(draw) {};
function onResize(stage, redraw) {};
function hookSlider(toy, format, redraw) {};
function makeKnob(parent, label, arrows) {};
function draggable(knob, stage, where, move, limits) {};