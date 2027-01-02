#!/usr/bin/env python3
"""Builds the site into docs/, which is the folder GitHub Pages serves.

    python3 build.py            the real site
    python3 build.py --preview DIR   the same pages in DIR, with links that also work without a web server's folder pages

Words and pictures live in content/, the look in src/assets/. Needs nothing but Python.
"""
import argparse
import base64
import hashlib
import html
import json
import re
import shutil
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = "https://k-naka94.github.io"
NAME = "Kyle Nelson"
INTRO = "Explore ideas and projects"
QUOTE = "Life moves pretty fast. If you don’t stop and look around once in a while, you could miss it."
# Each app’s one line. The home page and the app’s own page always say the same thing.
LINES = {"darkslide": "Blazing fast photo import, review, and organization.", "tachyon": "Send anything straight to your own devices. No cloud, no account, no size limit.", "good-lies": "Better golf, by the numbers."}
FLICKR = "https://www.flickr.com/photos/202084889@N02/"
FLICKR_ABOUT = "https://www.flickr.com/people/202084889@N02/"
SUBSTACK = "https://nelsonoftheshire.substack.com/"
NOTE = "No cookies, no tracking. Use anything here as you like, just never to harm, harass or dox anyone."
GLASS = '<link rel="stylesheet" href="/assets/glass.css">\n<script src="/assets/glass.js" defer></script>\n<script src="/assets/light.js" defer></script>\n'
APPS = tuple((to, word, LINES[to], icon) for to, word, icon in (("darkslide", "Darkslide", "/assets/darkslide.svg"), ("tachyon", "Tachyon", "/tachyon/icon.png"), ("good-lies", "Good Lies", "/good-lies/icon.png")))
APP = json.loads((HERE / "content/darkslide.json").read_text())

e = html.escape


def rules(scripts=(), connect="", more=""):
    """What a page may load and run: our own files, plus the inline scripts given here, by fingerprint. A browser refuses anything else,
    so code that somehow got into a page would not run. A new outside service has to be added to connect."""
    ours = "".join(f" 'sha256-{base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()}'" for s in scripts)
    return f"""<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'{ours}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'{connect}; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'{more}">\n"""


def guard(page, connect=""):
    """Adds the rules to a finished page that has scripts written inside it."""
    head = '<meta charset="utf-8">'
    assert page.count(head) == 1 and not re.search(r"<[^>]+\son\w+=", page)
    return page.replace(head, head + "\n" + rules(re.findall(r"<script>(.*?)</script>", page, re.S), connect))


def day(iso, short=False):
    d = date.fromisoformat(iso)
    return f"{d:%b} {d.day}" if short else f"{d:%B} {d.day}, {d.year}"


