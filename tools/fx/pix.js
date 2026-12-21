// Shared helper for skill-effect mock-ups. A frame is an array of equal-length strings; '.' is transparent.
// preview(file, skills): writes an 8x (or `scale`) preview PNG, one row per skill (anim frames, gap, hit frames).
// Also saves each skill's grids to fx/<id>.json so they can become real sprites later.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const PALETTE = {
  // fire
  W:'#fff6c2', Y:'#ffd23f', O:'#ff8a1f', R:'#e8401c', D:'#8a1f14',
  // water / ice
  w:'#e8fbff', c:'#9ee8ff', B:'#3aa0ff', b:'#1f5fd0', n:'#173a80',
  // wind
  g:'#f2f5f7', s:'#c3d0d8', a:'#8fa3b0', t:'#5d6f7c', G:'#b8f0c8',
  // earth / stone
  K:'#d9b48a', k:'#a7744a', M:'#6e4a2e', m:'#3f2a1b', X:'#8a8f94', x:'#55595e',
  // lightning
  L:'#fffde0', l:'#fff04a', P:'#c9a6ff',
};
function check(id, f, i) {
  const w = f[0].length;
  f.forEach((row, r) => {
    if (row.length !== w) throw new Error(`${id} frame ${i} row ${r}: length ${row.length}, expected ${w}`);
    for (const ch of row) if (ch !== '.' && !PALETTE[ch]) throw new Error(`${id} frame ${i} row ${r}: unknown colour '${ch}'`);
  });
}
function png(W, H, rgba) {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) rgba.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
  const T = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function preview(file, skills, scale = 8) { // run from tools/fx: writes the preview PNG and rewrites <id>.json here
  const GAP = 12, BIG = 40;
  const rows = Object.entries(skills).map(([id, s]) => {
    const all = [...s.anim, ...(s.hit || [])]; all.forEach((f, i) => check(id, f, i));
    return { id, anim: s.anim, hit: s.hit || [] };
  });
  const rowW = r => GAP + [...r.anim, ...r.hit].reduce((a, f) => a + f[0].length * scale + GAP, 0) + (r.hit.length ? BIG : 0);
  const rowH = r => Math.max(...[...r.anim, ...r.hit].map(f => f.length)) * scale + GAP;
  const W = Math.max(...rows.map(rowW)), H = rows.reduce((a, r) => a + rowH(r), GAP);
  const px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) px.set([0x22, 0x20, 0x2c, 255], i * 4);
  let y0 = GAP;
  for (const r of rows) {
    let x0 = GAP;
    const draw = f => { f.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return;
      const rgb = [1, 3, 5].map(i => parseInt(PALETTE[ch].slice(i, i + 2), 16));
      for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) px.set([...rgb, 255], ((y0 + y * scale + dy) * W + x0 + x * scale + dx) * 4); }));
      x0 += f[0].length * scale + GAP; };
    r.anim.forEach(draw); if (r.hit.length) x0 += BIG; r.hit.forEach(draw);
    y0 += rowH(r);
  }
  fs.writeFileSync(file, png(W, H, px));
  
  for (const r of rows) fs.writeFileSync(path.join(__dirname, r.id + '.json'), JSON.stringify({ anim: r.anim, hit: r.hit }, null, 1));
  console.log('wrote', file, 'rows:', rows.map(r => r.id).join(', '));
}
module.exports = { PALETTE, preview };
