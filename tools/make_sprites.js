// Draws the 16x16 sprites into sprites/<id>.png from the text grids below.
// Run: node tools/make_sprites.js            (writes the sprites)
//      node tools/make_sprites.js sheet.png  (also writes an 8x preview of all of them)
// Each letter is a colour from PALETTE, '.' is see-through. A dark outline is added automatically.
// OLD: the monsters now come from tools/make_monsters.js and the trainer from tools/fix_trainer_sheet.py.
// This script would overwrite both, so it only runs with --old as the last argument.
if (process.argv[process.argv.length - 1] !== '--old') { console.error('Old script: it would overwrite the current sprites. Use tools/make_monsters.js.'); process.exit(1); }
process.argv.pop();
const fs = require('fs'), zlib = require('zlib'), path = require('path');

const PALETTE = {
  k: '#1b1622', // eyes, shoes
  o: '#f5842b', c: '#ffe3b3', y: '#ffd23f', r: '#e8402a', d: '#a8221a', // fire
  b: '#4aa3ff', l: '#c6ecff', B: '#1d5fc4', n: '#2a2f5c', w: '#ffffff', // water
  a: '#b9c6de', h: '#8a9bb8', S: '#56698f',                            // air
  G: '#6bbf4a', t: '#3f8a2e', p: '#9a8a76', s: '#c9bba4',              // earth (small)
  m: '#4f7a35', R: '#80828a', v: '#2e5a22', u: '#3e6b30', U: '#5e5a48', // earth (big)
  C: '#d8343a', H: '#5a3a22', f: '#f2c9a0', j: '#3a7bd5', x: '#8a5a2b', // trainer
};
const OUTLINE = '#1b1622';

