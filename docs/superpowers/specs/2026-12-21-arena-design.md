# Arena maps, timed stages and backstage: design

Agreed in grilling session 3 (2026-12-21). The short log is in `JOURNAL.md`.

## Intent

The endless field turns into closed element arenas played in timed stages, in the style of Dota 2's Midway of Madness. You farm XP and coins against a clock. At time-up you escape through an exit while a swarm chases you, then spend your coins backstage. The look moves towards HD-2D (pixel sprites in a moody, lit world), but stays in the 2D canvas.

**Goals:**
- a sense of place: rivers, landmarks, light
- a tight loop: fight for 2:00, escape, shop
- progress through 4 element maps in one run

**Non-goals for the first version:**
- mana
- a boss redesign (the current giant stands in)
- star ratings and minigames
- keeping anything between runs
- pixelfx effects
- a Three.js rewrite

**Anti-goals:**
- a build step, or anything that stops the game opening by double-click
- breaking the seeded bot (`tools/sim.js`) as the balance signal
- copying the look or characters of any existing game

## Approaches considered (Q15)

- **A. 2D canvas with fake depth (chosen).** The look comes from a darkness layer with light holes, glow, embers, depth sorting, edge blur and a vignette. All current code, the bot and the self-checks stay. The owner compared both in `prototypes/hd2d_compare.html` and picked A.
- **B. Three.js 3D scene with sprite cards.** This gives true HD-2D (real lights, shadows and tilt-shift), but it means rewriting the game's drawing, needs the internet for the library, and the bot's view would need rebuilding.

## Run structure

- **Map order:** Volcano → Sea → Cloud → Mountain, always the same.
- **Stages:** each map has stages 1–3, each 2:00 long, in the same arena with the exit in a new place each time. Then comes a boss stage with no timer, and killing the boss moves you on.
- **Death:** ends the run. The next run starts at the Volcano with a fresh team, and coins reset.
- **Removed:** the map-pick screen and map unlocks. Records keep the furthest map reached.
- **Carried between maps:** team, trainer level, orb upgrades, skills, items and coins.
- **Enemies:** they get stronger on each map, and 60% stay the home element.
- **Map rules:** Sea, Cloud and Mountain keep their rules, placed by hand in their arenas.

## Inside a stage

- **Size and camera:** the arena is about 2400×1600 px (75×50 tiles of 32 px), with walls all round. The camera follows you but stops at the walls.
- **Volcano lava:**
  - The rivers burn at 24 HP/s, but not while you're dashing.
  - 2–3 bridges cross them.
  - Enemies walk over lava as if it weren't there.
- **Landmarks:**
  - Big ones (crater, shrine, rock spires) are solid. Small props are decoration only.
  - Shots fly over everything.
- **Spawns:** monsters come from set spawn points (vents, wall cracks), always off-screen.
- **Mini-boss:** 1 per stage at about halfway (stage 3 may have 2). It is an evolved form with extra HP and a health bar, and it drops a coin pile.
- **Waves:** there are no mid-stage wave breaks. Orbs no longer level up or evolve (changed 2026-12-22): each element is upgraded with coins at the shrine.
- **Pickups:** kills give XP automatically. Coins drop and are picked up with the magnet; any coins still on the floor vanish when you exit.
- **Escape:** at 0:00 the timer reads ESCAPE!, one of 4 gates opens at random with an on-screen arrow, and spawns turn into a chasing swarm until you go through. There is no escape timer.
- **HUD:** big timer in the centre, "Volcano 2/3" on the left, coins on the right. Team HP stays where it is.

## Backstage (after every stage and boss)

1. A "Stage complete" card shows coins collected plus bonuses.
2. A walkable pathway (like Midway's red carpet) has 3 floor pads, in order:
   - **Element shrine:** today's free element and skill pick.
   - **Shop:**
     - 4 random items from HP, attack, defence (less damage taken), speed, cooldown, magnet and heal, plus a revive (once per run, expensive).
     - A reroll whose fee rises each time.
     - Prices that rise each time you buy the same stat.
   - **Door:** to the next stage, or after a boss, to the next map's stage 1.

## How it's built

- **Arena files:** each arena is a text grid in `maps/<map id>.js`, one character per 32×32 tile, loaded with a plain `<script>` tag so double-click still works. The bot loads the same file.
- **Art:** drawn by code first, with tile and landmark images swapped in later. A missing image falls back to shapes.
- **Lighting:** it comes in its own slice after the rules, ported from `prototypes/hd2d_compare.html` side A.
- **Effects:** use `Math.random`; game rules use the seeded `random()`.
- **Build slices:** after each one, run 5 bot runs (`node tools/sim.js 5 1`) and a browser check.
  1. Volcano arena: walls, lava, bridges, landmarks, camera clamp.
  2. Timer, spawn points, mini-boss, gates and escape.
  3. Coins and the stage-complete card.
  4. Backstage pathway, shrine, shop and door.
  5. HD-2D lighting.
  6. Sea, Cloud and Mountain arenas, then the boss redesign.

## Left to the builder (Claude's calls, which the owner can correct)

- **Numbers:** prices, coin drops, mini-boss HP and per-map scaling, tuned with the bot's win rates.
- **Lava damage:** stays at 24 HP/s.
- **Bot:** learns walls, bridges and the escape.
- **Per-slice details:** exact layouts and grid characters are decided in each slice's plan.
