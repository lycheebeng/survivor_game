// Draws the Sea boss, Tidemaw: an old orca in green bronze armour, with coral and a broken ship's mast on its back.
// Run: node tools/make_sea_boss.js            -> sprites/boss/tidemaw_<move>.png
//      node tools/make_sea_boss.js look.png haul:0 rear:3 ...  -> one big preview of those frames, all 5 directions
//
// Works like make_boss.js: a 3D model of balls, "photographed" from 5 directions and shrunk to pixels.
// New here: the back is a chain that can bend, and a move with `sea` is cut off at the water line, with foam round it.
const fs = require('fs'), path = require('path');
const { W, H, FOOT, S, TILT, DIRS, hex, mix, mix3, add, dot, norm, clamp, hash, curve, step, png } = require('./make_boss.js');
const { sin, cos, PI, max, min, hypot, abs, floor, round, ceil, sqrt } = Math, TAU = PI * 2;
const HIDE = 0, WHITE = 1, PLATE = 2, CORAL = 3, WOOD = 4, CLOTH = 5, GLOW = 6, MOUTH = 7;
const RAMP = [                                   // dark to light, one row per material
  ['#070c18', '#0f1a2e', '#1a2e47', '#2b4966', '#4b7592'],
  ['#5b7086', '#8599aa', '#b2c4ce', '#dce7e9', '#ffffff'],
  ['#13251f', '#234239', '#3b6b5c', '#64a088', '#a9dcba'],
  ['#4f0f2c', '#8c1f42', '#d03f5f', '#ff7f7c', '#ffc9b0'],
  ['#21130e', '#3e2617', '#644024', '#926138', '#c4925c'],
  ['#3b3a44', '#5f5b60', '#8d8578', '#bcb296', '#e4dcc0'],
  ['#0b4f73', '#0f86ae', '#25bedb', '#7cedf2', '#e2ffff'],
  ['#1c0714', '#350d20', '#5c1830', '#8f2c42', '#c04c58'],
].map(r => r.map(hex));
const OUTLINE = hex('#050811'), FOAM = ['#6fb4c8', '#b9e4ea', '#ffffff'].map(hex);

// ---------- the model: x = forward, y = to its side, z = up; 1 unit = 1 pixel of the sprite ----------
let balls;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ball = (p, r, mat, o = {}) => balls.push({ p, r, mat, tone: 0, up: null, flat: null, ...o }); // flat: which way a plate faces, so it is lit as one smooth sheet
function tube(pts, radii, mat, o = {}) { // balls along a smooth line, thick as `radii` says
  let len = 0; for (let i = 1; i < pts.length; i++) len += hypot(...add(pts[i], pts[i - 1], -1));
  const n = max(1, ceil(len / max(0.35, (min(...radii) + max(...radii)) * 0.14))), rp = radii.map(r => [r]);
  for (let i = 0; i <= n; i++) { const t = i / n; ball(curve(pts, t), max(0.3, curve(rp, t)[0]), mat, { ...o, ...(o.at ? o.at(t) : {}) }); }
}
const spike = (root, dir, len, r, mat, o) => tube([root, add(root, norm(dir), len)], [r, 0.3], mat, o);
function blade(front, back, tip, r, mat, o = {}) { // a thin fin: `front` and `back` are where it joins the body
  const flat = norm(cross(add(tip, back, -1), add(tip, front, -1)));
  const high = hypot(...add(tip, mix3(front, back, 0.5), -1)), rows = ceil(high / (r * 0.55)), bow = o.bow || [0, 0, 0];
  for (let i = 0; i <= rows; i++) {
    const v = i / rows, belly = sin(PI * v), a = add(mix3(front, tip, v), bow, belly), b = add(mix3(back, tip, v), bow, belly * 0.75);
    const n = max(1, ceil(hypot(...add(a, b, -1)) / (r * 0.6)));
    for (let k = 0; k <= n; k++) if (!o.hole || !o.hole(v, k / n)) ball(mix3(a, b, k / n), r * (1 - v * 0.35), mat, { flat, tone: (o.tone || 0) + (k === 0 ? o.edge || 0.12 : 0) });
  }
}
function coral(root, dir, len, r, seed, depth = 2) { // a branch that splits in two or three
  const end = add(root, dir, len), mid = add(mix3(root, end, 0.5), [hash(seed, 1, 2) - 0.5, hash(seed, 3, 4) - 0.5, 0], len * 0.25);
  tube([root, mid, end], [r, r * 0.85, r * 0.75], CORAL, { at: v => ({ tone: (2 - depth) * 0.16 + v * 0.14 - 0.12 }) });
  if (!depth) return ball(end, r * 1.15, CORAL, { tone: 0.4 });
  for (let k = 0; k < 2 + (hash(seed, 5, 6) > 0.6 ? 1 : 0); k++) {
    const a = TAU * (k / 2 + hash(seed, k, 7) * 0.4), d = norm(add(dir, [cos(a), sin(a), 0.25], 0.75));
    coral(end, d, len * 0.72, r * 0.78, seed * 3 + k + 1, depth - 1);
  }
}

