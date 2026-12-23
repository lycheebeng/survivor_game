# Sea Arena Part 2: Sea Monsters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the four approved sea monsters in the Sea arena, each with its own way of attacking, and teach the test bot their dangers.

**Architecture:** A `SPECIES` row may name its own `style`; `attackOf` uses it before the element's style. Four new `ATTACKS` rows (`slide`, `bubble`, `volley`, `beam`) run through the existing chase → warning → attack → rest steps in `attackStep`. A per-stage table picks the Sea's own monsters.

**Tech Stack:** Plain HTML + JS canvas (`index.html`), Node test scripts in `tools/`.

**Spec:** `docs/superpowers/specs/2026-12-23-sea-arena-design.md`, "Part 2".

## Global Constraints

- No build step; opens by double-click. Files stay CRLF.
- Rules use the seeded `random()`; drawing never does.
- Every attack shows its full, true danger area first; hit area, drawing and walls agree.
- Every hit goes through `hurtPlayer`; every new danger is in the bot's `dodge`.
- The new monsters are never a starter, an orb or a card. The Volcano and the open maps play exactly as before.
- No commit until the owner asks.

## Numbers

| Monster | HP / radius | Attack |
|---|---|---|
| Skimpup → Breakrunner | 26 / 9 → 60 / 13 | `slide`: starts within 240 px, windup 0.6 s, 300 px in 0.6 s, one hit; rest 0.5 s after a hit, 1.2 s after a miss, 2 s after a rock. Evolved: a second slide after a 0.35 s warning |
| Lumibell → Stormbell | 26 / 9 → 60 / 13 | `bubble`: windup 0.5 s, 70 px/s, follows 4 s, half a hit. The pair takes turns, 2 s apart. Evolved: two bubbles |
| Reefling → Reefbrute | 42 / 10 → 96 / 14 | `volley`: stays about 140 px away, windup 0.5 s, 2 shots 0.3 s apart. Water speed ×2.2 (others ×1.5). Evolved: fan of 3 each time |
| Gloamlure (Sea mini-boss) | 60 / 13 before `MINI` | `beam`: starts within 280 px, windup 1.0 s, 300 × 36 px, sweeps 70° in 1.6 s, one hit, rest 1.5 s |

Stages: 1 Drizzlet + Skimpup; 2 adds Lumibell; 3 adds Reefling; boss Drizzlet + Skimpup. 6 in 10 are the Sea's own.

## Review Focus

- The gate opens in the middle of any of the new attacks: everyone runs, nothing stays armed.
- The partner of a Lumibell dies, is stunned or is left far behind: the other still attacks, half as often.
- A slide or beam next to a rock or the arena edge: the warning ends where the attack ends.
- A slowed or stunned monster: a slide or beam still hits at most once.
- A level-up card opens during a beam or with bubbles in the air: everything waits.

---

### Task 1: Own style per species, and the slide

**Files:** `index.html` (`SPECIES`, `ATTACKS`, `attackOf`, `attackStep`, `drawWarning`), `tools/combat_tests.js`

**Produces:** `SPECIES[id].style?: string`; `ATTACKS.slide`; `laneLength(e): number` (how far the slide really goes before a wall); `e.again: boolean` (second slide is due); `e.dizzy: boolean`.

- [ ] Tests: warning lasts 0.6 s; slides 300 px (±10) in the open; hits once, also at 40% speed; rest 1.2 s on a miss, 2 s at a rock, 0.5 s on a hit; Breakrunner slides twice with a warning before each, Skimpup once; a step to the side during the warning avoids it; `laneLength` stops at a rock.
- [ ] Run `node tools/combat_tests.js slide`. Expected: all FAIL (unknown species).
- [ ] Implement. The lane drawn is `laneLength(e)` long, plus the body.
- [ ] Run again. Expected: PASS.

### Task 2: Lumibell pair and its bubbles

**Files:** `index.html` (`release`, `moveFoeAttacks`, `spawnEnemy`, spawn loop), `tools/combat_tests.js`

**Consumes:** `style`. **Produces:** `ATTACKS.bubble`; `spawnPair(id)`; `e.mate`; a foe shot with `follow` (its speed) and `bubble: true`.

- [ ] Tests: a bubble moves at 70 px/s, turns towards you, is gone after 4 s, at a wall and on a hit; costs half a normal hit; a dash passes through; a pair sends about twice as many in 20 s as a single one, never two within 1.5 s of each other; Stormbell sends two at once; `spawnPair` makes two that name each other.
- [ ] See them fail, implement, see them pass (`node tools/combat_tests.js bubble`).

### Task 3: Reefling volley

**Files:** `index.html` (`walk`, `attackStep`, enemy loop), `tools/combat_tests.js`

**Produces:** `ATTACKS.volley`; `SPECIES[id].swim?: number`.

- [ ] Tests: 2 shots 0.3 s apart along the same line; Reefbrute 3 + 3; keeps between `back` and `hold` from you; swims 2.2× its land speed; half damage at the Sea like a Drizzlet.
- [ ] See them fail, implement, see them pass (`node tools/combat_tests.js volley`).

### Task 4: Gloamlure's beam

**Files:** `index.html` (`fireReach` gets a `far` argument, `beamAngle`, `attackStep`, `spawnMini`), `tools/combat_tests.js`, `tools/arena_tests.js`

**Produces:** `ATTACKS.beam`; `lightAngle(e): number`; `lightHits(e): boolean`; `game.lightHits`.

- [ ] Tests: warning 1.0 s; sweeps 70° in 1.6 s; at most one hit, also when slowed; 300 px reach, not behind a rock; standing behind it or past the reach is safe; a mini-boss at the Sea is a Gloamlure with `MINI` HP and size, in the Volcano still a normal species.
- [ ] See them fail, implement, see them pass.

### Task 5: Who comes in which stage

**Files:** `index.html` (`SEA_MONSTERS`, `pickSpawnSpecies`, spawn loop), `tools/arena_tests.js`

- [ ] Tests: own monsters per stage as in the table, about 6 in 10; evolved share as in `STAGE_EVOLVED` (counted as species without `evolvesTo`); a Lumibell always comes with a partner and the pair uses up two turns; the Volcano's order of species for a seed is unchanged; no new monster in `BASE_FORMS`.
- [ ] See them fail, implement, see them pass.

### Task 6: Looks and light

**Files:** `index.html` (`drawWarning`, `drawMouth`, shots, `drawLight`, `drawEnemy`), `tools/combat_tests.js` (draw test list)

- [ ] Add the seven ids to the test that draws every attack from start to end, plus a mini-boss Gloamlure. See it fail or draw the old way, then implement: lane, bubble (see-through, red rim), beam and its whole swept area, growing lantern, dizzy stars, lamps (lantern seen first in the dark).
- [ ] Look at each attack in a busy moment with `tools/look.js`.

### Task 7: The bot

**Files:** `tools/sim.js` (`dodge`), `tools/combat_tests.js`

- [ ] Add dangers: slide lane (cut at walls), bubbles (towards you), beam (swept area, deeper is worse). Volley shots already count.
- [ ] Run `node tools/sim.js 5 1`. Expected: 0 failed self-checks, repeatable.

### Task 8: Measure, review, write down

- [ ] Both whole suites, `node tools/sim.js 5 1`, 20 Sea games on the seeds of part 1 (report only).
- [ ] One fresh reviewer, one fix pass (test first).
- [ ] `CLAUDE.md`, `JOURNAL.md`, and `game-dev-lessons` if a bug got through.
