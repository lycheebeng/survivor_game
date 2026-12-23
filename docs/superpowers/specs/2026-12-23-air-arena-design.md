# The Air arena: design

Status: approved by the owner on 2026-12-23, including the change to the test bot and the two time limits. The art for parts 2 and 3 will be shown first and needs its own OK.

Lines marked **(my call)** were chosen by Claude, not by the owner. Everything else the owner asked for or agreed to.

## Intent

The third map of the run, after the Sea. In the Volcano the ground burns, in the Sea it sinks. Here it is not there at all: you fight on islands in the sky, the bridges between them break, and the wind tries to throw you off. You arrive strong and far from home, so it should feel like the highest and loneliest place of the war so far.

**Goals**
- Floating islands joined by bridges; more bridges break each stage.
- Wind that shows its direction before it blows, and can push you, or monsters, over an edge.
- Three new monsters and a mini-boss that each ask for a different answer.
- A sky boss, Gravewing, with three skills as readable as Tidemaw's.
- The run goes on: Tidemaw no longer ends it, Gravewing does.

**Non-goals (later jobs)**
- the Mountain arena and its boss, the village and the ending
- new skills, items or orbs for the player

**Anti-goals**
- falls that feel unfair, or so many that you play against the edge and not the monsters
- getting stuck on an island with no way off
- monsters or a boss that are only "more HP"
- copies of Palworld creatures: ideas are borrowed, but every name, shape and picture is our own

## Approaches

**The map**
- **A. Floating islands (chosen by the owner).** One big island in the middle, six round it, bridges that break. The edge is the danger.
- The owner was also shown other maps and did not pick them.

**The code**
- **New rows and rules in the tables the Volcano and the Sea use (my call).** Stages, gates, shop, mini-bosses and "warning first" work at once.
- A separate program for the Air: free, but it repeats all those rules.

## Built in three parts

As with the Sea, each part gets its own plan and can be played before the next one starts **(my call)**.

1. **Islands, bridges, wind and falling**, with today's monsters and today's giant (a big Galeraptor) as the boss. The map joins the run in this part.
2. **The new monsters and the mini-boss.** Art shown to the owner first. Until then the mini-bosses are the ones the game picks today.
3. **The boss.** Art shown to the owner first.

## Part 1: the islands

`prototypes/air_arena.html` is the preview: open it by double-click, walk around, press the buttons. Its map, look and numbers (`GRID`, `RULES`) are the reference; copy the values, not the code structure. Its monsters and boss are stand-in shapes. Where this document and the preview differ, this document wins.

