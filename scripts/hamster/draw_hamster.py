"""Pixel-art hamster holding a coin (app icon + in-app sprite). V=1..4 picks how stuffed her cheeks are."""
from PIL import Image
import math
K, N = 1.12, 60
OX, OY = 30 / 1.12 - 24, 2      # design centre x=24 lands exactly between native pixels 29 and 30
U = lambda v: (v + .5) / K
P = {
 'o': (100, 76, 70), 'w': (255, 253, 250), 's': (244, 237, 229), 'S': (228, 216, 204), 'T': (212, 198, 186),
 'c': (246, 216, 170), 'C': (234, 186, 128),
 'p': (247, 182, 190), 'P': (236, 150, 162), 'n': (232, 126, 142),
 'e': (52, 24, 22), 'E': (110, 60, 50), 'h': (255, 255, 255),
 'b': (251, 206, 210), 'x': (250, 248, 246),
 'y': (248, 204, 72), 'Y': (220, 156, 36), 'Z': (184, 120, 22), 'l': (255, 242, 168), 'O': (170, 106, 20),
 'k': (249, 186, 192), 'K': (232, 146, 158),
}
g = [[None] * N for _ in range(N)]
FUR = 'wsST'
def ins(x, y, cx, cy, rx, ry, rot=0):
    X, Y = U(x) - cx - OX, U(y) - cy - OY
    if rot:
        c, s = math.cos(rot), math.sin(rot); X, Y = X * c + Y * s, -X * s + Y * c
    return (X / rx) ** 2 + (Y / ry) ** 2 <= 1
def ell(cx, cy, rx, ry, ch, only=None, rot=0):
    for y in range(N):
        for x in range(N):
            if ins(x, y, cx, cy, rx, ry, rot) and (only is None or (g[y][x] is not None and g[y][x] in only)): g[y][x] = ch
def px(pts, ch):
    for x, y in pts:
        for Y in range(N):
            if not (y + OY <= U(Y) < y + OY + 1): continue
            for X in range(N):
                if x + OX <= U(X) < x + OX + 1: g[Y][X] = ch
def npx(pts, ch):
    for x, y in pts: g[y][x] = ch
H = lambda x, y: (x * 73856093 ^ y * 19349663) % 97
NB = ((1, 0), (-1, 0), (0, 1), (0, -1))

# --- silhouette (big round ears, round head, very fluffy round body)
ell(15.8, 8.4, 4.5, 4.7, 'w', rot=-0.3); ell(32.2, 8.4, 4.5, 4.7, 'w', rot=0.3)   # big round ears
ell(24, 31.4, 13.4, 14.4, 'w')                                            # oval body, sides curve gently outwards
ell(24, 22.6, 12.6, 5.0, 'w')                                             # shoulders (no neck)
ell(24, 15.4, 11.4, 10.0, 'w')                                            # head
import os
VN = int(os.environ.get('V', '2'))
st = VN - 2                                                               # equal steps either side of version 2
CHEEK = (13.2 - 0.2 * st, 19.6 + 0.3 * st, 3.0 + 0.6 * st, 3.8 + 0.5 * st)
ell(CHEEK[0], CHEEK[1], CHEEK[2], CHEEK[3], 'w'); ell(48 - CHEEK[0], CHEEK[1], CHEEK[2], CHEEK[3], 'w')   # cheek pouches
for sx in (1, -1):                                                        # let the pouches flow into the body
    ell(24 + sx * (24 - CHEEK[0] - 1.0), CHEEK[1] + 3.0, CHEEK[2] - 0.8, CHEEK[3], 'w')
ell(18.0, 45.0, 3.0, 1.5, 'k'); ell(30.0, 45.0, 3.0, 1.5, 'k')           # feet
# fluffy tufts along the sides of the body and cheeks
for y in range(N):
    for x in range(N):
        if g[y][x] == 'w' and 24 < U(y) - OY < 43 and False:
            for dx in (-1, 1):
                if 0 <= x + dx < N and g[y][x + dx] is None:
                    g[y][x + dx] = 't'
for y in range(N):
    for x in range(N):
        if g[y][x] == 't': g[y][x] = 'w'
# --- shading (light from top-left) + fur texture
for y in range(N):
    for x in range(N):
        if g[y][x] == 'w':
            dx, dy = (U(x) - 24 - OX) / 15, (U(y) - 27 - OY) / 19
            d = 0.75 * abs(dx) ** 1.6 + 0.62 * dy       # soft shading at both sides and the bottom (symmetric)
            if d > 0.72: g[y][x] = 'T'
            elif d > 0.48: g[y][x] = 'S'
            elif d > 0.2: g[y][x] = 's'
            elif H(min(x, N - 1 - x), y) % 11 == 0 and U(y) > 12 + OY: g[y][x] = 's'
# chevron fur marks on the belly
for cx, cy in ((19, 38), (28, 38), (16, 32), (31, 32), (21, 42), (26, 42)):
    px([(round(cx) - 1, round(cy) - 1), (round(cx), round(cy)), (round(cx) + 1, round(cy) - 1)], 'S')
