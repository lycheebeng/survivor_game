# Creature Survivors

A browser survivors-like in plain HTML + JS (`index.html`). Open it by double-clicking; there is no build step. The owner is a beginner and is learning game programming through this project.

- After each change, explain briefly what changed and why, with `index.html:line` pointers.
- At the end of each work session, add a short entry at the top of `JOURNAL.md`: what changed (with line pointers), why, and which skills were used and what triggered them. Keep it short enough to take in at a glance.
- Design decisions so far are in the latest grilling entry in `JOURNAL.md`. Background terms are in `REFRAME.md`.
- Sprites: 16×16 PNGs in `sprites/<species id>.png` plus a 32×48 `sprites/trainer.png`, drawn facing right. The trainer walks with `sprites/trainer_walk.png` (4 rows: down, right, up, left × 8 frames of 48×48), made by `tools/fix_trainer_sheet.py` from `pixel_chars/trainer/`. A missing file falls back to a coloured circle.
- Arena maps: `maps/<map id>.js` holds the map as a text picture (one character per 32px tile; the key is at the top of the file), loaded with a plain `<script src>` so double-click still works. A map with an arena file is a closed arena; the others stay endless. `node tools/arena_tests.js` checks spawns, screen-wide skills and a missing map file.
