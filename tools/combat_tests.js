// Combat tests that need a running game: node tools/combat_tests.js  (exit code 1 if any fail)
// Only some of them: node tools/combat_tests.js shark
const PARTS = +process.env.PARTS || 4; // without a name it starts itself this many times, each with its share of the tests
if (!process.argv[2] && !process.env.PART) {
  const CLAIMS = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'tests-')); // a test is taken by whoever makes its folder in here first, so no part sits idle
  const part = i => new Promise(done => {
    let out = ''; const p = require('child_process').spawn(process.execPath, [__filename], { env: { ...process.env, PART: String(i), CLAIMS }, stdio: ['ignore', 'pipe', 'inherit'] });
    p.stdout.on('data', d => { out += d; }); p.on('close', code => done({ out, code }));
  });
  Promise.all(Array.from({ length: PARTS }, (_, i) => part(i))).then(all => { for (const a of all) process.stdout.write(a.out); const taken = require('fs').readdirSync(CLAIMS).length, told = all.reduce((n, a) => n + (a.out.match(/^(PASS|FAIL) /gm) || []).length, 0); require('fs').rmSync(CLAIMS, { recursive: true });
    if (told !== taken) console.log(`FAIL ${taken} tests were started but only ${told} gave a result`);
    process.exit(told === taken && all.every(a => a.code === 0) ? 0 : 1); });
  return;
}
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
const mapFiles = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(root, m[1]), 'utf8'));
const peek = '\n;globalThis.__t = { looks: typeof fx3d === "undefined" ? null : fx3d.LOOKS, spawnEnemy, SKILLS, hitEnemy, freeze, zoomFor, tileAt, solidAt, orbAt, enemies: () => enemies, shots: () => shots, arena: () => arena, noSpawns: () => { spawnTimer = 1e9; }, ev: code => eval(code) };';

const OPEN_SKY = mapFiles.filter(m => !m.includes('ARENAS.cloud =')); // without its map file the Cloud is the old endless map
function load(maps = mapFiles) {
  const handlers = {}, noop = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const el = () => ({ classList: { toggle() {} }, innerHTML: '', textContent: '', appendChild() {}, focus() {},
                      firstChild: { focus() {} }, querySelector: () => ({ focus() {} }), getContext: () => noop });
  const ctx = {
    document: { getElementById: el, createElement: el, querySelectorAll: () => [] }, addEventListener: (type, fn) => { handlers[type] = fn; },
    innerWidth: 800, innerHeight: 600, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame: () => {}, Image: class {},
    console: maps.length < mapFiles.length ? { ...console, assert() {} } : console, Math, JSON, Set, Object, Array, String, Number, Infinity,
  };
  ctx.window = ctx; vm.createContext(ctx);
  for (const m of maps) vm.runInContext(m, ctx);
  vm.runInContext(script + peek, ctx);
  ctx.game.press = (key, down) => handlers[down ? 'keydown' : 'keyup']({ key, repeat: false });
  return { game: ctx.game, t: ctx.__t };
}
// The fake screen above accepts anything. This makes it refuse what a real browser refuses, so drawing mistakes show up here too.
function strictScreen(t) {
  t.ev(`{ const need = (what, sizes, all) => { if (sizes.some(r => r < 0)) throw new Error(what + ' with a negative size: ' + sizes); if (!all.every(Number.isFinite)) throw new Error(what + ' with a number that is not finite'); };
    ctx.arc = (x, y, r, a, b) => need('arc', [r].filter(Number.isFinite), [0]); ctx.ellipse = (x, y, rx, ry) => need('ellipse', [rx, ry].filter(Number.isFinite), [0]);
    ctx.createRadialGradient = (x, y, r, X, Y, Q) => { need('gradient', [r, Q], [x, y, r, X, Y, Q]); return { addColorStop() {} }; }; }`);
}
// A quiet scene on the Volcano: no spawns, one enemy where we want it.
function scene(dx, dy, id = 'emberkit', map = 'volcano') { // 'cloud' here is the endless map, a big open field
  const { game, t } = load(map === 'cloud' ? OPEN_SKY : mapFiles);
  game.seed(1); game.start('emberkit', map); t.noSpawns();
  const p = game.peek().player, e = t.spawnEnemy(id);
  e.x = p.x + dx; e.y = p.y + dy; e.hp = e.maxHp = 1e6; e.lungeCd = 0;
  return { game, t, p, e };
}
// The same, but you have no orbs, so nothing of yours pushes or kills it; `more` adds enemies at [dx, dy, id].
function duel(dx, dy, id, more = [], map = 'cloud') {
  const s = scene(dx, dy, id, map); s.game.peek().team.length = 0; s.p.hp = s.p.maxHp = 1e6;
  s.all = [s.e, ...more.map(([x, y, kind]) => { const o = s.t.spawnEnemy(kind); o.x = s.p.x + x; o.y = s.p.y + y; o.hp = o.maxHp = 1e6; o.lungeCd = 0; return o; })];
  return s;
}
const away = (p, e) => Math.hypot(e.x - p.x, e.y - p.y);
const until = (game, ok, max = 600) => { let n = 0; while (!ok() && n < max) { game.step(1); n++; } return n; }; // steps until ok(); returns how many
const claim = n => { try { fs.mkdirSync(path.join(process.env.CLAIMS, String(n))); return true; } catch (err) { if (err.code === 'EEXIST') return false; throw err; } };
const results = []; let count = 0;
function test(name, fn) { if (process.argv[2] ? !name.includes(process.argv[2]) : !claim(count++)) return; let msg; try { msg = fn(); } catch (e) { msg = 'crashed: ' + e.message; } results.push(!msg); console.log(msg ? 'FAIL' : 'PASS', name, msg ? '- ' + msg : ''); }

