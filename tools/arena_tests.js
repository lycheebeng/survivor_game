// Arena tests that need a running game: node tools/arena_tests.js  (exit code 1 if any fail)
// They load index.html the same way tools/sim.js does, then reach inside the game script to set up a scene.
// All tests: 4 processes side by side, each doing every 4th test. Only some: node tools/arena_tests.js wading
const only = process.argv[2] || '', PARTS = 4;
if (!only && !process.env.PART) {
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
const peek = '\n;globalThis.__t = { ev: code => eval(code), UPGRADES, WARES, COINS, pickSpawnSpecies, lavaLean, enterRoom, xpNeeded, spawnEnemy, dropLoot, hitEnemy, PAIRS, TIERS, SKILLS, coins: () => coins, setCoins: n => { coins = n; }, stageRewards, enemies: () => enemies, effects: () => effects, solidAt, inLava, cameraFor, zoomFor, arena: () => arena, arenas: () => ARENAS };';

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
  if (maps) for (const m of maps === true ? mapFiles : mapFiles.filter(maps)) vm.runInContext(m, ctx);
  vm.runInContext(script + peek, ctx);
  ctx.game.press = (key, down) => handlers[down ? 'keydown' : 'keyup']({ key, repeat: false });
  return { game: ctx.game, t: ctx.__t, failedChecks: failed };
}

const claim = n => { try { fs.mkdirSync(path.join(process.env.CLAIMS, String(n))); return true; } catch (err) { if (err.code === 'EEXIST') return false; throw err; } };
const results = [];
let count = 0;
function test(name, fn) {
  if (only ? !name.includes(only) : !claim(count++)) return;
  try { const msg = fn(); results.push([!msg, name, msg || ''])} catch (e) { results.push([false, name, 'crashed: ' + e.message]); }
}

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