class Site:
    def __init__(self, out, preview, glass):
        self.out, self.preview, self.glass = out, preview, glass
        self.posts = sorted((json.loads(p.read_text()) for p in (HERE / "content/posts").glob("*.json")), key=lambda p: (p["date"], p["time"]), reverse=True)
        self.photos = json.loads((HERE / "content/photos.json").read_text())

    def page(self, path, title, about, body, kind="", image=None, head=""):
        """One page. In body, links to our own pages and files are written from the top, as href="/blog/"."""
        depth = path.count("/")
        def local(m):
            to, mark, tail = m[2].partition("#")
            if self.preview and (to.endswith("/") or not to):
                to += "index.html"
            return f'{m[1]}="{("../" * depth + to) or "./"}{mark}{tail}"'
        nav = self.menu(path)
        text = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
{"" if self.preview else rules(connect=" https://api.github.com https://api.web3forms.com" if kind == "good-lies" else "")}<title>{e(title)}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{e(about)}">
<meta name="theme-color" content="#000000">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(about)}">
<meta property="og:url" content="{SITE}/{path.removesuffix("index.html")}">
{f'<meta property="og:image" content="{SITE}/{image}">{chr(10)}<meta name="twitter:card" content="summary_large_image">' if image else ""}
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
<script src="/assets/site.js" defer></script>
{GLASS if self.glass else ""}{head}</head>
<body class="{kind}">
<a class="skip" href="#main">Skip to the page</a>
<nav class="bar" aria-label="Main"><div class="wrap"><a class="name" href="/"{" aria-current=page" if path == "index.html" else ""}><span>{NAME}</span></a>{nav}</div></nav>
{body}
<footer class="foot"><div class="wrap"><p>{NAME}</p><p class="note">{NOTE}</p><ul><li><a href="{SUBSTACK}">Substack</a></li><li><a href="{FLICKR_ABOUT}">Flickr</a></li></ul></div></footer>
</body>
</html>
"""
        text = re.sub(r'(href|src|srcset)="/([^"]*)"', local, text)
        if self.preview:        # the pictures of a post travel inside its page, to keep the number of files small
            text = re.sub(r'src="(?:\.\./)*(blog/\w+\.webp)"', lambda m: 'src="data:image/webp;base64,' + base64.b64encode((HERE / "content/files" / m[1]).read_bytes()).decode() + '"', text)
        file = self.out / path
        file.parent.mkdir(parents=True, exist_ok=True)
        # the address changes with the file, so a browser never pairs a new page with the style it saved earlier
        text = re.sub(r'(assets/)([\w-]+\.(?:css|js))"', lambda m: f'{m[1]}{m[2]}?{self.stamp(m[2])}"', text)
        file.write_text(text)

    def menu(self, path):
        """Blog, Photos and Apps. Inside one of them the other two fold away behind it until you point at it (site.js, for touch).
        The order never changes: folded, the page you are on sits at the right edge, and it slides to its own place when the others open (site.css)."""
        on = lambda to: path.startswith(to + "/")
        apps = "".join(f'<li class="{to}"><a href="/{to}/"{" aria-current=page" if on(to) else ""}><img src="{icon}" width="40" height="40" alt=""><span><b>{word}</b><small>{about}</small></span></a></li>' for to, word, about, icon in APPS)
        items = [(on(to), f'<li class="{to}{" here" if on(to) else ""}"><a href="/{to}/"{" aria-current=page" if on(to) else ""}>{word}</a></li>') for to, word in (("blog", "Blog"), ("photos", "Photos"))]
        mine = on("apps") or any(on(to) for to, *_ in APPS)
        items.append((mine, f'<li class="apps{" here" if mine else ""}"><a href="/apps/" aria-expanded="false" aria-controls="apps"{" aria-current=page" if on("apps") else ""}>Apps</a><div class="drop" id="apps"><ul>{apps}<li class="all"><a href="/apps/"><b>All apps</b></a></li></ul></div></li>'))
        fold = any(here for here, _ in items)
        return f'<ul class="menu{" fold" if fold else ""}">' + "".join(li for _, li in items) + "</ul>"

    # Pictures

    def photo(self, p, sizes, lazy=True, alt=None):
        small, large = f"/photos/{p['id']}-1000.jpg", f"/photos/{p['id']}.jpg"
        w, h = p["size"]
        s = 1000 / max(w, h)
        # srcset holds two addresses, so it is written out by hand for each depth: see spread().
        return f'<img src="{small}" data-set="{small} {round(w * s)}w,{large} {w}w" sizes="{sizes}" width="{w}" height="{h}" alt="{e(alt or p["title"] or "Photograph")}"{" loading=lazy" if lazy else " fetchpriority=high"} decoding="async">'

    def spread(self, path, body):
        up = "../" * path.count("/")
        return re.sub(r'data-set="([^"]*)"', lambda m: 'srcset="' + ",".join(up + part.lstrip("/") for part in m[1].split(",")) + '"', body)

    def stamp(self, name):
        file = next(f for f in (HERE / "src/assets" / name, HERE / "src/glass" / name) if f.exists())
        return hashlib.sha256(file.read_bytes()).hexdigest()[:8]

    def write(self, path, title, about, body, kind="", image=None, head=""):
        self.page(path, title, about, self.spread(path, body), kind, image, head)

    def art(self, post, lazy=True):
        """The drawing made for a post by tools/draw_art.py."""
        light = re.search(r'data-light="([^"]*)"', (HERE / "content/files/art" / f"{post['slug']}.svg").read_text())[1]
        return f'<span class="art" data-light="{light}"><img src="/art/{post["slug"]}.svg" width="600" height="400" alt=""{" loading=lazy" if lazy else ""} decoding="async"></span>'

    # Pages

    def courses(self):
        """Every course in the golf app once: three pairings of the same nines are one course."""
        return list({c.get("pic") or c["id"]: c for c in json.loads((HERE / "src/good-lies-app/courses.json").read_text())}.values())

    def home(self):
        boise, slc = (sum(c["area"] == area for c in self.courses()) for area in ("boise", "slc"))
        banner = json.loads((HERE / "content/banner.json").read_text())
        w, h = banner["size"]
        # wide enough to fill the screen's height too, so a tall phone gets a sharp one as well
        lead = f'<img src="/home/banner-1920.jpg" data-set="{",".join(f"/home/banner-{n}.jpg {n}w" for n in (1000, 1920, 3840))}" sizes="max(100vw, min(100vw - 44px, 640px) * 3.92)" width="{w}" height="{h}" alt="" style="object-position:{banner["focus"]}" fetchpriority="high" decoding="async">'
        latest = ""
        for pick in json.loads((HERE / "content/featured.json").read_text()):
            p = next(p for p in self.posts if p["slug"] == pick["slug"])
            icon = (HERE / f"src/icons/{pick['icon']}.svg").read_text().replace("gold", "gold-" + pick["icon"])
            latest += f"""<a href="/blog/{p['slug']}/"><h3><span class="mark">{icon}</span>{e(p['title'])}</h3><p class="dim">{e(pick.get('about') or p['subtitle'])}</p><p class="small"><span class="tint">{day(p['date'])}</span></p></a>"""
        # My Shots: color and black and white take turns. site.js deals a new set at random and keeps changing it; these four are for a browser without it.
        left, shots = list(self.photos), ""
        for wide, gray in ((False, False), (True, True), (False, False), (False, True)):
            p = next(p for p in left if (p["size"][0] > p["size"][1]) == wide and (p["tone"] == "gray") == gray)
            left.remove(p)
            shots += f'<a href="/photos/" class="photo{" wide" if wide else ""}"><img src="/photos/{p["id"]}-1000.jpg" alt="{e(p["title"] or "Photograph")}" loading="lazy" decoding="async"></a>'
        deck = e(json.dumps([[p["id"], int(p["size"][0] > p["size"][1]), p["tone"], p["title"]] for p in self.photos], separators=(",", ":")))
        self.write("index.html", NAME, INTRO, f"""<main id="main">
