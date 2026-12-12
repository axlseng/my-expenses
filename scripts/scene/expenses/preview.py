import json, sys
from PIL import Image
B = json.load(open('/tmp/h3/out/boxes.json'))
P = '/home/user/my-expenses/public/scene/expenses/'
def comp(place, out):
    bg = Image.open('/tmp/h3/out/exp-bg.png').convert('RGBA')
    for who, toy in place.items():
        n = f'{who}-{toy}'; b = B[n]
        bg.alpha_composite(Image.open(P + n + '.png'), (int(round(b['x'])), int(round(b['y']))))
        f = {'bath': 'bath-front', 'jar': 'jar-front'}.get(toy)
        if f:
            fb = B[f]; bg.alpha_composite(Image.open(P + f + '.png'), (int(fb['x']), int(fb['y'])))
    bg.save(out)
comp({'millie': 'jar', 'penny': 'bath'}, '/tmp/shots/exp-prev-a.png')
comp({'millie': 'bath', 'penny': 'bowl'}, '/tmp/shots/exp-prev-b.png')
comp({'millie': 'bowl', 'penny': 'jar'}, '/tmp/shots/exp-prev-c.png')
