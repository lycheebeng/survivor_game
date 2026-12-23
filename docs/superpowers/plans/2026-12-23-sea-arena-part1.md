# Sea Arena, Part 1 (beach, tide, sharks) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Sea becomes a closed beach arena with 3 timed stages: the tide rises each stage, and sharks hunt whoever is in the water, you and the monsters.

**Architecture:** `maps/sea.js` holds the map as text, like the Volcano. `index.html` builds one height for every 3 px of it; the tide is a single number, and everything lower is under water. Sharks are a list of their own, separate from `enemies`, so no skill can touch them.

**Tech Stack:** Plain HTML + JS, Canvas 2D. Tests are the project's own Node scripts. No libraries.

**Spec:** `docs/superpowers/specs/2026-12-23-sea-arena-design.md` ("Part 1: the beach"). Look and numbers: `prototypes/sea_arena.html`. Copy its values, not its code structure.

## Global Constraints

- Opens by double-click: no build step, no `fetch`.
- The Volcano, Cloud and Mountain play exactly as before: seeded runs there are identical before and after.
- Missing `maps/sea.js` or `maps/backstage.js`: the Sea is today's endless map.
- Rules use the seeded `random()`/`rand()`/`pick()`; drawing never does.
- Every bite shows its warning first, at its true size. Bites on you go through `hurtPlayer`.
- Part 1 uses today's monsters and today's giant (Torrentail, `BOSS_LUNGE`).
- `index.html`, `tools/*.js`, `CLAUDE.md` and `JOURNAL.md` have CRLF line ends: keep them.
- Tests and sims run with `nice -n 10`, at most 6 at once; pictures come from `tools/look.js`, not Chrome.
- Work on a new branch `sea-arena`. **Do not commit until the owner asks.** A task ends when both suites are green. Run `/verify` right before the commit.

"Both suites" below means `nice -n 10 node tools/arena_tests.js` and `nice -n 10 node tools/combat_tests.js`, started together. Today: 57/57 and 83/83.

## Review Focus

1. A level-up card or pause opens during a shark's warning: the shark must wait, not bite when the card closes. (Task 3)
2. You leave through the gate, or die, with a shark on you: nothing follows into the corridor or the next run, and the next run starts at low tide. (Task 3)
3. A shark and your shot kill the same monster in one frame: XP and coins are paid once. (Task 3)
4. The tide rises under you while you stand still: you get at least the full 1.0 s warning before any bite. (Task 3)
5. A very wide or very small window: monsters still come from spots you can't see, and drawing does not fail at the map edge. (Tasks 1 and 4)

---

### Before Task 1: the "before" games

- [ ] Copy `index.html`, `fx3d.js`, `maps/` and `tools/sim.js` to the scratchpad as `sea_before/`. In scratch copies of the bot with the map fixed, play 5 seeded runs each on the Volcano, Cloud and Mountain and 20 on the open Sea, saving every printed line. Task 6 compares against these files.

### Task 1: The map

**Files:** Create `maps/sea.js`. Modify `index.html` (script tags :58, `STAGE_EVOLVED` :190, fallback :306, `SOLID` :312, `inLava` :322, self-checks :435). Test: `tools/arena_tests.js`.

**Interfaces — Produces:** `ARENAS.sea = { tile: 32, start: [25, 21], sea: true, grid }`, 50 × 34. `A.sea` is how all later code asks "is this the beach?". Tiles: `#` reef wall, `~` always deep, `1`/`2` floods at stage 2/3, `.` always dry, `=` planks, `S` ship, `R` rock, `P` palm, `G` gate, `V` bubbling spot.

- [ ] **Step 1: Failing tests**
  - `the Sea is a closed arena with four gates`: 50 × 34; every edge tile is `#` or `G`; 16 `G`, 4 per side; the start tile is `.`.
  - `monsters come out of deep water on all sides`: 18 `V` tiles, all with a deep tile (`~` or `V`) on at least 3 of their 4 sides; from every camera position in a 1120 × 620 view at least 6 are hidden, and in an 800 × 600 view too.
  - `sea water does not burn`: `inLava` is false on `~`, `1`, `2` and `V` in the Sea, still true on the Volcano's `~`.
  - `ship, rocks and palms are solid`: `solidAt` true on `S`, `R`, `P`.
  - `without maps/sea.js, or without the corridor, the Sea is the old endless map`: load each way; `ARENAS.sea` is undefined, a run on `sea` starts and steps 60 s. Without `sea.js` the Volcano arena is still there.
