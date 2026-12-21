"""Draw the 32x48 trainer: a red hooded coat, green hair, white shirt with cross straps, potion vials. Facing right.
Run: python tools/make_trainer.py   (writes sprites/trainer.png and a big preview in sprites/old/trainer_preview.png)
"""
from PIL import Image

W, H = 32, 48
OUT = '#1e1016'
MAT = {  # light, base, dark
    'red':    ('#c9474a', '#9b2b2f', '#661a22'),
    'gold':   ('#f2d27a', '#d4a845', '#9c7428'),
    'hair':   ('#6fd6b0', '#3aa98a', '#22715f'),
    'skin':   ('#ffe0c4', '#f2c3a2', '#cf947a'),
    'shirt':  ('#ffffff', '#e8e4dc', '#b3ada6'),
    'neck':   ('#4a4a58', '#2d2d38', '#1f1f28'),
    'strap':  ('#7a5238', '#5a3a28', '#3e281c'),
    'pants':  ('#7a4e44', '#5b3a34', '#3e2622'),
    'boot':   ('#a8927a', '#87715c', '#5e4c3c'),
    'cuff':   ('#ffffff', '#dcd8d0', '#a9a49c'),
    'glass':  ('#d6c8ff', '#8a6cd8', '#5a44a0'),
    'eye':    ('#b89cf0', '#6a4fa0', '#3c2a66'),
}

px = [[None] * W for _ in range(H)]


def ellipse(cx, cy, rx, ry):
    return {(x, y) for x in range(W) for y in range(H) if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1}


def rect(x0, y0, x1, y1):
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}


def poly(pts):
    s = set()
    for x in range(W):
        for y in range(H):
            qx, qy, inside = x + .5, y + .5, False
            for i in range(len(pts)):
                (ax, ay), (bx, by) = pts[i], pts[i - 1]
                if (ay > qy) != (by > qy) and qx < ax + (qy - ay) * (bx - ax) / (by - ay):
                    inside = not inside
            if inside:
                s.add((x, y))
    return s


def part(mask, mat, shade=True):
    """Paint a shape. Light comes from the top right (the way the trainer faces), so those edges get the light shade."""
    light, base, dark = MAT[mat]
    for (x, y) in mask:
        c = base
        if shade:
            if (x, y + 1) not in mask or (x - 1, y) not in mask:
                c = dark
            elif (x, y - 1) not in mask or (x + 1, y) not in mask:
                c = light
        px[y][x] = c


def dot(x, y, mat, shade=1):
    px[y][x] = MAT[mat][shade]


# Back to front.
part(poly([(9, 15), (23, 15), (25, 30), (27, 44), (4, 44), (7, 30)]), 'red')          # coat, back of the flare
part(rect(12, 29, 15, 41), 'pants', shade=False); part(rect(12, 29, 15, 41), 'pants')  # back leg
part(rect(11, 41, 14, 46), 'boot'); part(rect(11, 41, 14, 41), 'cuff', shade=False)    # back boot
part(rect(16, 29, 19, 41), 'pants')                                                    # front leg
part(rect(16, 41, 20, 46) | rect(21, 44, 21, 46), 'boot'); part(rect(16, 41, 20, 41), 'cuff', shade=False)
part(rect(13, 15, 20, 28), 'shirt')                                                    # shirt
for i in range(8):                                                                     # cross straps
    dot(13 + i, 17 + i, 'strap'); dot(20 - i, 17 + i, 'strap')
part(rect(13, 27, 20, 28), 'strap', shade=False); dot(17, 27, 'gold', 0); dot(17, 28, 'gold')  # belt and buckle
left = poly([(9, 15), (14, 15), (13.5, 29), (12, 44), (4, 44), (7, 29)])               # coat, left front panel
right = poly([(19.5, 15), (23, 15), (25, 30), (26, 40), (21, 40), (20.5, 29)])         # coat, right front panel
part(left, 'red'); part(right, 'red')
part({p for p in left if p[1] >= 42}, 'gold', shade=False)                             # gold hem stripes
part({p for p in right if p[1] >= 38}, 'gold', shade=False)
for vx, vy in ((7, 30), (10, 31)):                                                     # potion vials on the hip
    dot(vx, vy - 1, 'strap'); part(rect(vx, vy, vx + 1, vy + 3), 'glass'); dot(vx + 1, vy + 1, 'glass', 0)
arm = poly([(19.5, 16), (23.5, 16), (26, 27), (22, 28)])                               # front arm, sleeve
part(arm, 'red'); part({p for p in arm if 24 <= p[1] <= 25}, 'gold', shade=False)
part(rect(23, 28, 24, 29), 'skin')                                                     # hand
part(rect(14, 12, 18, 15), 'neck')                                                     # turtleneck
part(ellipse(15.5, 9, 7.5, 7) | poly([(9, 10), (22, 10), (24, 16), (8, 16)]), 'red')  # hood
part(ellipse(19.5, 10, 4.3, 4.2) & ellipse(15.5, 9, 7.5, 7), 'red', shade=False)      # shadow inside the hood
for (x, y) in ellipse(19.5, 10, 4.3, 4.2):
    if (x, y) in ellipse(19.5, 10.5, 3.4, 3.4) and x >= 17:
        px[y][x] = MAT['red'][2]
part(ellipse(20, 10.5, 2.6, 3) & rect(17, 7, 22, 14), 'skin')                          # face
part(rect(17, 6, 21, 6) | rect(16, 7, 22, 8) | rect(16, 9, 17, 11) | rect(18, 9, 18, 9) | rect(22, 9, 22, 10), 'hair')            # hair: fringe, lock over one eye
dot(20, 10, 'eye', 2); dot(20, 11, 'eye'); dot(21, 10, 'eye', 0)                         # the visible eye
dot(21, 13, 'skin', 2)                                                                 # chin shadow

for y in range(H):                                                                     # dark outline around everything
    for x in range(W):
        if px[y][x] is None and any(0 <= x + dx < W and 0 <= y + dy < H and px[y + dy][x + dx] not in (None, OUT)
                                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            px[y][x] = OUT

img = Image.new('RGBA', (W, H))
for y in range(H):
    for x in range(W):
        if px[y][x]:
            img.putpixel((x, y), tuple(int(px[y][x][i:i + 2], 16) for i in (1, 3, 5)) + (255,))
img.save('sprites/trainer.png')
big = Image.new('RGBA', (W * 10, H * 10), (60, 60, 70, 255))
big.alpha_composite(img.resize((W * 10, H * 10), Image.NEAREST))
big.save('sprites/old/trainer_preview.png')
print('wrote sprites/trainer.png', img.size)
