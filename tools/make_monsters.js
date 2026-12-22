// Draws the 32x32 monster sprites into sprites/<species id>.png. Run: node tools/make_monsters.js [preview.png]
// Each monster is built from a few polygons for its LEFT half only; the right half is a mirror image, so it faces you.
// Points are [x, y] with x from 0 (left edge) to 16 (the middle). Later shapes are painted over earlier ones.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const N = 32, OUTLINE = [10, 7, 12];
// Colour ramps, dark to light. A shape is lit from above: its top pixels get the last colour.
const RAMP = {
  coal: ['#1f0f11', '#3a1a1b', '#603029'], ember: ['#7a1a0a', '#d8430f', '#ffb02e'], bone: ['#8d7a68', '#cbb99e', '#efe5cf'],
  deep: ['#071526', '#0f2b47', '#1f4f74'], ice: ['#1c6f9e', '#4fc3ea', '#d2f6ff'],
  slate: ['#1b2029', '#343d4b', '#5d6a7c'], storm: ['#6c86a3', '#b3cbe0', '#f4fbff'],
  rock: ['#1d1a16', '#3a342b', '#615747'], moss: ['#1f3216', '#3f6226', '#7fa53c'], eye: ['#ffd24a', '#fff3a8', '#ffffff'], void: ['#050305', '#050305', '#0d070a'],
};
const M = {
  emberkit: [ // horned coal imp
    ['coal', [2, 25], [4, 16], [9, 12], [16, 11], [16, 28], [11, 28], [10, 25], [7, 30], [3, 30]],
    ['bone', [5, 3], [8, 8], [11, 10], [8, 13], [5, 9]], ['coal', [6, 11], [10, 8], [16, 8], [16, 21], [10, 20], [6, 16]],
    ['eye', [8, 13], [13, 15], [13, 17], [9, 16]], ['void', [9, 18], [16, 19], [16, 23], [12, 22]], ['ember', [10, 19], [12, 19], [11, 22]], ['ember', [13, 20], [15, 20], [14, 23]], ['ember', [13, 25], [16, 24], [16, 27], [15, 27]]],
  blazefang: [ // big fanged hellhound with a burning mane
    ['ember', [1, 14], [4, 9], [3, 3], [8, 6], [10, 1], [16, 4], [16, 24], [5, 22]],
    ['coal', [2, 22], [6, 15], [16, 13], [16, 28], [12, 28], [10, 25], [8, 31], [2, 31]],
    ['coal', [6, 6], [9, 9], [16, 9], [16, 25], [12, 25], [7, 17]], ['eye', [8, 12], [13, 15], [13, 17], [9, 15]],
    ['void', [10, 19], [16, 18], [16, 24], [12, 24]], ['bone', [10, 19], [13, 19], [12, 23]], ['bone', [14, 19], [16, 19], [16, 21]], ['ember', [4, 24], [8, 22], [6, 27]]],
  drizzlet: [ // spined deep-sea lurker
    ['ice', [2, 13], [6, 14], [4, 7], [9, 10], [10, 3], [16, 7], [16, 20], [4, 20]],
    ['deep', [3, 21], [6, 13], [11, 9], [16, 8], [16, 27], [8, 27]], ['deep', [4, 24], [8, 25], [5, 30], [2, 30]], ['deep', [10, 25], [13, 26], [12, 31], [9, 31]],
    ['ice', [7, 15], [12, 14], [13, 17], [9, 18]], ['eye', [9, 15], [12, 15], [12, 17], [10, 17]], ['void', [8, 20], [16, 19], [16, 25], [10, 24]], ['bone', [9, 20], [12, 20], [11, 23]], ['bone', [13, 20], [16, 20], [15, 23]]],
  torrentail: [ // armoured leviathan with claws
    ['deep', [0, 14], [5, 10], [8, 16], [7, 25], [3, 29], [0, 24]], ['ice', [0, 22], [4, 25], [3, 31], [0, 29]],
    ['ice', [6, 9], [7, 1], [11, 6], [13, 0], [16, 4], [16, 14]], ['deep', [5, 14], [10, 6], [16, 5], [16, 30], [9, 30], [6, 24]],
    ['eye', [8, 11], [14, 14], [13, 16], [9, 14]], ['void', [8, 18], [16, 17], [16, 26], [11, 25]], ['bone', [8, 18], [11, 18], [10, 23]], ['bone', [12, 18], [15, 18], [14, 21]], ['bone', [12, 25], [15, 25], [14, 22]]],
  gustling: [ // hooded storm wraith
    ['slate', [1, 12], [7, 15], [10, 5], [16, 2], [16, 25], [13, 31], [11, 25], [8, 30], [6, 22], [2, 19]],
    ['storm', [1, 12], [6, 14], [6, 17], [3, 17]], ['void', [9, 10], [16, 7], [16, 19], [11, 18]], ['eye', [10, 12], [14, 14], [14, 16], [11, 15]], ['storm', [13, 22], [16, 20], [16, 28], [15, 28]]],
  galeraptor: [ // horned bat-winged raptor
    ['slate', [0, 3], [6, 8], [12, 13], [12, 22], [8, 18], [6, 24], [4, 17], [1, 21], [1, 12]], ['storm', [0, 3], [6, 8], [12, 13], [6, 11], [1, 7]],
    ['slate', [10, 9], [16, 5], [16, 27], [12, 26]], ['bone', [10, 1], [13, 6], [14, 9], [10, 8]], ['eye', [11, 10], [15, 13], [14, 14], [11, 12]],
    ['bone', [13, 14], [16, 13], [16, 21]], ['bone', [10, 25], [13, 25], [12, 31], [10, 29]]],
  sproutle: [ // walking boulder with a burning gaze
    ['rock', [1, 17], [6, 14], [8, 22], [6, 28], [1, 28]], ['rock', [5, 13], [9, 7], [16, 6], [16, 27], [7, 26]], ['rock', [7, 26], [13, 26], [13, 31], [6, 31]],
    ['moss', [5, 13], [9, 6], [16, 4], [16, 9], [11, 10], [8, 14]], ['void', [7, 14], [16, 14], [16, 19], [8, 18]], ['eye', [9, 15], [13, 15], [12, 18], [10, 17]], ['moss', [11, 22], [16, 21], [16, 23], [12, 24]]],
  thornwarden: [ // antlered stone golem
    ['bone', [6, 9], [2, 6], [1, 0], [4, 4], [6, 5], [7, 0], [9, 5], [11, 10]],
    ['rock', [0, 13], [6, 11], [9, 18], [8, 28], [3, 31], [0, 27]], ['rock', [6, 12], [10, 7], [16, 6], [16, 29], [8, 28]], ['rock', [8, 27], [14, 27], [14, 32], [7, 32]],
    ['moss', [0, 13], [6, 10], [9, 14], [4, 16]], ['moss', [9, 8], [16, 5], [16, 9], [11, 11]], ['void', [9, 12], [16, 12], [16, 17], [10, 16]], ['eye', [10, 13], [14, 14], [13, 16], [11, 15]], ['moss', [12, 20], [16, 19], [16, 26], [14, 23]]],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const inside = (P, x, y) => { let ok = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ok = !ok; } return ok; };
