// Turns the skill-effect drawings in tools/fx/<id>.json into sprite strips the game loads:
// sprites/fx/<id>.png (the animation frames side by side) and sprites/fx/<id>_hit.png (the hit frames, if any).
// The drawings themselves are made by tools/fx/fx_*.js (they rewrite the JSON). Usage: node tools/make_fx.js
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { PALETTE } = require('./fx/pix');
const T = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function strip(frames) { // frames side by side in one RGBA PNG
  const w = frames[0][0].length, h = frames[0].length, W = w * frames.length;
  const raw = Buffer.alloc((W * 4 + 1) * h);
  frames.forEach((f, i) => f.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    raw.set([...[1, 3, 5].map(k => parseInt(PALETTE[ch].slice(k, k + 2), 16)), 255], y * (W * 4 + 1) + 1 + (i * w + x) * 4);
  })));
  const hd = Buffer.alloc(13); hd.writeUInt32BE(W, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const src = path.join(__dirname, 'fx'), out = path.join(__dirname, '..', 'sprites', 'fx');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(src).filter(f => f.endsWith('.json'))) {
  const id = f.slice(0, -5), { anim, hit } = JSON.parse(fs.readFileSync(path.join(src, f)));
  fs.writeFileSync(path.join(out, id + '.png'), strip(anim));
  if (hit && hit.length) fs.writeFileSync(path.join(out, id + '_hit.png'), strip(hit));
  console.log(id, `${anim.length} frames ${anim[0][0].length}x${anim[0].length}` + (hit && hit.length ? `, ${hit.length} hit frames ${hit[0][0].length}x${hit[0].length}` : ''));
}
