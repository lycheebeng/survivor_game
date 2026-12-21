const { preview } = require('./pix');
// g: rows map {rowIndex: string} -> W x H frame, '.' padded
const g = (rows, W = 16, H = 16) => [...Array(H)].map((_, r) => (rows[r] || '').padEnd(W, '.').slice(0, W));

// 1. rockthrow: chunky rock on the right, facets shift as it tumbles, dust specks trail left
const rockthrow = {
  anim: [
    g({4:'.........KKKk',5:'.......KKKKkkk',6:'.......KKKkkMkk',7:'..K...KKkkkMkkM',8:'......kkkkMkkkM',9:'.K....kkkMkkMMm',10:'.......MMMkMMm',11:'.........Mmmm'}),
    g({4:'........KKkk',5:'.......KKKkkkM',6:'......KKKKMkkk',7:'.K....KKkkMkkkM',8:'......kkkMkkkMM',9:'..K...kkMMkkMMm',10:'.......kMMMMMm',11:'..........mmm'}),
    g({4:'..........KKk',5:'.......KKKKkkk',6:'......KKKkkkkkM',7:'...K..KkMMkkkMM',8:'......kkkkMMkMm',9:'.K....kkkkkkMMm',10:'.......MMkMMmm',11:'........Mmmm'}),
  ],
  hit: [
    g({4:'......K',5:'....KKKkK',6:'...KKkkkkK',7:'..K.KkkkkkK',8:'...kkkkkMk',9:'....kMMMk.k',10:'.....kMk',11:'...k'}),
    g({3:'....K',5:'.k......X',7:'..M..........k',8:'.......x',10:'...X......M',11:'..........',12:'......k'}),
  ],
};

// 2. spikes: crack -> half up -> full spike -> crumbling (played once)
const base = {13:'....kMMMMMk',14:'...MMmmmmmMM',15:'.....mmmmm'};
const spikes = { anim: [
  g({13:'.......m',14:'...mm.mm.mm',15:'.....mm.m'}),
  g({8:'.......X',9:'......XXx',10:'......XXx',11:'.....XXxx',12:'.....XXxx', 13:'...KkMMMMk.', 14:'..k.MmmmmM.k',15:'.....mmmm'}),
  g({1:'.......X',2:'.......Xx',3:'......XXx',4:'......XXx',5:'......XXxx',6:'.....XXXxx',7:'.....XXxxx',8:'.....XXxxx',9:'....XXXxxx',10:'....XXxxxx',11:'....XXxxxxx',12:'...KkXxxxxx',13:'..KkkMMMMMk',14:'...MMmmmmmMM',15:'.....mmmmm'}),
  g({4:'...X',6:'.......X...x',7:'......XX',8:'.....X.xx..X',9:'.....XXxx',10:'...x.XXxx.x',11:'....XXxxx',12:'..X.kXxxx.X',13:'....kMMMMk',14:'...M.mmmm.M',15:'.....mm.m'}),
]};

// 3. avalanche: 24x24 boulder, cracks/spots rotate, dust trailing left
const boulder = spots => g(Object.fromEntries([
  [4,'...........XXXXXX'],[5,'.........XXXXXXxxx'],[6,'........XXXXXXXxxxx'],[7,'.......XXXXXXXxxxxxx'],
  [8,'.......XXXXXXxxxxxxx'],[9,'......XXXXXXxxxxxxxxm'],[10,'......XXXXXxxxxxxxxxm'],[11,'......XXXXxxxxxxxxxxm'],
  [12,'......XXXxxxxxxxxxxmm'],[13,'......XXxxxxxxxxxxxmm'],[14,'......Xxxxxxxxxxxxxmm'],[15,'.......xxxxxxxxxxxmm'],
  [16,'.......xxxxxxxxxxmmm'],[17,'........xxxxxxxmmmm'],[18,'.........mxxxmmmmm'],[19,'...........mmmmmm'],
].map(([r, s]) => [r, [...s].map((ch, x) => spots[r + ',' + x] || ch).join('')])), 24, 24);
const S = list => Object.fromEntries(list.map(([r, x, c]) => [r + ',' + x, c]));
const dust = [
  {11:'.....k',12:'..k.KKk',13:'...KKKkk',14:'.KKKkkkk',15:'..KKkkkkk',16:'K.Kkkkkk',17:'..kKkkkM',18:'.k..kkM',19:'....k'},
  {11:'...k',12:'....KKk',13:'..KKKkk',14:'K.KKkkkk',15:'.KKKkkkkk',16:'..Kkkkkk',17:'.k.kkkkM',18:'...kkMk',19:'.k'},
  {12:'.k..KK',13:'...KKkk',14:'..KKKkkk',15:'K.KKkkkkk',16:'.KKkkkkk',17:'...kkkkM',18:'.k..kMM',19:'...k..k'},
];
const withDust = (f, d) => f.map((row, r) => [...row].map((ch, x) => ch === '.' && d[r] && d[r][x] && d[r][x] !== '.' ? d[r][x] : ch).join(''));
const avalanche = {
  anim: [
    withDust(boulder(S([[8,10,'x'],[9,10,'x'],[9,11,'m'],[10,11,'m'],[13,15,'m'],[13,16,'m'],[14,16,'m'],[7,15,'X'],[16,10,'m']])), dust[0]),
    withDust(boulder(S([[7,12,'x'],[8,13,'m'],[9,13,'m'],[11,9,'x'],[12,17,'m'],[13,17,'m'],[15,12,'m'],[16,13,'m']])), dust[1]),
    withDust(boulder(S([[6,11,'x'],[10,15,'m'],[11,15,'m'],[11,16,'m'],[12,8,'x'],[13,9,'m'],[15,15,'m'],[8,16,'x']])), dust[2]),
  ],
  hit: [
    g({5:'.....K',6:'...KKkK..k',7:'..KkkkkK',8:'.KkkKkkkK',9:'..kkkkkkk.k',10:'.k.kMkkk',11:'....kk'}),
    g({4:'..k......K',6:'.....K',8:'.K.......k',9:'......k',11:'...k....K',12:'.......k'}),
  ],
};

