# Monster attacks: design

Agreed in chat on 2026-12-22. This is the first job of slice 6 (see `2026-12-21-arena-design.md`).

## Intent

All 8 monsters behave the same today: chase, pause, leap, rest (`lungeStep` in `index.html`). The owner finds the attacks and movement too simple, with too little variation. The run should feel like a tough war fought to save your village, so you should have to read the enemy, not only outrun it.

**Goals**
- You can tell the four elements apart by how they move, before you look at the colour.
- Evolved monsters bring a new attack, not only more HP.
- New monsters arrive step by step, so each one gets learned.

**Non-goals (later jobs)**
- a boss redesign: the boss keeps its charge
- brand-new species and new monster art
- the village story, the ending after a boss, and the Sea

**Anti-goals**
- hits you could not see coming
- a screen so full of shots that dodging is luck

## Approaches

- **A. One style per element, evolved only tougher.** Smallest job, but soon seen in full.
- **B. A style per element plus a special attack per evolved form (the owner's choice).** 8 different monsters with the art we have.
- **C. New monsters with roles (shields, healers).** Most variety, slowest, needs art. Possible later.

## The 8 monsters

| Element | Normal | Evolved also |
|---|---|---|
| Fire | Emberkit: about 25% faster. When one leaps, up to 2 others close by leap just after it. | Blazefang: its leap leaves a burning trail for about 2 s. |
| Water | Drizzlet: stops about 220 px away, backs off if you come close, spits one slow shot. | Torrentail: a fan of 3 shots with gaps you can walk through. |
| Air | Gustling: circles you at about 160 px, then swoops past in a straight line. | Galeraptor: a swoop that hits also pushes you, maybe into lava. |
| Earth | Sproutle: about 25% slower, 30% more HP. Slams the ground around itself. | Thornwarden: the slam sends out a ring that stops at about 180 px. Dash through it or walk out of reach. |

Touching a monster still hurts, as today.

## When they appear

| Map | Monsters | Mini-boss |
|---|---|---|
| Volcano, all stages and the boss stage | normal only | a huge **normal** monster (today it is evolved) |
| Sea and later maps | evolved mixed with normal, more in later stages | evolved |

- The owner's decision (2026-12-22): "normal for whole volcano, and evolved mix with normal in sea and next stages".
- The Volcano's giant boss itself stays (a giant Blazefang) until the boss redesign.
- Mini-bosses use their species' attacks, scaled to their size.
- Sea, Cloud and Mountain are still endless maps. They get the new attacks now and keep their present evolved chances (from wave 3), so the evolved attacks can already be met there.
- Evolved monsters drop 3 coins and normal ones 1, so the Volcano would pay less. Keep its coin and XP income about the same as before.

## Fairness rules

- Every attack shows a warning first: a red lane, a red circle, or a glowing mouth before a shot. Warnings last at least 0.4 s.
- Dashing makes you safe from all of them, as it does today.
- Enemy shots are red-rimmed and slower than you walk, so they never look like your own.
- At most 6 monsters may be shooting, swooping or slamming at once. The rest wait their turn. Mini-bosses do not count.
- Only monsters on screen may start an attack.
- Existing effects still work: a strong push cancels a warning, earth stun stops attacks, water slow slows them, and none of these work on the boss.
- During the escape everyone just runs at you and leaps. No shots, slams or circling, so it stays a chase.

## Constraints

- Plain HTML and JS that opens by double-click.
- Rules use the seeded `random()`; drawing never does.
- New glowing things need a `lamp` in `drawLight`.
- Enemies still ignore lava and walk round walls. Enemy shots fly over everything, like yours.

## Checking

- Tests for each attack: warning first, hits when it should, misses when you dash, respects the limit of 6, and the stage table above.
- The test bot must learn to step away from shots, circles and trails, and to dash through rings. The owner's yes to this design covers that change to `tools/sim.js`.
- Balance target: 20 forced Volcano runs, before and after. If the bot wins clearly less often, lower damage first, not variety.
- Pictures with `tools/look.js`, then the owner plays it.

## Level-up cards (added during planning)

The owner's request: a level-up card gives half of what the shop sells for the same thing (`CARD_SHARE`), because the card is free. Monsters are softened to match.

## Left to the builder

Exact speeds, damage, timings, sounds and how the warnings are drawn.

## After this job

1. The Sea arena, with the ending after the Volcano boss: the last monsters fall, it goes quiet, your village is seen still under attack, and you walk on.
2. Cloud arena. 3. Mountain arena. 4. New bosses, built from these attacks.