<header class="hero"><picture>{lead}</picture><div class="wrap"><h1 class="unseen">{NAME}</h1><p class="say silver">{INTRO}</p><blockquote class="quote"><p>{QUOTE}</p><cite>Ferris Bueller, <i>Ferris Bueller’s Day Off</i></cite></blockquote></div></header>
<section class="part blog"><div class="wrap"><div class="head"><h2 class="silver">My Musings</h2><a class="go" href="/blog/"><span class="tint">All posts</span></a></div><div class="latest">{latest}</div></div></section>
<section class="part photos"><div class="wrap"><div class="head"><h2 class="silver">My Shots</h2><a class="go" href="/photos/"><span class="tint">All photos</span></a></div></div><div class="strip" data-photos="{deck}">{shots}</div></section>
<section class="part darkslide"><div class="wrap feature"><div><h2 class="silver">Darkslide</h2><p class="lead">{LINES["darkslide"]}</p><a class="go" href="/darkslide/"><span class="tint">See Darkslide</span></a></div><a href="/darkslide/"><img class="shot" src="/darkslide/window.jpg" width="2400" height="1500" alt="Darkslide showing a camera’s photos grouped by day" loading="lazy"></a></div></section>
<section class="part tachyon"><div class="wrap feature"><div><h2 class="silver">Tachyon</h2><p class="lead">{LINES["tachyon"]}</p><a class="go" href="/tachyon/"><span class="tint">See Tachyon</span></a></div><a href="/tachyon/"><img class="shot" src="/tachyon/window.webp" width="2000" height="1480" alt="The Tachyon window on Linux: photos and files gathered around the globe, ready to send to a MacBook" loading="lazy"></a></div></section>
<section class="part good-lies links"><div class="wrap"><a class="stand" href="/good-lies/"><span class="phone"><img src="/good-lies/home.webp" width="786" height="1704" alt="A hole over water seen from above, with yardages, wind and how far uphill the green is" loading="lazy"></span><span class="phone"><img src="/good-lies/stats.webp" width="786" height="1704" alt="The Stats page: one plain sentence, then strokes gained in four bars" loading="lazy"></span></a>
<div><img class="ball" src="/good-lies/icon.png" width="264" height="264" alt="" loading="lazy"><h2 class="silver">Good Lies</h2><p class="lead">{LINES["good-lies"]}</p><dl class="yards"><div><dt>Boise</dt><dd>{boise}<small>courses</small></dd></div><div><dt>Salt Lake City</dt><dd>{slc}<small>courses</small></dd></div></dl><a class="go" href="/good-lies/"><span class="tint">See Good Lies</span></a></div></div></section>
</main>""", "home", "home/banner-1920.jpg", '<script src="/assets/mist.js" defer></script>\n')

    def blog(self):
        first, rest = self.posts[0], self.posts[1:]
        rows = "".join(f"""<a href="/blog/{p['slug']}/">{self.art(p, i > 5)}<div><h3>{e(p['title'])}</h3>{f"<p>{e(p['subtitle'])}</p>" if p['subtitle'] else ""}<p class="small"><time class="tint" datetime="{p['date']}">{day(p['date'])}</time> · {p['minutes']} min read</p></div></a>""" for i, p in enumerate(rest))
        self.write("blog/index.html", f"Blog - {NAME}", "Tech & Philosophy of Life: essays by Kyle Nelson.", f"""<main id="main">
