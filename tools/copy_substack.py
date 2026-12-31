#!/usr/bin/env python3
"""Copies the public Substack posts into content/. Run it again after writing a new post, then run build.py.

    python3 tools/copy_substack.py            the posts that are not here yet
    python3 tools/copy_substack.py --again    all of them, for changes made on Substack, except posts marked "edited"

Substack's own buttons, forms and tracking are left behind: only the writing, its links and its pictures come along.
Needs Pillow. Pictures already here are not fetched again."""
import hashlib
import html
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

from PIL import Image, ImageOps

HOME = "https://nelsonoftheshire.substack.com"
CONTENT = Path(__file__).resolve().parent.parent / "content"
FILES = CONTENT / "files/blog"
KEEP = set("p h1 h2 h3 h4 a strong em ul ol li blockquote hr pre code br figure figcaption img".split())
EMPTY = {"hr", "br", "img", "input", "source", "path", "line", "polyline"}
LEAVE = re.compile(r"subscription-widget|image-link-expand|button-wrapper|pencraft|preamble")
VIDEOS = json.loads((CONTENT / "videos.json").read_text())


def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
        return r.read()


def original(url):
    """The picture as it was uploaded. Substack's resizer has that address at its end."""
    inner = url.rsplit("/https%3A", 1)
    return urllib.parse.unquote("https%3A" + inner[1]) if len(inner) == 2 else url


def picture(url):
    """Saves a picture for the web, without anything a camera wrote into it. Returns its name and size."""
    given, url = url, original(url)
    if "bucketeer-" in url:        # where older posts keep theirs: only Substack's own picture server may open it
        source = given if given != url else "https://substackcdn.com/image/fetch/f_jpg,q_auto:best/" + urllib.parse.quote(url, safe="")
    else:
        source = url
    name = hashlib.sha256(url.encode()).hexdigest()[:12] + ".webp"
    path = FILES / name
    if not path.exists():
        time.sleep(.5)
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(fetch(source))))
        if getattr(im, "n_frames", 1) > 1:
            print("  only the first frame of", url)
        profile = im.info.get("icc_profile")
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
        im.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
        im.info.clear()
        path.parent.mkdir(parents=True, exist_ok=True)
        im.save(path, quality=88, method=6, **({"icc_profile": profile} if profile else {}))
    with Image.open(path) as im:
        return name, im.size


def tidy(url):
    """A link without the labels other sites add to follow people around."""
    parts = urllib.parse.urlsplit(url)
    keep = [q for q in parts.query.split("&") if not re.match(r"(utm_\w+|fbclid|gclid|igsh|igshid|mc_eid)=", q)]
    return urllib.parse.urlunsplit(parts._replace(query="&".join(keep)))


class Post(HTMLParser):
    def __init__(self, body, here):
        super().__init__(convert_charrefs=True)
        self.out, self.skip, self.open, self.here = [], 0, [], here
        ranks = sorted(set(re.findall(r"<(h[1-4])\b", body)))
        self.ranks = {tag: f"h{min(i + 2, 4)}" for i, tag in enumerate(ranks)}
        self.feed(body)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.skip or LEAVE.search(a.get("class") or "") or tag in ("button", "svg", "form", "script", "style"):
            self.skip += tag not in EMPTY
            return
        if tag == "iframe":
            m = re.search(r"youtube(?:-nocookie)?\.com/embed/([\w-]+)", a.get("src") or "")
            if m:
                self.out.append(f'<p class="video"><a href="https://www.youtube.com/watch?v={m[1]}"><span>{html.escape(VIDEOS.get(m[1], "Video"))}</span> Watch on YouTube</a></p>')
            else:
                print("  left out", a.get("src"))
        if tag == "img":
            try:
                name, (w, h) = picture(a["src"])
            except OSError as x:
                print("  MISSING", x, original(a["src"]))
                return
            alt = a.get("alt") or ""
            alt = "" if re.match(r"https?://", alt) else alt        # an address isn't a description, and can say where a picture was saved from
            self.out.append(f'<img src="/blog/{name}" width="{w}" height="{h}" alt="{html.escape(alt)}" loading="lazy" decoding="async">')
        elif tag == "a":
            href = a.get("href") or ""
            own = re.match(r"https://(?:nelsonoftheshire\.substack\.com|open\.substack\.com/pub/nelsonoftheshire)/p/([a-z0-9-]+)", href)
            if own and own[1] in self.here:
                self.open.append(True)
                self.out.append(f'<a href="/blog/{own[1]}/">')
                return
            good = href.startswith(("https://", "http://", "mailto:")) and "image-link" not in (a.get("class") or "")
            self.open.append(good)
            if good:
                self.out.append(f'<a href="{html.escape(tidy(href))}">')
        elif tag in KEEP:
            self.out.append(f"<{self.ranks.get(tag, tag)}>")

    def handle_endtag(self, tag):
        if self.skip:
            self.skip -= tag not in EMPTY
        elif tag == "a":
            if self.open.pop():
                self.out.append("</a>")
        elif tag in KEEP - EMPTY:
            self.out.append(f"</{self.ranks.get(tag, tag)}>")

    def handle_data(self, data):
        if not self.skip:
            self.out.append(html.escape(data, quote=False))


def archive():
    """Every public post there is, newest first. Substack hands them out twelve at a time."""
    cursor = ""
    while True:
        page = json.loads(fetch(f"{HOME}/api/v1/archive?sort=new&limit=12" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")))
        yield from page["posts"]
        cursor = page.get("nextCursor")
        if not cursor:
            return
        time.sleep(4)


def main():
    folder = CONTENT / "posts"
    folder.mkdir(parents=True, exist_ok=True)
    posts = {re.sub(r"[^a-z0-9-]", "", p["slug"]): p for p in archive() if p["audience"] == "everyone"}
    for slug, p in posts.items():
        kept = folder / f"{slug}.json"
        if kept.exists() and ("--again" not in sys.argv or json.loads(kept.read_text()).get("edited")):        # "edited": changed here on purpose, so Substack's copy never replaces it
            continue
        time.sleep(4)
        body = json.loads(fetch(f"{HOME}/api/v1/posts/{slug}")).get("body_html") or ""
        text = "".join(Post(body, posts).out)
        text = re.sub(r"<(p|h[2-4]|strong|em|a)>\s*</\1>", "", text)
        cover = None
        if p.get("cover_image"):
            try:
                cover = picture(p["cover_image"])[0]
            except OSError as x:
                print("  MISSING cover", x, p["cover_image"])
        words = len(re.sub(r"<[^>]+>", " ", text).split())
        post = {"slug": slug, "title": p["title"].strip(), "subtitle": (p.get("subtitle") or "").strip(), "date": p["post_date"][:10], "time": p["post_date"][11:16],
                "url": f"{HOME}/p/{slug}", "minutes": max(1, round(words / 230)), "cover": cover, "html": text}
        (folder / f"{slug}.json").write_text(json.dumps(post, indent=1, ensure_ascii=False) + "\n")
        print(post["date"], post["title"], words)


main()
