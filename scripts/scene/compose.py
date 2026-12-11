import json, numpy as np
from PIL import Image
OUT = '/tmp/h2/out'; Y0 = 58
M = json.load(open(f'{OUT}/meta.json'))
def frame(st, angle=0):
    bg = Image.open(f'{OUT}/home-bg.png').convert('RGBA')
    if 'wheel' in st.values():
        d = Image.open(f'{OUT}/wheel-spokes.png').rotate(-angle, resample=Image.BICUBIC)
        bg.alpha_composite(d, (386 - d.width // 2, 346 - Y0 - d.height // 2))
        # rim covers the disk edge: reuse bg outside r=131
        base = Image.open(f'{OUT}/home-bg.png').convert('RGBA'); a = np.array(base)
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        a[..., 3] = np.where((xx - 386) ** 2 + (yy - (346 - Y0)) ** 2 > 131 ** 2, 255, 0)
        bg.alpha_composite(Image.fromarray(a))
        for n, (x, y) in (('wheel-lines-left', (188, 198)), ('wheel-lines-right', (518, 383))):
            bg.alpha_composite(Image.open(f'{OUT}/{n}.png'), (x, y - Y0))
    if 'coin' not in st.values():
        m = M['coin-idle']; bg.alpha_composite(Image.open(f'{OUT}/coin-idle.png'), (round(m['x']), round(m['y']) - Y0))
    for who, toy in st.items():
        name = f'{who}-{toy}'
        m = M[name]; sp = Image.open(f'{OUT}/{name}.png')
        if toy == 'peek':   # clip to the door
            a = np.array(sp); yy, xx = np.mgrid[0:sp.height, 0:sp.width]
            X, Y = xx + m['x'], yy + m['y']
            door = (((X - 779.5) ** 2 + (Y - 410) ** 2 <= 80 ** 2) | ((Y >= 410) & (X >= 699) & (X <= 860)))
            a[..., 3] = np.where(door, a[..., 3], 0); sp = Image.fromarray(a)
        bg.alpha_composite(sp, (round(m['x']), round(m['y']) - Y0))
        if toy == 'coin':
            ln = Image.open(f'{OUT}/coin-lines.png')
            dy = 0 if who == 'millie' else 50
            bg.alpha_composite(ln, (1186 if who == 'millie' else 1175, 240 - Y0 + dy))
    return bg
states = [{}, {'millie': 'wheel', 'penny': 'coin'}, {'penny': 'wheel', 'millie': 'peek'}, {'millie': 'coin', 'penny': 'peek'}]
ims = [frame(s) for s in states]
w, h = ims[0].size
c = Image.new('RGB', (w, 4 * h + 30), 'white')
for i, im in enumerate(ims): c.paste(im.convert('RGB'), (0, i * (h + 10)))
c.resize((w // 2, (4 * h + 30) // 2)).save('/tmp/h2/states.png')
