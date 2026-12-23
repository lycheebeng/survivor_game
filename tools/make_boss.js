// Draws the Volcano boss, Cindermane: a horned lion of black rock with a burning mane.
// Run: node tools/make_boss.js            -> sprites/boss/cindermane_<move>.png
//      node tools/make_boss.js look.png stalk:0 leap:2 ...  -> one big preview of those frames, all 5 directions
//
// How it works: the beast is a 3D model made of hundreds of balls (POSE decides where they go). Each frame is
// "photographed" from 5 directions at 4x size, then shrunk to pixels with a small palette and a dark outline.
// The other 3 directions are the same pictures flipped left-right, so the game needs only 5 rows.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const W = 192, H = 192, FOOT = 148, S = 4;      // one frame; FOOT = the row where its feet stand; S = how much bigger it is photographed
const TILT = 32 * Math.PI / 180;                 // how far the camera looks down
const DIRS = [90, 45, 0, -45, -90];              // rows of the sheet: front, front-right, right, back-right, back
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const RAMP = {                                   // dark to light
  coal: ['#140a0e', '#26141a', '#3d2227', '#5b3532', '#7d4a3c'],
  warm: ['#3a120f', '#5e1c12', '#8f2f14', '#c24a17', '#ee7a22'], // coal lit by its own fire
  bone: ['#4a332f', '#7c5a4c', '#b08f74', '#dcc6a4', '#fbf0d6'],
  fire: ['#7a150f', '#b8260f', '#e64c10', '#ff8318', '#ffb52b', '#ffe066', '#fff8d0'],
};
for (const k in RAMP) RAMP[k] = RAMP[k].map(hex);
const COAL = 0, BONE = 1, FIRE = 2, GLOW = 3, VOID = 4;
const OUTLINE = hex('#0a070c'), HOT_EDGE = hex('#4a0d0d');

// ---------- small maths ----------
const { sin, cos, PI, max, min, hypot, abs, floor } = Math, TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = hypot(...a) || 1; return a.map(v => v / l); };
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = t => t * t * (3 - 2 * t);
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function curve(pts, t) { // a smooth line through the points
  const n = pts.length - 1, f = clamp(t) * n, i = min(n - 1, floor(f)), u = f - i;
  const p = k => pts[clamp(k, 0, n)], [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u));
}

// ---------- the model: x = forward, y = to its left/right, z = up; 1 unit = 1 pixel of the sprite ----------
let balls;
const HEAD = 1.28;                               // how big the head is
const ball = (p, r, mat, o = {}) => balls.push({ p, r, mat, u: 0, tone: 0, crack: 0, heat: 0, ...o });
function tube(pts, radii, mat, o = {}) { // balls along a smooth line, thick as `radii` says
  let len = 0; for (let i = 1; i < pts.length; i++) len += hypot(...add(pts[i], pts[i - 1], -1));
  const thin = min(...radii), n = Math.ceil(len / max(0.35, (thin + max(...radii)) * 0.14)), rp = radii.map(r => [r]);
  for (let i = 0; i <= n; i++) {
    const t = i / n, more = typeof o.at === 'function' ? o.at(t) : {};
    ball(curve(pts, t), max(0.3, curve(rp, t)[0]), mat, { ...o, u: t * len, ...more });
  }
}
function bend(a, c, l1, l2, dir) { // where the knee goes between hip a and foot c
  const d = add(c, a, -1), L = min(hypot(...d), (l1 + l2) * 0.995), n = norm(d), k = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(max(0, l1 * l1 - k * k));
  const side = norm(add(dir, n, -dot(dir, n)));
  return add(add(a, n, k), side, h);
}
// A tongue of fire. t runs 0..1 over the loop, so the last frame flows into the first
function flame(root, dir, len, r, t, seed, o = {}) {
  const ph = seed * 2.399, k = 1 + 0.22 * sin(TAU * t + ph) + 0.1 * sin(2 * TAU * t + ph * 1.7), L = len * k, up = o.up ?? 0.45;
  const wob = [0.18 * sin(TAU * t + ph * 3.1), 0.2 * sin(TAU * t + ph * 2.3), 0];
  const p1 = add(root, dir, L * 0.4), p2 = add(add(root, dir, L * 0.74), add([0, 0, up * 0.5], wob), L * 0.5), p3 = add(add(root, dir, L), add([0, 0, up], wob), L);
  const hot = o.hot ?? 0;
  tube([root, p1, p2, p3], [r, r * 0.95, r * 0.52, 0.3], FIRE, { at: s => ({ tone: hot + s }) });
}

