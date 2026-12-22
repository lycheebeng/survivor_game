# Volcano Coins (slice 3) Implementation Plan

**Goal:** monsters in the Volcano drop coins, and a "Stage complete" card adds them up after each escape.
**Spec:** `docs/superpowers/specs/2026-12-21-arena-design.md` (Pickups, HUD, Backstage point 1)
**Architecture:** a coin is a pickup with `coin: true`, so it shares the magnet and the list with XP gems, and the bot already walks to it. The card is the normal popup (`openPicker`) with a summary and one button, so keys, the queue and the bot work unchanged.

## Constraints
- No build step. Rules use the seeded `random()`, looks use `Math.random`.
- Sea, Cloud and Mountain keep gems, have no coins, and play exactly as before (same bot results, seed by seed).

## My calls (not in the spec)
- In the arena kills give XP at once and drop no gems (this is in the spec: "kills give XP automatically").
- The level-up popup opens at the end of the frame, where gems opened it before, never in the middle of a hit.
- No coins from the escape swarm or in the boss stage: both can be stretched out, so they would be a money farm. A mini-boss killed late still pays.
- Bonuses: stage cleared, all mini-bosses beaten, quick escape (rewards leaving early instead of lingering).
- Coins buy nothing until the shop in slice 4.

## Tasks (each: failing test in `tools/arena_tests.js`, then code)
- [x] 1. Kills in the arena give XP at once, no gems; open maps still drop gems and no coins.
- [x] 2. Coins: some monsters drop one, evolved ones more, a mini-boss a pile; none from the swarm or in the boss stage; the magnet pulls them in; a new run starts at 0.
- [x] 3. Leaving through the gate: coins on the floor vanish, the card shows collected coins and bonuses, and the total is right; then the element pick.
- [x] 4. Drawing: gold coins, total at the top right, card layout, a soft sound.
- [x] 5. Tune (coins per stage, win rate), verify, `CLAUDE.md`, `JOURNAL.md`.

## Review focus
Level-up on the same frame as the gate; several level-ups from one big hit; mini-boss pile dropped during the escape; card when no coins were collected; restarting while the card is open.
