"""Poodle portrait: a slightly shorter forehead (Charlotte, 12 Dec). Squeezes the rows from the
top of the head down to just above the eyes; the picture's cream background fills in above."""
import numpy as np, cv2, sys
from PIL import Image
P = '/home/user/my-expenses/public/scene/home/home-bg.png'
F = float(sys.argv[1]) if len(sys.argv) > 1 else 0.82
a = np.array(Image.open(P).convert('RGB')).astype(np.float32)
X0, X1 = 1143, 1257            # head columns (tail and frame left alone)
TOP, HEAD, EYE = 128, 133, 170  # picture top (inside frame), head top, just above the eyes
newtop = EYE - (EYE - HEAD) * F
ys = np.arange(TOP, EYE, dtype=np.float32)
# above the squeezed head: rows above the head stay as they were; the gap is the cream row just above the head
src = np.where(ys >= newtop, EYE - (EYE - ys) / F, np.where(ys < HEAD, ys, HEAD - 1))
mapy = np.repeat(src[:, None], X1 - X0, 1).astype(np.float32)
mapx = np.tile(np.arange(X0, X1, dtype=np.float32), (len(ys), 1))
out = cv2.remap(a, mapx, mapy, cv2.INTER_LINEAR)
gap = (ys >= HEAD) & (ys < newtop)
out[gap] = cv2.blur(out[gap], (9, 1))   # the copied cream row, smoothed so it shows no stripes
a[TOP:EYE, X0:X1] = out
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(P)
print('head top moved down by', round(newtop - HEAD, 1), 'px')
