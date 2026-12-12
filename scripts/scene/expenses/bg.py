"""Expenses cage scene background from Charlotte's design sheet: crop the strip, scale it to the
Home strip's size (1428x517), and take out the title text and the two hamsters (+ motion lines)."""
import numpy as np, cv2
from PIL import Image
a = np.array(Image.open('/tmp/h3/out/exp-raw.png').convert('RGB')).astype(np.float32)
H, W = a.shape[:2]
yy, xx = np.mgrid[:H, :W]

def inpaint(mask, r=5):
    global a
    a8 = np.clip(a, 0, 255).astype(np.uint8)
    a = cv2.inpaint(a8, mask.astype(np.uint8), r, cv2.INPAINT_TELEA).astype(np.float32)

def rowfill(y0, y1, x0, x1):
    """Fill [x0,x1) on each row by blending the clean pixels just outside it."""
    for y in range(y0, y1):
        l, r = x0 - 1, x1
        t = (np.arange(x0, x1) - l) / (r - l)
        a[y, x0:x1] = (1 - t)[:, None] * a[y, l] + t[:, None] * a[y, r]

# 1) title text "Expenses": smooth dark wall
rowfill(0, 64, 70, 466)

# 2) Penny in the sand bath (+ motion lines)
L = a.mean(2)
a[150:202, 214:290] = a[150:202, 134:210]                 # motion lines over the wall: copy planks beside
rowfill(200, 238, 205, 256)                               # ... and over the rim
C = (357, 310); RXi, RYi = 282, 60
inner = ((xx - C[0]) / RXi) ** 2 + ((yy - C[1]) / RYi) ** 2 <= 1
PX0, PX1, PY0, PY1 = 254, 497, 198, 350
# rim behind her: blend from either side, following the rim's curve
def top(x):
    return C[1] - RYi * np.sqrt(max(0.0, 1 - ((x - C[0]) / RXi) ** 2))
l, r = PX0 - 1, PX1
for x in range(PX0, PX1):
    t = (x - l) / (r - l)
    for y in range(PY0 + 1, 264):
        yl = int(round(y + top(l) - top(x))); yr = int(round(y + top(r) - top(x)))
        a[y, x] = (1 - t) * a[yl, l] + t * a[yr, r]
# sand: grain detail from clean sand (mirror-tiled, no hard seams), brightness from the sand either side
src = a[272:346, 498:604].copy()
hf_src = src - cv2.GaussianBlur(src, (0, 0), 4)
tile = np.concatenate([hf_src, hf_src[:, ::-1]], 1); tile = np.concatenate([tile, tile[::-1]], 0)
th, tw = tile.shape[:2]
low = cv2.GaussianBlur(a, (0, 0), 3)
for y in range(258, PY1):
    for x in range(PX0, PX1):
        if inner[y, x]:
            t = (x - (PX0 - 1)) / (PX1 - PX0 + 1)
            base = (1 - t) * low[y, PX0 - 8] + t * low[y, PX1 + 10]
            a[y, x] = base + tile[(y - 258) % th, (x - PX0) % tw]
# blend the sand fill's border
edge = np.zeros((H, W), np.uint8); edge[256:PY1 + 2, PX0 - 2:PX1 + 2] = 1
ring = (cv2.dilate(edge, np.ones((5, 5), np.uint8)) - cv2.erode(edge, np.ones((5, 5), np.uint8))).astype(bool) & inner
blur = cv2.GaussianBlur(a, (0, 0), 1.2); a[ring] = blur[ring]


