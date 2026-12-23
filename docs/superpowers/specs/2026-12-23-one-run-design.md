# One run: Volcano to Sea (slice 6)

**Status:** approved by the owner on 2026-12-23, with the change to the test bot.
**Picture:** double-click `sprites/village_review.html` (a preview of the cliff walk).
**Builds on:** `2026-12-21-arena-design.md` (run structure) and `2026-12-23-sea-arena-design.md`.

## Why

The owner wants the way from one map to the next to feel like "you finished a tough war and you are persistent to kill all the monster to save ur village". Today each map is its own game: you pick a map, beat it, and start again from nothing.

## Goals

- One run goes from the Volcano to the Sea. Everything you earned comes with you.
- Between the maps you walk past your village, which is still under attack.
- The Sea stays a real fight for a player who arrives strong.
- The next map (Air) can join at the end of the run without changing the run's rules: a name in the list, its arena file, and its own rows of numbers, monsters and boss.

## Not in this slice

- The Air and Mountain arenas, their monsters and bosses. Each gets its own design.
- Saving a run and continuing it later.
- Upgrades that you keep after a death.

## It has failed if

- The Sea is only slower, not harder: long fights against piles of health.
- The walk feels like waiting.
- You arrive at the Sea and nothing can hurt you.

## Limits

Plain HTML and JS, opens with a double-click, no build step, no downloaded art. Drawing never uses the seeded `random()`. Keep the PC responsive when testing.

## Ways we looked at

**The scene between maps** (the owner picked A):

| | What | For | Against |
|---|---|---|---|
| **A** | You walk along a cliff and see the village | You are the one who keeps going | The most work |
| B | A short film | One strong picture | You only watch; skipped after a few runs |
| C | A picture on the stage card | Quick to build | The weakest feeling |

**Difficulty at the Sea.** Measured on 2026-12-23 with a throwaway copy. The bot played 24 runs, 12 beat the Volcano (usually at level 18), and each rule was tried on those 12:

| Rule | Won the Sea | Typical Tidemaw fight |
|---|---|---|
| Clock restarts, nothing else | 12 of 12 | 21 s |
| Clock restarts, all health × 2 | 10 of 12 | 61 s |
| Clock restarts, all health × 3 | 8 of 12 | 69 s, longest 6:24 |
| Clock carries on | 9 of 12 | 23 s; monsters keep growing, so a third map would run away |
| Clock restarts, monsters × 3, boss × 1.5 | 9 of 12 | 33 s |
| **The same, and Sea monsters hit 0.8 instead of 0.5** | **8 of 12** | **39 s** |

We take the last one as the start. Twelve games is few. The test also left out two things: extra health for mini-bosses (harder) and the 40-coin bonus after the Volcano's boss (easier). So the builder measures again.

## The run

1. The title screen: pick a starter, and the run starts at the Volcano. The map screen, map unlocks and "neutral map" are gone.
2. Volcano stages 1 to 3 and Cindermane, as today.
3. The quiet, the cliff walk, then the corridor (all below).
4. Sea stages 1 to 3 and Tidemaw, as today.
5. Beating Tidemaw wins the run, for now. The win text says the war is not over: more maps are coming.

Dying anywhere ends the run. The next one starts at the Volcano with a fresh team and no coins.

**What comes with you:** team, level, XP, cards, skills, element upgrades, coins and shop purchases. Shop and upgrade prices do not go back down. A Revive you have not used comes along; a used one does not come back (still once per run).

**Order of maps:** one list, `RUN = ['volcano', 'sea']`. The run stops before the first map without an arena file. If the Volcano's own file or the corridor file is missing, you play the old endless Volcano alone, as today.

## After a boss that is not the last one

1. **They fall.** The boss dies. Every monster left dies one after another within 1 second, without giving XP or coins. All attacks, fires and shots disappear. From now until the next stage starts, nothing can hurt you, lava included.
2. **It goes quiet.** For 2.5 seconds there is no banner and no fighting sound. You can walk.
3. **A gate opens:** the one nearest to you, with the usual arrow. No swarm comes, and there is no time limit.
4. **The stage card** says "The Volcano is quiet" and pays one bonus: "Cindermane beaten", 40 coins (what a fourth stage would pay). The mini-boss and quick-escape bonuses are not paid here, because there is no mini-boss and no hurry. You heal fully (after a normal stage it stays 30%).
5. **The cliff walk**, then the corridor.

