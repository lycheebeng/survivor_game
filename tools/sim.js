// Headless play-tester: runs the real game code from index.html with no screen, and a bot that plays
// with the real controls (arrow keys, Q dash, W/E/R skills, number keys in popups). Not invincible.
// It steps out of the way of shots, leaps, swoops, slams and fires it can see, and dashes through rings.
// Of the sea monsters it knows the slide's lane, bubbles that follow it, and the light that turns.
// Of the Air's monsters it knows the path a Tumblit rolls along, the two whirlwinds, the spears and the lightning between them,
// and where Skyrend's ball comes down and its four storms run.
// It walks out of the three skills of the Volcano boss, Cindermane, once their warning has locked.
// Against the Sea boss, Tidemaw, it leaves the geyser circles, the jet's line and the wet line after it, and walks out
// of the closing wave through the gap; when the wave is upon it and the gap is too far, it dashes through.
// Against the Air boss, Gravewing, it leaves the circles of the fists, the breath, the falling rocks and the landing, walks
// against the pull of the dark sun, and gets out of its burst.
// In the Volcano it dashes out of lava, and runs to the open gate when the stage timer ends.
// At the Sea it likes dry sand and planks better than water, walks ashore when a shark it can see is after it,
// and dashes out of a shark's ring once that stands still.
// After a boss it walks to the gate, along the cliff and on to the next map, so a run is the whole run.
// Usage: node tools/sim.js [runs=5] [seed=1] [map]   (a map name, such as sea, plays only that map)
// It plays 4 games at the same time. A run doesn't depend on the runs before it: seed 7 as run 7 of 9 is the same game as in
// `node tools/sim.js 1 7` when the starter is the same (the starters go in turn: run 1, 5, 9 play Emberkit).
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
  const FEET = 20, wet = (x, y) => game.inSea(x, y + FEET); // like the game: you are in the sea when your feet are (never true on the other maps)
  let air = null; // on the Air map: the wind that pushes now, the wind that is coming, and the bridges that shake
  const noFoot = (x, y) => !!air && (!game.groundAt(x, y + FEET) || air.shaky.some(b => x > b.x && x < b.x + b.w && y + FEET > b.y && y + FEET < b.y + b.h)); // open sky, or a bridge about to fall
  function steer(dx, dy, sure = false) { // snap a wanted direction to the 8 arrow-key directions, pressing/releasing real keys
    const want = new Set();
    if (dx || dy) {
      let o = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4;
      if (!sure) { // like a player who can see the map: turn the least it takes so the next 50px stay dry and clear of walls
        const { x, y } = P().player;
        const ahead = lava || air ? [10, 20, 30, 40, 50] : [50], speed = P().player.speed; // the whole way, not just the end: lava can be narrower than 50px
        const dry = a => ahead.every(d => { const px = x + Math.cos(a) * d + (air ? air.vx * d / speed : 0), py = y + Math.sin(a) * d + (air ? air.vy * d / speed : 0); return !game.solidAt(px, py) && !(lava && game.inLava(px, py)) && !noFoot(px, py); });
        const splash = k => wet(x + Math.cos(o + k * Math.PI / 4) * 50, y + Math.sin(o + k * Math.PI / 4) * 50) ? 1.5 : 0; // it turns one step to stay out of the water, not more
        const turn = [0, 1, -1, 2, -2, 3, -3, 4].filter(k => dry(o + k * Math.PI / 4)).sort((a, b) => Math.abs(a) + splash(a) - Math.abs(b) - splash(b))[0];
        if (turn !== undefined) o += turn * Math.PI / 4;
      }
      const sx = Math.round(Math.cos(o)), sy = Math.round(Math.sin(o)); lastWay = o;
      if (sx > 0) want.add('ArrowRight'); if (sx < 0) want.add('ArrowLeft');
      if (sy > 0) want.add('ArrowDown'); if (sy < 0) want.add('ArrowUp');
    }
    for (const k of held) if (!want.has(k)) { key(k, false); held.delete(k); }
    for (const k of want) if (!held.has(k)) { key(k, true); held.add(k); }
  }
  let lastWay = 0; // the way it last walked: a dash goes there
  const lands = ({ x, y }, a) => !air || !noFoot(x + Math.cos(a) * 160, y + Math.sin(a) * 160); // is there ground where a dash that way ends?
  function skyNow(s) { // what a player sees of the wind and the bridges
    const g = s.gust, on = g && g.t >= game.AIR.warn, push = on && !g.spared;
    return { vx: push ? g.vx : 0, vy: push ? g.vy : 0, toX: g ? Math.cos(g.a) : 0, toY: g ? Math.sin(g.a) : 0, shaky: s.bridges.filter(b => b.state === 'shake'), gone: s.bridges.filter(b => b.state !== 'up').length };
  }
  function wayOut({ x, y }, canDash) { // the angle to the nearest dry ground; with a dash ready, one that also lands (160px on) dry
    const dry = (a, d) => { const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; return !game.inLava(px, py) && !game.solidAt(px, py) && !wet(px, py) && !noFoot(px, py); };
    const angles = [0, 1, 2, 3, 4, 5, 6, 7].map(k => k * Math.PI / 4), landing = angles.filter(a => dry(a, 160));
    for (let d = 16; d < 400; d += 16) for (const a of canDash && landing.length ? landing : angles) if (dry(a, d)) return a;
    return 0;
  }
  // When a gate opens, a player follows the arrow round the lava. The bot does it by numbering the tiles by steps to the gate.
  // A tile under water counts as 4 steps, so it takes the planks unless wading is much shorter.
  let gate = null, steps = null; const T = 32;
  const walkable = (c, r) => !game.solidAt((c + 0.5) * T, (r + 0.5) * T) && !game.inLava((c + 0.5) * T, (r + 0.5) * T) && !noFoot((c + 0.5) * T, (r + 0.5) * T);
  const rim = (c, r) => !!air && !(walkable(c + 1, r) && walkable(c - 1, r) && walkable(c, r + 1) && walkable(c, r - 1)); // next to the sky (or a wall): it keeps to the middle of a bridge
  function mapRoute(exit) {
    gate = exit; const from = [];
    for (let x = exit.x - exit.w / 2 + 16; x < exit.x + exit.w / 2; x += T) for (let y = exit.y - exit.h / 2 + 16; y < exit.y + exit.h / 2; y += T) from.push([Math.floor(x / T) + exit.inX, Math.floor(y / T) + exit.inY]);
    numberFrom(from);
  }
  function numberFrom(from) { // give every tile its number of steps to the tiles in `from`
    steps = new Map(); const byStep = []; // byStep[d] = the tiles reached in d steps
    const A = game.arenaSize(), add = (c, r, d) => { if (c >= 0 && r >= 0 && c * T < A.w && r * T < A.h && walkable(c, r)) (byStep[d] ??= []).push([c, r]); };
    const next = (c, r, d) => add(c, r, d + (wet((c + 0.5) * T, (r + 0.5) * T) ? 4 : rim(c, r) ? 2 : 1));
    for (const [c, r] of from) add(c, r, 0);
    for (let d = 0; d < byStep.length; d++) for (const [c, r] of byStep[d] || []) { // nearest first, so the first number a tile gets is its lowest
      if (steps.has(c + ',' + r)) continue;
      steps.set(c + ',' + r, d); next(c + 1, r, d); next(c - 1, r, d); next(c, r + 1, d); next(c, r - 1, d);
    }
  }
  function runToGate(player, enemies) {
    if (steps.get(Math.floor(player.x / T) + ',' + Math.floor(player.y / T)) === 0) return steer(-gate.inX, -gate.inY, true); // in front of it: straight through
    stepDown(player, enemies, gate);
  }
  function stepDown(player, enemies, goal) { // step to the neighbour tile with the lowest number, stepping round monsters in the way
    const c = Math.floor(player.x / T), r = Math.floor(player.y / T);
    let best = null, low = Infinity;
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
      const n = steps.get((c + dc) + ',' + (r + dr)), x = (c + dc + 0.5) * T, y = (r + dr + 0.5) * T;
      if (n === undefined || !dc && !dr || dc && dr && !(walkable(c + dc, r) && walkable(c, r + dr))) continue; // no cutting corners
      let cost = n; for (const e of enemies) if (Math.hypot(e.x - x, e.y - y) < e.r + 24) cost += 1.5;
      if (cost < low) { low = cost; best = [x - player.x, y - player.y]; }
    }
    if (best) steer(best[0] - (air ? air.vx * 0.2 : 0), best[1] - (air ? air.vy * 0.2 : 0), true); else steer(goal.x - player.x, goal.y - player.y); // it leans into the wind
  }
  let walkTo = -1; // the tile it last worked out a way to, over the bridges
  function goTo(player, o, enemies) { // straight there; in the Air over the bridges when there is sky between
    const far = Math.hypot(o.x - player.x, o.y - player.y); let clear = true;
    if (air) for (let d = 16; d < far && clear; d += 16) clear = !noFoot(player.x + (o.x - player.x) * d / far, player.y + (o.y - player.y) * d / far);
    if (clear) return steer(o.x - player.x, o.y - player.y);
    const c0 = Math.floor(o.x / T), r0 = Math.floor(o.y / T), key = c0 + r0 * 1000 + air.gone * 1e6;
    if (key !== walkTo) { // the nearest tile to it that has ground (it may be flying)
      walkTo = key; let from = []; for (let d = 0; d < 30 && !from.length; d++) for (let c = c0 - d; c <= c0 + d; c++) for (let r = r0 - d; r <= r0 + d; r++) if (Math.max(Math.abs(c - c0), Math.abs(r - r0)) === d && walkable(c, r)) from.push([c, r]);
      gate = null; numberFrom(from);
    }
    if (steps.get(Math.floor(player.x / T) + ',' + Math.floor(player.y / T)) === 0) return steer(0, 0); // as near as it gets
    stepDown(player, enemies, o);
  }
  function offTheEdge(player) { // which way leads away from the sky round it: more strongly on the side the wind blows to
    let x = 0, y = 0; if (!air) return { x, y };
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, dx = Math.cos(a), dy = Math.sin(a), down = Math.max(0, dx * air.toX + dy * air.toY), reach = 60 + 90 * down;
      if (noFoot(player.x + dx * reach, player.y + dy * reach)) { x -= dx * (0.15 + 0.35 * down); y -= dy * (0.15 + 0.35 * down); } }
    return { x, y };
  }
  const seen = (player, p) => Math.abs(p.x - player.x) < 400 && Math.abs(p.y - player.y) < 300; // on the screen, which is 800 x 600 here
  const inRing = (h, x, y) => Math.hypot(h.at.x - x, h.at.y - y - FEET) < game.SHARK.r + 6;
  function dodge(player, s, wx, wy) { // when an attack is coming: the best of the 8 directions (or standing still) for the next 0.6s, or null if nothing threatens
    // It uses only what is drawn on the screen. (wx, wy) is where it would walk anyway, and decides between equally safe ways.
    const dangers = []; // each says whether a spot is hit t seconds from now: true or false, or for a big area how bad it is, from 0 (safe) to 1
    // Big areas take longer than 0.6s to leave, so deeper inside must be worse, or every way would look the same. left = px still to walk to get out, of at most `size`
    const deep = (left, size) => left > 0 ? 0.3 + 0.7 * Math.min(1, left / size) : 0; // the rim counts too: it is hit as hard as the middle
    const soon = player.speed * 0.6; // how far it walks in that time
    const PAD = player.r + 6, across = (o, x, y) => Math.abs((y - o.y) * Math.cos(o.ang) - (x - o.x) * Math.sin(o.ang)), along = (o, x, y) => (x - o.x) * Math.cos(o.ang) + (y - o.y) * Math.sin(o.ang);
    const line = (o, from) => dangers.push((x, y, t) => { const a = along(o, x, y); return t < from || a < -PAD || a > o.len + PAD ? 0 : deep(o.wide / 2 + PAD - across(o, x, y), o.wide / 2); }); // Tide Cutter: the jet, or the wet line
    let out = null; // the way through the gap of Tidemaw's ring, while the bot is in it
    const round = (o, r, from) => dangers.push((x, y, t) => t < Math.min(from, 0.5) - 0.1 ? 0 : deep(r + PAD - Math.hypot(x - o.x, y - o.y), r)); // a circle that is hit in `from` seconds
    const path = (at, r, when) => { // something r wide runs along these points; when(i) = seconds until it is at point i. Behind it is safe
      const step = Math.max(1, Math.round(at.length / 26)), todo = [];
      for (let i = 0; i < at.length; i += step) { const w = when(i); if (w > -0.1 && Math.hypot(at[i][0] - player.x, at[i][1] - player.y) < soon + r + PAD) todo.push([at[i][0], at[i][1], w]); }
      if (todo.length) dangers.push((x, y, t) => { let worst = 0; for (const [px, py, w] of todo) if (t >= Math.min(w, 0.5) - 0.1 && t < w + 0.2) worst = Math.max(worst, deep(r + PAD - Math.hypot(x - px, y - py), r)); return worst; });
    };
    const arms = (o, from) => { const L = game.ATTACKS.storm; for (let k = 0; k < 4; k++) { // from = seconds until the four storms start (below 0: they are on their way)
      const a = o.turn + k * Math.PI / 2; path(Array.from({ length: 16 }, (_, i) => [o.x + Math.cos(a) * i * 16, o.y + Math.sin(a) * i * 16]), L.wide / 2, i => from + i * 16 / L.arms * L.run);
    } };
    const tide = (c, r, rest) => { // r = how far the wave is from the middle now, rest = seconds until it is there
      const px = player.x - c.x, py = player.y - c.y, d = Math.hypot(px, py), off = (x, y) => { const a = Math.atan2(y - c.y, x - c.x) - c.gap; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
      const speed = r / rest, inGap = (x, y, far) => off(x, y) < c.half - Math.asin(Math.min(1, PAD / Math.max(far, 1))), ready = c.closing;
      if (ready) dangers.push((x, y, t) => { const far = Math.hypot(x - c.x, y - c.y); return Math.abs(far - (r - speed * t)) < c.wide / 2 + PAD && !inGap(x, y, far); });
      if (d > r + c.wide / 2 + PAD) return null;
      if (rest < 1) dangers.push((x, y) => deep(c.column.r + PAD - Math.hypot(x - c.x, y - c.y), c.column.r));
      if (ready && r - d < 34 && !inGap(player.x, player.y, d) && player.dashCd <= 0) return { x: d > 5 ? px : Math.cos(c.gap), y: d > 5 ? py : Math.sin(c.gap), dash: true };
      const far = r + 45; out = { x: c.x + Math.cos(c.gap) * far - player.x, y: c.y + Math.sin(c.gap) * far - player.y }; return null;
    };
    const bossDanger = (e, far) => { // the giants of the other maps have no row in BOSSES: it doesn't dodge their charge
      const L = game.BOSSES[s.map]?.skills[e.attack];
      if (e.attack === 'tide' && e.mode === 'windup') { tide({ x: e.tx, y: e.ty, gap: e.gap, half: L.gap, wide: L.wide, column: L.column }, L.r, L.close); return; } // the gap shows from the start
      if (s.map === 'cloud') { // Gravewing: the circle of its next blow, or of its landing
        const b = e.blow; if (!b || !L || b.hit) return;
        const left = e.attack === 'sky' || e.mode === 'windup' ? e.modeLeft : b.wait - (L.time - e.modeLeft - (b.n - 1) * L.gap);
        if (Math.hypot(b.x - player.x, b.y - player.y) < b.r + PAD + soon) round(b, b.r, Math.max(0, left)); return;
      }
      if (e.attack === 'geyser' || e.attack === 'tide') return; // the rest of them lies on the ground: s.hazards
      if (!L || e.mode === 'windup' && e.attack !== 'quake' && e.modeLeft > L.lock) return; // not locked yet: it can't know where this goes
      if (e.attack === 'jet') { line({ x: e.x, y: e.y, ang: e.lungeAng, len: game.jetReach(e), wide: L.wide }, 0); return; }
      if (e.attack !== 'breath') { // a circle: where the pounce lands, or round the boss
        const c = e.attack === 'pounce' ? { x: e.tx, y: e.ty } : { x: e.x, y: e.y }, r = L.r + player.r + 6;
        if (Math.hypot(c.x - player.x, c.y - player.y) < r + soon) dangers.push((x, y) => deep(r - Math.hypot(x - c.x, y - c.y), r));
        return;
      }
      turning(e, L, far);
    };
    const turning = (e, L, far) => { // Cindermane's fire (a wedge: `half` each side) or Gloamlure's light (a bar: `wide` across)
      const half = L.half || 0, bar = (L.wide || 0) / 2;
      if (far > L.reach + player.r + 12 + soon) return;
      // The fan: angles count from its middle, the way the fire turns. It burns from -end to end; `back` is the back edge of the fire, and behind that is safe.
      const end = L.sweep / 2 + half, back = e.mode === 'lunge' ? L.sweep * (1 - e.modeLeft / L.time) - end : -end;
      const turn = (x, y) => { const a = (Math.atan2(y - e.y, x - e.x) - e.lungeAng) * e.side; return Math.atan2(Math.sin(a), Math.cos(a)); };
      const width = d => Math.asin(Math.min(1, (bar + player.r + 6) / d)); // half of the player (and of the bar), as an angle
      const toEdge = (x, y, d) => game.fireReach(e, Math.atan2(y - e.y, x - e.x)) + player.r + 12 - d; // px to the end of the fire (walls stop it), and a few more: aiming a skill takes a step back in
      // How long until the fire is at the player? 0 = in it: the shortest way is out behind it. Otherwise run ahead of it, or back off if there is time for that.
      const comes = Math.max(0, (e.mode === 'windup' ? e.modeLeft : 0) + (turn(player.x, player.y) - width(far) - back - 2 * half) * L.time / L.sweep);
      const backOff = !comes || toEdge(player.x, player.y, far) < player.speed * comes;
      dangers.push((x, y) => {
        const d = Math.hypot(x - e.x, y - e.y), a = turn(x, y), me = width(d);
        if (a < back - me || a > end + me) return 0;
        const round = (comes ? end + me - a : a - back + me) * d, out = toEdge(x, y, d);
        return out <= 0 ? 0 : deep(backOff ? Math.min(round, out) : round, 200);
      });
    };
    let drag = { x: 0, y: 0, for: 0 }; // how the dark sun pulls it, in px per second, and for how many seconds more
    for (const h of s.hazards) {
      if (h.kind === 'rock') { if (Math.hypot(h.x - player.x, h.y - player.y) < h.r + PAD + soon) round(h, h.r, h.life); continue; }
      if (h.kind === 'sun') {
        const dx = h.x - player.x, dy = h.y - player.y, d = Math.hypot(dx, dy) || 1, still = h.life <= h.still;
        if (!still && d < h.reach && !(player.safe > 0)) drag = { x: dx / d * h.pull, y: dy / d * h.pull, for: h.life - h.still };
        if (still) round(h, h.r, h.life); else dangers.push((x, y) => 0.4 * deep(h.r + PAD - Math.hypot(x - h.x, y - h.y), h.r)); // it still follows: keep away from its middle
        continue;
      }
      if (h.kind === 'line') { line(h, Math.min(h.life, 0.5) - 0.1); continue; }
      if (h.kind === 'geyser') { dangers.push((x, y, t) => t < Math.min(h.life, 0.5) - 0.1 ? 0 : deep(h.r + PAD - Math.hypot(x - h.x, y - h.y), h.r)); continue; }
      if (h.kind === 'tide') { const dash = tide({ ...h, closing: true }, h.r, Math.max(0.01, h.life)); if (dash) return dash; continue; }
      if (h.cast) { // the Air's own: whirl, bolt, ball, arms
        if (h.hit || h.cast.left <= 0) continue;
        if (h.kind === 'whirl') path(h.path, h.r, i => i / (h.path.length - 1) * h.max - (h.max - h.life));
        else if (h.kind === 'bolt') for (const side of game.boltSides(h.spots)) line(side, Math.min(h.life - game.ATTACKS.spears.flash, 0.5) - 0.1);
        else if (h.kind === 'ball') { round(h, h.r, h.life); arms(h, h.life); }
        else arms(h, h.life - h.max);
        continue;
      }
      const rx = h.x - player.x, ry = h.y - player.y, gap = Math.hypot(rx, ry) - h.r;
      if (h.kind === 'fire') { if (gap < 60) dangers.push((x, y) => Math.hypot(x - h.x, y - h.y) < h.r + player.r + 4); }
      else if (!h.hit && gap > 0 && gap < 30 && player.dashCd <= 0) return { x: rx, y: ry, dash: true }; // a ring: dash through it, towards the middle
    }
    for (const b of s.foeShots) if (Math.hypot(b.x - player.x, b.y - player.y) < 200) dangers.push((x, y, t) => {
      let { vx, vy } = b;
      if (b.bubble) { // it turns towards wherever the bot goes, but only so fast
        const { fly, turn } = game.ATTACKS.bubble, now = Math.atan2(vy, vx), off = Math.atan2(y - b.y, x - b.x) - now;
        const a = now + Math.max(-turn * t / 2, Math.min(turn * t / 2, Math.atan2(Math.sin(off), Math.cos(off)))); vx = Math.cos(a) * fly; vy = Math.sin(a) * fly;
      }
      return Math.hypot(b.x + vx * t - x, b.y + vy * t - y) < b.r + player.r + 6;
    });
    for (const h of s.sharks) if (h.state === 'warn' && seen(player, h.at)) { // a shark's ring bites only what stands in the water
      const left = game.SHARK.warn - h.t;
      dangers.push((x, y, t) => t >= Math.min(left, 0.5) - 0.05 && inRing(h, x, y) && wet(x, y));
    }
    for (const e of s.enemies) {
      if (e.mode !== 'windup' && e.mode !== 'lunge') continue;
      const far = Math.hypot(e.x - player.x, e.y - player.y);
      if (e.boss) { bossDanger(e, far); continue; }
      const L = game.ATTACKS[e.attack];
      if (e.attack === 'slam') { const r = L.r * (e.mini ? game.MINI.reach : 1) + player.r + 6; if (far < r) dangers.push((x, y, t) => t >= Math.min(e.modeLeft, 0.5) && Math.hypot(x - e.x, y - e.y) < r); }
      else if (e.plan) { // the Air's own monsters: their warning shows all of it, so it goes as soon as it has seen it
        const up = e.mode === 'windup' ? e.modeLeft : 0, { at, len, paths, spots } = e.plan; if (up > L.windup * 0.7) continue;
        if (e.attack === 'roll') path(at, L.wide / 2, i => e.mode === 'windup' ? up + i * 4 / L.pace : (i * 4 - len) / L.pace + e.modeLeft);
        else if (e.attack === 'twin') for (const p of paths) path(p, L.r, i => up + i / (p.length - 1) * L.run);
        else if (e.attack === 'spears') for (const o of spots) round(o, L.r, up);
        else { round(e.plan, L.r, up + L.fly); arms(e.plan, up + L.fly); }
      }
      else if (e.attack === 'beam') { if (e.mode === 'lunge' || e.modeLeft <= L.lock) turning(e, L, far); }
      else if (L.speed && L.time && (e.mode === 'lunge' || e.modeLeft <= L.windup * 0.4)) { // its aim is locked: keep out of the lane
        const ux = Math.cos(e.lungeAng), uy = Math.sin(e.lungeAng), len = (e.attack === 'slide' ? game.laneLength(e) : L.speed * L.time) + e.r;
        if (far < len + 40) dangers.push((x, y) => { const along = (x - e.x) * ux + (y - e.y) * uy; return along > -e.r && along < len && Math.abs((y - e.y) * ux - (x - e.x) * uy) < e.r + player.r + 4; });
      }
    }
    const near = s.enemies.filter(e => Math.hypot(e.x - player.x, e.y - player.y) < player.speed * 0.65 + e.r + player.r + 6 && !(e.boss && e.mode === 'lunge' && e.attack === 'pounce') && !upInSky(e)); // the others are out of reach, or fly over you
    const cost = (dx, dy, enough) => { // stops counting at `enough`: that way has lost already
      let c = 0;
      for (let t = 0.1; t < 0.65; t += 0.1) {
        const x = player.x + (dx * player.speed + (air ? air.vx : 0)) * t + drag.x * Math.min(t, drag.for), y = player.y + (dy * player.speed + (air ? air.vy : 0)) * t + drag.y * Math.min(t, drag.for);
        for (const hit of dangers) c += 2 * hit(x, y, t); // true counts as 1, false as 0
        for (const e of near) if (Math.hypot(e.x - x, e.y - y) < e.r + player.r + 6) c += 2; // no walking into another one
        if (game.solidAt(x, y) || lava && game.inLava(x, y) || noFoot(x, y)) c += 3;
        if (wet(x, y)) c += 0.05; // slow, and there are sharks: enough to choose between two safe ways, no more
        if (c >= enough) return c;
      }
      return c;
    };
    if (out) { wx = out.x; wy = out.y; } // out through the gap is where it wants to go now
    const w = Math.hypot(wx, wy) || 1;
    if (!dangers.length || cost(wx / w, wy / w, 1) < 0.5) return out && { x: wx / w, y: wy / w, dash: false }; // where it was going is fine
    let best = null, low = Infinity;
    for (let k = -1; k < 8; k++) {
      const dx = k < 0 ? 0 : Math.cos(k * Math.PI / 4), dy = k < 0 ? 0 : Math.sin(k * Math.PI / 4), liked = (dx * wx + dy * wy) / w * 0.5, c = cost(dx, dy, low + liked) - liked;
      if (c < low) { low = c; best = { x: dx, y: dy, dash: false }; }
    }
    return best;
  }
  const upInSky = e => e.mode === 'lunge' && e.attack === 'sky'; // Gravewing is up in the sky: nothing to aim at or to back away from
  const tap = k => { key(k, true); key(k, false); };

  game.seed(seed);
  game.start(starter, onlyMap || undefined); // the whole run from the Volcano, or only the map you ask for
  const use = { Q: 0, W: 0, E: 0, R: 0, levelUps: 0 };
  let spin = 1; const bossTime = {}, onward = {}, sky = { lost: 0, byFall: 0 }; // onward = what it carries into the corridor after each boss; sky = the health it lost in the Air, and how much of that by falling
  let before = null;
  for (let i = 0; i < 60 * 2400; i++) { // 40 minutes of game time at most
    let s = P();
    lava = game.MAPS[s.map].pool === 'lava'; // the run changes maps; shallow water only slows, so the bot wades through it
    if (s.boss) (bossTime[s.map] ??= { from: s.time }).to = s.time;
    if (s.calm && s.room && !s.room.view) onward[s.map] ??= { level: s.player.level, coins: s.coins, clock: s.room.clock };
    air = s.map === 'cloud' && s.bridges.length && !s.room ? skyNow(s) : null;
    if (air) { const lost = before ? Math.max(0, before.hp - s.player.hp) : 0; sky.lost += lost; if (before && s.airLog.falls > before.falls) sky.byFall += lost; before = { hp: s.player.hp, falls: s.airLog.falls }; }
    if (s.state === 'VICTORY' || s.state === 'GAME_OVER') break;
    if (s.state === 'LEVEL_UP') { tap(String(1 + Math.floor(R() * s.choices.length))); use.levelUps++; continue; } // level-ups and wave rewards
    if (i % 600 === 0) spin = -spin;
    const { player, team, enemies, pickups, boss, stats } = s;
    if (lava && game.inLava(player.x, player.y)) { // touching lava: always dash out, or walk out while the dash recharges
      const canDash = player.dashCd <= 0, a = wayOut(player, canDash);
      steer(Math.cos(a), Math.sin(a), true); game.step(1); // turn first: the dash goes the way you last moved
      if (canDash && ['PLAYING', 'WAVE_BREAK'].includes(P().state)) { tap('q'); use.Q++; }
      continue;
    }
    if (air && player.fall > 0) { game.step(1); continue; } // falling: nothing to do
    if (air && noFoot(player.x, player.y)) { // over the sky, or on a bridge that shakes: walk back to the nearest ground, or dash if walking takes too long
      const time = Math.max(0, 0.32 - (player.wobble || 0)), walk = wayOut(player, false);
      const near = [8, 16, 24, 32, 40, 48].find(d => !noFoot(player.x + Math.cos(walk) * d, player.y + Math.sin(walk) * d)) ?? 99;
      const far = player.wobble > 0 && near > player.speed * time && player.dashCd <= 0, a = far ? wayOut(player, true) : walk;
      steer(Math.cos(a), Math.sin(a), true); game.step(1);
      if (far && lands(player, a) && ['PLAYING', 'WAVE_BREAK'].includes(P().state)) { tap('q'); use.Q++; }
      continue;
    }
    const hunters = wet(player.x, player.y) ? s.sharks.filter(h => h.prey === player && seen(player, h)) : []; // the fins coming for it; on dry ground they give up
    if (player.dashCd <= 0 && hunters.some(h => h.state === 'warn' && h.t >= game.SHARK.warn - game.SHARK.lock && inRing(h, player.x, player.y))) { // the ring stands still now: dash out
      if (s.exit) { if (gate !== s.exit) mapRoute(s.exit); runToGate(player, enemies); } else { const a = wayOut(player, true); steer(Math.cos(a), Math.sin(a), true); }
      game.step(1); if (['PLAYING', 'WAVE_BREAK'].includes(P().state)) { tap('q'); use.Q++; }
      continue;
    }
    let ax = 0, ay = 0, near = 0, closest = Infinity;
    const keep = Math.min(...team.map(m => game.SPECIES[m.id].range)) * stats.range * 0.6; // stay inside the team's reach
    for (const e of enemies) {
      if (upInSky(e)) continue;
      const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) - e.r;
      closest = Math.min(closest, d);
      if (d < keep) { near++; const w = 1 / Math.max(20, d) ** 2; ax += dx * w; ay += dy * w; }
    }
    // run from the crowd while circling, grab gems when calm, otherwise go find fights
    const shore = hunters.length && !s.exit ? wayOut(player, false) : null; // a shark is after it: walk to the nearest dry ground
    const away = s.exit ? null : shore !== null ? dodge(player, s, Math.cos(shore), Math.sin(shore)) : dodge(player, s, ax - ay * spin * 0.6, ay + ax * spin * 0.6);
    if (away && away.dash && lands(player, Math.atan2(away.y, away.x))) { steer(away.x, away.y, true); game.step(1); if (P().state === 'PLAYING') { tap('q'); use.Q++; } continue; }
    if (away) steer(away.x, away.y, true);
    else if (s.exit) { if (gate !== s.exit) mapRoute(s.exit); runToGate(player, enemies); }
    else if (shore !== null) steer(Math.cos(shore), Math.sin(shore), true);
    else if (near) {
      let fx = ax - ay * spin * 0.6, fy = ay + ax * spin * 0.6;
      const A = game.arenaSize(), off = offTheEdge(player);
      if (A) { // in a walled arena, a player can see the walls: lean back toward the middle instead of running into a corner
        const f = Math.hypot(fx, fy) || 1, edge = 350;
        fx /= f; fy /= f;
        fx += Math.max(0, edge - player.x) / edge - Math.max(0, player.x - (A.w - edge)) / edge;
        fy += Math.max(0, edge - player.y) / edge - Math.max(0, player.y - (A.h - edge)) / edge;
        fx += off.x; fy += off.y;
      }
      steer(fx, fy);
    }
    else {
      const g = pickups.find(g => Math.hypot(g.x - player.x, g.y - player.y) < 300);
      const e = [boss, ...enemies].find(o => o && !upInSky(o));
      const off = offTheEdge(player);
      if (g) goTo(player, g, enemies);
      else if (e && closest > keep * 1.4) goTo(player, e, enemies);
      else if (Math.hypot(off.x, off.y) > 0.3) steer(off.x, off.y);
      else steer(0, 0);
    }
    const slot = team.findIndex(m => m.skillCd <= 0);
    if (slot >= 0 && (near > 3 || (boss && closest < 400)) && enemies.some(e => !upInSky(e))) {
      const t = enemies.filter(e => !upInSky(e)).reduce((a, e) => Math.hypot(e.x - player.x, e.y - player.y) < Math.hypot(a.x - player.x, a.y - player.y) ? e : a);
      steer(t.x - player.x, t.y - player.y); game.step(1); // aim first: skills go the way you last moved
      if (P().state !== 'PLAYING' && P().state !== 'WAVE_BREAK') continue;
      tap('wer'[slot]); use['WER'[slot]]++;
    }
    if (closest < 30 && player.hp < player.maxHp * 0.6 && player.dashCd <= 0 && lands(player, lastWay)) { tap('q'); use.Q++; }
    game.step(1);
  }
  for (const k of held) key(k, false);
  const s = P();
  const state = s.state === 'VICTORY' || s.state === 'GAME_OVER' ? s.state : 'TIMEOUT'; // still alive after 40 minutes
  return { starter, map: s.map, seed, state, wave: s.wave, time: s.runTime + s.time, level: s.player.level, hp: Math.max(0, Math.round(s.player.hp)),
           team: s.team.map(m => m.id), ...use, onward: Object.values(onward), fights: Object.values(bossTime).map(b => b.to - b.from),
           air: s.map === 'cloud' ? { ...s.airLog, lost: Math.round(sky.lost), byFall: Math.round(sky.byFall) } : null };
}

