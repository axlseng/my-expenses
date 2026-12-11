"""Millie running: Penny's stretched-out running pose (from Charlotte's design) in Millie's colours,
facing left, with her ear-to-eye streak and ruby eyes."""
import numpy as np, cv2, sys
from PIL import Image
sys.path.insert(0, '/tmp/h2')
from streak import process, stats
from millie_fix import ruby_eyes
OUT = '/tmp/h2/out'

src = Image.open(f'{OUT}/penny-wheel.png').convert('RGBA')
a = np.array(src).astype(float)
rgb = a[..., :3]; al = a[..., 3] > 0
# 1) drop bits of the wheel that came along with the cut-out (interior brown, spokes, white speed line)
def near(c, tol):
    return np.abs(rgb - np.array(c)).sum(axis=2) < tol
junk = near((85, 70, 62), 30) | near((123, 79, 78), 34) | near((140, 95, 80), 26) | ((rgb.min(axis=2) > 235) & al)
core = (al & ~junk & (rgb.max(axis=2) >= 100)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(core, 8)
core = (lab == (1 + np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
core = cv2.morphologyEx(core, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
# her own outline: dark pixels hugging the body (the wheel floor below her is further away)
body = (cv2.dilate(core, np.ones((7, 7), np.uint8)) > 0) & al & ~junk
n, lab, st, _ = cv2.connectedComponentsWithStats(body.astype(np.uint8), 8)
body = lab == (1 + np.argmax(st[1:, cv2.CC_STAT_AREA]))
# fill pinholes
ff = np.pad(body.astype(np.uint8), 1).copy(); m2 = np.zeros((ff.shape[0] + 2, ff.shape[1] + 2), np.uint8)
cv2.floodFill(ff, m2, (0, 0), 2); body |= ff[1:-1, 1:-1] == 0
a[..., 3] = np.where(body, 255, 0)
# 2) grey-brown fur -> Millie's warm cream, keeping every shade
mx, sat, hue = stats(rgb)
pink = ((hue < 22) | (hue > 320)) & (sat > 0.12) & (mx > 110) & ((rgb[..., 0] - rgb[..., 1]) > 18)
stops_L = np.array([0, 38, 74, 122, 162, 200, 229, 255], float)
stops_C = np.array([(40, 26, 24), (66, 42, 36), (122, 92, 78), (196, 172, 148), (226, 208, 184), (240, 226, 205), (250, 242, 228), (255, 250, 240)], float)
L = mx
newc = np.stack([np.interp(L, stops_L, stops_C[:, i]) for i in range(3)], -1)
fur = body & ~pink
rgb[fur] = newc[fur]
im = Image.fromarray(np.dstack([rgb, a[..., 3]]).astype(np.uint8), 'RGBA')
im = im.crop(im.getbbox())
print('size', im.size)
im = im.transpose(Image.FLIP_LEFT_RIGHT)
im.save(f'{OUT}/millie-run-base.png')
# 3) her streak (from the visible ear down towards the eye) and ruby eyes
process('millie-run', im, manual=((86, 37), (57, 46), 8.0))
done = ruby_eyes(Image.open(f'{OUT}/millie-run.png'))
done.save(f'{OUT}/millie-wheel.png')
print('final', done.size)
