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
{
    const toy = document.querySelector('#toy-beam');
    const stage = toy.querySelector('.stage');
    const patch = { x: 130, z: -0.5 };
    const redraw = lazily(draw);
    const size = onResize(stage, redraw);

    function X(x) {
        return 104 + x / 300 * (size.w - 104);
    }

    function Y(z) {
        return size.h / 2 - z / 3 * size.h;
    }
    const blob = add(stage, 'path', {
        stroke: '#111',
        'stroke-width': 3
    });
    const beam = add(stage, 'path', {
        fill: '#e60012',
        stroke: '#e60012',
        'stroke-width': 3
    });
    const lamp = add(stage, 'image', {
        href: 'assets/svg/flashlight.svg',
        width: 118,
        height: 60
    });
        const label = add(stage, 'text', {
        'text-anchor': 'middle'
    });
    const temp = hookSlider(toy, value => value + ' °C', redraw);

    function draw() {
        const diff = temp() - 20;

        function bend(x, z) {
            const u = (x - patch.x) / 30;
            const v = (z - patch.z) / 0.32;
            const bump = diff * Math.exp(-(u * u + v * v) / 2);
            return curve(indexSlope(kelvin(20) + bump, -bump * v / 0.32));
        }

        function ray(start) {
            const points = trace(bend, start, 0, 300, 150, -99, true).pts;
            return points.map(p => [X(p[0]), Y(p[1])]);
        }

        const top = ray(0.07);
        const bottom = ray(-0.07);

        set(beam, { d: line([...top, ...bottom.reverse()]) + 'Z' });
        set(lamp, { x: X(0) - 108, y: Y(0) - 30 });
                const cx = X(patch.x);
        const cy = Y(patch.z);
        const rx = 52.5 / 300 * (size.w - 104);
        const ry = 0.56 / 3 * size.h;
        const colour = diff < 0 ? '#82c8e5' : '#f3a15c';
        const strength = clamp(Math.abs(diff) / 50, 0, 1) * 100;

        set(blob, {
            d: blobPath(cx, cy, rx, ry),
            fill: `color-mix(in srgb, ${colour} ${strength}%, #fff)`
        });

        let name = 'same as the rest';
        if (diff < -3) {
            name = 'cold air';
        } else if (diff > 3) {
            name = 'hot air';
        }
        set(label, { x: cx, y: cy + 5, text: name });
    }
}