"""Expenses cage scene sprites, made from the Home sprites so Millie and Penny look the same on
every tab. Writes public/scene/expenses/*.png and prints the boxes (design coords, 1428x517)."""
import json, numpy as np, cv2
from PIL import Image
HOME = '/home/user/my-expenses/public/scene/home/'
OUT = '/home/user/my-expenses/public/scene/expenses/'
BG = np.array(Image.open('/tmp/h3/out/exp-bg.png').convert('RGB'))
S = 1.35
OUTLINE = np.array((62, 42, 36), np.uint8)
boxes = {}

def load(n):
    return np.array(Image.open(HOME + n).convert('RGBA'))

def scale(a, s=S):
    im = Image.fromarray(a).resize((round(a.shape[1] * s), round(a.shape[0] * s)), Image.LANCZOS)
    b = np.array(im); b[..., 3] = np.where(b[..., 3] > 128, 255, 0); return b

def crop_alpha(a):
    ys, xs = np.where(a[..., 3] > 0)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def remove_door(a):
    """Penny's peek cut-out still has the dark doorway round her: drop it, then redraw her outline."""
    rgb = a[..., :3].astype(int); L = rgb.mean(2); al = a[..., 3] > 0
    dark = (L < 80) | ~al
    ff = np.pad(dark.astype(np.uint8), 1, constant_values=1); m = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
    cv2.floodFill(ff, m, (0, 0), 2)
    bg = ff[1:-1, 1:-1] == 2
    body = al & ~bg
    n, lab, st, _ = cv2.connectedComponentsWithStats(body.astype(np.uint8), 8)
    body = lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA])
    ring = (cv2.dilate(body.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & ~body
    out = a.copy(); out[..., 3] = 0
    out[body] = a[body]; out[ring, :3] = OUTLINE; out[ring, 3] = 255
    return out

def eyes(a):
    """Eye blobs: Penny's are black, Millie's ruby. Returns list of (cx, cy, r)."""
    rgb = a[..., :3].astype(int); al = a[..., 3] > 0
    H, W = al.shape
    inner = cv2.erode(al.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    m = inner & (((rgb.max(2) < 60)) | ((rgb[..., 0] > 90) & (rgb[..., 1] < 45)))
    m[int(H * 0.62):] = False
    n, lab, st, cen = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8)
    out = []
    for i in range(1, n):
        x, y, w, h, area = st[i]
        if area >= 12 and 0.5 < w / max(h, 1) < 2:
            out.append((cen[i][0], cen[i][1], max(w, h) / 2, i, lab))
    out.sort(key=lambda e: -e[2])
    return out[:2]

def close_eyes(a):
    """Happy closed eyes: fill the eye with fur, draw a little upward arc."""
    b = a.copy(); rgb = b[..., :3]
    for cx, cy, r, i, lab in eyes(a):
        blob = cv2.dilate((lab == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        filled = cv2.inpaint(np.ascontiguousarray(rgb), blob.astype(np.uint8), 6, cv2.INPAINT_TELEA)
        rgb[blob] = filled[blob]
        R = r * 1.05
        for t in np.linspace(np.pi * 0.08, np.pi * 0.92, 40):
            x = cx + R * np.cos(t); y = cy + R * 0.10 - R * 0.75 * np.sin(t)
            for dx in (0, 1):
                for dy in (0, 1):
                    xi, yi = int(round(x + dx - 0.5)), int(round(y + dy - 0.5))
                    rgb[yi, xi] = OUTLINE
    return b

def save(name, a, x, y):
    Image.fromarray(a).save(OUT + name + '.png')
    boxes[name] = {'x': round(float(x), 1), 'y': round(float(y), 1), 'w': a.shape[1], 'h': a.shape[0]}

def front(name, x0, x1, y_line, y1):
    """Static layer in front of the hamster: the background below a bumpy line (sand / coco peat)."""
    x0, x1 = int(x0), int(x1)
    reg = BG[:, x0:x1]
    alpha = np.zeros(reg.shape[:2], np.uint8)
    for x in range(x1 - x0):
        top = int(y_line(x0 + x))
        alpha[top:y1, x] = 255
    img = np.dstack([reg, alpha])[:, :, :]
    ys = np.where(alpha.max(1) > 0)[0]
    img = img[ys.min():ys.max() + 1]
    save(name, img, x0, ys.min())

# ---------- peek sprites (cleaned) ----------
mp = load('millie-peek.png')[:116]
mp = crop_alpha(mp)
pp = crop_alpha(remove_door(load('penny-peek.png')[:143]))

# ---------- sand bath: eyes shut, sunk in the sand ----------
SAND = lambda x: 334 - 4 * abs(np.sin((x - 250) / 9.0))
for who, base in (('millie', mp), ('penny', pp)):
    s = scale(close_eyes(base))
    h, w = s.shape[:2]
    cx = 362; bottom = 334 + 0.30 * h            # about 30% of her below the sand
    save(f'{who}-bath', s, cx - w / 2, bottom - h)
front('bath-front', 205, 520, SAND, 395)

# ---------- coco peat jar: sitting in the peat (coin sprites, coin hidden under the peat) ----------
PEAT = lambda x: 324 - 6 * abs(np.sin(np.pi * (x - 783) / 30.0))
for who in ('millie', 'penny'):
    c = load(f'{who}-coin.png')
    cr = c[..., :3].astype(int)
    gold = (cr[..., 0] > 170) & (cr[..., 1] > 120) & (cr[..., 2] < 100) & (c[..., 3] > 0)
    coin_top = int(np.where(gold.sum(1) > 3)[0].min()) - 4    # the coin's dark rim sits just above the gold
    print(who, 'coin top', coin_top)
    c = c[:coin_top + 10]                         # nothing below the coin's top ever shows
    s = scale(c)
    h, w = s.shape[:2]
    cut = (coin_top + 6) * S                      # this row of her sits on the peat line
    save(f'{who}-jar', s, 918 - w / 2, 324 - cut)
front('jar-front', 772, 1064, PEAT, 440)

# ---------- water bowl: paws on the far rim, eyes shut while she drinks ----------
for who, base in (('millie', mp), ('penny', pp)):
    s = scale(close_eyes(base), S * 0.95)
    h, w = s.shape[:2]
    save(f'{who}-bowl', s, 1232 - w / 2, 356 - h)

json.dump(boxes, open('/tmp/h3/out/boxes.json', 'w'), indent=1)
print(json.dumps(boxes))
