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
{
    const toy = document.querySelector('#toy-road');
    const stage = toy.querySelector('.stage');
    const view = toy.querySelector('.view svg');
    const redraw = lazily(draw);
    const size = onResize(stage, redraw);
    let aim = 250;
    let wet = [];

    function X(x) {
        return 58 + x / 780 * (size.w - 58);
    }

    function Y(z) {
        return size.h - 62 - z / 3.4 * (size.h - 62);
    }

    add(stage, 'rect', { width: '100%', height: '100%', fill: '#9bd3ec' });
    const heat = [0, 1, 2, 3].map(() => add(stage, 'rect', { x: 0, width: '100%', fill: '#f3a15c' }));
    const ground = add(stage, 'rect', { x: 0, width: '100%', height: 62, fill: '#5c5c61' });
    const edge = add(stage, 'path', { stroke: '#111', 'stroke-width': 3 });
    const cactus = add(stage, 'image', { href: 'assets/svg/cactus.svg' });
    const puddle = add(stage, 'rect', {
        height: 13,
        rx: 6.5,
        fill: '#9bd3ec',
        stroke: '#111',
        'stroke-width': 2,
        'stroke-dasharray': '5 5'
    });
    const drawRay = marker(stage);
    const brain = add(stage, 'path', {
        fill: 'none',
        stroke: '#111',
        'stroke-width': 3,
        'stroke-dasharray': '9 8'
    });
    const eye = add(stage, 'image', { href: 'assets/svg/eye.svg', width: 50, height: 44 });
    add(stage, 'text', { x: 18, y: 30, text: 'air 30 °C' });
    const groundTag = add(stage, 'text', { x: 18, style: 'fill: #fff' });
    const knob = makeKnob(stage, 'Where you look', 'M-5 -5L-10 0L-5 5M5 -5L10 0L5 5');
    const distance = add(knob, 'text', { y: 5, style: 'fill: #fff' });

    const picture = strips(view, 100, 'assets/svg/view-road.svg', { x: -9, y: -7, w: 18, h: 15 });
    const ring = add(view, 'g', { fill: 'none' });
    add(ring, 'circle', { r: 17, stroke: '#fff', 'stroke-width': 8 });
    add(ring, 'circle', { r: 17, stroke: '#111', 'stroke-width': 3.5 });

    const temp = hookSlider(toy, value => Math.round(value) + ' °C', redraw);

    function draw() {
        const hot = temp() - 30;

        function bend(x, z) {
            const extra = hot * Math.exp(-z / 0.2);
            return curve(indexSlope(kelvin(30) + extra, -extra / 0.2, z));
        }

        // side view
        const groundY = Y(0);
        set(ground, { y: groundY });
        set(edge, { d: `M0 ${groundY}H${size.w}` });
        heat.forEach((band, i) => {
            const top = Y(0.12 + i * 0.13);
            set(band, { y: top, height: groundY - top, opacity: hot / 40 * 0.3 });
        });

        const cactusHeight = 1.6 * (groundY - Y(1)) * 215 / 206;
        const cactusWidth = cactusHeight * 160 / 215;
        set(cactus, {
            x: X(650) - cactusWidth / 2,
            y: groundY - cactusHeight * 210 / 215,
            width: cactusWidth,
            height: cactusHeight
        });
        set(eye, { x: X(0) - 48, y: Y(1.5) - 22 });
        set(groundTag, {
            y: size.h - 25,
            text: size.w < 520 ? '' : `ground ${Math.round(temp())} °C`
        });

        const angle = -1.5 / aim;
        const hit = trace(bend, 1.5, angle, 650, 200);
        const sawCactus = hit.hit === null && hit.z < 1.6;
        const path = trace(bend, 1.5, angle, sawCactus ? 650 : 790, 240, 0, true).pts;
        drawRay(path.map(p => [X(p[0]), Y(p[1])]));
        set(brain, { d: line([[X(0), Y(1.5)], [X(aim), groundY]]) });

        set(knob, {
            transform: `translate(${X(aim)} ${groundY + 31})`,
            'aria-valuenow': Math.round(aim),
            'aria-valuemin': 165,
            'aria-valuemax': 610
        });
        const flip = X(aim) > size.w - 100;
        set(distance, {
            x: flip ? -26 : 26,
            'text-anchor': flip ? 'end' : 'start',
            text: Math.round(aim) + ' m'
        });

        // what you see
        const seen = look(bend, 1.5, 650, -0.0098, 0.0036, 100);
        const pixels = 450 / (0.0036 + 0.0098);
        wet = [];
        seen.rows.forEach((row, i) => {
            picture.row(i, 0, i * 4.5, 800, 4.5, 400, pixels / 650, row.hi, row.lo);
            if (row.turned && hot > 1) {
                wet.push(i);
            }
        });
        set(ring, { transform: `translate(400 ${(0.0036 - angle) * pixels})` });

        // where the puddle starts
        const turned = seen.edge.filter(e => !e.ground && e.th < -1.5 / 650 && e.v > 0);
        let start = 650;
        if (turned.length > 0) {
            start = 1.5 / -turned[turned.length - 1].th;
        }
        const hasPuddle = hot > 1 && start < 625;
        set(puddle, {
            x: X(start),
            y: groundY - 6,
            width: Math.max(0, X(650) - X(start)),
            opacity: hasPuddle ? 1 : 0
        });

        const metres = Math.round(aim);
        let message = `You look at the ground ${metres} m ahead, but the light came from the sky. Your brain calls it water.`;
        if (hit.hit !== null) {
            message = `You look ${metres} m ahead and just see ground.`;
        } else if (sawCactus) {
            message = `You look at the ground ${metres} m ahead, but the light came from the cactus. You see it upside down.`;
        }
               toy.querySelector('.say').textContent = message;
    }

    draggable(
        knob,
        stage,
        () => [X(aim), 0],
        x => {
            aim = (x - 58) / (size.w - 58) * 780;
            redraw();
        },
        () => [X(165), X(610), 0, 0]
    );

    knob.addEventListener('keydown', event => {
        const steps = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10 };
        if (!steps[event.key]) {
            return;
        }
        event.preventDefault();
        aim = clamp(aim + steps[event.key], 165, 610);
        redraw();
    });

    shimmer(view, picture, () => wet, () => 2.6 * (temp() - 30) / 40);
}