# Cindermane, the Volcano Boss Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Volcano ends with Cindermane, a boss that stalks you and fights with three skills you can read and dodge, instead of a big Blazefang that only charges.

**Architecture:** One new table, `BOSSES` in `index.html`, holds a row per map: name, picture and skills. The skills run through the attack steps every monster already uses (`attackStep`: chase, warning, attack, rest). A map without a row keeps today's giant and `BOSS_LUNGE`. Drawing gets its own function (`drawBoss`), and the 3D effects are new `LOOKS` rows in `fx3d.js`.

**Tech Stack:** Plain HTML and JS, canvas 2D, WebGL in `fx3d.js`, Node for the tests. No packages.

**Spec:** `docs/superpowers/specs/2026-12-22-volcano-boss-design.md`

## Global Constraints

- The game opens by double-click: no build step, no modules.
- Rules use the seeded `random()`/`rand()`/`pick()`; drawing code never does.
- Every attack shows its warning first. Every hit goes through `hurtPlayer`, so a dash is always safe.
- What you see is what hits: circles and cones are drawn at their true size.
- Every skill can be escaped by walking (170 px/s) if you react in time.
- Kept: `BOSS_HP_MULT`, hit circle 42 px, no stun or push on the boss, body contact hurts, walks over lava and round walls, normal monsters keep coming, beating it wins the run.
- Other maps keep their giant and its charge.
- `index.html`, `fx3d.js`, the older `tools/*.js`, `JOURNAL.md` and `CLAUDE.md` keep the line ends they have.
- Tests and sims start with `nice -n 10`, at most 6 at once. Pictures come from `node tools/look.js`, not Chrome.
- `tools/sim.js`: only `dodge` may change (approved with the spec).
- **Do not commit until the owner asks.** A task ends when both suites are green. Run `/verify` right before the commit.

## Review Focus

1. You keep running away and never fight: it still gets close enough to use both early skills. (Task 1)
2. Water slows it in the middle of a pounce: it still lands in the circle you were shown, only later. (Task 2)
3. A level-up card opens in the middle of a skill: the skill waits, and you have the same warning time left after it. (Task 2)
4. You hide behind a wall from Furnace Breath: the fire stops at the wall, in the picture and in the hit. (Task 3)
5. It drops to half health in the middle of a skill: the skill you are dodging finishes first, then it roars. (Task 4)

---

**Before Task 1:** do Task 7 Step 1 (the "before" games) first, while the game is still unchanged.

### Task 1: Its row, its name, and how it picks a skill

**Files:** Modify `index.html` (attack block, boss spawn, health bar, end text, `window.game`). Test: `tools/combat_tests.js`, `tools/arena_tests.js`.

**Interfaces — Produces:**

```js
const BOSSES = { volcano: { name: 'Cindermane', art: 'boss/cindermane', near: 110, wait: [2, 3.5], rage: 0.75, roar: 1.0, skills: {
  pounce: { range: 330, windup: 0.9, lock: 0.3,  time: 0.4, rest: 1.2, r: 95,  dmg: 1 },
  breath: { range: 320, windup: 1.1, lock: 0.45, time: 1.8, rest: 1.0, reach: 330, sweep: 1.2, half: 0.3, dmg: 0.5 },
  quake:  { range: 240, windup: 1.2, lock: 0,    time: 0,   rest: 1.2, r: 190, dmg: 1.1, raged: true } } } };
```

- Ranges are from its centre to yours. `lock` = seconds of warning left when the aim stops following you. `dmg` is a share of `e.dmg`. `near` = beyond this distance it speeds up. `raged` = only after half health. `sweep` and `half` are in radians.
- `bossRow(e)`: its `BOSSES` row, or `undefined` for a normal monster or a boss of another map.
- `skillsFor(e, d) -> string[]`: skills it may start at distance `d`: in range, not `e.last`, `raged` ones only when `e.raged`.
- New enemy fields: `last: ''`, `raged: false`, `face: 0`, `pace: 0`, `walked: 0`, `tx`, `ty`.
- `attackRow(e)` returns the skill's row for a boss with a `BOSSES` row. `window.game` exposes `BOSSES`.
- Test helper `cinder(dx, dy)` in `combat_tests.js`: a `duel` on the volcano map with `spawnEnemy('blazefang', true)` as the only enemy; returns `{ game, t, p, e }`.

