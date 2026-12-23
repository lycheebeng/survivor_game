// Draws the Air boss, Gravewing: a horned guardian that wears the sky ruins. Broken columns are its arms, their tops are its fists.
// Run: node tools/make_air_boss.js            -> sprites/boss/gravewing_<move>.png
//      node tools/make_air_boss.js look.png fly:0 punch:3 ...  -> one big preview of those frames, all 5 directions
//
// The model is here; the camera that photographs it is the one in make_sea_boss.js.
const { hex, mix, mix3, add, norm, hash, curve } = require('./make_boss.js');
const { balls, ball, tube, spike, blade, cross, run } = require('./make_sea_boss.js');
const { sin, cos, PI, max, min, hypot, abs, ceil, round } = Math, TAU = PI * 2;
const HIDE = 0, BONE = 1, STONE = 2, WING = 3, MOSS = 4, GOLD = 5, GLOW = 6, MOUTH = 7;
const ramp = [                                   // dark to light, one row per material
  ['#0d0a18', '#1b1730', '#2e294b', '#4a4470', '#716b9c'],
  ['#4b4350', '#7b6f74', '#aa9c94', '#d6cab6', '#fbf4e0'],
  ['#2b2b38', '#4d4e5c', '#787a84', '#a9aaa9', '#dcdacb'],
  ['#3a1531', '#672645', '#96405a', '#c0636a', '#e39a82'],
  ['#16291f', '#29452b', '#446a38', '#6f9448', '#a9c268'],
  ['#3c2412', '#6b4319', '#a06d26', '#d6a03c', '#ffdb7a'],
  ['#4a1c9c', '#7a35d8', '#a864ff', '#d3a6ff', '#fbefff'],
  ['#12061c', '#260c34', '#45164f', '#702470', '#9c3c92'],
].map(r => r.map(hex));

// ---------- the model: x = forward, y = to its side, z = up; 1 unit = 1 pixel of the sprite ----------
const dim = (v, k) => v.map(q => q * k), away = (a, b) => add(a, b, -1);
function block(c, axes, half, mat, o = {}) { // a box: `axes` are its 3 directions, `half` how far it reaches along each
  const r = 1.7;
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const [j, k] = [(i + 1) % 3, (i + 2) % 3], nj = ceil(half[j] * 2 / 1.5), nk = ceil(half[k] * 2 / 1.5), face = add(c, axes[i], s * (half[i] - r));
    for (let a = 0; a <= nj; a++) for (let b = 0; b <= nk; b++) {
      const u = a / nj * 2 - 1, v = b / nk * 2 - 1, edge = max(abs(u), abs(v)) > 0.86, more = o.at ? o.at(i, s, u, v) : {};
      ball(add(add(face, axes[j], u * (half[j] - r)), axes[k], v * (half[k] - r)), r, mat, { flat: dim(axes[i], s), tone: (o.tone || 0) + (edge ? 0.16 : 0), ...more });
    }
  }
}
function sheetOf(from, to, long, at) { // cloth between two lines: from(v) and to(v), v = 0 at the root, 1 at the torn edge
  const wide = hypot(...away(from(1), to(1))), nu = max(2, ceil(wide / 1.3)), nv = max(2, ceil(long / 1.3));
  const flat = norm(cross(away(from(1), from(0)), away(to(1), from(0))));
  for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) { const u = i / nu, v = k / nv, o = at(u, v); if (o) ball(mix3(from(v), to(v), u), 1.35, WING, { flat, ...o }); }
}

const HEAD = 1.22;                                 // how much bigger than life the head is, so its face can be read
const REST = { x: 0, z: 0, lean: 0.12, nod: 0, turn: 0, jaw: 0, glow: 0.25, breath: 0, legs: 0, tail: 0, twist: 0,
  wing: [0.5, 0.5], tip: [0.35, 0.35], fold: 0,                        // wing: how far up each one is; tip: its fingers; fold: 1 = closed
  fist: [[13, 33, 21], [13, 33, 21]], open: 0 };                       // left and right fist: [forward, out, up]
