// The cliff walk after a boss: a quiet path with a view of your village. One character = one 32x32 tile, like maps/volcano.js.
//   #  you can't walk here (sky, cliff edge, grass)     .  the path     G  the end of the path
// The picture is not made of tiles: `paint` draws it. Looks only: no seeded random here, `rnd` is its own.
// start = the tile you begin on [column, row]. `views` has one row per map you have just beaten: the words, and what you see.
window.ARENAS = window.ARENAS || {};
{
  let g, W; // the small picture being drawn and how wide it is: one of its pixels is P pixels of the world
  const P = 3, ROAD = 60 * 32 / P, VILLAGE_Y = 112; // ROAD: how long the path is, in small pixels
  const rnd = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const glow = (x, y, r, c, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, c); f.addColorStop(1, 'transparent'); g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  const SKY = ['#17122e', '#1f1636', '#2b1b42', '#3c214b', '#54284f', '#74304c', '#983c45', '#bd4f3c', '#dc6c38', '#ee8f45'];
  const hill = (base, amp, seed, c, off, step = 1) => { g.fillStyle = c; for (let x = 0; x < W; x += step) { const u = x + off, y = base - amp * (0.5 + 0.5 * Math.sin(u / 47 + seed)) * (0.6 + 0.4 * Math.sin(u / 19 + seed * 3)) - 2 * Math.sin(u / 5 + seed); g.fillRect(x, Math.round(y), step, 200); } };
  const HOUSES = [[0, 6, 13, 9], [16, 1, 12, 9, 1], [33, 9, 15, 10], [36, -6, 11, 8], [52, 0, 14, 10, 1], [70, 8, 13, 9], [73, -7, 11, 8], [104, -5, 12, 8, 1], [107, 8, 15, 10], [125, 0, 13, 9], [141, 9, 14, 10, 1], [145, -5, 11, 8], [160, 3, 12, 9]];
  function flame(x, y, s, t, n) {
    for (let i = 0; i < 9 * s; i++) { const k = (t * 1.4 + rnd(n + i)) % 1, w = (1 - k) * 3 * s; box(x + (rnd(n * 3 + i) - 0.5) * 6 * s * (1 - k * 0.6), y - k * 11 * s, Math.max(1, w * 0.6), Math.max(1, w * 0.7), k < 0.25 ? '#fff0a8' : k < 0.55 ? '#ffb13b' : k < 0.8 ? '#f0642a' : '#8d2f2a'); }
  }
  function smoke(x, y, s, t, n) {
    for (let i = 0; i < 26; i++) { const k = (t * 0.05 + i / 26) % 1; g.globalAlpha = 0.5 * (1 - k) * Math.min(1, k * 8); const r = (2 + k * 13) * s; g.fillStyle = k < 0.12 ? '#6b3540' : k < 0.4 ? '#372940' : '#241d33'; g.beginPath(); g.arc(Math.round(x + k * k * 60 + Math.sin(k * 9 + n + t * 0.3) * 3), Math.round(y - k * 88), r, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  function village(x, y, t) {
    glow(x + 85, y, 130, '#e0632a', 0.32);
    box(x - 8, y + 21, 186, 1, '#2c1a28'); for (let i = -8; i < 178; i += 4) box(x + i, y + 17, 2, 6, i > 76 && i < 98 ? '#0000' : '#3a2230'); // the fence, broken in front
    const burning = HOUSES.filter(h => h[4]);
    for (const [i, h] of burning.entries()) smoke(x + h[0] + h[2] / 2, y + h[1] - 8, 0.8, t + i * 5, i);
    // the bell tower in the middle still stands, with its light on
    box(x + 86, y - 24, 11, 34, '#4b3345'); box(x + 95, y - 24, 2, 34, '#33222f'); for (let i = 0; i < 9; i++) box(x + 91 - i * 0.9, y - 34 + i * 1.2, 1 + i * 1.8, 2, '#6b2f3a'); box(x + 89, y - 20, 5, 6, '#ffe39a'); box(x + 91, y - 19, 1, 3, '#8a5a2a'); box(x + 89, y + 4, 5, 6, '#1d1320'); glow(x + 91, y - 17, 26, '#ffd987', 0.6);
    for (const [i, [hx, hy, w, h, fire]] of [...HOUSES.entries()].sort((a, b) => a[1][1] - b[1][1])) {
      const X = x + hx, Y = y + hy, roof = fire ? '#3a1d26' : ['#7a3b3c', '#6d3a4a', '#845040'][i % 3];
      box(X + 1, Y + 1, w - 2, h - 1, fire ? '#2e1c26' : '#6a4a4c'); box(X + w - 4, Y + 1, 3, h - 1, fire ? '#23151e' : '#4d353f');
      for (let k = 0; k < 6; k++) box(X - 1 + k * (w / 14), Y + 1 - k, w + 2 - k * (w / 7), 1, k > 3 ? '#a4584a' : roof);
      box(X + 3, Y + 4, 2, 2, fire ? '#ffb13b' : i % 3 ? '#ffd77a' : '#241824'); box(X + w / 2 + 1, Y + h - 5, 3, 5, '#20131c');
      if (fire) { flame(X + w / 2, Y - 1, 1, t, i * 40); flame(X + w - 3, Y + 5, 0.5, t, i * 40 + 9); glow(X + w / 2, Y, 24 + Math.sin(t * 7 + i) * 1.5, '#ff7a2a', 0.6); }
    }
    for (let i = 0; i < 16; i++) { // the monsters round it, small and dark with bright eyes
      const a = i / 16 * 6.28 + Math.sin(t * 0.3 + i) * 0.12, mx = x + 86 + Math.cos(a) * (100 + rnd(i) * 14), my = y + 8 + Math.sin(a) * (17 + rnd(i + 5) * 5) + Math.abs(Math.sin(t * 5 + i)) * -1.5; if (my < y - 2) continue;
      box(mx - 2, my, 5, 4, '#150d18'); box(mx - 1, my - 1, 3, 1, '#150d18'); box(mx - 1, my + 1, 1, 1, '#ff5a4a'); box(mx + 1, my + 1, 1, 1, '#ff5a4a');
    }
  }
  // Where the middle of the village is. It goes from right of the middle to left of it while you walk, on every width of window.
  const villageX = (W, off) => W / 2 + 40 - 74 * off / Math.max(1, ROAD - W);
  function cliffEdge(H, off) { // the cliff you stand on, with its old fence
    box(0, 158, W, 32, '#3b2b3a'); for (let x = -(off % 7); x < W; x += 7) { const n = Math.round((x + off) / 7); box(x, 156 - rnd(n) * 2, 7, 4, '#5a4038'); box(x + 1, 155 - rnd(n) * 2, 5, 1, '#c07a4c'); }
    for (let i = 0; i < 170; i++) { const x = rnd(i) * ROAD - off, y = 161 + rnd(i + 300) * 24; if (x > -9 && x < W) { box(x, y, 5 + rnd(i + 7) * 5, 3, i % 3 ? '#493644' : '#54404a'); box(x, y, 5 + rnd(i + 7) * 4, 1, '#6a4d50'); } }
    box(0, 188, W, 2, '#1b121f'); box(0, 190, W, H - 190, '#120c17'); for (let i = 0; i < 60; i++) { const x = i * 11 - off * 1.0, h = 4 + rnd(i) * 9; if (x > -9 && x < W + 9) for (let k = 0; k < 5; k++) box(x + k * 2, 189 - h * (0.4 + rnd(i * 5 + k) * 0.6), 1, h + 3, '#120c17'); }
    for (let i = 0; i < 20; i++) { const x = i * 34 + 10 - off; if (x < -40 || x > W + 4) continue; box(x, 146, 3, 13, '#2a1b26'); box(x, 146, 1, 13, '#b06a42'); if (i % 5 !== 3) { box(x, 149, 34, 1, '#6b4538'); box(x, 153, 34, 1, '#2a1b26'); } } // the old fence at the edge
  }
  // g: a small picture, W x H of its pixels. off: how many of them the view has moved along the path. t: seconds.
  function volcanoView(small, width, H, off, t) {
    g = small; W = width;
    SKY.forEach((c, i) => { const y = i * 9; box(0, y, W, 10, c); if (i) for (let x = i % 2; x < W; x += 2) box(x, y - 1, 1, 1, c); });
    box(0, 90, W, H - 90, '#ee8f45');
    for (let i = 0; i < 40; i++) if (Math.sin(t * 1.5 + i * 4) > -0.6) box(rnd(i) * W, rnd(i + 60) * 38, 1, 1, '#cfc3e8');
    const vx = 40 - off * 0.08; // far left: the Volcano you just beat, gone quiet
    g.fillStyle = '#3a2140'; for (let i = 0; i < 58; i++) g.fillRect(Math.round(vx - 12 - i * 1.15), 44 + i, Math.round(24 + i * 2.3), 1); box(vx - 9, 43, 18, 2, '#7d3440'); smoke(vx, 42, 0.45, t, 3);
    const sx = W - 97 - off * 0.08; box(sx - 40, 91, 200, 9, '#c4645a'); for (let i = 0; i < 26; i++) box(sx - 38 + rnd(i) * 170, 92 + rnd(i + 9) * 7, 3 + rnd(i + 3) * 8, 1, Math.sin(t * 2 + i) > 0 ? '#ffd08a' : '#e08660'); // far right: the Sea, where you go next
    hill(98, 12, 1, '#4a2744', off * 0.14); hill(108, 9, 4, '#38203a', off * 0.22);
    hill(118, 5, 2, '#2a1a30', off * 0.34); village(villageX(W, off) - 86, VILLAGE_Y, t); 
    hill(152, 7, 6, '#1f1526', off * 0.6); for (let i = 0; i < 40; i++) { const x = i * 19 - off * 0.6 + rnd(i) * 9, y = 147 + rnd(i + 2) * 5; if (x > -10 && x < W + 10) for (let k = 0; k < 11; k++) box(x - k * 0.45, y - 14 + k * 1.4, 1 + k * 0.9, 2, '#18101f'); }
    cliffEdge(H, off);
    glow(villageX(W, off), 150, 190, '#d8602a', 0.16);
    for (let i = 0; i < 26; i++) { const k = (t * 0.06 + rnd(i)) % 1; box((rnd(i + 40) * W + k * 70) % W, 175 - k * 150, 1, 1, k < 0.6 ? '#ffb45a' : '#a0503a'); } // embers in the wind
  }
  // After the Sea you have climbed high: the village is small and far below, with more fires and more monsters round it.
  const HIGH = ['#171433', '#1f1a43', '#292152', '#352a62', '#463571', '#5c407b', '#764c80', '#935a7e', '#b06a78', '#c97f72'];
  function farVillage(x, y, t) { // x, y = its middle
    glow(x, y, 74, '#e0632a', 0.42);
    for (let i = 0; i < 6; i++) smoke(x - 40 + i * 16, y - 5 + (i % 2) * 4, 0.42, t + i * 6, i + 20);
    for (let i = 0; i < 22; i++) { // 22 small houses in three rows; two out of three burn
      const row = i % 3, X = x - 46 + (i / 3 | 0) * 12.5 + row * 3, Y = y - 6 + row * 6 + rnd(i + 3) * 2, fire = i % 3 !== 1; if (Math.abs(X + 3 - x) < 5 && row < 2) continue;
      box(X, Y, 7, 4, fire ? '#2e1c26' : '#6a4a4c'); box(X + 1, Y - 2, 5, 1, fire ? '#3a1d26' : '#7a3b3c'); box(X, Y - 1, 7, 1, fire ? '#54252a' : '#a4584a');
      if (fire) { flame(X + 3.5, Y - 1, 0.55, t, i * 31 + 7); glow(X + 3, Y, 11 + Math.sin(t * 7 + i), '#ff7a2a', 0.5); } else box(X + 2, Y + 1, 1, 1, '#ffd77a');
    }
    box(x - 3, y - 15, 6, 18, '#4b3345'); box(x + 2, y - 15, 1, 18, '#33222f'); for (let i = 0; i < 5; i++) box(x - i * 0.9, y - 20 + i, 1 + i * 1.8, 1, '#6b2f3a'); // the bell tower, its light still on
    box(x - 1, y - 13, 3, 3, '#fff0b8'); glow(x + 0.5, y - 12, 20, '#ffd987', 0.5);
    for (let i = 0; i < 64; i++) { // four times as many monsters as before, in two rings
      const far = i % 2, a = i / 64 * 6.28 + Math.sin(t * 0.25 + i) * 0.05, mx = x + Math.cos(a) * (62 + far * 11 + rnd(i) * 7), my = y + 2 + Math.sin(a) * (15 + far * 5 + rnd(i + 5) * 3) - Math.abs(Math.sin(t * 5 + i));
      box(mx - 1, my, 3, 2, '#120a16'); box(mx, my, 1, 1, '#ff5a4a');
    }
  }
  function isle(x, y, w, n) { // a floating island far off: grass on top, hanging rock below
    for (let i = 0; i < w; i++) { const k = i / w * 2 - 1, deep = (1 - k * k) * w * (0.36 + rnd(n + (i >> 1)) * 0.24); box(x + i, y, 1, 1 + deep, '#3c3158'); box(x + i, y + deep * 0.55, 1, deep * 0.45, '#2c2446'); box(x + i, y - 1, 1, 2, '#8f9a86'); }
    box(x + w * 0.3, y - w * 0.16, 2, w * 0.16, '#a79db5'); box(x + w * 0.62, y - w * 0.24, 2, w * 0.24, '#a79db5'); box(x + w * 0.6, y - w * 0.24, 4, 1, '#c9bfd0'); // old pillars
  }
  function puff(x, y, s, c, n) { g.fillStyle = c; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(Math.round(x + (i - 2.5) * 9 * s), Math.round(y - (i % 2) * 3 * s), Math.round((9 + rnd(n + i) * 6) * s), Math.round((3 + rnd(n + i + 9) * 3) * s), 0, 0, 6.3); g.fill(); } }
  function seaView(small, width, H, off, t) {
    g = small; W = width;
    HIGH.forEach((c, i) => { const y = i * 9; box(0, y, W, 10, c); if (i) for (let x = i % 2; x < W; x += 2) box(x, y - 1, 1, 1, c); });
    box(0, 90, W, H - 90, '#3a2744');
    for (let i = 0; i < 90; i++) if (Math.sin(t * 1.5 + i * 4) > -0.7) box(rnd(i) * W, rnd(i + 60) * 60, 1, 1, i % 4 ? '#a9a0d4' : '#f0eaff');
    // far left and far below: the Sea you just beat, quiet now; next to it the Volcano, small
    const sx = 6 - off * 0.05; box(sx - 90, 89, 190, 7, '#54497e'); for (let i = 0; i < 26; i++) box(sx - 86 + rnd(i) * 180, 90 + rnd(i + 9) * 5, 3 + rnd(i + 3) * 7, 1, Math.sin(t * 2 + i) > 0 ? '#e09a80' : '#7a689a');
    const vx = 128 - off * 0.05; g.fillStyle = '#3d2a50'; for (let i = 0; i < 18; i++) g.fillRect(Math.round(vx - 4 - i * 1.2), 76 + i, Math.round(8 + i * 2.4), 1);
    // the way up: the islands of the Air hang in the evening sky, bigger to the right
    for (const [i, [x, y, w]] of [[0.36, 34, 16], [0.5, 50, 12], [0.6, 24, 30], [0.76, 46, 24], [0.88, 20, 54]].entries()) isle(x * W + 30 - off * (0.06 + w * 0.002), y + Math.sin(t * 0.5 + i * 2) * 1.5, w, i * 50);
    for (let i = 0; i < 9; i++) puff((i * 97 + t * 3 - off * 0.2 + 9000) % (W + 120) - 60, 68 + rnd(i) * 14, 0.9, i % 2 ? 'rgba(214,150,150,0.35)' : 'rgba(120,92,150,0.45)', i * 7);
    hill(102, 6, 1, '#33213f', off * 0.1); hill(108, 4, 4, '#2a1b35', off * 0.16); farVillage(villageX(W, off), VILLAGE_Y + 6, t);
    for (let i = 0; i < 12; i++) puff((i * 83 + t * 5 - off * 0.45 + 9000) % (W + 160) - 80, 147 + rnd(i + 4) * 7, 1.5, i % 2 ? 'rgba(86,64,112,0.9)' : 'rgba(112,82,130,0.8)', i * 11); // clouds below your feet
    cliffEdge(H, off); glow(villageX(W, off), 150, 150, '#c8602a', 0.1);
    for (let i = 0; i < 24; i++) { const k = (t * 0.25 + rnd(i)) % 1; box(k * (W + 40) - 20, 20 + rnd(i + 40) * 150 + Math.sin(k * 6 + i) * 4, 5 + rnd(i) * 7, 1, 'rgba(230,224,255,0.28)'); } // the wind up here
  }
  window.ARENAS.lookout = {
    tile: 32,
    start: [2, 15],
    grid: [
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '############################################################',
      '#..........................................................G',
      '#..........................................................G',
      '#..........................................................G',
      '############################################################',
      '############################################################',
      '############################################################',
    ],
    pixel: P,
    village: (W, off) => [villageX(W, off), VILLAGE_Y + 4],
    views: { volcano: { line: 'The village still stands. Keep going.', paint: volcanoView }, sea: { line: 'So small from up here. The light is still on.', paint: seaView } },
  };
}