const tap = (game, n) => { game.press(String(n), true); game.press(String(n), false); };
// Holds the right arrow down the backstage carpet: takes choice 1 in every popup, buys nothing in the shop, and stops when the next stage starts
function walkBackstage(game, seconds = 30) {
  const from = game.peek().wave; let picks = 0;
  for (let i = 0; i < seconds * 60 && game.peek().wave === from; i++) {
    const s = game.peek();
    if (s.state === 'LEVEL_UP') { picks++; tap(game, lastIfShop(s.choices)); }
    else { game.press('ArrowRight', true); game.step(1); }
  }
  game.press('ArrowRight', false); return picks;
}
const lastIfShop = c => ['Leave the shop', 'Done'].includes(c.at(-1)) ? c.length : 1; // buys nothing: leaves a shop, takes choice 1 anywhere else
const popups = game => { for (let i = 0; i < 20; i++) { if (game.peek().state !== 'LEVEL_UP') game.step(1); if (game.peek().state !== 'LEVEL_UP') return; tap(game, lastIfShop(game.peek().choices)); } }; // until no popup is left
function backstage(seed = 1) { const env = stage(1, seed); run(env.game, 121); walkOut(env.game); tap(env.game, 1); return env; } // past the stage card, in the room
const stepOn = game => { const { player, exit } = game.peek(); player.x = exit.x; player.y = exit.y; game.step(1); }; // onto the pad you should go to next
function shop(seed = 1, money = 0) { const env = backstage(seed); stepOn(env.game); popups(env.game); env.game.step(1); env.t.setCoins(money); stepOn(env.game); return env; }
const press = (game, name) => tap(game, game.peek().choices.indexOf(name) + 1);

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
  if (s.enemies.length || s.exit === open) return 'enemies or the open gate were left behind';
  const st = t.arena().start; if (Math.hypot(s.player.x - (st[0] + .5) * 32, s.player.y - (st[1] + .5) * 32) > 40) return 'not back at the start';
  walkBackstage(game); s = game.peek();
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
  game.step(1); if (game.peek().exit === e || s.player.level !== 2) return 'not the same frame'; const picks = walkBackstage(game);
  return game.peek().wave === 2 && picks === 8 && s.player.level === 4 ? '' : `${game.peek().state}, ${picks} picks`;
});
test('mini-bosses: one in stages 1 and 2, two in stage 3, none with the boss; normal species, but tough', () => {
  for (const [n, want] of [[1, 1], [2, 1], [3, 2], [4, 0]]) {
    const { game } = stage(n), seen = new Set(); let at = 0;
    run(game, 119, s => { for (const e of s.enemies) if (e.mini && !seen.has(e)) { seen.add(e); e.freshHp = game.SPECIES.emberkit.hp * (1 + s.time / 90); at = at || s.waveTime; } });
    if (seen.size !== want) return `stage ${n}: ${seen.size} mini-bosses`;
    if (n < 3 && Math.abs(at - 60) > 1) return `stage ${n}: arrived at ${at}`;
    for (const e of seen) if (!game.SPECIES[e.id].evolvesTo) return `stage ${n}: an evolved mini-boss`; else if (e.boss || e.maxHp < e.freshHp * 5) return `stage ${n}: a weak mini-boss`;
  }
  return '';
});
test('the Volcano sends only normal monsters, in every stage and with the boss', () => {
  for (const n of [1, 2, 3, 4]) {
    const { game, t } = stage(n);
    for (let i = 0; i < 200; i++) t.spawnEnemy(t.pickSpawnSpecies());
    const bad = t.enemies().filter(e => !e.boss && !game.SPECIES[e.id].evolvesTo).length;
    if (bad) return `stage ${n}: ${bad} evolved`;
  }
  return '';
});
test('a level-up card gives half of what the shop gives', () => {
  const { game, t } = stage(), { player: p, stats } = game.peek(), by = (list, name) => list.find(u => u.name === name);
  const change = (use, read) => { Object.assign(stats, { power: 1, haste: 1 }); Object.assign(p, { speed: 100, hp: 50, maxHp: 100 }); const a = read(); use(); return read() - a; };
  for (const [card, ware, read, scale] of [['Power', 'Attack', () => stats.power, 100], ['Haste', 'Cooldown', () => stats.haste, 100], ['Swift Feet', 'Speed', () => p.speed, 1],
    ['Vitality', 'Max HP', () => p.maxHp, 1], ['Vitality', 'Max HP', () => p.hp, 1]]) {
    const c = by(t.UPGRADES, card), w = by(t.WARES, ware), got = change(c.apply, read) * scale, shop = change(w.buy, read) * scale;
    if (Math.abs(got - shop / 2) > 0.1) return `${card} gives ${got}, the shop ${shop}`;
    for (const [text, n] of [[c.text, got], [w.text, shop]]) if (!text.includes(String(+Math.abs(n).toFixed(1)))) return `"${text}" does not say ${n}`;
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
test('later stages still pay what evolved monsters used to pay', () => {
  const { game, t } = stage(3), p = game.peek().player, xp = p.xp; kill(t, 1);
  if (Math.abs(p.xp - xp - 1.5) > 1e-9) return `${p.xp - xp} XP for a kill`;
  game.peek().pickups.length = 0; kill(t, 2000); const each = floorCoins(game) / 2000, want = t.COINS.chance * 1.5;
  return Math.abs(each / want - 1) < 0.1 ? '' : `${each} coins per kill, not ${want}`;
});
test('kills once the gate is open give no XP and no coins, so staying behind is no way to farm', () => {
  const { game, t } = stage(), s = game.peek();
  const loot = () => { game.peek().pickups.length = 0; const xp = s.player.xp; kill(t, 60); return [s.player.xp - xp, floorCoins(game) > 0]; };
  const before = loot(); game.peek().pickups.length = 0; run(game, 121); if (!game.peek().exit) return 'no gate';
  const after = loot();
  return before.join() === '60,true' && after.join() === '0,false' ? '' : `XP, coins from 60 kills: ${before} before, ${after} during the escape`;
});
test('in the arena kills give XP at once and drop no gems; open maps still drop gems and never coins', () => {
  const { game, t } = stage(), p = game.peek().player; kill(t, 50); kill(t, 1, { id: 'blazefang' });
  if (p.xp !== 53) return `${p.xp} XP from 50 small and 1 evolved`;
  if (game.peek().pickups.some(g => !g.coin)) return 'gems in the arena';
  const o = load(); o.game.seed(1); o.game.start('drizzlet', 'cloud'); kill(o.t, 50);
  return o.game.peek().pickups.length === 50 && !floorCoins(o.game) && o.game.peek().player.xp === 0 ? '' : 'the open map changed';
});
test('XP from a kill opens the level-up pick, one pick for each level', () => {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'volcano'); const p = game.peek().player; kill(t, 20); game.step(1); let picks = 0; // 5 + 15 XP = 2 levels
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
test('after the gate: floor coins vanish, the card pays collected coins plus bonuses once, and waits for you', () => {
  const { game, t } = stage(), { player } = game.peek(); run(game, 121);
  game.peek().pickups.push({ x: player.x, y: player.y, r: 6, v: 7, coin: true }); game.step(2);
  game.peek().pickups.push({ x: 100, y: 100, r: 6, v: 50, coin: true });
  const had = t.coins(); walkOut(game); const s = game.peek();
  if (floorCoins(game)) return 'coins left on the floor';
  if (s.state !== 'LEVEL_UP' || s.choices.length !== 1) return `no card: ${s.state}, ${s.choices}`;
  const paid = t.coins() - had; if (paid <= 0) return 'no bonus';
  game.press('1', true); game.press('1', false);
  return game.peek().state === 'WAVE_BREAK' && t.coins() === had + paid ? '' : `then ${game.peek().choices}, ${t.coins()} coins`;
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
  const got = [2, 3, 4].map(n => +hp(n).toFixed(2)); return got.join() === '0.14,0.2,0.6' ? '' : 'HP times ' + got;
});
test('after stage 3 comes the boss, with no timer; beating it wins', () => {
  const { game } = stage(3); run(game, 121); walkOut(game);
  walkBackstage(game); quiet(game); let s = game.peek();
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
// ---- Backstage: after the stage card you walk past the element shrine and the shop to the door ----
test('backstage waits for you: no countdown and no monsters, and the door is shut until you have used the shrine', () => {
  const { game, t } = backstage(), room = t.arena(); run(game, 30); let s = game.peek();
  if (s.state !== 'WAVE_BREAK' || s.wave !== 1 || s.enemies.length) return `${s.state}, stage ${s.wave}, ${s.enemies.length} monsters after 30s`;
  const push = () => { const g = room.gates[0]; s.player.x = g.x - 60; s.player.y = g.y; game.press('ArrowRight', true); game.step(40); game.press('ArrowRight', false); };
  push(); if (game.peek().wave !== 1) return 'the door was open before the shrine';
  stepOn(game); if (game.peek().choices?.length !== 4) return `shrine: ${game.peek().choices}`;
  popups(game); if (game.peek().team.length !== 1) return 'no new element';
  push(); s = game.peek(); // the shop can be skipped
  return s.wave === 2 && s.state === 'PLAYING' && t.arena() !== room ? '' : `${s.state}, stage ${s.wave}`;
});
test('the shrine gives one free element per visit, and a new visit has it again', () => {
  const { game } = backstage(), p = game.peek().player, { x, y } = game.peek().exit; stepOn(game); popups(game);
  p.x = x - 150; game.step(2); p.x = x; p.y = y; game.step(2); if (game.peek().choices?.at(-1) !== 'Done') return 'a second free element'; popups(game);
  walkBackstage(game); quiet(game); run(game, 121); walkOut(game); tap(game, 1); stepOn(game);
  return game.peek().choices?.length === 4 ? '' : 'no shrine after stage 2';
});
test('time backstage does not make the monsters tougher', () => {
  const hp = wait => { const { game, t } = backstage(); run(game, wait); walkBackstage(game); t.enemies().length = 0; return t.spawnEnemy('emberkit').maxHp; };
  const a = hp(0), b = hp(120); return Math.abs(a - b) < 0.01 ? '' : `${a} HP, but ${b} after waiting`;
});
test('a new run started backstage begins in the Volcano', () => {
  const { game, t } = backstage(); game.start('emberkit', 'volcano'); game.step(5); const s = game.peek();
  return t.arena().cols === 50 && s.state === 'PLAYING' && s.wave === 1 && !s.exit ? '' : `${s.state}, ${t.arena().cols} tiles wide`;
});
test('without maps/backstage.js the Volcano falls back to the endless map, with one failed self-check', () => {
  const { game, t, failedChecks } = load({ maps: m => !m.includes('ARENAS.backstage') }); game.seed(4); game.start('emberkit', 'volcano'); game.step(60);
  return !t.arena() && failedChecks === 1 ? '' : `arena ${!!t.arena()}, ${failedChecks} failed`;
});
const WARES = ['Max HP', 'Attack', 'Defence', 'Speed', 'Cooldown', 'Magnet', 'Heal'];
test('enemy shots and hazards are gone in the corridor, a new stage and a new run', () => {
  const { game } = stage(1), put = () => { const s = game.peek(), o = { kind: 'fire', x: s.player.x + 300, y: s.player.y, vx: 0, vy: 0, r: 5, life: 99, dmg: 1 }; s.foeShots.push({ ...o }); s.hazards.push({ ...o }); };
  const left = () => game.peek().foeShots.length + game.peek().hazards.length;
  run(game, 121); put(); if (left() < 2) return `put 2, found ${left()}`; // others may be in the air
  walkOut(game); if (!game.peek().choices || left()) return `${left()} left in the corridor`;
  put(); walkBackstage(game); if (game.peek().wave !== 2 || left()) return `${left()} left in stage 2`;
  put(); game.start('emberkit', 'volcano'); return left() ? `${left()} left in a new run` : '';
});
test('the shop sells 4 different items, a revive and a reroll; with no coins you can only leave', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const { game, t } = shop(seed), c = [...game.peek().choices];
    if (c.length !== 7 || new Set(c.slice(0, 4)).size !== 4 || !c.slice(0, 4).every(n => WARES.includes(n)) || c.slice(4).join() !== 'Revive,Reroll,Leave the shop') return c.join();
    c.slice(0, 4).forEach(n => seen.add(n));
    for (let i = 1; i <= 6; i++) tap(game, i);
    if (t.coins() !== 0 || game.peek().choices?.join() !== c.join()) return 'bought something with no coins';
    tap(game, 7); if (game.peek().state !== 'WAVE_BREAK') return 'could not leave';
  }
  const { game } = shop(7, 1e6); for (let i = 0; i < 12; i++) { press(game, 'Reroll'); game.peek().choices.slice(0, 4).forEach(n => seen.add(n)); }
  return seen.size === 7 ? '' : `only ${[...seen]} in 7 shops and 12 rerolls`;
});
test('the same item costs more each time, and the reroll fee rises but starts low again at the next shop', () => {
  const { game, t } = shop(1, 1e6), cost = name => { const had = t.coins(); press(game, name); return had - t.coins(); };
  const item = game.peek().choices.slice(0, 4).find(n => n !== 'Heal'), a = [cost(item), cost(item), cost(item)], b = [cost('Reroll'), cost('Reroll')];
  if (!(a[0] > 0 && a[1] > a[0] && a[2] > a[1])) return `${item}: ${a}`;
  if (!(b[0] > 0 && b[1] > b[0])) return `reroll: ${b}`;
  press(game, 'Leave the shop'); walkBackstage(game); quiet(game); run(game, 121); walkOut(game); tap(game, 1); stepOn(game); popups(game); game.step(1); t.setCoins(1e6); stepOn(game);
  const again = cost('Reroll'); return again === b[0] ? '' : `next shop: reroll ${again}`;
});
test('every item does what it says', () => {
  const { game, t } = shop(1, 1e6), s = game.peek(), p = s.player, got = new Set(); p.maxHp = 100; p.hp = 10; press(game, 'Reroll'); // the cards are drawn again now that you are hurt
  for (let i = 0; i < 80 && got.size < 7; i++) {
    for (const name of game.peek().choices.slice(0, 4)) {
      if (got.has(name)) continue; got.add(name); p.hp = 10;
      const was = { ...s.stats, hp: p.hp, maxHp: p.maxHp, speed: p.speed }; press(game, name); const now = { ...s.stats, hp: p.hp, maxHp: p.maxHp, speed: p.speed };
      const good = { 'Max HP': now.maxHp > was.maxHp, Attack: now.power > was.power, Defence: now.taken < was.taken, Speed: now.speed > was.speed, Cooldown: now.haste < was.haste, Magnet: now.magnet > was.magnet, Heal: now.hp > was.hp && now.maxHp === was.maxHp }[name];
      if (!good) return `${name} did nothing`;
    }
    press(game, 'Reroll');
  }
  return got.size === 7 ? '' : `only saw ${[...got]}`;
});
test('the heal is not sold at full HP', () => {
  for (let seed = 1; seed < 20; seed++) { const { game, t } = shop(seed, 500); if (!game.peek().choices.includes('Heal')) continue; press(game, 'Heal'); return t.coins() === 500 ? '' : 'paid for nothing'; }
  return 'never saw a heal';
});
test('defence lowers the damage of hits and lava; the magnet pulls coins from further away', () => {
  const hit = taken => { const { game, t } = stage(), p = game.peek().player; game.peek().stats.taken = taken; t.enemies().length = 0; const e = t.spawnEnemy('emberkit'), hp = p.hp = 1000; e.x = p.x; e.y = p.y; game.step(1); return hp - p.hp; };
  const burn = taken => { const { game } = stage(), p = game.peek().player; game.peek().stats.taken = taken; p.hp = 1000; p.x = 3 * 32; p.y = 2.5 * 32; game.step(1); return 1000 - p.hp; };
  if (!(hit(1) > 0 && Math.abs(hit(0.5) * 2 - hit(1)) < 1e-6)) return `hits: ${hit(1)} and ${hit(0.5)}`;
  if (!(burn(1) > 0 && Math.abs(burn(0.5) * 2 - burn(1)) < 1e-6)) return `lava: ${burn(1)} and ${burn(0.5)}`;
  const { game, t } = stage(), { player, pickups, stats } = game.peek(); stats.magnet = 2; pickups.push({ x: player.x + 150, y: player.y, r: 6, v: 3, coin: true }); run(game, 1);
  return t.coins() === 3 ? '' : 'the magnet is no stronger';
});
test('the revive saves you once at half HP with a moment of safety, and is never sold again', () => {
  const { game, t } = shop(1, 1e6), p = game.peek().player; press(game, 'Revive');
  if (game.peek().choices.includes('Revive')) return 'still on sale'; press(game, 'Leave the shop'); walkBackstage(game); p.maxHp = 100; p.hp = 0; game.step(1);
  if (game.peek().state !== 'PLAYING' || p.hp !== 50) return `${game.peek().state} with ${p.hp} HP`;
  const e = t.spawnEnemy('emberkit'); e.x = p.x; e.y = p.y; game.step(30); if (p.hp !== 50) return 'hit right after the revive';
  quiet(game); run(game, 121); walkOut(game); tap(game, 1); stepOn(game); popups(game); game.step(1); t.setCoins(1e6); stepOn(game);
  if (game.peek().choices.includes('Revive')) return 'sold a second time'; press(game, 'Leave the shop'); walkBackstage(game);
  p.hp = 0; game.step(1); if (game.peek().state !== 'GAME_OVER') return 'a second life'; 
  game.start('emberkit', 'volcano'); game.peek().player.hp = 0; game.step(1); return game.peek().state === 'GAME_OVER' ? '' : 'the revive carried into a new run';
});
test('the shop stays closed while you stand on its pad; step off and on again to reopen it', () => {
  const { game } = shop(), p = game.peek().player, x = p.x; press(game, 'Leave the shop'); run(game, 2);
  if (game.peek().state !== 'WAVE_BREAK') return 'opened again by itself';
  p.x = x - 150; game.step(2); p.x = x; game.step(2); return game.peek().choices?.at(-1) === 'Leave the shop' ? '' : 'did not reopen';
});
// ---- Orbs: an orb gives you its skill; its power comes from cards and from upgrades bought at the shrine ----
test('orbs have no levels: kills and level-up cards never train them', () => {
  const { game, t } = load(); game.seed(1); game.start('emberkit', 'volcano'); const { team, player } = game.peek(); player.hp = player.maxHp = 1e9;
  if ('level' in team[0]) return 'an orb still has a level';
  let cards = 0;
  for (let i = 0; i < 40; i++) { player.xp = player.level * 10 - 5; game.step(1); if (game.peek().choices.length !== 3) return 'not 3 cards'; if (game.peek().choices.some(c => /Train/.test(c))) return 'a Train card'; cards++; tap(game, 1); t.enemies().length = 0; }
  return cards === 40 && team[0].id === 'emberkit' ? '' : `${cards} level-ups, orb is ${team[0].id}`;
});
test('each level-up gives +2 max HP and +2 HP', () => {
  const { game } = load(); game.seed(1); game.start('emberkit', 'volcano'); const p = game.peek().player; p.hp = 50; p.xp = 10; game.step(1);
  return p.level === 2 && p.maxHp === 102 && p.hp === 52 ? '' : `level ${p.level}, HP ${p.hp}/${p.maxHp}`;
});
test('every 30 seconds 1.2 times as many monsters come, and it keeps climbing in the next stage', () => {
  const { game, t } = stage(), counts = [0, 0, 0, 0];
  const count = i => { for (let f = 0; f < 1800; f++) { game.step(1); counts[i] = (counts[i] || 0) + t.enemies().filter(e => !e.mini).length; t.enemies().length = 0; } };
  for (let i = 0; i < 4; i++) count(i);
  game.skipToWave(2); quiet(game); game.step(1); t.enemies().length = 0; count(4);
  const ratios = counts.slice(1).map((n, i) => n / counts[i]);
  return ratios.every(x => Math.abs(x - 1.2) < 0.08) ? '' : `${counts} monsters, ratios ${ratios.map(x => x.toFixed(2))}`;
});
// Casts one skill at a monster that stands still, and looks at it right after the first hit
function castOn(skill, orbs = {}) {
  const { game, t } = stage(); t.enemies().length = 0; const { player: p } = game.peek(); Object.assign(game.peek().orbs, orbs); p.level = 1; p.dirX = 1; p.dirY = 0;
  const e = t.spawnEnemy('emberkit'); e.x = p.x + 40; e.y = p.y; e.speed = 0; e.lungeCd = 1e9; e.hp = e.maxHp = 1e6; t.SKILLS[skill].cast(0);
  for (let i = 0; i < 400 && e.hp === 1e6; i++) { game.step(1); t.enemies().length = 1; }
  return { lost: 1e6 - e.hp, slow: e.slowBy, stun: Math.max(0, (e.stunUntil || 0) - game.peek().time), kick: Math.hypot(e.kx, e.ky) };
}
test('each element upgrades its own skills, and a pair skill gets both: fire damage, water slow, air push, earth stun', () => {
  const { t } = load(), uses = {};
  for (const el in t.TIERS) for (const id of t.TIERS[el]) uses[id] = [el];
  for (const pair in t.PAIRS) uses[t.PAIRS[pair]] = pair.split('+');
  const wrong = [];
  for (const id in uses) {
    const a = castOn(id); if (!a.lost) return id + ' never hit';
    for (const el of ['fire', 'water', 'air', 'earth']) {
      const b = castOn(id, { [el]: 3 }), got = [b.lost > a.lost * 1.01, b.slow < a.slow - 0.01, b.kick > a.kick * 1.01, b.stun > 0], want = ['fire', 'water', 'air', 'earth'].map(x => x === el && uses[id].includes(el));
      if (id === 'tornado' && el === 'air') continue; // it pulls instead of pushing: see the next test
      if (got.join() !== want.join()) wrong.push(`${id} with ${el}: ${got}`);
    }
  }
  return wrong.join('; ');
});
test('air makes the Tornado pull harder', () => {
  const x = air => { const { game, t } = stage(); t.enemies().length = 0; game.peek().orbs.air = air; const p = game.peek().player, e = t.spawnEnemy('emberkit'); e.x = p.x; e.y = p.y - 60; e.speed = 0; e.lungeCd = 1e9; e.hp = 1e6; t.SKILLS.tornado.cast(0); game.step(10); return e.y - p.y + 60; };
  return x(3) > x(0) * 1.2 ? '' : `pulled ${x(0)} and ${x(3)}px`;
});
test('the basic shots of an orb get its element too', () => {
  const lost = fire => { const { game, t } = load(); game.seed(1); game.start('emberkit', 'volcano'); game.peek().orbs.fire = fire; const p = game.peek().player, e = t.spawnEnemy('emberkit'); e.x = p.x + 80; e.y = p.y; e.speed = 0; e.lungeCd = 1e9; e.hp = 1e6; for (let i = 0; i < 200 && e.hp === 1e6; i++) game.step(1); return 1e6 - e.hp; };
  return lost(0) > 0 && lost(2) > lost(0) * 1.2 ? '' : `${lost(0)} and ${lost(2)} damage`;
});
test('earth stuns for 0.2, 0.4, 0.6 seconds: no walking, no lunge, no damage, and no endless stun', () => {
  const rock = { type: 'earth', style: {}, vx: 1, vy: 0 };
  for (const n of [1, 2, 3]) {
    const { game, t } = stage(); t.enemies().length = 0; const p = game.peek().player, e = t.spawnEnemy('emberkit'); game.peek().orbs.earth = n; e.hp = 1e6; e.x = p.x + 60; e.y = p.y; e.lungeCd = 0; game.step(2);
    if (e.mode !== 'windup') return 'no wind-up to stop'; t.hitEnemy(e, 1, rock); if (e.mode !== 'chase') return 'the stun did not stop the wind-up';
    e.x = p.x + 5; const x = e.x, hp = p.hp; let still = 0; while (still < 200) { game.step(1); if (e.x !== x) break; if (p.hp !== hp) return 'a stunned monster hurt you'; still++; t.hitEnemy(e, 1, rock); }
    if (Math.abs(still / 60 - 0.2 * n) > 0.04) return `level ${n}: ${(still / 60).toFixed(2)}s`;
  }
  const { game, t } = stage(4), b = game.peek().boss; game.peek().orbs.earth = 5; t.hitEnemy(b, 1, rock); const x = b.x, y = b.y; game.step(5); return b.x !== x || b.y !== y ? '' : 'the giant was stunned';
});
test('a weak slow does not wipe out a stronger one', () => {
  const { game, t } = stage(), e = t.spawnEnemy('emberkit'), hit = (slow, slowTime) => t.hitEnemy(e, 0, { type: 'water', style: { slow, slowTime }, vx: 1, vy: 0 });
  hit(0.15, 2); hit(0.5, 1); if (e.slowBy !== 0.15) return 'overwritten'; run(game, 2.1); e.hp = 1e6; hit(0.5, 1); return e.slowBy === 0.5 ? '' : 'the old slow never ended';
});
const orbMenu = (seed = 1, money = 0) => { const env = backstage(seed); stepOn(env.game); tap(env.game, 1); tap(env.game, 1); env.t.setCoins(money); env.game.step(1); return env; }; // took fire at the shrine again
test('after the free element, the shrine sells one upgrade for 30 coins, for an element you have', () => {
  const { game, t } = orbMenu(1, 1000), own = new Set(game.peek().team.map(m => game.SPECIES[m.id].type)), total = () => Object.values(game.peek().orbs).reduce((a, b) => a + b);
  const c = game.peek().choices; if (!c || c.length !== own.size + 1 || c.at(-1) !== 'Done') return `choices: ${c}`;
  tap(game, 1); if (t.coins() !== 970 || total() !== 1) return `paid ${1000 - t.coins()} for ${total()}`;
  if (game.peek().state !== 'WAVE_BREAK') return 'the menu stayed open';
  const p = game.peek().player, x = p.x; p.x = x - 150; game.step(2); p.x = x; game.step(2); if (game.peek().state !== 'WAVE_BREAK') return 'a second upgrade in the same corridor';
  game.start('emberkit', 'volcano'); return total() === 0 ? '' : 'levels carried into a new run';
});
test('each level needs 10 more XP than the last: 5, 15, 25...', () => {
  const { t } = orbMenu(1, 0), need = [1, 2, 3, 10, 20].map(t.xpNeeded).join(); return need === '5,15,25,95,195' ? '' : need;
});
test('leaving the shrine without buying keeps your upgrade: step on again to use it', () => {
  const { game } = orbMenu(1, 1000), p = game.peek().player, x = p.x; tap(game, game.peek().choices.length); run(game, 1); if (game.peek().state !== 'WAVE_BREAK') return 'opened again by itself';
  p.x = x - 150; game.step(2); p.x = x; game.step(2); return game.peek().choices?.at(-1) === 'Done' ? '' : 'did not reopen';
});
test('the price doubles with each level of that element only: 30, 60, 120, 240, 480', () => {
  for (const [fire, water, want] of [[0, 4, 30], [1, 0, 60], [2, 0, 120], [3, 0, 240], [4, 0, 480]]) {
    const { game, t } = orbMenu(1, 1000), p = game.peek().player, x = p.x; tap(game, game.peek().choices.length); Object.assign(game.peek().orbs, { fire, water });
    p.x = x - 150; game.step(2); p.x = x; game.step(2); tap(game, 1); if (1000 - t.coins() !== want) return `fire +${fire + 1} cost ${1000 - t.coins()}`;
  }
  return '';
});
test('the next corridor sells an upgrade again, now at the doubled price; an element stops at its highest level', () => {
  const { game, t } = orbMenu(1, 1000), { orbs } = game.peek(); tap(game, 1);
  const again = () => { t.enterRoom(); stepOn(game); tap(game, 1); tap(game, 1); game.step(1); };
  again(); if (game.peek().choices?.at(-1) !== 'Done') return `no menu: ${game.peek().choices}`;
  const had = t.coins(), n = orbs.fire; tap(game, 1); if (had - t.coins() !== 30 * 2 ** n || orbs.fire !== n + 1) return `paid ${had - t.coins()} for fire ${orbs.fire}`;
  again(); orbs.fire = 5; tap(game, game.peek().choices.length); const p = game.peek().player, x = p.x; p.x = x - 150; game.step(2); p.x = x; game.step(2);
  const c = t.coins(); tap(game, 1); return t.coins() === c && orbs.fire === 5 ? '' : 'sold past the highest level';
});
test('without enough coins the shrine sells nothing', () => {
  const { game, t } = orbMenu(1, 5); for (let i = 1; i < game.peek().choices.length; i++) tap(game, i);
  return t.coins() === 5 && Object.values(game.peek().orbs).every(n => n === 0) ? '' : 'sold anyway';
});
test('the open maps keep their waves: a break at 1:15, a boss in wave 5', () => {
  const { game } = load(); game.seed(1); game.start('drizzlet', 'cloud'); quiet(game); run(game, 75.2);
  if (game.peek().state !== 'LEVEL_UP') return game.peek().state;
  game.skipToWave(5); return game.peek().boss ? '' : 'no boss';
});

test('light from lava: shadows and lit edges point away from the nearest lava, and fade out far from it', () => {
  const { t } = load(), A = { tile: 32, grid: ['.........', '.........', '~........', '.........', '.........'] };
  const near = t.lavaLean(A, 60, 80), below = t.lavaLean(A, 16, 130), far = t.lavaLean(A, 280, 80);
  if (!(near.x > 0.95 && Math.abs(near.y) < 0.1)) return `right of the lava it points to ${near.x}, ${near.y}`;
  if (!(below.y > 0.95)) return `below the lava it points to ${below.x}, ${below.y}`;
  return near.k > 0.2 && near.k <= 1 && far.k === 0 ? '' : `strength near ${near.k}, far ${far.k}`;
});

// ---- The Sea: a closed beach (maps/sea.js), played like the Volcano ----
const without = (...names) => load({ maps: f => !names.some(n => f.includes(`ARENAS.${n} =`)) });
const seaMap = () => load().t.arenas().sea;
function beach(n = 1, seed = 1, screen = {}) { const env = load(screen); env.game.seed(seed); env.game.start('emberkit', 'sea'); if (n > 1) env.game.skipToWave(n); quiet(env.game); return env; }
test('the Sea is a closed arena with four gates', () => {
  const A = seaMap(); if (!A) return 'no Sea arena';
  if (A.rows !== 34 || A.cols !== 50 || A.grid.some(row => row.length !== 50)) return `${A.cols}x${A.rows} tiles`;
  const open = A.grid.flatMap((row, r) => [...row].filter((ch, c) => (!r || !c || r === 33 || c === 49) && !'#G'.includes(ch)));
  if (open.length) return `holes in the wall: ${open}`;
  const sides = [A.grid[0], A.grid[33], A.grid.map(row => row[0]).join(''), A.grid.map(row => row[49]).join('')].map(x => x.split('G').length - 1);
  if (sides.join() !== '4,4,4,4' || A.grid.join('').split('G').length !== 17) return `gate tiles per side: ${sides}`;
  return A.sea && A.grid[A.start[1]][A.start[0]] === '.' ? '' : 'the start is not dry sand';
});
test('Sea monsters come out of deep water on all sides, where you cannot see them', () => {
  const { t } = load(), A = t.arenas().sea; if (!A) return 'no Sea arena';
  const V = A.grid.flatMap((row, r) => [...row].flatMap((ch, c) => ch === 'V' ? [[c, r]] : []));
  if (V.length !== 18 || A.spawns.length !== 18) return `${V.length} bubbling spots`;
  const shallow = V.filter(([c, r]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => '~V'.includes(A.grid[r + b][c + a])).length < 3);
  if (shallow.length) return `not in deep water: ${shallow.join(' ')}`;
  for (const [W, H] of [[1120, 620], [800, 600]]) for (let r = 1; r < 33; r++) for (let c = 1; c < 49; c++) {
    const cam = t.cameraFor(A, { x: (c + 0.5) * 32, y: (r + 0.5) * 32 }, W, H);
    const hidden = A.spawns.filter(p => Math.abs(p.x - cam.x) > W / 2 || Math.abs(p.y - cam.y) > H / 2).length;
    if (hidden < 6) return `only ${hidden} hidden from tile ${c},${r} in ${W}x${H}`;
  }
  return '';
});
test('in the Sea, monsters appear unseen in any window, and never in a wall', () => {
  for (const [W, H] of [[320, 400], [1280, 720], [900, 1600], [3840, 1080]]) {
    const { game, t } = beach(1, 1, { W, H }), A = t.arena(), z = t.zoomFor(W, H), p = game.peek().player; if (!A) return 'no Sea arena';
    for (let r = 1; r < 33; r += 2) for (let c = 1; c < 49; c += 2) for (const giant of [false, true]) {
      p.x = (c + 0.5) * 32; p.y = (r + 0.5) * 32; t.enemies().length = 0;
      const e = t.spawnEnemy('emberkit', giant), cam = t.cameraFor(A, p, W / z, H / z);
      if (t.solidAt(A, e.x, e.y)) return `in a wall at ${e.x},${e.y}`;
      if (Math.abs(e.x - cam.x) - e.r < W / z / 2 && Math.abs(e.y - cam.y) - e.r < H / z / 2) return `${W}x${H}: seen appearing from tile ${c},${r}`;
    }
  }
  return '';
});
const tileMiddle = (A, ch) => { const r = A.grid.findIndex(row => row.includes(ch)); return [(A.grid[r].indexOf(ch) + 0.5) * 32, (r + 0.5) * 32]; };
test('sea water does not burn like lava', () => {
  const { t } = load(), { sea, volcano } = t.arenas(); if (!sea) return 'no Sea arena';
  const burns = [...'~12V'].filter(ch => t.inLava(...tileMiddle(sea, ch), sea));
  return burns.length ? `burns on ${burns}` : t.inLava(...tileMiddle(volcano, '~'), volcano) ? '' : 'the lava of the Volcano went cold';
});
test('the ship, rocks and palms block your way', () => {
  const { t } = load(), A = t.arenas().sea; if (!A) return 'no Sea arena';
  const open = [...'SRP'].filter(ch => !t.solidAt(A, ...tileMiddle(A, ch)));
  return open.length ? `you can walk through ${open}` : '';
});
test('the Sea sends some evolved monsters, more in each stage; the Volcano still none', () => {
  const share = (map, n) => { const { game, t } = load(); game.seed(1); game.start('emberkit', map); if (n > 1) game.skipToWave(n);
    let k = 0; for (let i = 0; i < 1000; i++) if (!game.SPECIES[t.pickSpawnSpecies()].evolvesTo) k++; return k / 1000; };
  const got = [1, 2, 3, 4].map(n => share('sea', n)), want = [0.1, 0.2, 0.3, 0.3];
  return got.every((x, i) => Math.abs(x - want[i]) < 0.04) && share('volcano', 3) === 0 ? '' : `shares ${got}`;
});
const seaStage = n => { const l = load(); l.game.seed(1); l.game.start('emberkit', 'sea'); if (n > 1) l.game.skipToWave(n); return l; };
test('each stage of the Sea adds its own monsters, about 6 in 10; nobody else meets them', () => {
  const own = ['drizzlet', 'skimpup', 'lumibell', 'reefling'], grown = { torrentail: 'drizzlet', breakrunner: 'skimpup', stormbell: 'lumibell', reefbrute: 'reefling' };
  const want = [, ['drizzlet', 'skimpup'], ['drizzlet', 'skimpup', 'lumibell'], own, ['drizzlet', 'skimpup']];
  for (const n of [1, 2, 3, 4]) {
    const { t } = seaStage(n), count = {}; for (let i = 0; i < 2000; i++) { const id = t.pickSpawnSpecies(), base = grown[id] || id; count[base] = (count[base] || 0) + 1; }
    if (own.some(id => !!count[id] !== want[n].includes(id)) || count.gloamlure) return `stage ${n}: ${JSON.stringify(count)}`;
    const share = own.reduce((sum, id) => sum + (count[id] || 0), 0) / 2000; if (Math.abs(share - 0.7) > 0.04) return `stage ${n}: ${share} of the Sea`; // 0.6, and a quarter of the rest is water too
  }
  for (const map of ['volcano', 'cloud']) { const { game, t } = load(); game.seed(1); game.start('emberkit', map); for (let i = 0; i < 1000; i++) { const id = t.pickSpawnSpecies(); if (game.SPECIES[id].style) return `${id} on ${map}`; } }
  const { game } = load(); return game.BASE_FORMS.join() === 'emberkit,drizzlet,gustling,sproutle' ? '' : `starters: ${game.BASE_FORMS}`;
});
test('a Lumibell in play always has a partner, and the pair costs two turns', () => {
  const { game, t } = seaStage(3); let pairs = 0;
  for (let i = 0; i < 60 * 50 && pairs < 3; i++) {
    game.peek().player.hp = 1e6; const before = t.enemies().length, had = new Set(t.enemies()); game.step(1); const fresh = t.enemies().filter(e => !had.has(e) && !e.mini); if (!fresh.length) continue;
    const bells = fresh.filter(e => game.SPECIES[e.id].style === 'bubble'); if (!bells.length) { if (fresh.length !== 1) return `${fresh.length} at once`; continue; }
    if (bells.length !== 2 || bells[0].mate !== bells[1]) return `${bells.length} Lumibells came`;
    pairs++; const wait = t.ev('spawnTimer'), one = t.ev('spawnEvery()'); if (Math.abs(wait - one * 2) > 0.02) return `next one after ${wait}, usually ${one}`;
  }
  return pairs ? '' : 'none came';
});
test('the mini-boss of the Sea is a Gloamlure, in every stage', () => {
  for (const n of [1, 2, 3]) { const { t } = seaStage(n); t.ev('spawnMini()'); const e = t.enemies().find(x => x.mini); if (e?.id !== 'gloamlure') return `stage ${n}: ${e?.id}`; if (Math.abs(e.r - 32.5) > 0.1) return `its radius is ${e.r}`; }
  return '';
});
test('without maps/sea.js, or without the corridor, the Sea is the old endless map', () => {
  if (!load().t.arenas().sea) return 'no Sea arena to begin with';
  for (const gone of ['sea', 'backstage']) {
    const { game, t } = without(gone);
    if (t.arenas().sea) return `still an arena without ${gone}.js`;
    if (gone === 'sea' && !t.arenas().volcano) return 'the Volcano lost its arena too';
    game.seed(4); game.start('drizzlet', 'sea'); game.step(3600);
    if (t.arena() || game.peek().time < 1) return `the endless Sea did not run without ${gone}.js`;
  }
  return '';
});

const wetShare = (game, A, level) => { let wet = 0, all = 0; for (let y = 34; y < A.h - 32; y += 6) for (let x = 34; x < A.w - 32; x += 6) { all++; if (game.inSea(x, y, level)) wet++; } return wet / all * 100; };
test('the tide covers 26, 41 and 57 percent of the Sea', () => {
  const { game, t } = beach(), got = [0.5, 1.5, 2.5].map(level => wetShare(game, t.arena(), level));
  return got.every((x, i) => Math.abs(x - [26, 41, 57][i]) <= 1) ? '' : `covers ${got.map(x => x.toFixed(1))}`;
});
test('the tide in the Sea rises slowly at the start of a stage', () => {
  const near = (a, b) => Math.abs(a - b) < 0.02;
  const { game } = beach(), T = () => game.peek().tide; game.step(120); if (T() !== 0.5) return `stage 1 is at ${T()}`;
  game.skipToWave(2); if (T() !== 0.5) return `stage 2 began at ${T()}`;
  game.step(60); if (!near(T(), 0.8)) return `after 1 s: ${T()}`;
  game.step(180); if (T() !== 1.5) return `after 4 s: ${T()}`;
  game.skipToWave(3); game.step(300); game.skipToWave(4); if (T() !== 2.5) return `the boss stage began at ${T()}`;
  game.step(60); if (T() !== 2.5) return `the boss stage is at ${T()}`;
  game.start('emberkit', 'sea'); return T() === 0.5 ? '' : `a new run began at ${T()}`;
});
test('every gate and all dry ground of the Sea can be reached without swimming, at every tide', () => {
  const { game, t } = beach(), A = t.arena();
  for (const level of [0.5, 1.5, 2.5]) {
    const dry = (c, r) => { const x = (c + 0.5) * 32, y = (r + 0.5) * 32; return c >= 0 && r >= 0 && c < A.cols && r < A.rows && (A.grid[r][c] === 'G' || !t.solidAt(A, x, y) && !game.inSea(x, y, level)); };
    const seen = new Set([A.start.join()]), todo = [A.start];
    while (todo.length) { const [c, r] = todo.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [c + a, r + b]; if (dry(...k) && !seen.has(k.join())) { seen.add(k.join()); todo.push(k); } } }
    const cut = []; for (let r = 0; r < A.rows; r++) for (let c = 0; c < A.cols; c++) if (dry(c, r) && !seen.has(`${c},${r}`)) cut.push(`${c},${r}`);
    if (cut.length) return `at tide ${level} you cannot walk to ${cut.slice(0, 6).join(' ')} (${cut.length} tiles)`;
  }
  return '';
});
// How far you and two monsters get in one second at a place in the Sea, heading right from tile c, r
function pace(c, r) {
  const { game, t } = beach(), p = game.peek().player, x = (c + 0.5) * 32, y = r * 32, list = t.enemies();
  const far = id => { p.x = x + 330; p.y = y; list.length = 0; const e = t.spawnEnemy(id); e.x = x; e.y = y; e.lungeCd = 1e9; e.hp = 1e9; const from = e.x, v = e.speed; game.step(30); list.length = 0; return (e.x - from) / (v / 2); };
  const kit = far('emberkit'), drop = far('drizzlet');
  p.x = x; p.y = y; game.press('ArrowRight', true); game.step(60); game.press('ArrowRight', false);
  return [(p.x - x) / 170, kit, drop];
}
test('wading in the Sea: you and most monsters go at 60%, water monsters at 150%, all at 100% on planks and sand', () => {
  const near = (got, want) => got.every((v, i) => Math.abs(v - want[i]) < 0.04);
  const water = pace(3, 31.6), planks = pace(2, 16), sand = pace(6, 24.2);
  if (!near(water, [0.6, 0.6, 1.5])) return `in water: ${water}`;
  return near(planks, [1, 1, 1]) && near(sand, [1, 1, 1]) ? '' : `planks ${planks}, sand ${sand}`;
});
test('water in the Sea does not shorten a leap: it goes as far as its warning shows', () => {
  const leap = (c, r) => { const { game, t } = beach(), p = game.peek().player, x = (c + 0.5) * 32, y = r * 32; t.enemies().length = 0; p.x = x + 100; p.y = y;
    const e = t.spawnEnemy('emberkit'); e.x = x; e.y = y; e.hp = 1e9; e.lungeCd = 0; let from = null, far = 0;
    for (let i = 0; i < 240; i++) { game.step(1); if (e.mode === 'lunge') from ??= e.x; if (from !== null && e.mode === 'rest') { far = e.x - from; break; } } return far; };
  const wet = leap(3, 31.6), dry = leap(6, 24.2); return dry > 40 && Math.abs(wet - dry) < 6 ? '' : `${wet}px in water, ${dry}px on sand`;
});
test('no hidden pools in the Sea arena or its corridor', () => {
  const { game, t } = beach(), p = game.peek().player;
  const slow = () => { const A = t.arena(); let tried = 0, bad = 0;
    for (let y = 60; y < A.h - 60 && tried < 40; y += 6) for (let x = 60; x < A.w - 60 && tried < 40; x += 6) {
      if (!game.inPool(x, y) || game.inSea(x, y + 20) || [-24, 0, 24].some(d => t.solidAt(A, x + d, y) || t.solidAt(A, x, y + d) || t.solidAt(A, x + d, y + d) || t.solidAt(A, x + d, y - d))) continue;
      p.x = x; p.y = y; t.enemies().length = 0; game.press('ArrowRight', true); game.step(1); game.press('ArrowRight', false); tried++; if (Math.abs(p.x - x - 170 / 60) > 0.01) bad++;
    } return tried < 40 ? `only ${tried} spots to try` : bad ? `slow at ${bad} of 40 dry spots` : ''; };
  const beachBad = slow(); if (beachBad) return `beach: ${beachBad}`;
  t.enterRoom(); const roomBad = slow(); return roomBad && `corridor: ${roomBad}`;
});
test('the title screen explains both arenas and warns about the sharks', () => {
  const help = html.slice(html.indexOf('<div id="title"'), html.indexOf('id="record"')), missing = ['In the Volcano and the Sea: 3 stages', 'water rises', 'sharks', 'planks'].filter(w => !help.includes(w));
  return missing.length ? `the help does not say: ${missing.join(', ')}` : '';
});

for (const [ok, name, msg] of results) console.log(ok ? 'PASS' : 'FAIL', name, msg ? '- ' + msg : '');
process.exit(results.every(r => r[0]) ? 0 : 1);
