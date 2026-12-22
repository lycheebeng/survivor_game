// Combat tests that need a running game: node tools/combat_tests.js  (exit code 1 if any fail)
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
const mapFiles = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(root, m[1]), 'utf8'));
const peek = '\n;globalThis.__t = { looks: typeof fx3d === "undefined" ? null : fx3d.LOOKS, spawnEnemy, SKILLS, hitEnemy, freeze, zoomFor, tileAt, solidAt, orbAt, enemies: () => enemies, shots: () => shots, arena: () => arena, noSpawns: () => { spawnTimer = 1e9; } };';

function load(maps = mapFiles) {
  const noop = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const el = () => ({ classList: { toggle() {} }, innerHTML: '', textContent: '', appendChild() {}, focus() {},
                      firstChild: { focus() {} }, querySelector: () => ({ focus() {} }), getContext: () => noop });
  const ctx = {
    document: { getElementById: el, createElement: el, querySelectorAll: () => [] }, addEventListener() {},
    innerWidth: 800, innerHeight: 600, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame: () => {}, Image: class {},
    console, Math, JSON, Set, Object, Array, String, Number, Infinity,
  };
  ctx.window = ctx; vm.createContext(ctx);
  for (const m of maps) vm.runInContext(m, ctx);
  vm.runInContext(script + peek, ctx);
  return { game: ctx.game, t: ctx.__t };
}
// A quiet scene on the Volcano: no spawns, one enemy where we want it.
function scene(dx, dy, id = 'emberkit') {
  const { game, t } = load();
  game.seed(1); game.start('emberkit', 'volcano'); t.noSpawns();
  const p = game.peek().player, e = t.spawnEnemy(id);
  e.x = p.x + dx; e.y = p.y + dy; e.hp = e.maxHp = 1e6; e.lungeCd = 0;
  return { game, t, p, e };
}
const results = [];
function test(name, fn) { let msg; try { msg = fn(); } catch (e) { msg = 'crashed: ' + e.message; } results.push(!msg); console.log(msg ? 'FAIL' : 'PASS', name, msg ? '- ' + msg : ''); }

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
process.exit(results.every(Boolean) ? 0 : 1);
