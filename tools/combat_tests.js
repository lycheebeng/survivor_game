// Combat tests that need a running game: node tools/combat_tests.js  (exit code 1 if any fail)
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
const mapFiles = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(root, m[1]), 'utf8'));
const peek = '\n;globalThis.__t = { looks: typeof fx3d === "undefined" ? null : fx3d.LOOKS, spawnEnemy, SKILLS, hitEnemy, freeze, zoomFor, tileAt, solidAt, orbAt, enemies: () => enemies, shots: () => shots, arena: () => arena, noSpawns: () => { spawnTimer = 1e9; }, ev: code => eval(code) };';

function load(maps = mapFiles) {
  const handlers = {}, noop = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const el = () => ({ classList: { toggle() {} }, innerHTML: '', textContent: '', appendChild() {}, focus() {},
                      firstChild: { focus() {} }, querySelector: () => ({ focus() {} }), getContext: () => noop });
  const ctx = {
    document: { getElementById: el, createElement: el, querySelectorAll: () => [] }, addEventListener: (type, fn) => { handlers[type] = fn; },
    innerWidth: 800, innerHeight: 600, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame: () => {}, Image: class {},
    console, Math, JSON, Set, Object, Array, String, Number, Infinity,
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
function scene(dx, dy, id = 'emberkit', map = 'volcano') {
  const { game, t } = load();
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
  for (const id of ['emberkit', 'drizzlet', 'gustling', 'sproutle', 'blazefang', 'torrentail', 'galeraptor', 'thornwarden']) for (const mini of [false, true]) {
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
  const { game, t, all } = duel(300, 0, 'blazefang'); all[0].x += 5000; const b = t.ev("spawnEnemy('blazefang', true)"), p = game.peek().player;
  b.x = p.x + 250; b.y = p.y; wind(b, 'leap', 0.05); until(game, () => b.mode === 'rest'); return fires(game).length ? 'it did' : '';
});
process.exit(results.every(Boolean) ? 0 : 1);
