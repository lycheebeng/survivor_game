# The Sea arena: design

Status: approved by the owner on 2026-12-23, including the change to the test bot. The art for parts 2 and 3 still needs their OK.

Lines marked **(my call)** were chosen by Claude, not by the owner. Everything else the owner asked for or agreed to.

## Intent

The Sea is the second map. Today it is an endless dark field with the same monsters as everywhere and a normal monster drawn big as its boss. It should feel like a new place in the same war: the ground itself is against you, the monsters fight in new ways, and something huge is under the water.

**Goals**
- A closed beach where the tide rises each stage, so the safe ground shrinks.
- Shark fins in the water. Step in and one comes up and bites, you or a monster.
- New sea monsters that each ask for a different answer from the player.
- A sea boss with three skills, as readable as Cindermane.

**Non-goals (later jobs)**
- one continuous run from map to map, the village and the ending. Until then the Sea is picked on the map screen, as today, and beating its boss wins the run.
- the Cloud and Mountain arenas and their bosses

**Anti-goals**
- hits you could not see coming, or a shark that feels unfair
- monsters or a boss that are only "more HP"
- copies of Palworld creatures: ideas are borrowed, but every name, shape and picture is our own

## Approaches

**The map**
- **A. Shipwreck beach (chosen by the owner).** Dry islands around a broken ship, plank walkways, water that rises. The most room to use the sharks.
- **B. Docks.** Mostly planks over deep water. Tense, but narrow, and hard with a crowd.
- **C. Storm: the deck of a ship.** Dramatic, but the sea is only scenery.

**The code**
- **New rows and rules in the arena, attack and boss tables the Volcano uses (my call).** Stages, gates, shop, mini-bosses and "warning first" work at once.
- A separate program for the Sea: free, but it repeats all those rules.

## Built in three parts

Each part gets its own plan and can be played before the next one starts **(my call)**.

1. **Beach, tide and sharks**, with today's monsters and today's giant as the boss.
2. **The new monsters and the mini-boss.** Art shown to the owner first.
3. **The boss.** Art shown to the owner first.

## Part 1: the beach

`prototypes/sea_arena.html` is the approved preview. Its map, look and numbers (`GRID`, `RULES`) are the reference; copy the values, not the code structure.

**The tide.** It rises at the start of each stage, slowly enough to see. Seaweed lines on the sand show where it will reach next. In the boss stage it stays at the stage 3 height.

| | Stage 1 | Stage 2 | Stage 3 | Boss |
|---|---|---|---|---|
| Under water | 26% of the map | 40% | 57% | 57% |
| Sharks | 3 | 5 | 7 | none |

**Water.** You wade at 60% speed. Monsters wade at 60% too; water monsters go 1.5 times as fast instead, as in today's pools **(my call)**. Sea water never burns like lava. The planks and dry sand are always safe from sharks.

**Sharks.** They are part of the place, like lava: they can't be hurt or pushed.

| Step | What happens |
|---|---|
| Patrol | a fin with a wake circles, more often near you |
| Hunt | you are in the water within 600 px, or a monster within 360 px: the fin turns and comes at 250 px/s |
| Warning, 1.0 s | a shadow and a ring grow under the target. For the last 0.3 s the ring is red and stops following |
| Bite | everything within 42 px, once: 20 to you, 10 to a monster (half, as the owner asked) |
| Rest | 3.5 s under water |

- The dash is safe, as with every attack. If the target reaches dry sand or planks before the ring turns red, the shark gives up. After that, only the dash or dry ground saves you: wading is too slow.
- **One shark per target**, as in the preview. Never two at you at once, even with 7 in the water. The nearest free shark takes you first; the others go for monsters.
- A monster killed by a shark still gives you its XP and coins **(my call)**. Pushing monsters into the water is a real tactic.
- Mini-bosses can be bitten. The boss can't **(my call)**.

**Where monsters come from (my call).** Bubbling spots in water that is always deep, added to the preview's map as `V` tiles, spread round all sides. A monster coming out of one is not bitten for its first 3 s. As in the Volcano, they are used only when off screen.

**Boss stage (my call).** Every fin dives and flees: the sea goes quiet just before the boss comes. Water still slows you.

## Part 2: monsters

Drizzlet and Torrentail stay. As in the other maps, 6 in 10 monsters are of the Sea's own element and the rest are mixed. The names are working names **(my call)**.

| Monster (evolved) | What it does | Your answer | Evolved adds |
|---|---|---|---|
| **Skimpup** (Breakrunner), a surfing pup | from up to 240 px: crouches 0.6 s with its lane shown, then slides 300 px straight at you. If it misses it is dizzy for 1.2 s, 2 s if it hits a rock | sidestep, then hit it while it is dizzy | a second slide straight after the first |
| **Lumibell** (Stormbell), jellyfish that always come as a pair | they take turns sending a slow bubble (70 px/s) that follows you for 4 s; it does half a normal hit | keep moving, and pop one first: the other then sends only half as many | two bubbles at a time |
| **Reefling** (Reefbrute), a shark that walks on land | about 1.6 times normal HP. Stays about 140 px away and fires 2 water shots in a row. Very fast in water | fight it on dry sand | a fan of 3 shots each time |

- Normal damage, coins and XP unless the table says otherwise.
- Bubbles vanish when they hit a wall, a rock or you. Your shots pass through them **(my call)**.
- **One new thing at a time (my call):** stage 1 has Drizzlet and Skimpup, stage 2 adds Lumibells, stage 3 adds Reeflings. The boss stage goes back to Drizzlet and Skimpup so the boss stays readable.
- **Evolved monsters** mix with normal ones, as the owner decided: 10% in stage 1, 20% in stage 2, 30% in stage 3 and at the boss **(my call on the numbers)**.
- They are monsters only: never a starter, never an orb **(my call)**.