const REST = { x: 0, z: 0, rise: 0, tail: 0, sway: 0, turn: 0, nod: 0, jaw: 0, glow: 0, breath: 0, flip: [[0, 0, 0], [0, 0, 0]] }; // flip: left, right flipper [forward, out, up]
const THICK = [4.6, 8, 13, 18, 21, 22.5, 21.5, 19.5, 16.5];   // how thick the body is, from tail to neck
const HEAD = 1.3;
function build(pose, t) {
  balls = [];
  const p = { ...REST, ...pose };
  // The back: a chain of 9 points. Forward of the belly it follows `rise`, behind it `tail` (up) and `sway` (sideways)
  const mid = [-14 + p.x, 0, 19.5 + p.z], back = [mid], front = [];
  for (let k = 0, q = mid; k < 4; k++) { const up = [0, 0, 0.12, 0.28][k] + p.tail * [0.12, 0.5, 0.9, 1.15][k], w = p.sway * [0.1, 0.3, 0.55, 0.8][k] * sin(TAU * t - k * 0.8); q = add(q, [-cos(up) * cos(w), sin(w), sin(up)], 13.5); back.unshift(q); }
  let ahead = 0; for (let k = 0, q = mid; k < 4; k++) { ahead = [0.36, 0.42, 0.26, 0][k] + p.rise * [0.75, 1, 1, 0.75][k]; const w = p.turn * [0.2, 0.5, 0.8, 1][k]; q = add(q, [cos(ahead) * cos(w), sin(w), sin(ahead)], 13); front.push(q); }
  const line = [...back, ...front], at = s => { // a small measuring frame on the back at point s (0 = tail, 8 = neck)
    const c = curve(line, s / 8), f = norm(add(curve(line, min(1, s / 8 + 0.02)), curve(line, max(0, s / 8 - 0.02)), -1)), side = norm(cross([0, 0, 1], f)), up = cross(f, side), r = curve(THICK.map(v => [v]), s / 8)[0];
    return { r, up, side, f, on: (a, out = 0) => add(add(c, up, cos(a) * (r + out)), side, sin(a) * (r + out)), dir: (x, y, z) => norm(add(add(f.map(v => v * x), side, y), up, z)) };
  };
  const swell = 1 + p.breath * 0.04;
  tube(line, THICK.map((r, i) => i > 3 ? r * swell : r), HIDE, { at: v => { const q = at(v * 8); return { up: q.up, side: q.side, s: v * 8, skin: 1 }; } });
  for (let s = 1.6; s < 7.4; s += 0.95) for (const e of [-1, 1]) ball(at(s).on(e * (1.62 + 0.1 * sin(s * 5)), -0.4), 2.1, GLOW, { tone: -0.35 + p.glow * 0.4 }); // lights along its sides; they brighten before an attack
  // Tail fluke: two flat blades
  const T = at(0);
  for (const e of [-1, 1]) blade(add(T.on(0, -4), T.f, 6), add(T.on(0, -4), T.f, -7), add(add(T.on(0, -4), T.side, e * 25), T.f, -13), 2.6, HIDE, { bow: T.f.map(v => v * 3), tone: 0.12, hole: e > 0 ? (v, k) => v > 0.5 && v < 0.62 && k > 0.55 : 0 });
  // Armour: overlapping bronze bands over the back, each with a dark lip and bolts
  for (const [s, wide, half] of [[2.9, 5, 0.95], [4.05, 6, 1.05], [5.2, 6.5, 1.12], [6.35, 6.5, 1.15], [7.35, 5.5, 1.2]]) {
    const q = at(s), n = ceil(half * 2 * q.r / 1.5);
    for (let i = 0; i <= n; i++) {
      const a = mix(-half, half, i / n), edge = 1 - abs(i / n - 0.5) * 2;
      for (let k = 0; k < 4; k++) ball(add(q.on(a, 0.4 + k * 0.35), q.f, (0.5 - k / 3) * wide), 2.6, PLATE, { flat: add(q.up.map(v => v * cos(a)), q.side, sin(a)), tone: k === 3 ? -0.42 : k === 0 ? 0.2 : -0.02 - (hash(i >> 1, 1, round(s * 9)) > 0.72 ? 0.26 : 0) });
      if (i % 5 === 2 && edge > 0.12) ball(add(q.on(a, 3), q.f, -wide * 0.25), 1.3, PLATE, { tone: 0.6 });
    }
  }
  // The tall fin of an old male, with a bite out of its back edge
  const F0 = at(5), F1 = at(3.3);
  blade(F0.on(0, -1), F1.on(0, -1), add(add(F1.on(0, 0), F1.up, 47), F1.f, -11), 2.5, HIDE, { bow: F0.f.map(v => v * 5), tone: 0.25, edge: 0.6, hole: (v, k) => (abs(v - 0.55) < 0.07 && k > 0.55) || (abs(v - 0.8) < 0.05 && k > 0.4) });
  // The broken mast: went in on one side and never came out
  const M = at(5.9), foot = M.on(0.62, -3), way = M.dir(-0.42, 0.36, 1), top = add(foot, way, 52), cross0 = add(foot, way, 38), yard = M.dir(0.75, 0.55, -0.15);
  tube([foot, top], [3.5, 2.9], WOOD, { at: v => ({ tone: sin(v * 40) > 0.75 ? -0.2 : 0 }) });
  for (let k = 0; k < 4; k++) spike(add(top, [cos(k * 1.7), sin(k * 1.7), 0], 1.3), add(way, [hash(k, 1, 1) - 0.5, hash(k, 2, 2) - 0.5, 0], 0.7), 5 + 4 * hash(k, 3, 3), 1.5, WOOD, { tone: 0.3 });
  tube([add(cross0, yard, -13), add(cross0, yard, 11)], [1.5, 1.9], WOOD, { tone: 0.08 });
  for (let i = 0; i <= 16; i++) { // a rag of sail, moving in the wind
    const v = i / 16, len = 13 + 6 * sin(i * 2.1) - 5 * v, wind = 2.5 * sin(TAU * t + v * 3);
    for (let k = 0; k < len; k += 1.3) ball(add(add(add(cross0, yard, mix(-12, 9, v)), [0, 0, -1], k + 1), M.side, wind * k / 14), 1.25, CLOTH, { tone: 0.1 - k / len * 0.35 + 0.12 * sin(i * 1.3) });
  }
  tube([add(foot, way, 7), add(foot, way, 10)], [4.4, 4.4], CLOTH, { tone: -0.25 });                         // rope round the mast
  // Coral, thickest where the armour ends
  [[4.4, -0.62, 9, 2.5], [5.6, -0.8, 10, 2.7], [6.7, -0.42, 7.5, 2.2], [3.5, 0.6, 8, 2.3], [2.4, -0.3, 6, 1.9], [4.7, 0.95, 6.5, 2], [6.9, 0.9, 6, 1.9]].forEach(([s, a, len, r], i) => {
    const q = at(s); coral(q.on(a, 0), norm(add(q.up.map(v => v * cos(a)), q.side, sin(a))), len, r, i * 7 + 3);
  });
  for (let i = 0; i < 26; i++) { const q = at(1.2 + 6.2 * hash(i, 8, 1)), a = (hash(i, 8, 2) - 0.5) * 3.2; ball(q.on(a, 2.2), 1 + 0.8 * hash(i, 8, 3), WHITE, { tone: -0.12 }); } // barnacles
  // Flippers: on sand they are its front legs
  const C = at(6.2);
  [1, -1].forEach((e, i) => {
    const [fx, out, up] = p.flip[i], sh = C.on(e * 1.9, -7), tip = [mid[0] + 40 + fx, e * (41 + out), 3 + up], elbow = add(mix3(sh, tip, 0.45), [-3, e * 5, 8]);
    tube([sh, mix3(sh, elbow, 0.5), elbow], [11, 9.5, 7.5], HIDE, { tone: 0.04 });
    const along = norm(add(tip, elbow, -1)), flat = norm(add([1, -e * 0.35, 0], along, -dot([1, -e * 0.35, 0], along))), long = hypot(...add(tip, elbow, -1)), face = norm(add(cross(flat, along).map(v => v * -e), [0, 0, 1], 0.3));
    for (let v = 0; v <= 1.0001; v += 1.6 / long) for (let w = -1; w <= 1; w += 0.2) {
      const half = 9.5 * sqrt(max(0, 1 - (v * 0.94) ** 3)) + 1, q = add(add(elbow, along, v * long), flat, w * half - v * v * 7);
      ball(q, 2.9 - v * 0.9, HIDE, { flat: face, tone: 0.1 + (w > 0.75 ? 0.12 : 0) });
    }
    for (let w = -1; w <= 1; w += 0.16) for (const v of [0.12, 0.2, 0.28]) ball(add(add(add(elbow, along, v * long), flat, w * 10), [0, 0, 1], 1.6), 2.5, PLATE, { flat: face, tone: v === 0.12 ? 0.12 : -0.04 }); // bronze cuff
  });
  // Head: blunt and heavy, nearly all mouth
  const N = at(8), nod = p.nod - 0.2 - ahead * 0.72, hw = p.turn, cn = cos(nod), sn = sin(nod); // the head stays nearly level when it rears up
  const hf = [cn * cos(hw), sin(hw) * cn, -sn], hs = [-sin(hw), cos(hw), 0], hu = cross(hf, hs), HC = add(line[8], hf, 4);
  const hd = ([x, y, z]) => add(add(hf.map(v => v * x), hs, y), hu, z), h = v => add(HC, hd(v), HEAD), from = balls.length;
  ball(h([-3, 0, 1]), 15.5, HIDE); ball(h([3, 0, 2]), 14.4, HIDE);
  tube([h([2, 0, 2.2]), h([11, 0, 1.6]), h([19, 0, 0.2]), h([23, 0, -0.6])], [13.6, 11.4, 8, 5.4], HIDE, { tone: 0.04 });
  for (const e of [-1, 1]) {
    tube([h([-3, e * 12.6, 5]), h([3, e * 12, 5.4]), h([7, e * 11, 4])], [3.2, 4.3, 2.6], WHITE, { tone: 0.12 });                      // the white patch of an orca
    ball(h([12.4, e * 9.3, 2.6]), 3.4, MOUTH, { tone: -0.4 }); ball(h([13.6, e * 10, 3]), 2.6, GLOW, { tone: 0.3 });                  // eye in a dark socket
    tube([h([5, e * 12.4, 10]), h([12, e * 9.8, 8.2]), h([19, e * 5, 5.4])], [2.2, 2.7, 1.7], PLATE, { tone: 0.12 });                         // heavy brow
  }
  for (let v = 0; v <= 1; v += 0.06) for (let a = -0.6; a <= 0.601; a += 0.1) { // helmet, up to a ship's ram on the nose
    const r = mix(16.6, 11.6, v ** 1.6), x = mix(-9, 13, v), w = 1 - v * 0.45; ball(h([x, sin(a * w) * r * 0.97, 1.5 - v + cos(a * w) * r]), 2.1, PLATE, { flat: hd([0.2, sin(a * w), cos(a * w)]), tone: abs(a) > 0.5 || v > 0.9 ? 0.22 : v < 0.06 || abs(v - 0.5) < 0.04 ? -0.4 : -0.05 - (hash(round(v * 9), round(a * 6), 4) > 0.72 ? 0.22 : 0) });
  }
  tube([h([-6, 0, 18]), h([6, 0, 16.4]), h([18, 0, 9.5]), h([29, 0, 3.4])], [2.6, 3.4, 3.4, 1.1], PLATE, { tone: 0.26 });
  const j = 0.06 + p.jaw, cj = cos(j), sj = sin(j), jaw = ([x, y, z]) => h([1 + x * cj + z * sj, y, -5 - x * sj + z * cj]);
  tube([jaw([-2, 0, -2]), jaw([7, 0, -2.6]), jaw([15, 0, -2]), jaw([20, 0, -1])], [10.5, 9, 6.6, 4], WHITE, { tone: -0.1 });
  if (j > 0.2) { // open: a dark mouth with sea light deep inside
    for (let v = 0; v <= 1; v += 0.1) for (const y of [-0.6, 0, 0.6]) ball(mix3(h([4 + v * 15, y * (9 - v * 4), -3.4]), jaw([3 + v * 15, y * (9 - v * 4), 4.6]), 0.5), 2 + j * (5.5 - v * 2.5), MOUTH, { tone: -0.2 + (1 - v) * 0.1 });
    if (p.glow > 0.25) for (const y of [-3.4, 0, 3.4]) tube([mix3(h([13, y, -5]), jaw([12, y, 4]), 0.5), mix3(h([21, y * 0.8, -4.5]), jaw([18.5, y * 0.8, 3]), 0.5)], [3 + j * 7 * p.glow, 1 + j * 5 * p.glow], GLOW, { at: v => ({ tone: p.glow * 0.75 - v * 0.5 }) });
  }
  for (const e of [-1, 1]) for (let k = 0; k < 5; k++) {
    const x = 8 + k * 3.2, y = e * (9.8 - k * 1.45);
    spike(h([x, y, -3.6]), hd([0.1, 0, -1]), 6.5 + (k > 2 ? 2 : 0), 2.1, WHITE, { tone: 0.45 }); if (j > 0.2) spike(jaw([x - 1.4, y * 0.92, 2.4]), hd([0.2 + j * 0.6, 0, 1]), 7, 2, WHITE, { tone: 0.45 });
  }
  for (const o of balls.slice(from)) o.r *= HEAD;
  return { throat: h([15, 0, -6]), power: j > 0.2 ? p.glow : 0 };
}