test('no two functions in index.html share a name: the second would silently replace the first', () => {
  const names = [...script.matchAll(/^function (\w+)/gm)].map(m => m[1]), twice = names.filter((n, i) => names.indexOf(n) !== i); return twice.length ? `twice: ${twice}` : '';
});
test('basic shots leave the trainer, towards the enemy, and he turns to face it', () => {
  const { game, t, p, e } = scene(-150, 0); e.speed = 0; e.lungeCd = 1e9;
  for (let i = 0; i < 90 && !t.shots().length; i++) game.step(1);
  const s = t.shots()[0];
  if (!s) return 'no shot fired';
  if (Math.hypot(s.x - p.x, s.y - p.y) > 30) return `shot began ${Math.hypot(s.x - p.x, s.y - p.y)}px away`;
  return s.vx < 0 && p.faceX < 0 ? '' : 'wrong direction';
});
test('one orb per element circles the wizard, and shots still come from his book', () => {
  const { game, t, p, e } = scene(150, 0); e.speed = 0; e.lungeCd = 1e9; p.hp = p.maxHp = 1e6;
  const team = game.peek().team; team.push({ ...team[0], id: 'drizzlet' }, { ...team[0], id: 'gustling' });
  const seen = new Set(); let fired = 0;
  for (let i = 0; i < 180; i++) {
    game.step(1);
    const o = team.map((m, k) => t.orbAt(k));
    if (o.some(q => Math.hypot(q.x - p.x, q.y - p.y) > 34)) return 'an orb left the ring';
    if (Math.hypot(o[0].x - o[1].x, o[0].y - o[1].y) < 10) return 'orbs overlap';
    for (const s of t.shots()) if (!seen.has(s)) { seen.add(s); fired++; if (Math.hypot(s.x - p.x, s.y - p.y) > 32) return 'a shot began away from the book'; }
  }
  return fired >= 6 ? '' : `only ${fired} shots`;
});
test('basic shots are light: they nudge an enemy, not shove it', () => {
  const { game, p, e } = scene(100, 0); e.speed = 0; e.lungeCd = 1e9; const x = e.x;
  for (let i = 0; i < 240; i++) game.step(1);
  return e.x > x && e.x - x < 40 ? '' : `moved ${e.x - x}px in 4s`;
});
test('an enemy winds up before it lunges, and stands still while it does', () => {
  const { game, p, e } = scene(60, 0);
  p.hp = p.maxHp = 1e6; game.peek().team.length = 0; game.step(1); // no team: his own shots would push it
  if (e.mode !== 'windup') return `mode is ${e.mode}`;
  e.kx = e.ky = 0; const x = e.x; let n = 0;
  while (e.mode === 'windup' && n++ < 120) { e.kx = e.ky = 0; if (Math.abs(e.x - x) > 1) return 'moved in its wind-up'; game.step(1); }
  if (n < 15) return `only ${n} frames of warning`;
  return e.mode === 'lunge' ? '' : `then ${e.mode}`;
});
test('a strong push cancels the wind-up', () => {
  const { game, t, e } = scene(60, 0); game.step(1);
  t.hitEnemy(e, 1, { type: 'air', style: { knockback: 260 }, vx: 1, vy: 0 });
  return e.mode === 'chase' ? '' : `mode is ${e.mode}`;
});
test('small enemies and the giant find their way round the crater', () => {
  for (const boss of [false, true]) {
    const { game, t, p, e } = scene(0, 0); const A = t.arena();
    p.hp = p.maxHp = 1e9; p.level = 1; game.peek().team.length = 0;
    p.x = 24.5 * 32; p.y = 22 * 32; e.x = 24.5 * 32; e.y = 10.5 * 32;
    if (boss) { e.boss = true; e.r = 42; e.speed = 45; }
    let n = 0;
    while (Math.hypot(e.x - p.x, e.y - p.y) > e.r + 90 && n++ < 60 * 14) game.step(1);
    if (n >= 60 * 14) return `${boss ? 'giant' : 'small enemy'} stuck at ${e.x | 0},${e.y | 0}`;
  }
  return '';
});
test('every floor and bridge tile can be walked to without touching lava', () => {
  const { t, game } = scene(0, 0); const A = t.arena(), seen = new Set(), P = game.peek().player;
  const q = [[Math.floor(P.x / 32), Math.floor(P.y / 32)]];
  while (q.length) { const [c, r] = q.pop(), k = r * A.cols + c; if (seen.has(k) || !'.=V'.includes(A.grid[r][c])) continue; seen.add(k); q.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  const all = A.grid.join('').replace(/[^.=V]/g, '').length;
  return seen.size === all ? '' : `${all - seen.size} tiles cut off`;
});
test('a freeze never changes stepped game time, so seeds still replay', () => {
  const { game, t } = scene(100, 0); const t0 = game.peek().time; t.freeze(5); game.step(60);
  return Math.abs(game.peek().time - t0 - 1) < 1e-6 ? '' : 'time moved wrongly';
});
test('big windows zoom in, so the arena is always bigger than the view', () => {
  const { t } = scene(0, 0); const A = t.arena();
  for (const [w, h] of [[800, 600], [1920, 1080], [2560, 1440], [3440, 1440], [900, 1600]]) { const z = t.zoomFor(w, h); if (z < 1 || w / z >= A.w || h / z >= A.h) return `${w}x${h} shows ${w / z}x${h / z}`; }
  return '';
});
test('every skill has a 3D look, and the game still runs without fx3d.js', () => {
  const { t } = load(), missing = Object.keys(t.SKILLS).filter(id => !t.looks[id]);
  if (missing.length) return 'no look for ' + missing.join(', ');
  const bare = load(mapFiles.filter(m => !m.includes('const fx3d')));
  if (bare.t.looks) return 'fx3d.js was still loaded';
  bare.game.seed(1); bare.game.start('emberkit', 'volcano'); bare.game.step(120);
  return bare.game.peek().time > 1 ? '' : 'game did not advance';
});
test('fire is fast and earth is slow and tough', () => {
  const { t, game } = scene(0, 0);
  const many = id => Array.from({ length: 300 }, () => t.spawnEnemy(id)), speed = id => many(id).reduce((a, e) => a + e.speed, 0) / 300;
  const water = speed('drizzlet'), fire = speed('emberkit') / water, earth = speed('sproutle') / water;
  if (Math.abs(fire / 1.25 - 1) > 0.05 || Math.abs(earth / 0.75 - 1) > 0.05) return `fire x${fire}, earth x${earth}`;
  const tough = id => t.spawnEnemy(id).maxHp / game.SPECIES[id].hp, more = tough('sproutle') / tough('drizzlet');
  return Math.abs(more - 1.3) < 1e-9 ? '' : `earth HP x${more}`;
});
test('monsters hit harder as a run goes on, but slower on the endless maps; a boss hits the same on both', () => {
  const at5min = (map, boss) => { const { t } = scene(0, 0, 'emberkit', map); t.ev('time = 300'); return t.ev(`spawnEnemy('emberkit', ${boss})`).dmg; };
  const got = [at5min('volcano', false), at5min('cloud', false), at5min('volcano', true), at5min('cloud', true)];
  return got.join() === '23,14,57.5,57.5' ? '' : 'damage after 5 minutes ' + got;
});
test('when one Emberkit leaps, two others close by follow, and no more', () => {
  const { game, all } = duel(50, 0, 'emberkit', [[0, 50, 'emberkit'], [-50, 0, 'emberkit'], [0, -50, 'emberkit'], [40, 40, 'emberkit']]);
  all.forEach((e, i) => { if (i) e.lungeCd = 9; }); game.step(30);
  const n = all.filter(e => e.mode !== 'chase').length; return n === 3 ? '' : `${n} leapt`;
});
test('an attack never starts off screen', () => {
  for (const [dx, want] of [[380, 'windup'], [420, 'chase']]) { // the screen is 800 wide with you in the middle
    const { game, t, e } = duel(dx, 0, 'emberkit'); t.ev('ATTACKS.leap.range = 2000'); e.speed = 0;
    game.step(1); if (e.mode !== want) return `${dx}px away: ${e.mode}`;
    if (want === 'chase') { game.step(60); if (e.mode !== want) return `later: ${e.mode}`; }
  }
  return '';
});
test('an open gate turns a slam or shot warning back into a chase', () => {
  const { game, t, e } = duel(200, 0, 'sproutle', [], 'volcano');
  e.mode = 'windup'; e.attack = 'slam'; e.modeLeft = 0.5; t.ev('openExit()'); t.noSpawns(); game.step(1);
  return e.mode === 'chase' ? '' : e.mode;
});
// ---- Water: shots from a distance ----
test('a Drizzlet stops at a distance, warns, then spits one slow shot', () => {
  const { game, p, e } = duel(400, 0, 'drizzlet'); e.lungeCd = 9; until(game, () => false, 420);
  if (away(p, e) < 200 || away(p, e) > 240) return `stands ${away(p, e)}px away`;
  e.lungeCd = 0; until(game, () => e.mode === 'windup'); const n = until(game, () => game.peek().foeShots.length), s = game.peek().foeShots;
  if (n < 24) return `only ${n} frames of warning`;
  return s.length === 1 && Math.hypot(s[0].vx, s[0].vy) < 170 ? '' : `${s.length} shots at ${Math.hypot(s[0]?.vx, s[0]?.vy)}`;
});
test('a Drizzlet backs away when you come close', () => {
  const { game, p, e } = duel(100, 0, 'drizzlet'); e.lungeCd = 9; game.step(60);
  return away(p, e) > 120 ? '' : `${away(p, e)}px away after 1s`;
});
test('a Torrentail spits three shots with gaps', () => {
  const { game } = duel(200, 0, 'torrentail'); until(game, () => game.peek().foeShots.length);
  const a = [...game.peek().foeShots].map(s => Math.atan2(s.vy, -s.vx)).sort((x, y) => x - y);
  return a.length === 3 && Math.abs(a[1] - a[0] - 0.45) < 0.01 && Math.abs(a[2] - a[1] - 0.45) < 0.01 ? '' : a.join();
});
test('an enemy shot hurts you once, and a dash goes through it', () => {
  for (const dash of [false, true]) {
    const { game, p, e } = duel(200, 0, 'drizzlet'), shot = () => game.peek().foeShots[0];
    until(game, shot); e.lungeCd = 1e9; const hp = p.hp;
    until(game, () => !shot() || shot().x - p.x < 22); if (dash) p.dashLeft = 0.3;
    let hits = 0, was = p.hp; for (let i = 0; i < 120; i++) { game.step(1); if (p.hp < was) hits++; was = p.hp; }
    if (hits !== (dash ? 0 : 1)) return `${hits} hits, dash ${dash}`;
    if (!dash && shot()) return 'the shot flew on'; if (dash && p.hp !== hp) return 'hurt in a dash';
  }
  return '';
});
test('at most 6 monsters shoot at once, but a mini-boss may join in', () => {
  const { game, all, t } = duel(200, 0, 'drizzlet', Array.from({ length: 19 }, (_, i) => [200 * Math.cos(i / 3), 200 * Math.sin(i / 3), 'drizzlet']));
  let most = 0; const winding = () => game.peek().enemies.filter(e => e.mode === 'windup');
  for (let i = 0; i < 300; i++) { game.step(1); most = Math.max(most, winding().length); }
  if (most !== 6) return `${most} at once`;
  until(game, () => winding().length === 6); const big = all.find(e => e.mode === 'chase'); big.mini = true; big.lungeCd = 0; game.step(1);
  return big.mode === 'windup' ? '' : 'the mini-boss had to wait';
});
test('Emberkit can walk up to a Drizzlet and hit it', () => {
  const { game, e } = scene(380, 0, 'drizzlet', 'cloud'); game.peek().player.hp = 1e6;
  game.press('ArrowRight', true); until(game, () => e.hp < 1e6, 300); return e.hp < 1e6 ? '' : 'never hit it in 5s';
});
// ---- Air: circling, then a swoop ----
test('a Gustling circles you before it swoops', () => {
  const { game, p, e } = duel(300, 0, 'gustling'); e.lungeCd = 99; e.speed = 70; until(game, () => false, 300);
  const ang = () => Math.atan2(e.y - p.y, e.x - p.x); let turned = 0, was = ang();
  for (let i = 0; i < 180; i++) {
    game.step(1); const a = ang(), d = away(p, e); turned += Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a;
    if (d < 130 || d > 190) return `${d}px away`;
  }
  return Math.abs(turned) > 1 ? '' : `turned ${turned}`;
});
test('a swoop warns, then flies past you in a straight line', () => {
  const { game, p, e } = duel(160, 0, 'gustling'); game.step(1); const n = until(game, () => e.mode !== 'windup');
  if (n < 24) return `only ${n} frames of warning`; if (e.mode !== 'lunge') return e.mode;
  const aim = e.lungeAng; until(game, () => e.mode !== 'lunge'); if (e.lungeAng !== aim) return 'it turned';
  return e.x < p.x - 40 ? '' : `ended ${e.x - p.x}px from you`;
});
test('stepping aside avoids the swoop', () => {
  const { game, p, e } = duel(160, 0, 'gustling'); game.step(1); until(game, () => e.modeLeft < 0.2); const hp = p.hp;
  game.press('ArrowDown', true); until(game, () => e.mode === 'rest'); return p.hp === hp ? '' : 'it hit';
});
test("a Galeraptor's swoop pushes you, a Gustling's does not", () => {
  for (const id of ['galeraptor', 'gustling']) {
    const { game, p } = duel(160, 0, id), x = p.x, hp = p.hp; until(game, () => p.hp < hp); if (p.hp === hp) return `${id} missed`;
    game.step(60); const moved = x - p.x; if (id === 'galeraptor' ? moved < 40 : Math.abs(moved) > 1) return `${id} moved you ${moved}px`;
  }
  return '';
});
test('the push never puts you in a wall', () => {
  const { game, t, p, e } = duel(0, 0, 'galeraptor', [], 'volcano'); e.speed = 0; e.x += 5000; let hit = 0;
  const A = t.arena(), T = A.tile, open = (c, r) => A.grid[r]?.[c] === '.';
  for (let r = 1; r < A.rows - 1; r++) for (let c = 1; c < A.cols - 8; c++) { // every floor tile with a wall on its left and room on its right
    if (!t.solidAt(A, (c - 0.5) * T, (r + 0.5) * T) || ![0, 1, 2, 3, 4, 5].every(k => open(c + k, r))) continue;
    p.x = (c + 0.6) * T; p.y = (r + 0.5) * T; p.hurtCd = p.kx = p.ky = 0; p.hp = 1e6;
    Object.assign(e, { x: p.x + 120, y: p.y, mode: 'windup', attack: 'swoop', modeLeft: 0.3, kx: 0, ky: 0 });
    for (let i = 0; i < 60; i++) { game.step(1); if (p.kx < -200) hit++; if (t.solidAt(A, p.x, p.y)) return `inside a wall at ${p.x},${p.y}`; }
  }
  return hit ? '' : 'never pushed';
});
// ---- Earth: a slam, and a ring from the evolved one ----
const wind = (e, attack, left = 0.7) => Object.assign(e, { mode: 'windup', attack, modeLeft: left, speed: 0 }); // it starts this attack now, wherever it stands
test('a slam warns with a circle, hits inside it and misses outside', () => {
  const near = duel(45, 0, 'sproutle'); near.game.step(1); if (near.e.attack !== 'slam') return `it does a ${near.e.attack}`;
  const n = until(near.game, () => near.e.mode !== 'windup'); if (n < 40) return `only ${n} frames of warning`;
  for (const [d, hurts] of [[60, true], [100, false]]) {
    const { game, p, e } = duel(d, 0, 'sproutle'), hp = p.hp; wind(e, 'slam'); game.step(60);
    if (p.hp < hp !== hurts) return `at ${d}px: hurt ${p.hp < hp}`;
  }
  return '';
});
test('you can walk out of a slam', () => {
  const { game, p, e } = duel(40, 0, 'sproutle'), hp = p.hp; game.step(1); if (e.attack !== 'slam') return 'no slam';
  game.press('ArrowLeft', true); until(game, () => e.mode === 'rest'); return p.hp === hp ? '' : 'it hit';
});
test("a Thornwarden's ring hits once, stops at 180px, and a dash goes through it", () => {
  for (const [d, dash, want] of [[120, false, 1], [200, false, 0], [120, true, 0]]) {
    const { game, p, e } = duel(d, 0, 'thornwarden'), rings = () => game.peek().hazards.filter(h => h.kind === 'ring'); wind(e, 'slam', 0.1);
    let hits = 0, was = p.hp, seen = 0;
    for (let i = 0; i < 100; i++) { game.step(1); const R = rings()[0]; if (R) seen = Math.max(seen, R.r); if (dash && R && R.r > 95 && R.r < 101) p.dashLeft = 0.25; if (p.hp < was) hits++; was = p.hp; }
    if (hits !== want || seen > 184 || seen < 170 || rings().length) return `at ${d}px, dash ${dash}: ${hits} hits, ring grew to ${seen}`;
  }
  const { game, e } = duel(300, 0, 'sproutle'); wind(e, 'slam', 0.1); game.step(20); return game.peek().hazards.length ? 'a Sproutle made a ring' : '';
});
test("a Thornwarden's warning also shows how far its ring will run; a Sproutle's shows only the slam", () => {
  const widest = (id, mini) => {
    const { t, e } = duel(60, 0, id); wind(e, 'slam', 0.4); e.mini = mini; e.mode = 'windup';
    t.ev('globalThis.__arcs = []; ctx.arc = (x, y, r) => { __arcs.push(r); }'); t.ev('drawWarning')(e);
    return Math.max(...t.ev('__arcs'));
  };
  const got = [widest('sproutle', false), widest('thornwarden', false), widest('thornwarden', true) > 180].join();
  return got === '70,180,true' ? '' : `widest circles: ${got}`;
});
test('every monster attack can be drawn from start to end, and so can your death', () => {
  for (const id of ['emberkit', 'drizzlet', 'gustling', 'sproutle', 'blazefang', 'torrentail', 'galeraptor', 'thornwarden', 'skimpup', 'breakrunner', 'lumibell', 'stormbell', 'reefling', 'reefbrute', 'gloamlure', 'tumblit', 'rumblor', 'galewyrm', 'stormwyrm', 'voltusk', 'thundertusk', 'skyrend']) for (const mini of [false, true]) {
    const { game, t, p, e } = duel(60, 0, id); strictScreen(t); e.mini = mini; let attacked = false;
    try {
      for (let i = 0; i < 240; i++) { game.step(1); t.ev('draw')(); if (e.mode === 'rest') attacked = true; }
      if (!attacked) return `${id} never attacked`;
      p.hp = 1; for (let i = 0; i < 900 && game.peek().state === 'PLAYING'; i++) { game.step(1); t.ev('draw')(); }
      if (game.peek().state !== 'GAME_OVER') return `${id} did not kill you`;
      for (let i = 0; i < 30; i++) t.ev('draw')();
    } catch (err) { return `${mini ? 'big ' : ''}${id}: ${err.message}`; }
  }
  return '';
});
test('one bad drawing does not stop the game: the next frame is already asked for', () => {
  const { t } = duel(300, 0, 'emberkit');
  const asked = t.ev(`{ let n = 0; const was = requestAnimationFrame, drawing = draw; requestAnimationFrame = () => { n++; }; draw = () => { throw new Error('bad drawing'); };
    try { frame(16); } catch (e) {} requestAnimationFrame = was; draw = drawing; n; }`);
  return asked === 1 ? '' : 'the loop stopped';
});
test('a monster killed during its warning does nothing', () => {
  for (const [id, attack] of [['thornwarden', 'slam'], ['drizzlet', 'spit']]) for (const left of [0.35, 0.01]) { // halfway, and on the very last frame
    const { game, p, e } = duel(60, 0, id), hp = p.hp; wind(e, attack, left); e.hp = 0; game.step(60);
    if (p.hp < hp || game.peek().foeShots.length || game.peek().hazards.length) return `${attack} came out at ${left}`;
  }
  return '';
});
// ---- Fire: the evolved one leaves a burning trail ----
const fires = game => game.peek().hazards.filter(h => h.kind === 'fire');
test("a Blazefang's leap leaves fire for about 2 seconds, an Emberkit's does not", () => {
  for (const id of ['blazefang', 'emberkit']) {
    const { game, e } = duel(300, 0, id); wind(e, 'leap', 0.05); until(game, () => e.mode === 'rest'); e.lungeCd = 99;
    const n = fires(game).length; if (id === 'emberkit' ? n : n < 4 || n > 6) return `${id} left ${n} fires`;
    game.step(110); if (id === 'blazefang' && !fires(game).length) return 'gone too soon';
    game.step(22); if (fires(game).length) return 'still burning after 2.2s';
  }
  return '';
});
test('the trail burns you if you stand in it, not if you dash over it', () => {
  for (const dash of [false, true]) {
    const { game, p, e } = duel(300, 0, 'blazefang'); wind(e, 'leap', 0.05); until(game, () => e.mode === 'rest'); if (!fires(game).length) return 'no fire';
    e.x += 5000; const hp = p.hp, f = fires(game)[1]; p.x = f.x; p.y = f.y; if (dash) p.dashLeft = 0.18; game.step(dash ? 10 : 60);
    if (p.hp < hp === dash) return `dash ${dash}: hurt ${p.hp < hp}`;
  }
  return '';
});
test('the giant boss leaves no trail', () => {
  const { game, t, all } = duel(300, 0, 'blazefang', [], 'mountain'); all[0].x += 5000; const b = t.ev("spawnEnemy('blazefang', true)"), p = game.peek().player;
  b.x = p.x + 250; b.y = p.y; wind(b, 'leap', 0.05); until(game, () => b.mode === 'rest'); return fires(game).length ? 'it did' : '';
});
// ---- Cindermane, the Volcano boss: three skills you learn to read ----
// A quiet Volcano with the boss as the only enemy, dx, dy from you, nothing of yours hurting it.
function cinder(dx, dy) {
  const s = duel(dx, dy, 'emberkit', [], 'volcano'); s.t.enemies().length = 0;
  const e = s.t.spawnEnemy('blazefang', true); e.x = s.p.x + dx; e.y = s.p.y + dy; e.hp = e.maxHp = 1e6; e.lungeCd = 0;
  s.t.ev('boss = enemies[0]'); s.e = e; return s;
}
test('the Volcano boss is called Cindermane; the other maps keep their giant', () => {
  const v = load(); v.game.seed(1); v.game.start('emberkit', 'volcano'); v.game.skipToWave(4);
  const said = v.t.ev('banner.text'); if (!said.includes('Cindermane') || said.includes('Blazefang')) return `Volcano banner: ${said}`;
  const c = load(OPEN_SKY); c.game.seed(1); c.game.start('emberkit', 'mountain'); c.game.skipToWave(5);
  if (c.t.ev('bossRow(boss)') !== undefined) return 'the Mountain giant has a boss row';
  if (!c.t.ev('banner.text').includes('A giant')) return `Mountain banner: ${c.t.ev('banner.text')}`;
  return c.t.ev('attackRow(boss) === BOSS_LUNGE') ? '' : 'the Mountain giant lost its charge';
});
test('Cindermane never uses the same skill twice in a row, and no Cinder Quake above half health', () => {
  const { game, t, p, e } = cinder(120, 0), seen = [];
  while (seen.length < 60) {
    if (until(game, () => e.mode === 'windup', 600) >= 600) return `no skill after ${seen.length}`;
    seen.push(e.attack); Object.assign(e, { mode: 'chase', modeLeft: 0, lungeCd: 0, x: p.x + 120, y: p.y });
  }
  if (seen.some((k, i) => k === seen[i - 1])) return 'the same skill twice: ' + seen.join(' ');
  if (seen.includes('quake')) return 'a quake above half health';
  const n = k => seen.filter(x => x === k).length;
  return n('pounce') >= 20 && n('breath') >= 20 ? '' : `pounce ${n('pounce')}, breath ${n('breath')}`;
});
test('running away does not save you', () => {
  const { t, e } = cinder(280, 0);
  const speed = t.ev('walk(enemies[0], 280).speed'); if (!(speed >= 170)) return `walks ${speed} px/s at 280px`;
  e.last = 'pounce'; const can = t.ev('skillsFor(enemies[0], 320)');
  return JSON.stringify(can) === '["breath"]' ? '' : `may use ${JSON.stringify(can)}`;
});
// ---- Ember Pounce: it leaps to a circle on the ground ----
const pounce = (dx, dy = 0) => { const s = cinder(dx, dy); wind(s.e, 'pounce', 0.9); return s; }; // its warning has just begun
const landed = e => () => e.mode === 'rest';
// True when a body of radius r at (x, y) touches no solid tile (a hair of overlap from rounding is fine).
function openFloor(game, x, y, r) {
  for (let c = Math.floor((x - r) / 32); c <= Math.floor((x + r) / 32); c++) for (let q = Math.floor((y - r) / 32); q <= Math.floor((y + r) / 32); q++) {
    const nx = Math.max(c * 32, Math.min(x, c * 32 + 32)), ny = Math.max(q * 32, Math.min(y, q * 32 + 32));
    if (game.solidAt(c * 32 + 16, q * 32 + 16) && Math.hypot(x - nx, y - ny) < r - 0.01) return false;
  }
  return true;
}
test('Ember Pounce: circle first, follows you, then locks 0.7s before it lands', () => {
  const { game, p, e } = pounce(250), hp = p.hp; let still = 0, x = null, followed = 0, early = false;
  const n = until(game, () => {
    if (e.mode === 'rest') return true;
    if (p.hp < hp) { early = true; return true; }
    if (e.tx === x) still++; else { if (still) return true; followed++; x = e.tx; }
    p.x -= 1; return false; // you keep walking left
  }, 200);
  if (early) return 'hurt before it landed';
  if (e.mode !== 'rest') return `after ${n} frames: ${e.mode}, followed ${followed}, still ${still}`;
  if (followed < 30) return `followed you for only ${followed} frames`;
  return Math.abs((still + 1) / 60 - 0.7) <= 0.05 ? '' : `locked ${((still + 1) / 60).toFixed(2)}s before it landed`;
});
test('Ember Pounce hits inside its circle and misses outside it or while dashing', () => {
  for (const [off, dash, hurt] of [[90, false, true], [115, false, false], [0, true, false]]) {
    const { game, p, e } = pounce(250), hp = p.hp;
    until(game, () => e.mode === 'lunge' && e.modeLeft < 0.05); if (e.mode !== 'lunge') return 'it never leapt';
    p.x = e.tx; p.y = e.ty + off; if (dash) p.dashLeft = 0.18; // below the spot, so it doesn't come past you
    until(game, landed(e)); if (Math.hypot(e.x - e.tx, e.y - e.ty) > 1) return 'it landed somewhere else';
    if (p.hp < hp !== hurt) return `${off}px away, dash ${dash}: hurt ${p.hp < hp}`;
    if (hurt && Math.abs(hp - p.hp - e.dmg) > 0.5) return `took ${hp - p.hp}, not ${e.dmg}`;
  }
  return '';
});
test('you can walk out of Ember Pounce', () => {
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowDown']) {
    const { game, p, e } = pounce(0, 200), hp = p.hp, x = p.x, y = p.y; // it leaps from below
    if (key === 'ArrowDown') { e.x = p.x + 200; e.y = p.y; }
    until(game, () => e.modeLeft <= 0.3); game.press(key, true); until(game, landed(e));
    if (e.mode !== 'rest' || Math.hypot(e.x - x, e.y - y) > 1) return 'it did not land where you stood';
    if (p.hp < hp) return `walking ${key}: hit, ${away(p, e).toFixed(0)}px from the middle`;
  }
  return '';
});
test('it always lands on open floor', () => {
  const { game, t, p, e } = cinder(120, 0), spot = t.ev('landingSpot'), { w, h } = game.arenaSize(), start = { x: p.x, y: p.y };
  for (const [bx, by] of [[start.x, start.y], [800, 320], [250, 550], [1300, 550]]) { // the boss leaps from each side of the crater
    if (!openFloor(game, bx, by, 42)) return `test mistake: the boss can't stand at ${bx},${by}`;
    e.x = bx; e.y = by;
    for (let y = 16; y < h; y += 32) for (let x = 16; x < w; x += 32) if (!game.solidAt(x, y)) for (const [i, j] of [[0, 0], [15, 15], [-15, 15], [15, -15], [-15, -15]]) {
      if (!openFloor(game, x + i, y + j, p.r)) continue; // you can't stand there yourself
      const s = spot(e, x + i, y + j);
      if (Math.hypot(s.x - x - i, s.y - y - j) > 100) return `from ${bx},${by} to ${x + i},${y + j}: lands far away, at ${s.x.toFixed(0)},${s.y.toFixed(0)}`;
      if (!openFloor(game, s.x, s.y, e.r)) return `from ${bx},${by} to ${x + i},${y + j}: in a wall at ${s.x.toFixed(0)},${s.y.toFixed(0)}`;
    }
  }
  p.x = 32 + p.r; p.y = 550; e.x = p.x + 250; e.y = p.y; wind(e, 'pounce', 0.9); game.step(1); // you hug the left wall
  const warned = { x: e.tx, y: e.ty }; if (!openFloor(game, warned.x, warned.y, e.r)) return 'it warns about a spot inside a wall';
  until(game, landed(e)); return e.mode === 'rest' && Math.hypot(e.x - warned.x, e.y - warned.y) < 1 ? '' : 'it did not land where it warned';
});
test('nothing hits you while it is in the air', () => {
  const { game, p, e } = pounce(300), hp = p.hp; let nearest = 1e9;
  until(game, () => e.mode === 'lunge'); p.x = e.tx + 150; p.y = e.ty; // right under its flight, outside the circle
  until(game, () => { if (e.mode === 'lunge') nearest = Math.min(nearest, away(p, e)); return e.mode === 'rest'; });
  if (nearest > 20) return `it never flew over you (${nearest.toFixed(0)}px)`;
  return p.hp < hp ? 'hurt from the air' : '';
});
test('slowed by water it still lands in its circle', () => {
  const flight = slow => {
    const { game, t, e } = pounce(250); until(game, () => e.mode === 'lunge' && e.modeLeft <= 0.2);
    if (slow) { e.slowBy = 0.5; e.slowUntil = t.ev('time') + 9; }
    return { n: until(game, landed(e)), off: Math.hypot(e.x - e.tx, e.y - e.ty) };
  };
  const a = flight(false), b = flight(true);
  if (a.off > 1 || b.off > 1) return `landed ${a.off.toFixed(0)}px and, slowed, ${b.off.toFixed(0)}px from its spot`;
  return b.n >= a.n * 1.8 ? '' : `slowed ${b.n} frames, normal ${a.n}`;
});
test('a level-up card stops the skill', () => {
  const { game, t, e } = pounce(250); game.step(20); t.ev('openLevelUp()');
  if (game.peek().state !== 'LEVEL_UP') return 'no card opened';
  const left = e.modeLeft; game.step(60); return e.mode === 'windup' && e.modeLeft === left ? '' : `${left} became ${e.modeLeft}`;
});
test('after a rest Cindermane waits 2 to 3.5 seconds before the next skill', () => {
  const { game, t, e } = cinder(250, 0), [low, high] = t.ev('BOSSES.volcano.wait'); if (low !== 2 || high !== 3.5) return `the row says ${low} to ${high}`;
  const waits = []; for (let i = 0; i < 30; i++) { Object.assign(e, { mode: 'rest', attack: 'pounce', modeLeft: 0.01 }); game.step(1); waits.push(e.lungeCd); }
  if (waits.some(w => w < low || w > high)) return `waited ${waits.map(w => w.toFixed(1)).join(' ')}`;
  return Math.max(...waits) - Math.min(...waits) > 0.5 ? '' : 'always the same wait';
});
// ---- Furnace Breath: a cone of fire that sweeps across ----
// Its warning has just begun, on open floor in the north. You stand dist px to its right (face 1) or left (-1); the fire turns clockwise on screen (side 1) or back (-1).
function breath(dist, side = 1, face = 1) {
  const s = cinder(0, 0); s.e.x = 800; s.e.y = s.p.y = 250; s.p.x = 800 + face * dist; s.e.side = side;
  wind(s.e, 'breath', 1.1); s.beam = () => s.t.ev('beamAngle(enemies[0])'); return s;
}
const openGround = ({ t, p }) => { t.ev('arena = null'); p.lavaCd = 1e9; }; // no walls in the way, and lava doesn't burn: only the fire can hurt
const turnTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)); // from angle b to angle a the short way round
test('a slightly faster player cannot stay out of reach of its breath', () => {
  const s = cinder(-400, 0), { game, p, e } = s; openGround(s); e.last = 'pounce'; p.speed = 190; // one speed upgrade from the shop and one speed card
  game.press('ArrowRight', true); const n = until(game, () => e.mode === 'windup'); // it starts out of range and has to catch up
  return e.mode === 'windup' && e.attack === 'breath' ? '' : `no breath in ${n / 60}s, ${away(p, e).toFixed(0)}px behind you`;
});
test('Furnace Breath: 1.1s of warning, then the fire sweeps across in 1.8s', () => {
  for (const slow of [1, 0.5]) for (const side of [1, -1]) {
    const { game, t, p, e, beam } = breath(200, side), hp = p.hp; if (slow < 1) { e.slowBy = slow; e.slowUntil = t.ev('time') + 99; }
    const warned = until(game, () => e.mode !== 'windup' || p.hp < hp) / 60 * slow;
    if (p.hp < hp) return 'hurt during the warning'; if (Math.abs(warned - 1.1) > 0.04) return `${warned}s of warning`;
    const from = turnTo(beam(), e.lungeAng) * side; let to = from, back = false;
    const swept = until(game, () => { if (e.mode !== 'lunge') return true; const now = turnTo(beam(), e.lungeAng) * side; if (now < to) back = true; to = now; return false; }) / 60 * slow;
    if (back) return 'it turned back'; if (Math.abs(swept - 1.8) > 0.04) return `swept for ${swept}s`;
    if (Math.abs(from + 0.6) > 0.02 || Math.abs(to - 0.6) > 0.02) return `side ${side}: from ${from} to ${to}`;
  }
  return '';
});
test('which way the breath sweeps is drawn when its warning starts', () => {
  const { game, t, p, e } = cinder(250, 0), seen = new Set();
  for (let i = 0; i < 20; i++) {
    Object.assign(e, { mode: 'chase', lungeCd: 0, last: 'pounce', x: p.x + 250, y: p.y }); game.step(1); if (e.attack !== 'breath') return e.attack;
    const side = e.side; seen.add(side); until(game, () => e.mode === 'rest'); if (e.side !== side) return 'it changed its mind';
  }
  return seen.has(1) && seen.has(-1) && seen.size === 2 ? '' : `sides: ${[...seen]}`;
});
test('Furnace Breath hits inside the fire only', () => {
  for (const face of [1, -1]) { // to the left, angles jump from pi to -pi
    for (const [off, dash, hurt] of [[0, false, true], [0.3, false, true], [-0.3, false, true], [0.4, false, false], [-0.4, false, false], [0, true, false]]) { // you move along with the fire
      const s = breath(200, 1, face), { game, p, e, beam } = s; openGround(s); let frames = 0, hits = 0, took = 0; until(game, () => e.mode === 'lunge');
      while (e.mode === 'lunge') { const a = beam() + off; p.x = e.x + Math.cos(a) * 200; p.y = e.y + Math.sin(a) * 200; if (dash) p.dashLeft = 0.18; p.hurtCd = e.hits = 0; const was = p.hp; game.step(1); if (e.mode === 'lunge') frames++; if (p.hp < was) { hits++; took = was - p.hp; } }
      if (frames < 100 || hits !== (hurt ? frames : 0)) return `facing ${face}, ${off} rad beside it, dash ${dash}: hit in ${hits} of ${frames} frames`;
      if (hurt && Math.abs(took - e.dmg / 2) > 0.5) return `took ${took}, not half of ${e.dmg}`;
    }
    for (const [d, hurt] of [[335, true], [350, false]]) { // you stand still and it comes past
      const s = breath(d, 1, face), { game, p, e } = s, hp = p.hp; openGround(s); until(game, landed(e)); if (p.hp < hp !== hurt) return `facing ${face}, at ${d}px: hurt ${p.hp < hp}`;
    }
  }
  return '';
});
test('one Furnace Breath hits you at most 3 times, also when water slows the boss', () => {
  const wrong = [];
  for (const slow of [1, 0.5, 0.15]) for (const move of [false, true]) { // you stand still, or you stay in the middle of the fire all the way
    const s = breath(200), { game, t, p, e, beam } = s; openGround(s); p.hp = 1e6; if (slow < 1) { e.slowBy = slow; e.slowUntil = t.ev('time') + 99; }
    for (const nth of ['first', 'next']) { // the count starts again for the next breath
      wind(e, 'breath', 0.1); p.x = e.x + 200; p.y = e.y; until(game, () => e.mode === 'lunge'); let hits = 0;
      while (e.mode === 'lunge') { if (move) { p.x = e.x + Math.cos(beam()) * 200; p.y = e.y + Math.sin(beam()) * 200; } const was = p.hp; game.step(1); if (p.hp < was) hits++; }
      if (move ? hits !== 3 : hits < 1 || hits > 3) wrong.push(`boss at ${slow} speed, you ${move ? 'move along' : 'stand still'}, ${nth} breath: ${hits} hits`);
    }
  }
  return wrong.join('; ');
});
test('you can get away from Furnace Breath', () => {
  for (const face of [1, -1]) for (const side of [1, -1]) for (const [d, key] of [[100, side * face > 0 ? 'ArrowDown' : 'ArrowUp'], [260, face > 0 ? 'ArrowRight' : 'ArrowLeft']]) { // round it, the way the fire turns; or straight back
    const s = breath(d, side, face), { game, p, e } = s, hp = p.hp; openGround(s); until(game, () => e.modeLeft <= 0.45); // you start when the aim locks
    game.press(key, true); until(game, landed(e));
    if (e.mode !== 'rest') return 'it never finished'; if (p.hp < hp) return `from ${d}px, facing ${face}, side ${side}: hit`;
  }
  return '';
});
test('a wall stops the fire', () => {
  const behind = y => { // you, 240px away; at y = 208 a rock spire stands between
    const { game, t, p, e } = breath(240); e.x = 500; p.x = 740; e.y = p.y = y; const hp = p.hp; until(game, () => e.mode === 'lunge');
    const reach = t.ev('fireReach(enemies[0], 0)'); until(game, landed(e)); return { reach, hurt: p.hp < hp };
  };
  const open = behind(144), wall = behind(208);
  if (!open.hurt || open.reach !== 330) return `without a wall: hurt ${open.hurt}, reach ${open.reach}`;
  return !wall.hurt && Math.abs(wall.reach - 108) < 0.01 ? '' : `behind a wall: hurt ${wall.hurt}, reach ${wall.reach}`;
});
test('fireReach stops at the first wall in every direction, and lava does not stop it', () => {
  const { game, t, e } = breath(200), reach = t.ev('fireReach'); let lava = 0, walls = 0;
  for (const [x, y] of [[800, 250], [300, 200], [74, 550], [1300, 800], [1526, 1014]]) for (let k = 0; k < 64; k++) { // 64 ways, straight along the tiles too
    e.x = x; e.y = y; const a = k / 32 * Math.PI, far = reach(e, a), ux = Math.cos(a), uy = Math.sin(a), got = `from ${x},${y} at ${a.toFixed(2)}: ${far}`;
    if (!(far > 0 && far <= 330)) return got;
    for (let d = 0; d < far - 0.01; d += 1) { if (game.solidAt(x + ux * d, y + uy * d)) return got + `, through a wall at ${d}`; if (game.inLava(x + ux * d, y + uy * d)) lava++; }
    if (far < 330) { walls++; if (!game.solidAt(x + ux * (far + 0.01), y + uy * (far + 0.01))) return got + ', but no wall there'; }
  }
  if (!lava || !walls) return 'test mistake: no lava or no walls in the way';
  t.ev('arena = null'); return reach(e, 1) === 330 ? '' : 'wrong on a map without walls';
});
test('beating it in the middle of its breath', () => {
  const { game, t, e } = breath(200); until(game, () => e.mode === 'lunge'); game.step(40); if (e.mode !== 'lunge') return e.mode;
  e.hp = 0; game.step(1); if (game.peek().state !== 'PLAYING' || t.ev('foeShots.length + hazards.length')) return 'the breath goes on after its death';
  game.start('emberkit', 'volcano'); const g = game.peek(), left = [g.hazards.length, g.foeShots.length, g.enemies.length, t.ev('effects.length')];
  return left.some(Boolean) || g.boss ? `left over: ${left}` : '';
});
test('running straight down on a wide screen does not save you either', () => {
  for (const speed of [170, 190]) { // plain, and with one speed upgrade from the shop plus one speed card
    const s = cinder(0, -400), { game, t, p, e } = s; openGround(s); t.ev('innerWidth = 1366; innerHeight = 650; resize()');
    e.last = 'pounce'; p.speed = speed; game.press('ArrowDown', true); until(game, () => e.mode === 'windup'); // it may only start a skill on or close to your screen
    if (e.mode !== 'windup' || e.attack !== 'breath') return `at ${speed} px/s: no breath in 10s, ${away(p, e).toFixed(0)}px behind you`;
  }
  return '';
});
test('a very wide window does not save you either', () => {
  const s = cinder(0, -400), { game, t, p, e } = s; openGround(s); t.ev('innerWidth = 2560; innerHeight = 950; resize()');
  e.last = 'pounce'; p.speed = 170; game.press('ArrowDown', true); until(game, () => e.mode === 'windup'); // it stays just above your screen: you see its warning on the ground, not its body
  return e.mode === 'windup' && e.attack === 'breath' ? '' : `no breath in 10s, ${away(p, e).toFixed(0)}px behind you`;
});
// ---- Half health: it roars once, gets faster, and may use Cinder Quake ----
const halfHealth = e => { e.hp = e.maxHp * 0.49; };
test('at half health it roars once, then may use Cinder Quake', () => {
  const { game, t, p, e } = cinder(120, 0), hp = p.hp, can = () => t.ev('skillsFor(enemies[0], 120)').join(); game.step(1); // the first skill has begun
  const last = e.last; Object.assign(e, { mode: 'chase', lungeCd: 0 }); if (!last || can().includes('quake')) return `before: last ${last}, may use ${can()}`;
  halfHealth(e); game.step(1); if (e.mode !== 'roar' || !e.raged) return `${e.mode}, raged ${e.raged}`;
  const x = e.x, y = e.y, n = 1 + until(game, () => e.mode !== 'roar');
  if (Math.abs(n / 60 - 1) > 0.04) return `roared for ${n / 60}s`; if (e.x !== x || e.y !== y) return 'it moved'; if (p.hp < hp) return 'the roar hurt';
  if (e.last !== last || can().includes(last) || !can().includes('quake')) return `after: last ${e.last}, was ${last}, may use ${can()}`;
  const seen = [last]; let roars = 0;
  while (seen.length <= 40) {
    if (until(game, () => { if (e.mode === 'roar') roars++; return e.mode === 'windup'; }) >= 600) return `no skill after ${seen.length - 1}`;
    seen.push(e.attack); Object.assign(e, { mode: 'chase', modeLeft: 0, lungeCd: 0, x: p.x + 120, y: p.y });
  }
  if (roars) return 'it roared again'; if (seen.some((k, i) => k === seen[i - 1])) return 'the same skill twice: ' + seen.join(' ');
  return seen.includes('quake') ? '' : 'no quake in 40 skills';
});
test('Cinder Quake can start 235 px away, where it follows a walking player, but only after half health', () => {
  for (const raged of [false, true]) {
    const { game, p, e } = cinder(235, 0), seen = []; e.raged = raged;
    while (seen.length < 40) {
      if (until(game, () => e.mode === 'windup', 600) >= 600) return `raged ${raged}: no skill after ${seen.length}`;
      seen.push(e.attack); Object.assign(e, { mode: 'chase', modeLeft: 0, lungeCd: 0, x: p.x + 235, y: p.y });
    }
    if (seen.includes('quake') !== raged) return `raged ${raged}: ${seen.filter(k => k === 'quake').length} quakes in 40 skills`;
  }
  return '';
});
test('half health in the middle of a skill', () => {
  const { game, p, e } = pounce(250), hp = p.hp, modes = [e.mode]; game.step(10); halfHealth(e);
  until(game, () => { if (e.mode !== modes[modes.length - 1]) modes.push(e.mode); return e.mode === 'roar'; });
  if (modes.join(' ') !== 'windup lunge rest chase roar') return modes.join(' ');
  return p.hp < hp ? '' : 'the pounce did not land on you';
});
test('after half health its pauses are 25% shorter', () => {
  const average = raged => {
    const { game, e } = cinder(250, 0); e.raged = raged; let sum = 0;
    for (let i = 0; i < 200; i++) { Object.assign(e, { mode: 'rest', attack: 'pounce', modeLeft: 0.01 }); game.step(1); sum += e.lungeCd; }
    return sum / 200;
  };
  const ratio = average(true) / average(false); return Math.abs(ratio / 0.75 - 1) <= 0.05 ? '' : `${ratio.toFixed(2)} times as long`;
});
// ---- Cinder Quake: everything close to it ----
const quake = (dx, dy = 0) => { const s = cinder(dx, dy); s.e.raged = true; wind(s.e, 'quake', 1.2); openGround(s); return s; }; // its warning has just begun
test('Cinder Quake: 1.2s of warning, one hit within 190 px', () => {
  for (const [d, dash, hurt] of [[180, false, true], [210, false, false], [180, true, false]]) {
    const { game, p, e } = quake(d), hp = p.hp; let early = false;
    const n = until(game, () => { if (e.mode !== 'windup') return true; if (p.hp < hp) early = true; if (dash && e.modeLeft < 0.05) p.dashLeft = 0.18; return false; });
    if (early) return 'hurt during the warning'; if (Math.abs(n / 60 - 1.2) > 0.04) return `${n / 60}s of warning`; if (e.mode !== 'rest') return e.mode;
    if (p.hp < hp !== hurt) return `at ${d}px, dash ${dash}: hurt ${p.hp < hp}`;
    if (hurt && Math.abs(hp - p.hp - e.dmg * 1.1) > 0.5) return `took ${hp - p.hp}, not 1.1 times ${e.dmg}`;
    const after = p.hp; until(game, () => { p.hurtCd = 0; return e.mode !== 'rest'; }); if (p.hp < after) return `at ${d}px, dash ${dash}: hit after the quake`; // hurtCd = 0: nothing hides a second hit
  }
  return '';
});
test('you can walk out of Cinder Quake', () => {
  for (const [dx, dy, key] of [[56, 0, 'ArrowLeft'], [-56, 0, 'ArrowRight'], [0, -56, 'ArrowDown']]) { // it touches you, and you walk away from it
    const { game, p, e } = quake(dx, dy), hp = p.hp; game.press(key, true); until(game, landed(e));
    if (e.mode !== 'rest') return 'it never came'; if (p.hp < hp) return `${key}: hit, ${away(p, e).toFixed(0)}px away`;
  }
  return '';
});
test('the roar and Cinder Quake can be drawn', () => {
  const s = cinder(120, 0), { game, t, p, e } = s, seen = new Set(); openGround(s); strictScreen(t); halfHealth(e); // the fake screen can't paint the lava map
  const show = frames => { for (let i = 0; i < frames; i++) { game.step(1); t.ev('draw')(); seen.add(e.mode); } };
  show(70); e.x = p.x + 120; e.y = p.y; wind(e, 'quake', 1.2); show(100);
  return ['roar', 'windup', 'rest'].every(m => seen.has(m)) ? '' : `saw only ${[...seen]}`;
});
// ---- Its pictures: 8 sides, a pose for every skill, and warnings as big as what hits ----
const POSES = { idle: [6, 7], stalk: [8, 9], run: [6, 14], crouch: [4, 8], leap: [3, 10], land: [3, 9], inhale: [3, 6], breath: [4, 12], rage: [7, 8] };
const SIDES = [[-3, 3, 1], [-2, 4, 0], [-1, 3, 0], [0, 2, 0], [1, 1, 0], [2, 0, 0], [3, 1, 1], [4, 2, 1]]; // 45-degree step, row in the sheet, mirrored
// The fake screen loads no pictures, so stand-ins of the right size take their place; __drawn gets [picture, x, y, width, height in the sheet].
function sheets({ t }) {
  for (const m in POSES) t.ev(`SPRITES['boss/cindermane_${m}'] = { sheet: '${m}', width: ${POSES[m][0] * 192}, height: 960 }`);
  t.ev("SPRITES.blazefang = { sheet: 'blazefang', width: 32, height: 32 }"); t.ev('globalThis.__drawn = []; ctx.drawImage = (img, ...a) => { if (img.sheet) __drawn.push([img.sheet, ...a.slice(0, 4)]); }');
  return () => t.ev('__drawn.splice(0)');
}
test('the pictures of Cindermane are all there and as big as the game thinks', () => {
  const { t } = load(); if (JSON.stringify(t.ev('POSES')) !== JSON.stringify(POSES)) return 'other frames or speeds: ' + JSON.stringify(t.ev('POSES'));
  for (const m in POSES) { const b = fs.readFileSync(path.join(root, `sprites/boss/cindermane_${m}.png`)), w = b.readUInt32BE(16), h = b.readUInt32BE(20); if (w !== POSES[m][0] * 192 || h !== 960) return `${m}: ${w}x${h}`; }
  return '';
});
test('it faces you', () => {
  for (const [k, row, flip] of SIDES) {
    const a = k * Math.PI / 4, { game, t, p, e } = cinder(-Math.cos(a) * 200, -Math.sin(a) * 200), faced = () => t.ev('faceRow(enemies[0].face)').map(Number).join(), want = `${row},${flip}`;
    e.lungeCd = 9; game.step(1); if (faced() !== want) return `walking, you at step ${k}: ${faced()}, not ${want}`;
    e.x = p.x - Math.cos(a) * 200; e.y = p.y - Math.sin(a) * 200; wind(e, 'breath', 1); game.step(1); if (faced() !== want) return `warning, you at step ${k}: ${faced()}, not ${want}`;
  }
  return '';
});
test('during an attack it looks where the attack goes, not at you', () => {
  const s = pounce(-250), { game, t, p, e } = s; openGround(s); until(game, () => e.mode === 'lunge'); p.x = e.x - 200; game.step(2);
  if (t.ev('faceRow(enemies[0].face)')[0] !== 2 || Math.abs(e.face) > 0.01) return `pounce to the right, but it looks at ${e.face}`;
  const b = breath(200), looks = new Set(); until(b.game, () => b.e.mode === 'lunge'); b.p.x = b.e.x - 200;
  until(b.game, () => { if (b.e.mode !== 'lunge') return true; if (Math.abs(turnTo(b.beam(), b.e.face)) > 0.01) looks.add('beside the fire'); return false; });
  return looks.size ? 'it does not look along its fire' : '';
});
test('its feet move with the ground: the steps follow how far it walked', () => {
  const s = cinder(-250, 0), { game, t, e } = s; openGround(s); e.lungeCd = 99;
  const x = e.x; game.step(30); if (Math.abs(e.walked - (e.x - x)) > 0.01) return `walked ${e.walked}, moved ${e.x - x}`;
  const pose = (pace, walked) => { Object.assign(e, { pace, walked }); return t.ev('bossPose(enemies[0])').join(); };
  const got = [pose(0, 50), pose(60, 6), pose(60, 7), pose(60, 56), pose(100, 0), pose(101, 12), pose(101, 13), pose(101, 75)].join(' ').replace(/idle,\d/, 'idle');
  if (got !== 'idle stalk,0 stalk,1 stalk,0 stalk,0 run,0 run,1 run,0') return got;
  const was = e.walked, q = pounce(250); until(q.game, landed(q.e)); return e.walked === was && q.e.walked === 0 ? '' : 'a leap counted as walking';
});
test('each warning pose runs once, and Cinder Quake keeps it up on its hind legs until it hits', () => {
  for (const [make, sheet, last] of [[() => pounce(250), 'crouch', 3], [() => breath(200), 'inhale', 2], [() => quake(100), 'rage', 3]]) {
    const { game, t, e } = make(), seen = []; until(game, () => { if (e.mode !== 'windup') return true; const [m, f] = t.ev('bossPose(enemies[0])'); if (m !== sheet) seen.push(m); else if (f !== seen[seen.length - 1]) seen.push(f); return false; });
    if (seen.join() !== Array.from({ length: last + 1 }, (_, i) => i).join()) return `${sheet}: ${seen}`;
    if (sheet === 'rage' && t.ev('bossPose(enemies[0])').join() !== 'rage,4') return `its paws come down late: ${t.ev('bossPose(enemies[0])')}`;
  }
  return '';
});
test('every pose of Cindermane can be drawn', () => {
  const seen = new Set(); let bad = '';
  for (const [k] of SIDES) {
    const a = k * Math.PI / 4, s = cinder(-Math.cos(a) * 150, -Math.sin(a) * 150), { game, t, p, e } = s, drawn = sheets(s); strictScreen(t);
    const look = () => { // in the arena with its lava light, then the whole screen (the fake one can't paint the lava map)
      const was = JSON.stringify(e); t.ev('if (enemies[0].mode === "windup" || enemies[0].mode === "lunge") drawWarning(enemies[0]); drawEnemy(enemies[0])'); if (JSON.stringify(e) !== was) bad = `drawing changed it during ${e.mode}`;
      t.ev('{ const was = arena; arena = null; draw(); arena = was; }');
      for (const [m, x, y, w, h] of drawn()) { seen.add(m); if (!POSES[m]) bad = `drew ${m}`; else if (w !== 192 || h !== 192 || !(x >= 0 && x < POSES[m][0] * 192 && x % 192 === 0) || !(y >= 0 && y < 960 && y % 192 === 0)) bad = `${m} at ${x},${y}`; }
    };
    const back = () => { e.x = p.x - Math.cos(a) * 150; e.y = p.y - Math.sin(a) * 150; };
    e.lungeCd = 99; game.step(1); e.pace = 0; look(); for (const pace of [60, 200]) for (let i = 0; i < 20; i++) { e.pace = pace; e.walked += 5; look(); }
    for (const [attack, left] of [['pounce', 0.9], ['breath', 1.1], ['quake', 1.2]]) {
      back(); wind(e, attack, left); until(game, () => { look(); e.flash = game.peek().time % 0.4 < 0.1 ? 0.1 : 0; return e.mode === 'chase'; }); if (e.mode !== 'chase') return `${attack} never ended`;
    }
    back(); e.lungeCd = 99; e.hp = e.maxHp * 0.4; game.step(1); if (e.mode !== 'roar') return e.mode; until(game, () => { look(); return e.mode !== 'roar'; });
    e.hp = 0; t.ev("deathLook(enemies[0], { vx: 1, vy: 0 }); globalThis.__ghost = effects.find(f => f.ghost); enemies = []"); drawn(); t.ev('arena = null; draw()');
    if (!t.ev('__ghost.pic') || !t.ev('__ghost.pic.img.sheet')) return 'the dying shape is not its own picture';
    if (bad) return `you at step ${k}: ${bad}`;
  }
  const missing = Object.keys(POSES).filter(m => !seen.has(m)); return missing.length ? `never drawn: ${missing}` : '';
});
test('without its pictures the old Blazefang is drawn', () => {
  const s = cinder(150, 0), { game, t, e } = s, drawn = sheets(s); openGround(s); strictScreen(t); for (const m in POSES) t.ev(`delete SPRITES['boss/cindermane_${m}']`);
  for (const attack of ['pounce', 'breath', 'quake']) { wind(e, attack, 0.3); until(game, () => { t.ev('draw()'); return e.mode === 'chase'; }); }
  const got = new Set(drawn().map(d => d[0])); t.ev('deathLook(enemies[0], { vx: 1, vy: 0 }); draw()');
  return got.size === 1 && got.has('blazefang') ? '' : `drew ${[...got]}`;
});
test('its picture stays until all of it has left the screen', () => {
  const s = cinder(0, 0), { game, t, p, e } = s, drawn = sheets(s); openGround(s); strictScreen(t); e.lungeCd = 99; game.step(1);
  for (const [dx, dy, shown] of [[-400 - 130, 0, true], [0, 300 + 180, true], [0, 300 + 400, false], [-400 - 400, 0, false]]) { // the test window is 800x600
    e.x = p.x + dx; e.y = p.y + dy; drawn(); t.ev('draw()'); if (drawn().length > 0 !== shown) return `at ${dx},${dy}: drawn ${!shown}`;
  }
  return '';
});
// What a warning paints: circles as [x, y, r], and filled shapes as lists of corner points.
function painted({ t }) {
  t.ev(`{ globalThis.__arcs = []; globalThis.__fills = []; let path = []; ctx.beginPath = () => { path = []; }; ctx.moveTo = ctx.lineTo = (x, y) => path.push([x, y]);
    ctx.arc = (x, y, r) => __arcs.push([x, y, r]); ctx.fill = () => { if (path.length > 2) __fills.push(path); }; }`);
  return () => { t.ev('__arcs.length = __fills.length = 0; drawWarning(enemies[0])'); return { arcs: t.ev('__arcs'), fills: t.ev('__fills') }; };
}
test('the circles of Ember Pounce and Cinder Quake are drawn where they hit, at their true size', () => {
  const s = pounce(250), { game, p, e } = s, paint = painted(s); let seen = 0, wrong = ''; game.step(1);
  until(game, () => { if (e.mode === 'rest') return true; const { arcs } = paint(), big = Math.max(...arcs.map(a => a[2])); seen++; if (big !== 95 || arcs.some(a => a[0] !== e.tx || a[1] !== e.ty)) wrong = `pounce, ${e.mode}: ${arcs}`; p.y += 1; return false; });
  if (wrong) return wrong; if (seen < 70) return `its circle was there for ${seen} frames only`; // until it lands
  const q = quake(100), arcs = (q.game.step(30), painted(q)().arcs);
  return Math.max(...arcs.map(a => a[2])) === 190 && arcs.every(a => a[0] === q.e.x && a[1] === q.e.y) ? '' : `quake: ${arcs}`;
});
test('the warning of Furnace Breath shows all the fire will reach, brighter where it starts', () => {
  for (const [y, side] of [[144, 1], [208, 1], [208, -1]]) { // at y = 208 a rock spire stands in the way
    const s = breath(240, side), { game, t, p, e } = s; e.x = 500; p.x = 740; e.y = p.y = y; game.step(30);
    let calls = 0; t.ev('{ const real = fireReach; globalThis.__calls = 0; fireReach = (e, a) => { __calls++; return real(e, a); }; }'); const paint = painted(s), { fills } = paint(); calls = t.ev('__calls');
    if (calls > 64) return `looked for walls ${calls} times for one picture`;
    const fan = fills[0]?.slice(1), at = ([x, q]) => turnTo(Math.atan2(q - e.y, x - e.x), e.lungeAng) * side; if (!fan) return 'no fan';
    const [first, last] = [at(fan[0]), at(fan[fan.length - 1])]; if (Math.abs(first + 0.9) > 0.01 || Math.abs(last - 0.9) > 0.01) return `side ${side}: the fan goes from ${first} to ${last}`;
    for (const c of fan) { const far = t.ev('fireReach')(e, Math.atan2(c[1] - e.y, c[0] - e.x)), d = Math.hypot(c[0] - e.x, c[1] - e.y); if (Math.abs(d - far) > 0.5) return `drawn to ${d}, the fire gets to ${far}`; }
    const layers = a => fills.filter(f => f.slice(1).some(c => Math.abs(at(c) - a) < 0.03)).length; // how many shapes lie on top of each other there
    if (layers(-0.8) <= layers(0.8)) return `side ${side}: ${layers(-0.8)} layers where it starts, ${layers(0.8)} where it ends`;
  }
  return '';
});
// ---- Its fire, light and sound ----
test('every boss skill has a 3D look', () => {
  const { t } = load();
  for (const id of ['pounce_hit', 'breath', 'quake_hit']) { if (!t.looks[id]) return 'no look for ' + id; for (const k of [0, 0.5, 1]) t.looks[id]({ x: 0, y: 0, a: 1, t: k, k, R: 95, r: 20, long: 30, s: 3 }); }
  return '';
});
test('the flames are where the fire hits', () => {
  const SPARE = 12; // beside a wall a ball may stick out this many px: as much as your own radius
  for (const [y, face, side] of [[144, 1, 1], [144, -1, 1], [208, 1, -1]]) { // at y = 208 a rock spire stands in the way
    const s = breath(240, side, face), { game, t, p, e, beam } = s; e.x = 620 - face * 120; p.x = e.x + face * 240; e.y = p.y = y; const puffs = () => t.ev('breathPuffs(enemies[0])');
    game.step(5); if (puffs().length) return 'flames during the warning'; until(game, () => e.mode === 'lunge');
    t.ev('{ const real = fireReach; globalThis.__calls = 0; fireReach = (e, a) => { __calls++; return real(e, a); }; }'); let front = 0, frames = 0;
    while (e.mode === 'lunge') {
      const was = JSON.stringify(e); t.ev('__calls = 0'); const all = puffs(), calls = t.ev('__calls'); frames++;
      if (JSON.stringify(e) !== was) return 'drawing changed the boss'; if (calls > 13) return `looked for walls ${calls} times`; if (all.length < 5 || all.length > 44) return `${all.length} flames`;
      for (const f of all) {
        const a = Math.atan2(f.y - e.y, f.x - e.x), d = Math.hypot(f.x - e.x, f.y - e.y); front = Math.max(front, d + f.long);
        if (Math.abs(turnTo(a, beam())) > 0.3) return `a flame ${turnTo(a, beam())} rad beside the middle`;
        if (d >= t.ev('fireReach')(e, a)) return `a flame ${d}px away, behind the wall`; if (!(f.k >= 0 && f.k <= 1)) return `k = ${f.k}`;
        const over = d + f.long - t.ev('fireReach')(e, a); if (over > 1) return `the front of a flame is ${over}px past the reach or the wall`;
        const wide = Math.abs(turnTo(a, beam())) + Math.asin(f.r / d) - 0.3; if (wide * d > 1) return `the side of a flame is ${wide * d}px outside the fan`;
        for (let i = 0; i < 12 && f.r > SPARE; i++) { // round its outline, SPARE px inside it: long = half its length, r = half its width
          const along = d + Math.cos(i * Math.PI / 6) * (f.long - SPARE), aside = Math.sin(i * Math.PI / 6) * (f.r - SPARE), b = a + Math.atan2(aside, along);
          if (Math.hypot(along, aside) > t.ev('fireReach')(e, b)) return `the side of a flame (r ${f.r}, ${d}px away) is in or behind a wall`;
        }
      }
      game.step(1);
    }
    if (frames < 100 || front < 320) return `${frames} frames, flames up to ${front}px`; if (puffs().length) return 'flames after the fire';
  }
  return '';
});
test('the flames start at its mouth, whichever way it looks', () => {
  for (const [k, row] of SIDES) {
    const s = breath(200), { game, t, e } = s; openGround(s); until(game, () => e.mode === 'lunge'); e.modeLeft = 0.9; e.lungeAng = e.face = k * Math.PI / 4;
    const mouth = t.ev('bossMouth(enemies[0])'), off = turnTo(Math.atan2(mouth.y - e.y, mouth.x - e.x), e.face); if (Math.abs(off) > 0.6 /* its head is drawn lower than its middle when it looks up sideways: 0.56 there */) return `row ${row}: the mouth is ${off} rad beside where it looks`;
    let near = 1e9; for (let i = 0; i < 30; i++) { t.ev('time += 1 / 60'); for (const f of t.ev('breathPuffs(enemies[0])')) near = Math.min(near, Math.hypot(f.x + f.dx - mouth.x, f.y + f.dy - mouth.y)); }
    if (near > 25) return `row ${row}: the nearest flame starts ${near}px from its mouth`;
  }
  return '';
});
test('without 3D its hits and its fire are drawn as pictures', () => {
  for (const [make, want] of [[() => pounce(100), 'meteors_hit'], [() => quake(100), 'meteors_hit'], [() => breath(200), 'flamethrower']]) {
    const s = make(), { game, t, e } = s, seen = new Set(); openGround(s); strictScreen(t); t.ev('globalThis.__fx = []; globalThis.__big = 0; drawFx = (id, frame, x, y, size, ang, hit) => { __fx.push(hit ? id + "_hit" : id); if (id === "flamethrower") __big = Math.max(__big, size); return true; }');
    until(game, () => { t.ev('draw()'); for (const id of t.ev('__fx.splice(0)')) seen.add(id); return e.mode === 'chase'; });
    if (!seen.has(want)) return `no ${want}, only ${[...seen]}`;
    if (t.ev('__big') > 72) return `a flame picture is ${t.ev('__big')}px wide, a ball only 56`; // 8px more on each side at most
  }
  return '';
});
test('it roars when it appears, and every skill has its sound once', () => {
  const heard = t => t.ev('__heard.splice(0)').join(), listen = t => t.ev('globalThis.__heard = []; sfx = id => { __heard.push(id); }');
  const v = load(); listen(v.t); v.game.seed(1); v.game.start('emberkit', 'volcano'); v.game.skipToWave(4); if (heard(v.t).split(',').filter(x => x === 'growl').length !== 1) return 'no growl when it appears';
  for (const [make, want] of [[() => pounce(-300), 'meteors'], [() => breath(-200), 'flamethrower'], [() => quake(300), 'earthquake']]) { // far enough away, or moved away, so nothing hits you
    const s = make(), { game, t, p, e } = s; openGround(s); listen(t); until(game, () => { p.dashLeft = 1; return e.mode === 'rest'; }); const got = heard(t); if (got !== want) return `heard ${got}, not ${want}`;
  }
  const { game, t, e } = cinder(120, 0); listen(t); game.step(1); if (heard(t) !== 'growl') return 'no growl at the warning';
  Object.assign(e, { mode: 'chase', lungeCd: 9 }); halfHealth(e); game.step(1); return heard(t) === 'growl' ? '' : 'no growl at half health';
});
test('a hit flashes it white, and after half health it glows red', () => {
  const look = (flash, raged) => { // how often the one-colour copy is drawn, and the colours of the glows
    const s = cinder(120, 0), { t, e } = s; sheets(s); openGround(s); strictScreen(t); Object.assign(e, { flash, raged });
    t.ev('globalThis.__copies = 0; globalThis.__glows = []; ctx.drawImage = img => { if (img === spare) __copies++; }; glowAt = (x, y, r, color) => { __glows.push(color); }; drawBoss(enemies[0])');
    return [t.ev('__copies'), t.ev('__glows').length];
  };
  const got = [look(0, false), look(0.1, false), look(0, true), look(0.1, true)].join(' '); return got === '0,0 1,0 1,1 1,1' ? '' : got; // both: only the white copy, no red one over it
});
test('you still see yourself in its fire', () => {
  for (const make of [() => pounce(100), () => quake(100), () => breath(200)]) {
    const s = make(), { game, t, e } = s; openGround(s); strictScreen(t); until(game, () => e.attack === 'breath' ? e.mode === 'lunge' : e.mode === 'rest');
    t.ev("globalThis.__order = []; drawPlayer = () => { __order.push('you'); }; fx3d.collect = () => true; fx3d.paint = (c, layer) => { __order.push(layer); }; draw()");
    if (t.ev('__order').pop() !== 'you') return `${e.attack}: the 3D fire is painted over you`;
  }
  return '';
});
test('you are drawn in front of it when you stand in front of its feet', () => {
  for (const [dy, front] of [[8, false], [12, true], [20, true]]) { // its feet are 25px below its middle, yours 16px below yours
    const s = cinder(0, 0), { t, p, e } = s; openGround(s); strictScreen(t); p.y = e.y + dy;
    t.ev('globalThis.__order = []; drawPlayer = () => { __order.push("you"); }; drawEnemy = () => { __order.push("boss"); }; draw()');
    const got = t.ev('__order').slice(0, 2).join(' '); if (got !== (front ? 'boss you' : 'you boss')) return `${dy}px below its middle: ${got}`;
  }
  return '';
});
// ---- The sharks of the Sea ----
// A quiet Sea: open deep water everywhere except planks, rocks and walls, one shark 200px from `prey` ('you' or a species id). With a monster as prey you stand on planks.
function beach(stage = 1, prey = 'you', real = false) {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'sea'); if (stage > 1) game.skipToWave(stage);
  const s = game.peek(), p = s.player; t.noSpawns(); t.enemies().length = 0; s.team.length = 0; p.level = 999; p.hp = p.maxHp = 1e4;
  t.ev(`tide = TIDE[wave]; seaHeight(arena, 0, 0); ${real ? '' : 'arena.heights.f.fill(0);'}`);
  const A = t.arena(), tiles = A.grid.flatMap((row, r) => [...row].map((ch, c) => ({ ch, x: (c + 0.5) * 32, y: (r + 0.5) * 32 })));
  const hard = tiles.filter(q => '#GXSRP='.includes(q.ch)), room = q => Math.min(...hard.map(h => Math.hypot(h.x - q.x, h.y - q.y)));
  const open = tiles.filter(q => !'#GXSRP='.includes(q.ch)).sort((a, b) => room(b) - room(a))[0], plank = tiles.find(q => q.ch === '=' && Math.hypot(q.x - open.x, q.y - open.y) > 700);
  const out = { game, t, p, open, plank, sharks: () => t.ev('sharks') };
  out.monster = (id, dx = 0, dy = 0, boss = false) => { const e = t.spawnEnemy(id, boss); e.x = open.x + dx; e.y = open.y + dy; e.hp = e.maxHp = 1000; e.speed = 0; e.lungeCd = 1e9; e.born = -100; return e; };
  if (real) return out;
  const you = prey === 'you', at = you ? open : plank; p.x = at.x; p.y = at.y;
  out.e = you ? p : out.monster(prey);
  out.one = (dx = 200, dy = 0) => { const list = out.sharks(); list.length = 1; const k = list[0]; Object.assign(k, { x: open.x + dx, y: open.y + 20 + dy, a: Math.PI, state: 'patrol', prey: null, t: 0, rest: 0 }); return k; };
  out.shark = out.one();
  return out;
}
const warned = (b, left = 1) => { const n = until(b.game, () => b.shark.state === 'warn'); if (n >= 600) throw new Error('the shark never warned'); b.game.step(Math.round((1 - left) * 60)); }; // run until `left` seconds before the bite

