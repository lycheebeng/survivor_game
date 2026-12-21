const { preview } = require('./pix');
// Small grid helper: later set() calls only overwrite when `force` or the cell is empty.
const grid = (w, h) => { const c = [...Array(h)].map(() => Array(w).fill('.'));
  return { set(x, y, ch, force = true) { x = Math.round(x); y = Math.round(y);
      if (x >= 0 && y >= 0 && x < w && y < h && (force || c[y][x] === '.')) c[y][x] = ch; },
    get: (x, y) => c[y][x], out: () => c.map(r => r.join('')) }; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// --- windblade: crescent = outer circle minus inner circle shifted left
function crescent(G, ox, cols, keep = 1, thin = 9) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
    const dy = y - 7.5, dO = Math.hypot(x - ox, dy), dI = Math.hypot(x - (ox - 3.2), dy);
    if (dO > 7.6 || dI < 7.6) continue;
    if (rnd() > keep) continue;
    if (7.6 - dO > thin || Math.abs(dy) > 7 - (thin < 9) * 1.5) continue;
    const edge = 7.6 - dO, tip = Math.abs(dy) / 7.5; // edge: 0 at leading edge
    let ch = edge < 1 ? cols[0] : edge < 2 ? cols[1] : cols[2];
    if (tip > 0.75) ch = cols[Math.min(3, cols.indexOf(ch) + 2)];
    else if (tip > 0.5) ch = cols[Math.min(3, cols.indexOf(ch) + 1)];
    G.set(x, y, ch, false);
  }
}
const windblade = [0, 1, 2].map(f => { const G = grid(24, 16);
  crescent(G, 15.9, ['g', 's', 'a', 't']);
  crescent(G, 10 - (f === 1 ? 0.6 : 0), ['s', 'a', 't', 't'], [0.85, 0.7, 0.8][f], 1.3);
  crescent(G, 4.5 + (f === 2 ? 0.6 : 0), ['a', 't', 't', 't'], [0.5, 0.65, 0.4][f], 1.1);
  return G.out(); });
const g16 = rows => [...Array(16)].map((_, r) => (rows[r] || '').padEnd(16, '.'));
const windbladeHit = [
  g16({4:'.........s', 5:'.......gs', 6:'..a..ggs', 7:'...sggga', 8:'..sggs..a', 9:'.ggs', 10:'gs....a', 11:'s'}),
  g16({2:'...........a', 4:'..a.....s', 6:'....s......a', 7:'.G', 8:'.........s', 9:'...a', 11:'......a....G', 12:'..t'}),
];

// --- cyclone: 4 arcs on a ring, head bright, tail dark; 4 frames rotate 22.5deg each (loops)
const cyclone = [0, 1, 2, 3].map(f => { const G = grid(32, 32), cx = 15.5, cy = 15.5;
  for (let k = 0; k < 4; k++) {
    const a0 = k * Math.PI / 2 + f * Math.PI / 8, len = 1.25;
    for (let t = 0; t <= 1; t += 0.01) {
      const a = a0 + t * len, r = 12.5 + 1.8 * Math.sin(t * Math.PI) - (k % 2) * 1.5; // t=1 is the head
      const ch = t > 0.85 ? 'g' : t > 0.55 ? 's' : t > 0.25 ? 'a' : 't';
      G.set(cx + r * Math.cos(a), cy + r * Math.sin(a), ch);
      if (t > 0.45) G.set(cx + (r - 1) * Math.cos(a), cy + (r - 1) * Math.sin(a), t > 0.85 ? 's' : 'a', false);
    }
  }
  [0.6, 3.6].forEach(a => { a += f * Math.PI / 8; G.set(cx + 10 * Math.cos(a), cy + 10 * Math.sin(a), 'G'); });
  return G.out(); });

// --- hurricane: long thin streaks, bright head on the right
const LINES = [[1, 27, 14], [3, 31, 30], [4, 26, 20], [6, 29, 17]]; // row, head x, length
const hurricane = [0, 1, 2].map(f => { const G = grid(32, 8);
  LINES.forEach(([y, hx, len], i) => { hx -= (i + f) % 3 === 0 ? 1 : 0;
    for (let d = 0; d < len; d++) { const t = d / len;
      if (t > 0.6 && (d + f + i) % 3 === 0) continue; // broken, flickering tail
      G.set(hx - d, y, t < 0.08 ? 'g' : t < 0.35 ? 's' : t < 0.7 ? 'a' : 't'); } });
  return G.out(); });

// --- tornado: helix bands on a funnel; front of band bright, back dark
const tornado = [0, 1, 2, 3].map(f => { const G = grid(24, 32), cx = 11.5;
  const half = y => 1.2 + 10.3 * Math.pow(1 - y / 27, 1.3);
  const pts = [];
  for (let y = 1; y <= 27; y += 0.25) for (let k = 0; k < 3; k++) {
    const ph = y * 0.33 - f * Math.PI / 2 / 3 * 2 + k * 2 * Math.PI / 3, s = Math.sin(ph), z = Math.cos(ph);
    pts.push([cx + half(y) * s + Math.sin(y * 0.3) * 0.6, y, z]);
  }
  pts.sort((a, b) => a[2] - b[2]).forEach(([x, y, z]) => G.set(x, y, z > 0.5 ? 'g' : z > 0 ? 's' : z > -0.5 ? 'a' : 't'));
  [[8, 29, 'k'], [10, 28, 'K'], [13, 28, 'K'], [15, 29, 'k'], [6, 30, 'k'], [17, 30, 'k'], [11, 30, 'K'], [12, 29, 'k']]
    .forEach(([x, y, ch], i) => G.set(x + ((i + f) % 2 ? 1 : -1) * (f % 2), y, ch));
  return G.out(); });

preview('preview_wind.png', {
  windblade: { anim: windblade, hit: windbladeHit },
  cyclone: { anim: cyclone }, hurricane: { anim: hurricane }, tornado: { anim: tornado },
});
