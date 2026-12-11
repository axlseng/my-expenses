"""Millie: orange becomes a streak from her left ear (viewer's right) down to her eye, like the photos."""
import numpy as np, cv2, os, shutil
from PIL import Image
OUT = '/tmp/h2/out'

def fill_holes(a):
    m = (a[..., 3] > 0).astype(np.uint8)
    h, w = m.shape
    ff = np.pad(m, 1).copy(); mask = np.zeros((h + 4, w + 4), np.uint8)
    cv2.floodFill(ff, mask, (0, 0), 2)
    return ff[1:-1, 1:-1] == 0

def clusters(sel, min_area=8):
    n, lab, st, cen = cv2.connectedComponentsWithStats(sel.astype(np.uint8), 8)
    res = [(st[i, cv2.CC_STAT_AREA], cen[i], st[i]) for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= min_area]
    return sorted(res, key=lambda t: -t[0])

def stats(rgb):
    mx = rgb.max(axis=2); mn = rgb.min(axis=2)
    sat = (mx - mn) / np.maximum(mx, 1)
    hsv = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL)
    hue = hsv[..., 0].astype(float) * 360 / 256
    return mx, sat, hue

def process(name, im, flip=False, manual=None):
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    a = np.array(im.convert('RGBA')).astype(int)
    a[..., 3] = np.where(fill_holes(a), 255, a[..., 3])
    rgb = a[..., :3].copy(); al = a[..., 3] > 0
    h, w = al.shape; yy, xx = np.mgrid[0:h, 0:w]
    mx, sat, hue = stats(rgb)
    # 1) fade the orange patch into her cream fur (smoothly, so no hard edge is left)
    s0, s1 = (0.12, 0.26) if 'wheel' in name else (0.21, 0.33)
    tmix = np.clip((sat - s0) / (s1 - s0), 0, 1) * ((hue > 16) & (hue < 52) & al & (mx > 120))
    if name == 'millie-coin':
        tmix[((xx - 72) ** 2 + (yy - 135) ** 2) < 50 ** 2] = 0      # keep the gold coin
    pink = (((hue < 16) | (hue > 330)) & (sat > 0.2) & (mx > 140)).astype(np.uint8)
    pink = cv2.morphologyEx(pink, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    tmix[cv2.dilate(pink, np.ones((5, 5), np.uint8)) > 0] = 0      # leave the pink ears, nose and paws alone
    furref = np.median(rgb[al & (tmix == 0) & (sat < 0.2) & (mx > 200)], axis=0)
    k = np.clip(mx / 228.0, 0.55, 1.06)[..., None]
    target = np.clip(furref[None, None] * k, 0, 255)
    rgb = (rgb * (1 - tmix[..., None]) + target * tmix[..., None])
    mx, sat, hue = stats(rgb)
    # 2) find her eye and her left ear (viewer's right in the front views)
    if manual:
        S, E, er = map(np.array, manual[:2]) , None, manual[2]
        S, E = np.array(manual[0], float), np.array(manual[1], float)
    else:
        head = yy < h * 0.55
        eyes = clusters(al & head & (mx < 75))
        ears = clusters(al & (yy < h * 0.45) & ((hue < 16) | (hue > 330)) & (sat > 0.2) & (mx > 150), 6)
        eye = max(eyes[:2], key=lambda t: t[1][0]); ear = max(ears[:2], key=lambda t: t[1][0])
        ex, ey = eye[1]; er = max(eye[2][2], eye[2][3]) / 2
        ax = ear[1][0]; ab = ear[2][1] + ear[2][3]
        S = np.array([ax - 0.15 * er, ab - 0.4 * er]); E = np.array([ex + 0.35 * er, ey - 1.15 * er])
    S = S + (S - E) * 0.12                       # start a little under the ear, so it grows out of it
    # gently curved path (bulges towards the outside of the face), sampled as a polyline
    nrm = np.array([-(E - S)[1], (E - S)[0]]); nrm = nrm / np.linalg.norm(nrm)
    if nrm[0] < 0: nrm = -nrm
    pts = np.array([S + (E - S) * u + nrm * er * 0.45 * np.sin(np.pi * u) for u in np.linspace(0, 1, 24)])
    P = np.stack([xx, yy], -1).astype(float)
    best = np.full((h, w), 1e9); t = np.zeros((h, w))
    for i in range(len(pts) - 1):
        A, Bp = pts[i], pts[i + 1]; dd = Bp - A
        u = np.clip(((P - A) @ dd) / (dd @ dd), 0, 1)
        dist_i = np.linalg.norm(P - (A + u[..., None] * dd), axis=-1)
        better = dist_i < best
        best = np.where(better, dist_i, best); t = np.where(better, (i + u) / (len(pts) - 1), t)
    dist = best
    blk = (((xx // 2) * 73856093) ^ ((yy // 2) * 19349663)) % 97 / 97.0     # 2x2 fur clumps
    wav = 1 + 0.16 * np.sin(t * 13 + 1.7) + 0.12 * (blk - 0.5)
    width = er * (1.7 - 0.85 * t ** 1.3) * wav
    fur = al & (mx > 150) & ~(((hue < 16) | (hue > 330)) & (sat > 0.2)) & (sat < 0.3)
    q = dist / width
    hsh = ((xx * 73856093) ^ (yy * 19349663)) % 4
    inner = (q < 0.62) & fur
    edge = (q >= 0.62) & (q < 1.0) & (hsh < 2) & fur
    for sel, strength in ((inner, 0.95), (edge, 0.55)):
        al_ = (strength * (0.7 + 0.3 * (1 - t)))[sel][:, None]
        L = (mx[sel] / 255.0)[:, None]
        col = np.array([244, 186, 116])[None] * np.clip(L * 1.02, 0, 1)
        rgb[sel] = rgb[sel] * (1 - al_) + col * al_
    speck = inner & (blk > 0.82)
    rgb[speck] = rgb[speck] * 0.85 + np.array([255, 236, 210])[None] * 0.15
    core = (q < 0.38) & fur & (t < 0.75) & (blk < 0.85)
    rgb[core] = rgb[core] * 0.6 + np.array([222, 150, 86])[None] * 0.4
    out = np.dstack([np.clip(rgb, 0, 255), a[..., 3]]).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(f'{OUT}/{name}.png')
    print(name, 'S', S.round(), 'E', E.round(), 'er', er)

if __name__ == '__main__':
    for n in ('millie-coin', 'millie-peek', 'millie-wheel'):
        if not os.path.exists(f'{OUT}/orig-{n}.png'): shutil.copy(f'{OUT}/{n}.png', f'{OUT}/orig-{n}.png')
    process('millie-coin', Image.open(f'{OUT}/orig-millie-coin.png'))
    process('millie-peek', Image.open(f'{OUT}/orig-millie-peek.png'), flip=True)
    process('millie-wheel', Image.open(f'{OUT}/orig-millie-wheel.png'), flip=True, manual=((76, 37), (115, 50), 8.5))