If you and the boss die in the same moment, you live, as today.

After the last boss (Tidemaw) steps 1 and 2 happen too, then the win screen.

## The cliff walk

- **The way:** one straight path, about 1,900 px, so about 11 seconds at normal walking speed. You start on the left and walk off the right end into the corridor. Only the path can be walked on. You can stop and look as long as you like.
- **The view:** dusk. On the left the Volcano, now quiet. In the middle your village: some houses burn, smoke rises, monsters stand round it, and the bell tower still has its light on. On the right the Sea, where you go next. Far things move more slowly than near ones as you walk.
- **The line:** "The village still stands. Keep going." fades in after about a third of the way and out before the end.
- **On screen:** the wizard, his orbs, the arrow and the view. Health, coins and skill buttons are hidden here, so nothing covers the village. No popups. Skills and dash do nothing dangerous and need no target; dash still works.
- **Every window size:** the game zooms so that you never see more than 1120 × 620 of the world, and the cliff does the same. The path and the village are always on screen; a small window cuts off sky and hills first.
- **Later maps:** each row for a map can have its own view and line, with the village closer and worse. This slice makes only the one after the Volcano.
- The clock stands still, as it does in the corridor.

The look is the one in `sprites/village_review.html`. It is drawn in code.

## The corridor before the Sea

The same as after any stage: one free element pick, one element upgrade, the shop, the door. The door says "Sea".

## Difficulty

- **The clock that makes monsters tougher and faster to come starts at 0 on each map.** The time shown at the end is the whole run, without the corridor and the cliff.
- **Each map has its own numbers in one place:** `tough` (health of normal monsters and mini-bosses) and `bossTough` (health of its boss). Volcano 1 and 1. Sea 3.5 and 1.5. `SEA_HIT` goes from 0.5 to 1. (Measured after the build. With 3 and 0.8 the bot won 17 of the 19 runs that reached the Sea; now 27 of 41.)
- XP per monster does not change.
- **Aims, for the bot, over at least 40 runs that reach the Sea:**
  - 55 to 75% of the runs that reach the Sea win it.
  - The typical Tidemaw fight takes 30 to 60 seconds, and at most 1 in 10 takes over 2 minutes.
  - At least a quarter of the losses happen in the stages, not at the boss (3 of 4 in the test above).
  - The Volcano is unchanged: about half of the runs beat it.
- If an aim is missed, change these numbers first. If that is not enough, stop and ask the owner.

## Records

The title shows the furthest place you reached ("Furthest: Sea, stage 2") and, after a win, how many runs you won and the best time. They are saved under a new name; the old map records stay in the browser but are not used.

## Cloud and Mountain

The two old endless maps can no longer be reached by a player. Their code stays until their arenas replace it, and tests can still start them.

## Testing

- **The bot has to change** (`tools/sim.js`). Approving this document approves that too. It plays the whole run from the Volcano, walks to the gate after a boss, walks along the cliff, and gives up after 25 game minutes instead of 15. It can still be told to play one map, so the old maps stay checked.
- The standard check (5 runs) takes 36 seconds today and must stay under 100, because the automatic end-of-turn check stops at 120.
- **A shortcut for the owner and for tests:** `game.arrive('emberkit')` puts you in the corridor before the Sea with a typical team: level 18, three orbs and about 70 coins (the builder measures this again with the 40-coin bonus). `game.start(starter, map)` keeps working for tests.
- Tests cover: everything carried over, nothing carried over after a death, the clock and the numbers per map, nothing hurts you in the quiet, a boss that dies while a level-up card is open, a missing `lookout`, corridor or Sea file, records, and that the cliff can be drawn on small and wide windows.

## Left to the builder

- Names of functions, how the cliff is drawn quickly, sizes of the fade, and the exact fall of the monsters.
- Saved moments in time (such as "slowed until" and "coin picked up at") when the clock goes back to 0: nothing may stay stuck.
- Without the cliff file, you go straight from the stage card to the corridor.
