#!/usr/bin/env python3
"""Draws the picture each blog post has on the blog page: one scene per post, in the same black, gold and silver.

    python3 tools/draw_art.py

A post without a scene of its own gets a quiet default. To add one, write a function below and name it in SCENES."""
import json
import math
import random
from pathlib import Path

CONTENT = Path(__file__).resolve().parent.parent / "content"
W, H = 600, 400
n = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")
cos, sin, pi = math.cos, math.sin, math.pi


def stops(*p):
    return "".join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in p)


GOLD = stops((0, "#fff0cb", 1), (.35, "#efc777", 1), (.7, "#c48a26", 1), (1, "#7d5410", 1))
SILVER = stops((0, "#ffffff", 1), (.45, "#d4d7dd", 1), (1, "#767981", 1))
DEFS = f"""<linearGradient id="room" x1="0" y1="0" x2="0" y2="1">{stops((0, "#1d1a15", 1), (.55, "#100f0e", 1), (1, "#060606", 1))}</linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2=".5" y2="1">{GOLD}</linearGradient>
<linearGradient id="silver" x1="0" y1="0" x2=".5" y2="1">{SILVER}</linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">{stops((0, "#4a4742", .9), (.5, "#242220", .92), (1, "#100f0f", .95))}</linearGradient>
<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1">{stops((0, "#fff", .75), (.25, "#e9e2d2", .3), (1, "#d9cfb8", .12))}</linearGradient>
<linearGradient id="face" x1="0" y1="0" x2="1" y2="1">{stops((0, "#d9a441", 1), (.5, "#8f6114", 1), (1, "#4a3006", 1))}</linearGradient>
<linearGradient id="shine" x1="0" y1="0" x2="1" y2="0">{stops((0, "#efc777", 0), (.5, "#fff0cb", 1), (1, "#efc777", 0))}</linearGradient>
<radialGradient id="glow">{stops((0, "#f0b648", .75), (.15, "#eab144", .6), (.35, "#dfa634", .32), (.55, "#d79e2a", .13), (.78, "#d79e2a", .03), (1, "#d79e2a", 0))}</radialGradient>
<radialGradient id="pale">{stops((0, "#dfe3ea", .5), (.4, "#aeb4c2", .15), (1, "#aeb4c2", 0))}</radialGradient>"""


# Parts

def path(d, fill="none", stroke="", w=1.5, more=""):
    if stroke.startswith("url") and not d.endswith(("z", "Z")):
        d += "l.02 .02"          # a gradient needs a shape with some width and height, which a level line lacks
    line = f' stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if stroke else ""
    return f'<path d="{d}" fill="{fill}"{line} {more}/>'


def run(points, close=False):
    return "M" + "L".join(f"{n(x)} {n(y)}" for x, y in points) + ("Z" if close else "")


def dot(x, y, r, fill="url(#gold)", more=""):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{fill}" {more}/>'


def ring(x, y, r, stroke="url(#gold)", w=1.5, more=""):
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="none" stroke="{stroke}" stroke-width="{w}" {more}/>'


LIGHTS = []         # the wide, faint light behind a scene. The page draws it (src/glass/light.js), at the screen's own pixels: inside a picture it would show rings


def glow(x, y, r, kind="glow", a=1):
    if r >= 150:
        LIGHTS.append(f"{x},{y},{r},{kind}")
        return ""
    return f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="url(#{kind})" opacity="{a}"/>'


