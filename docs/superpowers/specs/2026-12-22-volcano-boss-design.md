# Cindermane, the Volcano boss: design

Status: approved by the owner on 2026-12-22, including the change to the test bot. The art was approved the same day.

## Intent

Today's boss is a normal monster drawn big, and it only charges. The run should feel like a tough war fought to save your village, so its last fight should be one you have to read and learn.

**Goals**
- A real animal: it stalks you, turns to face you from 8 sides, and every skill has its own pose.
- 3 skills, each dodged in a different way.
- A clear moment to hit back after every skill.

**Non-goals (later jobs)**
- the ending after the fight, the village and the Sea: beating the boss still wins the run, as today
- bosses for the other maps: they keep their giant monster and its charge

**Anti-goals**
- hits you could not see coming
- a longer fight that is only more HP

## Approaches

- **A. Three new skills in the attack system all monsters already use (chosen).** Chase, warning, attack, rest. The least new code; dashing, damage and the "warning first" rule work at once, and later bosses are new rows in the same table.
- **B. A separate program only for this boss.** Free to do anything, but it repeats rules we already have, and each later boss would need its own.
- **C. A fixed dance: always the same skills in the same order.** Easy to build and learn, but dull after two fights.

## The fight

**Stalking.** Low and slow, always facing you. It speeds up when you are far away, as today, so you can't just walk off.

**Skills.** It never uses the same one twice in a row.

| Skill (new name) | From | Warning you see | What hits | How you dodge | Rest after |
|---|---|---|---|---|---|
| **Ember Pounce** (Volcanic Fang) | up to about 330 px | crouches 0.9 s; a circle follows you, then locks 0.7 s before it lands | circle, radius 95 px, where it lands | walk out of the circle | 1.2 s |
| **Furnace Breath** (Ignis Breath) | up to about 320 px | breathes in 1.1 s; the whole fan it will burn is shown | a cone of fire, about 330 px long, sweeping from one side to the other in 1.8 s | run round to its side, or back out of reach | 1.0 s |
| **Cinder Quake** (Ignis Rage) | up to about 240 px | rears up 1.2 s; a circle round it fills | everything within 190 px of it, once | get away from it | 1.2 s |

- The names are our own, because the names in brackets are Palworld's.
- **Half health:** it roars, its cracks glow brighter, and only from then on does it use Cinder Quake. You learn two skills first, then get a surprise. The boss's pauses between skills also get about 25% shorter. The quake starts from up to 240 px (first 150): the boss follows a walking player about 235 px behind, so at 150 you rarely saw it. From that far it warns you not to come closer.
- You can escape every skill by walking if you react in time. The dash (safe while dashing, as today) is for when you are late.

## Kept from today

- Its health, its normal monsters (they keep coming, all of the normal kind) and its health bar at the top, now with the name Cindermane.
- Stuns and pushes don't work on it. Touching its body hurts. It ignores lava and walks round walls.
- Its hit circle stays 42 px, so your shots land as often as before.

## Look

- Art: `sprites/boss/cindermane_*.png` at the "normal" size. If a picture is missing, the old Blazefang picture is used.
- What you see is what hits: each circle and cone is drawn at its true size.
- The explosions and fire are live 3D effects like your own skills (new rows in `LOOKS`, `fx3d.js`), with a flat version when WebGL is missing. They light up the cave (`lamp` in `drawLight`).
- A roar when it appears and at half health, and a sound for each skill, made from the sounds the game already has.

## Constraints

- Plain HTML and JS that opens by double-click.
- Rules use the seeded `random()`; drawing never does.
- Every hit goes through `hurtPlayer`.

## Checking

- Tests first for each skill: warning comes first, hits inside, misses outside and while dashing; never the same skill twice in a row; no Cinder Quake above half health; it always lands on open floor, never in a wall; every pose can be drawn; other maps keep their giant.
- **The test bot must learn to dodge the three skills.** It knows nothing about boss attacks today. The owner's yes to this design covers that change to `tools/sim.js`.
- Balance target: 20 Volcano runs before and after. The bot should win about as often as now. If it wins clearly less, lower damage first, not variety.
- Pictures with `tools/look.js`, then the owner plays it.

## Left to the builder

Exact damage, final timings (within about 0.2 s of the table), sounds and effect details.