<header class="open"><div class="wrap"><h1 class="silver">Tech &amp; Philosophy of Life</h1><p class="lead">In these blog posts I explore topics that I believe underpin the most important aspects of our reality.</p></div></header>
<section class="wrap newest"><a href="/blog/{first['slug']}/">{self.art(first, False)}</a><a href="/blog/{first['slug']}/"><p class="small dim">Newest · {day(first['date'])}</p><h2 class="silver">{e(first['title'])}</h2><p class="lead">{e(first['subtitle'])}</p><span class="go"><span class="tint">Read</span></span></a></section>
<section class="part wrap feed" aria-label="All posts">{rows}</section>
</main>""", "blog")
        for i, p in enumerate(self.posts):
            newer, older = self.posts[i - 1] if i else None, self.posts[i + 1] if i + 1 < len(self.posts) else None
            near = (f'<a href="/blog/{older["slug"]}/"><span>Earlier</span><h3>{e(older["title"])}</h3></a>' if older else "") + (f'<a href="/blog/{newer["slug"]}/"><span>Later</span><h3>{e(newer["title"])}</h3></a>' if newer else "")
            self.write(f"blog/{p['slug']}/index.html", p["title"], p["subtitle"] or p["title"], f"""<main id="main" class="post"><article>
<header><h1 class="silver">{e(p['title'])}</h1>{f'<p class="lead">{e(p["subtitle"])}</p>' if p["subtitle"] else ""}<p class="small tint"><time datetime="{p['date']}">{day(p['date'])}</time> · {p['minutes']} min read</p></header>
<div class="body">{p['html']}</div>
</article><p class="ends small dim">First published on Substack. <a class="go" href="{e(p['url'])}"><span class="tint">Comment or subscribe there</span></a></p><nav class="near" aria-label="Other posts">{near}</nav></main>""", "blog", f"blog/{p['cover']}" if p.get("cover") else None)

    def gallery(self):
        wall = "".join(f"""<a href="/photos/{p['id']}.jpg" style="--r:{p['size'][0] / p['size'][1]:.4f}" data-size="{p['size'][0]}x{p['size'][1]}" data-title="{e(p['title'])}" data-flickr="{e(p['url'])}">{self.photo(p, f"(max-width:560px) 100vw, {round(380 * p['size'][0] / p['size'][1])}px", lazy=i > 5)}</a>""" for i, p in enumerate(self.photos))
        self.write("photos/index.html", f"Photos - {NAME}", "Recent photographs by Kyle Nelson.", f"""<main id="main">
