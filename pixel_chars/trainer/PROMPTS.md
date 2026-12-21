# Trainer sprite: Gemini prompts

Setup: `topdown4` (walks down, sideways, up), `cozy_48` (48×48 cell, character about 35 px tall), 4-frame walk.
Skill: `.agents/skills/nb3-pixel-character-craft` (Mode B: you paste into Gemini, Claude runs the scripts).

## Step 1: character design (ref1)

In Gemini, choose image generation, attach **one** image:

- Image 1: `D:\AI\survivor_game\.agents\skills\nb3-pixel-character-craft\starters\cozy_48\west_fantasy_nb3_card.png`

Paste this prompt:

```text
Redesign the pixel-art character in Image 1 into a brand-new original character while
preserving Image 1's EXACT pixel craftsmanship, exact virtual pixel block size, exact
head-to-body ratio, exact 1px closed dark colored outline, exact 4-tone shading style,
and exact eye rendering style.

NEW CHARACTER DESIGN:
- Role / Theme: young wandering alchemist and creature trainer.
- Hair & Accessories: short messy teal-green hair with a long fringe covering one eye, under a deep red hood.
- Outfit & Palette (3-4 signature colors): long deep-red hooded coat that flares out at the bottom,
  with gold trim stripes on the hem and sleeve cuffs; white shirt with two brown leather straps
  crossing over the chest; brown belt with small purple potion vials hanging at the hip;
  dark brown trousers; light brown boots with white cuffs.
- Camera & Pose: Keep the exact same standing angle and compact silhouette as Image 1.

STRICT RULES:
- Clean 1x2 vertical dark pixel eyes (+ optional 1px blush). NO white sclera, NO thick eyebrows, NO cartoon mouth.
- Square 1:1 image.
- 100% flat solid pure magenta (#FF00FF) background.
- ZERO ground shadow, ZERO anti-aliasing, ZERO blur, ZERO text or labels, crisp square pixel blocks.
```

Saved as: `D:\AI\survivor_game\pixel_chars\trainer\raw\trainer_ref1.jpeg` (done 2026-12-21).

## Step 2: pilot walk, facing down (S)

In Gemini, start a **new chat**, choose image generation, and attach **two** images in this order:

- Image 1: `D:\AI\survivor_game\pixel_chars\trainer\raw\trainer_ref1.jpeg`
- Image 2: `D:\AI\survivor_game\.agents\skills\nb3-pixel-character-craft\mannequins\cozy_48\topdown4\cards\ref2_walk_S_2x4.png`

Paste this prompt:

```text
Dress ALL 8 greyscale pixel-art mannequin poses in Image 2 (2 rows x 4 columns:
Top row = Frames 1-4, Bottom row = Frames 5-8 opposite stride) as the exact character
from Image 1, preserving EVERY pixel block position, limb angle, foot placement, and
body silhouette from Image 2.

STRICT 2x4 GRID & STYLE LOCK:
- Output a 4:3 image (2 rows x 4 columns = 8 frames) on a 100% flat solid #FF00FF magenta background.
- Match Image 2's EXACT coarse virtual pixel grid (140x105 blocks: ~2.2-head cozy indie RPG,
  ~34-37 virtual pixel blocks tall, head ~13 blocks wide).
  Each virtual pixel must be a crisp solid square block — ZERO sub-pixel fine lines, ZERO blur,
  ZERO anti-aliasing, ZERO magenta halo, ZERO ground shadow, ZERO text, ZERO grid lines.
- Keep all 8 frames strictly inside their slots with clean magenta separation between rows and columns
  (no hair, hood, or coat touching an adjacent frame).
- Limb color guide in Image 2: Bright Silver = character's RIGHT arm/leg & torso;
  Deep Slate = character's LEFT arm/leg; Mid Grey = head & waist. Follow the exact left/right
  limb swap across Top Row (F1-F4) and Bottom Row (F5-F8 opposite stride) pixel-for-pixel!
- Camera & Facing: 3/4 Top-Down facing South (walking toward the viewer).
- NATURAL LIVING MOTION (NO ROBOTIC FROZEN HEAD): Keep the character's identity, hood, teal hair,
  outfit palette, and proportions 100% consistent across all 8 frames, while letting the head,
  shoulders, hair tips, and coat hem move together naturally following Image 2's gentle 1-2px walk bob!
- LONG-COAT LEG READABILITY: Give the red coat's front a clear center opening that parts naturally
  over the leading knee, and keep clear brightness contrast between the coat hem, dark brown trousers,
  and light brown boots so both feet and strides read crisply on every frame.
- Face rule: Clean 1x2 vertical dark pixel eyes (+ optional 1px blush). NO white sclera,
  NO thick eyebrows, NO cartoon mouth.
```

Saved as `raw\trainer_walk_S_2x4.jpeg` (done 2026-12-21). Extracted to `strips\trainer_S.png`, preview `out\trainer_walk_S_preview.gif`.

## Step 3: walk facing right (E) and facing up (N)

Same as Step 2: a **new chat** for each, two images, then the Step 2 prompt with **two lines changed**.

### Facing right (E)

- Image 1: `D:\AI\survivor_game\pixel_chars\trainer\raw\trainer_ref1.jpeg`
- Image 2: `D:\AI\survivor_game\.agents\skills\nb3-pixel-character-craft\mannequins\cozy_48\topdown4\cards\ref2_walk_E_2x4.png`
- Change the Camera line to:
  `- Camera & Facing: 3/4 Top-Down facing East (side profile walking to the RIGHT).`
- Keep the Face rule as it is.
- Save as `raw\trainer_walk_E_2x4`.

### Facing up (N)

- Image 1: `D:\AI\survivor_game\pixel_chars\trainer\raw\trainer_ref1.jpeg`
- Image 2: `D:\AI\survivor_game\.agents\skills\nb3-pixel-character-craft\mannequins\cozy_48\topdown4\cards\ref2_walk_N_2x4.png`
- Change the Camera line to:
  `- Camera & Facing: 3/4 Top-Down facing North (walking AWAY from the viewer, seen from behind).`
- Change the Face rule line to:
  `- Face rule: BACK VIEW ONLY: show the back of the red hood, back of the coat, and the coat hem. ZERO eyes, ZERO face, ZERO hair fringe visible!`
- Save as `raw\trainer_walk_N_2x4`.

Left (W) is a mirrored copy of E, made by the script. No Gemini image is needed for it.
