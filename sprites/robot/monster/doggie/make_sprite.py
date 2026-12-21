"""Draw a 32x32 chibi armoured hound, facing right, in a thick-outline 3-shade pixel style."""
import sys
from PIL import Image, ImageColor

N = 32
OUT = '#0d0f1c'
MAT = {  # light, base, dark
    'armor':  ('#6a93e6', '#2f55a8', '#1d3170'),
    'hull':   ('#34488a', '#1f2b5a', '#131a3a'),
    'silver': ('#ffffff', '#c9d6ec', '#8597bd'),
    'fin':    ('#c4e2ff', '#7fb4f0', '#4a78c8'),
    'glow':   ('#ffffff', '#6ff0ff', '#2aa8e0'),
}

canvas = [[None] * N for _ in range(N)]      # final colour per pixel


def ellipse(cx, cy, rx, ry):
    return {(x, y) for x in range(N) for y in range(N) if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1}


def rect(x0, y0, x1, y1):
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}


def poly(pts):
    s = set()
    for x in range(N):
        for y in range(N):
            px, py, inside = x + .5, y + .5, False
            for i in range(len(pts)):
                (ax, ay), (bx, by) = pts[i], pts[i - 1]
                if (ay > py) != (by > py) and px < ax + (py - ay) * (bx - ax) / (by - ay):
                    inside = not inside
            if inside:
                s.add((x, y))
    return s


def part(mask, mat, outline=True, shade=True):
    """Paint one part over what is there: 1px outline around it, then the fill with top-light / bottom-dark shading."""
    light, base, dark = MAT[mat]
    if outline:
        for (x, y) in mask:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                p = (x + dx, y + dy)
                if p not in mask and 0 <= p[0] < N and 0 <= p[1] < N:
                    canvas[p[1]][p[0]] = OUT
    for (x, y) in mask:
        c = base
        if shade:
            if (x, y - 1) not in mask or (x - 1, y - 1) not in mask and (x, y - 2) not in mask:
                c = light
            if (x, y + 1) not in mask or (x, y + 2) not in mask and (x + 1, y + 1) not in mask:
                c = dark
        canvas[y][x] = c


def px(pts, colour):
    for x, y in pts:
        canvas[y][x] = colour


# --- back to front ---
# tail: curls up behind, ending in a silver crescent blade
part(ellipse(4.5, 18.5, 2.2, 2) | ellipse(2.8, 15.5, 1.7, 2), 'armor')
part(poly([(0.5, 14), (0, 8), (3.5, 3.5), (2.6, 8.5), (4, 12.5)]), 'silver')
# back fins (behind the body)
part(poly([(6, 18), (4.5, 10), (10.5, 16)]), 'fin')
part(poly([(9, 16.5), (9, 6.5), (14.5, 15)]), 'fin')
part(poly([(12.5, 16), (14.5, 8.5), (17, 15)]), 'fin')
# far legs (darker frame colour)
part(rect(9, 23, 10, 27) | rect(9, 27, 12, 28), 'hull')
part(rect(21, 22, 22, 27) | rect(21, 27, 24, 28), 'hull')
# body
part(ellipse(13, 20, 7.5, 5), 'armor')
# near back leg: round thigh, shin, paw
part(ellipse(8.5, 21.5, 3.2, 3.2), 'armor')
part(rect(6, 23, 9, 26), 'hull')
part(rect(5, 27, 10, 29), 'armor')
# near front leg: thick gauntlet and paw
part(rect(17, 21, 20, 26), 'armor')
part(rect(17, 27, 22, 29), 'armor')
# head: big round chibi skull + short muzzle
part(ellipse(21.5, 11, 7.5, 6.5), 'armor')
part(rect(26, 11, 30, 15), 'armor')
# ear blades sweeping back
part(poly([(16, 7.5), (10.5, 1), (13, 1), (19.5, 5.5)]), 'silver')
part(poly([(19, 5.5), (17.5, 0), (20, 0), (23, 5)]), 'silver')

# --- details ---
# big glowing eye in a dark socket, with a silver brow plate
px([(x, y) for x in range(23, 27) for y in range(9, 14)], OUT)
px([(24, 10), (25, 10), (24, 11), (25, 11), (24, 12), (25, 12)], MAT['glow'][1])
px([(25, 12), (24, 12)], MAT['glow'][2])
px([(24, 10)], '#ffffff')
px([(x, 8) for x in range(22, 28)], MAT['silver'][1])
px([(22, 8), (23, 8)], MAT['silver'][0])
# cheek seam
px([(x, 14) for x in range(18, 23)], MAT['glow'][2])
# muzzle: nose, mouth, fangs
px([(30, 11)], OUT)
px([(x, 14) for x in range(27, 31)], OUT)
px([(29, 15), (27, 15)], '#ffffff')
# collar glow under the head
px([(15, 17), (16, 17), (17, 17)], MAT['glow'][1])
# chest core
px([(19, 19), (20, 19), (19, 20), (20, 20)], MAT['glow'][1])
px([(19, 19)], '#ffffff')
# body seam and shine
px([(x, 22) for x in range(10, 16)], MAT['glow'][2])
px([(11, 17), (12, 17), (13, 16)], MAT['armor'][0])
# leg glow stripes
px([(19, 22), (19, 23), (19, 24)], MAT['glow'][1])
px([(7, 24), (7, 25)], MAT['glow'][1])
# claws
px([(23, 28), (23, 29), (21, 30), (19, 30)], MAT['silver'][1])
px([(11, 28), (11, 29), (9, 30), (7, 30)], MAT['silver'][1])
px([(23, 28), (11, 28)], '#ffffff')

img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
for y in range(N):
    for x in range(N):
        if canvas[y][x]:
            img.putpixel((x, y), ImageColor.getrgb(canvas[y][x]) + (255,))
out = sys.argv[1]
img.save(out)
img.resize((N * 12, N * 12), Image.NEAREST).save(out.replace('.png', '_big.png'))
