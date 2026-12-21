// Headless play-tester: runs the real game code from index.html with no screen, and a bot that plays
// with the real controls (arrow keys, Q dash, W/E/R skills, number keys in popups). Not invincible.
// Usage: node tools/sim.js [runs=5] [seed=1]
// Prints one line per run, then a summary. Exit code 1 if a run crashes, a self-check fails, or runs aren't repeatable.
const fs = require('fs'), path = require('path'), vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
// Files the page loads with <script src="..."> (the arena maps), run first, the same way the browser does
const extraScripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(__dirname, '..', m[1]), 'utf8'));

// Just enough fake browser for the game to run: drawing calls do nothing, saves live in memory.
function loadGame() {
  const handlers = {}, store = {};
  const noop = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const el = () => ({ classList: { toggle() {} }, innerHTML: '', textContent: '', appendChild() {}, focus() {},
                      firstChild: { focus() {} }, querySelector: () => ({ focus() {} }), getContext: () => noop });
  let failedChecks = 0;
  const ctx = {
    document: { getElementById: el, createElement: el, querySelectorAll: () => [] },
    addEventListener: (type, fn) => { handlers[type] = fn; },
    innerWidth: 800, innerHeight: 600, // spawn distance depends on screen size, so keep it fixed
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    performance: { now: () => 0 }, requestAnimationFrame: () => {}, Image: class {},
    console: { ...console, assert: (ok, msg) => { if (!ok) { failedChecks++; console.log('SELF-CHECK FAILED:', msg); } } },
    Math, JSON, Set, Object, Array, String, Number, Infinity,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const extra of extraScripts) vm.runInContext(extra, ctx);
  vm.runInContext(script, ctx);
  const key = (k, down) => handlers[down ? 'keydown' : 'keyup']?.({ key: k, repeat: false });
  return { game: ctx.game, key, failedChecks: () => failedChecks };
}