**Mini-boss: Gloamlure, a lantern fish.** Every mini-boss in the Sea is a Gloamlure, at the times the Volcano has them **(my call)**. Its own numbers are a Torrentail's (60 HP, radius 13) before the usual mini-boss increase, because the earlier monster design makes mini-bosses from the Sea on evolved ones.
- You see its light in the dark before you see it.
- **Beam:** from up to 280 px it stops and its lantern swells for 1.0 s, with the whole area of the beam shown. Then a beam 300 px long and 36 px wide sweeps about 70° in 1.6 s. It hits you at most once per sweep. Rest 1.5 s.
- Your answer: get behind it, or out of reach.

## Part 3: the boss

**Tidemaw (working name):** an old armoured orca with coral on its back and a broken ship's mast stuck in it. It sank the wreck you have been fighting around. The idea comes from Neptilius, which the owner picked.

**Built up before the fight.** In stage 3 one huge fin circles in the deep water. It never attacks. In the boss stage you meet its owner.

**Moving.** In water it swims with its back and fin showing. On sand it hauls itself on its flippers, slower. It walks round the ship and rocks, always faces you, and speeds up when you are far away, as Cindermane does.

**Skills.** Never the same one twice in a row. All three work on dry sand, so standing still on an island is never safe.

| Skill (working name) | From | Warning you see | What hits | How you dodge | Rest after |
|---|---|---|---|---|---|
| **Geyser Chain** | up to 400 px | it slaps its tail; 5 circles appear one after another, 0.35 s apart, each where you are at that moment, each bubbling for 0.9 s | each circle, radius 60 px, once, as it bursts | keep walking, don't turn back | 1.2 s |
| **Tide Cutter** | up to 350 px | it rears up 1.0 s; a line 420 px long and 70 px wide is shown through where you stand, then locks for the last 0.5 s | the jet runs along the line in 0.8 s. The wet line it leaves bursts 0.8 s later | step off the line, and don't step back on it | 1.2 s |
| **Closing Tide** (only after half health) | up to 350 px | it roars 1.2 s; a ring with a radius of 270 px is shown round you, with one gap of about 60° | a ring of waves closes in for 2.6 s, then a column with radius 70 px bursts in the middle | run out through the gap, or dash through the wave | 1.4 s |

- Closing Tide's gap always opens onto ground you can walk on. The ring stays where it was shown. At 270 px the whole ring and its gap fit on the screen, and you can't simply walk out of it during the roar.
- **Half health:** it roars, and its pauses get about 25% shorter, like Cindermane. You learn two skills first, then get the third.
- One use of a skill hits you at most twice **(my call)**, so being slowed by water is never a death sentence.
- As with Cindermane: its health is what the Sea giant has today, normal monsters keep coming, stuns and pushes don't work on it, touching it hurts, and its name is on the health bar.

## Look

- The preview's moonlit night: broken ship with lanterns, palms, foam, moving light on the water. Lanterns, Gloamlure's light, bubbles, geysers and the jet glow (`lamp` in `drawLight`).
- What you see is what hits: every warning is drawn at its true size, on sand and on water.
- Monsters: 32×32 pictures from `tools/make_monsters.js`. Boss: a new tool built like `tools/make_boss.js`, same frame size and directions.
- Skills are live 3D effects (new rows in `LOOKS`), with a flat version when WebGL is missing.
- The corridor between stages is the Volcano's, reused as it is **(my call)**.
- **If a file is missing:** no Sea map file gives today's endless Sea; no monster picture gives a coloured circle; no boss picture gives a big Torrentail that still uses the three skills.

## Constraints

- Plain HTML and JS that opens by double-click.
- Rules use the seeded `random()`; drawing never does.
- Every hit on the player goes through `hurtPlayer`, and every attack shows its warning first.
- The other three maps play exactly as before.

**Traps in today's code**
- `inLava` treats every `~` tile in an arena as lava.
- `SOLID` lists the solid tiles; the Sea adds `S` (ship) and `P` (palm).
- `isEvolved` calls any species without an evolved form evolved. Gloamlure has none.
- `baseOf` expects one basic species per element; water will have four.
- Slow water reads `inPool`, which knows only the endless maps' pools.
- The fallback for a missing corridor file removes only the Volcano's arena.
- `STAGE_EVOLVED` has five numbers; the first is not used.

## Checking

- Tests first for every rule in the tables: warning before hit, hits inside, misses outside and while dashing, sharks never bite on dry sand or planks, half damage to monsters, every island and gate reachable at each tide, the gap always walkable, the right monsters in each stage, every pose can be drawn, each missing-file fallback.
- **The test bot must learn** water, sharks, the new monster attacks and the boss's skills. The owner's yes to this design covers that change to `tools/sim.js`.
- Balance target for the finished Sea: the bot wins 9 to 14 of 20 runs, about as hard as the Volcano (12 of 20) **(my call)**. That is clearly harder than today's open Sea, where it won 11 of 12. If it is harder than the target, lower damage first, not variety. After parts 1 and 2 the number is only reported.
- The Volcano's seeded runs give the same results before and after.
- Pictures with `tools/look.js`, then the owner plays each part.

## Left to the builder

Exact damage of the new attacks, final timings (within about 0.2 s of the tables), sounds, effect details, and where exactly the bubbling spots go.