**The map.** 50 × 34 tiles, new file `maps/cloud.js` (the map's id in the code stays `cloud`). Four gates, one on each side. Twelve whirls spread over the islands, where monsters come out; as in the other arenas they are used only when off screen. Stone pillars block walking, not shots. "Ground" is how much you can walk on, in tiles, without the pillars.

| | Stage 1 | Stage 2 | Stage 3 | Boss |
|---|---|---|---|---|
| Wooden bridges standing | 8 | 4 | 0 | 0 |
| Ground | 880 | 848 | 816 | 816 |

**Bridges.** Stone bridges never break, so every island and gate can always be reached on foot. At the start of stages 2 and 3, four wooden bridges shake and creak for 3 s, then fall. Whoever still stands on one falls with it. The gap is 128 px and a dash covers about 160 px, so a dash can still cross it.

**Falling**

| Rule | Number |
|---|---|
| Walking | stops at an edge. You can never just walk off |
| What makes you fall | wind, a monster's push, Dark Sun's pull, a bridge falling under you, or a dash that ends over the sky |
| Wobble | 0.4 s over the edge first. Walk or dash back in that time and nothing happens. Nothing during a dash counts |
| Cost | 12% of your full health, but it never takes your last point |
| Landing | on the nearest island ground, at least 48 px from the edge (or as far as that island allows) **(my call)** |
| After landing | nothing can hurt you for 1 s, and the gust that threw you down doesn't move you again, so one gust costs at most one fall **(my call)** |

**Wind**

| | Stage 1 | Stage 2 | Stage 3 | Boss |
|---|---|---|---|---|
| Seconds from the start of one gust's warning to the next | 14 | 12 | 10 | no wind |
| Push, px per second (you walk at 170) | 70 | 90 | 110 | |

- **Warning, 2 s:** streaks in the air, big arrows beside you, banners on posts turning, and a sound. Then it blows for 3 s. The direction is one of eight and is random.
- Walking against it always works. Someone who stands still in the middle of the big island is safe in stages 1 and 2, but can be blown off in stage 3 (2 of 8 directions in the preview).
- The first gust of a stage comes after one full wait. No warning or wind on the stage card or once a gate has opened, so the escape is never spoiled **(my call)**.
- It pushes monsters half as hard, because they lean into it **(my call)**. Mini-bosses and bosses are not moved.
- The old wind of the endless Cloud map is not used in the arena.

**Monsters and the edge (my call)**
- **Air monsters fly.** They cross gaps and never fall. All others walk, take the bridges and can fall.
- A walker falls for good when wind, a strong push (a skill made to push, not your ordinary shots), or its own leap, slide or roll carries it over an edge. You still get its XP and its coins; they land on the nearest island. Pushing monsters off is a real tactic.
- **A walker that leaps, slides or rolls starts that attack only when there is ground all the way between it and you**, so standing across a gap doesn't make monsters jump to their deaths. Spears and spit do cross gaps. A roll goes on past you, so it can still carry a Tumblit off the edge behind you.
- Skills that push **and** skills that pull (Whirlpool, Tornado) can throw a walker off. Because a fall kills at once, the test games count it: if more than a quarter of all kills in the Air are falls, pushes and pulls there get weaker.
- Falls follow today's rules for rewards: no pay once a gate is open, and no coins in the boss stage. So they can't be farmed.
- A monster killed over open sky also drops its coins on the nearest island.
- Mini-bosses and bosses never fall.

**The run.** After Tidemaw you get what you now get after Cindermane: the others fall, a gate opens, the cliff walk, the corridor, then the Air. The cliff needs a new view: you have climbed high, so the village lies far below and looks small, but it is worse off than before: more houses burn and more monsters stand round it. The light in the bell tower is still on. The islands hang above it in the evening sky. The line is "So small from up here. The light is still on." **(my call on the view and the line)** Beating Gravewing (in parts 1 and 2 the giant) wins the run. The win text still says the war is not over.
- **The record (my call):** a win now means three maps, so old best times can't be compared. The record starts again under a new name; the old one stays in the browser, unused.
- `game.arrive('emberkit', 'cloud')` starts in the corridor before the Air, as strong as the test bot is on average after Tidemaw. `game.arrive('emberkit')` stays the way into the Sea.

## Part 2: monsters

Gustling and Galeraptor stay. As in the other maps, 6 in 10 monsters are of the map's own element and the rest are mixed. All are type air for damage and colour, but Tumblit and Voltusk walk on the ground. The names are working names **(my call)**.

"Hit" is a share of a monster's normal damage. All attack numbers can be tried in the preview.

| Monster (evolved) | What it does | Your answer | Evolved adds |
|---|---|---|---|
| **Tumblit** (Rumblor), a small furry roller. 26 HP | from up to 240 px: curls up 0.7 s with its whole path shown, 30 px wide, then rolls 380 px at 330 px/s and bounces off one pillar. Hit 1. Dizzy for 1.2 s after | step off the path, or stand so that the path ends over the edge: it rolls off | bounces twice |
| **Galewyrm** (Stormwyrm), a calm sky dragon. 30 HP. Flies | keeps about 220 px away. Shows two curved paths for 0.8 s, 34 px wide; two whirlwinds follow them in 1.7 s, one from each side, cross where you stood and run on a little. Hit 0.6, once per pair | step forward or back, out of the crossing | a second pair, aimed again, 0.6 s after the first |
| **Voltusk** (Thundertusk), a thunder warrior. 42 HP | keeps about 180 px away. Throws two spears that land 95 px to each side of you, each in a circle of 20 px shown for 0.7 s (hit 0.7). Then the line between them, 26 px wide, glows for 0.8 s and lightning jumps along it (hit 1.1) | leave the line between the spears | a third spear lands 120 px behind you, seen from the Voltusk, and lightning jumps along all three sides. One side still runs through you, and stepping back is now inside the triangle: step towards the Voltusk |

- One throw hits you at most twice, one pair of whirlwinds once, and at most 2 pairs are under way at a time, from all Galewyrms together (changed after the test games: with 2 hits and no limit, whirlwinds alone did 57% of all damage in the Air). Normal coins and XP.
- Spears that would land over open sky are not thrown there: that spear lands on the nearest ground, and the line is drawn where it really is **(my call)**.
- **One new thing at a time (my call):** stage 1 has Gustling and Tumblit, stage 2 adds Galewyrm, stage 3 adds Voltusk. The boss stage goes back to Gustling and Tumblit so the boss stays readable.
- **Evolved monsters:** 30% in stage 1, 40% in stage 2, 50% in stage 3, 40% at the boss **(my call on the numbers; the Sea ends at 30%)**.
- They are monsters only: never a starter, never an orb **(my call)**.

**Mini-boss: Skyrend, a living storm.** Every mini-boss in the Air is a Skyrend, at the times the other maps have them **(my call)**. It flies. Its own numbers are Gloamlure's (60 HP, radius 13) before the usual mini-boss increase.
- **Storm ball:** from up to 300 px it marks where you stand (circle of 34 px) and four arms from it, 240 px long and 34 px wide, as a + or an x. The ball grows 0.6 s, flies, and reaches the mark at 1.9 s. Then four small storms run out along the arms in 0.9 s. Hit 1 each, at most twice per attack. Rest 1.5 s.
- Your answer: leave the mark and stand between two arms.

## Part 3: the boss

**Gravewing (working name):** a huge horned guardian with stone fists, torn wings and a violet crystal in its chest. The idea comes from Astegon, which the owner picked.

**Built up before the fight (my call).** In stage 3 a huge winged shadow glides over the islands now and then. It never attacks. In the boss stage its owner lands.

**Moving.** It flies low, so it crosses gaps and never gets stuck. It always faces you, and speeds up when you are far away, as Cindermane does. That boss ends up about 235 px behind a player who keeps walking, so every skill here must reach at least that far.

**Skills.** Never the same one twice in a row. If only the last one used is in range, it comes closer first.

| Skill (working name) | From | Warning you see | What hits | How you dodge | Rest after |
|---|---|---|---|---|---|
| **Twin Fists** | up to 260 px | a circle of 68 px on one side in front of it for 0.7 s, then one on the other side for 0.5 s, then a circle of 165 px straight ahead for 0.9 s | each fist as it lands (0.8), then a breath at the ground that spreads from 30 to 165 px in 0.7 s (0.9). At most 2 hits per use | step to the other side after the first fist, then get away from the front or behind it | 1.6 s |
| **Dark Sun** | up to 400 px | a dark ball grows in front of it for 1.2 s; a dotted ring of 320 px shows how far it pulls and a red ring of 150 px where it will burst | for 3 s it follows you at 60 px/s and pulls at 85 px/s, half your walking speed. Then it stops and stops pulling, the red ring fills for 1.2 s, and it bursts (1.1), once | walk away from it, and mind the edge behind you | 1.4 s |
| **Falling Sky** (only after half health) | up to 350 px | it roars 0.8 s and flies up out of sight. Rocks fall in 3 waves, 1 s apart: one on you and up to 4 near you, circles of 46 px shown for 1.1 s. Last, its shadow: a circle of 125 px for 1.1 s where you stand, always on island ground | each rock (0.7), at most 2 per use, and the landing (1.1) | keep moving between the circles, then run out of the big one | 2 s, on the ground: your best moment to hit it |

- **Twin Fists carries it forward (my call):** 50 px with each fist, so it can catch someone who only walks away. The circles show where the fists will really land. The preview has it standing still.
- You can't hurt it while it is up in the sky, about 5 s. Its health bar shows that **(my call)**.
- Half health: it roars and its pauses get about 25% shorter, like Cindermane.
- As with the other bosses: normal monsters keep coming, stuns and pushes don't work on it, touching it hurts, and its name is on the health bar.

## Look

- The preview's look: early night high above a sea of violet clouds with peach light, drifting slower than the ground so you feel the height. Pale grass islands with old stone ruins, rock hanging underneath, plank-and-rope bridges, fire bowls at the gates. Darker each stage.
- What you see is what hits: every warning is drawn at its true size, also over open sky.
- Edges are light against the dark sky, so you always see where the ground ends.
- Monsters: 32×32 pictures from `tools/make_monsters.js`. Boss: a new tool built like `tools/make_sea_boss.js`, same frame size and directions.
- Skills are live 3D effects (new rows in `LOOKS`), with a flat version when WebGL is missing.
- Sounds: the ones in `sfx/` (`cyclone` for wind, `earthquake` for bridges, `growl` for the boss) **(my call)**.
- The corridor between stages is reused as it is **(my call)**.
- **If a file is missing:** no `maps/cloud.js` ends the run after Tidemaw, as today; no cliff view skips the walk; no monster picture gives a coloured circle; no boss picture gives a big Galeraptor that still uses the three skills.

## Constraints

- Plain HTML and JS that opens by double-click.
- Rules use the seeded `random()`; drawing never does.
- Every hit from a monster goes through `hurtPlayer`, and every attack shows its warning first. A fall is not a hit: it has its own rule, so armour doesn't change it.
- The Volcano, the Sea and the endless maps play exactly as before, apart from what happens after Tidemaw. The endless Cloud is now only seen when `maps/cloud.js` is missing.

**Traps in today's code**
- `inLava` treats every `~` in an arena that is not a sea as lava. In `maps/cloud.js` `~` is open sky.
- `SOLID` stops walking at a tile's edge and pulls out anyone whose middle is inside. Open sky must stop walkers but let pushed or dashing ones out.
- An island's drawn edge is a smooth curve, not tile squares. The ground check must use the same curve as the drawing, and your feet, 20 px below your middle.
- `flowField` finds the way by tiles and must know which bridges have fallen.
- `if (MAPS[map].wind)` runs the endless map's wind and would run in the arena too.
- `STYLE` gives every air monster the swoop; only monsters with their own `style` get another attack. "Air monsters fly" needs an exception for Tumblit and Voltusk.
- Without a row for `cloud` in `STAGE_EVOLVED`, the arena quietly uses the endless maps' chance.
- About nine tests use the Cloud as their open map. They must load it without its file, or use the Mountain.
- `startAttack` looks only for solid tiles between a monster and you, not for open sky.
- The shop corridor's fallback names the Volcano and the Sea one by one.

## Checking

- Tests first for every rule in the tables: warning before hit, hits inside, misses outside and while dashing; walking never falls; every fall cause; the wobble; the cost never kills; landing is on ground; one fall per gust; every island, gate and whirl reachable in each stage; walkers fall and flyers don't; coins never land in the sky; no wind at the boss or in the escape; every pose can be drawn; each missing-file fallback.
- **The test bot must learn** edges, wind, broken bridges, the new monster attacks and the boss's skills. The owner's yes to this design covers that change to `tools/sim.js`.
- **Longer time limits.** A run of three maps takes longer. The test bot gives up after 25 game minutes; that becomes 40. The automatic check at the end of my turns may take 2 minutes; if the longer run doesn't fit, that becomes at most 4 (in `.claude/hooks/stop-checks.js` and `.claude/settings.json`). The owner's yes covers both.
- **Balance target for the finished Air (my call):** 55 to 75% of the runs that reach it win it, as in the Sea, measured over at least 20 runs. Falls cost the bot at most a quarter of all the health it loses there. The typical Gravewing fight takes 30 to 60 s. Starting numbers: monsters have 7 times normal health and the boss 3 times (the Sea's monsters have 3.5; Tidemaw also has 3 in total, 1.5 × 2). For Gravewing, 3 is the total. Measuring decides. If it is too hard, lower damage first, not variety. After parts 1 and 2 the numbers are only reported.
- The Volcano's and the Sea's seeded games give the same results before and after, up to Tidemaw's fall.
- Pictures with `tools/look.js`, frame time at the busiest moment against the Sea's, then the owner plays each part.
