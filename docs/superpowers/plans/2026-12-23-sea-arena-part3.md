# Sea Arena Part 3: Tidemaw Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tidemaw is the boss of the Sea: approved art at 1.5×, three skills, a fin that circles in stage 3, and a test bot that knows the dangers.

**Architecture:** A `BOSSES.sea` row runs through the existing chase → warning → attack → rest steps of `attackStep`. What stays on the ground after the boss is done (geyser circles, the wet line, the closing wave) are new kinds in `hazards`, so a slowed or resting boss does not change them. Drawing reads the same helpers as the hit tests (`jetReach`, `inJet`, `inGap`).

**Tech Stack:** Plain HTML + JS canvas (`index.html`), WebGL looks (`fx3d.js`), Node test scripts in `tools/`.

**Spec:** `docs/superpowers/specs/2026-12-23-sea-arena-design.md`, "Part 3".

## Global Constraints

- No build step; opens by double-click. Files stay CRLF.
- Rules use the seeded `random()`; drawing never does. No new random call outside the Sea: the Volcano's seeded runs stay identical.
- Every attack shows its full, true danger area first; hit area, drawing and walls agree.
- Every hit goes through `hurtPlayer`; every new danger is in the bot's `dodge`.
- One use of a skill hits at most twice. Never the same skill twice in a row.
- No commit until the owner asks.

## Numbers

| Skill | Starts within | Warning | Attack | Rest |
|---|---|---|---|---|
| `geyser` | 400 | 0.6 s tail slap | 5 circles, 0.35 s apart, r 60, each bursts 0.9 s after it appears; 0.7 of its damage; at most 2 hits | 1.2 s |
| `jet` | 350 | 1.0 s, aim locks for the last 0.5 s | line 420 × 70, ends at the first wall; runs out in 0.8 s (0.9 of its damage, once); the wet line bursts 0.8 s later (0.6, once) | 1.2 s |
| `tide` (after half health) | 350 | 1.2 s roar | ring r 270 with a 60° gap closes in 2.6 s, 20 px thick (0.8, once); then a column r 70 (0.9, once) | 1.4 s |

Row: near 110, edge 70, wait 2 to 3.5 s, rage 0.75, roar 1.0 s. Balance may lower damage (spec: damage before variety).

## Review Focus

- The gap of the closing wave opens on rock, or the only way out is blocked: it must always lead to open ground.
- The boss dies, or you die, with circles, a wet line or a wave still on the ground: nothing hits afterwards, the next run starts clean.
- A level-up card opens while a wave closes: everything waits.
- The boss is slowed to a crawl: a skill still hits at most twice.
- The tide art, the map file or WebGL is missing: the fight still works and can be drawn.

## Tasks

### Task 1: The boss row, its poses and its picture

**Files:** Modify `index.html` (`BOSSES`, `POSES`, preload, `bossPose`, `drawBoss`). Test `tools/combat_tests.js`.

**Interfaces:** Produces `BOSSES.sea` (skills `geyser`, `jet`, `tide`, field `tint: { multiply, glow, lamp }`), `SEA_POSES` (same shape as `POSES`), `tidePose(e) -> { move, frame }`.

- [ ] Tests: the Sea's boss is named Tidemaw and its health equals the old giant's; every `SEA_POSES` picture is a 192 px grid with 5 rows and the frames it says; wet → `swim`, dry and walking → `haul`, dry and still → `idle`; each skill's pose has `_sea` in water; a missing picture draws the Torrentail.
- [ ] See them fail, implement, see them pass, whole suite.

### Task 2: Geyser Chain

**Interfaces:** Produces hazard `{ kind: 'geyser', x, y, r, life, max, dmg, cast: { left } }`, `placeGeysers(e, L)`, `burstHazard(h)` (called once when `life` runs out).

- [ ] Tests: 5 circles, 0.35 s apart, each where you were; walking straight on dodges all; standing still is hit exactly twice; no damage before a circle's 0.9 s are over; a slowed boss gives at most 2 hits; circles outlive the windup and the boss's death clears nothing early.

### Task 3: Tide Cutter

**Interfaces:** Produces `rayReach(x, y, ang, far)` (from `fireReach`), `jetReach(e)`, `inLine(h, o)`, hazard `{ kind: 'line', x, y, ang, len, wide, life, max, dmg }`.

- [ ] Tests: aim follows, then stays for the last 0.5 s; the tip runs out over 0.8 s (you are safe ahead of it); a wall ends it, for the hit and the burst alike; one hit from the jet, one from the burst; a side step of 50 px dodges both.

### Task 4: Closing Tide

**Interfaces:** Produces `tideGap(e, x, y) -> angle`, `inGap(h, o)`, hazard `{ kind: 'tide', x, y, r, from, gap, half, life, max, dmg, hit, column }`.

- [ ] Tests: only after half health; ring and gap stay where first shown; the gap leads to open ground from every walkable tile of the Sea; through the gap = no hit; a dash through the wave = no hit; standing still = 2 hits; missing map file works.

### Task 5: Warnings, effects, light and the fin

**Files:** Modify `index.html` (`drawWarning`, `drawHazard`, `drawLight`, `drawSharks`), `fx3d.js` (`LOOKS`: `geyser_hit`, `jet`, `jet_hit`, `wave`, `column_hit`).

**Interfaces:** Produces `bigFin() -> { x, y, ang } | null` (stage 3 only, from `time`).

- [ ] Tests: a full life of each skill can be drawn with and without WebGL on the strict canvas; the fin is only there in stage 3 and always over deep water.
- [ ] Pictures with `tools/look.js`: each skill's warning and hit, on sand and in water, HUD on.

### Task 6: The bot, balance and notes

**Files:** Modify `tools/sim.js` (`dodge`), `CLAUDE.md`, `JOURNAL.md`.

- [ ] The bot knows: circles near their burst, the locked or running jet and the wet line, the wave (go for the gap, dash through when it is close), the column.
- [ ] Volcano runs identical to before (`node tools/sim.js 5 1`: 3 of 5 won, same lines for runs 3 to 5).
- [ ] 20 Sea games: 9 to 14 won. If fewer, add up damage by source, then lower damage.
