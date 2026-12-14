# Builds the judge's-eye contact sheet (cover fitted in 768x480, the other shots in a row beneath) and 300 px previews.
# Usage: python tools/contact-sheet.py <screenshots dir> <out png> [preview dir]
import sys
from pathlib import Path

from PIL import Image

shots_dir = Path(sys.argv[1])
out_png = Path(sys.argv[2])
preview_dir = Path(sys.argv[3]) if len(sys.argv) > 3 else None

shots = sorted(p for p in shots_dir.iterdir() if p.suffix.lower() in ('.jpg', '.jpeg', '.png', '.webp'))
cover = Image.open(shots[0]).convert('RGB')
cover.thumbnail((768, 480), Image.LANCZOS)

rest = []
for p in shots[1:]:
    im = Image.open(p).convert('RGB')
    im.thumbnail((250, 250), Image.LANCZOS)
    rest.append(im)

gap = 6
row_h = max((im.height for im in rest), default=0)
width = max(cover.width, sum(im.width for im in rest) + gap * max(0, len(rest) - 1))
sheet = Image.new('RGB', (width, cover.height + (gap + row_h if rest else 0)), (24, 20, 22))
sheet.paste(cover, ((width - cover.width) // 2, 0))
x = (width - (sum(im.width for im in rest) + gap * max(0, len(rest) - 1))) // 2
for im in rest:
    sheet.paste(im, (x, cover.height + gap))
    x += im.width + gap
sheet.save(out_png)
print(f'{out_png}  {sheet.width}x{sheet.height}')

if preview_dir:
    preview_dir.mkdir(parents=True, exist_ok=True)
    for p in shots:
        im = Image.open(p).convert('RGB')
        im.thumbnail((300, 300), Image.LANCZOS)
        im.save(preview_dir / f'{p.stem}-300.png')
    print(f'300 px previews in {preview_dir}')
