#!/usr/bin/env python3
"""Puts photos on the site. Newest first: by Flickr's own numbers for photos downloaded there, else by the date taken.

    python3 tools/add_photos.py FOLDER [--hero NAME] [--strip NAME,NAME,NAME]

Makes a large and a small copy of every JPG in FOLDER without location, camera or any other hidden data, and writes content/photos.json.
The color profile stays, because it is what makes the colors right. Needs Pillow."""
import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path

from PIL import Image, ImageOps

CONTENT = Path(__file__).resolve().parent.parent / "content"
OUT = CONTENT / "files/photos"
STREAM = "https://www.flickr.com/photos/202084889@N02/"


def bare(data):
    """A JPG without the notes in it (camera, place, software), picture untouched. Its color profile and how to decode it stay."""
    out, at = [data[:2]], 2
    while data[at + 1] != 0xDA:
        size = 2 + int.from_bytes(data[at + 2:at + 4])
        kind, part = data[at + 1], data[at:at + size]
        if not (0xE1 <= kind <= 0xEF or kind == 0xFE) or part[4:16] == b"ICC_PROFILE\0" or kind == 0xEE:
            out.append(part)
        at += size
    end = data.rfind(b"\xff\xd9") + 2
    return b"".join(out) + data[at:end]


ask = argparse.ArgumentParser()
ask.add_argument("folder", type=Path)
ask.add_argument("--hero", default="")
ask.add_argument("--strip", default="")
args = ask.parse_args()

shutil.rmtree(OUT, ignore_errors=True)
OUT.mkdir(parents=True)
photos = []
for path in sorted(p for p in args.folder.iterdir() if p.suffix.lower() in (".jpg", ".jpeg")):
    im = Image.open(path)
    taken = str(im.getexif().get_ifd(0x8769).get(0x9003, ""))
    im = ImageOps.exif_transpose(im).convert("RGB")
    profile = im.info.get("icc_profile")
    keep = {"icc_profile": profile} if profile else {}
    number = (re.match(r"(\d{9,})_", path.name) or [None, ""])[1]        # files downloaded from Flickr begin with the photo's number
    name = hashlib.sha256(path.read_bytes()).hexdigest()[:10]
    for edge, ending, quality in ((3000, "", 90), (1000, "-1000", 86)):
        copy = im.copy()
        copy.thumbnail((edge, edge), Image.Resampling.LANCZOS)
        copy.info.clear()
        if not ending and copy.size == Image.open(path).size and Image.open(path).getexif().get(0x112, 1) == 1:
            (OUT / f"{name}.jpg").write_bytes(bare(path.read_bytes()))        # already the right size: not one pixel is saved again
            size = copy.size
            continue
        copy.save(OUT / f"{name}{ending}.jpg", quality=quality, subsampling=0 if quality > 88 else 2, optimize=True, progressive=True, **keep)
        if not ending:
            size = copy.size
    photos.append({"id": name, "file": path.stem, "title": "", "size": size, "taken": taken, "flickr": number, "url": f"{STREAM}{number}/" if number else STREAM, "hero": bool(args.hero) and path.name.startswith(args.hero), "strip": any(n and path.name.startswith(n) for n in args.strip.split(","))})
photos.sort(key=lambda p: (p["flickr"], p["taken"]), reverse=True)
if not any(p["hero"] for p in photos):
    max(photos, key=lambda p: p["size"][0] / p["size"][1])["hero"] = True
if not any(p["strip"] for p in photos):
    for p in [p for p in photos if not p["hero"]][:4]:
        p["strip"] = True
(CONTENT / "photos.json").write_text(json.dumps(photos, indent=1) + "\n")
print(len(photos), "photos")
