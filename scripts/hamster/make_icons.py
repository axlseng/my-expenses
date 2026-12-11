"""Builds the app icons (Version 1 on baby pink) and the four in-app hamster sprites.
Run from the repo root:  python3 scripts/hamster/make_icons.py
"""
import os, runpy
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HERE, '..', '..', 'public')
CROP = (8, 5, 52, 56)          # union of all four versions (cheeks get wider), native pixels
SPRITE_SCALE = 4               # shown at 3/4 of this in CSS, so 4 device pixels per art pixel at 3x

def load(version):
    os.environ['V'] = str(version)
    return runpy.run_path(os.path.join(HERE, 'draw_hamster.py'))

def icon(mod, size, bg='pink'):
    N = mod['N']; tmp = '/tmp/_hamster_icon.png'
    mod['render'](bg, tmp, size=N * 16)
    big = Image.open(tmp).convert('RGB')
    if (N * 16) % size == 0 or size % N == 0:
        return big.resize((size, size), Image.NEAREST)
    return big.resize((size, size), Image.BOX)

def maskable(mod, size=512, bg='pink'):
    # keep the hamster inside the central safe zone (80% circle)
    N = mod['N']; tmp = '/tmp/_hamster_icon.png'
    mod['render'](bg, tmp, size=N * 16)
    full = Image.open(tmp).convert('RGB')
    canvas = full.resize((size, size), Image.BOX)
    spr = mod['sprite']().crop(CROP)
    k = 7
    spr = spr.resize((spr.width * k, spr.height * k), Image.NEAREST)
    bgc = full.crop((0, 0, 16, 16)).resize((1, 1)).getpixel((0, 0))
    canvas = Image.new('RGB', (size, size), bgc)
    canvas.paste(spr, ((size - spr.width) // 2, (size - spr.height) // 2 + 4), spr)
    return canvas

v1 = load(1)
icon(v1, 180).save(os.path.join(PUBLIC, 'apple-touch-icon.png'))
icon(v1, 192).save(os.path.join(PUBLIC, 'icon-192.png'))
icon(v1, 512).save(os.path.join(PUBLIC, 'icon-512.png'))
icon(v1, 64).save(os.path.join(PUBLIC, 'favicon.png'))
maskable(v1).save(os.path.join(PUBLIC, 'icon-maskable-512.png'))
os.makedirs(os.path.join(PUBLIC, 'hamster'), exist_ok=True)
for v in (1, 2, 3, 4):
    mod = v1 if v == 1 else load(v)
    spr = mod['sprite']().crop(CROP)
    spr.resize((spr.width * SPRITE_SCALE, spr.height * SPRITE_SCALE), Image.NEAREST).save(
        os.path.join(PUBLIC, 'hamster', f'hamster-{v}.png'), optimize=True)
print('icons and sprites written')
