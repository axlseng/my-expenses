"""App icons from Charlotte's drawing of Penny, her poodle and Millie (20 Dec).
Run from the repo root:  python3 scripts/icon/make_icons.py <path to her picture>
Her picture is 1080x1350; the three of them sit in x 185-875, y 439-913 (centre 530, 676).
Plain icons: a square around them with a little paper showing. Maskable (Android): bigger square so
they fit inside the central safe circle. The signature corner is never in the crop."""
import os, sys
from PIL import Image
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')
src = Image.open(sys.argv[1]).convert('RGB')
CX, CY = 530, 676
def square(side):
    h = side // 2
    return src.crop((CX - h, CY - h, CX + h, CY + h))
plain, mask = square(780), square(1048)
for name, size, im in [('apple-touch-icon.png', 180, plain), ('icon-192.png', 192, plain), ('icon-512.png', 512, plain),
                       ('favicon.png', 64, plain), ('icon-maskable-512.png', 512, mask)]:
    im.resize((size, size), Image.LANCZOS).save(os.path.join(PUBLIC, name), optimize=True)
print('icons written')
