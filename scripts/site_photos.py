"""Grade the 2015-16 championship gallery photos into the site's green duotone for page headers.

Usage (needs Pillow + numpy, e.g. the pillow-test venv):
    python scripts/site_photos.py /path/to/photos            # folder holding knightschamps-N.jpg (600px)
    python scripts/site_photos.py ~/Desktop --set desktop    # the full-resolution picks saved 2026-12-17

Writes web/public/site-photos/<name>.jpg. Sources are only 600px wide, so pages show them at about
native size on one side of a band, never stretched edge to edge.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'web' / 'public' / 'site-photos'

# page -> source photo. 'champs': knightschamps-N.jpg from the 2015-16 gallery (600px);
# 'desktop': full-resolution crops picked from the NAS game folders, written at up to `width` px.
SETS = {
    'champs': {name: f'knightschamps-{n}.jpg' for name, n in {
        'honors': 121, 'about': 130}.items()},
    'desktop': {
        'schedule': 'DSC_0058.png', 'stats': '180741FC-DC6D-4A31-BE2C-E2CCDCCF3C34.png',
        'alumni': '68AAF7B0-199C-46ED-A68D-68B44E5D4CAB.png',
        'gallery': 'DSC_0174.png', 'news': '_EHC5546.png',
        'strip-1': '98B29593-2510-4D1F-BF1C-AA71268DAED8.png', 'strip-2': 'ACFE31BD-F1D3-4219-9397-01A63602FB0D.png',
        'strip-3': '866F5FEC-BD80-46FE-956C-1677E9D6469C.png', 'strip-4': 'A73F67C8-1B97-411D-99E1-5C75A1382072.png',
        # added 2026-12-18: game-page scoreboard, album page header, sign-in panel
        'game': '_EHC5498.png', 'album': '32F6457C-ED89-4D57-9880-858B00901D7D.png', 'signin': '6E8F18E2-F7C8-4945-9A02-72F433DE27A1.png',
        'strip-5': '715FCDAA-56E4-494E-822C-38C298CBAAC9.png', 'strip-6': '7CFC0E52-55D5-442D-85C5-CC1024B16490.png',
    },
    # added 2026-12-18 (bench shots): roster page header (was 9E459079 in 'desktop'); game-page availability band
    'bench': {'roster': 'bench.jpg', 'bench': 'bench2.jpg'},
    # added 2026-12-18: Hall of Fame header, an AI-generated trophy hall with the inductees' retired jerseys (#7, #11, #41);
    # source dir ~/Pictures/Knights Hockey/site
    'hof': {'hall-of-fame': 'hall-of-fame-generated.jpg'},
}
WIDTH = {'strip': 900, 'signin': 900, 'game': 2400}  # strip tiles are small; headers get up to 1600px (sharp at 2x on a ~700px band)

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


def main(src: str, which: str = 'champs') -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, file in SETS[which].items():
        img = Image.open(Path(src).expanduser() / file).convert('RGB')
        w = WIDTH.get(name.split('-')[0], 1600)
        if img.width > w:
            img = img.resize((w, round(img.height * w / img.width)), Image.LANCZOS)
        grade(img, sum(map(ord, name))).save(OUT / f'{name}.jpg', quality=82, optimize=True, progressive=True)
        print(name, img.size)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[3] if len(sys.argv) > 3 and sys.argv[2] == '--set' else 'champs')
