# Reframe: creature-collecting survivors-like

I first had to decide what problem this actually is. Your description could mean three different things:

| Possible problem | The term that names it | How you'd tell |
|---|---|---|
| A real-time action game with hundreds of enemies on screen | **Survivors-like** | The hard part is the moment-to-moment play: moving, auto-attacks, waves of enemies |
| A collect-and-raise game: creatures, types, evolutions | **Creature collector** (a data-driven game) | The hard part is the creature list and the rules between them |
| Learning to program games at all | **Game loop** | The hard part is the basics: drawing, timing, input |

**I picked the first one, the survivors-like with creatures as data.** You said "like Vampire Survivors", and nothing else works until the moment-to-moment game runs. Types, evolutions and catching are data you add to that game afterwards. The third problem gets solved along the way.

## 1. Terms, ranked by how much each changes what gets built

| # | Term | Plain meaning | Where it shows up in your idea | Source (each one confirmed) | What it lets you ask an agent for |
|---|---|---|---|---|---|
| 1 | **Survivors-like** (also *bullet heaven*, *reverse bullet hell*) | A genre where you only move, your attacks fire on their own, and you survive growing hordes | "like Vampire Survivors" | [Wikipedia: Vampire Survivors–like](https://en.wikipedia.org/wiki/Vampire_Survivors%E2%80%93like) ("also known as… bullet heaven or reverse bullet hell") | "Build a minimal survivors-like: the player moves, attacks fire on their own, enemies chase" |
| 2 | **Game loop** (with `requestAnimationFrame`) | A function that runs every frame: read input → update everything → draw | Everything that moves in the browser | [Game Programming Patterns: Game Loop](https://gameprogrammingpatterns.com/game-loop.html); [MDN requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) | "Set up a canvas game loop using requestAnimationFrame" |
| 3 | **Type Object** (data-driven species) | Each kind of creature is a row of data (stats, type, what it evolves into), not separate code | "original creatures… types, evolutions" | [Game Programming Patterns: Type Object](https://gameprogrammingpatterns.com/type-object.html) ("Each breed describes a kind of monster") | "Define the creatures in one `SPECIES` table so I can add new ones without writing code" |
| 4 | **Type chart** (damage multiplier table) | A grid that says attack type A against defender type B does ×2, ×1 or ×0.5 damage | "types" | *No source confirmed (the link I checked was blocked), so I left the citation out* | "Add a type chart lookup to the damage calculation" |
| 5 | **Delta time (dt)** | The real time since the last frame, so speed stays the same on fast and slow computers | Movement and attack cooldowns | [Gaffer On Games: Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/) | "Make movement and cooldowns use dt" |
| 6 | **State machine** | The game is in exactly one mode at a time: title, playing, choosing an upgrade, game over | Pausing to pick an upgrade or catch a creature | [Game Programming Patterns: State](https://gameprogrammingpatterns.com/state.html) | "Add game states: PLAYING, LEVEL_UP, GAME_OVER" |
| 7 | **Circle collision** | Two things touch when the distance between them is less than their two radii added together | Hits, pickups, enemies touching you | [MDN: 2D collision detection](https://developer.mozilla.org/en-US/docs/Games/Techniques/2D_collision_detection) | "Use circle collision for all hits" |
| 8 | **Upgrade draft** | At each level-up you get a random choice of 3 options and keep 1 | Level-ups, learning moves | [Wikipedia: Deck-building game](https://en.wikipedia.org/wiki/Deck-building_game) ("add cards from a random selection as a reward") | "On level-up, offer 3 random upgrades from an upgrade pool" |
| 9 | **Object pool** | Reuse the same bullet and enemy objects instead of creating new ones all the time | Hundreds of projectiles | [Game Programming Patterns: Object Pool](https://gameprogrammingpatterns.com/object-pool.html) | "Pool projectiles and enemies" (only once it gets slow) |
| 10 | **Spatial partition** (grid) | Split the map into cells so you only check things that are nearby | Many enemies × many attacks | [Game Programming Patterns: Spatial Partition](https://gameprogrammingpatterns.com/spatial-partition.html) | "Add a spatial grid for collision" (only once it gets slow) |
| 11 | **Roguelite** | A roguelike where some progress carries over between runs | "roguelike", unlocking creatures | [Wikipedia: Roguelike](https://en.wikipedia.org/wiki/Roguelike) ("may be referred to as roguelite") | "Save unlocked creatures between runs" |

Terms 9 and 10 are for later. You only need them once the game starts to lag.

## 2. Neighbouring fields that solved the same kind of problem

**Deck-builders** ([Slay the Spire](https://en.wikipedia.org/wiki/Deck-building_game))
- **What carries over:** Your level-up choices are a card draft. Teams of creatures that work well together are like card combos.
- **Where it breaks:** Deck-builders are turn-based and you have time to think. Yours happens in real time.
- **Terms that come back:** upgrade pool, synergy, rarity weighting.

**Tower defense** ([Wikipedia](https://en.wikipedia.org/wiki/Tower_defense): structures that "automatically… attack or destroy enemies")
- **What carries over:** Your team of creatures is a set of towers that travel with you. Each one picks its own target and has its own range and cooldown.
- **Where it breaks:** Towers stay where you put them, and your team follows the player.
- **Terms that come back:** targeting rule (nearest, strongest), range, fire rate.

**Particle systems in computer graphics** ([Wikipedia](https://en.wikipedia.org/wiki/Particle_system), Reeves 1983)
- **What carries over:** Many tiny, short-lived objects updated in one loop. That's exactly what your projectiles and XP gems are.
- **Where it breaks:** Particles don't collide or deal damage, and yours do.
- **Terms that come back:** spawn, lifetime, pooling.

## 3. Things you didn't mention but should care about

- **How catching works mid-fight.** In a real-time horde you can't stop for a turn-based battle. You need a rule, for example: weaken a creature, then walk over it, or it drops a "capture orb".
- **Spawn pacing and difficulty curve.** How many enemies appear, and how much harder they get each minute. This decides whether the game is fun more than anything else.
- **Game feel ("juice").** A hit flash, a little screen shake, damage numbers. They're cheap to add and they make the game feel good.
- **Pausing on level-up.** The game has to stop while you choose. That's the state machine (term 6).
- **Saving between runs.** The browser's `localStorage` can hold unlocked creatures with no server.
- **Scope.** Version 1 should be 1 creature, 1 enemy type, 1 attack and level-ups. Types, evolution and catching come after that.

## 4. Your description, rewritten with the new words

> A browser **survivors-like** (bullet heaven) built in one HTML file with a canvas **game loop** (`requestAnimationFrame` + **delta time**). The player's team of creatures fires attacks on its own at the nearest enemies, like **towers** that follow the player. Creatures are a **Type Object** data table with stats, an element and an evolution target. Damage goes through a **type chart**. Defeated enemies drop XP. Each level-up pauses the game (a **state machine**) and offers a **3-option upgrade draft** of new moves, stat boosts or a catch. Weakened wild creatures can be caught to join the team. Hits use **circle collision**. **Object pools** and a **spatial grid** come in only when performance needs them. A **roguelite** layer saves unlocked creatures in `localStorage`.

---

Some sources couldn't be loaded, so I left them out: the Vampire Survivors wiki pages on evolution and level-up (the site refused automated reads with HTTP 402), the Bulbapedia type chart page (blocked with HTTP 403), and Valve's Left 4 Dead "AI Director" talk on spawn pacing (the PDF wouldn't read as text). That's why the type chart (term 4) has no source.

**Next step:** type `/pstack:grill-me` to cut version 1 down to the smallest fun game.
