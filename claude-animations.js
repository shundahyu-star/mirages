//everything in this file was made w/ Claude (Anthropic)
//it needs add(), set() and line() from mirage.js

//respects the reduce motion setting
const calm = matchMedia('(prefers-reduced-motion: reduce)');

//walks a ray forward with runge kutta
//bend(x,z) gives the curvature at a spot
function trace(bend, z, slope, xEnd, steps, floor = 0, keep = false) {
  const dx = xEnd / steps, pts = keep ? [[0, z]] : null;
  let x = 0, v = slope;
  for (let i = 0; i < steps; i++) {
    const a1 = bend(x, z);
    const v2 = v + a1 * dx / 2, a2 = bend(x + dx / 2, z + v * dx / 2);
    const v3 = v + a2 * dx / 2, a3 = bend(x + dx / 2, z + v2 * dx / 2);
    const v4 = v + a3 * dx,     a4 = bend(x + dx, z + v3 * dx);
    const next = z + dx * (v + 2 * v2 + 2 * v3 + v4) / 6;
    if (next < floor) { //hit the ground, find where
      const hit = x + dx * (z - floor) / (z - next);
      if (keep) pts.push([hit, floor]);
      return { hit, z: floor, pts };
    }
    z = next;
    v += dx * (a1 + 2 * a2 + 2 * a3 + a4) / 6;
    x += dx;
    if (keep) pts.push([x, z]);
  }
  return { hit: null, z, v, pts };
}

//red marker line with an arrow, returns a function that redraws it
function marker(parent) {
  const g = add(parent, 'g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const fat = add(g, 'path', { stroke: '#e60012', 'stroke-width': 7 });
  const thin = add(g, 'path', { stroke: '#ff7a80', 'stroke-width': 1.6 });
  const arrow = add(g, 'path', { d: 'M9 -9L-5 0L9 9', stroke: '#e60012', 'stroke-width': 5 });
  return pts => {
    const d = line(pts);
    set(fat, { d }); set(thin, { d });
    const i = Math.max(1, Math.floor(pts.length * .3)), a = pts[i - 1], b = pts[i];
    const deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    set(arrow, { transform: `translate(${b[0].toFixed(1)} ${b[1].toFixed(1)}) rotate(${deg.toFixed(1)})` });
  };
}

//cuts a picture into thin rows, each row gets put where the traced ray says it goes
//box is where the picture sits in meters
function strips(parent, count, href, box) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const clip = add(parent, 'svg', { preserveAspectRatio: 'none' });
    //opacity .999 makes the browser flatten the picture first, otherwise there are stripes
    const img = add(clip, 'image', { href, x: box.x, y: box.y, width: box.w, height: box.h, preserveAspectRatio: 'none', opacity: .999 });
    rows.push({ clip, img, on: true });
  }
  return {
    //y,h = the row on screen. top,bot = which heights (m) of the picture go in it
    row(i, x, y, w, h, mid, scale, top, bot, over) {
      const r = rows[i];
      let span = top - bot;
      if (Math.abs(span) < 1e-3) span = span < 0 ? -1e-3 : 1e-3; //dont divide by zero
      const sy = h / span; //negative = upside down
      r.sx = scale; r.sy = sy; r.mid = mid; r.ty = sy * top;
      set(r.clip, { x, y, width: w, height: h + (over || 3.5) });
      this.shift(i, 0);
    },
    shift(i, dx) {
      const r = rows[i];
      r.img.setAttribute('transform', `matrix(${r.sx} 0 0 ${r.sy} ${r.mid + dx} ${r.ty})`);
    },
    show(i, on) {
      if (rows[i].on !== on) { rows[i].on = on; rows[i].clip.style.display = on ? '' : 'none'; }
    }
  };
}

//shoots a ray for every row of what you see. bottom,top are angles in radians
function look(bend, eye, D, bottom, top, count) {
  const shoot = th => {
    const r = trace(bend, eye, th, D, 200);
    //ground hits get turned into how far under the horizon theyd be drawn
    return { ground: r.hit !== null, m: r.hit !== null ? eye - eye * D / r.hit : r.z, v: r.v, th };
  };
  const angle = i => top + (bottom - top) * i / count;
  const edge = [];
  for (let i = 0; i <= count; i++) edge.push(shoot(angle(i)));
  const rows = [];
  for (let i = 0; i < count; i++) {
    const a = edge[i], b = edge[i + 1];
    let hi = a.m, lo = b.m, ground = a.ground;
    if (a.ground !== b.ground) { //row is half ground half not
      const c = shoot((a.th + b.th) / 2);
      ground = c.ground;
      if (c.ground === a.ground) lo = 2 * c.m - a.m; else hi = 2 * c.m - b.m;
    }
    //light turned around on the way = mirage row
    rows.push({ hi, lo, turned: !ground && b.th < 0 && b.v > 0 });
  }
  return { rows, edge };
}

//finds the angle of the ray from your eye to a certain height, by halving
//seen is what look() gave back, fallback is used if nothing reaches that high
function rayToHeight(bend, eye, D, height, seen, fallback) {
  const e = seen.edge;
  const k = e.findIndex((a, i) => i < e.length - 1 && a.m >= height && e[i + 1].m < height);
  let hi = k < 0 ? fallback : e[k].th, lo = k < 0 ? fallback : e[k + 1].th;
  for (let i = 0; i < 14; i++) {
    const c = (hi + lo) / 2;
    if (trace(bend, eye, c, D, 200).z >= height) hi = c; else lo = c;
  }
  return { angle: hi, row: k };
}

//lumpy outline for the patch of air, centre cx,cy and size rx,ry
function blobPath(cx, cy, rx, ry) {
  const lumps = [1, .97, 1.02, .98, 1.03, 1.02, .95, .9, .93, 1, 1.03, .98];
  const pts = lumps.map((k, i) => { const a = i / lumps.length * 2 * Math.PI; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
  //smooth it by going through the midpoints
  const half = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  let d = 'M' + half(pts[pts.length - 1], pts[0]);
  pts.forEach((p, i) => d += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${half(p, pts[(i + 1) % pts.length])}`);
  return d;
}

//heat shimmer on the mirage rows, only runs while on screen
//rows() gives the row numbers to wiggle, amount() gives how far in px
function shimmer(target, pic, rows, amount) {
  let on = false, last = 0;
  const loop = ms => {
    if (!on) return;
    if (ms - last > 32) {
      last = ms;
      const t = ms / 1000, amp = amount();
      for (const i of rows()) pic.shift(i, amp * (Math.sin(i * .9 + t * 7) + .7 * Math.sin(i * 1.7 - t * 11)));
    }
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => {
    const next = e.isIntersecting && !calm.matches;
    if (next && !on) { on = true; requestAnimationFrame(loop); }
    on = next;
  }).observe(target);
}