<header class="open"><div class="wrap"><h1 class="silver">Photos</h1><p class="lead">Recent favorites. Every one is free to download in full resolution on <a class="ink" href="{FLICKR}">Flickr</a>.</p></div></header>
<section class="wall" aria-label="Photos">{wall}</section>
<section class="part wrap"><h2 class="silver">There are many more.</h2><p class="lead" style="margin-top:12px">My whole photostream, and a little about how I shoot, is on <a class="ink" href="{FLICKR}">Flickr</a>.</p><p style="display:flex;flex-wrap:wrap;gap:4px 32px;margin-top:10px"><a class="go" href="{FLICKR_ABOUT}"><span class="tint">About my photography</span></a><a class="go" href="{FLICKR}"><span class="tint">Photostream</span></a></p></section>
</main>
<dialog class="viewer" aria-label="Photo"><div class="stage" tabindex="-1" autofocus></div><footer><p aria-live="polite"></p><nav><a href="{FLICKR}">Full size on Flickr</a><button data-go="-1" aria-label="Previous photo"><svg viewBox="0 0 18 18"><path d="M11.5 3 5.5 9l6 6"/></svg></button><button data-go="1" aria-label="Next photo"><svg viewBox="0 0 18 18"><path d="m6.5 3 6 6-6 6"/></svg></button><button data-close aria-label="Close"><svg viewBox="0 0 18 18"><path d="m4 4 10 10M14 4 4 14"/></svg></button></nav></footer></dialog>""", "photos", f"photos/{self.photos[0]['id']}.jpg")

    def apps(self):
        """Where a click on Apps leads: a tile for each app, then why you would pick it. The words are in src/apps.html."""
        tiles = "".join(f'<a class="{to}" href="/{to}/"><h3><img src="{icon}" width="48" height="48" alt="">{word}</h3><p class="dim">{line}</p></a>' for to, word, line, icon in APPS)
        self.write("apps/index.html", f"Apps - {NAME}", "Darkslide, Tachyon and Good Lies: three free apps, and why you might want them.", (HERE / "src/apps.html").read_text().replace("{tiles}", tiles), "all-apps")

    def darkslide(self):
        a = APP
        get = f'<a class="button" href="{a["download"]}" data-download>Download for Mac</a>'
        get += f'<a class="button second" href="{a["linux"]}" data-download="linux">Download for Linux</a>'
        if a["android"]:
            get += f'<a class="button second" href="{a["android"]}" data-download="android">Download for Android</a>'
        get = f'<p class="get">{get}</p>'
        body = (HERE / "src/darkslide.html").read_text().replace("{line}", LINES["darkslide"]).replace("{get}", get)
        body = re.sub(r"<!--android-->(.*?)<!--/android-->", r"\1" if a["android"] else "", body, flags=re.S)  # with no address, the page doesn't mention Android
        for name, value in a.items():
            body = body.replace("{" + name + "}", value)
        self.write("darkslide/index.html", "Darkslide", LINES["darkslide"], body, "darkslide", "darkslide/window.jpg")

    def tachyon(self):
        """Each download turns on once its address is in content/tachyon.json. Until then its button says coming soon, and its install steps stay out."""
        a = json.loads((HERE / "content/tachyon.json").read_text())
        body = (HERE / "src/tachyon.html").read_text().replace("{line}", LINES["tachyon"])
        icons = self.icons()
        get = ""
        for key, word in (("mac", "Mac"), ("linux", "Linux"), ("iphone", "iPhone"), ("android", "Android")):
            label = f"{icons}<span><small>{('Set up on' if key == 'iphone' else 'Download for') if a[key] else 'Coming soon for'}</small><b>{word}</b></span>"
            # the iPhone has nothing to download: it starts from a code on the computer, so its button leads to the steps
            get += f'<a class="button two" href="#iphone">{label}</a>' if a[key] and key == "iphone" else f'<a class="button two" data-download="{key}" href="{e(a[key])}">{label}</a>' if a[key] else f'<span class="button two soon">{label}</span>'
            body = re.sub(rf"<!--{key}-->(.*?)<!--/{key}-->", r"\1" if a[key] else "", body, flags=re.S)
        sums = "<br>".join(f"<code>SHA-256 for {word}<br>{a[key + '_sha256']}</code>" for key, word in (("mac", "Mac"), ("linux", "Linux"), ("android", "Android")) if a[key])
        runs = [words for key, words in (("mac", "Macs with macOS 14 or later, Apple silicon and Intel"), ("linux", "64-bit Linux from about 2022 or later"), ("iphone", "iPhones with iOS 26.4 or later, to and from a Mac or Linux computer"), ("android", "Android 10 or later")) if a[key]]
        source = f'<dt>Source code</dt><dd><a href="{e(a["source"])}">Everything it is made from</a>, under the {e(a["license"])}.</dd>' if a["source"] else ""
        body = body.replace("{get}", get).replace("{runs}", f"<dt>Runs on</dt><dd>{'<br>'.join(runs)}</dd>" if runs else "").replace("{source}", source).replace("{sums}", f"<dt>Check the file</dt><dd>{sums}</dd>" if sums else "").replace("{version}", f"Free. Version {a['version']}." if a["version"] else "Free, when it’s ready.")
        self.write("tachyon/index.html", "Tachyon", LINES["tachyon"], body, "tachyon", None, '<script src="/assets/globe.js" defer></script>\n')

    def icons(self):
        return "".join((HERE / f"src/icons/{name}.svg").read_text().strip() for name in ("download", "soon"))  # site.css shows the one that fits

    def good_lies(self):
        """The page about the golf app. Android's button turns on by itself (site.js) once a GitHub release holds the file;
        putting that address in content/good-lies.json as well makes it work without the check."""
        real = self.courses()
        body = (HERE / "src/good-lies.html").read_text().replace("{line}", LINES["good-lies"])
        for word, n in (("boise", sum(c["area"] == "boise" for c in real)), ("slc", sum(c["area"] == "slc" for c in real)), ("drawn", sum(bool(c["full"]) for c in real))):
            body = body.replace("{" + word + "}", str(n))
        get = json.loads((HERE / "content/good-lies.json").read_text())
        icons = self.icons()
        for key, word, mark in (("android", "Android", ' id="apk" data-download="android"'), ("iphone", "iPhone", "")):  # the phone's name does the talking: Apple doesn't allow its logo here
            label = f"{icons}<span><small>{'Download for' if get[key] else 'Coming soon for'}</small><b>{word}</b></span>"
            body = body.replace("{" + key + "}", f'<a class="button two"{mark} href="{e(get[key])}">{label}</a>' if get[key] else f'<span class="button two soon"{mark}>{label}</span>')
        # Feedback goes to Kyle's inbox through web3forms.com. The key only stands in for his address, so it can be public; without one there is no link.
        body = body.replace("{feedback}", f"""<div class="wrap under"><button type="button" class="tell" id="say">Send Feedback</button></div>
