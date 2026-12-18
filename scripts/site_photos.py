"""Grade the 2015-16 championship gallery photos into the site's green duotone for page headers.

Usage (needs Pillow + numpy, e.g. the pillow-test venv):
    python scripts/site_photos.py /path/to/photos   # folder holding knightschamps-N.jpg

Writes web/public/site-photos/<name>.jpg. Sources are only 600px wide, so pages show them at about
native size on one side of a band, never stretched edge to edge.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'web' / 'public' / 'site-photos'

# page -> source photo number (knightschamps-N.jpg)
PICKS = {
    'home': 104, 'schedule': 14, 'stats': 72, 'roster': 18, 'alumni': 94, 'hall-of-fame': 110,
    'honors': 121, 'about': 130, 'gallery': 33, 'news': 5,
    'strip-1': 4, 'strip-2': 20, 'strip-3': 32, 'strip-4': 53, 'strip-5': 88, 'strip-6': 90,
}

# Site palette (web/src/styles.css): --brand-xdk, --brand, ice highlight
SHADOW = np.array([0x03, 0x20, 0x0f], np.float32) / 255
MID = np.array([0x0c, 0x52, 0x30], np.float32) / 255
HIGH = np.array([0xe4, 0xf1, 0xe8], np.float32) / 255
KEEP_COLOR = 0.35  # how much of the original colour survives (jerseys stay green, skin stays warm)


def grade(img: Image.Image, seed: int) -> Image.Image:
    rgb = np.asarray(img.convert('RGB'), np.float32) / 255
    lum = (rgb @ np.array([0.299, 0.587, 0.114], np.float32))[..., None]
    lum = np.clip((lum - 0.5) * 1.3 + 0.5, 0, 1)  # contrast
    # three-stop duotone: shadow -> mid at 0.45 -> highlight
    lo = np.clip(lum / 0.45, 0, 1); hi = np.clip((lum - 0.45) / 0.55, 0, 1)
    tone = np.where(lum < 0.45, SHADOW + (MID - SHADOW) * lo, MID + (HIGH - MID) * hi)
    out = tone * (1 - KEEP_COLOR) + rgb * KEEP_COLOR
    out += np.random.default_rng(seed).normal(0, 0.018, lum.shape).astype(np.float32)  # film grain hides softness
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))


def main(src: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, n in PICKS.items():
        img = Image.open(Path(src) / f'knightschamps-{n}.jpg')
        grade(img, n).save(OUT / f'{name}.jpg', quality=84, optimize=True, progressive=True)
        print(name, img.size)


if __name__ == '__main__':
    main(sys.argv[1])
