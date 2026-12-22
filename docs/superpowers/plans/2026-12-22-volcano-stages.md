# Volcano Stages (slice 2) Implementation Plan

**Goal:** the Volcano is played as 3 timed stages with a mini-boss and an escape through a gate, then the boss.
**Spec:** `docs/superpowers/specs/2026-12-21-arena-design.md`
**Architecture:** the wave code stays. A map with an arena file counts stages in `wave` (1-3, boss = 4) with its own length and spawn rate; the other maps keep their wave rules. The open gate is one variable, `exit`; gates stay solid and touching the open one takes you out, so path-finding does not change.

## Constraints
- No build step, opens by double-click. Rules use the seeded `random()`, looks use `Math.random`.
- Sea, Cloud and Mountain must play exactly as before (same bot results, seed by seed).
- If `maps/volcano.js` is missing, the Volcano falls back to the old endless map and the old waves.

## My calls (not in the spec)
- The pick of a new element stays between stages (the 5 s break) until the backstage shrine in slice 4.
- After a gate you start in the middle of the same arena; the next exit is never the gate you just used.
- A mini-boss drops one gem worth 10 XP until coins arrive in slice 3.
- Balance goal: the bot wins about half of its Volcano runs (13 of 24 before this change).

## Tasks (each: failing test in `tools/arena_tests.js`, then code)
- [x] 1. Map keys `V` (floor vent) and `X` (wall crack); `arenaSpawnPoint` uses only those, off-screen from every tile, also for the giant's size.
- [x] 2. Stages of 120 s with no break at 75 s; at 0:00 `exit` is one of 4 gates and the state stays PLAYING; closed gates do nothing.
- [x] 3. Mini-boss: one at 60 s in stages 1 and 2, two in stage 3; evolved, more HP, health bar.
- [x] 4. Swarm while the gate is open; touching the gate ends the stage: enemies cleared, back at the start, reward pick, next stage; after stage 3 the boss.
- [x] 5. Drawing: big timer, "Volcano 2/3", ESCAPE!, arrow, open gate, vents and cracks.
- [x] 6. Bot: walks a lava-free route to the open gate (its own flood fill in `tools/sim.js`).
- [x] 7. Tune, verify, `CLAUDE.md`, `JOURNAL.md`.

## Review focus
Level-up on the same frame as the gate; dash through the gate; mini-boss when 300 enemies are out; every gate reachable without lava; missing map file.