- [ ] **Step 2:** Both suites. Expected: these FAIL, the rest PASS.
- [ ] **Step 3: Implement.** Write `maps/sea.js` with a script that copies `GRID` from the prototype (lines 39–74) and puts `V` at these [column, row] tiles, all checked to be in water at every tide, with at least 10 hidden from any spot: `[4,2] [14,1] [20,3] [29,3] [36,1] [45,2] [2,11] [47,11] [2,13] [47,13] [2,21] [47,20] [4,31] [13,31] [20,30] [29,30] [36,32] [45,31]`. Key at the top of the file, as in `volcano.js`. `STAGE_EVOLVED.sea = [0, 0.1, 0.2, 0.3, 0.3]`. The fallback removes both arenas. Self-checks for size, walls, gates and dry start cover both arenas.
- [ ] **Step 4:** Both suites PASS.

### Task 2: Tide and wading

**Files:** Modify `index.html` (new "Sea" block after the arena helpers, `startRun` :578, `startWave` :594, `update` :1112 and :1230, `window.game`). Test: `tools/arena_tests.js`.

**Interfaces — Produces:**

- `TIDE = [0, 0.5, 1.5, 2.5, 2.5]` by stage, `TIDE_SPEED = 0.3` per second, `let tide`.
- `seaHeight(A, x, y) -> number`: 0 deep to 3 dry, from a field built once per arena and kept on it.
- `inSea(x, y, level = tide) -> boolean`: false outside the Sea arena (corridor and open maps too) and on `=`, `G`, `#`.
- `window.game` exposes `inSea`; `peek()` gains `tide`.

- [ ] **Step 1: Failing tests**
  - `the tide covers 26, 40 and 57 percent`: share of points inside the outer wall with `inSea(x, y, level)` at 0.5, 1.5, 2.5 is 26, 41 and 57, each ± 1.
  - `the tide rises slowly at the start of a stage`: stage 1 starts at 0.5; on entering stage 2 `tide` is 0.5, after 1 s 0.8 ± 0.02, after 4 s exactly 1.5; stage 4 stays 2.5.
  - `every gate and all dry ground can be reached on foot without swimming, at every tide`: flood fill over tiles whose centre is not `inSea` and not solid, from the start, at each level: all four gates reached, and no dry tile left out.
  - `wading`: in water you cover 60% of the dry distance in 1 s; an Emberkit too; a Drizzlet covers 150%. On planks everyone is at 100%.
  - `no hidden pools in the Sea arena or the corridor`: on dry sand and in the corridor your speed is full at 40 spots where the open map's `inPool` is true.
- [ ] **Step 2:** Both suites. Expected: these FAIL, the rest PASS.
- [ ] **Step 3: Implement.** Height, exactly as the prototype: tile bases `~ V # G = 0`, `1 = 1`, `2 = 2`, `. S P = 3`; `=` and `R` take the average of the nearest known tile (up to 4 away) in the four directions. Between tile centres, blend the four bases bilinearly, then add `(smooth(x/46, y/46) - 0.5) * 0.7 + (smooth(x/15, y/15) - 0.5) * 0.18`. Copy the prototype's `hash`/`smooth` (:77–78): the game's `tileHash` gives other shores. Water is tested at the feet: `y + 20` for walking. One helper decides "in water" for both the arena and the open pools, so :1112 and :1230 stay one line each; 0.6 for non-water monsters applies in the arena only.
- [ ] **Step 4:** Both suites PASS.

### Task 3: Sharks

**Files:** Modify `index.html` (Sea block, `spawnEnemy` :1068, `clearField` :627, `startRun`, `startWave`, `update` just before dead enemies are removed, `window.game`). Test: `tools/combat_tests.js`.

**Interfaces — Consumes:** `inSea`, `tide`, `A.sea`. **Produces:**

```js
const SHARK = { count: [0, 3, 5, 7, 0], notice: 600, noticeMonster: 360, patrol: 70, speed: 250, near: 75,
  warn: 1.0, lock: 0.3, r: 42, bite: 20, share: 0.5, rest: 3.5, giveUp: 0.6, grace: 3, flee: 2 };
```