// 4. earthquake: 32x32. Jagged rays grow outward; each crack pixel is M with a lit k edge above, chips fly out.
const blank = (W, H) => [...Array(H)].map(() => [...'.'.repeat(W)]);
const put = (f, x, y, c, over = false) => { if (f[y] && f[y][x] !== undefined && (over || f[y][x] === '.')) f[y][x] = c; };
const RAYS = [[0.1, 1], [0.9, 0.8], [1.7, 1], [2.5, 0.7], [3.2, 1], [3.9, 0.8], [4.7, 0.9], [5.5, 0.75]]; // angle, length factor
const jit = (i, r) => Math.round((Math.sin(i * 7.3 + r * 0.9) > 0.3 ? 1 : 0)); // deterministic wobble
function quakeFrame(len, chipR, sparse) {
  const f = blank(32, 32);
  RAYS.forEach(([ang, k], i) => {
    for (let r = 1; r <= len * k; r++) {
      if (sparse && r % 3 === 0) continue;
      const x = Math.round(16 + Math.cos(ang) * r - Math.sin(ang) * jit(i, r)), y = Math.round(16 + Math.sin(ang) * r + Math.cos(ang) * jit(i, r));
      put(f, x, y, sparse || r > len * k - 3 ? 'm' : 'M', true); if (!sparse && r % 5 === 2) put(f, x, y - 1, 'k');
    }
  });
  [[15,15],[16,15],[15,16],[16,16]].forEach(([x, y]) => put(f, x, y, sparse ? 'M' : 'm', true));
  if (!sparse) put(f, 15, 14, 'k', true), put(f, 16, 14, 'k', true);
  if (chipR) RAYS.forEach(([ang], i) => { const a = ang + 0.4, r = chipR + (i % 3) * 2;
    put(f, Math.round(16 + Math.cos(a) * r), Math.round(16 + Math.sin(a) * r), 'KXkx'[i % 4], true); });
  return f.map(row => row.join(''));
}
const quake = [quakeFrame(3, 0), quakeFrame(8, 7), quakeFrame(14, 11), quakeFrame(15, 15, true)];

// 5. lightning: 16x32. One bolt x per row with hard sideways jumps; L core, l right edge, P glow on outer sides.
function bolt(xs) {
  const f = blank(16, 32);
  xs.forEach((x, y) => {
    const p = y ? xs[y - 1] : x; // horizontal jump joins previous x on this row
    for (let i = Math.min(p, x); i <= Math.max(p, x); i++) put(f, i, y, 'L', true);
    put(f, Math.max(p, x) + 1, y, 'l'); put(f, Math.min(p, x) - 1, y, 'l');
    if (p !== x || y % 4 === 0) put(f, Math.min(p, x) - 2, y, 'P'), put(f, Math.max(p, x) + 2, y, 'P');
  });
  return f.map(row => row.join(''));
}
const lightning = {
  anim: [
    bolt([7,7,8,8,9,9,10,6,6,7,7,8,8,9,9,10,5,5,6,6,7,7,8,10,10,9,9,8,8,7,7,7]),
    bolt([9,9,8,8,7,7,6,6,10,10,9,9,8,8,7,7,6,6,9,9,8,8,7,7,6,10,10,9,9,8,8,8]),
    bolt([8,8,8,9,9,10,10,6,6,7,7,8,8,8,4,4,5,5,6,6,7,7,10,10,9,9,8,8,7,7,8,8]),
  ],
  hit: [
    g({3:'.......L',4:'...l...l...l',5:'....l..L..l',6:'.....PLLLP',7:'..lLLLLLLLLLl',8:'.....PLLLP',9:'....l..L..l',10:'...l...l...l',11:'.......L'}),
    g({3:'...P',4:'....l.....l',5:'.........l.P',7:'.l....P',8:'..P.......l',9:'.........P',10:'...l..l',12:'..P.....l'}),
  ],
};

preview('preview_earth.png', { rockthrow, spikes, avalanche, earthquake: { anim: quake }, lightning });
