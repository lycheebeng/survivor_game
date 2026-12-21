# Clean up the Gemini walk sheet and copy it into the game.
# In:  pixel_chars/trainer/out/trainer_walk.png  (4 rows x 8 frames, 48x48 each; rows = down, right, up, left)
# Out: sprites/trainer_walk.png
# Run: python tools/fix_trainer_sheet.py
from PIL import Image

SRC = 'pixel_chars/trainer/out/trainer_walk.png'
DST = 'sprites/trainer_walk.png'
F = 48            # frame size
UP = 2            # row index of the walk-up (back view) frames
OUTLINE = (27, 23, 38, 255)  # the sheet's own dark outline colour

im = Image.open(SRC).convert('RGBA')
px = im.load()

# 1) Walk-up frames 1 and 5 (index 0 and 4) show the open coat front (white shirt, straps)
#    even though he is seen from behind. Copy the solid coat back from frame 2 (index 1),
#    which has the body in the same place, over that patch.
x0, x1, y0, y1 = 19, 28, 22, 33   # the shirt patch, in frame coordinates (inclusive)
for bad in (0, 4):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px[bad * F + x, UP * F + y] = px[1 * F + x, UP * F + y]

# 2) Dark purple fringe: the magenta background bled into some outline pixels.
#    Repaint them in the outline colour. (The light purple vial is left alone: it has more green.)
fixed = 0
for y in range(im.height):
    for x in range(im.width):
        r, g, b, a = px[x, y]
        if a and g < 50 and b > 75 and r < 130 and b >= r - 10:
            px[x, y] = OUTLINE
            fixed += 1

im.save(DST)
print(f'wrote {DST} {im.size}, purple fringe pixels fixed: {fixed}')
