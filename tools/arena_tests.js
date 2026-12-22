// Arena tests that need a running game: node tools/arena_tests.js  (exit code 1 if any fail)
// They load index.html the same way tools/sim.js does, then reach inside the game script to set up a scene.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
const mapFiles = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(root, m[1]), 'utf8'));
const peek = '\n;globalThis.__t = { spawnEnemy, dropLoot, SKILLS, coins: () => coins, stageRewards, enemies: () => enemies, effects: () => effects, solidAt, cameraFor, zoomFor, arena: () => arena };';

function load({ W = 800, H = 600, maps = true } = {}) {
  const noop = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const el = () => ({ classList: { toggle() {} }, innerHTML: '', textContent: '', appendChild() {}, focus() {},
                      firstChild: { focus() {} }, querySelector: () => ({ focus() {} }), getContext: () => noop });
  let failed = 0; const handlers = {};
  const ctx = {
    document: { getElementById: el, createElement: el, querySelectorAll: () => [] }, addEventListener: (type, fn) => { handlers[type] = fn; },
    innerWidth: W, innerHeight: H, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame: () => {}, Image: class {},
    console: { ...console, log() {}, assert: ok => { if (!ok) failed++; } }, Math, JSON, Set, Object, Array, String, Number, Infinity,
  };
  ctx.window = ctx; vm.createContext(ctx);
  if (maps) for (const m of mapFiles) vm.runInContext(m, ctx);
  vm.runInContext(script + peek, ctx);
  ctx.game.press = (key, down) => handlers[down ? 'keydown' : 'keyup']({ key, repeat: false });
  return { game: ctx.game, t: ctx.__t, failedChecks: failed };
}

const results = [];
function test(name, fn) { try { const msg = fn(); results.push([!msg, name, msg || ''])} catch (e) { results.push([false, name, 'crashed: ' + e.message]); } }

test('spawns on a big screen are open, off-screen and close to the screen edge', () => {
  const { game, t } = load({ W: 1920, H: 1080 });
  game.seed(1); game.start('emberkit', 'volcano');
  const p = game.peek().player; p.x = 300; p.y = 300;
  const c = t.cameraFor(t.arena(), p, 1920 / t.zoomFor(1920, 1080), 1080 / t.zoomFor(1920, 1080));
  const hw = 960 / t.zoomFor(1920, 1080), hh = 540 / t.zoomFor(1920, 1080); // half of what you see: big windows zoom in
  let bad = 0, far = 0;
  for (let i = 0; i < 300; i++) {
    t.enemies().length = 0; t.spawnEnemy('emberkit');
    const e = t.enemies()[0];
    if (t.solidAt(t.arena(), e.x, e.y) || (Math.abs(e.x - c.x) <= hw && Math.abs(e.y - c.y) <= hh)) bad++;
    if (Math.max(Math.abs(e.x - c.x) - hw, Math.abs(e.y - c.y) - hh) > 400) far++; // more than 400px past the screen edge
  }
  return bad || far > 30 ? `${bad} in a wall or on screen, ${far}/300 scattered far away` : '';
});

test('a screen bigger than the arena never spawns inside a wall', () => {
  const { game, t } = load({ W: 4000, H: 3000 });
  game.seed(2); game.start('emberkit', 'volcano');
  let bad = 0;
  for (let i = 0; i < 200; i++) { t.enemies().length = 0; t.spawnEnemy('emberkit'); const e = t.enemies()[0]; if (t.solidAt(t.arena(), e.x, e.y)) bad++; }
  return bad ? `${bad}/200 spawned in a wall` : '';
});

test('meteors hit enemies you can see when the camera has stopped at a wall', () => {
  const { game, t } = load();
  game.seed(3); game.start('emberkit', 'volcano');
  const p = game.peek().player; p.x = 60; p.y = 60;
  t.enemies().length = 0; t.spawnEnemy('emberkit');
  const e = t.enemies()[0]; e.x = 700; e.y = 500; e.speed = 0; // on screen: the camera is at (400, 300)
  t.SKILLS.meteors.cast(0); game.step(1); // repeat() fires on the next frame
  const warn = t.effects().filter(f => f.fx === 'meteorwarn');
  return warn.length && Math.hypot(warn[0].x - 700, warn[0].y - 500) < 1 ? '' : 'the first meteor did not aim at the visible enemy';
});