- [ ] **Step 1: Failing tests**
  - `the Volcano boss is called Cindermane; the other maps keep their giant`: arena stage 4, banner text contains `Cindermane` and not `Blazefang`; on `cloud`, `bossRow` is undefined, the banner still says `A giant`, and its row is `BOSS_LUNGE`.
  - `Cindermane never uses the same skill twice in a row, and no Cinder Quake above half health`: from 120 px, record `e.attack` at each new windup for 60 skills (put it back at 120 px each time); no neighbours equal, no `quake`; both others appear at least 20 times.
  - `running away does not save you`: at 280 px `walk` gives a speed of at least 170, and `skillsFor(e, 320)` with `last = 'pounce'` is `['breath']`.
- [ ] **Step 2:** Run both suites. Expected: these FAIL, the rest PASS.
- [ ] **Step 3: Implement.** `startAttack` picks with the seeded `pick(skillsFor(e, d))` and sets `e.last`. For a boss with a row, `walk` uses `e.speed + Math.max(0, d - row.near)`: that settles about 275 px behind a running player, inside breath range. `attackStep` uses `L.lock ?? L.windup * 0.4` for the aim, and `row.wait` for the pause. The banner, health bar and end text use the row's `name`, without "giant".
- [ ] **Step 4:** Both suites PASS.

### Task 2: Ember Pounce

**Files:** Modify `index.html` (attack block, enemy loop). Test: `tools/combat_tests.js`.

**Interfaces — Consumes:** Task 1. **Produces:**
- `landingSpot(e, x, y) -> { x, y }`: the nearest open place to (x, y) for a circle of `e.r`. It uses `pushOutOfSolid`; if that still overlaps a wall, it steps back towards the boss 8 px at a time.
- `inAir(e)`: true during a pounce's `lunge`.
- `blast(e, x, y, L, fx)`: hits you once if `circlesHit({ x, y, r: L.r }, player)`, pushes the effect `{ fx, hit: true, flat: 'meteors', size: L.r * 2, ... }`, shakes, plays the sound. Task 4 uses it too.

- [ ] **Step 1: Failing tests**
  - `Ember Pounce: circle first, follows you, then locks 0.7s before it lands`: during the warning `tx, ty` follow a moving player; after the lock they stay put for 0.7 s (within 0.05); no damage before landing.
  - `Ember Pounce hits inside its circle and misses outside it or while dashing`: at landing, the player is hit at 90 px from the spot and is not hit at 115 px or while dashing.
  - `you can walk out of Ember Pounce`: standing still until the lock, then walking one way: no damage.
  - `it always lands on open floor`: for every walkable tile of the Volcano map, `landingSpot` gives a spot where a 42 px circle touches no solid tile, and the circle that is drawn uses that spot.
  - `nothing hits you while it is in the air`: standing on its flight line outside the circle: no damage.
  - `slowed by water it still lands in its circle`: with `slowBy = 0.5` from the middle of the flight, it ends within 1 px of `tx, ty`, later than normal.
  - `a level-up card stops the skill`: open a level-up during the warning, step 60 frames: `modeLeft` has not changed.
