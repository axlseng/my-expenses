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
# (Penny's mottled grey texture is softened first; colours sampled from Charlotte's Millie sheet)
Ls = cv2.GaussianBlur(L.astype(np.float32), (0, 0), 1.2)
pl = Ls[fur]; ranks = np.argsort(np.argsort(pl)) / max(len(pl) - 1, 1)
RS = [0, .08, .24, .52, .84, 1]
RC = np.array([(238, 222, 204), (243, 231, 214), (246, 237, 222), (248, 240, 226), (250, 243, 230), (252, 247, 236)], float)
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
# far ear: plain white fur, no inner ear showing (outline ring kept, inner lines dropped)
inside = cv2.erode((ea[..., 3] > 0).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
ey, ex = np.mgrid[:ea.shape[0], :ea.shape[1]]
shade = np.clip((ey / ea.shape[0]), 0, 1)[..., None]  # a little warmer towards the base
ea[inside, :3] = ((1 - shade) * np.array((250, 242, 230)) + shade * np.array((239, 214, 199)))[inside].astype(np.uint8)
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
# --- another 10% longer, all of it behind the head (eyes and ears keep their shape) ---
KNOT, EXTRA = 118, 0.10
ia = np.array(im).astype(np.float32); h, w = ia.shape[:2]
W2 = w + round(EXTRA * w); f = (W2 - KNOT) / (w - KNOT)
xs = np.arange(W2, dtype=np.float32); src_x = np.where(xs < KNOT, xs, KNOT + (xs - KNOT) / f)
mapx = np.tile(src_x, (h, 1)); mapy = np.repeat(np.arange(h, dtype=np.float32)[:, None], W2, 1)
pm = ia.copy(); pm[..., :3] *= pm[..., 3:4] / 255
out = cv2.remap(pm, mapx, mapy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
al2 = out[..., 3]; out[..., :3] = np.where(al2[..., None] > 0, out[..., :3] * 255 / np.maximum(al2[..., None], 1), 0)
out[..., 3] = np.where(al2 > 128, 255, 0)
im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
print('size', im.size)
im.save(f'{OUT}/millie-run-base.png')
# --- her streak (from the near ear down towards the eye) and ruby eyes ---
process('millie-run', im, manual=((88, 45), (53, 60), 8.8))
done = ruby_eyes(Image.open(f'{OUT}/millie-run.png'))
done.save(f'{OUT}/millie-wheel.png')
# tidy: drop lone dark specks left inside the fur (not the outline, eye or whiskers' main strokes)
da = np.array(done); drgb = da[..., :3].astype(int); dal = da[..., 3] > 0
dark = (dal & (drgb.max(2) < 140)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(dark, 8)
fill = cv2.medianBlur(da[..., :3], 5)
inner = cv2.erode(dal.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] < 6:
        sel = (lab == i) & inner
        da[sel, :3] = fill[sel]
done = Image.fromarray(da)
w, h = done.size
done = done.resize((round(w * 1.08), round(h * 1.08)), Image.LANCZOS)
da = np.array(done); da[..., 3] = np.where(da[..., 3] > 128, 255, 0); done = Image.fromarray(da)
done.save(f'{OUT}/millie-wheel.png')
print('final', done.size)