test('a shark warns for a full second, then bites once', () => {
  const b = beach(), hp = b.p.hp; warned(b); const n = until(b.game, () => b.p.hp < hp);
  if (Math.abs(n - 60) > 1) return `bitten ${n} frames after the warning`;
  if (b.p.hp !== hp - 20) return `lost ${hp - b.p.hp} HP`;
  const m = until(b.game, () => b.p.hp < hp - 20); return b.p.hp === hp - 40 && m >= 210 ? '' : `the next bite came after ${m} frames, ${hp - b.p.hp} HP lost`;
});
test('the ring of a shark follows you, then stops for the last 0.3 seconds', () => {
  const b = beach(), k = b.shark; warned(b); b.game.press('ArrowRight', true); b.game.step(38);
  if (Math.hypot(k.at.x - b.p.x, k.at.y - b.p.y - 20) > 3) return 'it did not keep up';
  b.game.step(6); const x = k.at.x; b.game.step(14); const bad = k.at.x !== x ? 'it moved after it locked' : k.state !== 'warn' ? 'it bit too early' : b.p.x - x < 20 ? 'you did not move' : ''; b.game.press('ArrowRight', false); return bad;
});
test('a shark bite costs a monster 10, a mini-boss 10 and a boss nothing', () => {
  for (const mini of [false, true]) { const b = beach(3, 'emberkit'); b.e.mini = mini; warned(b); b.game.step(62); if (b.e.hp !== 990) return `${mini ? 'mini-boss' : 'monster'}: lost ${1000 - b.e.hp}`; }
  const b = beach(3, 'emberkit'), big = b.monster('blazefang', 10, 0, true); warned(b); b.game.step(62); if (b.e.hp !== 990 || big.hp !== 1000) return `beside a monster, the boss lost ${1000 - big.hp}`;
  const c = beach(3, 'blazefang'); c.e.boss = true; for (let i = 0; i < 600; i++) { c.game.step(1); if (c.shark.prey) return 'a shark hunts the boss'; } return '';
});
test('a shark never bites you on dry sand or planks, and never leaves the water', () => {
  for (const stage of [1, 2, 3]) {
    const b = beach(stage, 'you', true), A = b.t.arena(), dry = []; let n = 0;
    const onLand = b.t.ev('(() => sharks.find(k => seaHeight(arena, k.x, k.y) >= tide || "S#GR".includes(tileAt(arena, k.x, k.y))))'), calm = b.t.ev('(() => { waveTime = 0; enemies.length = 0; })'); // no mini-boss, no gate
    while (dry.length < 40 && n++ < 1e5) { const x = 60 + (n * 7919) % (A.w - 120), y = 60 + (n * 104729 + n * n) % (A.h - 120); if (!b.game.inSea(x, y + 20) && [[-14, -14], [14, -14], [-14, 14], [14, 14]].every(([a, c]) => !b.t.solidAt(A, x + a, y + c))) dry.push([x, y]); }
    const hp = b.p.hp; if (dry.length < 40) return `only ${dry.length} dry spots`;
    for (const [x, y] of dry) for (let i = 0; i < 1200; i++) {
      b.p.x = x; b.p.y = y; if (i % 300 === 0) { calm(); b.sharks().forEach(k => { k.rest = 0; }); } b.game.step(1);
      if (b.p.hp < hp) return `bitten at tide ${stage}, on ${Math.round(x)},${Math.round(y)}`;
      const out = onLand(); if (out) return `a shark on land at ${Math.round(out.x)},${Math.round(out.y)} (${out.state})`;
    }
  }
  return '';
});
test('a shark cannot reach or bite you across a strip of sand', () => {
  const strip = b => b.t.ev(`{ const F = arena.heights, from = Math.floor(${b.open.x + 28} / SEA_DOT); for (let j = 0; j < F.h; j++) for (let i = from; i < from + 9; i++) F.f[j * F.w + i] = 3; }`); // 27px wide, over the whole map
  const b = beach(); strip(b); b.one(200); for (let i = 0; i < 900; i++) { b.game.step(1); if (b.shark.state === 'warn' || b.p.hp < 1e4) return 'it warned from behind the sand'; }
  const c = beach(); warned(c); strip(c); c.shark.x = c.open.x + 70; for (let i = 0; i < 61; i++) { c.game.step(1); if (c.t.ev(`seaHeight(arena, ${c.shark.x}, ${c.shark.y})`) >= 0.5) return 'it slid over the sand'; } return '';
});
test('dry ground inside the ring of a shark is safe', () => {
  for (const prey of ['you', 'emberkit']) { const b = beach(3, prey), hp = b.e.hp; warned(b, 0.2); b.t.ev('arena.heights.f.fill(3)'); b.game.step(30); if (b.e.hp !== hp) return `${prey} lost ${hp - b.e.hp}`; } return '';
});
test('leaving the water before the ring locks calls the shark off', () => {
  const b = beach(), hp = b.p.hp; warned(b, 0.5); b.p.x = b.plank.x; b.p.y = b.plank.y; b.game.step(1);
  if (b.shark.state !== 'patrol' || b.shark.prey) return `it is still in ${b.shark.state}`;
  b.game.step(120); return b.p.hp === hp ? '' : 'bitten on the planks';
});
test('after the ring locks, a dash or a step out of it saves you', () => {
  const hp = 1e4, d = beach(); warned(d, 0.2); d.p.dashCd = 0; d.game.press('q', true); d.game.step(30); if (d.p.hp !== hp) return 'bitten through a dash';
  for (const [off, bite] of [[43, 0], [41, 20]]) { const b = beach(); warned(b, 0.2); b.p.x = b.shark.at.x + off; b.p.y = b.shark.at.y - 20; b.game.step(30); if (hp - b.p.hp !== bite) return `${off}px from the middle: lost ${hp - b.p.hp}`; }
  return '';
});
test('one shark per target, and the nearest free one takes you before any monster', () => {
  const b = beach(3); b.t.ev('while (sharks.length < 7) sharks.push(newShark())'); const all = [[60, 40], [-60, 40], [0, -70]].map(([x, y]) => b.monster('emberkit', x, y)); let hunts = 0;
  for (let i = 0; i < 1800; i++) { b.game.step(1); all.forEach(e => { e.hp = 1000; }); const prey = b.sharks().filter(k => k.state !== 'patrol' && k.prey).map(k => k.prey); hunts = Math.max(hunts, prey.length); if (new Set(prey).size !== prey.length) return 'two sharks on one target'; }
  if (hunts < 3) return `never more than ${hunts} hunts at once`;
  const c = beach(3); c.one(-500); c.sharks().push({ ...c.sharks()[0], x: c.open.x + 300, goal: { ...c.sharks()[0].goal } }); c.monster('emberkit', 260, 0); c.game.step(1);
  const [far, near] = c.sharks(); return near.prey === c.p && far.prey !== c.p ? '' : 'the nearest shark did not take you';
});
test('sharks leave a new monster alone for 3 seconds', () => {
  const b = beach(3, 'emberkit'), e = b.e; e.born = b.game.peek().time; b.game.step(175); if (b.shark.prey) return 'hunted too soon';
  until(b.game, () => b.shark.prey === e, 60); if (b.shark.prey !== e) return 'never hunted';
  const c = beach(3, 'emberkit'), fresh = c.monster('emberkit', -10, 0); warned(c); fresh.born = c.game.peek().time; c.game.step(62); return fresh.hp === 1000 && c.e.hp === 990 ? '' : `the new one lost ${1000 - fresh.hp}`;
});
test('a monster killed by a shark pays you, and only once if your shot lands in the same frame', () => {
  const pay = shot => { const b = beach(2, 'emberkit'); warned(b); b.game.step(57); b.e.hp = 5; const xp = b.p.xp;
    if (shot) b.t.ev('for (const e of enemies) for (let i = 0; i < 1; i++) window.__shoot = () => shots.push({ x: e.x, y: e.y, vx: 1, vy: 0, r: 10, life: 1, style: {}, dmg: 500, type: "fire", pierce: 0, hit: new Set() })');
    let ghosts = 0; for (let i = 0; i < 6 && b.t.enemies().length; i++) { if (shot && b.shark.t > 1 - 1.5 / 60) b.t.ev('window.__shoot()'); b.game.step(1); ghosts = b.t.ev('effects').filter(f => f.ghost).length; }
    return b.t.enemies().length || ghosts !== 1 ? `alive: ${b.t.enemies().length}, death looks: ${ghosts}` : (b.p.xp - xp) / b.t.ev('STAGE_PAY[2]'); };
  const alone = pay(false), both = pay(true); return alone === 1 && both === 1 ? '' : `paid ${alone}, with a shot ${both}`;
});
test('your skills do not touch sharks', () => {
  const path = id => { const b = beach(3, 'emberkit'); b.p.x = b.open.x; b.p.y = b.open.y; b.t.enemies().length = 0; const k = b.shark, w = b.t.arena().w;
    Object.assign(k, { x: b.open.x + 40, rest: 99, goal: { x: b.open.x < w / 2 ? w - 60 : 60, y: b.open.y } }); if (id) b.t.SKILLS[id].cast(0);
    const steps = []; for (let i = 0; i < 300; i++) { b.game.step(1); steps.push(`${k.x.toFixed(3)},${k.y.toFixed(3)}`); } return b.sharks().length + ' ' + steps.join(' '); };
  const calm = path(); if (calm !== path()) return 'the path is not repeatable'; for (const id of Object.keys(load().t.SKILLS)) if (path(id) !== calm) return `${id} changed it`; return '';
});
test('3, 5, 7 sharks; at the boss they flee and are gone in 2 seconds', () => {
  const b = beach(1, 'you', true), n = () => b.sharks().length; if (n() !== 3) return `stage 1: ${n()}`; b.game.skipToWave(2); if (n() !== 5) return `stage 2: ${n()}`; b.game.skipToWave(3); if (n() !== 7) return `stage 3: ${n()}`;
  b.t.enemies().length = 0; b.t.ev('leaveStage()'); if (n()) return 'sharks in the corridor'; b.t.ev('setOverlay(null); pickerQueue = []; startWave(4)');
  if (n() !== 7 || b.sharks().some(k => k.state !== 'flee')) return `at the boss: ${n()} sharks`;
  const boss = b.game.peek().boss, hp = b.p.hp; for (let i = 0; i < 121; i++) { b.game.step(1); if (n() && boss.mode !== 'chase') return 'the boss attacks while they are still there'; if (b.sharks().some(k => k.state !== 'flee')) return 'one stopped fleeing'; }
  return n() ? `${n()} left after 2 s` : b.p.hp < hp ? 'you were hurt' : '';
});
test('a card stops the clock of a shark warning', () => {
  const b = beach(), hp = b.p.hp; warned(b, 0.5); b.t.ev('openPicker("Stop", [{ name: "Go on", text: "", apply() {} }])'); b.game.step(300); if (b.p.hp !== hp) return 'bitten behind the card';
  b.game.press('1', true); const n = until(b.game, () => b.p.hp < hp); return Math.abs(n - 30) <= 1 ? '' : `bitten ${n} frames after the card`;
});
test('no shark follows you through the gate, or into a new run', () => {
  const b = beach(2), hp = b.p.hp; warned(b, 0.2); b.t.ev('openExit(); leaveStage()'); if (b.sharks().length) return 'sharks in the corridor'; b.game.press('1', true); b.game.step(300); if (b.p.hp < hp) return 'bitten in the corridor';
  const c = beach(3); warned(c, 0.2); c.p.hp = 1; c.game.step(30); if (c.game.peek().state === 'PLAYING') return 'you did not die';
  c.game.start('emberkit', 'sea'); if (c.game.peek().tide !== 0.5 || c.sharks().length !== 3 || c.sharks().some(k => k.state !== 'patrol' || k.prey)) return 'the new run did not start clean';
  c.game.start('emberkit', 'volcano'); return c.sharks().length ? 'sharks on the Volcano' : '';
});
test('when the tide comes in under you, you still get a full warning', () => {
  const b = beach(1, 'you', true), A = b.t.arena(), spots = []; for (let r = 2; r < A.rows - 2; r++) for (let c = 2; c < A.cols - 2; c++) if (A.grid[r][c] === '1') spots.push([(c + 0.5) * 32, (r + 0.5) * 32 - 20]);
  let bites = 0; for (const [x, y] of spots.filter((q, i) => i % Math.ceil(spots.length / 8) === 0)) {
    b.game.skipToWave(1); b.t.ev('tide = 0.5'); b.game.skipToWave(2); b.t.noSpawns(); b.p.hp = 1e4; b.p.hurtCd = 0; let wet = -1;
    for (let i = 0; i < 1500 && b.p.hp === 1e4; i++) { b.p.x = x; b.p.y = y; b.game.step(1); if (wet < 0 && b.game.inSea(x, y + 20)) wet = i; if (b.p.hp < 1e4) { bites++; if (wet < 0 || i - wet < 59) return `bitten ${i - wet} frames after the water came`; } }
  }
  return bites ? '' : 'never bitten, so nothing was tested';
});
test('a water shot hurts half as much on the beach, where every monster spits', () => {
  const hurts = map => {
    const { game, t } = load(); game.seed(1); game.start('emberkit', map); t.noSpawns(); t.enemies().length = 0;
    const p = game.peek().player, e = t.spawnEnemy('drizzlet'); e.dmg = 20; e.attack = 'spit'; e.x = p.x + 100; e.y = p.y; e.lungeAng = Math.PI; t.ev('release(enemies[0])');
    return game.peek().foeShots.map(b => b.dmg);
  };
  const got = `${hurts('volcano')} in the Volcano, ${hurts('sea')} at the Sea`; return got === '10 in the Volcano, 5 at the Sea' ? '' : got;
});

