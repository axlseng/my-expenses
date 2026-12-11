"""Millie running (v2): Penny's stretched-out running pose from Charlotte's design, recoloured with
Millie's own fur palette (sampled from the coin Millie), pink paws and nose, her far ear added,
body a touch longer (Syrian), facing left, ear-to-eye streak and ruby eyes."""
import numpy as np, cv2, sys
from PIL import Image
sys.path.insert(0, '/tmp/h2')
from streak import process, stats
from millie_fix import ruby_eyes
OUT = '/tmp/h2/out'
WIDEN = 1.10

src = Image.open(f'{OUT}/penny-wheel.png').convert('RGBA')
a = np.array(src).astype(float)
rgb = a[..., :3].copy(); al = a[..., 3] > 0
def near(c, tol):
    return np.abs(rgb - np.array(c)).sum(axis=2) < tol
junk = near((85, 70, 62), 30) | near((123, 79, 78), 34) | near((140, 95, 80), 26) | ((rgb.min(axis=2) > 235) & al)
core = (al & ~junk & (rgb.max(axis=2) >= 100)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(core, 8)
core = (lab == (1 + np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
body = (cv2.dilate(core, np.ones((7, 7), np.uint8)) > 0) & al & ~junk
n, lab, st, _ = cv2.connectedComponentsWithStats(body.astype(np.uint8), 8)
body = lab == (1 + np.argmax(st[1:, cv2.CC_STAT_AREA]))
ff = np.pad(body.astype(np.uint8), 1).copy(); m2 = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
cv2.floodFill(ff, m2, (0, 0), 2); body |= ff[1:-1, 1:-1] == 0

# --- Millie's fur palette, by brightness rank, from the coin Millie ---
m = np.array(Image.open(f'{OUT}/millie-coin.png').convert('RGBA')).astype(float)
mrgb = m[..., :3]; mal = m[..., 3] > 0
mmx = mrgb.max(2); msat = (mmx - mrgb.min(2)) / np.maximum(mmx, 1)
mfur = mal & (msat < 0.2) & (mmx > 120)
mL = mrgb.mean(2)[mfur]; order = np.argsort(mL); mcols = mrgb[mfur][order]
ML = mL[order]
mx, sat, hue = stats(rgb)
L = rgb.mean(2)
pinkish = ((hue < 22) | (hue > 320)) & (sat > 0.12) & (mx > 110) & ((rgb[..., 0] - rgb[..., 1]) > 18)
outline = body & (mx < 95)
fur = body & ~pinkish & ~outline
# rank-match Penny's shading onto Millie's cream (keeps the form, uses Millie's hues)
pl = L[fur]; ranks = np.argsort(np.argsort(pl)) / max(len(pl) - 1, 1)
RS = [0, .12, .35, .65, 1]
RC = np.array([(196, 176, 154), (220, 203, 179), (233, 218, 193), (240, 227, 202), (247, 239, 220)], float)
rgb[fur] = np.stack([np.interp(ranks, RS, RC[:, i]) for i in range(3)], -1)
rgb[outline] = np.array((70, 43, 35)) * (0.75 + 0.25 * (L[outline] / 95.0))[:, None]

# --- pink paws, feet and nose (Penny coords, before flip) ---
PINK = np.array([(186, 112, 110), (220, 150, 146), (240, 186, 180), (248, 206, 200)], float)
def pinkify(mask):
    l = L[mask]; t = (l - l.min()) / max(np.ptp(l), 1)
    rgb[mask] = np.stack([np.interp(t, [0, .35, .7, 1], PINK[:, i]) for i in range(3)], -1)
yy, xx = np.mgrid[:a.shape[0], :a.shape[1]]
def blob(cx, cy, rx, ry):
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1
paws = (blob(42, 111, 10, 9) | blob(139, 127, 9, 7) | blob(172, 112, 12, 7)) & body & ~outline
pinkify(paws)
ear_in = blob(118, 31, 12, 15) & body & ~outline & (pinkish | (L < 215) | (sat > 0.08))
E_PINK = np.array([(170, 104, 104), (205, 138, 136), (228, 168, 164), (240, 192, 186)], float)
l = L[ear_in]; t = (l - l.min()) / max(np.ptp(l), 1)
rgb[ear_in] = np.stack([np.interp(t, [0, .35, .7, 1], E_PINK[:, i]) for i in range(3)], -1)
nose = blob(193, 77, 5, 4) & body & ~outline & (pinkish | (L > 120))
rgb[nose & (L > 120)] = (226, 150, 150)
rgb[nose & ~(L > 120)] = (190, 110, 112)

# --- far ear: copy of the near ear, smaller, tucked behind the head where Penny's far-ear outline was ---
im = Image.fromarray(np.dstack([rgb, np.where(body, 255, 0)]).astype(np.uint8), 'RGBA')
ex0, ey0, ex1, ey1 = 100, 12, 145, 51
ear = im.crop((ex0, ey0, ex1, ey1))
ea = np.array(ear); ey, ex = np.mgrid[:ea.shape[0], :ea.shape[1]]
ell = ((ex - ea.shape[1] / 2 + .5) / (ea.shape[1] / 2)) ** 2 + ((ey - ea.shape[0] / 2 + .5) / (ea.shape[0] / 2)) ** 2 <= 1
ea[..., 3] = np.where(ell & (ea[..., 3] > 0), 255, 0)
ear = Image.fromarray(ea).resize((34, 30), Image.LANCZOS)
ea = np.array(ear); ea[..., 3] = np.where(ea[..., 3] > 128, 255, 0)
# a hint darker: it is further away
ea[..., :3] = (ea[..., :3].astype(float) * 0.93).astype(np.uint8)
ear = Image.fromarray(ea)
pad = 8
canvas = Image.new('RGBA', (im.width, im.height + pad), (0, 0, 0, 0))
canvas.alpha_composite(ear, (150, 6))
canvas.alpha_composite(im, (0, pad))
im = canvas.crop(canvas.getbbox())
im = im.transpose(Image.FLIP_LEFT_RIGHT)
# --- a touch longer: she's a Syrian ---
w, h = im.size
im = im.resize((round(w * WIDEN), h), Image.LANCZOS)
ia = np.array(im); ia[..., 3] = np.where(ia[..., 3] > 128, 255, 0); im = Image.fromarray(ia)
print('size', im.size)
im.save(f'{OUT}/millie-run-base.png')
# --- her streak (from the near ear down towards the eye) and ruby eyes ---
process('millie-run', im, manual=((88, 45), (53, 60), 8.8))
done = ruby_eyes(Image.open(f'{OUT}/millie-run.png'))
done.save(f'{OUT}/millie-wheel.png')
print('final', done.size)