function build(pose, t) {
  const p = { ...REST, ...pose }, hip = [-7 + p.x, 0, 34 + p.z], cl = cos(p.lean), sl = sin(p.lean), ct = cos(p.twist), st = sin(p.twist);
  const B = ([x, y, z]) => { const X = x * ct - y * st, Y = x * st + y * ct; return add(hip, [X * cl + z * sl, Y, z * cl - X * sl]); }; // a spot on the upper body: leans and twists from the hip
  const D = v => away(B(v), B([0, 0, 0])), swell = 1 + p.breath * 0.045;

  // Tail: ends in a piece of broken stone
  const tail = [hip, add(hip, [-10, 0, -5]), add(hip, [-20, 4 * sin(TAU * t) + 3, -9 + p.tail * 5]), add(hip, [-31, 9 * sin(TAU * t - 0.8) + 4, -8 + p.tail * 14])];
  tube(tail, [9, 6.5, 4.2, 2.6], HIDE); spike(tail[3], away(tail[3], tail[2]), 9, 4, STONE, { tone: 0.1 });
  // Legs: small, they hang down while it flies
  for (const e of [-1, 1]) {
    const knee = add(hip, [5 + p.legs * 8, e * 12, -13 + p.legs * 4]), foot = [hip[0] - 7 + p.legs * 9, e * 12, max(4, hip[2] - 27 - p.legs * 2)];
    tube([add(hip, [0, e * 7, -2]), knee], [9, 6.5], HIDE); tube([knee, foot], [6, 3.8], HIDE, { tone: -0.05 });
    for (const w of [-1, 0, 1]) spike(foot, [1, w * 0.55, -0.55], 7, 2, BONE, { tone: 0.1 });
    block(add(knee, [3, e, 1]), [norm([1, 0, 0.4]), [0, 1, 0], norm([-0.4, 0, 1])], [3.2, 5, 5.5], STONE);
  }
  // Body: narrow at the hip, a huge chest
  tube([B([0, 0, 0]), B([2, 0, 11]), B([4, 0, 23]), B([1, 0, 33])], [10.5, 12.5 * swell, 18.5 * swell, 15], HIDE);
  for (const e of [-1, 1]) ball(B([3, e * 11, 27]), 13 * swell, HIDE);
  for (let k = 0; k < 3; k++) for (const e of [-1, 1]) tube([B([13 - k * 1.2, e * 2, 10 - k * 4.6]), B([9 - k, e * 9, 11 - k * 4.6]), B([1, e * 13 - e * k * 1.2, 12.5 - k * 4.6])], [2.4, 2.6, 1.6], STONE, { tone: 0.02 - k * 0.05 }); // stone ribs
  // The crystal in its chest, in a broken ring of stone
  const heart = B([22.5 * swell, 0, 24]), hd = D([0, 0, 1]), ho = D([0, 1, 0]), hf = D([1, 0, 0]);
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; if (i % 9 === 4) continue; ball(add(add(add(heart, ho, cos(a) * 10), hd, sin(a) * 10.5), hf, -4 - abs(cos(a)) * 2), 2.9, GOLD, { tone: 0.05 + 0.18 * sin(a) }); }
  for (let v = -1; v <= 1; v += 0.1) for (let u = -1; u <= 1; u += 0.2) { const w = (1 - abs(v)) * 6.2; ball(add(add(add(heart, ho, u * w), hd, v * 9.5), hf, (1 - abs(u)) * w * 0.55 - 2), 1.7, GLOW, { tone: -0.32 + p.glow * 0.55 + (u < -0.1 ? 0.24 : u > 0.5 ? -0.2 : 0) }); }
  // Crystals and moss down its back, so it is still itself from behind
  [[-12, 0, 31, 13], [-15, 5, 24, 10], [-14, -5, 18, 9], [-12, 2, 11, 7]].forEach(([x, y, z, len], i) => {
    const at = B([x, y, z]), way = D(norm([-0.8, y * 0.05, 0.75])), tip = add(at, way, len);
    tube([at, mix3(at, tip, 0.45), tip], [2.6, 3.9 - i * 0.3, 0.4], GLOW, { at: v => ({ tone: -0.3 + p.glow * 0.4 + v * 0.3 }) });
  });

  // Wings: a stone arm, four fingers and torn cloth between them
  [1, -1].forEach((e, i) => {
    const up = p.wing[i], bend = p.tip[i], f = 1 - p.fold * 0.62, root = B([-9, e * 9, 31]), back = -0.32 - p.fold * 0.35;
    const way = a => norm([back + 0.1 * sin(a), e * cos(a), sin(a)]), wrist = add(root, way(up + p.fold * 0.5), 33), elbow = add(mix3(root, wrist, 0.5), [2, 0, 1], 3);
    const spread = [0.5, -0.12, -0.72, -1.3].map(a => up * 0.45 + bend + a * f - p.fold * 0.75), long = [44, 49, 45, 38];
    const tips = spread.map((a, k) => add(wrist, way(a), long[k])), line = k => v => add(mix3(wrist, tips[k], v), [0, 0, 1], 3.5 * sin(PI * v));
    const arm = v => curve([wrist, elbow, root], v), hipSide = B([-9, e * 7, 9]);
    const torn = (k, deep) => (u, v) => { // the edge hangs in bows between the fingers, with rips and holes
      const seed = k * 5 + (e > 0 ? 40 : 0), rip = 0.16 * (hash(round(u * 7), seed, 3) - 0.35);
      if (v > 1 - deep * sin(PI * u) - rip * sin(PI * u)) return null;
      for (let h = 0; h < 2; h++) { const hu = 0.25 + 0.5 * hash(seed, h, 1), hv = 0.45 + 0.35 * hash(seed, h, 2); if (((u - hu) / 0.13) ** 2 + ((v - hv) / 0.1) ** 2 < 1) return null; }
      return { tone: 0.3 - v * 0.24 + (abs(u - 0.5) < 0.06 ? -0.1 : 0) + 0.07 * sin(v * 9 + k) };
    };
    for (let k = 0; k < 3; k++) sheetOf(line(k), line(k + 1), long[k], torn(k, 0.26));
    for (let a = 0; a < 3; a++) { // the last cloth: from the arm down to the hip
      const L = u => v => mix3(arm(u), mix3(tips[3], hipSide, u), v); sheetOf(L(a / 3), L((a + 1) / 3), 34, (u, v) => torn(3, 0.3)((a + u) / 3, v));
    }
    for (let k = 0; k < 4; k++) { tube([line(k)(0), line(k)(0.5), line(k)(1)], [2.3, 1.7, 0.8], BONE, { tone: -0.08 }); }
    tube([root, elbow, wrist], [5.2, 4.2, 3.4], STONE, { tone: 0.05 }); ball(wrist, 4.2, STONE, { tone: 0.15 }); spike(wrist, way(up + 1.5), 10, 2.6, BONE, { tone: 0.2 });
  });

  // Arms: dark muscle, a column as the forearm, the top of that column as the fist
  [1, -1].forEach((e, i) => {
    const [fx, fy, fz] = p.fist[i], sh = B([3, e * 23, 30]), fist = [hip[0] + 7 + fx, e * fy, fz + (p.ground ? 0 : p.z)], el = add(mix3(sh, fist, 0.46), [-7, e * 8, 3]);
    ball(sh, 11.5, HIDE); tube([sh, el], [9.5, 7.5], HIDE);
    for (let v = -1.1; v <= 1.1; v += 0.13) for (let u = -1; u <= 1; u += 0.13) { // shoulder stone with a gold lip
      const n = norm(add(add([0.25 + 0 * v, e * 0.45, 1], [0, e, -0.4], v * 0.9), [1, 0, 0], u * 0.9)); ball(add(sh, n, 12), 2.2, abs(v) > 0.98 || abs(u) > 0.94 ? GOLD : STONE, { flat: n, tone: abs(v) > 0.98 ? 0.1 : 0.04 + (hash(round(v * 5), round(u * 5), i) - 0.5) * 0.14 });
    }
    for (let m = 0; m < 9; m++) ball(add(sh, norm([hash(m, i, 1) - 0.7, e * (hash(m, i, 2) - 0.1), 0.9]), 13), 2 + 1.6 * hash(m, i, 3), MOSS, { tone: 0.12 * hash(m, i, 4) });
    const along = norm(away(fist, el)), side = norm(cross(along, [0.2, e * 0.3, 1])), over = cross(side, along), long = hypot(...away(fist, el)) - 8;
    for (let v = 0; v <= 1; v += 1.1 / long) for (let a = 0; a < 28; a++) { // the column: grooves along it, a joint in the middle
      const q = a / 28 * TAU, n = add(dim(side, cos(q)), over, sin(q)), ring = abs(v - 0.5) < 0.05 || v < 0.06, r = 8 + v * 1.4 - (a % 4 === 0 ? 0.9 : 0) - (ring ? 0.9 : 0);
      if (v < 0.24 && hash(a >> 2, i, 9) > v * 3 + 0.35) continue; // broken upper end
      ball(add(add(el, along, v * long), n, r - 1.8), 1.8, STONE, { flat: n, tone: (a % 4 === 0 ? -0.2 : 0.06) - (ring ? 0.25 : 0) });
    }
    tube([add(fist, along, -10), add(fist, along, -7.5)], [10.6, 11.4], GOLD, { tone: 0 });
    block(fist, [along, side, over], [8, 12.2, 11.2], STONE, { tone: 0.05, at: (ax, s, u, v) => { // knuckles cut into the front, light in the cracks
      const crack = ax === 0 && s > 0 && (abs(abs(u) - 0.5) < 0.09 || (abs(u) < 0.09)) && v > -0.75, vein = ax !== 0 && abs(u * 0.7 + 0.5 * sin(v * 4 + i * 2)) < 0.09;
      return crack || (vein && p.glow > 0.45) ? { mat: GLOW, tone: -0.4 + p.glow * 0.5 } : crack || vein ? { tone: -0.35 } : {};
    } });
    for (const w of [-0.72, -0.25, 0.25, 0.72]) ball(add(add(add(fist, along, 7.5), side, w * 11.5), over, 5), 3.3, STONE, { tone: 0.22 });
  });

  // Head: a cracked stone mask over a dark face, one whole horn and one broken
  const neck = B([12, 0, 38]), HC = add(neck, [9, 0, 6]), nod = p.nod, cn = cos(nod), sn = sin(nod), cw = cos(p.turn), sw = sin(p.turn);
  const hF = [cn * cw, cn * sw, -sn], hS = [-sw, cw, 0], hU = cross(hF, hS), h = ([x, y, z]) => add(add(add(HC, hF, x * HEAD), hS, y * HEAD), hU, z * HEAD), from = balls().length, way = ([x, y, z]) => add(add(dim(hF, x), hS, y), hU, z);
  tube([B([3, 0, 32]), neck, HC], [11.5, 9.5, 9], HIDE);
  ball(h([0, 0, 1]), 10.6, HIDE); ball(h([6, 0, -1]), 8.6, HIDE);
  for (let v = 0; v <= 1; v += 0.045) for (let a = -1; a <= 1; a += 0.07) { // the mask: forehead down to a beak-like nose
    const wide = mix(10.4, 3.4, v ** 1.35), x = mix(1, 14.5, v ** 0.8), z = mix(11.2, 0.5, v ** 1.5), y = a * wide, sag = a * a * mix(7, 4, v);
    if (abs(a) > 0.42 && abs(a) < 0.9 && v > 0.47 && v < 0.66) continue;                 // eye holes
    if (abs(a * 3 + 1.1 - v * 2.2 + 0.25 * sin(v * 17)) < 0.11 && v < 0.62) continue;     // the crack
    ball(h([x - sag * 0.6, y, z - sag * 0.8]), 1.9, STONE, { flat: way(norm([0.35 + v * 0.5, a * 0.8, 1 - v * 0.45])), tone: 0.2 + (abs(a) > 0.86 ? 0.14 : 0) });
  }
  for (const e of [-1, 1]) {
    ball(h([9.4, e * 6.2, 3]), 3.6, MOUTH, { tone: -0.3 }); ball(h([11.6, e * 6.6, 3.6]), 1.9, GLOW, { tone: 0.12 }); ball(h([12.6, e * 4.6, 2.6]), 1.5, GLOW, { tone: 0.3 });
    tube([h([3, e * 10.4, 9.4]), h([8.5, e * 7, 8.6]), h([13.5, e * 1.6, 4.8])], [1.7, 1.9, 1.3], GOLD, { tone: 0.12 });       // brow
    const horn = [[-1, 8, 6], [-7, 17, 9], [-8, 26, 17], [-1, 29, 27], [7, 25, 34]].map(([x, y, z]) => h([x, e * y, z])), end = e < 0 ? 0.5 : 1; // one is broken off
    const part = []; for (let k = 0; k <= 6; k++) part.push(curve(horn, k / 6 * end));
    tube(part, e < 0 ? [5.6, 5.4, 4.8] : [5.6, 5, 3.4, 0.9], BONE, { at: v => ({ tone: (sin(v * end * 44) > 0.55 ? -0.24 : 0.06) + v * 0.12 }) });
    if (e < 0) { ball(part[6], 4, GLOW, { tone: -0.1 + p.glow * 0.4 }); for (let k = 0; k < 3; k++) spike(part[6], away(part[6], part[5]).map((q, j) => q + (hash(k, j, 6) - 0.5) * 5), 5, 1.8, BONE, { tone: 0.25 }); }
  }
  const j = 0.08 + p.jaw, cj = cos(j), sj = sin(j), jaw = ([x, y, z]) => h([1 + x * cj + z * sj, y, -5 - x * sj + z * cj]);
  tube([jaw([0, 0, -1]), jaw([7, 0, -1.8]), jaw([15, 0, -1])], [7.6, 6.6, 4.4], HIDE, { tone: 0.05 });
  for (const e of [-1, 1]) { tube([jaw([2, e * 7, 0]), jaw([8, e * 5.6, -0.5]), jaw([17, e * 2, 0])], [2.2, 2.2, 1.9], STONE, { tone: 0.12 }); for (const x of [6, 10]) spike(jaw([x, e * (7 - x * 0.35), 1.5]), way([0.2, 0, 1]), 5, 1.5, BONE, { tone: 0.35 }); }
  if (j > 0.25) {
    for (let v = 0; v <= 1; v += 0.2) for (const y of [-0.6, 0, 0.6]) ball(mix3(h([4 + v * 9, y * 6, -2]), jaw([3 + v * 9, y * 6, 3]), 0.5), 1.8 + j * 4, MOUTH, { tone: -0.15 });
    if (p.glow > 0.4) for (const y of [-3.4, 0, 3.4]) ball(mix3(h([7, y, -3]), jaw([6, y, 2.5]), 0.5), 1.2 + j * 3 * p.glow, GLOW, { tone: y ? -0.25 : 0.1 }); // light deep in the throat
  }
  for (const o of balls().slice(from)) o.r *= HEAD;
  if (p.ball) { // Dark Sun: it grows between its hands. The ball that flies away is drawn by the game
    const c = [hip[0] + 40, 0, 40 + p.z]; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * TAU; tube([add(c, [0, cos(a), sin(a)], p.ball), add(c, [0, cos(a + 0.7), sin(a + 0.7)], p.ball * 1.4)], [1.7, 0.5], GLOW, { tone: 0.3 }); }
    ball(c, p.ball, MOUTH, { tone: -0.3 }); 
  }
  return { throat: j > 0.25 ? h([16, 0, -5]) : heart, power: j > 0.25 ? p.glow : max(0, p.glow - 0.3) };
}

