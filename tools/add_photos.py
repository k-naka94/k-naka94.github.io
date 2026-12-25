#!/usr/bin/env python3
"""Puts photos on the site. Newest first, by the date each was taken.

    python3 tools/add_photos.py FOLDER [--hero NAME] [--strip NAME,NAME,NAME]

Makes a large and a small copy of every JPG in FOLDER without location, camera or any other hidden data, and writes content/photos.json.
The color profile stays, because it is what makes the colors right. Needs Pillow."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image, ImageOps

CONTENT = Path(__file__).resolve().parent.parent / "content"
OUT = CONTENT / "files/photos"
STREAM = "https://www.flickr.com/photos/202084889@N02/"

ask = argparse.ArgumentParser()
ask.add_argument("folder", type=Path)
ask.add_argument("--hero", default="")
ask.add_argument("--strip", default="")
ask.add_argument("--links", type=Path, help="a JSON file of {file name without ending: Flickr page}")
args = ask.parse_args()
links = json.loads(args.links.read_text()) if args.links else {}

shutil.rmtree(OUT, ignore_errors=True)
OUT.mkdir(parents=True)
photos = []
for path in sorted(p for p in args.folder.iterdir() if p.suffix.lower() in (".jpg", ".jpeg")):
    im = Image.open(path)
    taken = str(im.getexif().get_ifd(0x8769).get(0x9003, ""))
    im = ImageOps.exif_transpose(im).convert("RGB")
    profile = im.info.get("icc_profile")
    keep = {"icc_profile": profile} if profile else {}
    name = hashlib.sha256(path.read_bytes()).hexdigest()[:10]
    for edge, ending, quality in ((3000, "", 90), (1000, "-1000", 86)):
        copy = im.copy()
        copy.thumbnail((edge, edge), Image.Resampling.LANCZOS)
        copy.info.clear()
        copy.save(OUT / f"{name}{ending}.jpg", quality=quality, subsampling=0 if quality > 88 else 2, optimize=True, progressive=True, **keep)
        if not ending:
            size = copy.size
    photos.append({"id": name, "file": path.stem, "title": "", "size": size, "taken": taken, "url": links.get(path.stem, STREAM), "hero": path.stem == args.hero, "strip": path.stem in args.strip.split(",")})
photos.sort(key=lambda p: p["taken"], reverse=True)
if not any(p["hero"] for p in photos):
    max(photos, key=lambda p: p["size"][0] / p["size"][1])["hero"] = True
if not any(p["strip"] for p in photos):
    for p in [p for p in photos if not p["hero"]][:4]:
        p["strip"] = True
(CONTENT / "photos.json").write_text(json.dumps(photos, indent=1) + "\n")
print(len(photos), "photos")