const REST = { x: 0, z: 0, pitch: 0, chest: 0, neck: 0, reach: 0, nod: 0, jaw: 0, flare: 1, heat: 0, tail: 0, sway: 0, curl: 0, breath: 0, shL: 0, shR: 0,
  feet: [[0, 0], [0, 0], [0, 0], [0, 0]] };    // feet: front left, front right, back left, back right: [forward, up]
function build(pose, t) {
  balls = [];
  const p = { ...REST, ...pose }, HIP = [-23, 0, 30], cp = cos(p.pitch), sp = sin(p.pitch);
  const T = ([x, y, z]) => { const dx = x - HIP[0], dz = z - HIP[2]; return [HIP[0] + dx * cp - dz * sp + p.x, y, HIP[2] + dx * sp + dz * cp + p.z]; }; // the body tips round its hips
  const D = ([x, y, z]) => [x * cp - z * sp, y, x * sp + z * cp];
  const b = 1 + p.breath * 0.05, coal = { crack: 1, heat: p.heat };
  // Body: big shoulders, narrow waist, strong hips
  tube([[-30, 0, 29], [-21, 0, 32], [-6, 0, 30], [9, 0, 32 + p.chest], [22, 0, 34 + p.chest], [29, 0, 35 + p.chest]].map(T), [9, 12.5, 11.5 * b, 15 * b, 15.5 * b, 11], COAL, coal);
  // Legs
  const legs = [[20, 11, p.shL], [20, -11, p.shR], [-22, 9, 0], [-22, -9, 0]];
  legs.forEach(([x, y, lift], i) => {
    const front = i < 2, s = Math.sign(y), [fx, fz] = p.feet[i], paw = [x + (front ? 5 : -2) + fx + p.x, y * 1.28, fz + 3.6];
    const hip = T([x, y, (front ? 34 : 31) + lift + (front ? p.chest : 0)]);
    if (front) {
      const wrist = add(paw, [-2.5, 0, 6.5]), elbow = bend(hip, wrist, 16, 14.5, [-1, s * 0.25, 0]);
      tube([hip, mix3(hip, elbow, 0.5), elbow], [10.5, 9.2, 6.4], COAL, coal);
      tube([elbow, mix3(elbow, wrist, 0.45), wrist, add(paw, [0, 0, 0.6])], [6.4, 6.2, 4.6, 4.8], COAL, { ...coal, crack: 1.4, at: v => ({ heat: p.heat + v * 0.35 }) });
      for (let k = 0; k < 3; k++) spike(add(elbow, [-3, s * 1.5, 4 - k * 3.5]), [-0.8, s * 0.3, 0.55], 5 - k, 1.7, COAL, { tone: 0.12 });
    } else {
      const hock = add(paw, [-7.5, 0, 10]), knee = bend(hip, hock, 15, 14, [1, s * 0.35, 0.2]);
      tube([hip, mix3(hip, knee, 0.55), knee], [11.5, 10, 6.4], COAL, coal);
      tube([knee, mix3(knee, hock, 0.5), hock], [6.4, 5.4, 3.9], COAL, coal);
      tube([hock, mix3(hock, paw, 0.5), paw], [3.9, 3.9, 4.4], COAL, { ...coal, crack: 1.4, at: v => ({ heat: p.heat + v * 0.35 }) });
    }
    ball(add(paw, [1, 0, 0]), 5, COAL, { heat: 0.3 + p.heat });
    for (const k of [-1, 0, 1]) {
      ball(add(paw, [4.6 - abs(k), k * 3.3, -1]), 2.5, COAL, { heat: 0.4 + p.heat });
      spike(add(paw, [6.2 - abs(k), k * 3.5, -1.2]), [0.9, k * 0.2, -0.35], 4, 1.25, BONE);
    }
  });
  // Head: hangs from the end of the neck; `reach` pushes it forward, `neck` lifts it, `nod` tips the horns down
  const cn = cos(p.nod), sn = sin(p.nod), HC = add(T([39, 0, 40]), [p.reach, 0, p.neck]);
  const h = ([x, y, z]) => add(HC, [x * cn + z * sn, y, -x * sn + z * cn], HEAD), hd = ([x, y, z]) => [x * cn + z * sn, y, -x * sn + z * cn];
  tube([T([24, 0, 36]), mix3(T([32, 0, 40]), HC, 0.5), HC], [12, 11, 9], COAL, {});
  const headStart = balls.length;
  ball(h([1, 0, 1]), 9.4, COAL); ball(h([5, 0, -1]), 8, COAL);
  tube([h([5, 0, 0]), h([10, 0, -1.4]), h([14.5, 0, -2.4])], [7.6, 6.4, 5.4], COAL, { tone: 0.08 });              // muzzle
  ball(h([19, 0, 0.4]), 2, VOID); for (const s of [-1, 1]) ball(h([16.2, s * 2.7, -4]), 3, COAL, { tone: 0.12 });                                                                          // nose
  for (const s of [-1, 1]) {
    tube([h([5, s * 3, 7.4]), h([10, s * 4.6, 5.2]), h([11, s * 7, 3.6])], [2.8, 2.4, 1.6], COAL, { tone: 0.2 }); // heavy brow
    ball(h([10.8, s * 5.2, 2.2]), 2.3, GLOW, { tone: 5 });                                                     // eye
    ball(h([3, s * 8, -2]), 3.6, COAL);                                                                          // cheek
    // Horns: out sideways, then up, with the tips turning in and forward; ridged rock at the root, bone at the tip
    tube([h([1, s * 5, 7]), h([-4, s * 13, 11.5]), h([-6, s * 19.5, 18]), h([-2, s * 21, 27]), h([5, s * 16, 35])], [4.6, 4.3, 3.4, 2.2, 0.5], BONE,
      { at: v => ({ tone: (v < 0.62 ? -0.5 + v * 0.6 : 0.05) - (sin(v * 46) > 0.35 && v < 0.75 ? 0.17 : 0) }) });
    spike(h([-1, s * 9, 3]), hd([-0.75, s * 0.8, 0.35]), 9, 2.7, COAL, { tone: 0.1 });                             // ear
  }
  const j = p.jaw, cj = cos(j), sj = sin(j), jaw = ([x, y, z]) => h([2 + x * cj + z * sj, y, -5 - x * sj + z * cj]);
  tube([jaw([0, 0, 0]), jaw([6, 0, -0.6]), jaw([11.5, 0, 0])], [5.4, 4.6, 3.7], COAL, { tone: 0.02 });
  if (j > 0.12) { // open mouth: fire inside
    tube([h([7, 0, -4.5]), mix3(h([13, 0, -5]), jaw([10, 0, 2.6]), 0.5)], [3.2, 2.4 + j * 1.6], GLOW, { tone: 4 + p.heat * 2 });
    for (const s of [-1, 1]) { spike(jaw([11.5, s * 3, 1.8]), [0.1, 0, 1], 5, 1.3, BONE, { tone: 0.3 }); }
  }
  for (const s of [-1, 1]) { spike(h([17, s * 3.2, -4.4]), [0.05, 0, -1], 6.5, 1.5, BONE, { tone: 0.3 }); spike(h([12.5, s * 4.4, -4.6]), [0, 0, -1], 3.6, 1.2, BONE, { tone: 0.3 }); }
  for (let k = -1; k <= 1; k++) spike(jaw([9 - abs(k) * 2, k * 2, -2]), [-0.25, k * 0.2, -1], 7 - abs(k), 2, FIRE, { tone: 1.6 }); // chin beard
  for (const o of balls.slice(headStart)) o.r *= HEAD;
  // Mane: four rings of fire tongues round the neck, short and yellow in front, long and red behind
  const f = p.flare, C0 = add(mix3(T([30, 0, 38]), HC, 0.55), [1, 0, -1]), C1 = T([20, 0, 37]);
  const axis = norm(add(C0, C1, -1)), up0 = norm(add([0, 0, 1], axis, -axis[2])), side = [0, 1, 0];
  const RINGS = [[1.0, 13, 12, 14, 4, 0.15, 0.0], [0.66, 16, 16, 15, 4.8, 0.4, 0.12], [0.3, 17, 20, 15, 5.2, 0.7, 0.3], [-0.12, 15, 22, 13, 5, 1.15, 0.5]]; // along, from middle, length, how many, thickness, swept back, redness
  RINGS.forEach(([a, rad, len, n, thick, back, hot], ri) => {
    const c = mix3(C1, C0, a);
    for (let i = 0; i < n; i++) {
      const w = TAU * (i + (ri % 2) * 0.5) / n, cw = cos(w), sw = sin(w), out = add(up0.map(v => v * cw), side, sw), low = max(0, -cw);
      const len2 = len * f * (1 - low * 0.35) * (0.85 + 0.3 * hash(i, ri, 3));
      flame(add(c, out, rad * 0.72), norm(add(out, axis, -back)), len2, thick, t, i * 7 + ri * 31, { up: 0.42 * (1 - low * 0.9), hot });
    }
  });
  tube([mix3(C1, C0, -0.05), mix3(C1, C0, 0.62)], [13, 11.5], FIRE, { tone: 0.12 });
  // Back: rock blades with fire between them
  for (let i = 0; i < 6; i++) {
    const x = 6 - i * 7, z = 45 - i * 0.7 - (i > 3 ? 1 : 0) + p.chest * clamp((x + 20) / 40);
    spike(T([x, 0, z - 3]), D([-0.62, 0, 0.8]), 12 - i * 0.9, 3.4, COAL, { tone: 0.16 });
    flame(T([x - 3.5, 0, z - 4]), D([-0.8, 0, 0.6]), (9 - i * 0.5) * f, 2.5, t, i * 5 + 200, { hot: 0.35 });
  }
  // Tail: long and heavy, ending in a torch
  const sw = k => (p.sway * 9 * sin(TAU * t - k * 1.5) + 9 * k) * k, tl = p.tail, tail = [[-29, 0, 31], [-40, sw(0.35), 31 + tl * 0.25], [-51, sw(0.8) + p.curl * 0.5, 35 + tl * 0.6], [-61, sw(1.25) + p.curl, 41 + tl], [-68, sw(1.6) + p.curl * 1.3, 48 + tl * 1.2]].map(T).map(q => [q[0], q[1], max(q[2], 7)]); // never under the floor
  tube(tail, [7.5, 5.6, 4.3, 3.3, 2.6], COAL, { crack: 1.3, heat: p.heat, at: v => ({ heat: p.heat + max(0, v - 0.6) }) });
  for (let i = 0; i < 9; i++) { const v = 0.22 + i * 0.075, q = curve(tail, v); flame(q, norm([-0.7, 0, 0.75]), (4 + i * 0.9) * f, 1.9, t, i * 3 + 300, { hot: 0.4 }); }
  const tip = tail[4];
  for (let i = 0; i < 9; i++) { const a = TAU * i / 8; flame(add(tip, [0, 0, -1]), norm([-0.35 + 0.6 * cos(a), 0.6 * sin(a), i === 8 ? 2.2 : 0.8]), (i === 8 ? 21 : 13) * f, 4, t, i * 11 + 400, { up: 0.7, hot: i === 8 ? -0.1 : 0.1 }); }
  return { heart: mix3(C1, C0, 0.5), torch: tip };
}
function spike(root, dir, len, r, mat, o = {}) { const d = norm(dir); tube([root, add(root, d, len)], [r, 0.3], mat, o); }

