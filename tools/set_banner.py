#!/usr/bin/env python3
"""Sets the wide photo at the top of the home page.

    python3 tools/set_banner.py PHOTO [--focus "50% 40%"]

The focus is the part that stays in view when the window is a different shape from the photo. Hidden data in the photo is left out. Needs Pillow."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageOps

CONTENT = Path(__file__).resolve().parent.parent / "content"
ask = argparse.ArgumentParser()
ask.add_argument("photo", type=Path)
ask.add_argument("--focus", default="50% 40%")
args = ask.parse_args()

out = CONTENT / "files/home"
out.mkdir(parents=True, exist_ok=True)
im = ImageOps.exif_transpose(Image.open(args.photo))
profile = im.info.get("icc_profile")
im = im.convert("RGB")
for width in (3840, 1920, 1000):
    copy = im.resize((width, round(im.height * width / im.width)), Image.Resampling.LANCZOS)
    copy.info.clear()
    copy.save(out / f"banner-{width}.jpg", quality=86, progressive=True, optimize=True, **({"icc_profile": profile} if profile else {}))
    if width == 3840:
        size = copy.size
(CONTENT / "banner.json").write_text(json.dumps({"size": size, "focus": args.focus}) + "\n")
print(size)
