# Intense combat and a tighter Volcano: design

Agreed 2026-12-22. Replaces the 75×50 size in `2026-12-21-arena-design.md`; the rest of that design stands.

**Why:** the owner finds the game childish and wants fights that feel real and intense, with the trainer as the fighter.

**Goals**
- The trainer attacks automatically (owner's pick). Every basic shot and aimed skill leaves his hands, and he turns to face what he attacks.
- The circling creatures are gone. (Changed later the same day: element orbs circle him again, he is a wizard casting from a book, and basic shots are light: no recoil, small push.) The team stays as elements, levels and skills, shown in the HUD.
- Hits have weight: short freeze, knockback, recoil, death bursts, marks on the ground, shake, sounds.
- Enemies wind up (a warning you can see) and lunge, so dodging and the dash matter. They walk round landmarks.
- Darker, lit look and meaner enemy sprites.
- Volcano is 50×34 tiles: crater in the centre, four lava rivers with a bridge each, a different fighting area on each side.

**Not now:** the other three maps, stage timers, shop, boss redesign, new creature names.
**Must not break:** opening by double-click, repeatable seeded runs (freeze and shake use real time and `Math.random`, never `random()`).

**Approaches**
- **B. Automatic attack (chosen):** easy to play, you focus on dodging and skills.
- **A. Hold the mouse to attack:** most control, but busier with arrows and W/E/R.

**Claude's calls:** all numbers (lunge timing, push, freeze length); the camera zooms in on big windows so the smaller arena still scrolls; K turns shake, freeze and flashes off.