# inner ears
ell(16.1, 8.8, 3.0, 3.3, 'p', rot=-0.3); ell(31.9, 8.8, 3.0, 3.3, 'p', rot=0.3)
ell(16.5, 9.6, 1.4, 1.8, 'P', rot=-0.3); ell(31.5, 9.6, 1.4, 1.8, 'P', rot=0.3)
# cream patch: crown, around her left ear (viewer's right), down to her left eye
ell(27.2, 7.2, 3.4, 2.4, 'c', only=FUR, rot=0.2)
ell(30.0, 10.6, 2.6, 3.0, 'c', only=FUR, rot=-0.4)
ell(30.6, 13.6, 1.7, 2.6, 'c', only=FUR)
ell(28.4, 7.8, 1.6, 1.2, 'C', only='c', rot=0.2)
ell(30.6, 11.2, 1.0, 1.6, 'C', only='c', rot=-0.4)
for y in range(1, N - 1):
    for x in range(1, N - 1):
        if g[y][x] == 'c' and any((g[y + b][x + a] or "-") in FUR for a, b in NB) and H(x, y) % 5 == 0: g[y][x] = 's'
# eyes: 4x4 rounded, dark brown with a highlight
ey = round((15.0 + OY) * K) - 1
for ex in (23, 33):
    npx([(ex + dx, ey + dy) for dx in range(4) for dy in range(4) if (dx, dy) not in ((0,0),(3,0),(0,3),(3,3))], 'e')
    npx([(ex + 1, ey + 1)], 'h'); npx([(ex + 2, ey + 3), (ex + 3, ey + 2)], 'E')
# blush, nose, smile
px([(16, 19), (17, 19)], 'b'); px([(30, 19), (31, 19)], 'b')
px([(23, 18), (24, 18)], 'n'); px([(22, 19), (25, 19)], 'o'); px([(23, 20), (24, 20)], 'o')
# coin held at the chest
CY = 28.8
ell(24, CY, 6.4, 6.4, 'Z'); ell(24, CY, 5.6, 5.6, 'Y'); ell(24, CY, 4.6, 4.6, 'y')
px([(20, 25), (21, 24), (20, 26)], 'l')
DS = ['..OO..', '.OOOOO', 'O.OO..', 'O.OO..', '.OOOO.', '..OO.O', '..OO.O', 'OOOOO.', '..OO..']
for j, row in enumerate(DS):
    for i, ch in enumerate(row):
        if ch == 'O': g[round((CY + OY) * K - 4.5) + j][27 + i] = 'O'
# paws gripping the sides of the coin
ell(17.6, CY, 2.0, 2.5, 'k', rot=0.25); ell(30.4, CY, 2.0, 2.5, 'k', rot=-0.25)
px([(18, 27), (18, 29)], 'K'); px([(29, 27), (29, 29)], 'K')
px([(17, 46), (19, 46), (28, 46), (30, 46)], 'K')
# outline
out = [r[:] for r in g]
for y in range(N):
    for x in range(N):
        if g[y][x] is None and any(0 <= x + a < N and 0 <= y + b < N and g[y + b][x + a] is not None for a, b in NB):
            out[y][x] = 'o'
g = out
# long whiskers drawn over the outline and background (like the reference)
def line(x0, y0, x1, y1, ch):
    n = max(abs(x1 - x0), abs(y1 - y0))
    for t in range(n + 1):
        g[round(y0 + (y1 - y0) * t / n)][round(x0 + (x1 - x0) * t / n)] = ch
for sgn, x0 in ((-1, 19), (1, 40)):
    for dy0, dy1 in ((0, -3), (1, 1), (2, 5)):
        line(x0, 21 + dy0, x0 + sgn * (9 + max(0, st)), 21 + dy1, 'x')

BGS = {'lavender': [(222, 210, 243), (214, 200, 239), (206, 190, 235), (198, 180, 231)],
       'mint': [(212, 238, 222), (201, 232, 213), (190, 226, 204), (180, 220, 195)],
       'peach': [(253, 228, 210), (250, 219, 197), (247, 210, 184), (244, 201, 172)],
       'dark': [(44, 58, 51), (39, 51, 45), (34, 45, 40), (29, 39, 34)],
       'pink': [(253, 226, 233), (251, 217, 226), (249, 208, 219), (247, 199, 212)]}
SH = {'pink': (232, 172, 190), 'lavender': (176, 158, 214), 'mint': (158, 202, 176), 'peach': (226, 180, 150), 'dark': (20, 27, 24)}
def render(name, out, size=1024):
    img = Image.new('RGB', (N, N))
    for y in range(N):
        for x in range(N):
            img.putpixel((x, y), BGS[name][min(3, y * 4 // N)])
            if ins(x, y, 24, 46.2, 14, 1.5): img.putpixel((x, y), SH[name])
            if g[y][x]: img.putpixel((x, y), P[g[y][x]])
    img.resize((N * 16, N * 16), Image.NEAREST).resize((size, size), Image.NEAREST).save(out)
if __name__ == '__main__':
    for k in BGS: render(k, f"/tmp/icon4/v{os.environ.get('V', '2')}-{k}.png")
if os.environ.get('SYM'):
    cat = lambda c: {None: '.', 'o': 'o', 'x': 'x'}.get(c) or ('f' if c in 'wsSTcC' else c if c in 'pPkKbn' else 'e' if c in 'eEh' else 'y' if c in 'yYZlO' else c)
    bad = [(x, y, g[y][x], g[y][N - 1 - x]) for y in range(N) for x in range(N // 2) if cat(g[y][x]) != cat(g[y][N - 1 - x])]
    print('V', VN, 'asymmetric pixels:', len(bad), bad[:30])

def sprite():
    """Native-size hamster on a transparent background (for inside the app)."""
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    for y in range(N):
        for x in range(N):
            if g[y][x]: img.putpixel((x, y), P[g[y][x]] + (255,))
    return img
if os.environ.get('SPRITE'):
    sprite().save(f'/tmp/icon4/sprite-v{VN}.png')