// ---------- the photograph ----------
const HW = W * S, HH = H * S, N = HW * HH;
const depth = new Float32Array(N), owner = new Int32Array(N), nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N);
const LIGHT = norm([-0.12, 0.85, 0.55]);         // from above, a little in front
function crackAt(q) { // glowing cracks: the borders between random cells
  const s = 13, x = q[0] / s, y = q[1] / s, z = q[2] / s, X = floor(x), Y = floor(y), Z = floor(z); let a = 9, b = 9;
  for (let i = X - 1; i <= X + 1; i++) for (let j = Y - 1; j <= Y + 1; j++) for (let k = Z - 1; k <= Z + 1; k++) {
    const d = hypot(i + hash(i, j, k) - x, j + hash(j, k, i + 9) - y, k + hash(k, i, j + 5) - z);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}
function render(pose, t, deg, out, ox, oy, OW) {
  const { heart, torch } = build(pose, t), a = deg * PI / 180, c = cos(a), s = sin(a), st = sin(TILT), ct = cos(TILT);
  const view = ([x, y, z]) => { const X = x * c - y * s, Y = x * s + y * c; return [X, z * ct - Y * st, Y * ct + z * st]; }; // right, up, towards you
  depth.fill(-1e9); owner.fill(-1);
  const vb = balls.map(o => view(o.p));
  balls.forEach((o, i) => {
    const [x, y, z] = vb[i], r = o.r, cx = (W / 2 + x) * S, cy = (FOOT - y) * S, R = r * S;
    for (let py = max(0, Math.ceil(cy - R)); py <= min(HH - 1, cy + R); py++) for (let px = max(0, Math.ceil(cx - R)); px <= min(HW - 1, cx + R); px++) {
      const dx = (px - cx) / R, dy = (cy - py) / R, q = 1 - dx * dx - dy * dy; if (q <= 0) continue;
      const w = Math.sqrt(q), d = z + w * r, k = py * HW + px;
      if (d > depth[k]) { depth[k] = d; owner[k] = i; nx[k] = dx; ny[k] = dy; nz[k] = w; }
    }
  });
  const hv = view(heart), tv = view(torch);
  const px = new Array(W * H).fill(null), dep = new Float32Array(W * H).fill(-1e9), kind = new Int8Array(W * H).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // shrink: each final pixel is decided by its 4x4 block
    const votes = [0, 0, 0, 0, 0]; let n = 0, lit = 0, warm = 0, tone = 0, glow = 0, cr = 0, cn = 0, dd = 0; const m = [0, 0, 0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (y * S + j) * HW + x * S + i; if (owner[k] >= 0) { votes[balls[owner[k]].mat]++; n++; } }
    if (n < S * S * 0.45) continue;
    let mat = 0; votes[GLOW] *= 2.2; votes[BONE] *= 1.5; for (let i = 1; i < 5; i++) if (votes[i] > votes[mat]) mat = i;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const k = (y * S + j) * HW + x * S + i, o = balls[owner[k]]; if (!o || o.mat !== mat) continue;
      const v = [(x * S + i) / S - W / 2, FOOT - (y * S + j) / S, depth[k]], nn = [nx[k], ny[k], nz[k]]; cn++; dd += depth[k];
      lit += max(0, dot(nn, LIGHT)); tone += o.tone; glow += o.heat;
      for (const [q, far, pow] of [[hv, 46, 1], [tv, 30, 0.7]]) { const to = add(q, v, -1), l = hypot(...to); warm += pow * clamp(1 - l / far) * max(0, dot(nn, to) / l + 0.35); }
      if (o.crack && (i + j) % 2 === 0) { // where on the skin this is, so the cracks move with the body
        const wy = -nn[1] * st + nn[2] * ct, wz = nn[1] * ct + nn[2] * st, wx = nn[0], lx = wx * c + wy * s, ly = -wx * s + wy * c;
        cr += crackAt([o.u + lx * o.r * 0.6 + (o.p[1] > 1 ? 40 : 0), ly * o.r + 20, wz * o.r + o.r * 7]) < 0.05 * o.crack ? 2 : 0;
      }
    }
    lit /= cn; warm /= cn; tone /= cn; glow /= cn; cr /= cn; dd /= cn;
    const at = y * W + x; dep[at] = dd; kind[at] = mat;
    if (mat === FIRE) px[at] = RAMP.fire[clamp(Math.round(5.4 - tone * 3.9 + (lit - 0.5) * 0.9), 0, 6)];
    else if (mat === GLOW) px[at] = RAMP.fire[clamp(Math.round(tone), 0, 6)];
    else if (mat === VOID) px[at] = OUTLINE;
    else if (mat === BONE) px[at] = RAMP.bone[clamp(floor((lit * 0.95 + tone * 0.8 + 0.12) * 5), 0, 4)];
    else {
      const v = clamp(floor((lit * 0.85 + tone * 0.6) * 5), 0, 4), hot = warm + glow * 0.55;
      px[at] = cr > 0.42 ? RAMP.fire[glow > 0.55 ? 4 : lit > 0.45 ? 3 : 2] : hot > 0.36 ? RAMP.warm[clamp(floor(hot * 3.4 + v * 0.35), 0, 4)] : RAMP.coal[v];
    }
  }
  for (let i = 0; i < W * H; i++) if (px[i] && (i < W || i >= W * (H - 1) || i % W === 0 || i % W === W - 1)) { console.warn(`cut off at the frame edge: ${pose.name || ''} facing ${deg}, spot ${i % W},${floor(i / W)}`); break; }
  const put = (x, y, col) => { const o = ((oy + y) * OW + ox + x) * 4; out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const at = y * W + x, near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => x + i >= 0 && x + i < W && y + j >= 0 && y + j < H).map(([i, j]) => at + i + j * W);
    if (px[at]) { // a dark line where one body part passes in front of another
      const inner = kind[at] === COAL && near.some(q => px[q] && kind[q] !== FIRE && kind[q] !== GLOW && dep[q] - dep[at] > 7);
      put(x, y, inner ? OUTLINE : px[at]);
    } else { const q = near.filter(q => px[q]); if (q.length) put(x, y, q.every(k => kind[k] === FIRE) ? HOT_EDGE : OUTLINE); }
  }
}

