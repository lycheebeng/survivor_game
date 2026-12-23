# The Air, part 2: monsters and Skyrend

> Built in one session, test first (superpowers:executing-plans). One fresh reviewer at the end. No commits until the owner asks.

**Goal:** the Air gets its own monsters: Tumblit, Galewyrm, Voltusk (and their evolved forms) and the mini-boss Skyrend.

**Spec:** `docs/superpowers/specs/2026-12-23-air-arena-design.md`, part 2 (all numbers come from there). The look and feel come from `prototypes/air_arena.html`.

**How:** each attack is worked out once, when its warning starts, and kept in `e.plan`. The warning, the attack and the bot all read that same plan, so what you see is what can hit you. Things that go on after the throw (whirlwinds, lightning, storm ball, arms) are `hazards`.

| Task | What | Names later tasks use |
|---|---|---|
| 1 | `SPECIES` rows, `AIR_MONSTERS` per stage, Skyrend as mini-boss | `walks: true` for Tumblit and Voltusk; styles `roll`, `twin`, `spears`, `storm` |
| 2 | Roll: `rollPath(e)` | `e.plan = { path: [[x, y]…], fell }`, `e.len` |
| 3 | Whirlwinds: `twinPaths(e)` | hazard `whirl { path, x, y, r, cast, hit }` |
| 4 | Spears and lightning: `spearSpots(e)` | `e.plan = { spots }`, hazard `bolt { spots, wide, cast }` |
| 5 | Storm ball and arms | `e.plan = { x, y, turn }`, hazards `ball`, `arms` |
| 6 | Drawing: warnings, bodies, lamps, and a test that draws all of it | |
| 7 | Bot: a danger for each, then 20 games old against new | |
| 8 | Notes, pictures, 5 runs, reviewer | |

**Always true:** a warning before every attack, at its true size. One throw hits at most twice. No seeded random in drawing. Works on a slowed monster and when a push cancels the warning.

**Check on purpose (easy to miss):**
1. A Tumblit pushed or blown a little during its warning must not jump back to the start of its path.
2. A gate opens, or the stage ends, while whirlwinds or lightning are still going.
3. You stand on a bridge or in a corner: spears still land on ground, never inside a pillar.
4. A Tumblit that starts right beside a pillar still gets a path that ends.
5. A picture is missing: everything still draws.