test('the game still starts if maps/volcano.js is missing (Volcano falls back to the old endless map)', () => {
  const { game, failedChecks } = load({ maps: false });
  game.seed(4); game.start('emberkit', 'volcano'); game.step(60);
  return failedChecks === 1 ? '' : `expected exactly 1 failed self-check (the missing arena), got ${failedChecks}`;
});

// ---- Stages: three 2-minute stages, a mini-boss in each, then escape through a gate; the boss comes last ----
const quiet = g => { const s = g.peek(); s.player.hp = s.player.maxHp = 1e9; s.player.level = 999; s.team.length = 0; return s; }; // can't die, attack or level up
function run(game, seconds, watch = () => {}) { for (let i = 0; i < seconds * 60; i++) { game.step(1); if (watch(game.peek())) return true; } return false; }
function stage(n = 1, seed = 1) { const env = load(); env.game.seed(seed); env.game.start('emberkit', 'volcano'); if (n > 1) env.game.skipToWave(n); quiet(env.game); return env; }
const toGate = game => { const { player, exit } = game.peek(); player.x = exit.x + exit.inX * 60; player.y = exit.y + exit.inY * 60; return exit; }; // 60px in front of it
const walkOut = game => { const e = toGate(game), k = e.inX ? (e.inX > 0 ? 'ArrowLeft' : 'ArrowRight') : (e.inY > 0 ? 'ArrowUp' : 'ArrowDown'); game.press(k, true); game.step(40); game.press(k, false); };