// All drawn facing right.
const SPRITES = {
  emberkit: [ // fox kit with a flame tail
    '................',
    '..........o...o.',
    '..y.......oo.oo.',
    '.yry......ooooo.',
    '.yrry....ooookoo',
    '..yrr....ooccccc',
    '...rr.....occcc.',
    '...rroooooooc...',
    '....oooooocccc..',
    '....ooooocccc...',
    '....ooooooooo...',
    '....oo.....oo...',
    '................',
    '................',
    '................',
    '................',
  ],
  blazefang: [ // grown fox with a flaming mane and fangs
    '........y..y....',
    '..y....yry.ry...',
    '.yry..yrrrdddd..',
    '.yrry.yrrddddkd.',
    '..yrr.yrdddddddd',
    '...rr.yrdddddcw.',
    '...rr..rdddddd..',
    '...rdddddddddc..',
    '....ddddddcccc..',
    '....dddddcccc...',
    '....ddddddddd...',
    '....dd.d..dd.d..',
    '....dd.d..dd.d..',
    '................',
    '................',
    '................',
  ],
  drizzlet: [ // raindrop with feet and a curl on top
    '................',
    '.........ll.....',
    '........l.......',
    '........bb......',
    '.......bbbb.....',
    '......bbbbbb....',
    '.....bbbbbkbb...',
    '.....blbbbkbb...',
    '....bllbbbbbbb..',
    '....bllbbbbbbb..',
    '....bbbbbbbbbb..',
    '.....bbbbbbbb...',
    '......bbbbbb....',
    '......BB..BB....',
    '................',
    '................',
  ],
  torrentail: [ // otter with a wave-shaped tail
    '................',
    '................',
    '..........BBB...',
    '.w.......BBBBB..',
    'wBw......BBBkBB.',
    'wBBw.....BBBBcc.',
    '.wBB.....BBBccn.',
    '..BBB...BBBBcc..',
    '...BBBBBBBBBBc..',
    '....BBBBBBBcc...',
    '....BBBBBBBBB...',
    '.....BB....BB...',
    '................',
    '................',
    '................',
    '................',
  ],
  gustling: [ // fluffy puffball with tiny wings
    '................',
    '................',
    '......ww.ww.....',
    '.....wwwwwww....',
    '....wwwwwwwww...',
    '..a.wwwwwwkww...',
    '.aawwwwwwwkww...',
    '.aaawwwwwwwwwo..',
    '..aawwwwwwwww...',
    '...awwwwwwwww...',
    '....wwwwwwww....',
    '.....oo..oo.....',
    '................',
    '................',
    '................',
    '................',
  ],
  galeraptor: [ // hawk with swept-back wings and a gust crest
    '................',
    '.........SS.....',
    '..........Shh...',
    '........hhhhh...',
    '.......hhhkhhy..',
    '..S....hhhhhyy..',
    '.SSh...hhhhw....',
    'SSShh.hhhhhw....',
    '.SShhhhhhhww....',
    '..Shhhhhhhhw....',
    '...Shhhhhhhw....',
    '....hhhhhhh.....',
    '.....y...y......',
    '.....yy..yy.....',
    '................',
    '................',
  ],
  sproutle: [ // turtle with a pebble shell and a sprout
    '................',
    '....GG...GG.....',
    '.....GG.GG......',
    '.......t........',
    '....pppppp......',
    '...ppsppspp.....',
    '..pppppppppp.GG.',
    '..ppsppspppGGGkG',
    '..ppppppppppGGG.',
    '...GG.....GG....',
    '...GG.....GG....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
  thornwarden: [ // big tortoise with thorny vines and mossy rocks
    '................',
    '...v...v...v....',
    '..vvv.vvv.vvv...',
    '..mmmmRRRmmmm...',
    '.mRRvmmRRRvmRm..',
    '.mRRRvmmmvRRRm..',
    'mmmvRRRvmmRRRmu.',
    'mRRRvmmmvRRmmuuu',
    'mmRRRvmmmvRRmuku',
    '.mmmmmmmmmmmmuuu',
    '.UUU..UUU..UU...',
    '.UUU..UUU..UU...',
    '................',
    '................',
    '................',
    '................',
  ],
  trainer: [ // kid with a cap, scarf and backpack
    '................',
    '.....CCCC.......',
    '....CCCCCCCC....',
    '....Hffff.......',
    '....Hfffkf......',
    '....Hffff.......',
    '...xxrrrr.......',
    '..rxxjjjjff.....',
    '...xxjjjj.......',
    '...xxjjjj.......',
    '....jjjj........',
    '.....nn.nn......',
    '.....nn.nn......',
    '.....kk.kk......',
    '................',
    '................',
  ],
};

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

// 16x16 RGBA pixels, with a 1px outline around every coloured shape.
function pixels(grid) {
  const at = (x, y) => (grid[y] && grid[y][x]) || '.';
  const px = Buffer.alloc(16 * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let ch = at(x, y), col = null;
    if (ch !== '.') col = PALETTE[ch];
    else if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) !== '.')) col = OUTLINE;
    if (!col) continue;
    px.set([...hex(col), 255], (y * 16 + x) * 4);
  }
  return px;
}

// Minimal PNG writer: 8-bit RGBA, no filter.
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4); data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
function png(w, h, rgba) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const outDir = path.join(__dirname, '..', 'sprites');
const all = Object.entries(SPRITES).map(([id, grid]) => {
  console.assert(grid.length === 16 && grid.every(r => r.length === 16), `${id}: grid must be 16x16`);
  for (const ch of grid.join('')) console.assert(ch === '.' || PALETTE[ch], `${id}: unknown colour '${ch}'`);
  const px = pixels(grid);
  fs.writeFileSync(path.join(outDir, `${id}.png`), png(16, 16, px));
  return px;
});
console.log(`wrote ${all.length} sprites to sprites/`);

// Optional preview sheet: each sprite 8x bigger, side by side on grey.
if (process.argv[2]) {
  const S = 8, W = all.length * 17 * S, H = 16 * S, sheet = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) sheet.set([60, 64, 72, 255], i * 4);
  all.forEach((px, n) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < 16 * S; x++) {
      const s = (Math.floor(y / S) * 16 + Math.floor(x / S)) * 4;
      if (px[s + 3]) px.copy(sheet, (y * W + n * 17 * S + x) * 4, s, s + 4);
    }
  });
  fs.writeFileSync(process.argv[2], png(W, H, sheet));
  console.log(`preview: ${process.argv[2]}`);
}