// ---- The look of the Sea ----
// The strict screen, but one that can also paint the water dot by dot, with stand-in pictures for you and the monsters. It refuses missing and empty pictures, like a real browser.
const screenSize = (t, w, h) => t.ev(`canvas.width = ${w}; canvas.height = ${h}; zoom = zoomFor(${w}, ${h});`);
function seaScreen(t, w = 1280, h = 720) {
  strictScreen(t); screenSize(t, w, h);
  t.ev(`{ const whole = n => Number.isInteger(n) && n > 0; ctx.createLinearGradient = () => ({ addColorStop() {} }); ctx.measureText = () => ({ width: 50 });
    ctx.createImageData = (w, h) => { if (!whole(w) || !whole(h)) throw new Error('an image of ' + w + ' x ' + h); return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; };
    ctx.drawImage = pic => { if (!pic) throw new Error('drew a picture that is missing'); if ('c' in pic) throw new Error('drew the box round a picture, not its .c'); if ('width' in pic && !(pic.width > 0 && pic.height > 0)) throw new Error('drew an empty picture'); };
    SPRITES.trainer_walk = { width: 384, height: 192 }; for (const id in SPECIES) { SPRITES[id] = { width: 32, height: 32, id }; SPRITES[id + '_walk'] = { width: 384, height: 192, id }; } }`);
}
test('the beach can be drawn', () => {
  for (const stage of [1, 2, 3, 4]) {
    const b = beach(Math.min(stage, 3), 'you', true), { t, p } = b, A = t.arena(); seaScreen(t); if (stage === 4) b.game.skipToWave(4);
    const m = b.monster('emberkit', 60, 0), mini = b.monster('drizzlet', -60, 0); mini.mini = true; m.hp = 5;
    while (b.sharks().length < 5) b.sharks().push({ ...b.sharks()[0] });
    const states = ['patrol', 'hunt', 'warn', 'bite', 'flee'], at = { x: b.open.x, y: b.open.y + 20 };
    const places = [b.open, b.plank, { x: 800, y: 440 }, { x: 40, y: 40 }, { x: A.w - 40, y: 40 }, { x: 40, y: A.h - 40 }, { x: A.w - 40, y: A.h - 40 }];
    for (const [w, h] of [[320, 400], [1280, 720], [3840, 1080]]) { screenSize(t, w, h); for (const q of places) for (const when of [0, 0.2, 0.8]) {
      b.sharks().slice(0, 5).forEach((k, i) => Object.assign(k, { x: q.x + i * 40, y: q.y, state: states[i], t: when, at: { ...at, x: q.x + i * 20 }, prey: p })); p.x = q.x; p.y = q.y; p.dashLeft = when === 0.2 ? 0.1 : 0;
      try { t.ev('draw()'); } catch (e) { return `stage ${stage}, ${w} x ${h}, you at ${Math.round(q.x)},${Math.round(q.y)}: ${e.message}`; }
    } }
  }
  return '';
});
test('the shark ring is drawn at its true size', () => {
  const b = beach(), k = b.shark; seaScreen(b.t); b.t.ev(`globalThis.__rings = []; { const old = ctx.arc; ctx.arc = (x, y, r, a, e) => { old(x, y, r, a, e); __rings.push([x, y, r]); }; }`);
  const ring = () => { b.t.ev('__rings.length = 0; draw()'); return Math.max(0, ...b.t.ev('__rings').filter(([x, y]) => k.at && Math.hypot(x - k.at.x, y - k.at.y) < 0.01).map(q => q[2])); };
  warned(b); for (const left of ['at the start', 'later', 'at the end']) { if (ring() !== 42) return `${left} its radius is ${ring()}`; b.game.step(28); }
  return '';
});
test('the Sea has no lava light or embers', () => {
  const b = beach(1, 'you', true), { t } = b, A = t.arena(); seaScreen(t);
  for (let i = 0; i < 20; i++) { const x = 40 + i * 78, y = 40 + (i * 379) % (A.h - 80), k = t.ev('lavaLean')(A, x, y).k; if (k) return `lava light at ${x},${y}`; }
  t.ev('globalThis.__sparks = 0; cam = view(); ctx.fillRect = () => { __sparks++; }; drawEmbers(viewW(), viewH())'); return t.ev('__sparks') ? 'sparks fly' : '';
});
test('drawing the Sea does not touch the seed', () => {
  const next = draws => { const b = beach(3, 'you', true); seaScreen(b.t); b.game.step(200); for (let i = 0; i < draws; i++) b.t.ev('draw()'); return b.t.ev('random()'); };
  return next(0) === next(60) ? '' : 'the next random number changed';
});
test('the water hides your legs and those of a monster, but planks do not', () => {
  const b = beach(1, 'you'), { t, p } = b; seaScreen(t); const m = b.monster('emberkit', 80, 0);
  t.ev('globalThis.__cut = {}; ctx.drawImage = (pic, ...n) => { const who = pic === SPRITES.trainer_walk ? "you" : pic === SPRITES.emberkit_walk ? "monster" : ""; if (who) __cut[who] = n.length === 8 ? n[3] / 48 : 1; }');
  const seen = () => { t.ev('draw()'); return t.ev('({ ...__cut })'); }, wet = seen(); if (!(wet.you < 0.9 && wet.monster < 0.9)) return `in the water: you ${wet.you}, monster ${wet.monster}`;
  p.x = b.plank.x; p.y = b.plank.y; m.x = p.x + 5; m.y = p.y; const dry = seen(); return dry.you === 1 && dry.monster === 1 ? '' : `on planks: you ${dry.you}, monster ${dry.monster}`;
});
test('you can see through the ship while you are behind it', () => {
  const b = beach(1, 'you', true), { t, p } = b, A = t.arena(); seaScreen(t);
  t.ev('globalThis.__ship = null; { const pic = seaArt(arena).ship; ctx.drawImage = q => { if (q === pic.c) __ship = ctx.globalAlpha; }; }');
  const at = (x, y) => { p.x = x; p.y = y; t.ev('__ship = null; draw()'); return t.ev('__ship'); }, x = 25 * 32, y = 17 * 32;
  const front = at(x, y + 90), far = at(x + 420, y), behind = at(x - 100, y - 130);
  return front === 1 && far === 1 && behind > 0.2 && behind < 0.7 ? '' : `in front ${front}, beside ${far}, behind ${behind}`;
});
// ---- The Sea's own monsters ----
const spire = id => { const s = duel(240, 0, id, [], 'volcano'); s.e.x = 500; s.p.x = 740; s.e.y = s.p.y = 208; s.e.r = Math.min(s.e.r, 14); s.p.lavaCd = 1e9; return s; }; // a rock spire stands between you, from x = 608
const slider = (dx, dy = 0, id = 'skimpup') => { const s = duel(dx, dy, id); s.e.speed = 0; return s; };
const aside = (s, dir = 1) => { s.p.y += dir * (s.e.r + s.p.r + 6); }; // one step out of its lane
test('Skimpup slide: a 0.6 s warning, then 300 px in a straight line, and only one hit', () => {
  const s = slider(200), { game, p, e } = s, hp = p.hp; game.step(1); if (e.mode !== 'windup' || e.attack !== 'slide') return `it is in ${e.mode} ${e.attack}`;
  const warn = until(game, () => e.mode === 'lunge'); if (Math.abs(warn - 36) > 2) return `warned ${warn} frames`;
  const x = e.x, y = e.y; let hits = 0, last = p.hp; until(game, () => { if (p.hp < last) hits++; last = p.hp; return e.mode !== 'lunge'; });
  if (Math.abs(x - e.x - 300) > 10 || Math.abs(e.y - y) > 1) return `slid ${x - e.x}, ${e.y - y}`;
  return hits === 1 && Math.abs(hp - p.hp - e.dmg) < 0.5 ? '' : `${hits} hits, ${hp - p.hp} HP`;
});
test('Skimpup slide: a slowed one still slides 300 px and hits once', () => {
  const { game, p, e } = slider(200); e.slowBy = 0.4; e.slowUntil = 1e9; until(game, () => e.mode === 'lunge'); const x = e.x, hp = p.hp; until(game, () => e.mode !== 'lunge');
  return Math.abs(x - e.x - 300) < 10 && Math.abs(hp - p.hp - e.dmg) < 0.5 ? '' : `slid ${x - e.x}, cost ${hp - p.hp}`;
});
test('Skimpup slide: one step aside after the aim locks is enough, and then it is dizzy for 1.2 s', () => {
  const s = slider(200), { game, p, e } = s; until(game, () => e.mode === 'windup' && e.modeLeft < 0.2); aside(s); const hp = p.hp; until(game, () => e.mode === 'rest');
  if (p.hp < hp) return 'it still hit'; if (!e.dizzy) return 'not dizzy';
  const rest = until(game, () => e.mode !== 'rest'); return Math.abs(rest - 72) <= 2 && !e.dizzy ? '' : `rested ${rest} frames, dizzy ${e.dizzy}`;
});
test('Skimpup slide: after a hit it rests only 0.5 s and is not dizzy', () => {
  const { game, e } = slider(200); until(game, () => e.mode === 'rest'); if (e.dizzy) return 'dizzy';
  const rest = until(game, () => e.mode !== 'rest'); return Math.abs(rest - 30) <= 2 ? '' : `rested ${rest} frames`;
});
test('Skimpup slide: a rock stops it, dizzy for 2 s, where the warning ended', () => {
  const { game, t, p, e } = spire('skimpup'), hp = p.hp; wind(e, 'slide', 0.6); game.step(1); const lane = t.ev('laneLength(enemies[0])');
  until(game, () => e.mode === 'rest'); if (!e.dizzy || p.hp < hp) return `dizzy ${e.dizzy}, you lost ${hp - p.hp}`;
  if (Math.abs(e.x - 500 - lane) > 9 || Math.abs(lane - (108 - e.r)) > 5) return `slid ${e.x - 500}, warned ${lane}`;
  const rest = until(game, () => e.mode !== 'rest'); return Math.abs(rest - 120) <= 2 ? '' : `rested ${rest} frames`;
});
test('Breakrunner slides a second time after a new warning, Skimpup does not', () => {
  for (const [id, want] of [['skimpup', 1], ['breakrunner', 2]]) {
    const { game, e } = slider(200, 0, id); let n = 0, was = 'chase', warn = 0; until(game, () => { if (e.mode === 'lunge' && was !== 'lunge') n++; if (n === 1 && e.mode === 'windup') warn++; was = e.mode; return e.mode === 'rest'; });
    if (n !== want || (n === 2 && Math.abs(warn - 21) > 2)) return `${id}: ${n} slides, second warning ${warn} frames`;
  }
  const { game, e } = spire('breakrunner'); wind(e, 'slide', 0.6); let n = 0, was = ''; until(game, () => { if (e.mode === 'lunge' && was !== 'lunge') n++; was = e.mode; return e.mode === 'rest'; });
  return n === 1 ? '' : `a rock did not stop it: ${n} slides`;
});
const seats = (r, ok) => { // random places on the Sea where a monster of size r fits, with a random direction. Its own dice, so the game's stay the same
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'sea'); t.noSpawns(); game.peek().team.length = 0; game.peek().player.hp = game.peek().player.maxHp = 1e9;
  let R = 777; const dice = () => (R = (R * 1103515245 + 12345) % 2147483648) / 2147483648, W = t.ev('arena.w'), H = t.ev('arena.h');
  const next = () => { for (;;) { const x = 60 + dice() * (W - 120), y = 60 + dice() * (H - 120); if (!t.ev(`touchesSolid(arena, ${x}, ${y}, ${r})`)) return { x, y, ang: dice() * 6.283 }; } };
  return { game, t, p: game.peek().player, dice, next };
};
test('a slide never goes further than its lane shows, also past a rock corner and on a slow computer', () => {
  const { game, t, p, next } = seats(14);
  for (const dt of [1 / 60, 1 / 20]) for (let i = 0; i < 1500; i++) {
    const { x, y, ang } = next(); t.ev('enemies.length = 0'); const e = t.spawnEnemy('skimpup'); Object.assign(e, { x, y, hp: 1e9 }); wind(e, 'slide', 0.01); e.lungeAng = ang; const lane = game.laneLength(e); let far = 0;
    for (let n = 0; n < 60 && e.mode !== 'rest'; n++) { p.x = x - Math.cos(ang) * 400; p.y = y - Math.sin(ang) * 400; t.ev(`waveTime = 0; update(${dt})`); if (e.mode === 'lunge' || e.mode === 'rest') far = Math.max(far, (e.x - x) * Math.cos(ang) + (e.y - y) * Math.sin(ang)); }
    if (far > lane + 12) return `the lane showed ${lane} px, it slid ${far.toFixed(0)} px (${Math.round(1 / dt)} pictures a second)`;
  }
  return '';
});
test('one slide hurts you once, also when you run away along its lane', () => {
  for (const [id, most] of [['skimpup', 1], ['breakrunner', 2]]) for (const v of [102, 170]) for (let d = 30; d < 250; d += 20) {
    const { game, p, e } = duel(-d, 0, id); e.speed = 0; wind(e, 'slide', 0.6); e.lungeAng = 0; let hits = 0, last = p.hp;
    until(game, () => { p.x += v / 60; if (e.mode === 'chase') return true; if (p.hp < last) hits++; last = p.hp; return false; }, 900); if (hits > most) return `${id} hit ${hits} times, from ${d} px at speed ${v}`;
  }
  return '';
});
const bubbles = game => game.peek().foeShots.filter(s => s.bubble);
test('Lumibell bubble: 70 px/s, comes after you, gone after 4 s, half a hit', () => {
  const { game, p, e } = duel(240, 0, 'lumibell'); e.speed = 0; until(game, () => bubbles(game).length); const b = bubbles(game)[0]; if (!b) return 'no bubble';
  e.lungeCd = 99; p.y += 300; p.x -= 100; const x = b.x, y = b.y, d = Math.hypot(b.x - p.x, b.y - p.y); game.step(1); const v = Math.hypot(b.x - x, b.y - y) * 60; if (Math.abs(v - 70) > 1) return `flew ${v} px/s`;
  game.step(119); if (b.y - y < 60) return `did not turn towards you: ${b.y - y}`; if (d - Math.hypot(b.x - p.x, b.y - p.y) < 90) return 'did not come closer';
  const more = until(game, () => !bubbles(game).length); if (Math.abs(more - 119) > 3) return `lived ${more + 121} frames`;
  const s = duel(100, 0, 'lumibell'), hp = s.p.hp; s.e.speed = 0; until(s.game, () => bubbles(s.game).length); s.e.lungeCd = 99; until(s.game, () => !bubbles(s.game).length);
  return Math.abs(hp - s.p.hp - s.e.dmg / 2) < 0.5 ? '' : `cost ${hp - s.p.hp} of ${s.e.dmg}`;
});
test('Lumibell bubble: bursts on a wall, and a dash goes through it', () => {
  const { game, p, e } = spire('lumibell'), hp = p.hp; wind(e, 'bubble', 0.1); until(game, () => bubbles(game).length); e.lungeCd = 99; const b = bubbles(game)[0]; if (!b) return 'no bubble';
  const n = until(game, () => !bubbles(game).length); if (n > 120 || b.x > 612 || p.hp < hp) return `gone after ${n} frames at ${b.x}`;
  const s = duel(60, 0, 'lumibell'), was = s.p.hp; wind(s.e, 'bubble', 0.05); s.p.dashLeft = 9; s.game.step(60); return s.p.hp === was && bubbles(s.game).length ? '' : 'the dash did not help';
});
const sent = (s, secs) => { const at = []; let n = 0; for (let i = 0; i < secs * 60; i++) { s.t.ev('foeShots.length = 0'); s.game.step(1); n = bubbles(s.game).length; if (n) at.push([i / 60, n]); } return at; };
const pairOf2 = (a, b) => { a.mate = b; b.mate = a; a.speed = b.speed = 0; };
test('Lumibell pair takes turns with its bubbles, and one alone sends half as many', () => {
  const two = duel(200, 0, 'lumibell', [[200, 60, 'lumibell']]); pairOf2(...two.all); const both = sent(two, 24);
  const gaps = both.slice(1).map(([at], i) => at - both[i][0]); if (Math.min(...gaps) < 1.5) return `two bubbles ${Math.min(...gaps)} s apart`;
  const one = duel(200, 0, 'lumibell', [[200, 60, 'lumibell']]); pairOf2(...one.all); one.all[1].hp = 0; const alone = sent(one, 24);
  return both.length >= 11 && Math.abs(both.length / alone.length - 2) < 0.35 ? '' : `together ${both.length}, alone ${alone.length}`;
});
test('Stormbell sends two bubbles at a time', () => {
  const s = duel(200, 0, 'stormbell'); s.e.speed = 0; const n = sent(s, 9).map(x => x[1]); return n.length >= 2 && n.every(x => x === 2) ? '' : `sent ${n}`;
});
test('Lumibells arrive as a pair, side by side, that knows each other', () => {
  const { t } = duel(300, 0, 'emberkit'), n = t.enemies().length; t.ev("spawnPair('lumibell')"); const [a, b] = t.enemies().slice(n);
  if (t.enemies().length !== n + 2 || a.mate !== b || b.mate !== a) return 'not a pair';
  return Math.hypot(a.x - b.x, a.y - b.y) < 60 ? '' : `${Math.hypot(a.x - b.x, a.y - b.y)} px apart`;
});
test('Reefling volley: two shots 0.3 s apart along one line, Reefbrute three and three', () => {
  for (const [id, each] of [['reefling', 1], ['reefbrute', 3]]) {
    const s = duel(150, 0, id); s.e.speed = 0; const at = []; let moved = false;
    for (let i = 0; i < 120 && at.length < 2; i++) { s.t.ev('foeShots.length = 0'); s.game.step(1); const f = s.game.peek().foeShots; if (f.length) { at.push([i, f.length, Math.atan2(f[0].vy, f[0].vx), Math.hypot(f[0].vx, f[0].vy)]); if (!moved) { s.p.y += 100; moved = true; } } }
    if (at.length < 2 || at.some(a => a[1] !== each)) return `${id} shot ${JSON.stringify(at)}`;
    if (Math.abs(at[1][0] - at[0][0] - 18) > 1 || Math.abs(at[0][2] - at[1][2]) > 1e-6 || Math.abs(at[0][3] - 130) > 1) return `${id}: ${JSON.stringify(at)}`;
    const x = s.e.x; s.game.step(20); if (Math.abs(x - s.e.x) > 1) return `${id} moved while shooting`;
  }
  return '';
});
test('Reefling volley: it keeps its distance, about 140 px', () => {
  for (const start of [60, 380]) { const { game, p, e } = duel(start, 0, 'reefling'); e.attack = 'volley'; for (let i = 0; i < 900; i++) { e.lungeCd = 9; game.step(1); } const d = away(p, e); if (d < 95 || d > 145) return `from ${start} it ended ${d} px away`; }
  return '';
});
test('Reefling volley hurts half as much at the Sea, and it swims 2.2 times as fast as it walks', () => {
  const b = beach(), m = b.monster('reefling', 120), swims = id => { const e = b.monster(id, 390, 0); e.speed = 60; const x = e.x, y = e.y; b.game.step(1); const v = Math.hypot(e.x - x, e.y - y) * 60; e.hp = 0; b.game.step(1); return v; };
  wind(m, 'volley', 0.01); b.game.step(1); const shot = b.game.peek().foeShots[0]; if (!shot || Math.abs(shot.dmg - m.dmg * 0.25) > 0.01) return `a shot of ${shot?.dmg} from ${m.dmg}`;
  const fast = swims('reefling'), other = swims('drizzlet'); return Math.abs(fast - 132) < 1 && Math.abs(other - 90) < 1 ? '' : `swims ${fast}, a Drizzlet ${other}`;
});
const lamp = (dx, dy = 0, more) => { const s = duel(dx, dy, 'gloamlure'); s.e.mini = true; s.e.r *= 2.5; s.e.speed = 0; return s; };
test("Gloamlure beam: starts from 280 px, a 1.0 s warning, then turns 70 degrees in 1.6 s and rests 1.5 s", () => {
  const far = lamp(300); far.game.step(90); if (far.e.mode !== 'chase') return 'it started from 300 px';
  const { game, t, e } = lamp(270); game.step(1); if (e.attack !== 'beam' || e.mode !== 'windup') return `it is in ${e.mode} ${e.attack}`;
  const ang = () => t.ev('beamAngle(enemies[0])'), a = until(game, () => e.mode === 'lunge'), from = ang(), b = until(game, () => { if (e.mode === 'lunge') globalThis.last = ang(); return e.mode === 'rest'; }), c = until(game, () => e.mode === 'chase');
  const turned = Math.abs(turnTo(globalThis.last, from)) * 180 / Math.PI;
  return Math.abs(a - 60) <= 2 && Math.abs(b - 96) <= 2 && Math.abs(c - 90) <= 2 && Math.abs(turned - 70) < 2 ? '' : `warned ${a}, shone ${b}, rested ${c} frames, turned ${turned}`;
});
test('Gloamlure beam hits once in a sweep, also when it is slowed or you walk along with it', () => {
  for (const mode of ['still', 'slowed', 'along']) { const { game, t, p, e } = lamp(200); if (mode === 'slowed') { e.slowBy = 0.4; e.slowUntil = 1e9; } let hits = 0, last = p.hp;
    until(game, () => { if (mode === 'along' && e.mode === 'lunge') { const a = t.ev('beamAngle(enemies[0])'); p.x = e.x + Math.cos(a) * 200; p.y = e.y + Math.sin(a) * 200; } if (p.hp < last) { hits++; if (Math.abs(last - p.hp - e.dmg) > 0.5) hits += 100; } last = p.hp; return e.mode === 'rest'; }, 900);
    if (hits !== 1) return `${mode}: ${hits} hits`; }
  return '';
});
test('Gloamlure beam reaches 300 px, not behind it and not through a rock', () => {
  const at = (deg, d) => { const { game, p, e } = lamp(200); until(game, () => e.mode === 'windup' && e.modeLeft < 0.3); const a = e.lungeAng + deg * Math.PI / 180; p.x = e.x + Math.cos(a) * d; p.y = e.y + Math.sin(a) * d; const hp = p.hp; until(game, () => e.mode === 'rest'); return p.hp < hp; };
  const got = [at(0, 295), at(0, 325), at(180, 100), at(33, 250), at(-33, 250), at(50, 250), at(-50, 250)].join(); if (got !== 'true,false,false,true,true,false,false') return `hit ${got}`;
  const s = spire('gloamlure'), hp = s.p.hp; wind(s.e, 'beam', 1); until(s.game, () => s.e.mode === 'rest'); return s.p.hp === hp ? '' : 'it shone through a rock';
});
test('Gloamlure beam never hits outside its warning, also behind the corner of a rock', () => {
  const { t, p, dice, next } = seats(32.5); let paths = [], fills = []; const ctx = t.ev('ctx'), old = {}; for (const k of ['beginPath', 'moveTo', 'lineTo', 'fill']) old[k] = ctx[k];
  ctx.beginPath = () => { paths = []; }; ctx.moveTo = (x, y) => { paths.push([[x, y]]); }; ctx.lineTo = (x, y) => { if (!paths.length) paths.push([]); paths[paths.length - 1].push([x, y]); }; ctx.fill = () => { fills.push(paths); };
  const inside = (x, y, P) => P.reduce((w, a, i) => { const b = P[(i + 1) % P.length], side = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]); return a[1] <= y ? w + (b[1] > y && side > 0 ? 1 : 0) : w - (b[1] <= y && side < 0 ? 1 : 0); }, 0) !== 0;
  const gap = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - k * dx, y - a[1] - k * dy); };
  for (let i = 0; i < 150; i++) {
    const { x, y, ang } = next(); t.ev('enemies.length = 0'); const e = t.spawnEnemy('gloamlure'); Object.assign(e, { x, y, r: 32.5, mini: true }); wind(e, 'beam', 0.2); e.lungeAng = ang; e.side = i % 2 ? 1 : -1; fills = []; t.ev('warnBeam')(e); const shown = fills[0]; e.mode = 'lunge';
    for (let n = 0; n < 120; n++) {
      const q = ang + (dice() - 0.5) * 1.7, d = 40 + dice() * 290, X = x + Math.cos(q) * d, Y = y + Math.sin(q) * d; if (t.ev(`touchesSolid(arena, ${X}, ${Y}, ${p.r})`) || shown.some(P => inside(X, Y, P))) continue;
      const out = Math.min(...shown.map(P => Math.min(...P.map((a, j) => gap(X, Y, a, P[(j + 1) % P.length]))))) - p.r; if (out <= 5) continue;
      p.x = X; p.y = Y; for (let left = 1.6; left > 0; left -= 1 / 60) { e.modeLeft = left; if (t.ev('beamHits')(e)) return `a hit ${out.toFixed(0)} px outside the warning, ${d.toFixed(0)} px from it`; }
    }
  }
  Object.assign(ctx, old); return '';
});
test('the four sea attacks stop when a gate opens, and wait while a card is open', () => {
  for (const [id, kind] of [['skimpup', 'slide'], ['lumibell', 'bubble'], ['reefling', 'volley'], ['gloamlure', 'beam']]) {
    const b = beach(), m = b.monster(id, 150); m.speed = 60; wind(m, kind, 0.3); b.game.step(2); b.t.ev('exit = { gate: arena.gates[0], left: 9 }'); let armed = false;
    try { b.game.step(2); armed = m.mode === 'windup' && m.attack === kind; } catch (e) { return `${id} at an open gate: ${e.message}`; } if (armed) return `${id} still warns at an open gate`;
    const s = duel(150, 0, id); wind(s.e, kind, 0.3); s.game.step(2); const left = s.e.modeLeft; s.t.ev("state = 'LEVEL_UP'"); s.game.step(60); if (s.e.modeLeft !== left) return `${id} went on during a card`;
  }
  return '';
});
// ---- Tidemaw, the Sea boss ----
// The Sea without rocks or ship, the boss as the only enemy, dx, dy from you in the middle of the map; dry sand, or knee-deep water everywhere.
function maw(dx, dy = 0, wet = false) {
  const s = duel(dx, dy, 'emberkit', [], 'sea'), { t, p } = s; t.enemies().length = 0;
  t.ev(`seaHeight(arena, 0, 0); arena.heights.f.fill(${wet ? 0 : 9}); arena.grid = arena.grid.map(r => r.replace(/[SRP~12=]/g, '${wet ? '~' : '.'}')); sharks.length = 0;`);
  const e = t.spawnEnemy('torrentail', true); p.x = 800; p.y = 544; e.x = p.x + dx; e.y = p.y + dy; e.hp = e.maxHp = 1e6; e.lungeCd = 99;
  t.ev('boss = enemies[0]'); s.e = e; return s;
}
const MAW_WAIT = { geyser: 0.6, jet: 1.0, tide: 1.2 }; // how long each warning lasts
const cast = (kind, dx, dy = 0, wet = false) => { const s = maw(dx, dy, wet); s.e.raged = kind === 'tide'; s.t.ev(`beginSkill(enemies[0], '${kind}')`); return s; }; // this skill's warning has just begun
const onGround = (game, kind) => game.peek().hazards.filter(h => h.kind === kind);
const hitsOn = (s, secs, each = () => {}) => { let n = 0, hp = s.p.hp; const at = []; for (let i = 0; i < secs * 60; i++) { each(i / 60); s.game.step(1); if (s.p.hp < hp - 1e-6) { n++; at.push(+(i / 60).toFixed(2)); } hp = s.p.hp; } return at; }; // when you lost health
test('the Sea boss is Tidemaw, with its own three skills', () => {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'sea'); game.skipToWave(4);
  const said = t.ev('banner.text'), b = t.ev('boss'); if (!said.includes('Tidemaw') || said.includes('Torrentail')) return `banner: ${said}`;
  if (b.id !== 'torrentail') return `it is a ${b.id}`;
  return t.ev("Object.keys(bossRow(boss).skills).join()") === 'geyser,jet,tide' ? '' : 'other skills';
});
test('Tidemaw never uses the same skill twice in a row, and Closing Tide only after half health', () => {
  for (const raged of [false, true]) {
    const { game, p, e } = maw(150), seen = []; e.raged = raged; e.lungeCd = 0;
    while (seen.length < 60) { if (until(game, () => e.mode === 'windup', 600) >= 600) return `no skill after ${seen.length}`; seen.push(e.attack); Object.assign(e, { mode: 'chase', modeLeft: 0, lungeCd: 0, x: p.x + 150, y: p.y }); }
    if (seen.some((k, i) => k === seen[i - 1])) return 'the same skill twice: ' + seen.join(' ');
    for (const k of ['geyser', 'jet', 'tide']) { const n = seen.filter(x => x === k).length; if (k === 'tide' && !raged ? n : n < 10) return `${raged ? 'after' : 'before'} half health: ${k} ${n} of 60`; }
  }
  return '';
});
test('Tidemaw roars at half health, and is slower on land than in water', () => {
  const s = maw(250); s.e.lungeCd = 0; halfHealth(s.e); s.game.step(1); if (s.e.mode !== 'roar' || !s.e.raged) return `at half health: ${s.e.mode}`;
  const far = wet => { const m = maw(100, 0, wet), x = m.e.x; m.game.step(30); return x - m.e.x; }, land = far(false), sea = far(true);
  return land > 10 && sea > land * 1.3 ? '' : `half a second: ${land.toFixed(0)} px on land, ${sea.toFixed(0)} px in water`;
});
const SEA_POSES = { idle: [6, 7], haul: [8, 8], swim: [8, 9], slap: [5, 5], rear: [4, 5], jet: [4, 10], roar: [5, 5], slap_sea: [5, 5], rear_sea: [4, 5], jet_sea: [4, 10], roar_sea: [5, 5] };
function seaSheets({ t }) { // stand-ins of the right size, like sheets()
  for (const m in SEA_POSES) t.ev(`SPRITES['boss/tidemaw_${m}'] = { sheet: '${m}', width: ${SEA_POSES[m][0] * 192}, height: 960 }`);
  t.ev("SPRITES.torrentail = { sheet: 'torrentail', width: 32, height: 32 }"); t.ev('globalThis.__drawn = []; ctx.drawImage = (img, ...a) => { if (img.sheet) __drawn.push([img.sheet, ...a.slice(0, 4)]); }');
  return () => t.ev('__drawn.splice(0)');
}
test('the pictures of Tidemaw are all there and as big as the game thinks', () => {
  const { t } = load(), have = t.ev('SEA_POSES'); if (JSON.stringify(have) !== JSON.stringify(SEA_POSES)) return 'other frames or speeds: ' + JSON.stringify(have);
  for (const m of [...Object.keys(SEA_POSES), 'fin']) { const b = fs.readFileSync(path.join(root, `sprites/boss/tidemaw_${m}.png`)), w = b.readUInt32BE(16), h = b.readUInt32BE(20), n = m === 'fin' ? 6 : SEA_POSES[m][0]; if (w !== n * 192 || h !== 960) return `${m}: ${w}x${h}`; }
  return '';
});
test('every pose of Tidemaw can be drawn, in water and on sand', () => {
  const seen = new Set(); let bad = '';
  for (const wet of [false, true]) for (const [k] of SIDES) {
    const a = k * Math.PI / 4, s = maw(-Math.cos(a) * 150, -Math.sin(a) * 150, wet), { game, t, p, e } = s, drawn = seaSheets(s); strictScreen(t);
    const look = () => {
      const was = JSON.stringify(e); t.ev('if (enemies[0].mode === "windup" || enemies[0].mode === "lunge") drawWarning(enemies[0]); hazards.forEach(drawHazard); drawEnemy(enemies[0])'); if (JSON.stringify(e) !== was) bad = `drawing changed it during ${e.mode}`;
      for (const [m, x, y, w, h] of drawn()) { seen.add(m); if (!SEA_POSES[m]) bad = `drew ${m}`; else if (m !== 'idle' && m !== 'haul' && m.endsWith('_sea') !== wet && m !== 'swim') bad = `drew ${m} ${wet ? 'in water' : 'on sand'}`; else if (w !== 192 || h !== 192 || !(x >= 0 && x < SEA_POSES[m][0] * 192 && x % 192 === 0) || !(y >= 0 && y < 960 && y % 192 === 0)) bad = `${m} at ${x},${y}`; }
    };
    const pose = () => { drawn(); look(); return t.ev('bossPose(enemies[0])')[0]; };
    game.step(1); e.pace = 0; if (pose() !== (wet ? 'swim' : 'idle')) return `standing still, wet ${wet}: ${pose()}`;
    for (let i = 0; i < 20; i++) { e.pace = 60; e.walked += 5; if (pose() !== (wet ? 'swim' : 'haul')) return `moving, wet ${wet}: ${pose()}`; }
    for (const kind of ['geyser', 'jet', 'tide']) {
      Object.assign(e, { x: p.x - Math.cos(a) * 150, y: p.y - Math.sin(a) * 150, lungeCd: 99, raged: kind === 'tide' }); t.ev(`hazards.length = 0; beginSkill(enemies[0], '${kind}')`);
      until(game, () => { look(); e.flash = game.peek().time % 0.4 < 0.1 ? 0.1 : 0; return e.mode === 'chase'; }); if (e.mode !== 'chase') return `${kind} never ended`; e.lungeCd = 99;
    }
    e.raged = false; e.hp = e.maxHp * 0.4; e.lungeCd = 99; game.step(1); if (e.mode !== 'roar') return e.mode; until(game, () => { look(); return e.mode !== 'roar'; });
    if (bad) return `you at step ${k}: ${bad}`;
  }
  const missing = Object.keys(SEA_POSES).filter(m => !seen.has(m)); return missing.length ? `never drawn: ${missing}` : '';
});
test('without its pictures a big Torrentail is drawn, and it still has its three skills', () => {
  const s = maw(150), { game, t, e } = s, drawn = seaSheets(s); strictScreen(t); for (const m in SEA_POSES) t.ev(`delete SPRITES['boss/tidemaw_${m}']`);
  for (const kind of ['geyser', 'jet', 'tide']) { t.ev(`beginSkill(enemies[0], '${kind}')`); let some = 0; until(game, () => { some += game.peek().hazards.length; t.ev('if (enemies[0].mode !== "chase") drawWarning(enemies[0]); hazards.forEach(drawHazard); drawEnemy(enemies[0])'); return e.mode === 'chase'; }); e.lungeCd = 99; if (!some) return `${kind} left nothing`; }
  const got = new Set(drawn().map(d => d[0])); return got.size === 1 && got.has('torrentail') ? '' : `drew ${[...got]}`;
});

