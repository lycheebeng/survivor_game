# Effect rules for putting the skill effects into the game

Source: the Game-Anything skills `ga-animation` (`references/vfx.md`, `kit/README.md`) and `ga-ux-flow` (`references/game-feel.md`).
https://github.com/HKUDS/Game-Anything/tree/HEAD/modes/guided/skills

## Playing frames
- Use the "Pixel" timing preset: each frame shows for 50 ms (20 frames a second), and frame changes snap with no blending.
- Take each frame from elapsed time, not from a counter that adds up every tick. This keeps seeded replays and the sim identical.
- Effects are cosmetic. Their randomness must not use the game's `random()`, or the seeds stop replaying the same way. Give effects their own RNG.

## Particles (cap the pool and skip new ones when it's full)
- How many to spawn:
  - a light action: 0–4
  - a normal impact: 6–12
  - a big event (meteor, earthquake): 20–40
- Trail: one stamp for every 6–12 px travelled, each living 120–180 ms.
- Impact: 6–12 chips flying outward, in the colours of the thing that was hit.
- Fire: a steady core plus 2–4 rising embers per tick.
- Magic: 10–16 fragments that fall away over 250–480 ms.
- Shockwave: one 2 px ring that grows from 6 px to about 42 px over 180–300 ms, easing out. Scale it up for big blasts.

## Hit feedback
- When hit, the enemy changes look for 1–3 frames (a white flash).
- Screen shake:
  - normal hits: none
  - notable events: 2–4 px
  - the biggest event: at most 12 px
  - Shake lasts 100–300 ms and dies away smoothly, like a damped sine, not random jitter.
  - Shake the world only, never the HUD.
  - The player can turn shake off.
- Hit-stop (a short freeze, 50–120 ms): only for the 1–3 most important events (a boss hit, the meteor impact?). Input must keep working during it.

## Flashing (photosensitivity)
- At most 3 flashes in any 1 second.
- A flash must cover less than about 11% of the screen.
- Never pulse the whole screen in red. Show damage with an edge glow that fades in over at least 100 ms.

## Long-lasting effects (whirlpool, cyclone, magma armor, firestorm, tornado)
- They must not hide enemies or warnings. Use see-through shapes or a lower alpha.

## Sound
- Create the AudioContext when the page loads and resume it on the first key press, because of the browser's autoplay rule.
- Vary the pitch of repeated sounds a little.
- Limit how many sounds play at once.
- Effects need their own volume setting and a mute, and both are remembered. Every sound has something visible that matches it.