<dialog class="hand letter" id="note" aria-labelledby="noted"><button class="shut" aria-label="Close"><svg viewBox="0 0 18 18"><path d="m4 4 10 10M14 4 4 14"/></svg></button>
<form data-key="{e(get['feedback'])}"><h2 class="silver" id="noted">Send Feedback</h2><textarea name="message" rows="6" maxlength="4000" required aria-label="Your feedback" placeholder="What worked, what didn’t, what you’d change"></textarea><input type="checkbox" name="botcheck" tabindex="-1" aria-hidden="true" hidden><button class="button" type="submit">Send</button><p class="small" role="status">Only Kyle sees this. Your phone and browser type go with it.</p></form></dialog>""" if get["feedback"] else "")
        body = body.replace("{hidden}", "" if get["android"] else " hidden").replace("{size}", get["size"])
        # with the web app's manifest here, one tap on Android adds it straight from this page
        self.write("good-lies/index.html", "Good Lies", LINES["good-lies"], body, "good-lies", "good-lies/share.jpg", '<link rel="manifest" href="/good-lies/app/manifest.json">\n')

    def web_app(self):
        """The app itself, for anyone to try at good-lies/app/. Icons saved while it was called Gimme open gimme/beta/, which is
        the same app with the same photos, so they keep working."""
        app, new, old = HERE / "src/good-lies-app", self.out / "good-lies/app", self.out / "gimme/beta"
        shutil.copytree(app, new)
        (new / "manifest.json").write_text(json.dumps(json.loads((app / "manifest.json").read_text()) | {"id": "/good-lies/app/"}))
        shutil.copytree(app, old, ignore=shutil.ignore_patterns("photos"))
        weather = " https://api.open-meteo.com https://api.weather.gov"
        page, first = (old / "index.html").read_text(), '<script src="core.js">'
        assert first in page
        (new / "index.html").write_text(guard(page, weather))
        (old / "index.html").write_text(guard(page.replace(first, '<script>window.PHOTOS = "../../good-lies/app/photos/"</script>' + first), weather))

    def gimme(self):
        """The app was called Gimme first. That address sends people on, and an icon saved from it still opens the app."""
        (self.out / "gimme").mkdir(exist_ok=True)
        (self.out / "gimme/index.html").write_text(guard("""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Good Lies</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="canonical" href="../good-lies/">