- [ ] **Step 2:** Run combat tests. Expected: these FAIL (a pounce does nothing yet). The level-up test may pass already, because the game pauses everything; keep it.
- [ ] **Step 3: Implement.** In flight its place is a straight line from take-off to `tx, ty` by `1 - modeLeft / time` (so slow motion can't make it miss). The enemy loop skips `pushOutOfSolid` and body contact while `inAir(e)`. `blast` runs when `lunge` ends.
- [ ] **Step 4:** Both suites PASS.

### Task 3: Furnace Breath

**Files:** Modify `index.html`. Test: `tools/combat_tests.js`.

**Interfaces — Consumes:** Task 1. **Produces:**
- `beamAngle(e)`: `e.lungeAng + e.side * L.sweep * (0.5 - e.modeLeft / L.time)` during the attack. `e.side` (1 or -1) is drawn with seeded `random()` at each start.
- `fireReach(e, ang) -> px`: how far fire goes that way before a wall, at most `L.reach`. The hit, the warning and the flames all use it.

- [ ] **Step 1: Failing tests**
  - Range first (found in Task 1's check): the boss follows a 170 px/s player at 275 px, so with one speed card you could stay out of a 280 px breath for good. Raise `BOSSES.volcano.skills.breath.range` to 320 (still inside its 330 reach). Test `a slightly faster player cannot stay out of reach of its breath`: with `last = 'pounce'`, a player who keeps 190 px/s in a straight line on open ground sees a breath start within 10 s.
  - `Furnace Breath: 1.1s of warning, then the fire sweeps across in 1.8s`: no damage in the warning; `beamAngle` runs from 0.6 rad on one side of `lungeAng` to 0.6 on the other.
  - `Furnace Breath hits inside the fire only`: hit at 200 px in the beam; not hit at 200 px and 0.4 rad beside it, at 350 px in line, or while dashing.
  - `you can get away from Furnace Breath`: from 100 px run round it, from 260 px back away, both starting at the lock: no damage. Try both sweep sides.
  - `a wall stops the fire`: a wall tile between you and it during the attack: no damage, and `fireReach` that way is shorter than the distance to you.
  - `beating it in the middle of its breath`: `hp = 0` during the sweep gives `VICTORY`; after `start` there are no hazards, effects or enemies left from the fight.
- [ ] **Step 2:** Run. Expected: FAIL (the last one may pass already; keep it).
- [ ] **Step 3: Implement.** Each frame of the attack, you are hit when your distance is under `fireReach + player.r` and your angle from the beam is under `half` plus your own width. The half-second safety after a hit (`hurtCd`) limits it to about 2 hits.
- [ ] **Step 4:** Both suites PASS.

### Task 4: Half health: the roar and Cinder Quake

**Files:** Modify `index.html`. Test: `tools/combat_tests.js`.

**Interfaces — Consumes:** `blast` (Task 2). **Produces:** mode `'roar'` (stands still for `row.roar` seconds, harmless), `e.raged`.

- [ ] **Step 1: Failing tests**
  - Follow closer first (found in Task 3's check): the boss trails you at 275-295 px, but a skill only starts while the boss is on screen, and on a wide window half the height is only about 266 px. So running straight up or down kept it passive. Lower `near` from 150 to 110 (it then trails at about 235-255 px). Test `running straight down on a wide screen does not save you either`: a 1366x650 window, open ground, `last = 'pounce'`: at 170 and at 190 px/s a breath starts within 10 s. Update the comment in `walk`.
  - `at half health it roars once, then may use Cinder Quake`: set `hp` to 49%; it goes to `roar` for 1.0 s, `raged` is true, no second roar later; within 40 skills from 120 px `quake` appears.
  - `half health in the middle of a skill`: at 49% during a pounce warning, the pounce still lands; the roar comes after its rest.
  - `after half health its pauses are 25% shorter`: over 200 pauses the average `lungeCd` is 0.75 times that before, within 5%.
  - `Cinder Quake: 1.2s of warning, one hit within 190 px`: hit once at 180 px; not hit at 210 px or while dashing.
  - `you can walk out of Cinder Quake`: from 56 px (touching), walking away from the first frame of the warning: no damage from the quake.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** The half-health check happens only in `chase`, so it never cuts a skill short. The quake uses the no-flight path (`time: 0`), like a slam.
- [ ] **Step 4:** Both suites PASS.

### Task 5: Draw it: 8 sides, a pose for every skill, true warnings

**Files:** Modify `index.html` (sprite list, `drawWarning`, `drawEnemy`, the standing list, `deathLook`). Test: `tools/combat_tests.js`.

**Interfaces — Consumes:** all fields above. **Produces:**
- `POSES = { idle: [6, 7], stalk: [8, 9], run: [6, 14], crouch: [4, 8], leap: [3, 10], land: [3, 9], inhale: [3, 6], breath: [4, 12], rage: [7, 8] }` (frames, frames per second; the same numbers as `MOVES` in `tools/make_boss.js`).
- `bossPose(e) -> [move, frame]` and `faceRow(ang) -> [row, flip]`, for 45° steps from -3 to 4: `-3: [3,1], -2: [4,0], -1: [3,0], 0: [2,0], 1: [1,0], 2: [0,0], 3: [1,1], 4: [2,1]`.
- `drawBoss(e)`, called by `drawEnemy` when `bossRow(e)` exists and its sheet has loaded.

- [ ] **Step 1: Failing tests**
  - Start from the edge first (found in Task 4's check): on very wide, low windows (2560x950) the boss still trails just off screen, where it may not start a skill. Its picture is 288 px, so part of it shows well before its middle does. Let a boss with its own row start while its middle is up to 70 px outside the screen (others keep the old rule). Test: `a very wide window does not save you either`: 2560x950, running straight down at 170 px/s, `last = 'pounce'`: a breath starts within 10 s. Also correct the comment above the 1366x650 test (190 px/s is one shop upgrade plus one card).
  - `every pose of Cindermane can be drawn`: with `strictScreen` and stand-in sheets, draw in each mode (chase slow and fast, each skill's warning, attack and rest, roar, hit flash, death) for 8 directions: no error; the frame is always a whole number inside the sheet.
  - `it faces you`: with you at each of 8 sides, `faceRow(e.face)` is the row above.
  - `without its pictures the old Blazefang is drawn`: no sheets loaded: no error, and `SPRITES.blazefang` is what gets drawn.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - One 192×192 frame, foot line at 148, drawn at 1.5×, foot at `e.y + e.r * 0.6`, shadow radius 62, up to 70 px high in a pounce while the shadow stays on the ground.
  - Walking frames advance with the distance walked (stalk 7 px a frame, run 12.5 px), so its feet don't slide. It runs above 100 px/s. Warning poses run once over the whole warning.
  - White flash and lava rim: tint only the current frame on one small spare canvas, not whole sheets, to save memory.
  - After half health a red-orange glow is added over its cracks. The dying shape is its own picture.
  - Warnings: pounce and quake use the slam's filling circle at `r`; breath uses a fan made from `fireReach`, brighter on the side where the fire starts. The standing list must not drop it while part of its 288 px picture is on screen.
- [ ] **Step 4:** Both suites PASS. Then pictures with `tools/look.js`: stalk, each warning, each hit, the roar, and one beside a wall. Look at every PNG: sharp, feet on the ground, circle where it lands.

### Task 6: 3D effects, light and sound

**Files:** Modify `fx3d.js` (`LOOKS`, `collect`), `index.html` (`drawLight`, effects, sounds). Test: `tools/combat_tests.js`. Load the skills `stylized-3d-vfx` and `game-feel` first.

**Interfaces — Consumes:** `blast` effects, `beamAngle`, `fireReach`. **Produces:** `LOOKS` rows `pounce_hit`, `breath`, `quake_hit`; `breathPuffs(e) -> [{ x, y, k, s }]` in `index.html` (balls of fire along the current beam, `k` 0 at the mouth to 1 at the end, moving with the clock), given to `collect` as `world.puffs`.

- [ ] **Step 0: Small fixes found in Task 5's check** (test first where a test can see it)
  - Drawing order: sort the boss by its foot line, `e.y + e.r * 0.6`, not `e.y + e.r`; today you are painted behind it for about 17 px where you stand in front of its feet.
  - The glow after half health turns the mane yellow. Make it clearly red-orange.
  - Test that a flashing boss is drawn from the spare canvas and that a raged one gets its glow.
  - The comments that say you see the boss when it starts from off screen are wrong above the screen: there you see its warning on the ground, not its body.

- [ ] **Step 1: Failing tests**
  - `every boss skill has a 3D look`: the three rows exist and run without error for `k` = 0, 0.5 and 1.
  - `the flames are where the fire hits`: every puff lies within `half` of `beamAngle` and closer than `fireReach`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement.** `pounce_hit`: `boom` plus `chunks` of magma at the true radius. `quake_hit`: a fire ring to 190 px and 16 bursts round it. `breath`: like `flamethrower`, bigger. Without WebGL, effects draw the picture named in `flat`, and puffs use the `flamethrower` picture. Lamps in `drawLight`: its mouth during breath, its cracks after half health. Sounds, all existing: `growl` on appearing, at the roar and at each warning; `meteors` for a landing, `flamethrower` for the breath, `earthquake` for the quake.
- [ ] **Step 4:** Both suites PASS. Pictures of all three hits with 3D, and one of each with 3D turned off.

### Task 7: The bot dodges them, then balance

**Files:** Modify `tools/sim.js` (`dodge` only, plus its top comment), maybe `dmg` in `BOSSES`.

- [ ] **Step 1: Before.** Make a scratch copy of today's `sim.js` and `index.html` with the map fixed to the Volcano. Play 20 runs in 4 groups of 5 at the same time. Write down wins, deaths to the boss, and the length of the boss fight. (Do this before Task 1 touches the game.)
- [ ] **Step 2: Teach it.** A danger may now return a number from 0 to 1 (deeper inside = worse), so the bot can tell the shortest way out of a big circle. Pounce: the locked circle, `r + player.r + 6`. Breath: the part of the fan the fire has not passed yet, from the lock on. Quake: its circle, for the whole warning. It reads only `game.BOSSES` and what is on the screen.
- [ ] **Step 3: After.** The same 20 runs. Target: wins within 2 of the "before" number. Clearly fewer: lower `dmg` in steps of 0.1, never remove a skill. Clearly more: raise `dmg` the same way. Report both tables to the owner.
- [ ] **Step 4:** `nice -n 10 node tools/sim.js 5 1` exits 0, repeatable, 0 self-checks failed, inside the stop hook's 50 seconds.

### Task 8: Notes and handover

- [ ] **Step 1:** Run both suites, the 5 runs and the final pictures once more on the finished code.
- [ ] **Step 2:** `CLAUDE.md`: a short "Bosses" note (`BOSSES`, one row per map, art from `tools/make_boss.js`, a new skill needs a warning, a `LOOKS` row and a danger in `dodge`). `JOURNAL.md`: one short entry at the top.
- [ ] **Step 3:** Tell the owner what to try (including how to jump straight to the boss) and ask whether to commit.
