"""Generates the placeholder app icons into public/. Run: python3 scripts/make-icons.py"""
import sys
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
OUT = sys.argv[1] if len(sys.argv) > 1 else 'public'

def make(size, pad_ratio=0.0):
    s = 1024
    img = Image.new('RGB', (s, s), '#111111')
    d = ImageDraw.Draw(img)
    r = int(s * (0.34 - pad_ratio))
    c = s // 2
    d.ellipse([c - r, c - r, c + r, c + r], fill='#51836D')
    inner = int(r * 0.86)
    d.ellipse([c - inner, c - inner, c + inner, c + inner], outline='#87BFA7', width=int(s * 0.012))
    font = ImageFont.truetype(FONT, int(r * 0.82))
    d.text((c, c + int(r * 0.02)), 'S$', font=font, fill='#F2F2F2', anchor='mm')
    return img.resize((size, size), Image.LANCZOS)

make(192).save(f'{OUT}/icon-192.png')
make(512).save(f'{OUT}/icon-512.png')
make(512, pad_ratio=0.06).save(f'{OUT}/icon-maskable-512.png')
make(180).save(f'{OUT}/apple-touch-icon.png')
make(64).save(f'{OUT}/favicon.png')
print('icons written')