def pane(x, y, w, h, r=8, more=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="url(#glass)" stroke="url(#edge)" stroke-width="1.2" {more}/>'


def group(body, more):
    return f"<g {more}>{body}</g>"


def coin(x, y, r, mark=True):
    b = dot(x, y, r, "url(#face)") + ring(x, y, r - .8, "url(#gold)", 1.8) + ring(x, y, r * .82, "#fff0cb", 1, 'opacity=".45"')
    if mark:        # the B, drawn from strokes
        k = r / 40
        b += group(path("M-9-17V17M-14-17H5a8.500 8.500 0 0 1 0 17H-9M5 0h2a8.500 8.500 0 0 1 0 17H-14M-3-23v6M5-23v6M-3 17v6M5 17v6", "none", "#fff0cb", 4.2), f'transform="translate({n(x)} {n(y)}) rotate(10) scale({k:.3f})"')
    return b


def cube(x, y, s, lit=False):
    a, b = s * .866, s * .5
    top, left, right = [(x, y - s), (x + a, y - b), (x, y), (x - a, y - b)], [(x - a, y - b), (x, y), (x, y + s), (x - a, y + b)], [(x + a, y - b), (x, y), (x, y + s), (x + a, y + b)]
    f = ("#f3cf86", "#a87320", "#6b4610") if lit else ("#45423d", "#24221f", "#161514")
    return "".join(path(run(p, True), c, "#fff0cb" if lit else "#b9ac92", .9, 'stroke-opacity=".6"') for p, c in zip((top, left, right), f))


def hills(seed, base, tall, fill, line="url(#shine)", rough=1.0):
    q = random.Random(seed)
    a, b, c = (q.uniform(0, 6) for _ in range(3))
    top = [(x, base - tall * (.5 * sin(x / 95 + a) + .32 * sin(x / 43 + b) * rough + .14 * sin(x / 17 + c) * rough)) for x in range(-10, 611, 6)]
    return path(run(top + [(610, 410), (-10, 410)], True), fill) + path(run(top), "none", line, 1.2, 'opacity=".75"')


def stars(seed, count, low=400):
    q = random.Random(seed)
    return "".join(dot(q.uniform(0, W), q.uniform(0, low), q.choice((.6, .8, 1.2)), "#fff", f'opacity="{q.uniform(.15, .7):.2f}"') for _ in range(count))


def bolt(x, y, k, fill="url(#gold)"):
    return group(path("M12-62-30 10H-4L-14 62 32-14H5z", fill, "#fff0cb", 1.2), f'transform="translate({x} {y}) scale({k})"')


# Scenes

def universe():
    q, b = random.Random(4), stars(1, 70)
    b += glow(300, 200, 190)
    inner = ""
    for arm in range(2):
        for i in range(330):
            t = i / 330
            a, r = arm * pi + t * 7.4 + q.gauss(0, .16), 14 + 235 * t + q.gauss(0, 7)
            inner += dot(r * cos(a), r * sin(a), q.uniform(1.1, 3.6) * (1.3 - .55 * t), q.choice(("#fff0cb", "#efc777", "#d79e2a", "#d4d7dd")), f'opacity="{q.uniform(.45, 1):.2f}"')
    return b + group(inner, 'transform="translate(300 200) rotate(-20) scale(1 .42)"') + glow(300, 200, 60) + dot(300, 200, 9, "#fff6df")


def circuit():
    b = glow(300, 200, 230)
    for i, (dx, dy, bend) in enumerate([(-1, y, o) for y, o in ((-96, -44), (-58, -26), (-20, -8), (20, 8), (58, 26), (96, 44))] + [(1, y, o) for y, o in ((-96, -44), (-58, -26), (-20, -8), (20, 8), (58, 26), (96, 44))]):
        x0, y0 = 300 + dx * 60, 200 + dy * .55
        x1 = 300 + dx * (120 + abs(bend))
        x2 = 300 + dx * (185 + (i * 37) % 80)
        b += path(run([(x0, y0), (x1, y0), (x1 + dx * abs(bend) * .9, y0 + bend * .9), (x2 + dx * 40, y0 + bend * .9)]), "none", "url(#gold)" if i % 3 else "#d4d7dd", 1.8)
        b += dot(x2 + dx * 40, y0 + bend * .9, 5, "#100f0e", 'stroke="#efc777" stroke-width="1.8"')
    return b + pane(212, 112, 176, 176, 20) + coin(300, 200, 62)


def mirage():
    b = glow(300, 170, 210) + coin(300, 132, 82)
    b += path("M0 232H600V400H0z", "#0a0a0a") + path("M60 232H540", "none", "url(#shine)", 1.6)
    for i in range(9):          # the reflection doesn't match what stands above it
        y, w = 246 + i * 15, 84 * math.sqrt(max(0, 1 - ((i - 2.6) / 7) ** 2))
        s = 16 * sin(i * 1.7)
        b += path(f"M{n(300 - w + s)} {y}H{n(300 + w * .5 + s * 2.2)}", "none", "#d79e2a", 5.5 - i * .38, f'opacity="{.8 - i * .075:.2f}"')
    return b


def focus():
    q, b = random.Random(11), glow(330, 200, 170)
    for i in range(15):
        y, pts = 40 + i * 23, []
        for s in range(13):
            t = s / 12
            pts.append((-10 + 300 * t, (y + q.uniform(-46, 46) * (1 - t)) * (1 - t ** 2) + 200 * t ** 2))
        d = f"M{n(pts[0][0])} {n(pts[0][1])}" + "".join(f"Q{n(pts[j][0])} {n(pts[j][1])} {n((pts[j][0] + pts[j + 1][0]) / 2)} {n((pts[j][1] + pts[j + 1][1]) / 2)}" for j in range(1, 12)) + "L300 200"
        b += path(d, "none", ("#d4d7dd", "#efc777", "#8d8a83")[i % 3], 1.3, 'opacity=".7"')
    b += path("M318 200H610", "none", "#efc777", 16, 'opacity=".18"') + path("M318 200H610", "none", "#fff0cb", 4.5)
    return b + f'<ellipse cx="312" cy="200" rx="24" ry="92" fill="url(#glass)" fill-opacity=".75" stroke="url(#edge)" stroke-width="1.6"/>' + path("M301 134q-9 60 0 122", "none", "#fff", 2, 'opacity=".45"')


def turbines():
    b = glow(420, 230, 230) + dot(420, 232, 50, "url(#gold)") + hills(3, 292, 40, "#191715", rough=.4)
    for x, y, s, a in ((130, 300, 1.25, 12), (270, 292, .85, 50), (505, 306, 1.05, 85)):
        blades = "".join(path(f"M0 0C6-20 5-60 0-88C-5-60-4-20 0 0z", "url(#silver)", more=f'transform="rotate({a + k * 120})"') for k in range(3))
        b += group(path("M-3.500 0-5.500 150H5.500L3.500 0z", "url(#silver)") + blades + dot(0, 0, 5.5, "#fff"), f'transform="translate({x} {y - 150 * s}) scale({s})"')
    return b + hills(8, 350, 34, "#0a0a0a", rough=.5)


def genesis():
    b = glow(170, 215, 210)
    spots = [(170 + i * 92, 236 - i * 27, 48 - i * 3) for i in range(5)]
    for (x0, y0, _), (x1, y1, _) in zip(spots, spots[1:]):
        b += path(f"M{x0} {y0}L{x1} {y1}", "none", "url(#gold)", 3)
    return b + "".join(cube(x, y, s, i == 0) for i, (x, y, s) in reversed(list(enumerate(spots))))


def scales():
    b = glow(300, 110, 200) + path("M300 84V318M236 326H364", "none", "url(#silver)", 5) + dot(300, 80, 9)
    b += path("M138 134 462 98", "none", "#efc777", 5)
    for x, y in ((138, 134), (462, 98)):
        b += path(f"M{x} {y}L{x - 56} {y + 106}M{x} {y}L{x + 56} {y + 106}", "none", "#b9bcc4", 1.2) + path(f"M{x - 66} {y + 106}H{x + 66}Q{x + 50} {y + 140} {x} {y + 140}T{x - 66} {y + 106}z", "url(#glass)", "url(#edge)", 1.4)
    b += coin(138, 204, 36)
    return b + path("M424 202l12-26h52l12 26z", "url(#silver)") + path("M436 176l8-10h52l-8 10zM488 176l8-10 12 26-8 10z", "#8d9099")


def roadmap():
    b = glow(430, 92, 190) + hills(5, 178, 30, "#1a1815", rough=.7) + hills(12, 240, 34, "#121110", rough=.5)
    b += path("M120 410C150 330 400 340 372 280S190 236 262 196 420 178 428 140", "none", "#000", 20, 'opacity=".5"')
    b += path("M120 410C150 330 400 340 372 280S190 236 262 196 420 178 428 140", "none", "url(#gold)", 5, 'stroke-dasharray="1 13"')
    for x, y, k in ((196, 346, 1.2), (372, 284, 1), (244, 206, .8)):
        b += group(path("M0 0V-52", "none", "#d4d7dd", 3) + path("M0-52 34-42 0-30z", "url(#gold)"), f'transform="translate({x} {y}) scale({k})"')
    return b + coin(430, 92, 38)


def stacks():
    b = glow(420, 160, 220) + path("M50 330H550", "none", "url(#shine)", 1.4)
    for i, (x, count) in enumerate(((120, 2), (210, 4), (300, 6), (390, 9), (480, 12))):
        for k in range(count):
            y = 318 - k * 17
            b += f'<path d="M{x - 38} {y}v9a38 11 0 0 0 76 0v-9z" fill="url(#{"face" if i > 1 else "glass"})" stroke="#0a0a0a" stroke-width=".8"/><ellipse cx="{x}" cy="{y}" rx="38" ry="11" fill="{("#6d6a64", "#8a8781", "#b98b33", "#d9a441", "#efc777")[i]}" stroke="#fff0cb" stroke-opacity=".45"/>'
    return b


def moon():
    b = stars(8, 60, 300) + glow(300, 190, 260) + dot(300, 180, 122, "url(#gold)")
    b += "".join(dot(x, y, r, "#7d5410", 'opacity=".22"') for x, y, r in ((260, 130, 20), (338, 150, 30), (290, 215, 15), (352, 224, 12), (238, 190, 10)))
    b += path("M-10 330Q150 300 300 292T610 326V410H-10z", "#070707") + path("M-10 330Q150 300 300 292T610 326", "none", "url(#shine)", 1.4)
    return b + dot(300, 250, 6.5, "#070707") + path("M300 258c-9 0-10 9-9 20l3 16h12l3-16c1-11 0-20-9-20z", "#070707")


def network():
    q, b = random.Random(9), glow(300, 200, 240)
    spots = [(70, 90), (165, 60), (120, 190), (60, 300), (190, 320), (225, 130), (410, 70), (530, 110), (470, 200), (380, 290), (540, 310), (300, 350), (300, 36)]
    for i, a in enumerate(spots):
        for c in sorted(spots, key=lambda s: math.dist(a, s))[1:4]:
            b += path(f"M{a[0]} {a[1]}L{c[0]} {c[1]}", "none", "#efc777", 1.1, 'opacity=".5"')
    b += "".join(dot(x, y, q.choice((5, 7, 9)), "#171513", 'stroke="#efc777" stroke-width="2"') for x, y in spots)
    return b + bolt(300, 200, 1.9)


def windows():
    b = glow(210, 150, 220, "pale") + glow(450, 300, 160)
    b += pane(70, 56, 246, 288, 10) + pane(328, 56, 202, 138, 10) + pane(328, 206, 96, 138, 10) + pane(434, 206, 96, 138, 10)
    for x, y in ((86, 74), (344, 74), (342, 222), (448, 222)):
        b += "".join(dot(x + i * 12, y, 3, c) for i, c in enumerate(("#efc777", "#8d8a83", "#5b5953")))
    for i, w in enumerate((130, 178, 92, 150, 60, 164, 112, 140)):
        b += path(f"M{88 + (i % 3) * 14} {108 + i * 26}h{w - (i % 3) * 14}", "none", "#efc777" if i % 3 == 0 else "#a5a39d", 5, 'opacity=".8"')
    b += path(run([(346 + i * 15, 168 - v) for i, v in enumerate((8, 22, 16, 44, 34, 60, 50, 74, 66, 82, 70, 78))]), "none", "url(#gold)", 3)
    b += "".join(path(f"M{346 + i * 15} 326v-{v}", "none", "#d4d7dd", 7) for i, v in enumerate((24, 52, 38, 70, 46)))
    return b + ring(482, 288, 28, "#4b4843", 7) + path("M482 260a28 28 0 1 1-26 38", "none", "url(#gold)", 7)


def cairn():
    b = glow(300, 170, 220) + ring(300, 176, 118, "url(#gold)", 1.4, 'opacity=".7"')
    for x, y, rx, ry, a, f in ((300, 300, 92, 25, -2, 0), (306, 256, 68, 21, 3, 1), (294, 219, 50, 17, -4, 0), (303, 189, 33, 13, 5, 1), (299, 166, 19, 9, -3, 2)):
        b += f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="url(#{("glass", "glass", "gold")[f]})" stroke="url(#edge)" stroke-width="1.6" transform="rotate({a} {x} {y})"/>'
    return b + "".join(f'<ellipse cx="300" cy="328" rx="{r}" ry="{r * .13:.1f}" fill="none" stroke="#efc777" stroke-width="1.2" opacity="{o}"/>' for r, o in ((120, .6), (180, .38), (245, .2)))


def pylons():
    b = glow(300, 270, 270) + stars(3, 30, 160)
    feet = ((90, 1.5), (300, 1), (440, .66), (530, .44))
    for (x0, s0), (x1, s1) in zip(((-120, 2.1),) + feet, feet):
        for dx, dy in ((-46, -168), (46, -168), (-36, -128), (36, -128)):
            a, c = (x0 + dx * s0, 330 + dy * s0), (x1 + dx * s1, 330 + dy * s1)
            b += path(f"M{n(a[0])} {n(a[1])}Q{n((a[0] + c[0]) / 2)} {n(max(a[1], c[1]) + 26 * s0)} {n(c[0])} {n(c[1])}", "none", "#efc777", 1.1, 'opacity=".8"')
    for x, s in feet:
        b += group(path("M-26 0-7-190H7L26 0M-46-168H46M-36-128H36M-46-168 0-186 46-168M-36-128 0-148 36-128M-22-40 16-84M22-40-16-84M-26 0 22-40M26 0-22-40M-16-84 10-128M16-84-10-128", "none", "url(#silver)", 2.6), f'transform="translate({x} 330) scale({s})"')
    return b + path("M-10 330H610V410H-10z", "#080808") + path("M0 330H600", "none", "url(#shine)", 1.4)


def fork():
    b = glow(330, 200, 220)
    b += path("M-10 200H230", "none", "url(#silver)", 5) + path("M230 200C330 200 330 100 430 100H610", "none", "#efc777", 5) + path("M230 200C330 200 330 300 430 300H610", "none", "#77746d", 5, 'stroke-dasharray="2 13"')
    b += "".join(cube(x, 200, 25) for x in (60, 145)) + cube(230, 200, 33, True) + "".join(cube(x, 100, 25, True) for x in (440, 530)) + "".join(group(cube(x, 300, 25), 'opacity=".75"') for x in (440, 530))
    return b


def kernel():
    b = glow(300, 200, 220)
    for i in range(9):
        p, c = 220 + i * 20, "#efc777" if i % 3 == 1 else "#d4d7dd"
        b += path(f"M{p} 92V54M{p} 308V346M192 {p - 100}H154M408 {p - 100}H446", "none", c, 4)
    b += pane(186, 86, 228, 228, 18)
    return b + "".join(f'<rect x="{300 - s}" y="{200 - s}" width="{2 * s}" height="{2 * s}" rx="{s * .2:.0f}" fill="none" stroke="#efc777" stroke-width="1.6" opacity="{o}"/>' for s, o in ((90, .3), (68, .55), (47, .85))) + '<rect x="273" y="173" width="54" height="54" rx="10" fill="url(#gold)"/>' + path("M288 192l9 8-9 8M302 209h11", "none", "#2a1c04", 3.4)


def vault():
    b = glow(300, 200, 230, "pale") + ring(300, 200, 158, "#2b2a28", 22) + ring(300, 200, 169, "url(#edge)", 1.4)
    b += "".join(dot(300 + 158 * cos(k * pi / 6), 200 + 158 * sin(k * pi / 6), 6, "url(#silver)") for k in range(12))
    b += dot(300, 200, 134, "url(#glass)", 'stroke="url(#edge)" stroke-width="1.6"') + ring(300, 200, 104, "#efc777", 1.3, 'stroke-dasharray="2 8.9" opacity=".9"')
    b += "".join(path("M0-22V-84", "none", "url(#silver)", 9, f'transform="translate(300 200) rotate({k * 60 + 12})"') + dot(300 + 88 * sin((k * 60 + 12) * pi / 180), 200 - 88 * cos((k * 60 + 12) * pi / 180), 9, "url(#silver)") for k in range(6))
    return b + dot(300, 200, 33) + dot(300, 194, 8.5, "#2a1c04") + path("M300 196l-6 20h12z", "#2a1c04")


def layers():
    b = glow(300, 150, 220)
    plane = lambda y, f, s: path(f"M300 {y - 84}L520 {y}L300 {y + 84}L80 {y}z", f, s, 1.5)
    b += plane(278, "url(#glass)", "url(#edge)") + "".join(cube(x, y, 17) for x, y in ((190, 270), (260, 296), (330, 270), (400, 292)))
    b += "".join(path(f"M{x} {y}V{y - 128}", "none", "#efc777", 1.2, 'stroke-dasharray="3 6"') for x, y in ((190, 254), (260, 280), (330, 254), (400, 276)))
    b += plane(142, "#d79e2a22", "#efc777")
    pts = ((190, 134), (260, 158), (330, 126), (400, 150), (300, 92))
    b += "".join(path(f"M{a[0]} {a[1]}Q{(a[0] + c[0]) / 2} {min(a[1], c[1]) - 40} {c[0]} {c[1]}", "none", "#fff0cb", 1.8) for a, c in ((pts[0], pts[1]), (pts[1], pts[2]), (pts[2], pts[3]), (pts[0], pts[4]), (pts[4], pts[3])))
    return b + "".join(dot(x, y, 7) for x, y in pts)


def race():
    b = glow(470, 120, 200)
    for y in (196, 356):
        b += path(f"M0 {y}H600", "none", "url(#shine)", 1.3) + path(f"M0 {y + 10}H600", "none", "#5b5953", 1, 'stroke-dasharray="16 14"')
    b += "".join(path(f"M{x} {y}h{w}", "none", "url(#shine)", 2.4) for x, y, w in ((120, 70, 210), (60, 108, 280), (150, 144, 190)))      # the quick one
    b += group(path("M0-84 46-4 0 24-46-4z", "url(#silver)") + path("M0-84V24L46-4z", "#6f727a") + path("M-46 10 0 38 46 10 0 74z", "url(#silver)") + path("M0 38V74L46 10z", "#6f727a"), 'transform="translate(418 116) rotate(12)"')
    b += path("M150 344a72 62 0 0 1 144 0z", "url(#face)", "#fff0cb", 1.4)                                                             # the steady one
    b += path("M222 282v62M186 290l14 26-14 28M258 290l-14 26 14 28M200 316h44M154 322l46-6M290 322l-46-6", "none", "#fff0cb", 1.5, 'opacity=".7"')
    b += path("M292 336c8-24 38-28 44-10 4 14-14 20-42 18z", "url(#gold)") + dot(322, 326, 2.6, "#2a1c04") + path("M166 344h26v12h-26zM250 344h26v12h-26zM151 338l-16 6 17 4z", "#a87320")
    return b


def trail():
    b = glow(410, 128, 220) + dot(410, 130, 40) + hills(21, 190, 44, "#24201a", rough=.7) + hills(22, 246, 40, "#181613", rough=.6) + hills(27, 306, 36, "#0c0b0b", rough=.4)
    b += path("M214 410C250 360 420 366 382 326S214 306 250 276 366 262 356 236", "none", "url(#gold)", 4.5)
    antler = "M-7-20C-10-44-40-46-44-88M-34-62C-50-64-62-72-66-90M-20-44C-26-56-24-72-18-84M7-20C10-44 40-46 44-88M34-62C50-64 62-72 66-90M20-44C26-56 24-72 18-84"
    deer = path("M-30 120C-26 70-20 40-14 26L-8 40Q0 48 8 40L14 26C20 40 26 70 30 120z", "#0b0a0a", "#efc777", 1, 'stroke-opacity=".5"')
    deer += path("M-14-12C-16 6-9 34-6 40Q0 46 6 40C9 34 16 6 14-12 8-24-8-24-14-12z", "#121110", "#efc777", 1.2) + path("M-13-12C-26-22-38-20-42-14-34-4-22-2-13-4zM13-12C26-22 38-20 42-14 34-4 22-2 13-4z", "#121110", "#efc777", 1.2)
    return b + group(path(antler, "none", "url(#silver)", 4) + deer, 'transform="translate(118 306)"')


def pines():
    b = stars(6, 40, 150) + glow(220, 150, 230, "pale") + path("M-10 300 120 160 176 214 270 92 372 226 430 176 610 320V410H-10z", "#201f1f") + path("M-10 300 120 160 176 214 270 92 372 226 430 176 610 320", "none", "url(#edge)", 1.6)
    b += path("M270 92 306 140 284 152 268 136 250 156 234 140z", "url(#silver)") + path("M120 160 140 180 122 188 104 178z", "url(#silver)")
    tree = lambda x, y, k: group(path("M0-100 22-58H12L32-24H18L40 10H-40L-18-24H-32L-12-58H-22z", "#0a0a0a", "#efc777", 1, 'stroke-opacity=".45"'), f'transform="translate({x} {y}) scale({k})"')
    b += glow(330, 330, 130) + "".join(tree(x, y, k) for x, y, k in ((40, 340, 1.1), (110, 352, .85), (470, 344, 1), (548, 346, 1.3), (180, 350, .6), (415, 346, .62)))
    b += path("M-10 346Q300 326 610 346V410H-10z", "#070707") + path("M-10 346Q300 326 610 346", "none", "url(#shine)", 1.4)
    return b + "".join(dot(x, 302, 6.5) + path(f"M{x} 311c-9 0-9 8-8 14l3 14h10l3-14c1-6 1-14-8-14z", "url(#gold)") for x in (288, 318))


def platter():
    b = glow(270, 200, 230, "pale") + dot(270, 200, 158, "url(#glass)", 'stroke="url(#edge)" stroke-width="1.6"')
    q = random.Random(2)
    for r in (140, 120, 100, 80):
        a, c = 0.0, 2 * pi * r
        while a < c - 30:
            w = q.uniform(26, 92)
            w = min(w, c - a - 6)
            b += f'<circle cx="270" cy="200" r="{r}" fill="none" stroke="{q.choice(("#efc777", "#a87320", "#77746d", "#4b4843", "#d4d7dd"))}" stroke-width="12" stroke-dasharray="{w:.0f} {c:.0f}" transform="rotate({360 * a / c:.1f} 270 200)" opacity=".85"/>'
            a += w + 6
    b += dot(270, 200, 44, "url(#silver)") + dot(270, 200, 16, "#171513")
    return b + path("M506 330 494 344 338 224 346 212z", "url(#silver)") + dot(498, 336, 24, "#2b2a28", 'stroke="url(#edge)" stroke-width="1.6"') + dot(498, 336, 9) + dot(342, 218, 7)


def letters():
    b = glow(420, 170, 230)
    b += "".join(path(f"M{x} {y}H{x + w}", "none", "url(#shine)", 2) for x, y, w in ((20, 120, 190), (0, 214, 230), (40, 306, 170)))
    def mail(x, y, k, a, lit):
        return group(f'<rect x="-80" y="-52" width="160" height="104" rx="9" fill="url(#{"face" if lit else "glass"})" stroke="{"#fff0cb" if lit else "url(#edge)"}" stroke-width="1.6"/>' + path("M-77-47 0 14 77-47M-77 48-22-4M77 48 22-4", "none", "#fff0cb" if lit else "#d4d7dd", 2.2), f'transform="translate({x} {y}) rotate({a}) scale({k})"')
    return b + mail(196, 128, .72, -9, False) + mail(220, 296, .85, 7, False) + mail(404, 196, 1.45, -6, True)


def fingerprint():
    q, b = random.Random(7), glow(300, 200, 220)
    for i in range(13):
        r = 12 + i * 12
        turn, c = q.uniform(0, 360), 2 * pi * r
        gap = q.uniform(.08, .2)
        b += f'<ellipse cx="300" cy="{200 + i * 1.4:.1f}" rx="{r * .8:.1f}" ry="{r}" fill="none" stroke="{("#efc777", "#fff0cb", "#c48a26", "#d4d7dd")[i % 4]}" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="{46 - gap * 100:.0f} {gap * 60:.0f} {40 - gap * 40:.0f} {14 + gap * 80:.0f}" stroke-dashoffset="{turn:.0f}" opacity="{1 - i * .045:.2f}"/>'
    return b


def barter():
    b = glow(486, 196, 190) + path("M60 292H540", "none", "url(#shine)", 1.4)
    fan = "".join(path(f"M0 58L{n(66 * sin(a))} {n(-60 * cos(a) + 6)}", "none", "#5b5953", 2) for a in (-1.2, -.8, -.4, 0, .4, .8, 1.2))
    b += group(path("M-16 58C-90 10-70-58 0-62 70-58 90 10 16 58z", "url(#silver)") + fan + path("M-20 58h40l-6 14h-28z", "#b9bcc4"), 'transform="translate(122 212)"')
    b += "".join(path(f"M{x} 206h34m-10-9 10 9-10 9", "none", "#efc777", 3) for x in (204, 386)) + coin(312, 206, 58, False) + path("M297 191h30v30h-30z", "#1a1203", "#fff0cb", 1.6)
    return b + cube(492, 212, 60, True)


def plain():
    return glow(300, 200, 240) + "".join(ring(300, 200, r, "url(#gold)", 1.4, f'opacity="{o}"') for r, o in ((40, .9), (80, .6), (120, .35), (160, .2)))


SCENES = {
    "the-universe-economics-and-progress": universe, "bitcoin-bitvm-and-crypto": circuit, "common-bitcoin-misconceptions": mirage, "adhd-the-hidden-superpower": focus,
    "bitcoin-mining-and-energy-usage": turbines, "bitcoin-creation-and-purpose": genesis, "bitcoin-master-class-2023-attributes": scales, "bitcoin-master-class-2023": roadmap,
    "bitcoin-master-class-2023-currency": stacks, "the-bigger-picture": moon, "bitcoin-and-lightning-network-round": network, "linux-window-managers": windows,
    "longevity-and-living-a-balanced-life": cairn, "bitcoin-energy-usage": pylons, "blockchain-protocol-changes-and-governance": fork, "linux-kernel-management": kernel,
    "filevault-for-macos": vault, "bitcoin-and-lightning-network": layers, "cardano-and-ethereum-a-tale-of-the-21-10-11": race, "friday-september-17-2021-21-09-17": trail,
    "thursday-september-16-2021-21-09-16": pines, "linux-file-systems-and-their-history-21-06-15": platter, "what-is-microsoft-exchange-anyways-21-06-14": letters,
    "about-me-21-06-11": fingerprint, "cryptocurrency-origins-21-06-11": barter,
}

out = CONTENT / "files/art"
out.mkdir(parents=True, exist_ok=True)
for post in (CONTENT / "posts").glob("*.json"):
    slug = json.loads(post.read_text())["slug"]
    LIGHTS.clear()
    scene = SCENES.get(slug, plain)()
    (out / f"{slug}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" data-light="{";".join(LIGHTS)}"><defs>{DEFS}</defs>{scene}</svg>\n')
