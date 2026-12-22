# Monster Attacks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Level-up cards give half of what the shop gives, each element moves and attacks in its own way, evolved monsters add a special attack, and the Volcano has only normal monsters.

**Architecture:** The lunge section of `index.html` grows into one data table (`ATTACKS`) and one step function (`attackStep`, today's `lungeStep`), keeping the modes `chase -> windup -> lunge -> rest`. Things that outlive the attacker go into two new lists, `foeShots` and `hazards`. All damage to the player from monsters goes through one function, `hurtPlayer`.

**Tech Stack:** Plain HTML and JS, canvas 2D, Node for the tests. No packages.

**Spec:** `docs/superpowers/specs/2026-12-22-monster-attacks-design.md`

## Global Constraints

- The game opens by double-click: no build step, no modules.
- Rules use the seeded `random()`/`rand()`; drawing code never does.
- Every warning lasts at least 0.4 s. Dashing is safe from every attack.
- Enemy shots are red-rimmed and slower than you walk (170 px/s).
- At most 6 monsters shoot, swoop or slam at once. Leaps and mini-bosses do not count.
- Only monsters on screen may start an attack.
- A strong push (`LUNGE_BREAK`) cancels a warning, earth stun stops attacks, water slow slows them. None of these work on the boss.
- While a gate is open (`exit`), everyone only chases and leaps.
- The boss keeps `BOSS_LUNGE`. No new art.
- `index.html`, `tools/*.js`, `JOURNAL.md` and `CLAUDE.md` use CRLF line ends. Keep them.
- Tests and sims start with `nice -n 10`, at most 6 at once. Pictures come from `node tools/look.js`, not Chrome.
- **Do not commit until the owner asks.** A task ends when its tests are green. Run `/verify` right before the commit.

## Review Focus

1. A spitter stands at 220 px but your starter only reaches 170 px: you must be able to walk up to it and hit it. (Task 3)
2. A gate opens while monsters are winding up a shot or slam: the attack is dropped and they chase. (Task 2)
3. Shots, trails or rings left over when you enter the corridor, change stage or start a new run: all gone. (Task 3)
4. A swoop pushes you against a wall: you stay inside the arena. (Task 4)
5. A monster dies during its warning: no attack comes out. (Task 5)

---

### Task 0: Level-up cards give half of what the shop gives

The owner's request (2026-12-22): "when getting upgrade card, the stats improved should be half of what the shop is offering to balance the game".

**Files:** Modify `index.html` (`WARES`, `UPGRADES`, `STAGE_HP`). Test: `tools/arena_tests.js`.

**Interfaces — Produces:** `GAIN = { hp: 20, power: 0.15, haste: 0.08, speed: 0.08 }` (the shop's amounts) and `CARD_SHARE = 0.5`. `WARES` and `UPGRADES` both use them, in the effect and in the text, so they cannot drift apart. Cards become Power +7.5%, Haste -4%, Swift Feet +4%, Vitality +10 max HP and heal 10. Split Shot, Piercing and Long Reach have no shop version and stay. The shop does not change.

- [ ] **Step 1: Failing test** `a level-up card gives half of what the shop gives`: apply each of the four cards and its shop twin to fresh stats; the card's change is half the shop's (within 0.001), and each text shows its real number.
- [ ] **Step 2:** Run the arena suite. Expected: it FAILS.
- [ ] **Step 3: Implement**, with `STAGE_HP = [0, 0.85, 0.15, 0.2, 0.6]`. Tried on a copy, 20 runs each: random cards 5 wins, attack cards 14 (today 10 and 17; without softer monsters 0 and 6).
- [ ] **Step 4:** Both suites PASS.

### Task 1: Normal monsters only in the Volcano, same income

**Files:** Modify `index.html` (`STAGE_EVOLVED`, `STAGE_HP`, `MINI`, `pickSpawnSpecies`, `spawnMini`, `dropLoot`, `dropCoins`). Test: `tools/arena_tests.js`.

**Interfaces — Produces:** `STAGE_EVOLVED = { volcano: [0, 0, 0, 0, 0] }` (a later arena adds its own row); `STAGE_PAY = [1, 1, 1.24, 1.5, 1]`, multiplying XP and coin chance of ordinary kills; `spawnMini()` is evolved only when the map's row has a chance above 0.

- [ ] **Step 1: Failing tests.** Change the test "mini-bosses: one in stages 1 and 2..." to expect `SPECIES[e.id].evolvesTo` to exist (a normal species), still at least 5 times as tough as a fresh Emberkit of that moment. Add:
  - `the Volcano sends only normal monsters, in every stage and with the boss`: for stages 1-4, 200 `spawnEnemy(pickSpawnSpecies())`; every non-boss id has `evolvesTo`.
  - `later stages still pay what evolved monsters used to pay`: in stage 3, a kill adds exactly 1.5 XP; over 2000 kills coins per kill are `COINS.chance * 1.5` within 10%.
- [ ] **Step 2:** `nice -n 10 node tools/arena_tests.js`. Expected: these three FAIL, the rest PASS.
- [ ] **Step 3: Implement.** Normal species have less HP than the mix had, so keep the total toughness: `STAGE_HP = [0, 0.85, 0.18, 0.27, 0.85]`, `MINI = { hp: 14, r: 2.5, dmg: 1.5, speed: 60, xp: 10, reach: 1.6 }`. `reach` scales attack sizes in later tasks. Pile coins stay worth `COINS.evolved`.
- [ ] **Step 4:** Whole arena and combat suites PASS.

### Task 2: Attack table, limits, and the fire style

**Files:** Modify `index.html:853-877` and the enemy loop. Test: `tools/combat_tests.js`.

**Interfaces — Produces:**
- `ATTACKS = { leap, spit, swoop, slam }`, each `{ range, windup, time, speed, rest, wait }` like `LUNGE`. `leap` keeps LUNGE's numbers.
- `STYLE = { fire: 'leap', water: 'spit', air: 'swoop', earth: 'slam' }`; `PACE = { fire: 1.25, water: 1, air: 1, earth: 0.75 }` applied to `speed` in `spawnEnemy` (not the boss).
- `attackOf(e) -> string`: `'leap'` for the boss or while `exit` is set, else `STYLE[type]`. The boss still uses the `BOSS_LUNGE` numbers.
- `e.attack`: set when a windup starts. `attackRow(e)`: the numbers for `e.attack`, or `BOSS_LUNGE`.
- `MAX_ATTACKERS = 6`; `attackStep(e, dt) -> { speed, ang }` replaces `lungeStep`.
- `hurtPlayer(dmg, big = false) -> boolean`: today's contact damage block moved into a function; false while `hurtCd > 0` or `dashLeft > 0`.
- `PACK = { size: 2, range: 120, delay: 0.15 }`; `e.called` marks a monster called by another's leap. It does not call more.

Until Tasks 3-5, `STYLE` maps all four elements to `'leap'`; each task switches on its own.

- [ ] **Step 1: Failing tests**
  - `fire is fast and earth is slow and tough`: average `speed` of 300 spawns, Emberkit / Drizzlet within 5% of 1.25, Sproutle / Drizzlet within 5% of 0.75; Sproutle `maxHp` at time 0 is 1.3 times `SPECIES.sproutle.hp * WAVE1_HP`.
  - `when one Emberkit leaps, two others close by follow, and no more`: 5 Emberkits within 60 px of you with `lungeCd` 9, one set to 0; after 0.5 s exactly 3 have left `chase`.
  - `an attack never starts off screen`: enemy 20 px outside the view, `lungeCd` 0, range raised to 2000 in the test; still `chase` after 60 steps.
  - `an open gate turns a slam or shot warning back into a chase`: `e.mode = 'windup'`, `e.attack = 'slam'`, open the exit, step 1; `e.mode === 'chase'`.
- [ ] **Step 2:** Run the combat suite. Expected: the four FAIL.
- [ ] **Step 3: Implement** the interfaces above. Sproutle's HP bonus is `TOUGH = { earth: 1.3 }` in `spawnEnemy`. The two existing lunge tests must pass unchanged.
- [ ] **Step 4:** Both suites PASS.

### Task 3: Water: Drizzlet's shot and Torrentail's fan

**Files:** Modify `index.html` (attack section, the resets at `:577`, `:602`, `:617` and `skipToWave`, drawing, `drawLight`, `window.game.peek`). Test: `tools/combat_tests.js`, `tools/arena_tests.js`.

**Interfaces — Produces:** `foeShots: [{ x, y, vx, vy, r, life, dmg }]`, also in `peek()`; `clearFoeAttacks()` empties `foeShots` and `hazards`; `ATTACKS.spit = { range: 260, windup: 0.5, time: 0, speed: 130, rest: 0.6, wait: [2, 3.5], hold: 220, back: 150, r: 7, life: 3, dmg: 0.8, fan: 0.45 }`.

Movement: walk in until 220 px, stand still, walk back at 0.7 speed when closer than 150 px. With a wall in between, use `chaseAngle` as today. The aim locks at 40% of the windup left, like the leap. A shot ends on hitting you or when `life` runs out; walls do not stop it.

- [ ] **Step 1: Failing tests**
  - `a Drizzlet stops at a distance, warns, then spits one slow shot`: from 400 px away it settles 200-240 px away; at least 24 frames of `windup` before `foeShots.length === 1`; shot speed below 170.
  - `a Torrentail spits three shots with gaps`: 3 shots, neighbours 0.45 rad apart, so more than 60 px apart at 200 px.
  - `an enemy shot hurts you once, and a dash goes through it`: standing still, HP drops once and the shot is gone; with `dashLeft` 0.18 as it arrives, HP is unchanged.
  - `at most 6 monsters shoot at once`: 20 Drizzlets in range with `lungeCd` 0; over 300 steps never more than 6 in `windup`; a mini-boss among them can still start.
  - `Emberkit can walk up to a Drizzlet and hit it`: hold the arrow key towards it from 400 px; it loses HP within 5 s.
  - arena suite, `enemy shots and hazards are gone in the corridor, a new stage and a new run`: put one of each in the lists, then check both are empty after each of the three.
- [ ] **Step 2:** Run both suites. Expected: the new ones FAIL.
- [ ] **Step 3: Implement**; set `STYLE.water = 'spit'`. Drawing: a glow at the mouth that grows during the warning, a blue ball with a red rim and a dark outline, one `lamp` per shot.
- [ ] **Step 4:** Both suites PASS.
- [ ] **Step 5:** `look.js` pictures of a warning, a shot and a fan on the lava side of the Volcano. The rim must stand out from the lava and from your own water shots.

### Task 4: Air: Gustling's swoop and Galeraptor's push

**Files:** Modify `index.html` (attack section, player movement). Test: `tools/combat_tests.js`.

**Interfaces — Produces:** `ATTACKS.swoop = { range: 200, windup: 0.5, time: 0.6, speed: 420, rest: 0.7, wait: [2, 4], orbit: 160 }`; `player.kx`, `player.ky` (0 at the start of a run, fading like an enemy's push, moved in the same 8 px steps as walking); `GALE_PUSH = 420`.

Movement: chase until 220 px away, then circle at 160 px. The side (`e.side`, 1 or -1) comes from `random()` at spawn. Walk direction = tangent plus a pull of `(distance - 160) / 60`, limited to -1..1. With a wall in between, use `chaseAngle`. The swoop is the `lunge` mode with the swoop row, so touching it hurts through `hurtPlayer`.

- [ ] **Step 1: Failing tests**
  - `a Gustling circles you before it swoops`: with `lungeCd` 9, after 3 s its distance stays 130-190 px for 3 more seconds while its angle around you changes by more than 1 rad.
  - `a swoop warns, then flies past you in a straight line`: at least 24 frames of `windup`; `lungeAng` does not change during `lunge`; it ends on your far side.
  - `stepping aside avoids the swoop`: walk sideways once the aim locks; HP is unchanged.
  - `a Galeraptor's swoop pushes you, a Gustling's does not`: moved more than 40 px against less than 1 px.
  - `the push never puts you in a wall`: you stand beside a wall, the push goes into it; never `solidAt`.
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3: Implement**; set `STYLE.air = 'swoop'`. `drawWarning` draws the lane from `attackRow(e)`.
- [ ] **Step 4:** Both suites PASS.

### Task 5: Earth: Sproutle's slam and Thornwarden's ring

**Files:** Modify `index.html` (attack section, drawing, `drawLight`, `peek`). Test: `tools/combat_tests.js`.

**Interfaces — Produces:** `ATTACKS.slam = { range: 40, windup: 0.7, time: 0, speed: 0, rest: 0.9, wait: [1.5, 3], r: 70, dmg: 1.3 }`; `hazards: [{ kind: 'ring' | 'fire', x, y, r, max, life, dmg, hit }]`, also in `peek()`; `RING = { max: 180, speed: 220, width: 10, dmg: 0.8 }`. Slam and ring sizes are multiplied by `MINI.reach` for a mini-boss.

- [ ] **Step 1: Failing tests**
  - `a slam warns with a circle, hits inside it and misses outside`: at least 40 frames of `windup`; HP drops at 60 px and not at 100 px.
  - `you can walk out of a slam`: start 40 px away and walk off when the warning starts; HP is unchanged.
  - `a Thornwarden's ring hits once, stops at 180 px, and a dash goes through it`: standing at 120 px, HP drops once; at 200 px never; dashing as it arrives, never.
  - `a monster killed during its warning does nothing`: kill it at half the windup; HP is unchanged and both lists stay empty. Check slam and spit.
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3: Implement**; set `STYLE.earth = 'slam'`. Drawing: a red circle that fills up, then dust and a small `shake`; the ring is a bright line with a `lamp`.
- [ ] **Step 4:** Both suites PASS.

### Task 6: Blazefang's burning trail

**Files:** Modify `index.html` (attack section, drawing, `drawLight`). Test: `tools/combat_tests.js`.

**Interfaces — Consumes:** `hazards`, `hurtPlayer`. **Produces:** `TRAIL = { r: 14, gap: 18, life: 2, dmg: 0.5 }`.

- [ ] **Step 1: Failing tests**
  - `a Blazefang's leap leaves fire for about 2 seconds, an Emberkit's does not`: 4-6 fires after the leap, none after 2.2 s; 0 for an Emberkit.
  - `the trail burns you if you stand in it, not if you dash over it`.
  - `the giant boss leaves no trail` (the boss is unchanged in this job).
- [ ] **Step 2:** Expected: FAIL.
- [ ] **Step 3: Implement**: drop a fire every 18 px travelled during the leap. Draw flickering flames with a `lamp` each.
- [ ] **Step 4:** Both suites PASS.

### Task 7: The bot dodges, then balance

**Files:** Modify `tools/sim.js` (the owner's yes to the design covers this), and the numbers in `index.html` if needed.

**Interfaces — Consumes:** `foeShots`, `hazards`, `enemies` (`mode`, `attack`, `lungeAng`, `modeLeft`) from `peek()`; `game.ATTACKS` (add it to the hook).

- [ ] **Step 1:** Add `dodge(player, s) -> { x, y, dash } | null` and use it before the normal steering, after the lava rule. Step sideways out of a shot that will pass within 25 px in the next 0.6 s, and out of a leap or swoop lane once its aim locks. Walk out of a slam circle. Leave a fire. Dash when a ring is within 30 px and the dash is ready. Return null when nothing threatens. It reads only what a player can see.
- [ ] **Step 2:** `nice -n 10 node tools/sim.js 5 1`. Expected: exit 0, `repeatable`, `0 self-checks failed`.
- [ ] **Step 3:** The same 40 forced Volcano runs as the "before" batch (20 with random cards, 20 with attack cards). Compare wins, HP lost per minute and coins per stage.
- [ ] **Step 4:** Target: random cards 7-13 wins out of 20, attack cards 14-18. If wins are too few, lower the `dmg` numbers in `ATTACKS`, `RING` and `TRAIL` first, then `STAGE_HP`, then `MAX_ATTACKERS`. If wins are too many, raise `STAGE_HP`. If coins per stage moved by more than 15%, adjust `STAGE_PAY`. Repeat Step 3.

### Task 8: Pictures, notes and handover

**Files:** Modify `CLAUDE.md`, `JOURNAL.md`.

- [ ] **Step 1:** `look.js` pictures: each of the 8 attacks, a busy stage 3, a normal mini-boss, and an endless map. Check warnings read clearly, nothing hides the trainer, and there are no page errors.
- [ ] **Step 2:** Run both suites and the `verify` skill (5 runs). Report any TIMEOUT.
- [ ] **Step 3:** Add a "Monster attacks" line to `CLAUDE.md` (the table, the lists, `hurtPlayer`, the per-map `STAGE_EVOLVED` row) and correct its arena line. Add a short `JOURNAL.md` entry with line pointers.
- [ ] **Step 4:** Tell the owner what to try, and ask whether to commit.
