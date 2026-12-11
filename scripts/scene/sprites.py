import numpy as np, cv2, json
from PIL import Image, ImageDraw
from rembg import remove, new_session
OUT = '/tmp/h2/out'
B = Image.open('/tmp/h2/in/eaa47cb8-image.png').convert('RGB')
G = Image.open('/tmp/h2/in/f64283af-image.png').convert('RGB')
S = {m: new_session(m) for m in ('u2net', 'isnet-general-use')}
GS = 1.9   # sheet -> mock-up scale

def clean(im, keep_small=0):
    a = np.array(im)
    m = (a[..., 3] > 100).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 1:
        big = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        keep = lab == big
        if keep_small:
            for i in range(1, n):
                if stats[i, cv2.CC_STAT_AREA] >= keep_small: keep |= lab == i
        a[..., 3] = np.where(keep, a[..., 3], 0)
    a[..., 3] = np.where(a[..., 3] > 100, 255, 0)      # crisp pixel-art edges
    im = Image.fromarray(a, 'RGBA')
    return im, im.getbbox()

meta = {}
def save(name, im, x, y, scale=1.0):
    """x, y = where the top-left of the (uncropped) source lands in mock-up pixels."""
    im, bb = clean(im, keep_small=meta.get('_ks', 0))
    im = im.crop(bb)
    if scale != 1.0:
        im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
        a = np.array(im); a[..., 3] = np.where(a[..., 3] > 128, 255, 0); im = Image.fromarray(a, 'RGBA')
    im.save(f'{OUT}/{name}.png')
    meta[name] = {'x': x + bb[0] * scale, 'y': y + bb[1] * scale, 'w': im.width, 'h': im.height}
    return meta[name]

def cut(src, box, model):
    return remove(src.crop(box), session=S[model])

# Millie holding the coin: exactly where she stands in the design
save('millie-coin', cut(B, (1005, 265, 1205, 505), 'isnet-general-use'), 1005, 265)
# Penny running: exactly where she runs in the design
save('penny-wheel', cut(B, (255, 320, 485, 480), 'isnet-general-use'), 255, 320)
# from the state sheet (scaled up to the mock-up size); positions set below
pc = save('penny-coin', cut(G, (985, 730, 1110, 840), 'isnet-general-use'), 0, 0, 1.75)
mw = save('millie-wheel', cut(G, (660, 540, 805, 650), 'isnet-general-use'), 0, 0, GS)
pp = save('penny-peek', cut(G, (1015, 915, 1125, 1020), 'u2net'), 0, 0, GS)
meta['_ks'] = 25
ci = save('coin-idle', cut(G, (345, 740, 460, 840), 'u2net'), 0, 0, 1.55)
meta['_ks'] = 0

# Millie peeking: her pixels inside the door (the door interior is a flat dark brown)
x0, y0, x1, y1 = 690, 330, 870, 494
reg = np.array(B.crop((x0, y0, x1, y1))).astype(int)
dist = np.abs(reg - np.array([52, 40, 33])).sum(axis=2)
a = ((dist > 70) * 255).astype(np.uint8)
yy, xx = np.mgrid[y0:y1, x0:x1]
door = (((xx - 779.5) ** 2 + (yy - 410) ** 2 <= 79 ** 2) | ((yy >= 410) & (xx >= 701) & (xx <= 858)))
a[~door] = 0
a[(yy >= 466) & (xx >= 712) & (xx <= 850) & (dist > 70)] = 255        # paws over the board
mp = Image.fromarray(np.dstack([reg, a]).astype(np.uint8), 'RGBA')
save('millie-peek', mp, x0, y0)

# placements in mock-up pixels (bottom-centred on each toy)
def place(name, cx, bottom):
    m = meta[name]; m['x'] = cx - m['w'] / 2; m['y'] = bottom - m['h']
place('penny-coin', 1104, 503)
place('coin-idle', 1100, 505)
place('millie-wheel', 380, 474)
place('penny-peek', 779, 492)

# heart (pixel style)
rows = ['.oo.oo.', 'oRRoRRo', 'oRWRRRo', 'oRRRRRo', '.oRRRo.', '..oRo..', '...o...']
col = {'o': (90, 30, 40, 255), 'R': (240, 96, 120, 255), 'W': (255, 214, 222, 255)}
h = Image.new('RGBA', (7, 7), (0, 0, 0, 0))
for j, r in enumerate(rows):
    for i, c in enumerate(r):
        if c in col: h.putpixel((i, j), col[c])
h.resize((42, 42), Image.NEAREST).save(f'{OUT}/heart.png')
json.dump({k: v for k, v in meta.items() if not k.startswith('_')}, open(f'{OUT}/meta.json', 'w'), indent=1)
print(json.dumps({k: v for k, v in meta.items() if not k.startswith('_')}, indent=0))