// Geyser Chain
test('Geyser Chain: five circles, 0.35s apart, each where you are, each bursts 0.9s later', () => {
  const s = cast('geyser', 200), { game, p, e } = s, born = [], life = new Map(); let i = 0, bad = '';
  until(game, () => { p.y += 2; i++; for (const h of onGround(game, 'geyser')) { if (!life.has(h)) { life.set(h, i); born.push(i / 60); if (Math.hypot(h.x - p.x, h.y - p.y) > 6 || h.r !== 60) bad = `a circle of ${h.r} px at ${h.x - p.x},${h.y - p.y} from you`; } } for (const [h, n] of life) if (h.life <= 0 && !h.gone) { h.gone = true; if (Math.abs((i - n) / 60 - 0.9) > 0.04) bad = `burst after ${(i - n) / 60}s`; } return e.mode === 'chase'; });
  if (bad) return bad; if (born.length !== 5) return `${born.length} circles`;
  for (let k = 1; k < 5; k++) if (Math.abs(born[k] - born[k - 1] - 0.35) > 0.04) return `at ${born}`;
  return Math.abs(born[0] - MAW_WAIT.geyser) < 0.05 ? '' : `the first at ${born[0]}s`;
});
test('Geyser Chain: standing still is hit twice, walking on is never hit, also in water and by a slowed boss', () => {
  for (const slow of [1, 0.2]) {
    const s = cast('geyser', 200); if (slow < 1) Object.assign(s.e, { slowUntil: 1e9, slowBy: slow }); const at = hitsOn(s, slow < 1 ? 12 : 4); if (at.length !== 2) return `standing, slow ${slow}: hit at ${at}`; if (slow === 1 && at[0] < MAW_WAIT.geyser + 0.85) return `hit already at ${at[0]}s`;
  }
  for (const wet of [false, true]) { const s = cast('geyser', 200, 0, wet); s.game.press('ArrowDown', true); const at = hitsOn(s, 3.2); if (at.length) return `walking, wet ${wet}: hit at ${at}`; if (Math.abs(s.p.y - 544) < 200) return 'you did not walk'; }
  return '';
});

// Tide Cutter
test('Tide Cutter: the aim follows you, then holds for the last 0.5s; a side step gets you out', () => {
  const s = cast('jet', 250), { game, p, e } = s; let still = 0, was = null;
  const n = until(game, () => { p.y += 1; still = e.lungeAng === was ? still + 1 : 0; was = e.lungeAng; return e.mode !== 'windup'; });
  if (Math.abs(n / 60 - MAW_WAIT.jet) > 0.05) return `warned ${n / 60}s`; if (Math.abs(still / 60 - 0.5) > 0.05) return `aim held ${still / 60}s`;
  const q = cast('jet', 250); q.e.lungeAng = Math.PI; until(q.game, () => q.e.modeLeft <= 0.45); q.p.y += 50; const at = hitsOn(q, 4); return at.length ? `hit at ${at} after a side step` : '';
});
test('Tide Cutter: the jet runs along the line, hits once, and the wet line bursts 0.8s later for a second hit', () => {
  const near = hitsOn(cast('jet', 100), 4), far = hitsOn(cast('jet', 400), 4); // 100 and 400 px along a line of 420
  if (near.length !== 2 || far.length !== 2) return `hits near ${near}, far ${far}`;
  if (near[0] > 1.35 || far[0] < 1.65 || far[0] > 1.85) return `the jet came at ${near[0]} and ${far[0]}`;
  return Math.abs(near[1] - 2.6) < 0.06 && Math.abs(far[1] - 2.6) < 0.06 ? '' : `the line burst at ${near[1]} and ${far[1]}`;
});
test('Tide Cutter: past the end of the line, and with the boss slowed, nothing extra hits', () => {
  const s = cast('jet', 445); let at = hitsOn(s, 4); if (at.length) return `hit at 445 px: ${at}`;
  const q = cast('jet', 200); Object.assign(q.e, { slowUntil: 1e9, slowBy: 0.2 }); at = hitsOn(q, 16); return at.length === 2 ? '' : `slowed: hits at ${at}`;
});
test('Tide Cutter: a wall ends the jet and the burst alike', () => {
  const s = cast('jet', 300), { game, t, p, e } = s; t.ev(`{ const r = Math.floor(${p.y} / 32), c = Math.floor(${p.x} / 32) + 3; for (const q of [r - 3, r - 2, r - 1, r, r + 1, r + 2, r + 3]) arena.grid[q] = arena.grid[q].slice(0, c) + 'R' + arena.grid[q].slice(c + 1); }`);
  if (!t.solidAt(t.arena(), p.x + 96, p.y)) return 'no wall between you'; const at = hitsOn(s, 4); if (at.length) return `through the wall at ${at}`;
  e.lungeAng = Math.PI; const len = t.ev('jetReach(enemies[0])'), wall = e.x - (Math.floor(p.x / 32) + 4) * 32; return Math.abs(len - wall) < 1 ? '' : `the line is ${len} px, the wall ${wall} px away`;
});