// ---------- the moves: each gives a pose for frame i of n ----------
const flap = (t, high = 0.42, mid = 0.38) => { const a = sin(TAU * t); return { wing: [mid + high * a, mid + high * a], tip: [0.25 + high * sin(TAU * t - 1.1), 0.25 + high * sin(TAU * t - 1.1)], z: 9 - 3 * sin(TAU * t - 0.6) }; };
const both = v => [v, v], REACH = [36, 22, 16];
const moves = {
  idle: { n: 8, pose: t => ({ ...flap(t, 0.32), breath: sin(TAU * t), nod: 0.1 + 0.04 * sin(TAU * t), fist: both([14, 34, 19 + 1.5 * sin(TAU * t + 1)]), tail: 0.3 * sin(TAU * t) }) },
  fly: { n: 8, pose: t => { const s = sin(TAU * t); return { ...flap(t, 0.5), lean: 0.42, nod: -0.12, legs: -0.7, tail: 0.8, fist: [[10 + 7 * s, 32, 21], [10 - 7 * s, 32, 21]], twist: 0.09 * s }; } }, // its walk: leans in, one shoulder after the other
  punch: { n: 6, pose: (t, i) => [ // Twin Fists: left goes up and comes down, then right
    { ...flap(0.1), twist: 0.2, lean: 0, fist: [[0, 36, 48], [18, 32, 22]], glow: 0.5 },
    { ...flap(0.25), twist: 0.4, lean: -0.1, fist: [[-6, 35, 70], [20, 31, 22]], glow: 0.8, jaw: 0.2 },
    { ...flap(0.75), z: 2, twist: -0.4, lean: 0.45, nod: 0.05, fist: [[38, 24, 9], [-6, 34, 26]], glow: 0.9, ground: 1, jaw: 0.35 },
    { ...flap(0.25), twist: -0.4, lean: -0.05, fist: [[20, 31, 20], [-6, 35, 70]], glow: 0.8, jaw: 0.2 },
    { ...flap(0.75), z: 2, twist: 0.4, lean: 0.45, nod: 0.05, fist: [[-6, 34, 26], [38, 24, 9]], glow: 0.9, ground: 1, jaw: 0.35 },
    { ...flap(0), lean: 0.2, fist: both([20, 32, 18]), glow: 0.5 }][i] },
  breath: { n: 6, pose: (t, i) => i < 3 ? // 3 frames of breathing in, then 3 that repeat while the fire spreads over the ground
    { ...flap(0.05 + i * 0.1), lean: -0.05 - i * 0.07, nod: -0.1 - i * 0.12, breath: 1 + i * 1.6, jaw: 0.1 + i * 0.12, glow: 0.4 + i * 0.3, fist: both([2 - i * 4, 37 + i * 2, 22 + i * 3]) } :
    { ...flap(i / 3, 0.18, 0.62), lean: 0.3, nod: -0.05 + 0.03 * (i % 2), jaw: 0.85 + 0.05 * (i % 2), glow: 1, fist: both([4, 40, 18]), tail: 0.7 } },
  sun: { n: 6, pose: (t, i) => i < 5 ? // Dark Sun grows between its fists, then it throws it
    { ...flap(0.1 + i * 0.2, 0.2, 0.55), lean: 0.02 - i * 0.03, nod: 0.12, glow: 0.4 + i * 0.15, fist: both([26, 25 + i * 1.8, 30 + i]), ball: 3 + i * 3.2, tail: 0.4 } :
    { ...flap(0.75, 0.3, 0.5), lean: 0.4, glow: 1, jaw: 0.4, fist: both([42, 20, 26]), tail: 0.7 } },
  roar: { n: 5, pose: (t, i) => [ // at half health, and before Falling Sky
    { ...flap(0.7), lean: 0.4, nod: 0.35, fold: 0.5, glow: 0.4, fist: both([22, 24, 20]) },
    { ...flap(0.1), lean: 0, nod: -0.1, glow: 0.7, jaw: 0.4, breath: 2, fist: both([8, 38, 34]) },
    { ...flap(0.25), lean: -0.2, nod: -0.58, glow: 1, jaw: 0.9, breath: 4, fist: both([-2, 41, 46]) },
    { ...flap(0.22), lean: -0.22, nod: -0.62, turn: 0.1, glow: 1, jaw: 0.9, breath: 4, fist: both([-2, 41, 48]) },
    { ...flap(0.28), lean: -0.22, nod: -0.62, turn: -0.1, glow: 1, jaw: 0.86, breath: 4, fist: both([-2, 41, 45]) }][i] },
  rise: { n: 4, pose: (t, i) => [ // Falling Sky: down, then straight up; the game lifts it out of sight
    { z: -8, wing: [1.0, 1.0], tip: [0.6, 0.6], lean: 0.35, legs: 0.8, fist: both([20, 32, 12]), ground: 1, glow: 0.6 },
    { z: -10, wing: [1.15, 1.15], tip: [0.7, 0.7], lean: 0.45, legs: 1, nod: 0.1, fist: both([20, 33, 12]), ground: 1, glow: 0.8 },
    { z: 12, wing: [-0.25, -0.25], tip: [-0.15, -0.15], lean: 0, legs: -0.6, nod: -0.5, fist: both([4, 27, 10]), glow: 1 },
    { z: 16, wing: [-0.45, -0.45], tip: [-0.5, -0.5], lean: -0.05, legs: -0.8, nod: -0.55, fist: both([0, 24, 8]), glow: 1 }][i] },
  land: { n: 4, pose: (t, i) => [ // comes down fists first, crashes, and is worn out on the ground: the best moment to hit it
    { z: 4, wing: [0.85, 0.85], tip: [0.5, 0.5], lean: 0.5, legs: -0.5, nod: 0.3, fist: both([26, 17, 12]), glow: 1, jaw: 0.4 },
    { z: -12, wing: [0.75, 0.75], tip: [0.1, 0.1], lean: 0.6, legs: 1, nod: 0.2, fist: both([30, 21, 11]), ground: 1, glow: 1, jaw: 0.6 },
    { z: -13, wing: [0.02, 0.02], tip: [-0.35, -0.35], fold: 0.25, lean: 0.55, legs: 1, nod: 0.45, breath: 1, fist: both([27, 27, 11]), ground: 1, glow: 0.35, jaw: 0.2 },
    { z: -14, wing: [-0.08, -0.08], tip: [-0.45, -0.45], fold: 0.3, lean: 0.6, legs: 1, nod: 0.5, fist: both([27, 27, 11]), ground: 1, glow: 0.12, jaw: 0.25 }][i] },
};
const GRAVEWING = { build, ramp, moves, shine: ramp[HIDE][3] };
if (require.main === module) run('gravewing', GRAVEWING, process.argv.slice(2));
module.exports = { moves };
