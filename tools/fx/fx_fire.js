const { preview } = require('./pix');
// Procedural pixel frames: f(x,y) returns a palette char or '.'.
const grid = (w, h, f) => [...Array(h)].map((_, y) => [...Array(w)].map((_, x) => f(x + 0.5, y + 0.5) || '.').join(''));
const rnd = (x, y, s) => { const n = Math.sin(Math.floor(x) * 127.1 + Math.floor(y) * 311.7 + s * 74.7) * 43758.5; return n - Math.floor(n); };
const ramp = (t, cols) => cols[Math.min(cols.length - 1, Math.max(0, Math.floor(t * cols.length)))];

// 1. flamethrower puff: grows and cools with age
const PUFF = [[2.4, 'WYO', 0], [3.8, 'WYOR', 0], [5.0, 'YORD', 0.15], [6.0, 'RDD', 0.55]];
const puff = PUFF.map(([r, cols, holes], i) => grid(16, 16, (x, y) => {
  const d = Math.hypot(x - 8 - i * 0.4, y - 8 + i * 0.3) / (r + (rnd(x, y, i) - 0.5) * 0.9);
  if (d > 1 || (d > 0.45 && rnd(x, y, i + 9) < holes * d * 1.4)) return;
  return ramp(d, cols);
}));

// 2. meteor falling top-left -> bottom-right, head near bottom-right
const meteor = [0, 1, 2].map(fr => grid(24, 24, (x, y) => {
  const hx = 16, hy = 16, dx = x - hx, dy = y - hy;
  const u = (dx + dy) / Math.SQRT2, v = (dx - dy) / Math.SQRT2, d = Math.hypot(dx, dy);
  const rr = 3.4 + Math.sin(Math.atan2(dy, dx) * 3 + 1) * 0.5 + Math.sin(Math.atan2(dy, dx) * 5) * 0.3; // lumpy rock outline
  if (d < rr) return u > 1.6 ? 'K' : u > 0.2 && d > rr - 1.4 ? 'k' : (v > 1 && u < -0.5) ? 'm' : 'M'; // lit edge faces travel
  if (d < rr + 0.9 && u > 1.2) return u > 2.6 ? 'W' : 'Y';         // thin hot rim on the leading edge only
  if (u < 0.6 && d < rr + 2.2 && Math.abs(v) < 3.8) return u > -1.5 ? 'Y' : 'O'; // fire wraps behind, flowing into the tail
  if (u < 0 && u > -20) {                                             // tail up-left
    const t = -u / 20, w = 4.0 * (1 - t) + 0.4 + (rnd(x, y, fr) - 0.5) * 1.4;
    if (Math.abs(v) < w && !(t > 0.45 && rnd(x, y, fr + 5) < t - 0.25)) return ramp(t * 0.85 + Math.abs(v) / w * 0.3, 'YORRDD');
  }
}));

// impact 32x32
const C = 16;
const hit = [
  grid(32, 32, (x, y) => { const d = Math.hypot(x - C, y - C), a = Math.atan2(y - C, x - C);
    const spike = Math.max(0, Math.cos(a * 4)) ** 6 * 4;
    if (d < 2.4) return 'W'; if (d < 4 + spike * 0.5) return 'Y'; if (d < 5.5 + spike) return 'O'; }),
  grid(32, 32, (x, y) => { const d = Math.hypot(x - C, y - C), n = rnd(x, y, 2);
    if (d < 6.5) return n < 0.06 ? 'R' : n < 0.2 ? 'D' : 'm';
    const ring = Math.abs(d - 10) + (n - 0.5) * 2;
    if (ring < 0.9) return 'Y'; if (ring < 1.8) return 'O'; if (ring < 2.6) return n < 0.6 ? 'R' : 'D';
    if (d > 12 && d < 15 && n < 0.07) return n < 0.03 ? 'Y' : 'O'; }),
  grid(32, 32, (x, y) => { const d = Math.hypot(x - C, y - C), n = rnd(x, y, 3);
    const a0 = Math.atan2(y - C, x - C);
    if (d < 3.2) return 'm';
    if (Math.abs(d - 11) < 0.8 && Math.cos(a0 * 5 + 0.7) > -0.2) return Math.cos(a0 * 5 + 0.7) > 0.7 ? 'D' : 'm';
    for (let k = 0; k < 8; k++) { const a = k * 0.785 + 0.3 + (k % 3) * 0.15, r = 13.5 + (k % 3);
      const ex = C + Math.cos(a) * r, ey = C + Math.sin(a) * r;
      if (Math.abs(x - ex) < 0.6 + (k % 2) * 0.5 && Math.abs(y - ey) < 0.6) return k % 3 ? 'D' : 'R'; }
  }),
];

// warning ring on the ground, thin and flickering
const warn = [0, 1].map(fr => grid(16, 16, (x, y) => { const d = Math.hypot(x - 8, y - 8), a = Math.atan2(y - 8, x - 8);
  if (Math.abs(d - 6.3) < 0.6) return Math.cos(a * 4 + fr * Math.PI / 4) > 0.3 ? 'R' : 'D';
  if (fr === 0 && d < 1) return 'R'; }));

// 3. magma armor ring, bubbles circling
const magma = [0, 1, 2].map(fr => grid(32, 32, (x, y) => { const d = Math.hypot(x - C, y - C), a = Math.atan2(y - C, x - C);
  const wob = Math.sin(a * 7 + fr * 2.1) * 0.5, band = d - 13.2 - wob;
  for (let k = 0; k < 5; k++) { const ba = k * 1.2566 + fr * 0.35 + (k % 2) * 0.2, bx = C + Math.cos(ba) * 13.2, by = C + Math.sin(ba) * 13.2;
    const bd = Math.hypot(x - bx, y - by); if (bd < 0.9) return 'W'; if (bd < 1.5 && Math.abs(band) < 2) return 'Y'; }
  if (Math.abs(band) > 2.3) return;
  if (Math.abs(band) > 1.6) return 'D';
  return Math.abs(band) < 0.6 && Math.sin(a * 11 - fr * 1.3) > 0 ? 'O' : 'R'; }));

// 4. firestorm: 3 spiral arms, 30 deg per frame -> 4 frames loop seamlessly
const storm = [0, 1, 2, 3].map(fr => grid(32, 32, (x, y) => { const d = Math.hypot(x - C, y - C), a = Math.atan2(y - C, x - C);
  if (d < 2.2) return 'W'; if (d < 3.6) return 'Y';
  if (d > 14.5) return;
  const arm = Math.cos(3 * (a - fr * Math.PI / 6) - d * 0.42);
  const thr = 0.15 + d / 14.5 * 0.45 + (rnd(x, y, fr) - 0.5) * 0.25;
  if (arm < thr) return d < 5 ? 'O' : undefined;
  const t = d / 14.5;
  return arm > 0.85 && t < 0.6 ? 'Y' : ramp(t * 0.9 + (1 - arm) * 0.4, 'YOORRD'); }));

preview('preview_fire.png', {
  flamethrower: { anim: puff },
  meteors: { anim: meteor, hit },
  meteorwarn: { anim: warn },
  magmaarmor: { anim: magma },
  firestorm: { anim: storm },
});