test('from every tile, monsters come only from vents and wall cracks, off-screen, even the giant', () => {
  for (const [W, H] of [[800, 600], [1920, 1080], [900, 1600]]) {
    const { game, t } = load({ W, H }); game.seed(5); game.start('emberkit', 'volcano');
    const A = t.arena(), z = t.zoomFor(W, H), p = game.peek().player;
    for (let r = 1; r < A.rows - 1; r++) for (let c = 1; c < A.cols - 1; c++) for (const giant of [false, true]) {
      p.x = (c + 0.5) * 32; p.y = (r + 0.5) * 32; t.enemies().length = 0;
      const e = t.spawnEnemy('emberkit', giant), cam = t.cameraFor(A, p, W / z, H / z);
      if (Math.abs(e.x - cam.x) - e.r < W / z / 2 && Math.abs(e.y - cam.y) - e.r < H / z / 2) return `${W}x${H}: seen appearing from tile ${c},${r}`;
      const ec = Math.floor(e.x / 32), er = Math.floor(e.y / 32), near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => A.grid[er + b][ec + a]);
      if (near[0] !== 'V' && !near.includes('X')) return `spawned away from a vent at ${ec},${er}`;
    }
  }
  return '';
});
test('a stage lasts 2:00 with no break, then one gate opens and the fight goes on', () => {
  const { game } = stage(); let early = '';
  run(game, 119.5, s => { if (s.state !== 'PLAYING' || s.exit) early = `${s.state} at ${s.waveTime}`; return early; });
  if (early) return early;
  run(game, 1); const s = game.peek();
  if (!s.exit) return 'no gate opened';
  run(game, 20); return game.peek().state === 'PLAYING' && game.peek().wave === 1 && game.peek().exit === s.exit ? '' : 'the escape did not wait for you';
});
test('all 4 gates get used, and never the same one twice in a row', () => {
  const seen = new Set(), clear = s => { s.enemies.length = 0; }; // no monsters needed here, and it runs much faster
  for (let seed = 1; seed <= 12; seed++) {
    const { game } = stage(1, seed); run(game, 121, clear); const a = game.peek().exit; seen.add(a.x + ',' + a.y);
    walkOut(game); game.skipToWave(2); run(game, 121, clear); const b = game.peek().exit; seen.add(b.x + ',' + b.y);
    if (a.x === b.x && a.y === b.y) return `seed ${seed} repeated a gate`;
  }
  return seen.size === 4 ? '' : `only ${seen.size} gates used`;
});
test('a closed gate does nothing; the open one takes you to a pick, the start tile and the next stage', () => {
  const { game, t } = stage(); run(game, 121); const open = game.peek().exit;
  const { player } = game.peek();
  for (const g of t.arena().gates) if (g !== open) { player.x = g.x + g.inX * 28; player.y = g.y + g.inY * 28; game.step(2); if (game.peek().state !== 'PLAYING') return 'a closed gate let you out'; }
  walkOut(game); let s = game.peek();
  if (s.state !== 'LEVEL_UP') return `state ${s.state} after the gate`;
  if (s.enemies.length || s.exit) return 'enemies or the open gate were left behind';
  const st = t.arena().start; if (Math.hypot(s.player.x - (st[0] + .5) * 32, s.player.y - (st[1] + .5) * 32) > 40) return 'not back at the start';
  for (let i = 0; i < 9 && game.peek().state === 'LEVEL_UP'; i++) { game.press('1', true); game.press('1', false); }
  run(game, 6); s = game.peek();
  return s.state === 'PLAYING' && s.wave === 2 ? '' : `then ${s.state} stage ${s.wave}`;
});
test('dashing into the open gate works, and the dash does not carry on afterwards', () => {
  const { game } = stage(); run(game, 121); const e = toGate(game), p = game.peek().player;
  p.dirX = -e.inX; p.dirY = -e.inY; p.dashCd = 0; game.press('q', true); game.step(12);
  return game.peek().state === 'LEVEL_UP' && p.dashLeft <= 0 ? '' : `${game.peek().state}, dash left ${p.dashLeft}`;
});
test('a level-up on the same frame as the gate does not lose the pick or the next stage', () => {
  const { game } = load(); game.seed(1); game.start('emberkit', 'volcano'); const s = game.peek(); s.player.hp = s.player.maxHp = 1e9; s.player.level = 999;
  run(game, 121); const e = game.peek().exit; s.player.level = 1; s.player.xp = 0; s.pickups.length = 0;
  const off = (e.inX ? e.w : e.h) / 2 + s.player.r + 1; s.player.x = e.x + e.inX * off; s.player.y = e.y + e.inY * off; s.player.xp = 60; // touching the gate, with enough XP for 3 levels: both count on the next frame
  game.step(1); if (game.peek().exit || s.player.level !== 2) return 'not the same frame'; let picks = 0;
  for (let i = 0; i < 600 && game.peek().wave === 1; i++) { if (game.peek().state === 'LEVEL_UP') { picks++; game.press('1', true); game.press('1', false); } else game.step(1); }
  return game.peek().wave === 2 && picks >= 6 && s.player.level === 4 ? '' : `${game.peek().state}, ${picks} picks`;
});
test('mini-bosses: one in stages 1 and 2, two in stage 3, none with the boss; evolved and tough', () => {
  for (const [n, want] of [[1, 1], [2, 1], [3, 2], [4, 0]]) {
    const { game } = stage(n), seen = new Set(); let at = 0;
    run(game, 119, s => { for (const e of s.enemies) if (e.mini && !seen.has(e)) { seen.add(e); at = at || s.waveTime; } });
    if (seen.size !== want) return `stage ${n}: ${seen.size} mini-bosses`;
    if (n < 3 && Math.abs(at - 60) > 1) return `stage ${n}: arrived at ${at}`;
    for (const e of seen) if (game.SPECIES[e.id].evolvesTo || e.boss || e.maxHp < game.SPECIES[e.id].hp * 3) return `stage ${n}: a weak mini-boss`;
  }
  return '';
});
test('the mini-boss still comes when 300 enemies are already out', () => {
  const { game, t } = stage(); while (t.enemies().length < 300) t.spawnEnemy('emberkit');
  run(game, 61); return game.peek().enemies.some(e => e.mini) ? '' : 'no mini-boss';
});
test('during the escape more monsters come, and they run faster', () => {
  const { game, t } = stage(); run(game, 100); t.enemies().length = 0; run(game, 15); const before = t.enemies().length;
  run(game, 6); t.enemies().length = 0; run(game, 15); const after = t.enemies().length;
  if (after < before * 1.3) return `${before} in 15s before, ${after} during`;
  const e = t.enemies()[0], p = game.peek().player; t.enemies().length = 1; p.x = 24.5 * 32; p.y = 26.5 * 32; e.x = p.x - 300; e.y = p.y; e.mode = 'chase'; e.lungeCd = 1e9; e.kx = e.ky = 0;
  const { x, y } = e; game.step(1); return Math.hypot(e.x - x, e.y - y) * 60 > e.speed * 1.1 ? '' : 'no faster';
});
const kill = (t, n, o = {}, owner) => { for (let i = 0; i < n; i++) t.dropLoot(Object.assign(t.spawnEnemy(o.id || 'emberkit'), o), owner); t.enemies().length = 0; }; // n monsters die where they spawned
const floorCoins = game => game.peek().pickups.reduce((a, p) => a + (p.coin ? p.v : 0), 0);
test('kills once the gate is open give no XP, no coins and no orb levels, so staying behind is no way to farm', () => {
  const { game, t } = stage(), s = game.peek(), m = { id: 'blazefang', level: 1, kills: 0 };
  const loot = () => { s.pickups.length = 0; const xp = s.player.xp, lvl = m.level; s.team.push(m); kill(t, 60, {}, m); s.team.length = 0; return [s.player.xp - xp, m.level - lvl, floorCoins(game) > 0]; };
  const before = loot(); game.peek().pickups.length = 0; run(game, 121); if (!game.peek().exit) return 'no gate';
  s.pickups = game.peek().pickups; const after = loot();
  return before.join() === '60,4,true' && after.join() === '0,0,false' ? '' : `XP, orb levels, coins from 60 kills: ${before} before, ${after} during the escape`;
});
test('in the arena kills give XP at once and drop no gems; open maps still drop gems and never coins', () => {
  const { game, t } = stage(), p = game.peek().player; kill(t, 50); kill(t, 1, { id: 'blazefang' });
  if (p.xp !== 53) return `${p.xp} XP from 50 small and 1 evolved`;
  if (game.peek().pickups.some(g => !g.coin)) return 'gems in the arena';
  const o = load(); o.game.seed(1); o.game.start('drizzlet', 'cloud'); kill(o.t, 50);
  return o.game.peek().pickups.length === 50 && !floorCoins(o.game) && o.game.peek().player.xp === 0 ? '' : 'the open map changed';
});
test('XP from a kill opens the level-up pick, one pick for each level', () => {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'volcano'); const p = game.peek().player; kill(t, 25); game.step(1); let picks = 0; // 10 + 15 XP = 2 levels
  for (let i = 0; i < 9 && game.peek().state === 'LEVEL_UP'; i++) { picks++; game.press('1', true); game.press('1', false); }
  return picks === 2 && p.level === 3 && p.xp === 0 && game.peek().state === 'PLAYING' ? '' : `${picks} picks, level ${p.level}, ${p.xp} XP left`;
});
test('coins: some monsters drop one, evolved ones drop more, a mini-boss drops a pile even during the escape', () => {
  const { game, t } = stage(), drop = (n, o) => { game.peek().pickups.length = 0; kill(t, n, o); return floorCoins(game); };
  const small = drop(200), evolved = drop(200, { id: 'blazefang' }), pile = drop(1, { id: 'blazefang', mini: true });
  if (!(small > 20 && small < 150 && evolved > small * 1.5 && pile >= 10)) return `${small} from 200 small, ${evolved} from 200 evolved, ${pile} from a mini-boss`;
  run(game, 121); return drop(1, { id: 'blazefang', mini: true }) === pile ? '' : 'no pile during the escape';
});
test('the boss stage has no timer, so its monsters drop no coins', () => {
  const { game, t } = stage(4); game.peek().pickups.length = 0; kill(t, 200); return floorCoins(game) ? 'coins' : '';
});
test('near coins fly to you and are counted, far ones stay; a new run starts with none', () => {
  const { game, t } = stage(), { player, pickups } = game.peek();
  pickups.push({ x: player.x + 80, y: player.y, r: 6, v: 3, coin: true }, { x: player.x + 200, y: player.y, r: 6, v: 5, coin: true });
  run(game, 1); if (t.coins() !== 3 || floorCoins(game) !== 5) return `${t.coins()} collected, ${floorCoins(game)} on the floor`;
  if (player.xp) return 'coins gave XP';
  game.start('emberkit', 'volcano'); return t.coins() || floorCoins(game) ? 'coins carried into a new run' : '';
});
test('after the gate: floor coins vanish, the card pays collected coins plus bonuses once, then the element pick', () => {
  const { game, t } = stage(), { player } = game.peek(); run(game, 121);
  game.peek().pickups.push({ x: player.x, y: player.y, r: 6, v: 7, coin: true }); game.step(2);
  game.peek().pickups.push({ x: 100, y: 100, r: 6, v: 50, coin: true });
  const had = t.coins(); walkOut(game); const s = game.peek();
  if (floorCoins(game)) return 'coins left on the floor';
  if (s.state !== 'LEVEL_UP' || s.choices.length !== 1) return `no card: ${s.state}, ${s.choices}`;
  const paid = t.coins() - had; if (paid <= 0) return 'no bonus';
  game.press('1', true); game.press('1', false);
  return game.peek().choices?.length === 4 && t.coins() === had + paid ? '' : `then ${game.peek().choices}, ${t.coins()} coins`;
});
test('bonuses: more for a later stage, for beating every mini-boss, and for a quick escape', () => {
  const { t } = stage();
  const sum = (...a) => t.stageRewards(...a).reduce((n, row) => n + row[1], 0); // stage, mini-bosses beaten, seconds the escape took
  const slow = sum(1, 0, 60);
  return slow > 0 && sum(2, 0, 60) > slow && sum(1, 1, 60) > slow && sum(1, 0, 5) > slow && sum(3, 1, 60) === sum(3, 0, 60) ? '' : 'wrong bonuses';
});
test('monsters are tougher in stage 3, as your attacks have grown a lot by then', () => {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'volcano');
  const hp = n => { game.skipToWave(n); return t.spawnEnemy('emberkit').maxHp / (1 + game.peek().time / 90) / game.SPECIES.emberkit.hp; };
  const got = [2, 3, 4].map(n => +hp(n).toFixed(2)); return got.join() === '1,1.6,1.6' ? '' : 'HP times ' + got;
});
test('after stage 3 comes the boss, with no timer; beating it wins', () => {
  const { game } = stage(3); run(game, 121); walkOut(game);
  for (let i = 0; i < 9 && game.peek().state === 'LEVEL_UP'; i++) { game.press('1', true); game.press('1', false); }
  quiet(game); run(game, 6); let s = game.peek();
  if (!s.boss || s.wave !== 4) return `stage ${s.wave}, boss ${!!s.boss}`;
  quiet(game); run(game, 130); s = game.peek(); if (s.exit || s.state !== 'PLAYING') return 'the boss stage timed out';
  s.boss.hp = 0; game.step(1); return game.peek().state === 'VICTORY' ? '' : game.peek().state;
});
test('a new run after an escape starts with the gate closed', () => {
  const { game } = stage(); run(game, 121); game.start('emberkit', 'volcano'); return game.peek().exit ? 'gate still open' : '';
});
test('every gate can be reached from the start without touching lava', () => {
  const { t } = stage(), A = t.arena(), seen = new Set(), q = [A.start];
  while (q.length) { const [c, r] = q.pop(), k = c + ',' + r; if (seen.has(k) || !'.=V'.includes(A.grid[r][c])) continue; seen.add(k); q.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]); }
  return A.gates.length === 4 && A.gates.every(g => seen.has(Math.floor((g.x + g.inX * 32) / 32) + ',' + Math.floor((g.y + g.inY * 32) / 32))) ? '' : 'a gate is cut off';
});
test('the open maps keep their waves: a break at 1:15, a boss in wave 5', () => {
  const { game } = load(); game.seed(1); game.start('drizzlet', 'cloud'); quiet(game); run(game, 75.2);
  if (game.peek().state !== 'LEVEL_UP') return game.peek().state;
  game.skipToWave(5); return game.peek().boss ? '' : 'no boss';
});

for (const [ok, name, msg] of results) console.log(ok ? 'PASS' : 'FAIL', name, msg ? '- ' + msg : '');
process.exit(results.every(r => r[0]) ? 0 : 1);