function draw(shapes) {
  const px = Array(N * N).fill(null);
  for (const [name, ...P] of shapes) {
    const ys = P.map(p => p[1]), top = Math.min(...ys), tall = Math.max(...ys) - top, ramp = RAMP[name].map(rgb);
    for (let y = 0; y < N; y++) for (let x = 0; x < 16; x++) if (inside(P, x + 0.5, y + 0.5)) {
      const edge = !inside(P, x + 0.5, y - 0.6) || !inside(P, x - 0.6, y + 0.5) ? 0.35 : 0; // edges facing the light are brighter
      const t = 1 - (y - top) / tall * 0.9 + edge + ((x * 7 + y * 13) % 5 - 2) * 0.05 - 0.2;
      const c = ramp[t > 0.8 ? 2 : t > 0.35 ? 1 : 0];
      px[y * N + x] = c; px[y * N + 31 - x] = name === 'eye' || t <= 0.8 ? c : c.map(v => v * 0.88); // the right side sits a little in shade
    }
  }
  const out = Buffer.alloc(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx >= 0 && x + dx < N && px[(y + dy) * N + x + dx]);
    const c = px[y * N + x] || (near && OUTLINE); if (c) out.set([...c, 255], (y * N + x) * 4);
  }
  return out;
}
const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
const chunk = (t, d) => { const len = Buffer.alloc(4), end = Buffer.alloc(4), b = Buffer.concat([Buffer.from(t), d]); len.writeUInt32BE(d.length); end.writeUInt32BE(crc(b)); return Buffer.concat([len, b, end]); };
function png(w, h, rgba) {
  const raw = Buffer.alloc(h * (w * 4 + 1)), ihdr = Buffer.alloc(13);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const all = Object.entries(M).map(([id, shapes]) => { const px = draw(shapes); fs.writeFileSync(path.join(__dirname, '..', 'sprites', id + '.png'), png(N, N, px)); return px; });
console.log(`wrote ${all.length} monsters to sprites/`);
if (process.argv[2]) { // preview: all of them, 6x bigger, on lava-rock grey
  const K = 6, W = 4 * 34 * K, H = 2 * 34 * K, sheet = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) sheet.set([58, 40, 38, 255], i * 4);
  all.forEach((px, n) => { for (let y = 0; y < N * K; y++) for (let x = 0; x < N * K; x++) { const s = (Math.floor(y / K) * N + Math.floor(x / K)) * 4; if (px[s + 3]) px.copy(sheet, ((y + Math.floor(n / 2) % 1 + (n % 2) * 34 * K + K) * W + Math.floor(n / 2) * 34 * K + K + x) * 4, s, s + 4); } });
  fs.writeFileSync(process.argv[2], png(W, H, sheet));
}