// Closing Tide
test('Closing Tide: the ring and its gap stay where they were first shown, and close in 2.6s', () => {
  const s = cast('tide', 200), { game, p, e } = s, x = p.x, y = p.y, gap = e.gap; p.x += 30; let n = until(game, () => e.mode !== 'windup');
  if (Math.abs(n / 60 - MAW_WAIT.tide) > 0.05) return `warned ${n / 60}s`; const h = onGround(game, 'tide')[0]; if (!h) return 'no wave';
  if (h.x !== x || h.y !== y || h.gap !== gap || Math.abs(h.r - 270) > 5) return 'the wave is not where it was shown'; const r0 = h.r; game.step(60); if (Math.abs(r0 - h.r - 270 / 2.6) > 6) return `closed ${r0 - h.r} px in a second`;
  p.x += 500; n = until(game, () => !onGround(game, 'tide').length); return Math.abs((n + 60) / 60 - 2.6) < 0.06 ? '' : `it took ${(n + 60) / 60}s`;
});
test('Closing Tide: standing still is hit, out through the gap or a dash through the wave not at all', () => {
  const at = hitsOn(cast('tide', 200), 4.7); if (at.length !== 1) return `standing still: hits at ${at}`; // in the very middle the column comes right after the wave, while you are still safe from the first hit; its next skill can hit from 4.8 s on
  const out = cast('tide', 200), g = out.e.gap, cx = out.p.x, cy = out.p.y; until(out.game, () => out.e.mode !== 'windup');
  const gone = hitsOn(out, 3.4, t => { const d = Math.min(330, t * 100); out.p.x = cx + Math.cos(g) * d; out.p.y = cy + Math.sin(g) * d; }); if (gone.length) return `through the gap at 100 px/s: hit at ${gone}`; // 100 px/s = wading
  const wrong = cast('tide', 200); until(wrong.game, () => wrong.e.mode !== 'windup'); const w = hitsOn(wrong, 2.6, t => { const d = Math.min(330, t * 100); wrong.p.x = cx - Math.cos(wrong.e.gap) * d; wrong.p.y = cy - Math.sin(wrong.e.gap) * d; }); if (w.length !== 1) return `away from the gap: hits at ${w}`;
  const q = cast('tide', 200); until(q.game, () => q.e.mode !== 'windup'); q.p.x = cx - Math.cos(q.e.gap) * 200; q.p.y = cy - Math.sin(q.e.gap) * 200; let done = 0;
  const d = hitsOn(q, 3.2, () => { const h = onGround(q.game, 'tide')[0]; if (h && h.r < 226) done++; if (done === 1) q.p.dashLeft = 0.2; if (done && done <= 12) { q.p.x -= Math.cos(q.e.gap) * 13; q.p.y -= Math.sin(q.e.gap) * 13; } }); // 160 px, like a real dash
  return d.length ? `dashing: hit at ${d}` : '';
});
test('Closing Tide: the gap leads to open ground from every place on the Sea', () => {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'sea'); game.skipToWave(4); t.noSpawns(); const e = t.ev('boss'), A = t.arena(); let n = 0; const bad = [];
  for (let r = 1; r < A.rows - 1; r++) for (let c = 1; c < A.cols - 1; c++) {
    const x = (c + 0.5) * 32, y = (r + 0.5) * 32; if (t.ev(`touchesSolid(arena, ${x}, ${y}, 12)`)) continue; n++;
    e.x = x + 200; e.y = y; const g = t.ev(`tideGap(enemies.find(e => e.boss), ${x}, ${y})`);
    for (let d = 0; d <= 282; d += 6) if (t.ev(`touchesSolid(arena, ${x + Math.cos(g) * d}, ${y + Math.sin(g) * d}, 12)`)) { bad.push(`${c},${r} at ${d}`); break; }
  }
  if (n < 1000) return `only ${n} places`; return bad.length ? `${bad.length} of ${n} blocked: ${bad.slice(0, 12).join('; ')}` : '';
});
test('Tidemaw also works on the endless Sea, without the map file', () => {
  const { game, t } = load(mapFiles.filter(f => !f.includes('ARENAS.sea'))); game.seed(1); game.start('emberkit', 'sea'); game.skipToWave(5); t.noSpawns(); const p = game.peek().player; p.level = 999; p.hp = p.maxHp = 1e6; game.peek().team.length = 0;
  if (t.arena()) return 'still an arena'; const e = t.ev('boss'); if (!e || !t.ev('bossRow(boss)')) return 'no Tidemaw'; e.raged = true; strictScreen(t);
  for (const kind of ['geyser', 'jet', 'tide']) { e.x = p.x + 200; e.y = p.y; t.ev(`beginSkill(boss, '${kind}')`); let some = 0; until(game, () => { t.ev('draw()'); some += game.peek().hazards.length; return e.mode === 'chase'; }); if (!some) return `${kind}: nothing`; e.lungeCd = 99; }
  return '';
});
test('when Tidemaw dies or a new run starts, no attack of it stays on the ground; a card stops the wave', () => {
  const s = cast('tide', 200), { game, t, p, e } = s; until(game, () => e.mode !== 'windup'); game.step(10);
  const h = onGround(game, 'tide')[0], r = h.r; t.ev("state = 'LEVEL_UP'"); game.step(30); if (h.r !== r) return 'the wave went on during a card'; t.ev("state = 'PLAYING'");
  p.level = 999; e.hp = 1; t.hitEnemy(e, 50, { type: 'air', style: {}, vx: 1, vy: 0 }); const hp = p.hp; game.step(240); if (p.hp < hp) return 'it hit you after its death';
  game.start('emberkit', 'sea'); return game.peek().hazards.length ? 'the next run starts with an attack' : '';
});
test('the big fin circles in the deep water in stage 3 of the Sea, and only there', () => {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'sea'); if (t.ev('bigFin()')) return 'already there in stage 1';
  t.ev('wave = 3'); let seen = 0, last = null; const far = new Set(), before = JSON.stringify(t.ev('SPECIES.torrentail'));
  for (let i = 0; i < 4000; i++) {
    t.ev(`time = ${i / 60}`); const f = t.ev('bigFin()'); if (!f) { last = null; continue; } seen++; far.add(`${Math.round(f.x / 200)},${Math.round(f.y / 200)}`);
    if ('~='.includes(t.ev(`tileAt(arena, ${f.x}, ${f.y})`)) === false && !t.ev(`inSea(${f.x}, ${f.y})`)) return `on dry ground at ${f.x},${f.y}`;
    if (t.ev(`tileAt(arena, ${f.x}, ${f.y})`) === '=') return 'on a plank road'; if (last && Math.hypot(f.x - last.x, f.y - last.y) > 4) return 'it jumped'; last = f;
  }
  if (seen < 2500 || far.size < 12) return `seen ${seen} times of 4000, in ${far.size} places`; t.ev('wave = 4'); return t.ev('bigFin()') ? 'still there when the boss is here' : '';
});
test('every effect of Tidemaw has its own 3D look, and its glow a lamp', () => {
  const { t } = load(), looks = t.ev('typeof fx3d === "undefined" ? null : Object.keys(fx3d.LOOKS)') || [...fs.readFileSync(path.join(root, 'fx3d.js'), 'utf8').matchAll(/^    (\w+)\(e\) \{/gm)].map(m => m[1]), used = new Set();
  for (const kind of ['geyser', 'jet', 'tide']) { const s = cast(kind, 150); seaScreen(s.t); until(s.game, () => { for (const f of s.t.ev('effects')) if (f.hit && !f.flash) used.add(f.fx + '_hit'); for (const p of s.t.ev('enemies.flatMap(jetPuffs).concat(hazards.flatMap(wavePuffs))')) used.add(p.look); s.t.ev('draw()'); return s.e.mode === 'chase' && !s.game.peek().hazards.length; }, 900); }
  for (const id of ['geyser_hit', 'column_hit', 'jet', 'wave']) if (!used.has(id)) return `never used: ${id}`;
  const none = [...used].filter(id => !looks.includes(id)); return none.length ? `no look for ${none}` : '';
});
test('Tidemaw does not pick Tide Cutter when a rock beside the line would stop it before you', () => {
  const s = maw(-280), { t, e, p } = s, T = 32, row = Math.floor((p.y - 30) / T), col = Math.floor((p.x - 140) / T);
  const free = t.ev(`skillsFor(enemies[0], ${280}).join()`); if (!free.includes('jet')) return `on open ground: ${free}`;
  t.ev(`arena.grid[${row}] = arena.grid[${row}].slice(0, ${col}) + 'R' + arena.grid[${row}].slice(${col + 1})`);
  if (!t.ev(`solidAt(arena, ${(col + 0.5) * T}, ${(row + 0.5) * T})`) || !t.ev(`clearWalk(arena, ${e.x}, ${e.y}, ${p.x}, ${p.y}, 0)`)) return 'the scene is wrong';
  const then = t.ev(`skillsFor(enemies[0], ${280}).join()`); return then === 'geyser' ? '' : `with a rock beside the line: ${then}`;
});
test('Tidemaw uses Geyser Chain again when a rock leaves it nothing else, but only then', () => {
  const s = maw(-280), { t, e, p } = s, T = 32, row = Math.floor((p.y - 30) / T), col = Math.floor((p.x - 140) / T), may = d => t.ev(`skillsFor(enemies[0], ${d}).join()`);
  e.last = 'geyser'; if (may(280) !== 'jet') return `on open ground after a Geyser Chain: ${may(280)}`;
  if (may(380) !== '') return `too far for anything else it should come closer first, not: ${may(380)}`;
  t.ev(`arena.grid[${row}] = arena.grid[${row}].slice(0, ${col}) + 'R' + arena.grid[${row}].slice(${col + 1})`);
  return may(280) === 'geyser' ? '' : `with a rock beside the line: "${may(280)}"`;
});
for (const part of [0, 1, 2, 3]) test(`Tidemaw comes round every rock and ship to you and keeps attacking (${part + 1} of 4)`, () => {
  const { game, t, p, next } = seats(12), idle = []; t.ev('wave = 4; tide = 2.5');
  for (let i = 0; i < 40; i++) {
    const s = next(); if (i % 4 !== part) continue;
    game.seed(i + 1); p.x = s.x; p.y = s.y; t.ev('enemies.length = 0; hazards.length = 0'); const e = t.spawnEnemy('torrentail', true); t.ev('boss = enemies[0]'); e.hp = e.maxHp = 1e9;
    let late = 0, before = 'chase'; const x0 = e.x, y0 = e.y;
    for (let n = 0; n < 60 * 40; n++) { p.x = s.x; p.y = s.y; game.step(1); if (e.mode !== before && before === 'chase' && n > 60 * 15) late++; before = e.mode; }
    if (late < 3) idle.push(`you ${s.x | 0},${s.y | 0}: from ${x0 | 0},${y0 | 0} to ${e.x | 0},${e.y | 0}, ${late} attacks in the last 25 s`);
  }
  return idle.length ? `${idle.length} of 10: ${idle.slice(0, 3).join('; ')}` : '';
});
test('at the Sea normal monsters hit as hard as at the Volcano, a boss and the other maps are as before', () => {
  const hit = (map, boss) => { const { game, t } = load(OPEN_SKY); game.seed(1); game.start('emberkit', map); t.ev('time = 120'); return t.spawnEnemy('drizzlet', boss).dmg; };
  const all = [hit('sea', false), hit('volcano', false), hit('cloud', false), hit('sea', true), hit('volcano', true)].map(d => +d.toFixed(3)).join();
  return all === '14,14,10.4,35,35' ? '' : `hits for ${all}`;
});
test('Tidemaw has three times the health of a plain boss (2 its own, 1.5 for the second map), Gravewing twice (without its map file: 3 times more with it)', () => {
  for (const [map, id, times] of [['sea', 'torrentail', 3], ['volcano', 'blazefang', 1], ['cloud', 'galeraptor', 2]]) {
    const { t } = duel(300, 0, 'emberkit', [], map); if (!t.ev(`!!SPECIES['${id}']`)) return `no ${id}`;
    const e = t.spawnEnemy(id, true), plain = t.ev(`SPECIES['${id}'].hp * (1 + time / 90) * 10`);
    if (Math.abs(e.maxHp / plain - times) > 1e-6 || e.hp !== e.maxHp) return `${map}: ${(e.maxHp / plain).toFixed(2)} times the health`;
  }
  return '';
});
test('Tidemaw waits 1.4 to 2.55 seconds between skills, and 0.625 times as long after half health', () => {
  const pauses = raged => { const { game, e } = maw(250); e.raged = raged; const all = []; for (let i = 0; i < 100; i++) { Object.assign(e, { mode: 'rest', attack: 'geyser', modeLeft: 0.01 }); game.step(1); all.push(e.lungeCd); } return [Math.min(...all), Math.max(...all)]; };
  for (const [raged, low, high] of [[false, 1.4, 2.55], [true, 0.875, 1.59375]]) { const [a, b] = pauses(raged); if (a < low - 1e-6 || b > high + 1e-6 || b - a < (high - low) / 2) return `raged ${raged}: ${a.toFixed(2)} to ${b.toFixed(2)}`; }
  return '';
});
test('Tidemaw starts no other skill while its wave is still closing, and does right after', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { game, e } = cast('tide', 200); game.seed(seed); until(game, () => onGround(game, 'tide').length);
    const n = until(game, () => e.mode === 'windup' || !onGround(game, 'tide').length, 300); if (e.mode === 'windup') return `seed ${seed}: ${e.attack} ${(n / 60).toFixed(2)}s after the wave began`;
    if (until(game, () => e.mode === 'windup', 90) >= 90) return `seed ${seed}: no skill in the 1.5s after the wave`;
  }
  return '';
});
test('the cliff after a boss can be drawn on small and wide windows, without the HUD, and the village stays in view', () => {
  for (const [map, line] of [['volcano', 'The village still stands. Keep going.'], ['sea', 'So small from up here. The light is still on.']]) for (const [W, H] of [[640, 360], [1366, 768], [3440, 1440]]) {
    const { game, t } = load(); game.seed(1); game.start('emberkit', map); strictScreen(t);
    t.ev(`canvas.width = ${W}; canvas.height = ${H}; zoom = zoomFor(${W}, ${H}); calm = { t: 9, boss: 'x' }; state = 'PLAYING'; room = null; enemies = []; 0`);
    if (!t.ev('ARENAS.lookout && enterLookout()')) return 'there is no cliff';
    for (const part of [0, 0.5, 1]) {
      t.ev(`player.x = 80 + ${part} * (arena.w - 160); globalThis.said = []; ctx.fillText = s => { said.push(String(s)); }; draw();`);
      const said = t.ev('said.join("|")'); if (/HP|Lv|Dash/.test(said)) return `${W}: the HUD shows ${said.slice(0, 60)}`;
      if (part === 0.5 && !said.includes(line)) return `${W}: no line in the middle, only "${said}"`;
      if (part !== 0.5 && said) return `${W}: "${said}" at ${part}`;
      const [x, y] = t.ev('villageOnScreen()'); if (!(x > W * 0.15 && x < W * 0.85 && y > H * 0.1 && y < H * 0.8)) return `${W}x${H} at ${part}: the village is at ${x | 0},${y | 0}`;
      const foot = t.ev('canvas.height / 2 + (player.y + FEET - view().y) * zoom'); if (foot > H - 4) return `${W}x${H}: the wizard's feet are off the screen`;
    }
  }
  return '';
});
// ---------- The Air: edges, bridges, falling and wind ----------
// You at (px, py) and one monster at (ex, ey) (both the middle of the body; the feet are 20px lower). No orbs, no wind, no other monsters.
function sky(px, py, ex, ey, id = 'sproutle', stage = 1) {
  const { game, t } = load(mapFiles); game.seed(1); game.start('emberkit', 'cloud'); if (stage > 1) game.skipToWave(stage);
  t.noSpawns(); t.ev('typeof gustIn === "number" && (gustIn = 1e9)');
  const p = game.peek().player; game.peek().team.length = 0; p.x = px; p.y = py; p.hp = p.maxHp = 1e6;
  t.enemies().length = 0; const e = t.spawnEnemy(id); e.x = ex; e.y = ey; e.hp = e.maxHp = 1e6; e.lungeCd = 0; e.mini = e.boss = false;
  return { game, t, p, e, over: o => !game.groundAt(o.x, o.y + 20) };
}
for (const stage of [1, 3]) test(`the Air: you can't walk off an island (stage ${stage})`, () => {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'], dirs = [[0], [0, 1], [1], [1, 2], [2], [2, 3], [3], [3, 0]];
  const { game, t, p, over } = sky(800, 588, 0, 0, 'sproutle', stage); t.enemies().length = 0;
  for (let k = 0; k < 16; k++) { // 16 directions: the ones between take turns
    const hold = i => k % 2 ? (i % 2 ? dirs[(k + 1) / 2 % 8] : dirs[(k - 1) / 2]) : dirs[k / 2]; let far = 0; p.x = 800; p.y = 588; t.ev('waveTime = 0'); // the gate must not open
    for (let i = 0; i < 600; i++) {
      keys.forEach((key, n) => game.press(key, hold(i).includes(n))); game.step(2); far = Math.max(far, Math.hypot(p.x - 800, p.y - 588));
      if (over(p)) return `direction ${k}: over the sky at ${p.x | 0},${p.y | 0}`;
    }
    if (far < 100) return `direction ${k}: only ${far | 0}px from the middle`;
  }
});
const across = (s, max = 2400) => { let flew = 0; for (let i = 0; i < max; i++) { s.game.step(1); if (s.over(s.e)) flew++; if (away(s.p, s.e) < 120) return { i, flew }; } return { i: -1, flew }; };
test('the Air: walkers take the bridge, fliers go straight', () => {
  const walker = across(sky(600, 400, 680, 200)), flier = across(sky(600, 400, 680, 200, 'gustling'));
  if (walker.i < 0 || flier.i < 0) return `never arrived: walker ${walker.i}, flier ${flier.i}`;
  return walker.flew ? `the walker was over the sky for ${walker.flew} frames` : flier.flew ? '' : 'the flier never crossed the gap';
});
test('the Air: walkers find another way when a bridge has fallen', () => {
  const s = sky(700, 160, 280, 200), { game, t, p, e, over } = s;
  game.step(60); if (e.x <= 280) return `it doesn't come over the bridge: ${e.x | 0}`;
  t.ev(`bridges.filter(b => b.kind === '1').forEach(b => b.state = 'gone')`); e.x = 280; e.y = 200;
  const r = across(s, 5400); return r.i < 0 ? `stuck at ${e.x | 0},${e.y | 0}` : r.flew ? `over the sky for ${r.flew} frames` : '';
});
test('the Air: no leap across a gap', () => {
  const s = sky(800, 300, 0, 0, 'emberkit'), { game, p, e } = s, ground = (x, y) => game.groundAt(x, y + 20); let spot, near; // you on the bridge, it on the island beside it
  for (let x = 700; x < 740; x += 4) for (let y = 200; y < 300; y += 4) for (let px = 740; px < 780; px += 4) {
    const d = Math.hypot(x - px, y - 300), n = 20; if (!ground(x, y) || !ground(px, 300) || d > 80) continue;
    let gaps = 0; for (let i = 1; i < n; i++) if (!ground(x + (px - x) * i / n, y + (300 - y) * i / n)) gaps++;
    if (gaps > 5) spot ??= [x, y, px];
  }
  if (!spot) return 'no such place on the map: fix this test';
  const leaps = (ex, ey, px) => { e.x = ex; e.y = ey; p.x = px; e.mode = 'chase'; e.lungeCd = 0; game.step(1); return e.mode === 'windup'; };
  return leaps(...spot) ? `it leaps from ${spot}` : leaps(800, 230, 800) ? '' : 'it never leaps, not even over ground';
});
test('the Air: spit crosses a gap', () => {
  const s = sky(680, 400, 680, 200, 'drizzlet'), hp = s.p.hp; until(s.game, () => s.p.hp < hp, 900); return s.p.hp < hp ? '' : 'no shot arrived in 15s';
});

// You alone, `out` px past the left edge of the island in the north-west (out < 0: still on it)
function edge(out, stage = 1) {
  const s = sky(200, 200, 0, 0, 'sproutle', stage); s.t.enemies().length = 0;
  while (!s.over(s.p)) s.p.x--; s.p.x -= out; s.p.hp = s.p.maxHp = 100; s.p.dirX = -1; s.p.dirY = 0; return s;
}
const frames = (s, ok, max = 300) => { for (let i = 0; i < max; i++) { if (ok()) return i; s.game.step(1); } return -1; };
test('the Air: a dash that ends over the sky', () => {
  for (const armour of [0, 99]) {
    const s = edge(-60), { game, p } = s; p.armorLeft = armour; game.press('q', true); game.step(1);
    if (frames(s, () => p.dashLeft <= 0) < 0 || !s.over(p)) return `the dash didn't end over the sky: ${p.x | 0}`;
    const wait = frames(s, () => p.fall > 0); if (wait < 22 || wait > 25) return `fell ${wait} frames after the dash, not 24`;
    if (p.hp !== 100) return 'it cost health before the landing';
    const down = frames(s, () => !(p.fall > 0)); if (down < 40 || down > 43) return `fell for ${down} frames, not 42`;
    if (s.over(p)) return 'landed on nothing'; if (Math.abs(p.hp - 88) > 0.01) return `health ${p.hp}, not 88 (armour ${armour})`;
    if (game.peek().airLog.falls !== 1) return `${game.peek().airLog.falls} falls counted`;
  }
});
test('the Air: walking back in time costs nothing', () => {
  const s = edge(30), { game, p } = s; game.step(8); if (!(p.wobble > 0)) return 'no wobble'; game.press('ArrowRight', true); game.step(60);
  return s.over(p) || p.fall > 0 || p.hp !== 100 || p.wobble ? `hp ${p.hp}, fall ${p.fall}, wobble ${p.wobble}` : '';
});
test('the Air: a dash across a gap is safe', () => {
  const s = sky(710, 200, 0, 0), { game, p, over } = s; s.t.enemies().length = 0; while (!over(p)) p.y++; p.y -= 8; const from = p.y;
  p.dirX = 0; p.dirY = 1; p.hp = p.maxHp = 100; game.press('q', true); game.step(60);
  return p.y - from < 120 ? `only ${p.y - from | 0}px` : over(p) || p.hp !== 100 ? `hp ${p.hp}, over ${over(p)}` : '';
});
test('the Air: a fall never takes the last point', () => {
  for (const [hp, left] of [[5, 1], [0.5, 0.5], [13.5, 1.5]]) { const s = edge(40); s.p.hp = hp; s.game.step(90); if (Math.abs(s.p.hp - left) > 0.01 || s.game.peek().state !== 'PLAYING') return `${hp} -> ${s.p.hp}`; }
});
test('the Air: nothing hurts while falling or for 1 s after', () => {
  const s = edge(40), { t, p } = s, hit = () => t.ev('player.hurtCd = 0; hurtPlayer(5)');
  if (hit() !== true) return 'no hit while you wobble'; p.hp = 100; frames(s, () => p.fall > 0); s.game.step(5); if (hit()) return 'hurt while falling';
  p.kx = 500; const x = p.x; s.game.press('ArrowRight', true); s.game.step(5); if (p.x !== x) return 'moved while falling'; s.game.press('ArrowRight', false);
  frames(s, () => !(p.fall > 0)); s.game.step(55); if (hit()) return 'hurt 0.9 s after'; s.game.step(8); return hit() ? '' : 'still safe after 1.05 s';
});
test('the Air: no dash, skill or shot while you fall', () => {
  const s = edge(40), { game, t, p } = s; game.peek().team.push(t.ev(`makeMember('emberkit', TIERS.fire[0])`)); frames(s, () => p.fall > 0);
  const e = t.spawnEnemy('sproutle'); e.x = p.x + 60; e.y = p.y; e.hp = 1e6; const m = game.peek().team[0]; m.skillCd = m.cdLeft = 0;
  game.press('q', true); game.press('w', true); game.step(10); return p.dashLeft > 0 ? 'dashed' : m.skillCd > 0 ? 'cast a skill' : t.shots().length ? 'shot' : '';
});
test('the Air: bridges shake 3 s, then fall', () => {
  for (const stage of [2, 3]) {
    const s = sky(800, 588, 0, 0), { game, t, p } = s, up = k => game.peek().bridges.filter(b => b.kind === k && b.state === 'up').length;
    const gone = () => game.peek().bridges.filter(b => b.state === 'gone').length, before = up('='); s.t.enemies().length = 0;
    if (stage === 3) t.ev('startWave(2)'), game.step(200); const was = gone(); t.ev(`startWave(${stage})`); t.enemies().length = 0;
    const b = game.peek().bridges.find(b => b.kind === String(stage - 1)); p.x = b.x + b.w / 2; p.y = b.y + b.h / 2 - 20; p.hp = p.maxHp = 100;
    game.step(175); if (gone() !== was || game.peek().bridges.filter(b => b.state === 'shake').length !== 4) return `stage ${stage}: ${gone() - was} gone before 3 s`;
    if (s.over(p)) return 'a shaking bridge no longer carries you'; game.step(10); if (gone() !== was + 4) return `stage ${stage}: ${gone() - was} fell`;
    if (up('=') !== before) return 'a stone bridge broke'; game.step(80); if (s.over(p) || Math.abs(p.hp - 88) > 0.01) return `you didn't fall with it: hp ${p.hp}`;
  }
});
test('the Air: a new run starts whole', () => {
  const s = edge(40), { game, t } = s; t.ev('startWave(3)'); game.step(20); game.start('emberkit', 'cloud'); const q = game.peek(), p = q.player;
  if (q.bridges.some(b => b.state !== 'up')) return 'broken bridges'; if (p.wobble || p.fall || p.safe || q.airLog.falls) return 'still falling';
  game.step(5); return s.over(p) ? 'starts over the sky' : '';
});
test('the Air: a level-up card while you fall', () => {
  const s = edge(40), { game, t, p } = s; frames(s, () => p.fall > 0); game.step(5); const left = p.fall; t.ev('openLevelUp()'); game.step(100);
  if (game.peek().state !== 'LEVEL_UP' || p.fall !== left) return `state ${game.peek().state}, fall ${p.fall}`; game.press('1', true); game.step(60); return s.over(p) || p.fall > 0 ? 'never landed' : '';
});
test('the Air: the boss dies while you are over the sky', () => {
  const s = edge(40, 4), { game, t, p } = s; if (!game.peek().boss) t.ev('boss = spawnEnemy("galeraptor", true)'); game.step(6);
  t.ev('bossDown()'); p.hp = p.maxHp = 100; game.step(120); return s.over(p) || p.hp !== 100 || !game.peek().calm ? `over ${s.over(p)}, hp ${p.hp}` : '';
});

// One monster 8px inside the left edge of the north-west island, with you 170px to its right and out of its way
function brink(id = 'sproutle', stage = 1) {
  const s = sky(330, 200, 200, 200, id, stage), { e } = s; e.lungeCd = 1e9; while (!s.over(e)) e.x--; e.x += 8; s.p.level = 999; return s;
}
const HIT = (kb, n = 1) => `for (let i = 0; i < ${n}; i++) hitEnemy(enemies[0], 1, { type: 'air', style: { knockback: ${kb} }, vx: -1, vy: 0 })`;
test('the Air: a strong push throws a walker off', () => {
  const s = brink(), { game, t, p, e } = s, xp = p.xp; e.hp = 1e6; const before = game.peek().airLog.drops; t.ev('random = () => 0'); t.ev(HIT(500)); game.step(40);
  if (t.enemies().includes(e)) return `still there at ${e.x | 0}`; if (p.xp <= xp) return 'no XP'; if (game.peek().airLog.drops !== before + 1) return 'not counted';
  const c = game.peek().pickups; return !c.length ? 'no coin' : c.some(g => !game.groundAt(g.x, g.y)) ? 'the coin hangs in the sky' : '';
});
test("the Air: your ordinary shots don't push it off", () => {
  const s = brink(), { game, t, e } = s; for (let i = 0; i < 20; i++) { t.ev(HIT(90)); game.step(6); } return !t.enemies().includes(e) || s.over(e) ? 'fell' : '';
});
test('the Air: a whirlpool pulls a walker off', () => {
  const s = brink(), { game, t, e } = s; t.ev(`zones.push({ x: ${e.x - 60}, y: ${e.y}, r: 120, life: 3, tick: 9, dps: 0, type: 'water', pull: 160 })`); game.step(60);
  return t.enemies().includes(e) ? `still there at ${e.x | 0}` : '';
});
test('the Air: fliers and mini-bosses never fall', () => {
  const bird = brink('gustling'); bird.t.ev(HIT(900)); bird.game.step(60); if (!bird.t.enemies().includes(bird.e)) return 'the flier fell';
  const s = brink(); s.e.mini = true; s.t.ev(HIT(900)); s.game.step(60); return !s.t.enemies().includes(s.e) ? 'the mini-boss fell' : s.over(s.e) ? 'the mini-boss hangs in the sky' : '';
});
test('the Air: a falling bridge takes its walkers along, but a mini-boss comes back', () => {
  for (const mini of [false, true]) {
    const s = sky(800, 588, 0, 0), { game, t, e } = s; t.ev('startWave(2)'); const b = game.peek().bridges.find(b => b.state === 'shake');
    e.mini = mini; e.lungeCd = 1e9; for (let i = 0; i < 200; i++) { if (b.state === 'shake') { e.x = b.x + b.w / 2; e.y = b.y + b.h / 2 - 20; } game.step(1); }
    const there = t.enemies().includes(e); if (there !== mini) return mini ? 'the mini-boss fell' : 'the walker stayed'; if (mini && s.over(e)) return 'the mini-boss hangs in the sky';
  }
});
test('the Air: coins never land in the sky', () => {
  const s = sky(330, 200, 40, 200, 'gustling'), { game, t, e } = s; if (!s.over(e)) return 'the flier is not over the sky: fix this test'; t.ev('random = () => 0'); e.hp = 0.1; t.ev(HIT(1));
  const c = game.peek().pickups; if (!c.length) return 'no coin'; return c.every(g => game.groundAt(g.x, g.y)) ? '' : 'a coin hangs in the sky';
});
test('the Air: no pay for a fall once the gate is open, no coins at the boss', () => {
  const s = brink(), { game, t, p } = s, xp = p.xp; t.ev('random = () => 0; openExit()'); const e = s.e; t.ev(HIT(500)); game.step(40); if (t.enemies().includes(e)) return 'it stayed'; if (p.xp !== xp || game.peek().pickups.length) return 'paid during the escape';
  const b = brink('sproutle', 4); b.t.ev('random = () => 0'); b.t.ev(HIT(500)); b.game.step(40); return b.t.enemies().includes(b.e) ? 'it stayed (boss stage)' : b.game.peek().pickups.length ? 'a coin in the boss stage' : '';
});
test('the Air: a leap that goes too far falls off', () => {
  const s = brink('emberkit'), { t, e } = s; e.x += 30; Object.assign(e, { mode: 'lunge', modeLeft: 0.22, lungeAng: Math.PI, attack: 'leap' }); s.game.step(30); return t.enemies().includes(e) ? `still there at ${e.x | 0}, over ${s.over(e)}` : '';
});