- `sharks`: `{ x, y, a, state, t, rest, goal, prey, at }`; `state` is `'patrol' | 'hunt' | 'warn' | 'bite' | 'flee'`, `prey` is `player` or an enemy, `at` is the middle of the ring.
- `moveSharks(dt)`; `canSwim(x, y) -> boolean`: 40 px inside the map, `seaHeight < tide - 0.12`, not `S` or `R` (planks are fine: they swim under them).
- Enemies gain `born` (game time). `peek().sharks`; `window.game.SHARK`.
- Test helper `beach(stage, prey)`: a quiet Sea arena with one shark, 300 px of deep water around, and `prey` (`'you'` or a species id) in it.

- [ ] **Step 1: Failing tests**
  - `a shark warns for a full second, then bites once`: you stand in water; from the first `warn` frame to the HP loss is 1.0 s ± 1 frame; you lose exactly 20, once; the next bite on you is at least 3.5 s later.
  - `the ring follows, then stops for the last 0.3 s`: while wading `at` keeps up; in the last 0.3 s it does not move.
  - `a monster loses 10, a mini-boss 10, the boss 0`: same scene; the boss is never `prey`.
  - `never bitten on dry sand or planks`: 40 random dry spots at each tide, 20 s each with 7 sharks: HP unchanged.
  - `stepping onto sand before the red ring calls it off; the dash saves you after`: the first gives no bite; dashing at 0.2 s left gives no damage; standing still 43 px from `at` gives none, 41 px does.
  - `one shark per target`: 7 sharks, you and 3 Emberkits in the water for 30 s: no two in `hunt`, `warn` or `bite` share a `prey`; and the nearest free shark within 600 px takes you before any monster.
  - `a new monster is left alone for 3 seconds`.
  - `a shark's kill pays you`: an Emberkit with 5 HP: XP up by the stage's pay, a death look, gone from `enemies`. The same with your shot landing in the same frame: paid once.
  - `skills do not touch sharks`: every skill cast on one for 5 s leaves `sharks` the same length and its path the same as without.
  - `3, 5, 7, then they flee`: counts per stage; at the boss stage 7 start in `flee`, none bites, and `sharks` is empty after 2 s, before the boss's first attack.
  - `a card or pause stops the clock`: open a level-up 0.5 s into a warning, wait 5 s, close it: 0.5 s ± 1 frame is still left.
  - `nothing follows you out`: with a shark in `warn`, step into the gate, and separately die: no damage in the corridor, `sharks` is empty there, and a new run has `tide` 0.5 and 3 sharks on patrol.
  - `the tide coming in gives a full warning`: stand on a `1` tile as stage 2 starts; the first HP loss is at least 1.0 s after `inSea` first turns true.
- [ ] **Step 2:** Both suites. Expected: these FAIL, the rest PASS.
- [ ] **Step 3: Implement** from the prototype's `stepShark` (:132–165), with these decisions:
  - Patrol: a new goal every 9 s or within 40 px of the old one, 70% of them near you; double speed when over 600 px from you; turns at most 1.6 rad/s.
  - Hunt: turns 6 rad/s; at 75 px it warns; it gives up (rest 0.6 s) when the prey is dry or dead, or after 6 s. Same while warning, until the lock.
  - Steering tries 0, ±0.5, ±1, ±1.7, ±2.6 rad off course, 34 px ahead, for `canSwim`. A shark the shore has closed in on drifts to its goal, never across dry sand.
  - A bite tests feet (`y + 12`): in water and within `r` of `at`. It hits everything there except the boss and newborns: `hurtPlayer(20)` for you; monsters lose `bite * share` HP directly, no type chart, then `deathLook` and `dropLoot` if that killed them.
  - Sharks start in deep water at least 400 px from you, resting 1 to 3 s. Extra sharks join as the stage starts.
- [ ] **Step 4:** Both suites PASS.

### Task 4: The look

**Files:** Modify `index.html` (`drawLight` :1465, `lavaLean` :1496, `drawEmbers` :1505, `arenaArt` :1578, `drawArenaFloor` :1664, `arenaTops` :1739, `drawEnemy`, `drawPlayer`, `draw` :1322). Test: `tools/combat_tests.js` and pictures.

