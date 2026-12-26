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
function hookSlider(toy, format, redraw) {
    const input = toy.querySelector('input');
    const output = toy.querySelector('output');

    function sync() {
        const fraction = (input.value - input.min) / (input.max - input.min);
        input.style.setProperty('--fill', `calc(15px + (100% - 30px) * ${fraction})`);
        output.textContent = format(+input.value);
        redraw();
    }

    input.addEventListener('input', sync);
    sync();

    return () => +input.value;
}

function makeKnob(parent, label, arrows) {
    const knob = add(parent, 'g', {
        class: 'knob',
        tabindex: 0,
        role: 'slider',
        'aria-label': label
    });

    add(knob, 'circle', {
        r: 30,
        fill: 'transparent'
    });

    const face = add(knob, 'g', { class: 'face' });

    add(face, 'circle', {
        class: 'ring',
        r: 17,
        fill: '#fff',
        stroke: '#111',
        'stroke-width': 2.5
    });

    add(face, 'path', {
        d: arrows,
        fill: 'none',
        stroke: '#111',
        'stroke-width': 2.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
    });

    return knob;
}

function draggable(knob, stage, where, move, limits) {
    let off = null;

    function at(event) {
        const box = stage.getBoundingClientRect();
        return [event.clientX - box.left, event.clientY - box.top];
    }

    function drop() {
        off = null;
    }

    knob.addEventListener('pointerdown', event => {
        if (event.button !== 0) {
            return;
        }
        knob.setPointerCapture(event.pointerId);
        const [x, y] = at(event);
        const [startX, startY] = where();
        off = [x - startX, y - startY];
    });

    knob.addEventListener('pointermove', event => {
        if (off === null) {
            return;
        }
        const [x, y] = at(event);
        const [x0, x1, y0, y1] = limits();
        move(clamp(x - off[0], x0, x1), clamp(y - off[1], y0, y1));
    });

    knob.addEventListener('pointerup', drop);
    knob.addEventListener('pointercancel', drop);
}