// Wind from the left (random 0 = to the right) that starts its warning on the next frame
function breeze(px, py, stage = 1, id = 'sproutle') {
  const s = sky(px, py, px + 20, py - 60, id, stage); s.e.stunUntil = 1e9; s.t.ev('random = () => 0; gustIn = 0'); s.game.step(1); return s;
}
test('the Air: gusts come on time', () => {
  for (const [stage, every] of [[1, 14], [2, 12], [3, 10]]) {
    const { game, t, p } = sky(800, 588, 0, 0); t.enemies().length = 0; t.ev(`startWave(${stage})`); t.noSpawns(); const seen = []; let was = null, windy = 0, soon = 0;
    for (let i = 1; i <= every * 2 * 60 + 330; i++) {
      game.step(1); t.enemies().length = 0; const g = game.peek().gust; p.x = 800; p.y = 588; p.hp = 1e6;
      if (g && !was) seen.push(i / 60); if (g && g.t < 2) soon++; if (g && g.t >= 2) windy++; was = g;
    }
    if (seen.length !== 2 || Math.abs(seen[0] - every) > 0.05 || Math.abs(seen[1] - 2 * every) > 0.05) return `stage ${stage}: warnings at ${seen}`;
    if (Math.abs(soon - 240) > 4 || Math.abs(windy - 360) > 4) return `stage ${stage}: ${soon} frames of warning, ${windy} of wind`;
  }
});
test('the Air: how hard a gust pushes', () => {
  for (const [stage, far] of [[1, 210], [2, 270], [3, 330]]) {
    const s = breeze(620, 588, stage), { game, p, e } = s, ex = e.x; game.step(110); if (p.x !== 620 || e.x !== ex) return 'pushed during the warning'; game.step(200);
    if (Math.abs(p.x - 620 - far) > 6 || Math.abs(p.y - 588) > 1) return `stage ${stage}: you moved ${p.x - 620 | 0}, not ${far}`;
    if (Math.abs(e.x - ex - far / 2) > 6) return `stage ${stage}: a walker moved ${e.x - ex | 0}, not ${far / 2}`;
  }
  const s = breeze(620, 588), x = s.e.x; s.e.mini = true; s.game.step(310); return s.e.x === x ? '' : 'a mini-boss was pushed';
});
test('the Air: you can walk against the wind', () => {
  const s = breeze(800, 588, 3), { game, p } = s; game.step(118); game.press('ArrowLeft', true); game.step(60); return p.x < 760 ? '' : `from 800 to ${p.x | 0} in a second`;
});
test('the Air: the wind blows you and walkers off an edge', () => {
  const s = breeze(800, 588), { game, t, p, e, over } = s; while (!over(p)) p.x++; p.x -= 30; e.x = p.x - 5; e.y = p.y; p.hp = p.maxHp = 100; p.safe = 0; let fell = 0;
  for (let i = 0; i < 320; i++) { const f = p.fall > 0; game.step(1); if (p.fall > 0 && !f) fell++; }
  if (fell !== 1) return `${fell} falls in one gust`; if (Math.abs(p.hp - 88) > 0.01) return `hp ${p.hp}`; return t.enemies().includes(e) ? 'the walker stayed on' : over(p) ? 'over the sky' : '';
});
test('the Air: no wind at the boss, once a gate is open, or on the way out', () => {
  const s = sky(800, 588, 0, 0), { game, t } = s, q = () => game.peek().gust; t.ev('gustIn = 0'); game.step(1); if (!q()) return 'no gust to begin with';
  t.ev('openExit()'); game.step(1); if (q()) return 'it goes on when the gate opens'; t.ev('gustIn = 0'); game.step(5); if (q()) return 'a new one while the gate is open';
  const b = sky(800, 588, 0, 0, 'sproutle', 4); b.t.ev('gustIn = 0'); b.game.step(5); if (b.game.peek().gust) return 'wind at the boss';
  const r = sky(800, 588, 0, 0); r.t.ev('gustIn = 0'); r.game.step(3); r.t.ev('leaveStage()'); return r.game.peek().gust ? 'it came along into the corridor' : '';
});
test('the old Cloud wind is only on the endless Cloud', () => {
  const s = sky(800, 588, 0, 0), { game, t, p } = s; t.enemies().length = 0; let blew = 0;
  for (let i = 0; i < 60 * 40; i++) { game.step(1); t.enemies().length = 0; if (t.ev('wind.left > 0')) blew++; } if (blew) return `it blew for ${blew} frames in the arena`;
  const o = load(mapFiles.filter(f => !f.includes('cloud'))); o.game.seed(1); o.game.start('emberkit', 'cloud'); o.t.noSpawns(); let any = 0;
  for (let i = 0; i < 60 * 40; i++) { o.game.step(1); o.game.peek().player.hp = 1e6; if (o.t.ev('wind.left > 0')) any++; } return any ? '' : 'the endless Cloud has lost its wind';
});

// ---- The look of the Air ----
// The Sea's strict screen, which also refuses any number a real canvas would silently ignore, and counts the pictures drawn.
function airScreen(t) {
  seaScreen(t); t.ev(`{ const sound = (what, all) => { for (const n of all) if (typeof n === 'number' && !Number.isFinite(n)) throw new Error(what + ' with a number that is not finite'); };
    for (const what of ['translate', 'rotate', 'scale', 'fillRect', 'moveTo', 'lineTo', 'arc', 'ellipse', 'drawImage']) { const was = ctx[what]; ctx[what] = (...all) => { sound(what, all); return was(...all); }; } }`);
}
for (const stage of [1, 2, 3, 4]) test('every moment in the Air can be drawn, stage ' + stage, () => { // a test per stage, so they can run side by side
  const moments = {
    calm: '', warning: 'gust = { t: 1, a: 2, vx: 0, vy: 1 }', blowing: 'gust = { t: 3, a: 5, vx: 0, vy: 1 }',
    'bridges shaking': `bridges.forEach(b => { if (b.kind !== '=') { b.state = 'shake'; b.t = 1; } })`,
    'bridges falling': `bridges.forEach(b => { if (b.kind !== '=') { b.state = 'gone'; b.t = 0.6; } })`, 'bridges gone': `bridges.forEach(b => { if (b.kind !== '=') { b.state = 'gone'; b.t = 99; } })`,
    wobbling: 'player.wobble = 0.2', 'you falling': 'player.fall = 0.35', 'you nearly down': 'player.fall = 0.001', 'just landed': 'player.safe = 0.9',
    'monsters falling': `fallers = [0, 0.5, 0.99].map((t, i) => ({ x: player.x + i * 30, y: player.y, r: 14, id: 'sproutle', row: i + 1, t }))`, 'gate open': 'exit = arena.gates[0]',
  };
  for (const [name, code] of Object.entries(moments)) {
    const { t, p } = sky(800, 588, 860, 588, 'sproutle', stage); airScreen(t); t.ev(`time = ${stage * 3.7}; gust = null; ${code}`);
    for (const [w, h] of [[320, 400], [3840, 1080]]) for (const [x, y] of [[800, 588], [40, 40], [1560, 1050], [700, 300]]) {
      screenSize(t, w, h); p.x = x; p.y = y; try { t.ev('draw()'); } catch (e) { return `stage ${stage}, ${name}, ${w} x ${h}, you at ${x},${y}: ${e.message}`; }
    }
    if (t.ev('arenaArt(arena).lava?.length ?? 0')) return 'its sky is drawn as lava'; if (!t.ev('!!arenaArt(arena).land')) return 'the islands have no picture of their own';
  }
});
test('the Air: the view glides to where you land', () => {
  const s = edge(8), { t, game, p } = s; screenSize(t, 100, 100); while (s.over(p)) p.y += 4; while (!s.over(p)) p.y += 4; p.y += 40; let was = t.ev('view()'), most = 0, moved = 0; // straight below the island, on a small screen: the view isn't held by the map's edge
  for (let i = 0; i < 90; i++) { game.step(1); const now = t.ev('view()'), d = Math.hypot(now.x - was.x, now.y - was.y); most = Math.max(most, d); moved += d; was = now; }
  if (game.peek().airLog.falls !== 1) return `${game.peek().airLog.falls} falls`;
  return moved < 60 ? `the view only moved ${moved | 0}px: fix this test` : most > 14 ? `the view jumps ${most | 0}px in one frame` : '';
});

// ---- Monsters walk like you do: a sheet with 4 directions and 8 frames ----
function walkers(s, sheet = true) { // stand-in pictures; returns what was drawn of the first monster since the last call: [picture, row, frame, height of the cut]
  const { t } = s; seaScreen(t); if (!sheet) t.ev("for (const id in SPECIES) delete SPRITES[id + '_walk']");
  t.ev(`globalThis.__seen = []; tinted = (name, color) => SPRITES[name] && { ...SPRITES[name], name, color }; for (const k in SPRITES) SPRITES[k].name = k;
    ctx.drawImage = (pic, ...n) => { if (pic?.name && n.every(Number.isFinite)) __seen.push({ name: pic.name, color: pic.color, row: n.length === 8 ? n[1] / 48 : 0, frame: n.length === 8 ? n[0] / 48 : 0, cut: n.length === 8 ? n[3] : 0, box: n.slice(-4) }); }`);
  return () => { t.ev('__seen.length = 0; draw()'); return t.ev('__seen').filter(q => q.name.startsWith(s.e.id)); };
}
test('every monster has a walk sheet of 4 directions and 8 frames', () => {
  const { t } = load(); for (const id of t.ev('Object.keys(SPECIES)')) { const f = path.join(root, `sprites/${id}_walk.png`); if (!fs.existsSync(f)) return `${id} has none`; const b = fs.readFileSync(f), w = b.readUInt32BE(16), h = b.readUInt32BE(20); if (w !== 384 || h !== 192) return `${id}: ${w}x${h}`; }
  return '';
});
test('a monster turns to where it walks, and steps by the distance it walked', () => {
  for (const [dx, dy, row] of [[300, 0, 3], [-300, 0, 1], [0, 300, 2], [0, -300, 0]]) {
    const s = duel(dx, dy, 'emberkit'), seen = walkers(s), frames = new Set(); s.e.lungeCd = 99;
    for (let i = 0; i < 90; i++) { s.game.step(1); const [q] = seen(); if (q.name !== 'emberkit_walk') return `it draws ${q.name}`; if (i > 5 && q.row !== row) return `from ${dx},${dy} it shows row ${q.row}, not ${row}`; frames.add(q.frame); }
    if (frames.size !== 8) return `only frames ${[...frames]}`;
  }
  const s = duel(300, 0, 'emberkit'), seen = walkers(s); s.e.lungeCd = 99; s.e.stunUntil = 1e9; s.game.step(10); const a = seen()[0].frame; s.game.step(60); const b = seen()[0].frame; return a === 0 && b === 0 ? '' : `stunned it shows frame ${a}, then ${b}`;
});
test('a monster on a slanted way does not flicker between two pictures', () => {
  const s = duel(300, 300, 'emberkit'), seen = walkers(s); s.e.lungeCd = 99; let turns = 0, was = -1;
  for (let i = 0; i < 120; i++) { s.e.x = s.p.x + 300 + (i % 2 ? 12 : -12); s.e.y = s.p.y + 300; s.game.step(1); const { row } = seen()[0]; if (was >= 0 && row !== was) turns++; was = row; }
  return turns <= 1 ? '' : `it turned ${turns} times`;
});
test('a monster looks at you while it aims, keeps its distance and rests', () => {
  for (const [id, dx, row] of [['emberkit', 90, 3], ['drizzlet', 90, 3], ['drizzlet', -90, 1], ['sproutle', -40, 1]]) {
    const s = duel(dx, 0, id), seen = walkers(s), modes = new Set();
    for (let i = 0; i < 240; i++) { s.game.step(1); const x = s.e.x - s.p.x; if (Math.abs(x) < 25 || Math.sign(x) !== Math.sign(dx)) break; modes.add(s.e.mode); const q = seen()[0]; if (q.row !== row) return `${id} from ${dx}: row ${q.row} during ${s.e.mode}`; }
    if (!modes.has('windup')) return `${id} never aimed: fix this test`;
  }
  return '';
});
test('Gloamlure turns with its light', () => {
  const s = duel(120, 0, 'gloamlure'), seen = walkers(s); let bad = '', n = 0;
  for (let i = 0; i < 600 && !bad; i++) { s.game.step(1); if (s.e.mode !== 'lunge' || s.e.attack !== 'beam') continue; n++; const a = s.t.ev('beamAngle(enemies[0])'), { row } = seen()[0], x = Math.cos(a), y = Math.sin(a), off = [y, x, -y, -x][row]; if (off < 0.55) bad = `row ${row} while the light points to ${(a * 57.3).toFixed(0)} degrees`; }
  return bad || (n ? '' : 'no light: fix this test');
});
test('a flyer beats its wings while it stands still', () => {
  const s = duel(300, 0, 'galeraptor'), seen = walkers(s), frames = new Set(); s.e.stunUntil = 1e9;
  for (let i = 0; i < 90; i++) { s.game.step(1); frames.add(seen()[0].frame); } return frames.size === 8 ? '' : `only frames ${[...frames]}`;
});
test('the white flash, the red warning and the dying shape use the frame you see', () => {
  const s = duel(90, 0, 'emberkit'), seen = walkers(s); s.e.flash = 1; s.game.step(1); let q = seen(); if (q[0].color !== '#ffffff' || q[0].name !== 'emberkit_walk' || q[0].row !== 3) return 'flash: ' + JSON.stringify(q[0]);
  s.e.flash = 0; until(s.game, () => s.e.mode === 'windup'); s.game.step(5); q = seen(); const red = q.find(o => o.color === '#ff2a10'); if (!red || red.row !== q[0].row || red.frame !== q[0].frame || String(red.box) !== String(q[0].box)) return 'warning: ' + JSON.stringify([q[0], red]);
  s.t.ev('deathLook(enemies[0], { vx: 1, vy: 0 }); enemies = []'); q = seen(); if (q[0]?.name !== 'emberkit_walk' || q[0].row !== 3) return 'dying: ' + JSON.stringify(q[0]);
  s.t.ev(`fallers.push({ x: player.x + 40, y: player.y, r: 9, id: 'emberkit', row: 1, t: 0.2 }); effects = []; drawFaller(fallers[0])`); q = s.t.ev('__seen').at(-1); return q.name === 'emberkit_walk' && q.row === 1 ? '' : 'falling: ' + JSON.stringify(q);
});
test('without its walk sheet a monster keeps its old picture, and its feet stay in the same place', () => {
  const box = sheet => { const s = duel(90, 0, 'emberkit'), seen = walkers(s, sheet); s.e.stunUntil = 1e9; s.e.phase = 0; s.game.step(1); s.t.ev('time = 0'); const [q] = seen(); return q; }, old = box(false), now = box(true);
  if (old.name !== 'emberkit' || now.name !== 'emberkit_walk') return `${old.name}, then ${now.name}`;
  const foot = old.box[1] + old.box[3], feet = now.box[1] + now.box[3] * 40 / 48; return Math.abs(foot - feet) < 0.01 && Math.abs(now.box[2] / old.box[2] - 1.5) < 0.05 ? '' : `feet at ${foot}, now ${feet}`;
});

