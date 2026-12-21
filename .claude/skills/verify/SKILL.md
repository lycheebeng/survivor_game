---
name: verify
description: Play-test Creature Survivors after any change to index.html, before reporting the change as done. Runs 5 seeded bot runs headless, then a short check in the real browser.
---

# Verify a game change

1. **Headless runs.** From the project folder, run `node tools/sim.js 5 1` (5 runs, starting at seed 1).
   - It loads the real `index.html` and plays with a bot that uses only the real keys (arrows, Q/W/E, 1/2/3), and it isn't invincible.
   - It prints one line per run (result, wave, time, level, team, skill use, maps opened), then `N/5 won | repeatable | self-checks failed`.
   - Exit code 1 means a crash, a failed `console.assert`, or a seed that didn't replay the same way. Fix it before going on.
   - `TIMEOUT` means the bot was still alive after 15 game minutes without winning. Treat it as a balance signal: report it, don't hide it.
   - Paste the printed lines into the reply as evidence.
   - Don't edit `tools/sim.js` to make a change pass. If the bot itself needs changing, say so and get the user's OK first.
2. **Why seeds, and how many.** A seed makes a random run repeatable, so a bug can be replayed and a before/after comparison is fair. Any number is a valid seed. Use:
   - **5 runs** (`node tools/sim.js 5 1`) for "did this change break anything?"
   - **20–50 runs** (`node tools/sim.js 50 1`, under a minute) for balance questions: one game can be luck, many show the pattern.
   - **The same batch again** to replay one bad run. Run N depends on its position (the starter cycles Emberkit, Drizzlet, Gustling, Sproutle) and on the maps opened by earlier runs. So `node tools/sim.js 5 1` replays all 5 runs exactly, while `node tools/sim.js 1 4` is a different game.
   - When a batch shows a problem, write the command and run number in `JOURNAL.md`, and re-run it after each later fix.
3. **Real browser** (Claude in Chrome). Chrome won't open `file://` pages, so serve the folder first: `python -m http.server 8765 --bind 127.0.0.1` (run it in the background, and stop it afterwards). Open `http://127.0.0.1:8765/index.html`, check that the console has no errors, then use the test hook with javascript_tool:
   `game.pause(); game.seed(1); game.start('emberkit'); game.skipToWave(5); game.step(120); game.peek().state`
   Take a screenshot to check that the change looks right. Hook reference: `window.game` near the end of `index.html`.
4. Report: the sim lines, what the browser showed, and anything you skipped.
