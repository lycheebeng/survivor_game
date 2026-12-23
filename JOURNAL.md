# Journal

Short notes on what changed, why, and which skills were used. Newest first.

## 2026-12-24: Gravewing, the boss of the Air (part 3)

- **What:** the Air's giant is now Gravewing, a dark winged boss that flies over the open sky (`BOSSES` `index.html:1279`).
  - **Twin Fists:** a blow on one side, one on the other, then a breath that spreads. Behind it you are safe (`:1382`, `:1389`).
  - **Dark Sun:** a black ball follows you and pulls you in, then stops and bursts (`:1400`, `:1404`).
  - **Falling Sky** (after half its health): it flies off, rocks fall in three waves, then it lands where you stood. You can't hurt it while it is away (`gone` `:1379`, `:1410`).
  - In stage 3 its shadow already glides by (`bigWings` `:3177`).
- **Pictures:** made by `node tools/make_air_boss.js`; see `sprites/boss/gravewing_review.html`.
- **From the code review:** the fists came exactly 0.5 s apart, as long as you are safe after a hit, so the second one hit or missed by luck. Now 0.55 s. The bot also walked to the empty spot while the boss was in the sky (`tools/sim.js:293`).
- **Meteors, limited (your choice):** one cast hits the same enemy at most 4 times (`METEOR_MOST` `:197`). Before, all 14 fell on a boss that was alone, and Gravewing died in 2 s.
- **Result with the old air push:** in 100 whole runs, 35 reached the Air and 22 of those won (63%; the goal is 55 to 75%). The middle Gravewing fight took 37 s (goal 30 to 60 s).
- **Good to know:** one of the 23 fights still took only 2 s. All its damage was fire, which does double damage to air: 4 meteors took more than half of the boss's health, fireballs and normal shots the rest. And the boss rarely wins: 12 of the 13 deaths in the Air were in stage 3.
- **Air upgrade, gentler (your steps):** 10, 15, 20, 25, 30% more push instead of 20% per level (`ORB` `index.html:233`). Ice Shot and Firestorm have no push of their own and now follow the same steps (my call). The weaker push made the game harder: the bot won 11 of 100 runs instead of 22.
- **Set right again (my call):** the Air's normal monsters now have 5 times the health instead of 6 (`tough` `index.html:257`). 100 whole runs: 30 reached the Air and 17 of those won (57%); the middle Gravewing fight took 33 s. With 4.5 times it was 70%, but the fight only 24 s.
- **Skills:** `create-game-assets` and `stylized-3d-vfx` (the look), `superpowers:test-driven-development` (tests first), `game-dev-lessons` (two new lessons), `verify` (games and pictures); a sub-agent reviewed the code.

## 2026-12-24: Testing takes less time, with the same tests

- **What:** a full round took 168 s instead of 268 s, with the same 5 games and every test still there.
  - **One command:** `node tools/test_all.js` runs the games, the arena tests and the combat tests, with at most 6 busy processes.
  - **No double games:** the stop hook skips the 5 games if they already passed on exactly the same code (`tools/code_state.js`, `tools/sim.js:425`, `.claude/hooks/stop-checks.js:63`).
  - **Combat tests:** 4 processes instead of 2, and the 65-second drawing test is now 4 tests, one per stage (`tools/combat_tests.js:1579`).
- **Stricter than before:** the hook now also notices changes in `maps/` and `fx3d.js`. It used to miss them.
- **Checked:** broken on purpose (a map, a drawing, a crashing or silent test part): each one was caught. All 384 scenes are still drawn.
- **Left out:** loading the game faster in the bot games. It saved only 13 s and was less like the real browser.
- **Skills:** `game-dev-lessons` (before changing the tests).

## 2026-12-23: The Air has its own monsters (part 2)

- **What:** the Air's new monsters fight now (`AIR_MONSTERS` `index.html:1659`).
  - **Tumblit** (stage 1) curls up, shows its path and rolls; it bounces off pillars (`:1244`).
  - **Galewyrm** (stage 2) sends two whirlwinds that cross where you stood (`:1245`).
  - **Voltusk** (stage 3) throws spears, then lightning jumps between them (`:1246`).
  - **Skyrend** (mini-boss) drops a storm ball, then four arms of lightning (`:1247`).
  - Each attack is worked out once, when its warning starts (`PLAN` `:1384`), so the warning and the hit always match. What they throw: rules `:1457`, drawing `:2987`.
- **Made fairer after test games:** whirlwinds did 57% of all damage. Now at most 2 pairs are under way at once (`:1304`), a pair hits once, for 0.6 instead of 0.8, and Air monsters have 6 times the health instead of 7 (`:255`).
- **From the code review:** a push could bend a roll's path just before it started. It is now fixed for the last 0.3 s (`:1612`).
- **The test bot** knows the new dangers (`dodge` in `tools/sim.js`).
- **Result:** in 100 whole runs, 35 reached the Air and 24 of those won (69%; the goal is 55 to 75%).
- **Not yet:** the boss is still the giant. Gravewing is part 3; you see its art first.
- **Skills:** `superpowers:test-driven-development` (tests first), `game-dev-lessons` (damage by source before changing numbers), `verify` (games and pictures); a sub-agent reviewed the code.

## 2026-12-23: The older monsters walk like the wizard

- **What:** all 15 older monsters have a walk sheet: 4 directions, 8 steps each (`tools/make_walks.js`), and the game uses them.
  - **Turning:** they face where they walk, and you while they aim, attack or back away (`walkTurn` `index.html:779`). On a slanted way they keep their direction, so they don't flicker.
  - **Steps:** the frame goes by how far they walked, so feet don't slide (`:1760`). Wings and jellyfish arms keep moving on the spot (`floats` `:3008`).
  - **Drawing:** `drawMonster` (`:3001`) cuts the frame out for the body, the white flash, the red warning, dying and falling.
- **Why:** you liked how the new Air monsters move and wanted the same for the old ones. Only looks changed: the same 5 test games end exactly as before.
- **See it:** just play, or open `sprites/air_monsters_review.html` and press "Older monsters".
- **Skills:** `create-game-assets` (drawings), `superpowers:test-driven-development` (tests first), `game-dev-lessons`, `verify` (5 games and pictures).

## 2026-12-23: Art for the Air's monsters (draft, for your review)