// ---------- The Air's own monsters: Tumblit, Galewyrm, Voltusk and Skyrend ----------
// The skill starts now, and nothing else does: no second attack, and the monster's own touch does not count (it is put far away with `off`).
function airCast(id, kind, dx = 200, dy = 0) {
  const s = sky(800, 588, 800 + dx, 588 + dy, id); s.e.dmg = 100; s.t.ev('beginSkill')(s.e, kind); s.e.lungeCd = 1e9;
  s.kinds = () => s.t.ev('hazards').map(h => h.kind); s.lost = () => Math.round(1e6 - s.p.hp); return s;
}
const turns = at => { let n = 0; for (let i = 2; i < at.length; i++) { const d = k => Math.atan2(at[k][1] - at[k - 1][1], at[k][0] - at[k - 1][0]); if (Math.abs(Math.sin((d(i) - d(i - 1)) / 2)) > 0.01) n++; } return n; };
test('a Tumblit curls up, rolls along the path it shows, hits once and is dizzy', () => {
  const s = sky(800, 588, 900, 588, 'tumblit'), { game, e, t } = s; e.dmg = 100;
  if (until(game, () => e.mode === 'windup', 30) >= 30 || e.attack !== 'roll') return `it never curled up (${e.mode} ${e.attack})`;
  const warned = until(game, () => e.mode !== 'windup'), at = e.plan.at; if (Math.abs(warned - 42) > 2) return `warning of ${warned} steps`;
  let far = 0; const rolled = until(game, () => { far = Math.max(far, e.mode === 'lunge' ? Math.min(...at.map(q => Math.hypot(q[0] - e.x, q[1] - e.y))) : 0); return e.mode !== 'lunge'; });
  if (far > 2.1) return `${far}px beside its path`;
  if (Math.abs(rolled / 60 - e.plan.len / t.ev('ATTACKS.roll.pace')) > 0.05) return `rolled ${rolled} steps for ${e.plan.len}px`;
  if (!e.dizzy || e.mode !== 'rest') return `after the roll: ${e.mode}, dizzy ${e.dizzy}`;
  const lost = Math.round(1e6 - s.p.hp); if (lost !== 100) return `hurt for ${lost}`;
  const rest = until(game, () => e.mode === 'chase'); return Math.abs(rest - 72) > 3 ? `dizzy for ${rest} steps` : '';
});
test('a roll bounces off a pillar, once (evolved: twice), and its path never goes through one', () => {
  const most = {};
  for (const id of ['tumblit', 'rumblor']) {
    const { t, e } = sky(800, 588, 860, 588, id), path = t.ev('rollPath'), r = Math.min(e.r, t.ev('SLIM')) - 1, solid = t.ev(`(x, y) => touchesSolid(arena, x, y, ${r})`); most[id] = 0;
    for (let y = 60; y < t.ev('arena.h'); y += 37) for (let x = 60; x < t.ev('arena.w'); x += 41) {
      e.x = x; e.y = y; t.ev('pushOutOfSolid')(t.ev('arena'), e, 14); if (t.ev('overSky')(e) || solid(e.x, e.y)) continue;
      for (let k = 0; k < 8; k++) {
        e.lungeAng = k * 0.8; const { at, len } = path(e); most[id] = Math.max(most[id], turns(at));
        if (!(len >= 0 && len <= 800) || at.some(q => solid(q[0], q[1]))) return `${id} at ${x},${y} going ${e.lungeAng}: ${len}px, through a pillar`;
        if (at.slice(0, -1).some(q => t.ev('overSky')({ x: q[0], y: q[1] }))) return `${id} at ${x},${y}: rolls on over the sky`;
      }
    }
  }
  return most.tumblit !== 1 || most.rumblor !== 2 ? `most bounces: ${JSON.stringify(most)}` : '';
});
test('a Tumblit whose path ends over the sky rolls off, and pays', () => {
  const s = airCast('tumblit', 'roll', 60), { e, t, game } = s, drops = t.ev('airLog.drops');
  let a = 0; while (a < 6.3) { e.lungeAng = a; if (t.ev('rollPath')(e).fell) break; a += 0.05; } if (a >= 6.3) return 'no way off from here';
  until(game, () => e.hp <= 0, 200); return e.hp > 0 || t.ev('airLog.drops') !== drops + 1 ? `hp ${e.hp}, mode ${e.mode}` : '';
});
test('a Tumblit pushed during its warning starts its roll where it stands', () => {
  const { e, game } = airCast('tumblit', 'roll', 100); game.step(20); e.x += 12; e.y += 12; let jump = 0, x = e.x, y = e.y;
  for (let i = 0; i < 60; i++) { game.step(1); jump = Math.max(jump, Math.hypot(e.x - x, e.y - y)); x = e.x; y = e.y; }
  return e.mode !== 'lunge' || jump > 330 / 60 + 1.5 ? `${e.mode}, moved ${jump}px in one step` : '';
});
test('in the last 0.3 s of its warning a roll no longer changes: a push then moves neither the path nor the Tumblit', () => {
  const { e, game } = airCast('rumblor', 'roll', 100); until(game, () => e.modeLeft <= 0.25); const shown = JSON.stringify(e.plan.at), x = e.x, y = e.y;
  e.y += 9; e.kx = 300; until(game, () => e.mode !== 'windup');
  return JSON.stringify(e.plan.at) !== shown ? 'the path changed' : Math.hypot(e.x - x, e.y - y) > 12 ? `it stands ${Math.hypot(e.x - x, e.y - y) | 0}px off` : '';
});
test('a Galewyrm sends two whirlwinds along the paths it shows; they cross where you stood', () => {
  const s = airCast('galewyrm', 'twin', 180), { e, game, t, p } = s, paths = e.plan.paths, warned = until(game, () => s.kinds().length);
  if (Math.abs(warned - 48) > 2 || s.kinds().join() !== 'whirl,whirl') return `after ${warned} steps: ${s.kinds()}`;
  let near = [1e9, 1e9], off = 0; const ws = [...t.ev('hazards')];
  until(game, () => { ws.forEach((h, i) => { near[i] = Math.min(near[i], Math.hypot(h.x - 800, h.y - 588)); off = Math.max(off, Math.min(...paths[i].map(q => Math.hypot(q[0] - h.x, q[1] - h.y)))); }); return !s.kinds().length; });
  if (Math.max(...near) > 8 || off > 16) return `passed you at ${near}, ${off}px beside the path`;
  return Math.abs(s.lost() - 60) > 1 ? `standing still cost ${s.lost()}, not one hit of 60` : ''; // one hit per pair
});
test('however many Galewyrms there are, only a few pairs of whirlwinds are under way at once', () => {
  const { game, t, e } = sky(800, 588, 980, 588, 'galewyrm'), most = game.ATTACKS.twin.most, all = [e]; let top = 0;
  for (let i = 1; i < 10; i++) { const o = t.spawnEnemy('galewyrm'), a = i * Math.PI / 5; o.x = 800 + Math.cos(a) * 190; o.y = 588 + Math.sin(a) * 190; o.hp = o.maxHp = 1e6; o.lungeCd = 0; o.mini = o.boss = false; all.push(o); }
  for (let i = 0; i < 600; i++) { game.step(1); top = Math.max(top, t.enemies().filter(o => o.mode === 'windup').length + t.ev('hazards').filter(h => h.kind === 'whirl').length / 2); }
  return top === most ? '' : `${top} pairs at once, ${most} allowed`;
});
test('a Stormwyrm sends a second pair, aimed again, 0.6 s after the first', () => {
  const s = airCast('stormwyrm', 'twin', 180), { e, game, p } = s; until(game, () => s.kinds().length); p.y += 50;
  if (e.mode !== 'windup' || e.plan.paths[0][20][1] !== 588) return `no second warning (${e.mode})`;
  const n = until(game, () => s.kinds().length > 2); if (Math.abs(n - 36) > 2) return `second pair after ${n} steps`;
  game.step(60); return e.mode === 'windup' ? 'a third pair' : '';
});
test('a Voltusk throws two spears beside you, then lightning runs between them', () => {
  const s = airCast('voltusk', 'spears', 180), { e, game, t } = s, spots = e.plan.spots;
  if (spots.length !== 2 || spots.some(o => Math.abs(Math.hypot(o.x - 800, o.y - 588) - 95) > 1)) return `spears at ${JSON.stringify(spots)}`;
  const warned = until(game, () => s.kinds().length); if (Math.abs(warned - 42) > 2 || s.kinds()[0] !== 'bolt') return `after ${warned} steps: ${s.kinds()}`;
  if (s.lost()) return 'the spears themselves hit you 95px away'; const glow = until(game, () => s.lost()); if (Math.abs(glow - 48) > 2) return `struck after ${glow} steps of glowing`;
  until(game, () => !s.kinds().length); return s.lost() !== 110 ? `cost ${s.lost()}` : '';
});
test('stepping off the line between the spears is safe; standing on a spear is not', () => {
  const s = airCast('voltusk', 'spears', 180); s.game.step(50); s.p.x += 50; s.game.step(100); if (s.lost()) return `50px beside the line cost ${s.lost()}`;
  const o = airCast('voltusk', 'spears', 180); Object.assign(o.p, { x: o.e.plan.spots[0].x, y: o.e.plan.spots[0].y }); o.game.step(44); return o.lost() !== 70 ? `under a spear: ${o.lost()}` : '';
});
test('a Thundertusk throws three spears, with lightning along all three sides', () => {
  const s = airCast('thundertusk', 'spears', 180), spots = s.e.plan.spots; if (spots.length !== 3) return `${spots.length} spears`;
  for (const [i, k] of [[0, 1], [1, 2], [2, 0]]) {
    const o = airCast('thundertusk', 'spears', 180), q = o.e.plan.spots; o.game.step(50); o.p.x = (q[i].x + q[k].x) / 2; o.p.y = (q[i].y + q[k].y) / 2; o.game.step(50); o.p.fall = 0; until(o.game, () => !o.kinds().length);
    if (o.lost() !== 110) return `side ${i}-${k}: ${o.lost()}`;
  }
});
test('spears always land on ground, never in a pillar', () => {
  for (const stage of [1, 3]) {
    const { t, p, e, over } = sky(800, 588, 860, 588, 'thundertusk', stage), bad = t.ev('o => !groundAt(o.x, o.y) || touchesSolid(arena, o.x, o.y, 12)');
    for (let y = 60; y < t.ev('arena.h'); y += 43) for (let x = 60; x < t.ev('arena.w'); x += 47) {
      p.x = x; p.y = y; if (over(p)) continue; e.x = x + 100; e.y = y; const got = t.ev('spearSpots')(e).find(bad); if (got) return `stage ${stage}, you at ${x},${y}: a spear at ${got.x | 0},${got.y | 0}`;
    }
  }
});
test('Skyrend throws a ball of storm at where you stood; four storms run out from it', () => {
  const s = airCast('skyrend', 'storm', 200), { e, game, t } = s, m = e.plan; if (m.x !== 800 || m.y !== 588 || ![0, Math.PI / 4].includes(m.turn)) return `mark ${JSON.stringify(m)}`;
  const n = until(game, () => s.lost()); if (Math.abs(n - 114) > 3) return `it came down after ${n} steps`;
  if (s.lost() !== 100 || !s.kinds().includes('arms')) return `cost ${s.lost()}, left: ${s.kinds()}`;
  const ran = until(game, () => !s.kinds().length); return Math.abs(ran - 54) > 3 || s.lost() > 200 ? `storms for ${ran} steps, cost ${s.lost()}` : '';
});
test('between the four storms you are safe, in their way they hit once', () => {
  for (const [turn, want] of [[Math.PI / 4, 0], [0, 100]]) {
    const s = airCast('skyrend', 'storm', 200), a = s.e.plan.turn + turn; s.p.x += Math.cos(a) * 110; s.p.y += Math.sin(a) * 110;
    s.e.x = 300; until(s.game, () => { s.p.fall = 0; return s.kinds().includes('arms'); }); s.game.step(56); if (s.lost() !== want) return `turned ${turn}: ${s.lost()}`;
  }
});
test("the Air monsters' attacks survive an opening gate and an endless map", () => {
  for (const [id, kind] of [['rumblor', 'roll'], ['stormwyrm', 'twin'], ['thundertusk', 'spears'], ['skyrend', 'storm']]) {
    for (const wait of [10, 60, 130]) { const s = airCast(id, kind, 150); s.game.step(wait); s.t.ev('openExit()'); s.game.step(300); if (!Number.isFinite(s.e.x + s.p.hp)) return `${id}: ${s.e.x} ${s.p.hp}`; }
    const d = duel(120, 0, id), e = d.t.enemies()[0]; let seen = false; for (let i = 0; i < 400; i++) { d.game.step(1); if (e.attack === kind && e.mode === 'windup') seen = true; }
    if (!seen || !Number.isFinite(e.x)) return `${id} on an endless map: attacked ${seen}, x ${e.x}`;
  }
});
test('what the Air monsters throw can be drawn through its whole life, also with a wall of them and in slow motion', () => {
  const seen = new Set();
  for (const [id, kind] of [['rumblor', 'roll'], ['stormwyrm', 'twin'], ['thundertusk', 'spears'], ['skyrend', 'storm']]) for (const dt of [1 / 60, 1 / 600, 0.05]) {
    const { t, p, e } = airCast(id, kind); airScreen(t); p.invuln = 1e9;
    try { for (let i = 0; i < Math.min(700, 5 / dt); i++) { t.ev('update')(dt); t.ev('draw')(); for (const h of t.ev('hazards')) seen.add(h.kind); if (e.mode === 'lunge') seen.add('roll'); } }
    catch (err) { return `${id} at ${dt}: ${err.message}`; }
  }
  const none = ['whirl', 'bolt', 'ball', 'arms', 'roll'].filter(k => !seen.has(k));
  return none.length ? `never drawn: ${none}` : '';
});
// ---------- Gravewing, the Air's boss (the real Air map) ----------
function wing(dx, dy = 0, px = 800, py = 588) {
  const s = sky(px, py, 0, 0, 'sproutle', 4), { t, p } = s; t.enemies().length = 0;
  const e = t.spawnEnemy('galeraptor', true); e.x = px + dx; e.y = py + dy; e.hp = e.maxHp = 1e6; e.lungeCd = 99;
  t.ev('boss = enemies[0]; hazards.length = 0'); s.e = e; return s;
}
const strike = (kind, dx, dy = 0) => { const s = wing(dx, dy); s.e.raged = kind === 'sky'; s.t.ev(`beginSkill(enemies[0], '${kind}')`); return s; }; // this skill's warning has just begun
const leave = s => { s.e.x = s.p.x + 2000; }; // far off, so that only the skill is counted, not its touch afterwards
const slowly = (s, by = 0.4) => () => { s.e.slowUntil = 1e9; s.e.slowBy = by; }; // as if your water orbs hit it all the time
test('the Air boss is Gravewing, with its own three skills', () => {
  const { game, t } = load(mapFiles); game.seed(1); game.start('emberkit', 'cloud'); game.skipToWave(4);
  const said = t.ev('banner.text'), b = t.ev('boss'); if (!said.includes('Gravewing') || said.includes('Galeraptor')) return `banner: ${said}`;
  if (b.id !== 'galeraptor') return `it is a ${b.id}`;
  return t.ev('Object.keys(bossRow(boss)?.skills || {}).join()') === 'fists,sun,sky' ? '' : 'other skills';
});
test('Gravewing never uses the same skill twice in a row, and Falling Sky only after half health', () => {
  for (const raged of [false, true]) {
    const { game, t, p, e } = wing(150), seen = []; e.raged = raged; e.lungeCd = 0;
    while (seen.length < 60) { if (until(game, () => e.mode === 'windup', 600) >= 600) return `no skill after ${seen.length}`; seen.push(e.attack); t.ev('hazards.length = 0'); Object.assign(e, { mode: 'chase', modeLeft: 0, lungeCd: 0, x: p.x + 150, y: p.y }); }
    if (seen.some((k, i) => k === seen[i - 1])) return 'the same skill twice: ' + seen.join(' ');
    for (const k of ['fists', 'sun', 'sky']) { const n = seen.filter(x => x === k).length; if (k === 'sky' && !raged ? n : n < 10) return `${raged ? 'after' : 'before'} half health: ${k} ${n} of 60`; }
  }
  return '';
});
test('Gravewing flies straight at you, over gaps and pillars, and starts a skill with a pillar between you', () => {
  const grid = load(mapFiles).t.ev('ARENAS.cloud.grid'), rocks = []; grid.forEach((row, r) => [...row].forEach((c, k) => { if (c === 'R') rocks.push([k * 32 + 16, r * 32 + 16]); }));
  if (rocks.length < 4) return 'no pillars on the map?';
  for (const [x, y] of rocks.slice(0, 12)) {
    const { game, p, e } = wing(0); Object.assign(e, { x: x + 90, y }); const from = e.x; Object.assign(p, { x: x - 90, y });
    for (let i = 0; i < 90; i++) { Object.assign(p, { x: x - 90, y, fall: 0, wobble: 0 }); game.step(1); }
    if (Math.abs(e.y - y) > 2 || from - e.x < 60) return `beside the pillar at ${x},${y} it went ${(from - e.x).toFixed(0)} px and ${(e.y - y).toFixed(0)} px aside`;
    Object.assign(e, { x: x + 90, y, lungeCd: 0, mode: 'chase' }); game.step(2); if (e.mode !== 'windup') return `behind the pillar at ${x},${y} it does not attack: ${e.mode}`;
  }
  return '';
});
test('Gravewing roars at half health and then waits a quarter less between skills', () => {
  const s = wing(250); s.e.lungeCd = 0; halfHealth(s.e); s.game.step(1); if (s.e.mode !== 'roar' || !s.e.raged) return `at half health: ${s.e.mode}`;
  return s.t.ev('BOSSES.cloud.rage') === 0.75 ? '' : 'its pauses';
});
test('Twin Fists: a circle on one side, one on the other, then a big one straight ahead, each where it says', () => {
  const s = strike('fists', 150), { game, p, e } = s, seen = []; let was = null, x0 = e.x;
  for (let i = 0; i < 60 * 3.2 && e.mode !== 'rest'; i++) { if (e.blow && e.blow !== was) { was = e.blow; const a = Math.atan2(p.y - e.y, p.x - e.x); seen.push({ t: i / 60, r: was.r, side: (was.x - e.x) * -Math.sin(a) + (was.y - e.y) * Math.cos(a), from: e.x }); } p.x = e.x - 150 - 0; p.hurtCd = 9; game.step(1); }
  if (seen.length !== 3) return `${seen.length} circles`;
  const [a, b, c] = seen; if (a.r !== 68 || b.r !== 68 || c.r !== 165) return `sizes ${a.r} ${b.r} ${c.r}`;
  if (Math.abs(b.t - 0.7) > 0.05 || Math.abs(c.t - 1.25) > 0.05) return `at ${a.t.toFixed(2)} ${b.t.toFixed(2)} ${c.t.toFixed(2)}`;
  if (Math.abs(Math.abs(a.side) - 48) > 3 || Math.abs(a.side + b.side) > 6 || Math.abs(c.side) > 3) return `sides ${a.side.toFixed(0)} ${b.side.toFixed(0)} ${c.side.toFixed(0)}`;
  const gone = x0 - e.x; return Math.abs(gone - 100) < 8 ? '' : `it came ${gone.toFixed(0)} px forward, not 100`;
});
test('Twin Fists hits only inside the circle you see, and at most twice, also when it is slowed', () => {
  for (const slow of [false, true]) {
    const s = strike('fists', 150), at = hitsOn(s, 9, () => { if (slow) slowly(s)(); if (s.e.mode === 'rest') leave(s); }); if (at.length < 1 || at.length > 2) return `standing still${slow ? ', slowed' : ''}: hits at ${at}`;
    const m = strike('fists', 150), all = hitsOn(m, 9, () => { if (slow) slowly(m)(); if (m.e.mode === 'rest') leave(m); if (m.e.blow) { m.p.x = m.e.blow.x; m.p.y = m.e.blow.y; m.p.hurtCd = 0; } }); if (all.length !== 2) return `in every circle${slow ? ', slowed' : ''}: ${all.length} hits`;
  }
  const o = strike('fists', 150), n = hitsOn(o, 3, () => { const b = o.e.blow; if (!b) return; const a = Math.atan2(b.y - o.e.y, b.x - o.e.x); o.p.x = b.x + Math.cos(a) * (b.r + o.p.r + 3); o.p.y = b.y + Math.sin(a) * (b.r + o.p.r + 3); });
  return n.length ? `hit just outside the circle at ${n}` : '';
});
test('Twin Fists: standing still you are hit by both fists, however fast the screen is', () => {
  for (const fps of [30, 60, 61, 75, 144]) {
    const s = strike('fists', 150); let hp = s.p.hp, n = 0; const by = []; Object.assign(s.p, { fall: 0, wobble: 0 });
    for (let i = 0; i < fps * 3 && s.e.mode !== 'rest'; i++) { const b = s.e.blow?.n; s.t.ev(`update(${1 / fps})`); if (s.p.hp < hp - 1e-6) by.push(b); hp = s.p.hp; }
    if (by.join() !== '0,1') return `at ${fps} pictures a second: hit by blow ${by}`;
  }
  return '';
});
test('Falling Sky: a heavy skill on the empty spot does not make the game hitch', () => {
  const s = strike('sky', 120); until(s.game, () => s.t.ev('gone(enemies[0])'));
  const held = () => s.t.ev(`(() => { strongFx = true; freezeUntil = -1000; const e = enemies[0]; blast(e.x, e.y, 90, 60, 'earth'); return freezeUntil + 1000; })()`);
  if (held() > 0) return 'it hitches with nothing hit'; s.e.mode = 'rest'; return held() > 0 ? '' : 'a real hit no longer lands heavily';
});
// one cast of Meteors with everyone standing still: how often it hit each enemy, and how many meteors fell
const rain = (seed, near) => {
  const { t, game, p } = duel(150, 0, 'emberkit', [], 'volcano'); game.seed(seed);
  t.ev('enemies.length = 0; team.length = 0; globalThis.fell = 0; globalThis.met = []');
  const at = [[150, 0], ...near].map(([x, y], i) => { const e = t.spawnEnemy('blazefang', !i); Object.assign(e, { x: p.x + x, y: p.y + y, hp: 1e9, maxHp: 1e9, nr: i }); return [e, e.x, e.y]; });
  t.ev('(() => { const was = hitEnemy, boom = blast; hitEnemy = (e, d, p) => { met.push(e.nr); was(e, d, p); }; blast = (...a) => { fell++; boom(...a); }; })()');
  t.SKILLS.meteors.cast(0);
  for (let i = 0; i < 240; i++) { t.ev(`enemies.splice(0, enemies.length, ...enemies.filter(e => e.nr >= 0)); timers.length`); for (const [e, x, y] of at) Object.assign(e, { x, y, mode: 'chase', lungeCd: 9, stunUntil: 1e9 }); p.hp = 999; p.hurtCd = 9; game.step(1); }
  const met = t.ev('met'); return { fell: t.ev('fell'), hits: at.map(([e]) => met.filter(n => n === e.nr).length) };
};
test('Meteors: one cast hits a boss that is alone exactly 4 times, and all 14 still fall', () => {
  for (let seed = 1; seed <= 12; seed++) { const { fell, hits } = rain(seed, []); if (fell !== 14 || hits[0] !== 4) return `seed ${seed}: ${fell} fell, ${hits[0]} hits`; }
  return '';
});
test('Meteors: also in a tight group nobody is hit more than 4 times by one cast', () => {
  for (let seed = 1; seed <= 12; seed++) { const { hits } = rain(seed, [[190, 30], [110, -30], [150, 60]]); if (Math.max(...hits) > 4 || Math.min(...hits) < 1) return `seed ${seed}: hits ${hits}`; }
  return '';
});
test('Twin Fists: the breath spreads from 30 to 165 px, and behind it you are safe', () => {
  const s = strike('fists', 150), { game, p, e } = s; let from = 0, to = 0, n = 0;
  for (let i = 0; i < 240 && e.mode !== 'rest'; i++) { if (e.blow?.now) { from ||= e.blow.now; to = e.blow.now; n++; } p.hurtCd = 9; game.step(1); }
  if (Math.abs(from - 30) > 8 || Math.abs(to - 165) > 8 || Math.abs(n / 60 - 0.7) > 0.06) return `from ${from.toFixed(0)} to ${to.toFixed(0)} in ${(n / 60).toFixed(2)}s`;
  const b = strike('fists', 150), at = hitsOn(b, 3, () => { b.p.hurtCd = b.e.blow?.r === 165 ? 0 : 9; if (b.e.blow?.r === 165) { b.p.x = b.e.x + Math.cos(b.e.lungeAng) * -(b.e.r + b.p.r + 6); b.p.y = b.e.y; } }); return at.length ? `behind it: hit at ${at}` : '';
});
const sunOf = game => onGround(game, 'sun')[0];
test('Dark Sun: 1.2 s to grow, 3 s after you at 60 px/s, then it stands still for 1.2 s and bursts once', () => {
  const s = strike('sun', 300), { game, p, e, t } = s; const w = until(game, () => sunOf(game)); if (Math.abs(w / 60 - 1.2) > 0.05) return `it grew for ${(w / 60).toFixed(2)}s`;
  const h = sunOf(game); if (Math.abs(Math.hypot(h.x - e.x, h.y - e.y) - 100) > 6) return 'it does not start 100 px in front'; if (h.r !== 150 || h.reach !== 320) return `rings of ${h.r} and ${h.reach} px`;
  const hold = () => { Object.assign(p, { x: 800, y: 588 + 250, fall: 0, wobble: 0, safe: 0 }); }; Object.assign(h, { x: 800, y: 588 - 250 }); let y = h.y; // far off: no pull
  for (let i = 0; i < 60; i++) { hold(); game.step(1); } if (Math.abs(h.y - y - 60) > 3) return `it follows at ${(h.y - y).toFixed(0)} px/s`;
  for (let i = 0; i < 130; i++) { hold(); game.step(1); } y = h.y; for (let i = 0; i < 55; i++) { hold(); game.step(1); } if (Math.abs(h.y - y) > 0.01) return 'it still moves at the end';
  Object.assign(p, { x: h.x, y: h.y + 150 + p.r - 4, hurtCd: 0, fall: 0, wobble: 0, safe: 0 }); const hp = p.hp, n = until(game, () => !sunOf(game), 60);
  if (n > 20) return 'it does not burst'; const lost = hp - p.hp, want = e.dmg * 1.1; return Math.abs(lost - want) < 0.5 ? '' : `the burst cost ${lost.toFixed(1)}, not ${want.toFixed(1)}`;
});
test('Dark Sun pulls you at 85 px/s inside its dotted ring only, never during a dash or a fall, and never after it stops', () => {
  const pull = (dist, set = {}, left = 4) => { const s = strike('sun', 300), { game, p, e } = s; until(game, () => sunOf(game)); const h = sunOf(game); e.x = 2000; Object.assign(p, { x: 700, y: 588, safe: 0, fall: 0, wobble: 0, ...set }); Object.assign(h, { x: 700 + dist, y: 588, life: left }); game.step(12); return p.x - 700; };
  const near = pull(200); if (Math.abs(near - 17) > 2) return `0.2 s at 200 px: ${near.toFixed(1)} px`; const far = pull(340); if (Math.abs(far) > 0.01) return `at 340 px: ${far.toFixed(1)} px`;
  const still = pull(200, {}, 1.1); if (Math.abs(still) > 0.01) return `after it stopped: ${still.toFixed(1)} px`; const fall = pull(200, { fall: 0.7 }); return Math.abs(fall) < 0.01 ? '' : `in a fall: ${fall.toFixed(1)} px`;
});
test('Dark Sun: walking away gets you out; Gravewing starts nothing else while it is there; it stops pulling when the boss is beaten', () => {
  const s = strike('sun', -200), { game, p, e, t } = s; until(game, () => sunOf(game)); const h = sunOf(game); Object.assign(h, { x: p.x - 60, y: p.y }); e.lungeCd = 0; let busy = false; const hp = p.hp;
  for (let i = 0; i < 260 && sunOf(game); i++) { p.x += 170 / 60; if (p.x > 1000) { p.x -= 300; h.x -= 300; } Object.assign(p, { y: 588, fall: 0, wobble: 0 }); e.x = p.x - 200; e.y = p.y; e.lungeCd = 0; game.step(1); if (e.mode === 'windup' && sunOf(game)) busy = true; }
  if (busy) return 'another skill began'; if (p.hp < hp) return 'a walker is hit';
  const c = strike('sun', 300); until(c.game, () => sunOf(c.game)); c.e.hp = 0; c.game.step(2); const x = c.p.x; c.game.step(30); return Math.abs(c.p.x - x) < 0.01 ? '' : 'it still pulls in the quiet';
});
const upNow = s => s.t.ev('gone(enemies[0])');
test('Falling Sky: it roars 0.8 s, is away for about 5 s, and nothing can touch it there', () => {
  const s = strike('sky', 120), { game, t, p, e } = s; const w = until(game, () => upNow(s)); if (Math.abs(w / 60 - 0.8) > 0.05) return `roars ${(w / 60).toFixed(2)}s`;
  game.step(30); const hp = e.hp; t.ev("hitEnemy(enemies[0], 50, { type: 'fire', style: { dps: 5 }, vx: 1, vy: 0 })"); if (e.hp !== hp) return 'it can be hurt';
  t.shots().push({ x: e.x, y: e.y, vx: 1, vy: 0, r: 8, life: 0.2, dmg: 9, pierce: 0, type: 'fire', style: {}, hit: new Set() }); game.step(2); if (e.hp !== hp || t.shots().length !== 1) return 'a shot stops at it';
  t.ev('player.dirX = 0; player.dirY = 1'); e.x = p.x + 100; e.y = p.y; if (Math.abs(t.ev('aim()') - Math.PI / 2) > 0.01) return 'you still aim at it';
  e.x = p.x; e.y = p.y; p.hurtCd = 0; t.ev('hazards.length = 0'); const me = p.hp; game.step(3); if (p.hp < me) return 'it hurts to stand under it';
  const n = 35 + until(game, () => !upNow(s)); if (Math.abs(n / 60 - 5.3) > 0.12) return `away for ${(n / 60).toFixed(2)}s`; if (e.mode !== 'rest') return e.mode;
  t.ev("hitEnemy(enemies[0], 50, { type: 'fire', style: {}, vx: 1, vy: 0 })"); if (e.hp === hp) return 'on the ground it cannot be hurt'; const r = until(game, () => e.mode !== 'rest'); return Math.abs(r / 60 - 2) < 0.08 ? '' : `rests ${(r / 60).toFixed(2)}s`;
});
test('Falling Sky: 3 waves of rocks a second apart, one on you, up to 4 close by, none on open sky; then it lands where you stood', () => {
  const s = strike('sky', 120), { game, t, p, e } = s, waves = new Map(), known = new Set(); until(game, () => upNow(s)); let mark = 0, spot = null;
  for (let i = 0; i < 400 && upNow(s); i++) { Object.assign(p, { x: 800, y: 588, hurtCd: 9, fall: 0, wobble: 0 }); for (const h of onGround(game, 'rock')) if (!known.has(h)) { known.add(h); const k = Math.round(i / 60 * 10) / 10; waves.set(k, [...(waves.get(k) || []), h]); } if (e.blow && !spot) { spot = { ...e.blow }; mark = i; } game.step(1); }
  const at = [...waves.keys()]; if (at.length !== 3 || Math.abs(at[1] - at[0] - 1) > 0.11 || Math.abs(at[2] - at[1] - 1) > 0.11) return `waves at ${at}`;
  for (const w of waves.values()) { if (w.length < 1 || w.length > 5) return `${w.length} rocks`; if (w.some(h => h.r !== 46 || Math.abs(h.max - 1.1) > 1e-6)) return 'wrong size or time'; if (Math.hypot(w[0].x - 800, w[0].y - 588) > 1) return 'none on you'; for (const h of w.slice(1)) { const d = Math.hypot(h.x - 800, h.y - 588); if (d < 89 || d > 221) return `one at ${d.toFixed(0)} px`; if (!game.groundAt(h.x, h.y)) return 'one on open sky'; } }
  if (!spot || spot.r !== 125 || Math.abs((318 - mark) / 60 - 1.1) > 0.1) return `landing circle: ${JSON.stringify(spot)} at step ${mark}`;
  return Math.hypot(e.x - spot.x, e.y - spot.y) < 1 && Math.hypot(e.x - 800, e.y - 588) < 60 ? '' : `it landed at ${e.x | 0},${e.y | 0}`;
});
test('Falling Sky: rocks hit at most twice and the landing once, also slowed; over open sky it lands on an island', () => {
  for (const slow of [false, true]) { const s = strike('sky', 120), at = hitsOn(s, slow ? 13 : 7, () => { if (slow) slowly(s, 0.5)(); if (s.e.mode === 'rest') leave(s); s.p.safe = 0; const h = onGround(s.game, 'rock')[0]; if (h) { s.p.hurtCd = 0; s.p.x = h.x; s.p.y = h.y; } }); if (at.length > 3 || at.length < 2) return `${slow ? 'slowed: ' : ''}${at.length} hits at ${at}`; }
  const s = strike('sky', 120), { game, p, e, t } = s; until(game, () => upNow(s)); let gap = null; for (let x = 100; x < 1500 && !gap; x += 20) for (let y = 100; y < 1000; y += 20) if (!game.groundAt(x, y + 20)) { gap = { x, y }; break; }
  until(game, () => { Object.assign(p, { ...gap, fall: 0, wobble: 0, hurtCd: 9 }); return !upNow(s); }); return t.ev('isleAt(enemies[0].x, enemies[0].y + FEET)') ? '' : `it lands on the sky at ${e.x | 0},${e.y | 0}`;
});
test('Gravewing on the endless Cloud (its map file is missing) can still use every skill', () => {
  for (const kind of ['fists', 'sun', 'sky']) { const s = duel(150, 0, 'emberkit', [], 'cloud'), { game, t, p } = s; t.enemies().length = 0; const e = t.spawnEnemy('galeraptor', true); e.x = p.x + 150; e.y = p.y; e.raged = true; e.hp = e.maxHp = 1e6; t.ev(`boss = enemies[0]; beginSkill(enemies[0], '${kind}')`); if (until(game, () => e.mode === 'rest') >= 600) return `${kind} never ends`; game.step(300); }
  return '';
});
const AIR_POSES = { idle: [8, 8], fly: [8, 10], punch: [6, 8], breath: [6, 10], sun: [6, 4.2], roar: [5, 6], rise: [4, 12], land: [4, 1.6] };
test('the pictures of Gravewing are all there and as big as the game thinks', () => {
  const have = load().t.ev('AIR_POSES'); if (JSON.stringify(have) !== JSON.stringify(AIR_POSES)) return 'other frames: ' + JSON.stringify(have);
  for (const m in AIR_POSES) { const b = fs.readFileSync(path.join(root, `sprites/boss/gravewing_${m}.png`)), w = b.readUInt32BE(16), h = b.readUInt32BE(20); if (w !== AIR_POSES[m][0] * 192 || h !== 960) return `${m}: ${w}x${h}`; }
  return '';
});
test('Gravewing: every moment of every skill can be drawn, in 8 directions, and drawing changes nothing', () => {
  const seen = new Set();
  for (const [k] of SIDES) for (const kind of ['fists', 'sun', 'sky', 'roar']) {
    const a = k * Math.PI / 4, s = wing(-Math.cos(a) * 150, -Math.sin(a) * 150), { game, t, p, e } = s; let ended = 0;
    for (const m in AIR_POSES) t.ev(`SPRITES['boss/gravewing_${m}'] = { sheet: '${m}', width: ${AIR_POSES[m][0] * 192}, height: 960 }`);
    airScreen(t); t.ev('{ globalThis.__drawn = []; const was = ctx.drawImage; ctx.drawImage = (img, ...all) => { if (AIR_POSES[img.sheet]) __drawn.push([img.sheet, ...all.slice(0, 4)]); return was(img, ...all); }; }');
    if (kind === 'roar') { e.hp = e.maxHp * 0.4; e.lungeCd = 0; } else t.ev(`enemies[0].raged = ${kind === 'sky'}; beginSkill(enemies[0], '${kind}')`);
    for (let i = 0; i < 700 && ended < 200; i++) {
      p.hurtCd = 9; p.fall = p.wobble = 0; game.step(1); if (kind === 'roar') { e.lungeCd = 9; } if (e.mode === 'chase' && !onGround(game, 'sun').length) ended++; if (i % 3) continue;
      e.icy = false; const was = JSON.stringify([e, t.ev('hazards')]); t.ev('draw()'); e.icy = false; const now = JSON.stringify([e, t.ev('hazards')]); if (now !== was) { const a = JSON.parse(was)[0], b = JSON.parse(now)[0]; return `${kind}: drawing changed ${Object.keys(b).filter(f => JSON.stringify(a[f]) !== JSON.stringify(b[f])) || 'hazards'} in ${e.mode}`; }
      const drawn = t.ev('__drawn.splice(0)').filter(d => d[0]); for (const [m, x, y, w, h] of drawn) { seen.add(m); if (w !== 192 || h !== 192 || x < 0 || x + w > AIR_POSES[m][0] * 192 || y < 0 || y > 768) return `${kind}: ${m} cut out at ${x},${y}`; }
      const up = t.ev('gone(enemies[0]) && skyUp(enemies[0]) >= 900'); if (!drawn.length !== up && !e.blow) return `${kind}, ${e.mode}: ${drawn.length} pictures, away ${up}`;
    }
  }
  const missing = Object.keys(AIR_POSES).filter(m => !seen.has(m)); return missing.length ? 'never drawn: ' + missing : '';
});
test('Gravewing: without its pictures the old Galeraptor is drawn, and it is gone from the screen while it is away', () => {
  const s = strike('sky', 100), { game, t, e } = s; airScreen(t); until(game, () => e.mode === 'lunge' && t.ev('skyUp(enemies[0]) >= 900')); for (let i = 0; i < 60 * 6; i++) { game.step(1); t.ev('draw()'); } return '';
});
test("Gravewing's skills have a 3D look", () => {
  const { t } = load(); for (const id of ['fist_hit', 'graveburst', 'rockfall_hit', 'darksun_hit', 'crash_hit']) { if (!t.looks[id]) return 'no look for ' + id; for (const k of [0, 0.5, 1]) t.looks[id]({ x: 0, y: 0, a: 1, t: k, k, R: 95, r: 20, s: 3 }); }
  return '';
});
test('in stage 3 of the Air a huge winged shadow glides over now and then, and only then', () => {
  for (const stage of [1, 2, 3, 4]) { const { t } = sky(800, 588, 860, 588, 'sproutle', stage); let n = 0; airScreen(t); for (let i = 0; i < 120; i++) { t.ev(`time = ${i / 4 + 3}`); if (t.ev('bigWings()')) n++; if (i % 6 === 0) t.ev('draw()'); } if (stage === 3 ? n < 15 || n > 80 : n) return `stage ${stage}: there ${n} of 120 times`; }
  return '';
});
test('a test file that cannot share out its tests says so, instead of passing with nothing run', () => {
  for (const file of ['combat_tests.js', 'arena_tests.js']) { const env = { ...process.env, PART: '0' }; delete env.CLAIMS; if (require('child_process').spawnSync(process.execPath, [path.join(__dirname, file)], { env, stdio: 'ignore' }).status === 0) return `${file} ran nothing and passed`; }
  return '';
});
process.exit(results.every(Boolean) ? 0 : 1);