// ---------- the photograph ----------
const HW = W * S, HH = H * S, N = HW * HH, depth = new Float32Array(N), owner = new Int32Array(N), nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N);
const LIGHT = norm([-0.3, 0.8, 0.6]), MOON = norm([0.75, 0.55, -0.35]), SHINE = norm(add(LIGHT, [0, 0, 1]));   // main light, cold light from behind, and the wet shine
function render(pose, t, deg, out, ox, oy, OW, sea, beast = TIDEMAW) { // beast: whose model and colours; make_air_boss.js brings its own
  balls = []; const RAMP = beast.ramp, { throat, power } = beast.build(pose, t), a = deg * PI / 180, c = cos(a), s = sin(a), st = sin(TILT), ct = cos(TILT), level = sea || 0;
  const turn = ([x, y, z]) => { const X = x * c - y * s, Y = x * s + y * c; return [X, z * ct - Y * st, Y * ct + z * st]; }, view = ([x, y, z]) => turn([x, y, z - level]); // right, up, towards you
  depth.fill(-1e9); owner.fill(-1);
  const vb = balls.map(o => view(o.p));
  balls.forEach((o, i) => {
    const [x, y, z] = vb[i], r = o.r, cx = (W / 2 + x) * S, cy = (FOOT - y) * S, R = r * S;
    for (let py = max(0, ceil(cy - R)); py <= min(HH - 1, cy + R); py++) for (let px = max(0, ceil(cx - R)); px <= min(HW - 1, cx + R); px++) {
      const dx = (px - cx) / R, dy = (cy - py) / R, q = 1 - dx * dx - dy * dy; if (q <= 0) continue;
      const w = sqrt(q), d = z + w * r, k = py * HW + px; if (d <= depth[k]) continue;
      if (sea && (y + dy * r) * ct + d * st < 0) continue;  // under water: not drawn
      depth[k] = d; owner[k] = i; nx[k] = dx; ny[k] = dy; nz[k] = w;
    }
  });
  const tv = view(throat), px = new Array(W * H).fill(null), dep = new Float32Array(W * H).fill(-1e9), kind = new Int8Array(W * H).fill(-1), wet = new Uint8Array(W * H);
  const faceOf = (o, k) => { const n = [nx[k], ny[k], nz[k]]; if (!o.flat) return n; if (!o.fv) { o.fv = turn(o.flat); if (o.fv[2] < 0) o.fv = o.fv.map(v => -v); } return norm(add(n.map(v => v * 0.25), o.fv)); };
  const matAt = (k, o) => { // the skin is black on top and white underneath, with a grey saddle behind the fin
    if (!o.skin) return o.mat; const n = [nx[k], ny[k], nz[k]], u = dot(n, turn(o.up)), e = abs(dot(n, turn(o.side)));
    return u < -0.5 + 0.16 * sin(o.s * 2.4) + 0.1 * e ? WHITE : HIDE;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // shrink: each final pixel is decided by its 4x4 block
    const votes = new Array(8).fill(0), mats = []; let n = 0;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (y * S + j) * HW + x * S + i; if (owner[k] >= 0) { const o = balls[owner[k]], m = matAt(k, o); mats.push([k, m, o.skin && m === WHITE && abs(((dot([nx[k], ny[k], nz[k]], turn(o.side)) * 4.5 + 9) % 1) - 0.5) < 0.13 ? -0.3 : 0, o.flat]); votes[m]++; n++; } }
    if (n < S * S * 0.45) continue;
    votes[GLOW] *= 2; votes[WHITE] *= 1.15; const mat = votes.indexOf(max(...votes)), at = y * W + x;
    let lit = 0, rim = 0, shine = 0, tone = 0, near = 0, cn = 0, dd = 0, high = 0;
    for (const [k, m, groove, flat] of mats) {
      if (m !== mat) continue; const o = balls[owner[k]], nn = faceOf(o, k), v = [(k % HW) / S - W / 2, FOOT - floor(k / HW) / S, depth[k]];
      cn++; dd += depth[k]; high += v[1] * ct + depth[k] * st; lit += max(0, dot(nn, LIGHT)); rim += max(0, dot(nn, MOON)) ** 2; shine += flat ? 0 : max(0, dot(nn, SHINE)) ** 26; tone += o.tone + groove + (o.skin && m === WHITE ? 0.22 : 0);
      const to = add(tv, v, -1), l = hypot(...to); near += power * clamp(1 - l / 34) * max(0, dot(nn, to) / l + 0.4);
    }
    lit /= cn; rim /= cn; shine /= cn; tone /= cn; near /= cn; dep[at] = dd / cn; high /= cn; kind[at] = mat;
    const R = RAMP[mat], pick = v => R[clamp(floor(v * 5), 0, 4)];
    if (mat === GLOW) px[at] = R[clamp(round(2 + tone * 4), 0, 4)];
    else if (mat === HIDE) px[at] = shine > 0.5 ? beast.shine || RAMP[WHITE][1] : pick(lit * 0.72 + tone * 0.6 + rim * 0.5);
    else px[at] = pick(lit * 0.86 + tone * 0.7 + rim * 0.25 + 0.04);
    if (near > 0.3 && mat !== GLOW) px[at] = mix3(px[at], RAMP[GLOW][2], min(0.6, near * 0.8)).map(round);
    if (sea && high < 2.6) { wet[at] = 1; px[at] = FOAM[clamp(floor(hash(x >> 1, y >> 1, round(t * 4)) * 3), 0, 2)]; }
  }
  for (let i = 0; i < W * H; i++) if (px[i] && (i < W || i >= W * (H - 1) || i % W === 0 || i % W === W - 1)) { console.warn(`cut off at the frame edge: ${pose.name || ''} facing ${deg}, spot ${i % W},${floor(i / W)}`); break; }
  const put = (x, y, col) => { const o = ((oy + y) * OW + ox + x) * 4; out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; out[o + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const at = y * W + x, near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => x + i >= 0 && x + i < W && y + j >= 0 && y + j < H).map(([i, j]) => at + i + j * W);
    if (px[at]) { const inner = !wet[at] && kind[at] !== GLOW && near.some(q => px[q] && dep[q] - dep[at] > 6); put(x, y, inner ? OUTLINE : px[at]); } // a dark line where one part passes in front of another
    else { const q = near.filter(k => px[k]); if (q.length) put(x, y, q.some(k => wet[k]) ? FOAM[1] : OUTLINE); }
  }
}

