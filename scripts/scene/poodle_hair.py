"""Poodle portrait (12 Dec): slimmer tail with less fluff, and slightly messier curly hair on the
head (small tufts on the head outline + faint curly texture). Reads/writes the Home background."""
import numpy as np, cv2
from PIL import Image
P = '/home/user/my-expenses/public/scene/home/home-bg.png'
a = np.array(Image.open(P).convert('RGB')).astype(np.float32)
src = a.copy()
L = src.mean(2); sat = (src.max(2) - src.min(2)) / np.maximum(src.max(2), 1)
dog = (L < 200) & (sat > 0.26)          # brown fur + dark outline (cream background is paler)

# ---- tail: squeeze each row towards its centre line, background healed by inpainting ----
TX0, TX1, TY0, TY1 = 1111, 1142, 160, 193
tail_old = np.zeros(L.shape, bool); tail_new = np.zeros(L.shape, bool)
bgref = np.median(src[150:158, 1118:1140].reshape(-1, 3), 0)
taild = (np.abs(src - bgref).sum(2) > 16)
taild[:, :1115] = False                     # frame's inner shadow is not tail
n, lab, st, _ = cv2.connectedComponentsWithStats(taild[TY0:TY1, TX0:TX1].astype(np.uint8), 8)
main = lab == lab[175 - TY0, 1127 - TX0]   # the component holding the tail
for y in range(TY0, TY1):
    xs = np.where(main[y - TY0])[0]
    if len(xs) < 3:
        continue
    l, r = xs.min(), xs.max(); c = (l + r) / 2; hw = (r - l) / 2 + 0.5
    t = (y - TY0) / (TY1 - TY0)
    f = 0.50 + 0.38 * t ** 2              # thin at the tip, near full width where it meets the back
    row = src[y, TX0:TX1]
    for x in range(TX1 - TX0):
        if abs(x - c) <= hw * f:
            sx = np.clip(c + (x - c) / f, 0, TX1 - TX0 - 1); i0 = int(np.floor(sx)); i1 = min(i0 + 1, TX1 - TX0 - 1); w = sx - i0
            a[y, TX0 + x] = (1 - w) * row[i0] + w * row[i1]
            tail_new[y, TX0 + x] = True
    tail_old[y, TX0 + l:TX0 + r + 1] = True
heal = (tail_old & ~tail_new).astype(np.uint8)
a8 = np.clip(a, 0, 255).astype(np.uint8)
hm = (cv2.dilate(heal, np.ones((3, 3), np.uint8)) > 0) & ~tail_new
a8 = cv2.inpaint(a8, hm.astype(np.uint8), 4, cv2.INPAINT_TELEA)
a = a8.astype(np.float32)

# ---- head: a few small tufts on the outline ----
OUT = np.array((92, 64, 42), np.float32)
def top_outline(x, y0=128, y1=175):
    col = src[y0:y1, x].mean(1)
    idx = np.where(col < 125)[0]
    return y0 + idx[0] if len(idx) else None
for x0 in [1160, 1176, 1193, 1209, 1224, 1238]:
    for x, k in [(x0, 1), (x0 + 1, 2), (x0 + 2, 1)]:
        yt = top_outline(x)
        if yt is None:
            continue
        fur = src[yt + 3, x]
        a[yt - k, x] = OUT
        for yy in range(yt - k + 1, yt + 1):
            a[yy, x] = fur

# ---- head: faint curly texture on the top of the head and the ears (face centre stays smooth) ----
rng = np.random.default_rng(11)
H0, H1, X0, X1 = 130, 215, 1146, 1258
noise = rng.normal(0, 1, (H1 - H0, X1 - X0)).astype(np.float32)
noise = cv2.GaussianBlur(noise, (0, 0), 0.9); noise /= noise.std()
reg = dog[H0:H1, X0:X1] & (L[H0:H1, X0:X1] > 105)      # fur, not the outline
yy, xx = np.mgrid[H0:H1, X0:X1]
face = ((xx - 1199) / 22.0) ** 2 + ((yy - 190) / 24.0) ** 2 < 1   # eyes, muzzle, mouth
reg &= ~face
head = ((xx - 1200) / 56.0) ** 2 + ((yy - 172) / 44.0) ** 2 < 1   # head and ears only, not the body
reg &= head
amt = 0.035
blk = a[H0:H1, X0:X1]
blk[reg] = np.clip(blk[reg] * (1 + amt * noise[reg])[:, None], 0, 255)
a[H0:H1, X0:X1] = blk
Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(P)
print('done')