const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const runs = +(process.argv[2] || 5), seed0 = +(process.argv[3] || 1), onlyMap = process.argv[4]; // a map name plays only that map, from its first stage
const PROCESSES = 4; // games played at the same time, at low priority, so the computer stays usable
const CHECK = 'check';

// One job in its own process: a run in a fresh game, or the check run. The first run's game then plays the check run too:
// if that ends differently from the check run in a fresh game, a seed doesn't replay or something of an old run stays behind.
function work(job) {
  const env = loadGame(), out = {};
  try {
    out.x = job === CHECK ? playRun(env, 'emberkit', 42) : playRun(env, env.game.BASE_FORMS[job % 4], seed0 + job);
    if (job === 0) out.again = playRun(env, 'emberkit', 42);
  } catch (err) { out.crash = err.stack; }
  process.send({ ...out, failed: env.failedChecks() }, () => process.exit(0));
}
function start(job) {
  return new Promise(done => {
    let got = null;
    const child = require('child_process').fork(__filename, process.argv.slice(2), { env: { ...process.env, JOB: String(job) } });
    try { require('os').setPriority(child.pid, 10); } catch (e) { /* not allowed here: it runs at normal priority */ }
    child.on('message', m => { got = m; });
    child.on('exit', code => done(got || { crash: `the process stopped (exit ${code}) without a result`, failed: 0 }));
  });
}
async function main() {
  const code = require('./code_state.js'), hash = code.codeHash();
  const t0 = Date.now(), jobs = [0, CHECK, ...Array.from({ length: runs - 1 }, (_, i) => i + 1)], told = {};
  let shown = 0;
  await Promise.all(Array.from({ length: PROCESSES }, async () => {
    while (jobs.length) {
      const job = jobs.shift(); told[job] = await start(job);
      while (told[shown]) print(shown, told[shown++]); // in order, as soon as every run before it is done
    }
  }));
  const all = Object.values(told), crashed = all.filter(o => o.crash), failed = all.reduce((n, o) => n + o.failed, 0);
  if (told[CHECK].crash) console.log('check run CRASHED:', told[CHECK].crash);
  const same = !!told[0].again && JSON.stringify(told[0].again) === JSON.stringify(told[CHECK].x);
  const wins = all.filter(o => o !== told[CHECK] && o.x?.state === 'VICTORY').length;
  console.log(`\n${wins}/${runs} won | repeatable: ${same ? 'yes' : 'NO'} | self-checks failed: ${failed} | ${((Date.now() - t0) / 1000).toFixed(1)}s real time`);
  const ok = same && !failed && !crashed.length;
  if (ok && runs >= 5 && seed0 === 1 && !onlyMap && code.codeHash() === hash) code.rememberPass(hash); // the stop hook needn't play these games again, unless code changed meanwhile
  process.exit(ok ? 0 : 1);
}
function print(r, { x, crash }) {
  if (crash) console.log(`run ${r + 1} CRASHED:`, crash);
  if (x) console.log(`${String(r + 1).padStart(2)}. seed ${String(x.seed).padEnd(4)} ${x.starter.padEnd(9)} ${x.map.padEnd(8)} ${x.state.padEnd(9)} stage ${x.wave}  ${fmt(x.time).padStart(5)}  lvl ${String(x.level).padEnd(3)} hp ${String(x.hp).padEnd(4)}` +
                     `team ${x.team.length}  Q${x.Q} W${x.W} E${x.E} R${x.R}  boss ${x.fights.map(fmt).join(' ') || '-'}${x.onward.map(o => `  next map at lvl ${o.level}, ${o.coins} coins, ${fmt(o.clock)}`).join('')}` +
                     (x.air ? `  Air: ${x.air.falls} falls (${x.air.byFall} of ${x.air.lost} hp lost), ${x.air.drops} of ${x.air.kills} monsters fell` : ''));
}
if (process.env.JOB) work(process.env.JOB === CHECK ? CHECK : +process.env.JOB); else main();