**Interfaces — Consumes:** `seaHeight`, `inSea`, `tide`, `sharks`, `SHARK`. **Produces:** `drawSeaFloor(W, H)`, `drawSharks()`, `drawSharkWarning(s)`.

- [ ] **Step 1: Failing tests**
  - `the beach can be drawn`: with `strictScreen`, `draw()` for each stage, with a shark in every state, you in water and on planks, at 320 × 400, 1280 × 720 and 3840 × 1080, and in each corner: no error.
  - `the shark ring is drawn at its true size`: the largest ring drawn for a shark in `warn` has radius 42.
  - `the Sea has no lava light or embers`: `lavaLean` is 0 at 20 spots; `drawEmbers` draws nothing.
  - `drawing does not touch the seed`: the next `random()` is the same with and without 60 `draw()` calls.
- [ ] **Step 2:** Both suites. Expected: these FAIL, the rest PASS.
- [ ] **Step 3: Implement**, taking shapes and colours from the prototype: sand, wet sand and water by height, moving foam at the shoreline, light lines on the water, seaweed marks at heights 1.5 and 2.5, planks and posts (:238), ship (:197), palms (:228), rocks (:234), gates. Fins with a wake (:284), ring and shadow (:291), bite splash (:296). Legs hidden and a foam ring for anyone wading (:310). Bubbles on `V` tiles. Night base `#6a7ba6`; a `lamp` for each of the ship's 3 lanterns, the open gate and the bubbling spots. The still parts are painted once per arena; the water is repainted only for tiles on screen. Rings and shadows sit under the monsters, fins are sorted with them by foot height.
- [ ] **Step 4:** Both suites PASS.
- [ ] **Step 5: Pictures.** `tools/look.js`: each stage at the start position, rising tide, a red ring on you and one on a monster, the ship, each gate open, a mini-boss, the boss stage. Compare side by side with the prototype. Fix what is worse. Exit code 0.
- [ ] **Step 6: Cost.** Time 200 `draw()` calls of a crowded stage 3 in the same hidden Edge, against the Volcano's stage 3. Expected: no more than 1.5 times the Volcano; otherwise paint less per frame.

### Task 5: The bot learns the beach

**Files:** Modify `tools/sim.js` (`steer`, `dodge`, `mapRoute`, main loop, top comment). The owner approved this change with the design.

**Interfaces — Consumes:** `game.inSea`, `game.SHARK`, `peek().sharks`.

- [ ] **Step 1:** `mapRoute` counts a wet tile as 4 dry ones, so it takes the planks when they are near and wades only when that is much shorter.
- [ ] **Step 2:** `steer` and `dodge` prefer dry ground: a small cost for water, far below a wall or an attack.
- [ ] **Step 3:** A shark in `warn` on the bot is a danger: the circle `r + 6` round `at`, for the time left. Locked with the bot inside: dash. Hunted while in water: head for the nearest dry ground.
- [ ] **Step 4:** Like a player, it uses only what is on the screen: sharks outside the view don't count.
- [ ] **Step 5:** `nice -n 10 node tools/sim.js 5 1`: exit 0, repeatable, 0 self-checks failed, within the stop hook's 120 s. The Volcano, Cloud and Mountain runs from "before" are identical, line for line.

### Task 6: Balance report, notes, handover

- [ ] **Step 1:** 20 seeded Sea runs in 4 groups of 5. Report: wins, how each run ended, HP lost to sharks per run, monsters killed by sharks. **Report only:** the target of 9 to 14 wins of 20 belongs to the finished Sea, after part 3. Only a broken result (no wins, a stuck run) is fixed now.
- [ ] **Step 2:** Final code once more: both suites, the 5 runs, the identical-runs comparison, the pictures.
- [ ] **Step 3:** `CLAUDE.md`: a short "Sea" note (tile keys, `tide`, `inSea`, `SHARK`, what a new water map needs) and corrected "Arena maps" and `STAGE_EVOLVED` notes. `JOURNAL.md`: one short entry at the top, including the preview and the design.
- [ ] **Step 4:** Tell the owner what to try, including how to jump to each stage, and ask whether to commit. That commit also takes the raised stop-hook limit, the design, this plan and the preview. It never takes the two doggie screenshots.
