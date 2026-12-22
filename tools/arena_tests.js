// Arena tests that need a running game: node tools/arena_tests.js  (exit code 1 if any fail)
// They load index.html the same way tools/sim.js does, then reach inside the game script to set up a scene.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
const mapFiles = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => fs.readFileSync(path.join(root, m[1]), 'utf8'));
const peek = '\n;globalThis.__t = { spawnEnemy, SKILLS, enemies: () => enemies, effects: () => effects, solidAt, cameraFor, zoomFor, arena: () => arena };';

function load({ W = 800, H = 600, maps = true } = {}) {
  const noop = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const el = () => ({ classList: { toggle() {} }, innerHTML: '', textContent: '', appendChild() {}, focus() {},
                      firstChild: { focus() {} }, querySelector: () => ({ focus() {} }), getContext: () => noop });
  let failed = 0;
  const ctx = {
    document: { getElementById: el, createElement: el, querySelectorAll: () => [] }, addEventListener() {},
    innerWidth: W, innerHeight: H, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    performance: { now: () => 0 }, requestAnimationFrame: () => {}, Image: class {},
    console: { ...console, log() {}, assert: ok => { if (!ok) failed++; } }, Math, JSON, Set, Object, Array, String, Number, Infinity,
  };
  ctx.window = ctx; vm.createContext(ctx);
  if (maps) for (const m of mapFiles) vm.runInContext(m, ctx);
  vm.runInContext(script + peek, ctx);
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

for (const [ok, name, msg] of results) console.log(ok ? 'PASS' : 'FAIL', name, msg ? '- ' + msg : '');
process.exit(results.every(r => r[0]) ? 0 : 1);
