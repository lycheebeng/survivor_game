# Intense combat plan

**Spec:** `docs/superpowers/specs/2026-12-22-intense-combat-design.md`. Built inline in one session. Tests: `tools/combat_tests.js`, `tools/arena_tests.js`, `tools/sim.js`.

- [ ] 1. Tests first (`tools/combat_tests.js`): shots start at the trainer; no orbiting creatures; enemy winds up, then lunges; a strong push cancels the wind-up; enemy behind the crater reaches the player; all open floor is reachable without lava; freeze never touches game time in `game.step`.
- [ ] 2. Map: `maps/volcano.js` 50×34 with a `start` tile; `flowTo()` path field; self-checks updated.
- [ ] 3. Combat rules: `handPos()`, team fires from the trainer, `lunge` states, `SHOT_PUSH`.
- [ ] 4. Feel: `freeze()`, real-time shake, death bursts, ground marks, hurt flash, sounds.
- [ ] 5. Look: zoomed camera (`viewW`/`viewH`), light layer, static floor picture, depth order, new monster sprites.
- [ ] 6. Balance with the bot, browser check, `JOURNAL.md`.

**Review focus:** big and ultrawide windows, a missing map file, a missing sprite, a level-up during a freeze, 300 enemies at once.
