const { preview } = require('./pix');
const g = (rows, w = 16, h = 16) => [...Array(h)].map((_, r) => (rows[r] || '').padEnd(w, '.'));
// seeded random so frames are stable between runs
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// --- waterjet: fireball layout, water colours, thinner tail with separated droplets
const DROP = {5:'...nnnn',6:'.nbBBBbn',7:'bBBccwwBn',8:'BccwwwwcBn',9:'bBBcccBbn',10:'.nbbbbn',11:'...nnn'};
const JT = [
  {6:'............b',7:'..b...bb.bBBB',8:'.n..b.bBBBccc',9:'.......n..bBB',10:'....n........'},
  {5:'.....b.......',7:'b....b.BBBBBB',8:'..n.bb.BBBccc',9:'.........nbBB',11:'.......n.....'},
  {6:'...b......b..',7:'.....bb..BBBB',8:'n..b.bBBBBccc',9:'......n...bBB',10:'..........n..'},
];
const waterjet = {
  anim: JT.map(t => [...Array(16)].map((_, r) => ((t[r] || '').padEnd(13, '.') + (DROP[r] || '')).padEnd(24, '.'))),
  hit: [g({4:'.......c',5:'....B..w..B',6:'......cwc',7:'..B.cwwwwwc.B',8:'......cwc',9:'....B..w..B',10:'.......c'}),
        g({2:'.......c',3:'..c....B....c',4:'...B.......B',7:'cB..........Bc',11:'...B.......B',12:'..c....B....c',13:'.......c'})],
};

// --- tidalwave: top-down crescent, foam on the leading (right) arc
function wave(f) {
  const rows = [];
  for (let y = 0; y < 32; y++) {
    const d = (y - 15.5) / 16, k = Math.sqrt(Math.max(0, 1 - d * d));
    const front = Math.round(6 + 13 * k + Math.sin(y * 0.4 + f * 2.1) * 0.7), th = Math.round(1 + 9 * k * k + rnd() * 1.5);
    const row = Array(24).fill('.');
    if (k > 0.3) for (let i = 0; i <= th; i++) {
      const x = front - i; if (x < 0) break;
      row[x] = i === 0 ? 'w' : i === 1 ? (rnd() < 0.3 ? 'w' : 'c') : i === 2 && rnd() < 0.3 ? 'c' : i <= th * 0.45 ? 'B' : i <= th * 0.8 ? 'b' : 'n';
    }
    // flickering spray just ahead of the foam, sparse streaks behind
    if (k > 0.45 && rnd() < 0.35) row[Math.min(23, front + 2)] = rnd() < 0.5 ? 'w' : 'c';
    if (k > 0.6 && rnd() < 0.25) row[Math.max(0, front - th - 2)] = 'b';
    rows.push(row.join(''));
  }
  return rows;
}
const tidalwave = {
  anim: [0, 1, 2].map(wave),
  hit: [g({5:'.....w...c',6:'...c..ww',7:'......wcw..w',8:'..w..cwwc',9:'.....w..w.c',10:'...c...w'}),
        g({3:'..........c',5:'..c....w',7:'.w.........c',9:'.....c.....w',11:'..w......c',12:'.......c'})],
};

// --- whirlpool: 3 thin spiral arms with transparent gaps (enemies stay visible), rotates 30 deg per frame
function swirl(f) {
  const W = 2.4, rows = [];                        // arm width in phase radians (~38% of the ring)
  for (let y = 0; y < 32; y++) {
    let s = '';
    for (let x = 0; x < 32; x++) {
      const dx = x - 15.5, dy = y - 15.5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (r < 2.6) { s += 'n'; continue; }         // small dark eye
      if (r > 15.5) { s += '.'; continue; }
      const u = ((3 * a + 0.85 * r - f * Math.PI / 2) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      if (u > W) { s += '.'; continue; }
      const t = 1 - u / W;                          // 1 = leading edge
      let ch = t > 0.8 ? (r < 11 ? 'w' : 'c') : t > 0.6 ? 'c' : t > 0.3 ? 'B' : t > 0.12 ? 'b' : 'n';
      if (r < 5 && ch !== 'n') ch = 'b';            // arms darken into the eye
      if (r > 13.5) ch = ch === 'w' || ch === 'c' ? 'B' : 'b';   // tips fade at the rim
      s += ch;
    }
    rows.push(s);
  }
  return rows;
}
const whirlpool = { anim: [0, 1, 2, 3].map(swirl) };

// --- iceshot: pointed shard facing right, glint slides along the ridge
const shard = gx => {
  const ridge = '.nbBBcccccccccw.'.split(''); ridge[gx] = 'w';
  return g({5:'........nbBc',6:'.....nbBBccwc',7:ridge.join(''),8:'..nnbbBBBBBcc',9:'.....nnbbBc',10:'........nb'});
};
const iceshot = {
  anim: [5, 8, 11].map(shard),
  hit: [g({5:'.......w',6:'....c..c..c',7:'......cwc',8:'...cwwwwwwc',9:'......cwc',10:'....c..c..c',11:'.......w'}),
        g({2:'......w',3:'......c....w',4:'..B.......c',5:'...c',7:'............cw',8:'.Bc',10:'...........c',11:'..c.........B',12:'.B.....c',13:'.......B'})],
};

// --- frozen: sparse frost ring + corner glints, drawn over a slowed enemy
function frost(f) {
  const rows = [];
  for (let y = 0; y < 16; y++) {
    let s = '';
    for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5);
      const ring = Math.abs(r - 6.8) < 0.6, glint = ring && Math.cos(a * 4 - f * Math.PI / 4) > 0.8;
      s += glint ? 'w' : ring && (x + y) % 2 === 0 ? 'c' : '.';
    }
    rows.push(s);
  }
  return rows;
}
const frozen = { anim: [0, 1].map(frost) };

preview('preview_water.png', { waterjet, tidalwave, whirlpool, iceshot, frozen });