<script>location.replace(navigator.standalone||matchMedia('(display-mode:standalone)').matches?'beta/':'../good-lies/')</script></head>
<body style="background:#000;color:#ddd;font:17px system-ui;padding:40px"><a style="color:inherit" href="../good-lies/">Gimme is now Good Lies</a></body></html>
"""))

    def build(self):
        shutil.rmtree(self.out, ignore_errors=True)
        shutil.copytree(HERE / "src/assets", self.out / "assets")
        if self.glass:
            shutil.copytree(HERE / "src/glass", self.out / "assets", dirs_exist_ok=True)
        for name in ("home", "photos", "art", "darkslide", "tachyon", "good-lies") if self.preview else ("home", "photos", "art", "blog", "darkslide", "tachyon", "good-lies"):
            if (HERE / "content/files" / name).is_dir():
                shutil.copytree(HERE / "content/files" / name, self.out / name)
        self.home()
        self.blog()
        self.gallery()
        self.apps()
        self.darkslide()
        self.tachyon()
        self.good_lies()
        if not self.preview:
            (self.out / ".nojekyll").touch()
            self.write("404.html", f"Not here - {NAME}", "This page does not exist.", f'<main id="main" class="open"><div class="wrap"><h1 class="silver">Nothing here.</h1><p class="lead">The page may have moved.</p><a class="go" href="{SITE}/"><span class="tint">Home</span></a></div></main>'.replace('href="/', f'href="{SITE}/'))
            pages = sorted(str(p.relative_to(self.out).parent) for p in self.out.rglob("index.html"))
            (self.out / "sitemap.txt").write_text("".join(f"{SITE}/{'' if p == '.' else p + '/'}\n" for p in pages))
            shutil.copy(HERE / "src/robots.txt", self.out / "robots.txt")
            shutil.copytree(HERE / "src/tachyon-app", self.out / "tachyon/app")  # Tachyon for iPhone, served exactly as it is: its service worker lists its files by name
            self.gimme()
            self.web_app()  # after the sitemap: people should find the page, not the app behind it
            shutil.copy(HERE / "src/gimme-sw.js", self.out / "gimme/sw.js")


if __name__ == "__main__":
    ask = argparse.ArgumentParser()
    ask.add_argument("--preview", type=Path)
    ask.add_argument("--no-glass", action="store_true", help="leave out the glass and reflections from src/glass")
    args = ask.parse_args()
    Site(args.preview or HERE / "docs", bool(args.preview), not args.no_glass).build()
