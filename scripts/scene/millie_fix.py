"""Millie: running picture faces left again and runs level; ruby red eyes on every Millie picture."""
import numpy as np, cv2
from PIL import Image
OUT = '/tmp/h2/out'

def ruby_eyes(im):
    a = np.array(im.convert('RGBA')).astype(float)
    rgb = a[..., :3]; al = a[..., 3] > 0
    mx = rgb.max(axis=2)
    h, w = mx.shape
    dark = (al & (mx < 95)).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(dark, 8)
    eyes = []
    for i in range(1, n):
        x, y, bw, bh, area = st[i]
        if 25 <= area <= 900 and 0.6 < bw / max(bh, 1) < 1.6 and y < h * 0.6 and area > 0.45 * bw * bh:
            eyes.append(i)
    for i in eyes:
        x, y, bw, bh, _ = st[i]
        # include the white highlight inside the eye box, recolour only the dark part
        box = (slice(max(0, y - 1), y + bh + 1), slice(max(0, x - 1), x + bw + 1))
        sub = rgb[box]; m = (lab[box] == i) | ((sub.max(axis=2) < 110) & al[box])
        v = np.clip(sub.max(axis=2) / 95.0, 0, 1)[..., None]
        dark_c, mid_c = np.array([58, 4, 18]), np.array([150, 22, 50])
        # a little lighter towards the bottom of the eye, like a gem
        yy = np.linspace(0, 1, sub.shape[0])[:, None, None]
        col = dark_c + (mid_c - dark_c) * np.clip(v * 0.6 + yy * 0.55, 0, 1)
        sub[m] = col[np.broadcast_to(m, sub.shape[:2])]
        rgb[box] = sub
    print('  eyes recoloured:', len(eyes))
    return Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8), 'RGBA')

if __name__ == '__main__':
    # running: mirror back (faces left, opposite to Penny) and level her out
    run = Image.open(f'{OUT}/millie-wheel.png').transpose(Image.FLIP_LEFT_RIGHT)
    import sys
    ang = float(sys.argv[1]) if len(sys.argv) > 1 else 9
    w0, h0 = run.size
    run = run.rotate(ang, resample=Image.NEAREST, expand=True)
    bb = run.getbbox(); run = run.crop(bb)
    print('run size', run.size, 'from', (w0, h0))
    ruby_eyes(run).save(f'{OUT}/millie-wheel-new.png')
    for n in ('millie-coin', 'millie-peek'):
        print(n); ruby_eyes(Image.open(f'{OUT}/{n}.png')).save(f'{OUT}/{n}-new.png')
