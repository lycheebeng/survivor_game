# Volcano Backstage (slice 4) Implementation Plan

**Goal:** after each escape you walk down a red carpet: element shrine, shop, then the door to the next stage.
**Spec:** `docs/superpowers/specs/2026-12-21-arena-design.md` (Backstage)
**Architecture:** the room is one more text map, `maps/backstage.js`. While you are in it, `arena` points at the room, so walls, camera, drawing and keys all work unchanged. The next pad is put in `exit`, so the arrow (and the bot) already know where to go. The shop is the normal popup, opened again after each purchase.

## Constraints
- No build step. Rules use the seeded `random()`, looks use `Math.random`. `tools/sim.js` is not changed.
- Sea, Cloud and Mountain play exactly as before (same bot results, seed by seed).

## My calls (not in the spec)
- No countdown in the room, and its time doesn't count: monsters don't get tougher and your best time doesn't suffer while you shop.
- The door stays shut until you have used the shrine. The shop can be skipped, or entered again by stepping off its pad and back on.
- Prices aim at 2 or 3 buys per visit (a run brings about 75, 85 and 160 coins). Each buy of the same item adds half its first price. The reroll starts cheap again at each visit.
- The revive brings you back at half HP, pushes monsters away and gives 2 safe seconds.
- After the boss is still Victory: a door to the next map waits for slice 6.

## Tasks (each: failing test in `tools/arena_tests.js`, then code)
- [x] 1. The room: card, room, shrine, door, next stage; no countdown; time stands still for monsters.
- [x] 2. The shop: 4 of 7 items, prices that rise, reroll, leaving and coming back.
- [x] 3. What the items do, and the revive.
- [x] 4. Drawing: carpet, shrine, stall, door, labels, arrow, revive sign.
- [x] 5. Tune, verify, `CLAUDE.md`, `JOURNAL.md`.

## Review focus
A level-up on the same frame as the gate; too few coins; full HP and the heal; a new run started from the room; dashing over a pad; `maps/backstage.js` missing.
