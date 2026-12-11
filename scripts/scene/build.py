"""Builds the Home scene pieces from Charlotte's design (banner = her phone mock-up, grid = her state sheet)."""
import math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter

B = np.array(Image.open('/tmp/h2/in/eaa47cb8-image.png').convert('RGB')).astype(np.int32)
OUT = '/tmp/h2/out'
Y0, Y1 = 58, 575                     # strip rows taken from the mock-up (status bar removed)
bg = B[:Y1].copy()

# ---- 1. wheel interior: replace with a drawn disk (same disk spins when someone runs)
WC, WR = (386, 346), 133
def interior(size_r=WR, angle=0.0):
    S = 4; n = (2 * size_r + 2) * S
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = n / 2
    d.ellipse([c - size_r * S, c - size_r * S, c + size_r * S, c + size_r * S], fill=(84, 69, 61, 255))
    # soft darker ring near the rim (depth)
    for i in range(14):
        r = (size_r - 14 + i) * S
        d.ellipse([c - r, c - r, c + r, c + r], outline=(84 - i * 2, 69 - i * 2, 61 - i * 2, 255), width=S)
    for k in range(8):
        a = angle + k * math.pi / 4
        x1, y1 = c + math.cos(a) * (size_r - 6) * S, c + math.sin(a) * (size_r - 6) * S
        d.line([c, c, x1, y1], fill=(92, 58, 58, 255), width=13 * S)
        d.line([c, c, x1, y1], fill=(128, 82, 80, 255), width=8 * S)
    d.ellipse([c - 24 * S, c - 24 * S, c + 24 * S, c + 24 * S], fill=(92, 58, 52, 255))
    d.ellipse([c - 20 * S, c - 20 * S, c + 20 * S, c + 20 * S], fill=(182, 122, 104, 255))
    d.ellipse([c - 12 * S, c - 14 * S, c + 2 * S, c - 4 * S], fill=(210, 156, 134, 255))
    d.ellipse([c - 6 * S, c - 6 * S, c + 6 * S, c + 6 * S], fill=(140, 90, 78, 255))
    im = im.resize((n // S, n // S), Image.LANCZOS)
    return im
disk = interior()
disk.save(f'{OUT}/wheel-spokes.png')
yy, xx = np.mgrid[0:bg.shape[0], 0:bg.shape[1]]
dimg = np.array(disk).astype(np.int32)
ox, oy = WC[0] - disk.width // 2, WC[1] - disk.height // 2
inside = (xx - WC[0]) ** 2 + (yy - WC[1]) ** 2 <= (WR - 1) ** 2
sub = dimg[np.clip(yy - oy, 0, disk.height - 1), np.clip(xx - ox, 0, disk.width - 1)]
bg[inside] = sub[inside][:, :3]

def inpaint_white(arr, box, thr=185, grow=3, color=None):
    x0, y0, x1, y1 = box
    m = np.zeros(arr.shape[:2], np.uint8)
    reg = arr[y0:y1, x0:x1]
    if color is None:
        sel = reg.min(axis=2) > thr
    else:
        sel = color(reg)
    m[y0:y1, x0:x1][sel] = 255
    m = cv2.dilate(m, np.ones((grow * 2 + 1, grow * 2 + 1), np.uint8))
    out = cv2.inpaint(arr.astype(np.uint8), m, 6, cv2.INPAINT_TELEA)
    return out.astype(np.int32), m

# ---- 2. motion lines beside the wheel (white strokes on the wall)
orig = bg.copy()
bg, m_left = inpaint_white(bg, (188, 198, 258, 270))
bg, m_right = inpaint_white(bg, (518, 383, 582, 458))

# ---- 3. hideout door: empty dark interior
DC, DR, DBOT = (779.5, 410), 80.5, 476
door = (((xx - DC[0]) ** 2 + (yy - DC[1]) ** 2 <= DR ** 2) | ((yy >= DC[1]) & (xx >= DC[0] - DR) & (xx <= DC[0] + DR))) & (yy <= DBOT)
shade = np.clip((yy - 330) / 150.0, 0, 1)[..., None]
dark = np.array([54, 41, 34]) * (1 - 0.25 * shade)
bg[door] = dark[door].astype(np.int32)
# the base board under the old paws: copy each row from just right of the door
for y in range(DBOT + 1, 494):
    bg[y, 694:868] = B[y, 882]
# ---- 4. Millie with the coin: rebuild the wall, the bedding and the shelf edge
# her excited lines first, so the wall beside her is clean for reference
bg, _ = inpaint_white(bg, (1180, 236, 1266, 332), color=lambda r: (r[..., 0] > 120) & (r[..., 0] - r[..., 2] > 40))
W = bg.copy()
X0, X1 = 996, 1200
band = W[226:262, X0:X1].mean(axis=0)
bandL = W[226:262, 991:996].mean(axis=(0, 1)); bandR = W[226:262, 1204:1212].mean(axis=(0, 1))
t = np.linspace(0, 1, X1 - X0)[:, None]
for y in range(262, 497):
    yy_ = min(y, 445)
    L = W[yy_, 991:996].mean(axis=0) - bandL
    R = W[yy_, 1204:1212].mean(axis=0) - bandR
    bg[y, X0:X1] = np.clip(band + L * (1 - t) + R * t, 0, 255)
# one cluster of wood chips (copied from beside the hideout)
patch = B[448:500, 945:1012]
pm = patch.max(axis=2) > 110
pm = cv2.dilate(pm.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool) & (patch.max(axis=2) > 60)
dst = bg[448:500, 1122:1189]
dst[pm] = patch[pm]
bg[448:500, 1122:1189] = dst
# shelf top/front left of the cloth: rows copied from x=990; cloth: copied 95 px to the right
for y in range(490, 516):
    bg[y, X0:1084] = B[y, 990]
    bg[y, 1084:X1] = B[y, 1084 + 100:X1 + 100]
Image.fromarray(bg[Y0:Y1].astype(np.uint8)).save(f'{OUT}/home-bg.png')
# cloth hanging over the card (below the strip)
cl = B[Y1:632, 1090:1300]
alpha = ((cl.max(axis=2) > 115) & ~((abs(cl[..., 0] - cl[..., 1]) < 8) & (abs(cl[..., 1] - cl[..., 2]) < 8) & (cl.max(axis=2) < 140))).astype(np.uint8) * 255
alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
Image.fromarray(np.dstack([cl, alpha]).astype(np.uint8), 'RGBA').save(f'{OUT}/home-cloth.png')
print('cloth box', 1090, Y1, 1300, 632)

# ---- motion lines as overlays
def lines_png(box, mask, name):
    x0, y0, x1, y1 = box
    a = np.zeros((y1 - y0, x1 - x0), np.uint8)
    reg = orig[y0:y1, x0:x1]
    a[reg.min(axis=2) > 150] = 255
    Image.fromarray(np.dstack([reg, a]).astype(np.uint8), 'RGBA').save(f'{OUT}/{name}.png')
lines_png((188, 198, 258, 270), m_left, 'wheel-lines-left')
lines_png((518, 383, 582, 458), m_right, 'wheel-lines-right')
x0, y0, x1, y1 = 1186, 240, 1262, 328
reg = B[y0:y1, x0:x1]; a = (((reg[..., 0] > 170) & (reg[..., 2] < 150)) * 255).astype(np.uint8)
Image.fromarray(np.dstack([reg, a]).astype(np.uint8), 'RGBA').save(f'{OUT}/coin-lines.png')
print('done')