// ---------- the moves: each gives a pose for frame i of n ----------
const LOW = [[6, 4, 0], [6, 4, 0]];
const MOVES = {
  idle: { n: 6, pose: t => ({ jaw: 0.13 + 0.04 * sin(TAU * t), breath: sin(TAU * t), z: 0.5 * sin(TAU * t), nod: 0.05 * sin(TAU * t - 0.7), sway: 0.25, glow: 0.2 }) },
  haul: { n: 8, pose: t => { // on sand: throws both flippers forward, then drags its weight after them
    const f = step(t, 26, 11, 0.6), pull = sin(TAU * (t + 0.1)); return { flip: [[f[0], 0, f[1]], [step(t + 0.12, 26, 11, 0.6)[0], 0, step(t + 0.12, 26, 11, 0.6)[1]]], rise: 0.1 * pull, x: 2.5 * pull, z: -0.5, nod: 0.12 * pull, sway: 0.5, tail: 0.12 + 0.1 * pull, jaw: 0.12, glow: 0.2 };
  } },
  swim: { n: 8, sea: 26, pose: t => ({ x: 4, rise: -0.16 + 0.05 * sin(TAU * t), z: 2 + 1.5 * sin(TAU * t), sway: 1, tail: 0.05 + 0.26 * sin(TAU * t), nod: -0.1, flip: [[-10, 4, 4], [-10, 4, 4]], glow: 0.2 }) },
  fin: { n: 6, sea: 50, pose: t => ({ rise: -0.3, z: 1.5 * sin(TAU * t), tail: -0.1, sway: 0.4, flip: [[-10, 0, 0], [-10, 0, 0]] }) }, // stage 3: only the fin, the mast and some coral
  slap: { n: 5, pose: (t, i) => [ // Geyser Chain: the tail goes up, then slams down
    { tail: 0.45, rise: -0.08, nod: 0.08, glow: 0.35, flip: LOW },
    { tail: 1.05, rise: -0.2, x: 3, nod: 0.12, glow: 0.7, jaw: 0.15, flip: LOW },
    { tail: 1.3, rise: -0.24, x: 4, nod: 0.12, glow: 1, jaw: 0.25, flip: LOW },
    { tail: -0.12, rise: 0.16, x: -2, nod: -0.05, glow: 1, jaw: 0.5, flip: [[2, 2, 0], [2, 2, 0]] },
    { tail: 0.05, rise: 0.05, glow: 0.7, jaw: 0.25 }][i] },
  rear: { n: 4, pose: (t, i) => [ // warning of the Tide Cutter: rears up and drinks in the sea
    { rise: 0.15, nod: 0.05, glow: 0.3, jaw: 0.1 },
    { rise: 0.45, nod: -0.05, x: -3, glow: 0.55, jaw: 0.2, breath: 2, flip: [[2, 0, 6], [2, 0, 6]], tail: 0.1 },
    { rise: 0.72, nod: -0.12, x: -6, glow: 0.8, jaw: 0.35, breath: 3.5, flip: [[0, 6, 20], [0, 6, 20]], tail: 0.18 },
    { rise: 0.78, nod: -0.16, x: -7, glow: 1, jaw: 0.45, breath: 4.5, flip: [[0, 9, 25], [0, 9, 25]], tail: 0.2 }][i] },
  jet: { n: 4, pose: t => ({ rise: -0.12 + 0.02 * sin(TAU * t), nod: 0.02, x: 4, jaw: 0.72 + 0.05 * sin(TAU * t), glow: 1, tail: 0.3, sway: 0.3, flip: [[8, 6, 0], [8, 6, 0]] }) },
  roar: { n: 5, pose: (t, i) => [ // Closing Tide, and at half health
    { rise: -0.12, nod: 0.2, glow: 0.4, z: -1, flip: LOW },
    { rise: 0.3, nod: -0.1, glow: 0.7, jaw: 0.4, breath: 2, flip: [[4, 8, 12], [4, 8, 12]], tail: 0.3 },
    { rise: 0.55, nod: -0.3, glow: 1, jaw: 0.8, breath: 4, flip: [[4, 14, 26], [4, 14, 26]], tail: 0.6 },
    { rise: 0.6, nod: -0.36, glow: 1, jaw: 0.9, breath: 4, flip: [[2, 15, 29], [2, 15, 29]], tail: 0.66, turn: 0.07 },
    { rise: 0.6, nod: -0.36, glow: 1, jaw: 0.86, breath: 4, flip: [[2, 15, 27], [2, 15, 27]], tail: 0.66, turn: -0.07 }][i] },
};
for (const m of ['slap', 'rear', 'jet', 'roar']) MOVES[m + '_sea'] = { ...MOVES[m], sea: 13 }; // the same, standing in the water