// The bot's own dice, seeded too, so a whole sim run repeats exactly.
function botRng(seed) {
  let s = seed >>> 0;
  return () => { let t = s = (s + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function playRun(env, starter, seed) {
  const { game, key } = env, R = botRng(seed + 999);
  const P = () => game.peek();
  const held = new Set();
  let lava = false; // set once the map is picked
  function steer(dx, dy) { // snap a wanted direction to the 8 arrow-key directions, pressing/releasing real keys
    const want = new Set();
    if (lava && !dx && !dy && game.inLava(P().player.x, P().player.y)) dx = 1; // never stand still in lava
    if (dx || dy) {
      let o = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
      { // like a player who can see the map: turn the least it takes so the next 50px stay dry and clear of walls
        const { x, y } = P().player;
        const dry = a => { const px = x + Math.cos(a) * 50, py = y + Math.sin(a) * 50; return !game.solidAt(px, py) && !(lava && game.inLava(px, py)); };
        const turn = [0, 1, -1, 2, -2, 3, -3, 4].find(k => dry(o + k * Math.PI / 4));
        if (turn !== undefined) o += turn * Math.PI / 4;
      }
      const sx = Math.round(Math.cos(o)), sy = Math.round(Math.sin(o));
      if (sx > 0) want.add('ArrowRight'); if (sx < 0) want.add('ArrowLeft');
      if (sy > 0) want.add('ArrowDown'); if (sy < 0) want.add('ArrowUp');
    }
    for (const k of held) if (!want.has(k)) { key(k, false); held.delete(k); }
    for (const k of want) if (!held.has(k)) { key(k, true); held.add(k); }
  }
  const tap = k => { key(k, true); key(k, false); };

  game.seed(seed);
  const open = Object.keys(game.MAPS).filter(id => game.isOpen(id, game.SPECIES[starter].type));
  const mapId = open[Math.floor(R() * open.length)];
  game.start(starter, mapId);
  lava = game.MAPS[mapId].pool === 'lava'; // shallow water only slows, so the bot wades through it
  const use = { Q: 0, W: 0, E: 0, R: 0, levelUps: 0 };
  let spin = 1;
  for (let i = 0; i < 60 * 900; i++) { // 15 minutes of game time at most
    let s = P();
    if (s.state === 'VICTORY' || s.state === 'GAME_OVER') break;
    if (s.state === 'LEVEL_UP') { tap(String(1 + Math.floor(R() * s.choices.length))); use.levelUps++; continue; } // level-ups and wave rewards
    if (i % 600 === 0) spin = -spin;
    const { player, team, enemies, pickups, boss, stats } = s;
    let ax = 0, ay = 0, near = 0, closest = Infinity;
    const keep = Math.min(...team.map(m => game.SPECIES[m.id].range)) * stats.range * 0.6; // stay inside the team's reach
    for (const e of enemies) {
      const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) - e.r;
      closest = Math.min(closest, d);
      if (d < keep) { near++; const w = 1 / Math.max(20, d) ** 2; ax += dx * w; ay += dy * w; }
    }
    // run from the crowd while circling, grab gems when calm, otherwise go find fights
    if (near) {
      let fx = ax - ay * spin * 0.6, fy = ay + ax * spin * 0.6;
      const A = game.arenaSize();
      if (A) { // in a walled arena, a player can see the walls: lean back toward the middle instead of running into a corner
        const f = Math.hypot(fx, fy) || 1, edge = 350;
        fx /= f; fy /= f;
        fx += Math.max(0, edge - player.x) / edge - Math.max(0, player.x - (A.w - edge)) / edge;
        fy += Math.max(0, edge - player.y) / edge - Math.max(0, player.y - (A.h - edge)) / edge;
      }
      steer(fx, fy);
    }
    else {
      const g = pickups.find(g => Math.hypot(g.x - player.x, g.y - player.y) < 300);
      const e = boss || enemies[0];
      if (g) steer(g.x - player.x, g.y - player.y);
      else if (e && closest > keep * 1.4) steer(e.x - player.x, e.y - player.y);
      else steer(0, 0);
    }
    const slot = team.findIndex(m => m.skillCd <= 0);
    if (slot >= 0 && (near > 3 || (boss && closest < 400)) && enemies.length) {
      const t = enemies.reduce((a, e) => Math.hypot(e.x - player.x, e.y - player.y) < Math.hypot(a.x - player.x, a.y - player.y) ? e : a);
      steer(t.x - player.x, t.y - player.y); game.step(1); // aim first: skills go the way you last moved
      if (P().state !== 'PLAYING' && P().state !== 'WAVE_BREAK') continue;
      tap('wer'[slot]); use['WER'[slot]]++;
    }
    if (closest < 30 && player.hp < player.maxHp * 0.6 && player.dashCd <= 0) { tap('q'); use.Q++; }
    game.step(1);
  }
  for (const k of held) key(k, false);
  const s = P();
  const state = s.state === 'VICTORY' || s.state === 'GAME_OVER' ? s.state : 'TIMEOUT'; // still alive after 15 minutes
  return { starter, map: mapId, seed, state, wave: s.wave, time: s.time, level: s.player.level, hp: Math.max(0, Math.round(s.player.hp)),
           team: s.team.map(m => m.id), ...use, opened: [...s.progress.unlocked] };
}

const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const runs = +(process.argv[2] || 5), seed0 = +(process.argv[3] || 1);
const env = loadGame(); // one game for all runs, so map unlocks carry over like real play
const t0 = Date.now(), results = [];
let ok = true;
for (let r = 0; r < runs; r++) {
  const starter = env.game.BASE_FORMS[r % 4];
  try { results.push(playRun(env, starter, seed0 + r)); }
  catch (err) { ok = false; console.log(`run ${r + 1} CRASHED:`, err.stack); continue; }
  const x = results.at(-1);
  console.log(`${String(r + 1).padStart(2)}. seed ${String(x.seed).padEnd(4)} ${x.starter.padEnd(9)} ${x.map.padEnd(8)} ${x.state.padEnd(9)} wave ${x.wave}  ${fmt(x.time)}  lvl ${String(x.level).padEnd(3)} hp ${String(x.hp).padEnd(4)}` +
              `team ${x.team.length}  Q${x.Q} W${x.W} E${x.E} R${x.R}  maps opened: ${x.opened.join(',') || '-'}`);
}
// Self-check: the same seed must replay the same run (proves the game is deterministic when stepped).
const a = playRun(loadGame(), 'emberkit', 42), b = playRun(loadGame(), 'emberkit', 42);
const same = JSON.stringify(a) === JSON.stringify(b);
if (!same) ok = false;
if (env.failedChecks()) ok = false;
const wins = results.filter(x => x.state === 'VICTORY').length;
console.log(`\n${wins}/${runs} won | repeatable: ${same ? 'yes' : 'NO'} | self-checks failed: ${env.failedChecks()} | ${((Date.now() - t0) / 1000).toFixed(1)}s real time`);
process.exit(ok ? 0 : 1);
