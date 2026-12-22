# Seed testing kit

How to add seeded headless play-testing to another game project, the way Creature Survivors has it.

## The 4 parts (where they live in this project)

| Part | Here | What it does |
|---|---|---|
| 1. Seeded random | `index.html` `random()` (mulberry32, near `rngState`) | All game logic uses `random()`, so one seed gives the same run. Looks only (particles, sound pitch) may use `Math.random`. |
| 2. Fixed-step update | `update(dt)`, called from `frame()` | The game advances in exact 1/60s steps, apart from drawing. |
| 3. Test hook | `window.game` at the end of `index.html` | `seed`, `start`, `pause`, `step(frames)`, `peek()` let a script drive the game. |
| 4. Headless bot | `tools/sim.js` | Runs the real game in Node with a fake browser, plays with real keys, checks that a seed repeats, exits 1 on failure. |
| Skill | `C:\Users\pc\.claude\skills\verify\SKILL.md` (user level) | Tells Claude to run the sim after every game change. |

## Option A: paste this prompt in the other project

```
I want seeded headless play-testing in this project, like my survivors game has. Build it in 4 parts:

1. Seeded RNG: add a mulberry32 random() and use it for ALL game logic randomness
   (spawns, drops, AI, level-up choices). Visual-only effects may keep Math.random.
   Find every Math.random in game logic and replace it.
2. Fixed step: make sure the game update can be called as update(1/60) on its own,
   separate from drawing and requestAnimationFrame.
3. Test hook on window.game: seed(n), start(...), pause(), step(frames) that stops early
   at menus/game over, peek() returning the live state, plus whatever the bot needs to see
   (walls, hazards).
4. tools/sim.js: load the real game file in Node's vm with a minimal fake browser
   (no-op canvas, in-memory localStorage, fixed 800x600, console.assert counted as failures).
   A bot that plays ONLY with real key events, not invincible, with its own seeded dice.
   Usage: node tools/sim.js [runs=5] [seed=1]. One line per run (result, time, level, ...),
   then "N/runs won | repeatable: yes/no | self-checks failed: N".
   Replay one seed twice and compare as JSON to prove it repeats.
   Exit 1 on crash, failed assert, or non-repeatable run. Treat "still alive at the time limit" as TIMEOUT.

Then make a project skill .claude/skills/verify/SKILL.md that tells you to run
`node tools/sim.js 5 1` after every game change (20–50 runs for balance questions),
paste the result lines, and never edit the bot just to make a change pass.

Use my tools/sim.js and .claude/skills/verify/SKILL.md from D:\AI\survivor_game as reference.
Ask me first how the game is won and lost, and what the bot should do.
```

## Option B: copy the files

For another plain HTML + JS game: copy `tools/sim.js` and `.claude/skills/verify/` across, then ask Claude there to "adapt this sim.js and the verify skill to this game". The fake browser and the summary usually work as they are; the bot's moves need rewriting.

## For every project

The generic verify skill is already at `C:\Users\pc\.claude\skills\verify\SKILL.md`, so every project sees it. Each project still needs its own `tools/sim.js`, and its CLAUDE.md should name its own browser test-hook commands and port (see this project's CLAUDE.md for an example).
