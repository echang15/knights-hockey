"""Build the Gallery page's faint photo-collage background.

    ~/Documents/code/pillow-test/.venv/bin/python scripts/gallery_collage.py ~/Desktop

Tiles the Highlights photos (and the bench shots) in a grid, grades them in the site's green (site_photos.grade),
then fades them into the page grey so text on top stays readable. Writes web/public/site-photos/gallery-collage.jpg.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent))
from site_photos import OUT, grade  # noqa: E402

PHOTOS = ['krepol.jpg', 'shane.jpg', 'jefftagle.png', 'tomhall.jpg', 'danbricker.jpg', 'shane2.jpg', 'krepol2.jpg',
          'tagle2.png', 'DSC_9702 608714E0.png', 'phildakin.jpg', 'mulry.jpg', 'shane3.jpg', 'ryan1.jpg', 'bench.jpg', 'bench2.jpg']
COLS, ROWS, TW, TH, GAP = 6, 4, 420, 315, 8
PAGE = np.array([0xec, 0xef, 0xf0], np.float32)  # arena.css body background
STRENGTH = 0.16  # how much of the photos shows through; the rest is page grey


def tile(img: Image.Image) -> Image.Image:
    """Cover-crop to the tile, keeping the upper-middle (faces) in frame."""
    return ImageOps.fit(img, (TW, TH), Image.LANCZOS, centering=(0.5, 0.35))


def main(src: str) -> None:
    imgs = [ImageOps.exif_transpose(Image.open(Path(src).expanduser() / f)).convert('RGB') for f in PHOTOS]
    w, h = COLS * TW + (COLS + 1) * GAP, ROWS * TH + (ROWS + 1) * GAP
    sheet = Image.new('RGB', (w, h), tuple(int(c) for c in PAGE))
    order = [(i * 7) % len(imgs) for i in range(COLS * ROWS)]  # spread repeats apart
    for k, n in enumerate(order):
        r, c = divmod(k, COLS)
        sheet.paste(grade(tile(imgs[n]), k), (GAP + c * (TW + GAP), GAP + r * (TH + GAP)))
    faint = PAGE * (1 - STRENGTH) + np.asarray(sheet, np.float32) * STRENGTH
    out = OUT / 'gallery-collage.jpg'
    Image.fromarray(np.clip(faint, 0, 255).astype(np.uint8)).save(out, quality=80, optimize=True, progressive=True)
    print(out, (w, h), out.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main(sys.argv[1])