// ---------- the moves: each gives a pose for frame i of n ----------
const step = (ph, stride, lift, duty = 0.64) => { // one foot: on the ground it slides back, then it lifts and swings forward
  ph = ((ph % 1) + 1) % 1;
  return ph < duty ? [stride * (0.5 - ph / duty), 0] : [stride * (ease((ph - duty) / (1 - duty)) - 0.5), lift * sin(PI * (ph - duty) / (1 - duty))];
};
const keys = (list, i) => { // hand-set key poses, one per frame, on top of REST
  return { ...REST, ...list[i] };
};
const MOVES = {
  idle: { n: 6, fps: 7, pose: t => ({ breath: sin(TAU * t), z: -1 + 0.6 * sin(TAU * t), neck: -2 + sin(TAU * t - 0.6), sway: 0.7 }) },
  stalk: { n: 8, fps: 9, pose: t => { // low and heavy; the shoulders roll as each front paw takes the weight
    const f = [step(t + 0.25, 22, 6), step(t + 0.75, 22, 6), step(t, 20, 5), step(t + 0.5, 20, 5)], roll = 2.6 * sin(TAU * (t + 0.1));
    return { feet: f, z: -4.5 + 0.8 * cos(2 * TAU * t), neck: -8 + sin(2 * TAU * t), reach: 4, nod: 0.12, shL: roll, shR: -roll, sway: 1, tail: -4 };
  } },
  run: { n: 6, fps: 14, pose: t => { // gallop: gather, then stretch
    const g = sin(TAU * t); return { feet: [step(t + 0.1, 40, 13, 0.45), step(t + 0.2, 40, 13, 0.45), step(t + 0.6, 38, 11, 0.45), step(t + 0.7, 38, 11, 0.45)],
      z: 1 + 4 * cos(TAU * t), pitch: 0.12 * g, neck: -6 - 2 * g, reach: 5, nod: 0.15, flare: 1.12, sway: 0.4, tail: -8, jaw: 0.25 };
  } },
  crouch: { n: 4, fps: 8, once: true, pose: (t, i) => keys([ // warning of the pounce: sinks, horns down, tail up
    { z: -4, pitch: -0.04, neck: -6, nod: 0.12, tail: 4 },
    { z: -9, x: -3, pitch: -0.12, neck: -7, nod: 0.25, tail: 12, flare: 0.92, heat: 0.15, feet: [[4, 0], [4, 0], [2, 0], [2, 0]] },
    { z: -12, x: -6, pitch: -0.17, neck: -6, nod: 0.32, tail: 18, flare: 0.85, heat: 0.3, jaw: 0.15, feet: [[8, 0], [8, 0], [5, 0], [5, 0]] },
    { z: -12.5, x: -7, pitch: -0.18, neck: -6, nod: 0.34, tail: 20, flare: 1.15, heat: 0.45, jaw: 0.3, feet: [[8, 0], [8, 0], [5, 0], [5, 0]] }], i) },
  leap: { n: 3, fps: 10, once: true, pose: (t, i) => keys([ // up, stretched, claws first
    { z: 8, pitch: 0.42, neck: -2, reach: 4, jaw: 0.5, flare: 1.15, heat: 0.4, tail: -14, feet: [[16, 24], [12, 20], [-10, 0], [-8, 0]] },
    { z: 16, pitch: 0.1, neck: -5, reach: 6, jaw: 0.7, flare: 1.25, heat: 0.5, tail: -6, feet: [[20, 16], [17, 12], [-22, 12], [-18, 15]] },
    { z: 11, pitch: -0.28, neck: 0, reach: 4, jaw: 0.75, flare: 1.3, heat: 0.6, tail: 10, feet: [[14, 2], [11, 0], [-10, 20], [-6, 23]] }], i) },
  land: { n: 3, fps: 9, once: true, pose: (t, i) => keys([ // the explosion, then it shakes itself off (your chance to hit)
    { z: -9, pitch: -0.2, neck: -4, nod: 0.1, jaw: 0.6, flare: 1.55, heat: 0.9, tail: 16, feet: [[12, 0], [12, 0], [6, 0], [6, 0]] },
    { z: -10, pitch: -0.1, neck: -9, nod: 0.3, jaw: 0.3, flare: 1.25, heat: 0.5, tail: 4, feet: [[8, 0], [8, 0], [3, 0], [3, 0]] },
    { z: -6, pitch: -0.03, neck: -8, nod: 0.25, jaw: 0.2, flare: 0.8, heat: 0.15, tail: -4, feet: [[3, 0], [3, 0], [1, 0], [1, 0]] }], i) },
  inhale: { n: 3, fps: 6, once: true, pose: (t, i) => keys([ // warning of the breath: head back, chest swells and glows
    { neck: 3, reach: -3, nod: -0.1, breath: 1, heat: 0.15, tail: 4 },
    { z: 1, pitch: 0.05, neck: 6, reach: -7, nod: -0.25, breath: 3, heat: 0.4, jaw: 0.15, flare: 0.85, tail: 8 },
    { z: 1, pitch: 0.07, neck: 7, reach: -8, nod: -0.3, breath: 4, heat: 0.65, jaw: 0.3, flare: 0.8, tail: 10 }], i) },
  breath: { n: 4, fps: 12, pose: t => ({ z: -5 + 0.5 * sin(TAU * t), pitch: -0.06, neck: -7, reach: 5, nod: 0.05, jaw: 0.8 + 0.06 * sin(TAU * t), flare: 1.25, heat: 0.5, tail: 6, sway: 0.4, feet: [[6, 0], [2, 0], [-2, 0], [-6, 0]] }) },
  rage: { n: 7, fps: 8, once: true, pose: (t, i) => keys([ // warning of the eruption: rears up, slams both paws down, roars
    { z: -5, pitch: 0, neck: -3, heat: 0.15, tail: 0 },
    { z: 2, pitch: 0.35, neck: 1, heat: 0.3, jaw: 0.3, flare: 1.1, tail: -10, feet: [[4, 16], [2, 13], [2, 0], [2, 0]] },
    { z: 5, x: 5, pitch: 0.72, neck: -2, nod: 0.1, heat: 0.5, jaw: 0.75, flare: 1.25, tail: -22, feet: [[2, 38], [-3, 32], [4, 0], [4, 0]] },
    { z: 5, x: 5, pitch: 0.78, neck: -2, nod: 0, heat: 0.6, jaw: 0.85, flare: 1.35, tail: -24, feet: [[4, 41], [-1, 36], [4, 0], [4, 0]] },
    { z: -8, pitch: -0.16, neck: -5, nod: 0.25, heat: 1, jaw: 0.4, flare: 1.6, tail: 16, feet: [[7, 0], [7, 0], [4, 0], [4, 0]] },
    { z: -5, pitch: -0.05, neck: 5, nod: -0.35, heat: 0.95, jaw: 0.8, flare: 1.45, tail: 10, feet: [[5, 0], [5, 0], [2, 0], [2, 0]] },
    { z: -5, pitch: -0.05, neck: 6, nod: -0.4, heat: 0.95, jaw: 0.88, flare: 1.55, tail: 12, feet: [[5, 0], [5, 0], [2, 0], [2, 0]] }], i) },
};

