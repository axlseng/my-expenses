"""Clean-ups Charlotte asked for (12 Dec): poodle portrait mouth spots -> face brown;
coin Millie forehead: remove the faint semicircle left from the old patch (streak untouched)."""
import numpy as np, cv2
from PIL import Image
P = '/home/user/my-expenses/public/scene/home/'
# --- poodle ---
a = np.array(Image.open(P + 'home-bg.png').convert('RGB')).astype(np.float32)
x0, y0, x1, y1 = 1182, 190, 1217, 218
r = a[y0:y1, x0:x1]
L = r.mean(2); R, G, B = r[..., 0], r[..., 1], r[..., 2]
sat = (r.max(2) - r.min(2)) / np.maximum(r.max(2), 1)
tongue = (R - G > 45) & (R > 170)
brownish = (sat > 0.33) & (L > 70) & ~tongue
spots = (L > 120) & (sat < 0.40) & ~tongue
print('poodle spots', int(spots.sum()))
# replace each spot with the mean of brown pixels nearby (face colour)
ys, xs = np.where(spots)
for y, x in zip(ys, xs):
    for rad in (3, 4, 6, 8):
        win = (slice(max(0, y - rad), y + rad + 1), slice(max(0, x - rad), x + rad + 1))
        m = brownish[win]
        if m.sum() >= 4:
            r[y, x] = r[win][m].mean(0); break
a[y0:y1, x0:x1] = r
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(P + 'home-bg.png')
# --- coin Millie forehead: the faded old patch left a greyer disc with a faint rim ---
im = np.array(Image.open(P + 'millie-coin.png').convert('RGBA')).astype(np.float32)
rgb = im[..., :3]; al = im[..., 3] > 0
R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
mx = rgb.max(2); sat = (mx - rgb.min(2)) / np.maximum(mx, 1)
orange = (R - B > 38) & (G - B > 22) & (sat > 0.27)
pink = (R - G > 25) & (sat > 0.15)
eye = cv2.dilate(((R > 60) & (G < 70)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
cand = np.zeros(al.shape, bool); cand[4:57, 66:113] = True
soft_orange = (R - B > 38) & (G - B > 22) & (sat > 0.17)
soft_orange[:, :90] = False  # the faint rim sits left of x 90; the streak's pale edge is right of it
cand &= al & (mx >= 200) & ~orange & ~soft_orange & ~pink & ~eye
# fur colour per row from clean fur just left of the disc
for y in range(4, 57):
    ref = rgb[y, 58:66][(mx[y, 58:66] >= 225)]
    if len(ref) == 0:
        continue
    c = np.median(ref, 0)
    rgb[y, cand[y]] = c
im[..., :3] = rgb
Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(P + 'millie-coin.png')
print('millie forehead px', int(cand.sum()))
# --- poodle, second pass: pale pixels under the tongue and the greyish tooth at the left corner ---
a = np.array(Image.open(P + 'home-bg.png').convert('RGB')).astype(np.float32)
FACE = np.array((158, 116, 76), np.float32)
for y in range(205, 211):
    for x in range(1190, 1210):
        r_, g_, b_ = a[y, x]; Lp = (r_ + g_ + b_) / 3; sp = (max(r_, g_, b_) - min(r_, g_, b_)) / max(r_, g_, b_, 1)
        if Lp > 150 and sp < 0.3:
            a[y, x] = FACE
for y in range(197, 201):
    for x in range(1190, 1193):
        if a[y, x].mean() > 80:
            a[y, x] = FACE * 0.85
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(P + 'home-bg.png')