- **What:** pictures for Tumblit, Galewyrm and Voltusk with their evolved forms, the mini-boss Skyrend, and two rolled-up balls for the roll (`tools/make_monsters.js`). Nothing in the game uses them yet.
- **Walking:** they now move like your wizard: 4 directions with 8 steps each (`sprites/<name>_walk.png`, made by `tools/make_walks.js`). Tumblit and Voltusk step with their legs; Galewyrm beats its wings and Skyrend's storm swirls. You asked for this: one picture that wobbles doesn't look like walking.
- **See it:** open `sprites/air_monsters_review.html`. The line-up shows them turning and walking behind the wizard at game size; the other buttons show each attack against a wizard that follows your mouse.
- **Why:** you look at the art first, then the fights are built.
- **Skills:** `create-game-assets` (new art, checked at real play size on the Air's ground), `game-dev-lessons` (your correction added as a new row).

## 2026-12-23: The Air, part 1: floating islands and wind

- **What** (`index.html`, map in `maps/cloud.js`): after Tidemaw the run goes on to a third map (`RUN` `:806`).
  - **Falling:** walking stops at an edge, but a dash, a hit or the wind can take you over it. You wobble for a moment, then fall, lose some health and land back inland (`airStep` `:528`, `landingAt` `:543`). A dash crosses the sky. All numbers are in `AIR` (`:454`).
  - **Bridges:** the wooden ones shake, then fall when stage 2 and stage 3 start (`resetSky` `:486`).
  - **Wind:** a warning first, then a push for you and half of it for monsters (`windStep` `:520`). Strong pushes can throw walking monsters off the edge, and they pay like any other kill (`fallOff` `:512`).
  - **Between the maps:** a new cliff view of the islands after Tidemaw (`maps/lookout.js`).
- **Why:** you chose the floating islands; this part is the ground to fight on. It still has the old air monsters and a giant as boss. Your new monsters and Gravewing come in parts 2 and 3.
- **Two bugs found, both with a test now:**
  - The giant stood still for 9 minutes, jammed between two pillars that are 45 px apart (found by the test games). Pillars now push big bodies less (`SLIM` `:495`).
  - Walking monsters got stuck for good at some island corners (found by a separate review). Their route was planned in 32 px squares, too coarse for the curved edges. It now uses 16 px squares and only steps they can really walk (`groundField` `:598`, `groundAngle` `:654`, `chaseAngle` `:669`). The test walks from spots all over the map to 8 places, in all 3 stages.
- **Small fixes from the review:** you no longer keep swaying in the corridor if you wobbled at the gate (`clearField` `:948`), and the title (`:35`) no longer says you can step off an island.
- **Checked:** 117 arena and 191 combat tests, 5 full runs, pictures.
- **The test bot** knows the sky, the bridges and the wind (`noFoot` `:60`, `skyNow` `:82`, `goTo` `:128`, `offTheEdge` `:140` in `tools/sim.js`), and a run may last 40 game minutes.
- **Balance** (40 full runs): 10 reached the Air and 8 of them won, so it is too easy for a last map until parts 2 and 3 are in. The bot rarely falls (about once in 10 visits).
- **To play it straight away:** `game.arrive('emberkit', 'cloud')` in the console. You are weaker there than after a full run (no shrine upgrades or shop items): the bot won 3 of 24.
- **Not known:** how the wind and the wobble feel to you, the sound, and the look without WebGL.
- **Skills:** brainstorming, writing-plans, executing-plans, test-driven-development, systematic-debugging (the stuck giant), game-visuals, level-design, verify. "veru cool proceed" started the build.

## 2026-12-23: One long run, from the Volcano to the Sea

- **What** (`index.html`): the Volcano and the Sea are now one run (`RUN` `:659`).
  - **After Cindermane:** the other monsters fall, nothing can hurt you, and after a short quiet the nearest gate opens (`bossDown` `:811`). You get a card with 40 coins.
  - **Cliff walk:** you see your village still standing in the valley, then the shop, then the Sea (`enterLookout` `:829`, view in `maps/lookout.js`).
  - Level, skills, items and coins stay with you. Dying starts again at the Volcano. The map screen and unlocking are gone; Cloud and Mountain are hidden until they are built.
  - The title shows your furthest point and best time (`:660`). Pressing Enter on the end screen opens the title and no longer starts a game by itself (`:704`).
  - The Sea is tougher, because you arrive strong: monsters have 3.5 times the health, Tidemaw 1.5 times (`:244`), and monsters hit twice as hard as before (`SEA_HIT` `:1110`).
- **Why:** you wanted it to feel like finishing a tough war and going on to save your village.
- **Checked:** 99 arena and 159 combat tests, 5 full runs, pictures. A separate review found the Enter bug and monsters that stayed white after the boss; both fixed with a test first.
- **Balance:** the bot reaches the Sea in 41 of 84 runs and wins 27 of those 41 (66%). A Tidemaw fight takes about 42 seconds. Most losses are in stage 3 of the Sea.
- **The test bot** plays the whole run, 4 games at a time (`tools/sim.js`). To start just before the Sea: `game.arrive('emberkit')` in the console.
- **Not known:** how it feels to you, and how smooth it is in play. On a very wide, low window the village can slide off the top of the cliff view.
- **Skills:** brainstorming, writing-plans, executing-plans, test-driven-development, game-visuals, level-design, verify. "approve, proceed to build" started it.

## 2026-12-23: Tidemaw is harder

- **What** (`index.html`): Tidemaw has 2 times the health of the other bosses (`hp` in its row `:1053`, used at `:1365`) and waits 1.4 to 2.55 seconds between skills (first 2 to 3.5, then 0.8 to 1.6, now the middle), and 0.875 to 1.6 seconds after half health. It starts no other skill while its wave is still closing (`:1090`). Normal Sea monsters hit 50% as hard instead of 55% (`SEA_HIT` `:1062`), so more games reach the boss.
- **Why:** you said the fight feels easy. It was over too soon: about 16 seconds and 2 or 3 attacks, usually without losing any health. After you played the first harder version you said the attacks came too often, so the pauses went to the middle.
- **Checked:** 158 combat and 74 arena tests (3 new ones), 5 full games, pictures of the fight. The Volcano plays exactly as before.
- **Balance:** 40 full Sea games: 22 won (18 before). A boss fight now takes about 35 seconds with 5 attacks; the bot won 22 of 24 and usually lost almost no health. With the console shortcut (level 22, 3 orbs, no upgrades) it won 82 of 100 and lost about 54 health; 96 of 100 at first, 73 of 100 with the shortest pauses.
- **Not known:** how it feels to you. A weak team can need a few minutes for this boss. While wading, Geyser Chain is still hard to walk out of; dash.
- **Skills:** test-driven-development, game-dev-lessons, verify. Your words "feels easy" and "abit too hard" started it.

## 2026-12-23: Tidemaw, the boss of the Sea (part 3 of 3)

- **What** (`index.html`): an old orca in bronze armour with three skills (`BOSSES` `:1052`).
  - **Geyser Chain:** five circles, one after another, where you stand (`:1185`).
  - **Tide Cutter:** a straight water jet; the wet line it leaves bursts a moment later (`:1191`).
  - **Closing Tide** (after half health): a ring of water closes in. Leave through the gap (`:1215`).
  - In stage 3 a big fin circles in the deep water; it never hits (`:2469`). Looks: `fx3d.js`. Art: `tools/make_sea_boss.js`, page `sprites/boss/tidemaw_review.html`.
  - Normal Sea monsters now hit 55% as hard: `SEA_HIT` `:1061`.
- **Why:** the Sea needed its own end fight. Our own design; only the idea of a big armoured water boss comes from elsewhere.
- **Checked:** 155 combat and 74 arena tests, 5 full games, pictures of every skill. A separate review found 2 real bugs, both fixed with a test first: the boss got stuck on corners because the way-finding thought it was thinner than it is (`:496`), and it could run out of attacks beside a rock (`:1078`).
- **Balance:** the bot won 3 of 20 and always died before the boss; now 18 of 40, the low end of the target (9 to 14 of 20). The Volcano plays as before.
- **Not known:** how hard Tidemaw is for a person. The bot won all 18 games in which it reached the boss, and saw only 2 or 3 boss attacks per fight. While wading, Geyser Chain is hard to walk out of; dash.
- **Skills:** executing-plans, test-driven-development, systematic-debugging, create-game-assets, stylized-3d-vfx, game-dev-lessons, verify.

## 2026-12-23: The Sea has its own monsters (part 2 of 3)

- **What** (`index.html`): four new monsters with their own attacks (`SPECIES` `:98`, `ATTACKS` `:997`). Which ones come in each stage: `SEA_MONSTERS` `:1226`.
  - **Skimpup** slides in a straight line. If it misses it is dizzy, longer if it hits a rock (`:1125`). Its evolved form slides twice.
  - **Lumibell** comes in pairs and blows slow bubbles that follow you (`:1076`, `:1232`).
  - **Reefling** fires shots in a row and is fast in water.
  - **Gloamlure** is the mini-boss: its lantern turns a beam of light over the ground (`:1156`, drawn at `:2263` and `:2275`).
  - The bot knows the new dangers (`tools/sim.js:122`). Art: `tools/make_monsters.js`, page `sprites/sea_monsters_review.html`.
- **Why:** the Sea needs its own fights, with attacks you can learn to read. All are our own designs.
- **Checked:** 129 combat and 74 arena tests, 5 full games, pictures of every warning. A separate review found 3 real bugs, all fixed with a test first: light that hit behind a rock corner outside its warning, slides that went past their lane, and one slide that hit twice.
- **Balance:** the bot wins 3 of 20 Sea games (5 of 20 before these monsters). Most losses are in stage 2. Tuning waits until the boss is in.
- **Not known:** how hard it feels to a person, and speed on a slow PC.
- **Skills:** create-game-assets (the art), writing-plans, executing-plans, test-driven-development, verify.

## 2026-12-23: The Sea is a beach that floods, with sharks (part 1 of 3)
- **What** (`index.html`): the Sea is now a closed arena like the Volcano: a wrecked ship, plank roads, 4 gates (`maps/sea.js`).
  - **Tide:** the water rises with every stage (`TIDE` `:333`). In water you walk at 60%.
  - **Sharks:** 3, 5, then 7 fins (`SHARK` `:368`). In the water one swims at you and a ring follows you; it stands still for the last 0.3 s, then bites for 20 HP (`:404`). Sand and planks are safe. Monsters get bitten too, for half, and those kills pay you.
  - **Look:** sand, water, ship and lanterns are drawn in code (`:1727`). You see through the ship while you are behind it (`:1889`).
  - **Water shots** hurt half as much here (`SEA_SPIT` `:1006`).
  - **Title screen:** the help now explains the Sea too (`:33`). A fresh reviewer found it still described the old one.
- **Why:** you wanted fins in the sea that bite. The tide makes that danger grow, and the planks give you a choice: safe and long, or short and wet.
- **Not yet:** the monsters are the old ones and the boss is still the giant. New sea monsters are part 2, the sea boss part 3; you see the art first.
- **Checked:** arena tests 71/71, combat tests 106/106, `node tools/sim.js 5 1` 3/5 won, pictures without page errors. Drawing a crowded Sea costs about 1.3 times the Volcano.
- **Balance:** the test bot learned to avoid water and sharks (`tools/sim.js`): 1 bite in 5 games instead of 12. It still won 0 of 10, because every monster spits from far away; with half the damage it wins 5 of 20 (the Volcano's 20 games: 12). The target for the finished Sea is 9 to 14. Sharks took about 23 HP from it and killed about 48 monsters per game.
- **Also:** the arena tests run in 4 parts at once, both test files take part of a test name to run only those, and the check at the end of a turn may take 2 minutes (`.claude/`).
- **Mistakes so far, written down:** 34 rules in the skill `game-dev-lessons` (`C:/Users/pc/.claude/skills/`, for all your games), and this game's traps in `CLAUDE.md`. Without the skill none of the 3 test helpers followed its top rules; with it, both did.
- **Skills:** level-design and game-visuals (map and preview), brainstorming (the design), writing-plans and executing-plans (you approved the design), writing-skills (the mistakes), test-driven-development (tests first), verify (after the change).

## 2026-12-23: Cindermane is the Volcano's boss
- **What** (`index.html`): a boss that stalks you and never uses the same skill twice in a row (`BOSSES` `:882`, `attackStep` `:1016`). Each warning shows the true size of the hit (`:1843`, `:1847`).
  - **Ember Pounce:** a circle follows you, then stops; it lands there (`:964`).
  - **Furnace Breath:** a fan of fire that sweeps across from its bright side, so run away from that side (`:994`). One breath hits you at most 3 times (`:1036`). It could hit 4 times before, if water slowed the boss or you moved along with the fire. After the third hit the fire goes on burning but can't hurt you, on purpose.
  - **Cinder Quake:** a big circle round it (`:974`), only after half health, when it roars and its fire turns red (`:1020`). It starts from up to 240 px away, not 150 as first planned (`:885`): the boss walks about 235 px behind you, so you rarely saw it.
  - Also fixed: a boss pushed into the bottom right corner froze the game (`:329`).
- **Why:** the old boss only charged. This one is a fight you can read and learn. The other maps keep their giant.
- **Checked:** arena tests 57/57, combat tests 83/83, `node tools/sim.js 5 1` 3/5 won, pictures without page errors.
- **Balance:** the test bot now dodges the three skills (`tools/sim.js:95`). In 20 Volcano runs it reached the boss 11 times and won all 11, as with the old boss. It met 5 quakes; one hit it, for 66 HP.
- **Not known:** how hard it is for a person (the bot reacts faster), whether the breath runs smoothly, and how it sounds.
- **Skills:** writing-plans and subagent-driven-development (you asked for them), test-driven-development (tests first), stylized-3d-vfx (the fire), verify (after the change).

## 2026-12-22: Draft art for a new Volcano boss, "Cindermane" (not in the game yet)
- **What:** a horned fire lion, 9 moves in 8 directions. Double-click `sprites/boss/review.html` to watch it stalk and try its 3 skills. `index.html` is unchanged.
- **How:** `tools/make_boss.js` builds the beast from hundreds of balls, photographs it from 5 sides (3 more are flipped) and shrinks it to pixels. `MOVES` lists each move's frames and speed. The art is original: only the idea (a horned fire beast) comes from Blazehowl.
- **Why a 3D model:** every direction and move shows the same animal, and changing the horns or mane once redraws all the pictures.
- **Checked:** all sheets have real transparency and 24 colours or fewer; seen inside the real Volcano map and on the review page in hidden Edge, no errors.
- **Next:** the owner reviews the look, then a short design doc for the fight.
- **Skills:** create-game-assets (making a set of sprites).

## 2026-12-22: Fixed: the game froze when an earth monster slammed
- **What was wrong:** the slam's ring lasts 0.35 s, but the drawing code took every ring to last 0.25 s. The first frame got a negative size, the browser threw an error, and the game loop stopped for good. It looked like a hang on death because the slam often lands the last hit.
- **Fix** (`index.html`): a ring uses its own length (`:1329`), and the loop asks for the next frame before it does anything else, so one bad drawing can't stop the game (`:1991`).
- **Why the seeded runs missed it:** the bot plays without a screen, so the drawing code never ran there.
- **New tests** (`tools/combat_tests.js`): `strictScreen` `:26` refuses negative sizes like a real browser; every attack and a death are now drawn frame by frame (`:268`), and a bad drawing must not stop the loop (`:281`). Both failed before the fix.
- **Checked:** arena 57/57, combat 36/36, `node tools/sim.js 5 1` 3/5 won, and 27 deaths on 4 maps in hidden Edge (11 crashed before, 0 now).
- **Skills:** systematic-debugging (the owner reported a hang), test-driven-development (tests first).

## 2026-12-22: Monsters attack in their own way (slice 6, first job)
- **What** (all in `index.html`):
  - Each element attacks differently: fire leaps in packs, water stands back and spits, air circles and swoops past, earth is slow and slams the ground (`ATTACKS` `:861`, `attackStep` `:948`). Each shows a warning first (`drawWarning` `:1747`, `drawMouth` `:1780`).
  - Evolved monsters add an extra: a fire trail, 3 shots, a gust that throws you, a ring you must dash through. The Volcano has only normal monsters (`STAGE_EVOLVED` `:191`); the endless maps mix in evolved ones from wave 3.
  - At most 6 monsters shoot, swoop or slam at once (`MAX_ATTACKERS` `:877`).
  - Level-up cards give half of what the shop sells (`CARD_SHARE` `:201`).
  - To balance that: less monster HP on the Volcano (`STAGE_HP` `:192`), more pay per kill in stages 2 and 3 (`STAGE_PAY` `:193`), and monster damage that grows slower on the endless maps (`HIT_GROWS` `:871`).
- **Why:** the owner found the monsters' attacks and movement too simple and too alike, and the cards too strong next to the shop.
- **Test bot** (`tools/sim.js`): it now steps away from attacks it can see. Without that it lost nearly every game.
- **Checked:** arena tests 57/57, combat tests 34/34, `node tools/sim.js 5 1` 3/5 won (run 1 lost on Mountain, run 4 on the Volcano), pictures of every attack.
- **Balance** (bot wins, before -> now): Volcano with random cards 10 -> 12 of 20, picking attack cards 17 -> 14 of 20; Cloud 12 -> 12, Sea 10 -> 11, Mountain 10 -> 7 of 12.
- **Still open:** Mountain is harder than it was, until it becomes an arena.
- **Review:** a fresh reviewer found that the evolved earth monster's ring hit you just after you correctly left the red circle. A dashed line now shows how far the ring runs (`:1753`).
- **Skills:** brainstorming and writing-plans (design and plan first), executing-plans and test-driven-development (building it), verify (after the change), requesting-code-review (one fresh reviewer at the end).

## 2026-12-22: Lighter browser checks
- **What:** new `tools/look.js` takes pictures of the game in a hidden Edge window at low priority, drawing only the frames asked for. `CLAUDE.md` (the "Verify" line) now says to use it instead of Chrome. No game code changed.
- **Why:** testing in Chrome made the PC lag. The browser runs on the weaker Intel graphics chip, and the tests drew hundreds of full-size frames.
- **Checked:** two pictures in 4 s, page errors are reported (exit 1), graphics load 43-52% while running against about 41% before.
- **Skills:** none.

## 2026-12-22: Volcano lighting (slice 5)
- **What** (looks only, no rule changed; all in `index.html`):
  - Real light instead of a grey sheet: dim purple everywhere, then lamps for the player, monsters, shots, spells, lava and crater, multiplied with the picture (`drawLight` `:1276`). The open maps use it too, with a neutral dim light.
  - Lava lights the rock around it. That light is painted once per arena (`arenaArt` `:1460-1466`).
  - Near lava, shadows stretch away from it and characters and rocks get an orange edge (`lavaLean` `:1301`, `shadow` `:1594`, `RIM` `:1598`).
  - Embers rise from the lava and crater (`drawEmbers` `:1310`); the top and bottom of the screen are slightly blurred (`drawEdgeBlur` `:1323`). K turns both off.
- **Why:** the floor was evenly grey and the lava hardly lit anything. This is the HD-2D look chosen in the grilling session.
- **Checked:** arena tests 53/53 (1 new: shadow direction), combat tests 10/10, `node tools/sim.js 5 1` 5/5 won with exactly the same runs as before, no browser errors.
- **Speed:** about the same as before, within the noise of the measurement.
- **Still open:** a moment with many meteors takes about 20 ms a frame (about 50 frames a second) on this computer at 1920x911. The old look did too.
- **Skills:** game-visuals (lighting), test-driven-development (shadow direction), verify and claude-in-chrome (after the change).

## 2026-12-22: Slower levelling, orb prices double
- **What:**
  - Level-ups cost 5, 15, 25, 35... XP, 10 more each time (`xpNeeded` `index.html:691`); it was 10, 15, 20... This applies to all maps.
  - An element's first orb upgrade costs 30 coins and each next one double: 60, 120, 240, 480 (`ORB` `:211`, `openOrbs` `:649`). Each element counts on its own. Still one upgrade per stage.
  - Volcano monsters have less HP from stage 2 on (`STAGE_HP` `:192`: 0.22, 0.45, 1.1; was 0.35, 0.7, 1.6), because fewer levels mean fewer damage cards.
- **Why:** the owner felt levelling was too fast. It sped up during a run: about 20s a level in stage 1, 11s in stage 3. The new rule is the one Vampire Survivors uses up to level 20, without its extra XP walls.
- **Checked:** arena tests 52/52, combat tests 10/10, `node tools/sim.js 5 1` 5/5 won (Volcano 1 of 1), no browser errors.
- **Balance:** the bot wins 25 of 48 Volcano runs (27 to 31 before). Stage 3 now ends at level 18 (was 24), about 15s a level.
- **Still open:** levelling still speeds up a little in stage 3.
- **Skills:** test-driven-development (the new rules), verify and claude-in-chrome (after the change).

## 2026-12-22: Cheaper orb upgrades, one per stage
- **What:** an orb upgrade always costs 30 coins (it was 40, then 60, 80...), and the shrine sells one per stage (`ORB` `index.html:211`, `openOrbs` `:643`, `room.upgraded` in `updateRoom` `:630`). After you buy, the menu closes and the sign says "Orb upgraded". With 3 corridors, that is at most 3 upgrades a run for now.
- **Why:** the owner found the upgrades too expensive.
- **Checked:** arena tests 50/50, combat tests 10/10, `node tools/sim.js 5 1` 4/5 won (Volcano 1 of 2), no browser errors.
- **Balance:** the bot wins 31 of 48 Volcano runs (28 before; that gap can be luck).
- **Skills:** test-driven-development (the new rules), verify and claude-in-chrome (after the change).

## 2026-12-22: Seed testing kit
- **What:** new `docs/seed-testing-kit.md`, a ready-to-paste prompt and a file list for adding seeded headless play-testing (`random()`, `window.game`, `tools/sim.js`, the verify skill) to another project. No game code changed.
- **Why:** you want to reuse the seed testing in other projects.
- **Also:** the verify skill moved to your user-level folder (`C:\Users\pc\.claude\skills\verify\SKILL.md`), rewritten so it fits any game with a `tools/sim.js`. This game's browser-check details moved into `CLAUDE.md` (the "Verify" line). The project copy `.claude/skills/verify/` is deleted.
- **Skills:** none. Docs and skill files written from `tools/sim.js` and the old verify skill.

## 2026-12-22: Orb upgrades instead of orb levels
- **What:**
  - Orbs no longer level up or evolve from kills, and the "Train" card is gone. Level-ups offer 3 power cards (`rollChoices` `index.html:811`).
  - The shrine now also sells orb upgrades, up to +5 per element (`ORB` `:211`, `openOrbs` `:643`): fire +20% damage, water 10% slower monsters, air +20% push, earth +0.2s stun per level. Skills made of two elements get both (`also` in `SKILLS`, `hitEnemy` `:1093`).
  - Stunned monsters show stars (`:1619`), don't move and don't hurt you. After a stun they can't be stunned again for 1.5s. The boss can't be stunned or pushed.
  - Each level-up gives +2 max HP and +2 HP (`HP_PER_LEVEL` `:226`).
  - 1.2 times as many monsters every 30 seconds, on all maps (`SPAWN` `:224`), up to 10 a second.
  - Volcano monsters have less HP in stages 2 and 3 (`STAGE_HP` `:192`): the old numbers were set for levelled-up orbs.
- **Why:** the owner's request: orbs choose your skills, cards and coins make you stronger.
- **Checked:** arena tests 48/48 (10 new), combat tests 10/10, `node tools/sim.js 5 1` 3/5 won (Volcano 1 of 3), no browser errors.
- **Balance:** the bot, buying at random, wins 28 of 48 Volcano runs. Fire at +5 from the start: 17 of 24. Water 13, earth 13, air 11 of 24: no clear gain for this bot, which doesn't use the breathing room.
- **Still open:** one of 8 forced Sea runs (Drizzlet, seed 6) ran out of time at the boss at level 5: probably too little damage, not looked into. None of 48 mixed runs did (`node tools/sim.js 12` with 1, 100, 200, 300). If water, air or earth feel weak in real play, raise their numbers in `ORB`.
- **Skills:** test-driven-development (the new rules), verify and claude-in-chrome (after the change).

## 2026-12-22: Backstage corridor and shop (slice 4)
- **What (Volcano only):**
  - After the "Stage complete" card you walk a red carpet: element shrine, shop, door (`maps/backstage.js`, `enterRoom` `index.html:606`, `updateRoom` `:611`). No monsters and no countdown. The door opens once you have picked an element; the shop can be skipped.
  - The shop shows 4 of 7 items, plus Revive and Reroll (`WARES` `:198`, `SHOP` `:207`, `openShop` `:618`). Each repeat buy of an item costs more, and so does each reroll.
  - Revive (`REVIVE` `:208`, `useRevive` `:633`): once per run you stand up at half HP, monsters are thrown back and you are safe for 2 seconds.
  - Drawn in code: `drawPads` `:1436`, `drawShrine` `:1447`, `drawStall` `:1456`, `drawRoomLights` `:1463`.
- **Why:** slice 4 of the arena design. Coins now have a use, and there is a rest between fights.
- **Checked:** arena tests 38/38 (12 new), combat tests 10/10, `node tools/sim.js 5 1` 4/5 won (Volcano 1 of 2), other maps play exactly as before, no browser errors.
- **Balance:** the bot, buying at random, wins 29 of 48 Volcano runs, and 27 of 48 with buying switched off, so random buying hardly helps. The 20 of 48 noted in slice 3 was partly luck. Prices 1.4 times higher gave 30 of 48.
- **Still open:** a player who buys wisely gets more from the shop than the bot does. If the Volcano gets too easy, raise the costs in `WARES` or the numbers in `STAGE_HP`.
- **Skills:** writing-plans (starting the slice), test-driven-development (the rules), verify and claude-in-chrome (after the change; found "ESCAPE!" still showing in the corridor).

## 2026-12-22: Coins and the "Stage complete" card (slice 3)
- **What (Volcano only):**
  - Monsters sometimes drop a coin, evolved ones a bigger one, mini-bosses a pile (`COINS` `index.html:193`, `dropCoins` `:1056`). Walk near to collect. Your total is at the top right (`:1567`), with a soft new sound (`sfx/coin.wav`).
  - Kills give XP at once, with no gems to collect (`:1051`, level-ups open at `:1011`).
  - After each escape a card adds up your coins and bonuses: stage cleared, mini-bosses beaten, out within 15 seconds (`BONUS` `:194`, `openStageCard` `:585`).
  - Coins left on the floor are lost when you leave (`:574`). The swarm and the boss stage drop none, so waiting around earns nothing.
- **Why:** slice 3 of the arena design. The coins are for the shop in slice 4; for now they buy nothing.
- **Checked:** arena tests 26/26 (7 new), combat tests 10/10, `node tools/sim.js 5 1` 4/5 won (Volcano 1 of 2), other maps play exactly as before, no browser errors.
- **Balance:** the bot, picking cards at random, wins 20 of 48 Volcano runs (22 before). It has about 75 coins after stage 1, 160 after stage 2 and 320 after stage 3: use these to set shop prices.
- **Skills:** writing-plans (starting the slice), test-driven-development (the rules), verify and claude-in-chrome (after the change; found a banner overlapping the card).

## 2026-12-22: Strong orbs no longer make the Volcano too easy
- **What:**
  - Stage 3 and the boss stage have monsters with 1.6 times the HP (`STAGE_HP` `index.html:184`, used at `:804`).
  - Once the gate is open, killed monsters give no gems and no orb levels, except a mini-boss (`dropLoot` `:1022`).
- **Why:** the owner found it too easy with high-level orbs. Orbs gain a level every 15 kills with no limit (about level 20 in stage 2, 30+ in stage 3), and staying behind after the gate opened gave far more kills: trainer level 17 instead of 11 by the end of stage 2.
- **Checked:** arena tests 19/19 (2 new), combat tests 10/10, `node tools/sim.js 5 1` 3/5 won (Volcano 2 of 4), other maps play exactly as before, no browser errors.
- **Balance:** the bot, picking cards at random, wins 22 of 48 Volcano runs (26 before). A bot that always takes attack cards won only 2 of 24 (8 before): it never takes health.
- **Still open:** stage 2 HP is unchanged. If it is still too easy for a real player, raise the third number in `STAGE_HP`.
- **Skills:** test-driven-development (the two new rules), verify and claude-in-chrome (after the change).

## 2026-12-22: Volcano stages and escape (slice 2)
- **What:**
  - The Volcano is 3 stages of 2:00 with a big timer, then the boss (`STAGES` `index.html:182`). The other maps keep their waves.
  - Monsters come only from floor vents and wall cracks, off-screen (`arenaSpawnPoint` `:273`; `V` and `X` in `maps/volcano.js`).
  - Mini-bosses with their own health bar: one in stages 1 and 2, two in stage 3 (`spawnMini` `:791`).
  - At 0:00 "ESCAPE!": one of 4 gates opens (`openExit` `:556`), an arrow points to it (`drawArrow` `:1317`), and a fast swarm chases (`SWARM` `:187`).
  - The test bot runs to the open gate (`mapRoute` `tools/sim.js:75`), always dashes when it touches lava (`:108`), and checks its whole path for lava, not just the end (`:54`).
- **Why:** slice 2 of the arena design: a run with a clear beat instead of endless waves.
- **Checked:** arena tests 17/17, combat tests 10/10, `node tools/sim.js 5 1` 4/5 won (Volcano 1 of 2), other maps play exactly as before, no browser errors.
- **Balance:** the bot wins 26 of 48 Volcano runs, near the goal of half. Before it learned to handle lava it won 13 of 48; dashing alone gave 10 of 48, because it walked straight back in. Still open: how it feels to a real player.
- **Skills:** writing-plans (starting the slice), test-driven-development (the rules), verify (after the change), claude-in-chrome (browser check).

## 2026-12-22: The 3D effects saved as a skill
- **What:** a personal skill, `stylized-3d-vfx`, in `C:/Users/<you>/.claude/skills/`. It holds the recipe, the mistakes to avoid, a copy of `fx3d.js`, and `demo.html` (double-click to see every effect).
- **Why:** to reuse this look in future games. It is a copy, so later changes to this game's `fx3d.js` don't reach it by themselves.
- **Skills:** writing-skills (the request to save it as a skill), claude-in-chrome (checking the demo page).

## 2026-12-22: 3D skill effects
- **What:**
  - All 18 skills are now live 3D shapes with moving streaks, bright edges, dark insides and glow. New file `fx3d.js`; one row per skill in `LOOKS` (`fx3d.js:151`), colours in `INK` (`:7`).
  - Drawn in two halves, behind and in front of the characters, so you stand inside a cyclone (`index.html:1045`, `:1086`). Skills also light the floor.
  - Hit effects stay on screen a little longer. Damage and hit areas are the same.
  - If the game runs slowly, the 3D is drawn less sharp by itself (`fx3d.js:261`). Without WebGL, the old flat sprites are used.
- **Why:** the skills looked too simple and 2D next to the owner's reference video. The video uses Blender; this uses the same ideas, drawn live in the browser.
- **Checked:** combat tests 10/10 (new: every skill has a look), arena tests 4/4, `node tools/sim.js 5 1` 4/5 won, no browser errors. Mostly 60 pictures a second with 3 to 5 big skills at once, with short dips.
- **Still open:** in 24 more bot runs, 17 won. One Mountain run timed out (`node tools/sim.js 12 100`, run 10, seed 109).
- **Skills:** game-visuals (the new look), verify (after the change), claude-in-chrome (browser check).

## 2026-12-22: The trainer is a wizard
- **What:**
  - He holds an open spellbook (`drawBook` `index.html:1319`). Attacks start at the book (`handPos` `:574`); it glows in the element's colour and turns a page.
  - One orb per element circles him and swells when that element attacks (`orbAt` `:1302`, `drawOrbs` `:1307`). Looks only, no damage.
  - Lighter basic shots: small twinkling stars with a thin tail (`drawMagic` `:1334`), no recoil, push 25 (was 70), soft chimes for `bolt` and `hit` (`tools/make_sfx.js`). Damage is the same; earth shots fly faster (340, was 260).
  - `CLASSES` table (`:74`): what makes an occupation different. A fighter, assassin or shooter starts as a new row there.
- **Why:** the owner wants a wizard who casts from a book, lighter shots, the orbs back, and more occupations later.
- **Checked:** combat tests 9/9, arena tests 4/4, `node tools/sim.js 5 1` 4/5 won, no browser errors. Over 36 more bot runs: Volcano 6 of 14 won, open maps 21 of 22 (1 timeout).
- **Skills:** verify (after the change), claude-in-chrome (browser check).

## 2026-12-22: Intense combat, new look, smaller Volcano
- **What:**
  - Circling creatures removed. Every shot now leaves the trainer's hand (`handPos` `index.html:567`, auto-fire `:849`).
  - Enemies stop, show a red lane, then leap (`LUNGE` `:722`, `lungeStep` `:726`). Shots push them back; a strong push cancels the leap.
  - Impact: freeze, shake, death bursts (`deathLook` `:959`), 5 new sounds. **K** turns shake and flashes off.
  - Darker glowing look (`draw` `:981`, `drawDarkness` `:1099`), camera closer (`zoomFor` `:450`), 8 new monster sprites from `tools/make_monsters.js`.
  - Volcano is 50×34 tiles (was 75×50): centre crater, 4 lava rivers, 4 bridges (`maps/volcano.js`). Enemies walk around obstacles (`flowField` `:283`).
- **Why:** the game felt childish; fights should feel real and intense.
- **Checked:** combat tests 8/8, arena tests 4/4, `node tools/sim.js 5 1` 3/5 won, no browser errors.
- **Balance, still open:** over 72 bot runs, Volcano 9 of 16 won, open maps 55 of 56. Open maps are too easy because you can run forever; faster leaps and more spawns didn't fix it. Making them arenas should.
- **Skills:** brainstorming (the feature request), writing-plans (after the design was agreed), game-feel (impact), level-design (the map), claude-in-chrome (browser check), verify (after the change).

## 2026-12-22: Project on GitHub
- **What:**
  - The folder is now a git repo, pushed to https://github.com/lycheebeng/survivor_game (branch `main`, public).
  - `.gitignore` leaves out `sprites/video_sample/` (footage of another game) and the hook's local state file.
  - `.agents/skills/nb3-pixel-character-craft` is linked as a submodule to its own repo, not copied.
- **Why:** backups and history. Undo is now `git` instead of scratchpad copies.
- **Skills:** verify (5 sim runs + browser check before the push).

## 2026-12-22: Slice 1, the Volcano becomes a closed arena
- **What:**
  - The Volcano is now a 75×50-tile arena drawn as a text picture in `maps/volcano.js`: walls, 2 lava rivers, 3 bridges, a crater, rock spires and 4 closed gates. It is loaded at `index.html:50`.
  - Tile lookup and walls: `:217-233`.
  - Off-screen spawns: `arenaSpawnPoint` `:234`, used at `:668`.
  - Wall push-out: `pushOutOfSolid` `:255`. The player moves in 8px steps so a dash can't pass through a wall (`:707`); enemies are pushed out at `:823`.
  - Lava burns by tile (`:729`), but not on bridges.
  - The camera stops at the walls: `cameraFor`/`view` `:226-232`, used by draw `:886`, mouse aim `:505`, and the Meteors, Hurricane and Avalanche skills.
  - Tiles are drawn by code: `drawArenaFloor` `:987`, `drawArenaTops` `:1024`.
  - Self-checks at `:323`. New `tools/arena_tests.js`. The bot (`tools/sim.js`) now loads map files and avoids walls.
- **Why:** first slice of the arena design (`docs/superpowers/specs/2026-12-21-arena-design.md`). The other 3 maps are unchanged.
- **Checked:**
  - sim 5 runs: 0 failed self-checks.
  - On the non-Volcano maps, the bot runs match the old game exactly.
  - The Volcano is harder for the bot: 2 of 6 wins on seeds 1-20, against 5 of 6 before, because you can no longer run forever. Balance comes in slice 2 with the stage timers.
  - Browser: drawing, camera stop, aim, lava 24/s against 0 on a bridge, dash stops at the wall, no console errors.
- **Later (from review):** enemies stall against the crater's flat sides; team creatures orbit through walls; cache still tiles for speed; fast knockback can push enemies through 1-tile spires.
- **Skills:**
  - writing-plans (after the design doc was approved)
  - executing-plans and test-driven-development ("Start the plan": every self-check written and seen failing first)
  - requesting-code-review (final review by a fresh reviewer, whose 3 important findings were fixed test-first)

## 2026-12-22: Element orbs around the trainer

- **Changed:** one small glowing ball per team member circles the trainer, in its element's colour: fire red, water blue, air white, earth brown (`ORB_COLOR` and `drawOrbs`, `index.html:951`). Orbs on the far side draw behind him and the near side in front (`index.html:921`).
- **Why:** owner's request, like Invoker's orbs, so you can see your elements at a glance. Drawing only; game rules unchanged.
- **Checked:** `node tools/sim.js 5 1` → 2/5 won, repeatable, 0 self-checks failed. Browser: no console errors, 3 orbs seen.
- **Skills:** verify (project rule after every change).

## 2026-12-21: Grilling session 3 (arena maps), in progress

- **Decided:** closed arenas, about 3×3 screens, one per element, run in a fixed order (Volcano → Sea → Cloud → Mountain). Each map has 3 timed stages of 2:00 (same arena, exit in a new place), then a boss stage. At time-up the spawns become a chasing swarm; reach the open exit. Kills give XP automatically; coins drop and are picked up. Death restarts at the Volcano. The map-pick screen and unlocks go away.
- **Arena:** lava rivers burn (safe while dashing) with 2–3 bridges, and enemies ignore lava. Big landmarks are solid, small props are decoration. 4 gates, one random gate opens at time-up with an arrow. Spawns come from set points, off-screen. 1 mini-boss per stage (stage 3 may have 2). Boss → backstage → next map.
- **Backstage:** a walkable pathway room (like Midway's red carpet) where you buy items with coins; minigames come later.
- **Parked (owner will come back after the first version):** mana. For now shop items are HP, attack, defence, speed, cooldown and magnet. Also parked: boss redesign, stars, pixelfx death poof.
- **Look:** option A, keep the 2D canvas and fake HD-2D with a darkness layer, light holes, glow, embers, depth sorting, edge blur and vignette. The comparison page is `prototypes/hd2d_compare.html` (throwaway).
- **Backstage details:** a "Stage complete" card with coins and bonuses, then a pathway with 3 floor pads in order: element shrine (free pick), shop, door. The shop shows 4 random items, with a reroll whose fee rises and prices that rise per repeat buy. One revive per run is for sale. Coins reset at death.
- **Build:** each arena is a text grid in a `.js` file (32×32 tiles, loaded with `<script>`). Art is drawn by code first, with images swapped in later. Mid-stage wave breaks go away. HUD: timer in the centre (it says ESCAPE! at 0:00), "Volcano 2/3" on the left, coins on the right. Order: arena → timer, spawns and escape → coins and card → backstage → lighting → other maps and boss, with 5 bot runs and a browser check after each step.
- **Skills:** brainstorming, then grilling (the user switched to it).

## 2026-12-21: Game-dev skill kit chosen and installed

- **What:** copied 7 skills from `gamedev-skills/awesome-gamedev-agent-skills` (Apache-2.0, commit `2edd54a`) into `.claude/skills/`: `level-design`, `procedural-gen`, `create-game-assets`, `game-feel`, `game-visuals`, `camera-systems` and `roguelike`. The licence is in `.claude/skills/GAMEDEV_SKILLS_LICENSE.txt`. Before copying, the two scripts in `create-game-assets/scripts/` were checked: they only read and write local images with Pillow. No game code changed.
- **Why:** to settle which skills to use for building the game and its maps. The map route is brainstorming → level-design → procedural-gen → create-game-assets → verify. No skill covers drawing a tilemap in a plain canvas game, so a hand-made map would mean the free Tiled editor exporting to a `.js` file. Also picked: pixelfx (effects, exported as strips into `sprites/fx/`). Their code examples are mostly Godot, so the ideas need translating to JS.
- **Not taken:** engine-specific skills (Godot, Unity, Phaser and others), and `web-game-playtest`, because `verify` already does that job.
- **Open question:** should maps be hand-made, generated better from a seed, or a mix?
- **Skills:** skill-finder (the user asked which skills to use).

## 2026-12-21: The trainer walks in 4 directions

- **What:** Gemini drew the down, right and up walks (8 frames each). The skill's scripts cut them out and built `pixel_chars/trainer/out/trainer_walk.png`, where left is a mirror of right. The new `tools/fix_trainer_sheet.py` covers the shirt that wrongly showed in walk-up frames 1 and 5, using frame 2's coat back, and repaints 105 purple fringe pixels. It writes `sprites/trainer_walk.png`. In `index.html`:
  - The sheet loads at :261.
  - `WALK_*` and `walkRow` are at :266–274, checked by a `console.assert`.
  - Distance walked is tracked at :605 and :617–619.
  - `drawTrainer` (:889) picks the row by facing and the frame by distance walked. Standing still shows frame 3.
  - The old still sprite is the fallback.
- **Why:** an FF-Resonance-style walk. Tying frames to distance means the feet don't slide.
- **Checks:** `node tools/sim.js 5 1` gave the same 5 lines as before: 3/5 won, repeatable, 0 failed. In the browser, all 4 directions, the idle frame and the hurt flash were right, with no console errors.
- **Skills:** verify (the play-5-runs rule after a game change). The nb3-pixel-character-craft scripts were run by hand.

## 2026-12-21: Set up the nb3-pixel-character-craft skill for a walking trainer

- **What:** cloned `nb3-pixel-character-craft` (CC0 art, MIT scripts) into `.agents/skills/`. Its `SKILL.md`, `extract_nb3_strip.py`, `assemble_sheet.py` and `stabilize_strip.py` were read first: they only do local image processing, with no network access or file deletion. The work folder is `pixel_chars/trainer/`, and the Gemini prompts are in `pixel_chars/trainer/PROMPTS.md`. Settings: `topdown4` + `cozy_48`, Mode B (the user pastes into Gemini). No game code changed yet.
- **Why:** the user wants an FF-Resonance-style walk (down, sideways, up). Claude can't paint images, so Gemini (Nano Banana 3) draws the frames and the skill's scripts cut them out.
- **Skills:** none invoked. The repository's own skill is being followed by hand.

## 2026-12-20: The trainer sprite can be 32×48

- **What:** `drawCreature` keeps each sprite's shape, so a tall sprite isn't squashed into a square (`index.html:877`). The trainer draws at its real pixel size so it stays crisp, and creatures still scale with their size (`:876`). The size rule is updated in `index.html:258` and `CLAUDE.md`. The current `sprites/trainer.png` is still 16×16 and looks the same as before until a new one is drawn.
- **Why:** the user wants a trainer based on a red-hooded-coat concept, and 32×48 leaves room for the coat.
- **Tested:** `node tools/sim.js 5 1` gave 3/5 won, repeatable, 0 self-checks failed. In the browser, a temporary 32×48 test sprite drew tall rather than squashed, flipped to face left and flashed when hurt, with no console errors. A first version used "wider than 16" as the rule, which would have shrunk the 32×32 Torrentail boss, so the 1:1 rule now applies only to the trainer.
- **First trainer sprite:** `sprites/trainer.png` is now a 32×48 hooded trainer drawn by `tools/make_trainer.py` from the user's concept picture: red hooded coat with gold hems, green hair over one eye, white shirt with cross straps, two potion vials. The old 16×16 one is kept in `sprites/old/trainer_16.png`, and a 10× preview is in `sprites/old/trainer_preview.png`. Sim 3/5 won, 0 self-checks failed. In the browser it draws 32×48 next to the team with no console errors.
- **Skills:** teach (game-dev vocabulary), karpathy-guidelines (user invoked it), verify (the project rule to play-test after a game change).

## 2026-12-20: New Torrentail sprite, a chibi armoured hound

- **What:** `sprites/torrentail.png` is now a 32×32 chibi armoured blue hound with a big head, a glowing eye, back fins and a blade tail. The old 16×16 sprite is kept in `sprites/old/torrentail_16.png`. The script that draws it is `sprites/robot/monster/doggie/make_sprite.py`. No code changed: `drawCreature` scales any sprite to the creature's size (`index.html:873`), and smoothing is off, so 32×32 stays crisp (`:771`).
- **Why:** the user wanted the hound in the game, drawn in the style of a chibi pixel-art example (thick outline, 3 shades per colour, big head). We drew an original creature, not a copy of the kit's Pokémon.
- **Tested:** `node tools/sim.js 5 1` gave 3/5 won, repeatable, 0 self-checks failed. In the browser, the sprite showed as a team member and as the Giant Torrentail boss, with no console errors.
- **Skills:** verify (the project rule to play-test after a game change).

## 2026-12-20: Cobalt Warhound 3D viewer (separate from the game)

- **What:** new `sprites/robot/monster/doggie/viewer.html`, an original armoured robot hound. It is built the same way as the dog viewer: joints, poses, exploded view and camera buttons. Its parts:
  - visor band (`viewer.html:289`);
  - chest reactor core (`:258`);
  - swept back fins (`:266`);
  - heavy forearm gauntlets (`:321`);
  - crescent tail blade (`:384`);
  - 5 poses: Stand, Guard, Roar, Lunge, Sit (`:418`);
  - pulse-beam particles (`:512`).
- **Why:** the user dropped in kit screenshots of a Pokémon (Dialga). We made an original creature in a similar dark-blue armoured style, not a copy of the character.
- **Fix during testing:** at first the glow bloomed so much the hound looked washed out. I lowered the bloom, the glow strength and the base rings (`:134`, `:403`).
- **Tested:** in the browser: every pose, the beam, the exploded view and the camera views. No console errors.
- **Skills:** none.

## 2026-12-20: Arena zoomed out further

- **What:** `arena.html` view went from 480×270 to 560×315 pixels (`arena.html:13`, `:23`), so nearly the whole rooftop is on screen. The HUD offsets DX/DY are worked out from W/H, so nothing else needed changing.
- **Why:** the user asked to zoom out a bit more.
- **Tested:** browser screenshot of a fight, plus a 4-minute bot run with no errors.
- **Skills:** none.

## 2026-12-20: Arena camera zoomed out and raised

- **What:** `arena.html` view went from 400×225 to 480×270 pixels, so about 44% more of the arena is visible (`arena.html:23`). The HUD stays the same size. Its pieces move to the new corners and centre by DX/DY offsets via `at()` (`:1176`–`:1220`). Banners, pause and title are centred (`:1316`, `:1337`).
- **Camera up:** the fighters' feet used to sit 18 px above the screen centre and now sit 8 px below it (`CAMY`, `:567`, used at `:1044`). The camera shows more of the arena above them.
- **Scaling:** the page now fills the window with a fractional scale (`:27`). Whole-number scaling would have shrunk the bigger view to 2× on a typical screen.
- **Why:** the user asked for the camera to zoom out and go up a bit.
- **Tested:** browser screenshots of the title, fight and pause screens, plus a 4-minute bot run with no errors.
- **Skills:** none.

## 2026-12-20: Top-down arena version of the knight vs wolf fight (separate from the game)

- **What:** new `sprites/robot/arena.html`, the same fight seen from above at an angle (3/4 view). It reuses the art, sounds and HUD from `fight.html`. `fight.html` and `index.html` were not changed.
- **Movement:** the speed eases toward its target each frame instead of jumping to it, so starts and stops feel smooth but quick (`arena.html:725`, `:734`). Diagonals are normalized so they are not faster. Dash: 420 px/s with brief invincibility and afterimages (`:749`). An attack's recovery can be cancelled into a dash (`:767`).
- **Arena:** a frozen rooftop with 4 lamp pillars that block movement and bolts (`:412`, `:466`, `:597`). Things are drawn far to near, sorted by y (`:1280`). The camera follows both axes smoothly (`:1039`).
- **Wolf AI** (`:823`, `:852`): it circles you, and every attack has a warning. Pounce shows a red line and landing ring (`:880`). Breath turns slowly, so you can circle around it. Howl fires rings of ice spikes, each with a gap (`:912`).
- **Bug found:** a botched edit left an old line that added `undefined` to the wolf's speed, so all positions became NaN. I trapped the property in the browser to find the line and removed it (`:648`).
- **Balance:** a random-key bot won 14-0 at first, so I made these changes. Afterwards the bot won about half its rounds, many by under 10 HP.
  - knight combo hits 30/32/54 → 22/24/44 (`:685`);
  - stagger threshold 170 → 260 (`:645`);
  - wolf HP 1800 (`:567`);
  - the wolf waits less between moves.
- **Tested:** browser bot over about 25 rounds. No errors; all 6 wolf attacks, stagger, KO, round flow and rematch work.
- **Skills:** none (the game itself was not touched, so verify was not needed).

## 2026-12-20: 2D pixel fight between the knight and the wolf (separate from the game)
- **Changed:** new `sprites/robot/fight.html`, a side-view pixel duel at 400×225 where you play the knight against an AI wolf. All art is drawn in code: the knight (`drawKnight`, :262), the wolf with its legs worked out by IK (`drawWolf`, :341) and a parallax city (`genNear`, :471). Also: the knight's controls and 5 skills (`updKnight`, :630), the wolf AI picking bite, swipe, pounce, breath, howl or hop by distance (`decide`, :731), and the damage, guard and stagger rules (`hit`, :554). The HUD has bars, a timer, a radar, a skill list and a combo counter (`drawHUD`, :1011), plus a lock-on reticle (`drawLock`, :1073). Matches are best of 3.
- **Why:** the user shared a mecha-fight video and asked for the two robots as a 2D pixel fight in that style. It is an original design, not a copy of the video.
- **Lesson:** the first ground line (y=196) put the fighters behind the bottom HUD panels. Raising it to 172 (:21) fixed that. A random-button bot won too easily, so the wolf's HP went up from 1100 to 1400 (:519).
- **Checked:** a bot played full matches in the browser: every wolf attack fired, plus stagger, KO, round end and rematch, with no console errors.
- **Skills:** none (the game didn't change, so no verify).

## 2026-12-20: 3D viewer for the mechanical wolf (separate from the game)
- **Changed:** new `sprites/robot/monster/viewer.html`, built like the knight viewer: orbit from every angle, 5 poses (Stand, Howl, Prowl, Pounce, Sit; `POSES` at :456), armor plates as `piece()`s for the exploded view (:534), and bloom on the eyes and ice crests. What's new for a four-legged creature: fur made of hundreds of small cones (`tuft`/`furBall`, :198), paws that stay flat and lowest paws that stay on the ground with the body tilting to fit (`levelPaws`/`groundPaws`, :509–528), shackle chains that always hang straight down and sway (`hangChains`, :512), a frost-breath particle stream (`updateBreath`, :571), falling snow, and an optional sword in its mouth.
- **Why:** the user asked for the same kind of viewer for the wolf manual in `sprites/robot/monster/`.
- **Lesson:** the auto-leveller is right for standing poses but wrong for Sit, which has to stay tilted, so each pose can turn it off (`pose(..., false)`). Particles drawn as plain points are squares, and a round canvas texture fixes that.
- **Checked:** in the browser: all 5 poses, frost breath, exploded view, armor off, the sword, the view from below, no console errors.
- **Skills:** none (the game didn't change, so no verify).

## 2026-12-20: Stop hook runs the quick checks before Claude finishes
- **Changed:** new `.claude/settings.json` (a `Stop` hook) and `.claude/hooks/stop-checks.js`. Each time Claude tries to finish, it syntax-checks the game's `<script>` and `tools/**/*.js`, parses `tools/**/*.json` (the "lint"), then runs `node tools/sim.js 5 1` (the tests, including the `console.assert`s at `index.html:240-250`). A failure goes to stderr with exit code 2, which sends Claude back to fix it. The hook is skipped if no code file changed since the last pass (a hash of the files, saved in `.claude/hooks/.stop-checks-state.json`). It stops blocking after 3 failures in a row. It takes about 10 s.
- **Why:** the user wanted checks to run automatically instead of relying on Claude remembering to run them. The project has no type checker, so "types" is skipped for now.
- **Checked:** pipe tests: a pass (10 s), a skip when nothing changed (0.1 s), a broken JSON file failing 3 times and then being let through, and a broken `console.assert` (`index.html:249`) that the hook caught for real at the end of the turn.
- **Skills:** update-config (the user asked for a hook in settings.json).

## 2026-12-20: Robot viewer gets more detail, glow and an exploded view
- **Changed (`sprites/robot/viewer.html`):** the armor is now layered. Every part is a `piece()` group: the chest has angled pectoral plates and a ridge, the stomach is 3 overlapping bands, the pauldrons have 3 shells and rivets, the thighs, greaves and vambraces have curved plates (`arcPlate`), and the boots have toe plates and a heel spur. The helmet has cheek guards and breathing holes, the back pack has vents and thrusters, and the cloth has folds (`wavy`) and gold edges (`clothFlap`). Bloom (`UnrealBloomPass`) makes only very bright things glow: the gem, the eye slit, the thrusters and the lightning. A new "Exploded view" slider (or E) slides each piece outward (`applyExplode`).
- **Why:** the user asked for more detail and chose my recommendation (layered armor + bloom + exploded view).
- **Lesson:** a low bloom threshold made all the shiny metal glow. Setting a high threshold (4) and very bright emissive materials makes only the parts meant to glow light up.
- **Checked:** in the browser: Stand, Charge + Thunder, and the exploded view from the front and back, with no console errors.
- **Skills:** none.

## 2026-12-20: 3D viewer for the robot manual (separate from the game)
- **Changed:** new `sprites/robot/viewer.html`, a Three.js page that shows the armored knight from `page1.png` / `page2.png` as a 3D model. You can orbit the camera all the way around, including from above and below. It has 4 poses, and toggles for armor (turn it off to see the bare frame from page 2), weapons, a thunder effect and the base. The model is built from simple shapes with named joints (`J`), and each pose is a table of joint angles (`POSES`). `index.html` was not touched.
- **Why:** the user wanted to look at the model in 3D from every angle.
- **Checked:** in the browser: all poses, armor off, the view from below (the base hides itself), no console errors.
- **Skills:** none (the game's verify skill isn't needed because the game didn't change).

## 2026-12-18: The boss catches up sooner (fixes most of the Mountain problem)
- **Changed:** the boss speeds up once it's more than 200px away, down from 400 (`index.html:704`). It can now keep pace with you about 325px away, inside your team's range (170–340). Before, it trailed at about 525px.
- **Why:** on the Mountain, the bot's losses and timeouts had the boss within 300px for only 3–18% of the boss wave, against 30–96% in wins. Weak starters face big crowds and keep running, so the boss never came into range. Rocks made it worse but weren't the cause: a boss that ignores rocks went 24→28/40, while this change went 24→35/40.
- **Checked:** 10 seeds (100–109) × 4 starters per map, before → after: Mountain 24→35, Volcano 33→38, Sea 37→39, Cloud 32→36 out of 40. Boss waves are shorter, and the game is easier overall. `node tools/sim.js 5 1`: 3/5 won, repeatable, 0 self-checks failed (run 1, Emberkit on the Mountain, now dies at 8:52; run 5 dies at 14:18 instead of timing out). Browser: a boss 1395px away closed to 169px in 4s, and there were no errors.
- **Skills:** diagnosing-bugs (the user asked to work on the Mountain problem), verify (the standing rule).

## 2026-12-18: Why the Volcano boss is slow (no code change)
- **Found:** 10 Volcano runs per starter (seeds 100–109): Drizzlet 10/10, Sproutle 9/10, Emberkit 8/10, Gustling 6/10. The slow kills and losses are fire and air starters, and both deal only half damage to the fire boss (`TYPE_CHART`, `index.html:54`). The map screen already says "you are weak here". So the type chart is doing its job, and seed 5's 15:10 timeout is one unlucky run.
- **Why no change:** a 33/40 win rate on Volcano is fine. Whether the weak-map boss is too hard should be decided by a human playing it.
- **Skills:** none (one scratch test that sets the map with an environment variable).

## 2026-12-18: Skill animations and sounds
- **Changed:** every skill has its own pixel animation and sound. The look table is `FX` (`index.html:135`). Sprite strips are loaded at `:265` and drawn by `drawFx` (`:861`). Sounds are played by `sfx` (`:280`); N mutes them, and the setting is remembered (`:327`). Skill shots fly as sprites (`:821`). Hits show hit frames, chips and a sound (`skillHit`, `:438`). Lasting skills (Whirlpool, Cyclone, Magma Armor, Firestorm, Tornado) are see-through sprites (`:806`). Blast rings now grow outward (ease-out). Big skills shake the world, not the HUD (`shake` at `:437`, applied at `:774`). Ice Shot shows a frost ring on almost-frozen enemies (`:814`). Dash, level-up and wave start have sounds too.
- **One gameplay change:** a meteor now lands 0.5s after a warning circle appears (`:95`, `METEOR_FALL` at `:160`), to match the whistle in its sound.
- **Files:** `tools/fx/*.json` hold the drawings, and `tools/fx/fx_*.js` redraw them. `node tools/make_fx.js` turns them into `sprites/fx/*.png`. `tools/make_sfx.js` makes the sounds in `sfx/*.wav`. `tools/fx/RULES.md` holds the effect rules.
- **Why:** the user wanted good animation and sound for each skill. The fireball was matched to the user's reference ("subtle", with a longer tail), and the user approved all the drawings.
- **Lesson:** effects use `Math.random`, never the game's `random()`, so seeded replays stay the same.
- **Aim, tried and undone:** the user saw skills fire up or left while pressing right. That's auto-aim at the nearest enemy, working as designed. I tried "an arrow held means aim that way", but the user chose to keep auto-aim, so `aim()` is unchanged.
- **Checked:** `node tools/sim.js 5 1` won 3/5, repeatable, 0 self-checks failed. 20 runs from seed 100 won 14/20 both with and without the meteor delay. Seed 1 takes 13:31 with or without the delay, so the slow run comes from the Mountain rocks. Browser (local server): all 18 skills drawn, the sounds load, no console errors.
- **Skills:** skill-finder (the user asked for catalogue skills to improve the drawings). It found `ga-animation` and `ga-ux-flow` from Game-Anything, and their timing, particle, shake and flash rules went into RULES.md. Also verify (the standing rule) and subagents to draw the effects (the user said to use them).

## 2026-12-18: Cloud wind gusts and Mountain rocks (step 4 done, all 4 maps have a rule)
- **Changed:** Cloud: every 12s a 3s gust pushes you and every enemy one random way at 110px/s, with a banner and white streaks (`index.html:137`, `:514`, `:615`, `:696`). Mountain: the shared pool layout places solid grey rocks; you and enemies slide around them (`:131`, `:139`, `:523`, `:616`, `:688`). Self-check that a rock pushes things out (`:211`). Shots still fly through rocks.
- **Why:** grilling session 2, map rules (the last two maps).
- **Checked:** `node tools/sim.js 5 1` won 3/5, repeatable, 0 self-checks failed. The losses were Volcano runs (the older boss problem). 10 runs per starter: Cloud won 36/40 with gusts and 37/40 without, so gusts are mild. Mountain won 23/40 with rocks and 30/40 without, so rocks are the hardest rule. In scratch tests, fewer rocks, a bot that sees rocks, and a boss that ignores rocks each brought back only about 1 win, so the rocks were left as they are. Drizzlet is weak on the Mountain even with no rocks (2/10, since earth beats water). Browser: the gust moved the player about 110px in 1s with streaks and the banner, a player placed inside a rock was pushed to its edge, and there were no errors.
- **Skills:** verify (the standing rule).

## 2026-12-18: Sea shallow water (step 4, map 2 of 4)
- **Changed:** lava's pool code is now shared, renamed `poolsNear`/`inPool` (`index.html:133`–`157`). Each map names its pool kind (`:128`–`129`). In Sea shallow water you move at 60% speed (`:136`, `:496`), and water creatures swim 50% faster (`:588`). Shallow pools are drawn blue (`:663`). The bot now calls `game.inPool` and still avoids only lava; it wades through shallow water.
- **Why:** grilling session 2, map rules.
- **Checked:** `node tools/sim.js 5 1` won 4/5. Run 5 (Emberkit, Volcano) timed out on the boss, and it does the same with the Sea change turned off, so it's older than this change (it's the slow boss kill noted after the skills rework). 10 Sea runs per starter: 38/40 with shallow water, 37/40 without, so it's a mild hazard. Browser: the blue pools render, wading moves 10px where dry ground moves 17px, and there are no errors.
- **Skills:** verify (the standing rule).

## 2026-12-18: 360° aiming, with auto-aim by default and M for mouse aim
- **Changed:** W/E/R skills aim at the nearest enemy within 500px, or the way you move if no enemy is near (`index.html:322`). M switches to aiming at the mouse pointer, with no clicking (`:246`, `:253`). The aim dot (`:680`) and the HUD (`Aim: auto/mouse`) show which mode is on. The arrows still move you, and Q still dashes the way you move.
- **Why:** the user wanted 360° aiming like a mobile thumb stick. Survivors-likes on PC use auto-aim, optional mouse aim (Brotato, Halls of Torment) or a controller. The user chose auto-aim plus a mouse toggle.
- **Lesson:** the first try added a second `keydown` listener. The test bot's fake browser keeps only one listener per event, so the bot couldn't move and 0/5 runs won. The fix was to put M in the existing key handler.
- **Checked:** `node tools/sim.js 5 1` won 3/5 (one loss and one timeout, both in the boss wave on Volcano). 20 runs from seed 100 won 18/20, the same as a copy with the old aiming, so nothing got worse. Mouse aim and the browser weren't checked, because auto mode blocks the local server.
- **Skills:** verify (the standing rule). Web search on how similar games aim.

## 2026-12-18: Element skills on W/E/R, team of 3, a reward after each wave
- **Changed:** team max 3 (`index.html:82`). Capture Throw, orbs, catching and Frenzy are gone. 18 skills (`:88`): 3 tiers per element (`:112`) and 6 pair skills (fire+air is now Firestorm, fire+earth is Magma Armor). Each creature owns a key (W/E/R, `:246`, `:308`). After each wave you pick an element, then its skill: the next tier of that element or a pair with one you have (`:331`–`:353`). With a full team you can replace one creature and its key, or keep the team. Skills are built from shoot/blast/zone/repeat (`:316`). One shared popup with a queue serves level-ups and rewards (`:396`). Self-checks at `:193`.
- **Why:** the user's design. Rewards come every wave, you choose the element, replacing swaps only that key, and creatures still orbit and evolve.
- **Checked:** a scratch test of the reward flow and all 18 skills passed. `tools/sim.js` now casts W/E/R and picks random popup choices (the user OK'd this). `node tools/sim.js 5 1`: 5/5 won, repeatable, 0 failed self-checks. Run 1 (Emberkit, Mountain) took 11:36 and ended at 5 HP, so the boss may be slow to kill with a team of 3. Browser not checked (auto mode blocked the local server).
- **Skills:** verify (the standing rule).

## 2026-12-18: Seeds explained, verify skill corrected
- **Learned:** a seed is the starting number of the dice, so the same seed replays the same game. It's what makes bugs repeatable and before/after tests fair. Any number works. Use 5 runs to check that nothing broke, 20–50 for balance, and the same batch to replay one bad run.
- **Changed:** `.claude/skills/verify/SKILL.md` step 2 now explains this. Two fixes: `node tools/sim.js 1 4` does *not* replay run 4 of a batch (the starter and unlocked maps depend on the run's position), and the browser check now starts a local server, because Chrome won't open `file://` pages.
- **Known problem seed:** `node tools/sim.js 5 1`, run 4 (Sproutle on Cloud) timed out at level 5 when this was first built. Re-run it after balance changes.
- **Skills:** none. These were questions in chat.

## 2026-12-18: The test bot sees lava
- **Changed:** the test hook now shares `inLava` (`index.html:786`). In `tools/sim.js`, the bot turns as little as it needs to keep the next 50px dry (`:49`) and never stands still in lava (`:46`).
- **Why:** the bot walked through lava without seeing it, so its Volcano losses said nothing about balance. The user approved the bot change.
- **Checked:** `node tools/sim.js 5 1` won 5/5, repeatable, 0 self-checks failed. In 10 Volcano runs per starter it won 35/40 (it was 7/40 before), so 24 HP per second stays as it is. Browser check skipped: only one name was added to the hook.
- **Skills:** verify (the standing "play 5 runs" rule).

## 2026-12-18: Original 16×16 sprites for all 8 creatures and the trainer
- **Changed:** new `tools/make_sprites.js`. The pixel art is written as text grids (one letter per colour, with the outline added automatically) and saved to `sprites/<id>.png`. Run `node tools/make_sprites.js` after editing a grid. `index.html` is unchanged: its loader (`index.html:163`) already picks up these file names.
- **Why:** the user can't draw. The pictures they added (`fire/water/wind/earth.png`) are official Pokémon art, so they weren't used and were deleted at the user's request.
- **Checked:** the 8× preview sheet looks right. `node tools/sim.js 5 1` won 4/5 (the loss was Volcano, the known lava issue), repeatable, 0 self-checks failed. Browser check skipped: auto mode blocked starting a local server.
- **Skills:** verify (the standing "play 5 runs" rule).

## 2026-12-18: Volcano lava pools (step 4, map 1 of 4)
- **Changed:** the Volcano has glowing lava pools (`index.html:94`). They are placed by a hash of map squares, so the world never runs out and nothing is stored (`:101`–`:122`), with a new layout each run (`:233`). Standing in lava costs 24 HP per second, dashing over it is safe, and enemies don't mind it (`:405`). The pools are drawn on the ground (`:570`). Self-check: the start spot is clear and there are pools around it (`:160`).
- **Why:** grilling session 2, map rules. Lava gives Q (dash) a reason to exist.
- **Checked:** `node tools/sim.js 5 1` won 4/5. The one loss was the only Volcano run. A scratch test with 10 Volcano runs per starter won 7/40 with lava and 40/40 without. The bot can't see lava yet, so it walks straight through. Browser: the pools render, standing in one took 24 HP in 1s, and there were no errors.
- **Skills:** verify (the standing "play 5 runs after a change" rule).

## 2026-12-18: Built so Claude can play it (seed, step, bot)
- **Changed:** seeded random. Every roll goes through `random()` (`index.html:112`), so the same seed replays the same run. Added a `paused` flag (`:719`) and a test hook, `window.game` (`:730`), with seed, start, pause, step, skipToWave and peek. Added `tools/sim.js`, a headless bot that loads the real `index.html` and plays with the real keys: 5 runs in about 5s. Added `.claude/skills/verify/SKILL.md`, the steps to check any change.
- **Why:** tip 3 of Addy Osmani's Claude Code article ("build the app so Claude can use it"). The old sim lived in a temporary folder and ran a copy of the game, so it got lost and went stale.
- **Checked:** `node tools/sim.js 5 1` gave 4 wins and 1 TIMEOUT (Sproutle on Cloud: the bot kites, gets stuck at level 5 and never kills the boss; this is a balance signal and wasn't changed). Seeds 100–104 gave 5/5 wins. Same seed gives the same run: yes. Browser: the hook jumps to the boss wave, the replay matches, normal play still runs, and there are no console errors.
- **Skills:** none. I read the article note and reused the bot from the old scratchpad `play.js`.

## 2026-12-18: Four maps, map select, unlocks (step 3 of 4)
- **Changed:** 4 maps with their own ground colours (`index.html:93`, drawn at `:514`). 60% of spawns are the map's element (`:324`), and the boss is that element's giant (`:207`). Flow: pick an element, then pick a map (`:33`, `:661`). Your neutral map is always open (`:99`, `:659`). A win opens one random map that's still locked for you (`:682`). Wins and best time are saved per map (`:694`, save at `:141`). The old wave themes are gone.
- **Why:** grilling session 2 (Q3, Q10–Q13, Q16–Q19).
- **Note:** each element has one starter, so "element, then starter" is a single screen.
- **Checked:** 12/12 map tests pass (unlocks, records, junk saves, 71% home spawns, map bosses) and 9/9 skill tests. 5 runs played back to back from a fresh save: 5/5 won, and all 4 maps opened by run 4. Browser: the map screen and Mountain run work, with no errors.

## 2026-12-18: Arrow keys only; Throw has a cooldown
- **Changed:** removed mouse movement. Arrows move, and Q and W aim the way you last moved (`index.html:332`); a white dot shows the aim (`:529`). Throw has a 3s cooldown and uses up an orb only when it catches; a miss just vanishes (`:203`, `:212`, `:348`). Fixed the old title text that said caught creatures become starters (`:26`).
- **Why:** user feedback: no orb to walk over and pick up after a miss, and no right click.
- **Checked:** 9/9 skill tests pass. A bot played 5 full runs with the real controls, not invincible: 5/5 won in about 5:22, each with a full team, using W 11–36 times and E once or twice. Q was never needed. The real browser worked with no console errors.
- **New rule:** after every change, play 5 runs before reporting (the user asked for this).

## 2026-12-18: Mouse controls and Q/W/E skills (step 2 of 4)
- **Changed:** right click moves; hold it to follow the cursor, or click to walk to a spot (`index.html:154`, `:342`). The arrow keys still work, and WASD is gone because W is now a skill. The browser menu is blocked (`:158`). The skills start at `:209`: Q Dash (invulnerable, 4s cooldown, `:442`), W Capture Throw (catches a weakened creature at range; a miss drops the orb, `:365`), and E Frenzy (attacks 3× faster for 6s, `:398`; charges from 60 kills, `:491`). The skill bar is drawn at `:591`.
- **Why:** from grilling session 2 (Q6–Q8, Q15), to give the player active choices instead of only walking.
- **Checked:** 12/12 skill tests pass; 4/4 sim runs still win.
- **Skills:** none new; ponytail mode keeps the changes small.

## 2026-12-18: Every run starts fresh
- **Changed:** removed starter unlocks. The only starters are the 4 base forms (`index.html:553` loops `BASE_FORMS`). The old saved list is deleted on load (`index.html:119`). Catching and evolving still work, but only inside a run.
- **Why:** the user wants each run to start fresh, building the team up again through farming. This replaces the Q13 note "plus unlocked forms". Map unlocks and records still carry over between runs.

## 2026-12-18: Four elements, step 1 of 4 (grilling session 2)
- **Plan:** grilling session 2 settled elements, controls, maps and unlocks (see the summary in chat). The build order is 1. elements, 2. controls, 3. maps, 4. map rules.
- **Changed:** leaf → earth; added air with Gustling → Galeraptor (`index.html:47` chart, `:69` species, `:74` starters). Each element now has an attack style (`:57`): fire explodes (`:357`), water slows (`:375`), air knocks back, and earth fires heavy piercing shots (`:413` `hitEnemy`). Explosion rings are drawn at `:483`.
- **Why:** each element should feel different, not only in damage numbers.
- **Checked:** all four starters clear wave 1 (95–97 kills; earth takes the most damage at 187), 4/4 sim runs win, and each effect fires.
- **Skills:** `mattpocock-skills:grill-me` → `grilling`, because the user asked to be grilled before a big feature.

## 2026-12-17: Train upgrades the whole species

**Changed:** the "Train" level-up card now levels **every** team member of that species (for example "Train Sproutle ×2"), not just one (`trainUpgrade`, `index.html:192`).

**Why:** you asked for it. With duplicates, training only one felt wasted. **Skills:** none.

## 2026-12-17: Easier wave 1, modelled on real gameplay

**First try (replaced):** fewer spawns and lower enemy damage. You pointed out that just lowering enemy attack isn't how the genre does it.

**Research:** watched a Vampire Survivors longplay on YouTube (via Chrome). In the first ~45 seconds there is only one weak enemy type that dies in one hit, and you reach level 2 in about 40 seconds. New enemy types join around 1:15. By 2:15 the screen is crowded, but you have 3 weapons. The danger comes from numbers, not from tough enemies.

**Changed:**
- Wave 1 is fodder: enemies have 30% HP and 70% speed, and they deal full damage (`WAVE1_HP`, `WAVE1_SPEED` at `index.html:73-76`).
- The Sproutle line gets shots that pierce (Sproutle 1, Thornwarden 2), because its slow single shot couldn't keep up with swarms (`index.html:58-59`).

**Result (simulated):** every starter now ends wave 1 at about 96 kills and level 5, with level 2 at about 0:20. Before, it was 19–46 kills and the player was overrun.

**Skills:** `claude-in-chrome` (for watching YouTube in your browser).

## 2026-12-17: Waves, boss, orb drops, sprite support

**Changed** (`index.html`)
- 5 waves: 4 timed waves of 75 seconds, then a boss wave. Settings are at the top (`index.html:66`). `startWave` / `startBreak` are at `index.html:155` and `index.html:167`.
- Waves 2–4 lean toward one element, in a random order every run (`pickSpawnSpecies`, `index.html:249`). Evolved enemies appear from wave 3.
- Boss: a giant evolved creature with 10× HP. Beating it wins the run. It speeds up when far away so you can't lose it (`index.html:343`).
- Breaks: heal 30%, a 5-second countdown, and all gems fly to you.
- Capture orbs drop from kills (5%, or 15% from evolved creatures), with a cap of 3 (`dropLoot`, `index.html:380`). The "Capture Orbs" level-up card is gone.
- Victory screen. Wins and fastest win time are saved (`endRun`, `index.html:525`).
- Sprite support: put 16×16 PNGs in `sprites/`, drawn facing right (`index.html:90`, `drawCreature` at `index.html:456`).

**Why:** these are the decisions from the grilling session below.

**Testing:** simulated full runs in Node. All waves and breaks ran and victory triggered. The first boss had 40× HP and never died, so it's now 10×.

**Skills:** none. This was building from the grilling decisions.

## 2026-12-17: Grilling session (design decisions)

**Skill:** `/mattpocock-skills:grill-me` (you typed it), which runs `mattpocock-skills:grilling`. It asks questions in rounds, each with a recommended answer.

**Decided:** learning comes first, and Claude writes the code. Waves with breaks, 5 waves, the boss on wave 5. Only the trainer takes damage. Orbs drop from enemies. You draw 16×16 sprites in Piskel. Waves have element themes. Each change gets a short explanation with line pointers. Keep this journal.

**Lesson:** `/pstack:grill-me` doesn't exist. Grill-me is in Matt Pocock's skills.

## 2026-12-17: First playable version

**Changed:** created `index.html`, a single-file survivors-like with creatures, a type chart, evolution, catching, level-up cards and saved unlocks.

**Skills:** none. **Mistake:** the reframe said to run grill-me first and cut the game down to a small version 1. That got skipped and everything was built at once. It worked out, but grill-me should come before building.

## 2026-12-17: Reframe (in `D:\AI\Documentations`)

**Skill:** `/pstack:reframe` (you typed it). It teaches the expert words for an idea.

**Result:** `REFRAME.md`, which covers genre terms (survivors-like, game loop, Type Object, state machine…) and a rewritten description of the game.