# 3) Millie in the jar: glass over the dark wall above the coco peat, peat below
JX0, JX1, JY0, JY1 = 770, 1072, 160, 380
orig = a.copy()
sub = orig[JY0:JY1, JX0:JX1]
sL = sub.mean(2); ssat = (sub.max(2) - sub.min(2)) / np.maximum(sub.max(2), 1)
fur = ((sL > 175) & (ssat < 0.32)) | ((sL > 150) & (sub[..., 0] - sub[..., 1] > 25) & (sub[..., 0] > 200))  # white fur, pink ears/nose
n, lab, st, _ = cv2.connectedComponentsWithStats(fur.astype(np.uint8), 8)
k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); body = lab == k
body = cv2.morphologyEx(body.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
ff = np.pad(body, 1).copy(); m2 = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
cv2.floodFill(ff, m2, (0, 0), 2); body = (body | (ff[1:-1, 1:-1] == 0)).astype(np.uint8)
mill = cv2.dilate(body, np.ones((13, 13), np.uint8)) > 0        # include her dark outline
M = np.zeros((H, W), bool); M[JY0:JY1, JX0:JX1] = mill
# glass colour per row: median of darker glass just inside the jar walls
glass = np.zeros((JY1 - JY0, 3), np.float32)
for i_, y in enumerate(range(JY0, JY1)):
    side = np.concatenate([orig[y, 758:782], orig[y, 1060:1078]])
    side = side[side.mean(1) < 120]
    glass[i_] = np.median(side, 0) if len(side) else glass[i_ - 1]
glass = cv2.GaussianBlur(glass[:, None, :], (0, 0), 3)[:, 0, :]
PEAT = 322
G = np.zeros((H, W), bool)
for y in range(JY0, JY1):
    for x in range(JX0, JX1):
        top = PEAT - 7 * abs(np.sin(np.pi * (x - 783) / 30.0))
        if y < top and ((756 <= x <= 1077 and y >= 240) or (786 <= x <= 1050 and y >= 216)):
            G[y, x] = True
            continue
        if not M[y, x]:
            continue
        if y < top:
            G[y, x] = True
        else:
            sy = y + 70 if y + 70 <= 432 else y + 40
            dxs = (-140, -150, -160) if x > 940 else (0, -70, -140)   # moss sits in front of the lower right
            for dx in dxs:
                px = orig[sy, x + dx]
                if not (px[1] > 0.8 * px[0] and px[2] < 0.7 * px[1]):   # not the moss in front of the jar
                    break
            a[y, x] = px
# glass: one smooth tone per row (the darker glass of the original, Millie left out), a soft
# horizontal shade, then the glass highlights drawn back in
rows = {}
for y in range(JY0, JY1):
    seg = orig[y, 756:1078]; keep = ~M[y, 756:1078] & (seg.mean(1) < 115)
    if keep.sum() > 5:
        rows[y] = np.median(seg[keep], 0)
ry = np.array(sorted(rows)); rc = np.array([rows[y] for y in ry], np.float32)
tone = np.stack([np.interp(np.arange(JY0, JY1), ry, rc[:, c]) for c in range(3)], 1)
tone = cv2.GaussianBlur(tone[:, None, :], (0, 0), 5)[:, 0, :]
for y in range(JY0, JY1):
    for x in range(756, 1078):
        if G[y, x]:
            u = (x - 917) / 161.0
            a[y, x] = tone[y - JY0] * (1.06 - 0.12 * u * u)
def stroke(cx, y0, y1, w, alpha):
    for y in range(y0, y1):
        t = (y - y0) / (y1 - y0); fade = min(1.0, t * 6, (1 - t) * 4)
        for x in range(int(cx - w), int(cx + w) + 1):
            k = max(0.0, 1 - abs(x - cx) / w)
            al = alpha * fade * min(1.0, k * 2)
            a[y, x] = (1 - al) * a[y, x] + al * np.array((250, 240, 228), np.float32)
# blend the flat glass into its surroundings: carry the boundary difference inwards smoothly
toneimg = np.zeros_like(a)
for y in range(JY0, JY1):
    for x in range(700, 1100):
        u = (x - 917) / 161.0
        toneimg[y, x] = tone[y - JY0] * (1.06 - 0.12 * u * u)
D = np.clip(orig - toneimg, -70, 70)
below = np.zeros((H, W), bool)
for x in range(JX0, JX1):
    top = int(PEAT - 7 * abs(np.sin(np.pi * (x - 783) / 30.0)))
    below[top:, x] = True
D[below] = 0
D[~np.pad(np.ones((JY1 - JY0, 400), bool), ((JY0, H - JY1), (700, W - 1100)))] = 0
D8 = np.clip(D + 128, 0, 255).astype(np.uint8)
Dn = cv2.inpaint(D8, G.astype(np.uint8), 20, cv2.INPAINT_NS).astype(np.float32) - 128
Dn = cv2.GaussianBlur(Dn, (0, 0), 6)
a[G] = toneimg[G] + Dn[G]
stroke(781, 214, 316, 4, 0.7)
# leftover pink (her paw) at the peat line
pk = np.zeros((H, W), bool); pk[300:345, 800:1000] = True
pk &= (a[..., 0] - a[..., 1] > 45) & (a[..., 0] > 170) & (a[..., 2] > 90)
pk = cv2.dilate(pk.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
for y, x in zip(*np.where(pk)):
    a[y, x] = orig[min(y + 70, 432), x]
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save('/tmp/h3/out/exp-bg-wip.png')