// ---------- files ----------
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
function png(w, h, rgba) {
  const chunk = (name, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(name, 4); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function sheet(frames) { // frames: [move, i] across, the 5 directions down
  const w = W * frames.length, h = H * DIRS.length, out = new Uint8ClampedArray(w * h * 4);
  frames.forEach(([m, i], col) => DIRS.forEach((d, row) => render({ name: `${m} ${i}`, ...MOVES[m].pose(i / MOVES[m].n, i) }, i / MOVES[m].n, d, out, col * W, row * H, w)));
  return [w, h, out];
}
if (require.main === module) {
  const [file, ...want] = process.argv.slice(2);
  if (want.length) { fs.writeFileSync(file, png(...sheet(want.map(s => { const [m, i] = s.split(':'); return [m, +i || 0]; })))); }
  else {
    const dir = path.join(__dirname, '..', 'sprites', 'boss'); fs.mkdirSync(dir, { recursive: true });
    for (const m in MOVES) { if (file && file !== m) continue; const f = path.join(dir, `cindermane_${m}.png`); fs.writeFileSync(f, png(...sheet(Array.from({ length: MOVES[m].n }, (_, i) => [m, i])))); console.log(path.relative(process.cwd(), f), MOVES[m].n, 'frames'); }
  }
}
module.exports = { MOVES, W, H, FOOT, S, TILT, DIRS, hex, mix, mix3, add, dot, norm, clamp, ease, hash, curve, step, png }; // make_sea_boss.js uses the same tools