// ---------- files ----------
const TIDEMAW = { build, ramp: RAMP, moves: MOVES };
function sheet(frames, beast = TIDEMAW) { // frames: [move, i] across, the 5 directions down
  const w = W * frames.length, h = H * DIRS.length, out = new Uint8ClampedArray(w * h * 4), M = beast.moves;
  frames.forEach(([m, i], col) => DIRS.forEach((d, row) => render({ name: `${m} ${i}`, ...M[m].pose(i / M[m].n, i) }, i / M[m].n, d, out, col * W, row * H, w, M[m].sea, beast)));
  return [w, h, out];
}
function run(name, beast, [file, ...want]) { // the command line: every sheet, one sheet, or a preview of some frames
  if (want.length) return fs.writeFileSync(file, png(...sheet(want.map(s => { const [m, i] = s.split(':'); return [m, +i || 0]; }), beast)));
  const dir = path.join(__dirname, '..', 'sprites', 'boss'); fs.mkdirSync(dir, { recursive: true });
  for (const m in beast.moves) { if (file && file !== m) continue; fs.writeFileSync(path.join(dir, `${name}_${m}.png`), png(...sheet(Array.from({ length: beast.moves[m].n }, (_, i) => [m, i]), beast))); console.log(`${name}_${m}.png`); }
}
if (require.main === module) run('tidemaw', TIDEMAW, process.argv.slice(2));
module.exports = { MOVES, W, H, FOOT, balls: () => balls, ball, tube, spike, blade, cross, sheet, run }; // make_air_boss.js uses the same camera
