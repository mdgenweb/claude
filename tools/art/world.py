"""Procedural world sprites. Scale standard: 1 art px = 0.25 stud. Keeper = 16x24px (4x6 studs).
Bed footprint 26x14px, plants <= 18x22px, trees 56-72px wide, lodge 84px wide."""
import math
import random
from PIL import Image
import draw as D
from palette import col, key


def _stem(img, x0, y0, x1, y1, ramp="moss", i=2):
    D.line(img, x0, y0, x1, y1, col(ramp, i))


# ---------------- plants: stage 0 sprout, 1 growing, 2 ripe. Canvas 24x28, base at y=26 ----------------
# Silhouette language: mint = low round mound, puffcap = domes, thistle = upward spikes, lanternbell = tall + hanging lights.
BX, BY = 12, 26


def sprigmint(stage, seed=1):
    img = D.new(24, 28)
    rnd = random.Random(seed)
    if stage == 0:
        _stem(img, BX, BY, BX, BY - 4)
        D.blob(img, BX - 3, BY - 5, 3, 2, "moss", 3, 6, bias=0.3)
        D.blob(img, BX + 3, BY - 6, 3, 2, "moss", 3, 6, bias=0.3)
        return D.selout(img)
    n, spread, top = (8, 5, BY - 9) if stage == 1 else (20, 9, BY - 15)
    leaves = sorted([(BX + rnd.uniform(-spread, spread), rnd.uniform(top, BY - 3)) for _ in range(n)], key=lambda p: p[1])
    for x, y in leaves:
        D.blob(img, x, y, 3.2, 2.6, "moss", 2, 6, bias=0.1)
    if stage == 2:
        for _ in range(6):
            x, y = int(BX + rnd.uniform(-7, 7)), int(rnd.uniform(top, top + 6))
            D.put(img, x, y, key("W")); D.put(img, x + 1, y, key("F"))
    return D.selout(img)


def puffcap(stage, seed=2):
    img = D.new(24, 28)
    caps = {0: [(12, 22, 3.2, 2.6)], 1: [(11, 17, 5.5, 4.2), (17, 21, 3, 2.4)],
            2: [(10, 11, 7.5, 5.6), (18, 17, 4.6, 3.6), (4.5, 20, 3, 2.4)]}[stage]
    for cx, cy, rx, ry in caps:
        sw = 2 if rx > 4 else 1
        D.rect(img, int(cx) - sw, int(cy), int(cx) + sw, BY + 1, key("w"))
        D.rect(img, int(cx) + sw - 1, int(cy), int(cx) + sw, BY + 1, key("p"))
    for cx, cy, rx, ry in caps:
        D.ellipse(img, cx, cy + ry * 0.55, rx * 0.8, ry * 0.35, key("x"))  # gill underside
        D.blob(img, cx, cy, rx, ry, "petal", 0, 3, bias=0.4)
        if rx > 4:
            for ox, oy in ((-0.5, -0.3), (0.25, -0.6), (0.55, 0.0)):
                D.put(img, int(cx + rx * ox), int(cy + ry * oy), key("W"))
    return D.selout(img)


def thistle(stage, seed=3):
    img = D.new(24, 28)
    heads = {0: [], 1: [(12, 13)], 2: [(12, 6), (5, 11), (19, 10)]}[stage]
    for dx in (-6, -3, 3, 6):  # base rosette, spiky
        D.line(img, BX, BY, BX + dx, BY - 3 - (2 if abs(dx) < 4 else 0), key("M"))
        D.put(img, BX + dx, BY - 4 - (2 if abs(dx) < 4 else 0), key("g"))
    if stage == 0:
        return D.selout(img)
    for hx, hy in heads:
        _stem(img, BX, BY - 1, hx, hy + 4, "moss", 3)
    for hx, hy in heads:
        D.blob(img, hx, hy + 3, 3.4, 3, "moss", 2, 5, bias=0.2)  # bract
        for k in range(-3, 4):  # crown of florets
            tx, ty = hx + k, hy - 3 + abs(k)
            D.line(img, hx + (k > 0) - (k < 0), hy + 1, tx, ty, key("i"))
            D.put(img, tx, ty, key("I"))
        D.put(img, hx, hy - 3, key("F"))
    return D.selout(img)


def lanternbell(stage, seed=4):
    img = D.new(24, 30)
    by = 28
    for dx in (-4, 4):
        D.blob(img, BX + dx, by - 2, 3.2, 1.8, "moss", 2, 5)
    if stage == 0:
        _stem(img, BX, by, BX, by - 6); D.blob(img, BX - 1, by - 7, 2.4, 1.8, "moss", 3, 6)
        return D.selout(img)
    h = 14 if stage == 1 else 4
    pts = [(BX, by), (BX, by - 9), (BX + 1, h + 9), (BX + 4, h + 2), (BX + 7, h)]
    for a, b in zip(pts, pts[1:]):
        _stem(img, *a, *b)
    bells = [(BX + 7, h + 5)] if stage == 1 else [(BX + 7, h + 5), (BX - 6, h + 9), (BX + 1, h + 13)]
    if stage == 2:
        _stem(img, BX + 1, h + 12, BX - 6, h + 5)
    for bx, bb in bells:
        D.put(img, bx, bb - 4, key("M"))
        D.blob(img, bx, bb, 3.2, 3.4, "amber", 1, 4, bias=0.7 if stage == 2 else -0.5)
        D.put(img, bx - 1, bb + 4, key("Y" if stage == 2 else "a")); D.put(img, bx, bb + 4, key("Y" if stage == 2 else "a"))
    return D.selout(img)


def mintcap(stage=2):  # first hybrid (Sprigmint x Puffcap)
    img = D.new(24, 28)
    for x in (4, 8, 16, 20):
        D.blob(img, x, BY - 3, 3.2, 2.6, "moss", 3, 6)
    D.rect(img, 10, 13, 14, BY, key("w"))
    D.blob(img, 12, 12, 8, 5.6, "moss", 4, 6, bias=0.4)
    for x, y, k in ((8, 10, "F"), (14, 9, "F"), (12, 13, "I"), (17, 12, "W")):
        D.put(img, x, y, key(k))
    return D.selout(img)


PLANTS = {"sprigmint": sprigmint, "puffcap": puffcap, "thistlecomb": thistle, "lanternbell": lanternbell}


# ---------------- scenery ----------------
def bed(unlocked=True):
    img = D.new(36, 20)
    if unlocked:
        D.ellipse(img, 18, 11, 17, 8, col("soil", 1))
        D.blob(img, 18, 10.5, 15, 6.5, "soil", 1, 3, bias=-0.3, squash=0.6)
        for x in range(7, 30, 4):  # furrow marks
            D.line(img, x, 9 + (x % 3), x + 2, 9 + (x % 3), col("soil", 0))
        rnd = random.Random(5)
        for a in range(0, 360, 22):  # pebble ring
            t = math.radians(a + rnd.uniform(-6, 6))
            D.blob(img, 18 + math.cos(t) * 16, 11 + math.sin(t) * 7.5, 2, 1.5, "stone", 1, 4)
    else:  # bramble-choked: reads "clear me"
        D.ellipse(img, 18, 11, 17, 8, col("moss", 1))
        rnd = random.Random(9)
        for _ in range(22):
            D.blob(img, 18 + rnd.uniform(-13, 13), 10 + rnd.uniform(-5, 4), 3, 2.4, "moss", 0, 3)
        for _ in range(7):
            D.put(img, int(18 + rnd.uniform(-12, 12)), int(8 + rnd.uniform(-4, 4)), key("R"))
    return D.selout(img)


def tree(w=60, seed=1, dark=False):
    h = int(w * 0.86)
    img = D.new(w, h + 22)
    # trunk + root flare
    tx = w // 2
    for y in range(h - 10, h + 20):
        hw = 5 + max(0, y - (h + 12)) // 1
        D.rect(img, tx - hw, y, tx + hw, y + 1, col("bark", 2))
    D.rect(img, tx - 5, h - 10, tx - 2, h + 18, col("bark", 3))  # lit side
    D.rect(img, tx + 3, h - 10, tx + 6, h + 18, col("bark", 1))
    D.paste(img, D.canopy(w, h, seed, lo=0, hi=3 if dark else 6), 0, 0)
    return D.selout(img)


def bush(seed=1, flowers="I"):
    img = D.canopy(22, 15, seed, lo=2, hi=6, clumps=9)
    rnd = random.Random(seed)
    for _ in range(4):
        D.put(img, rnd.randint(4, 17), rnd.randint(3, 9), key(flowers))
    return img


def rock(seed=1, w=12):
    img = D.new(w + 2, w)
    D.blob(img, (w + 2) / 2, w * 0.55, w / 2, w * 0.42, "stone", 0, 4, bias=0.2)
    D.blob(img, (w + 2) / 2 - 2, w * 0.35, w * 0.22, w * 0.15, "moss", 3, 5)  # moss cap
    return D.selout(img)


def stepstone(seed=1):
    img = D.new(12, 7)
    D.blob(img, 6, 3.5, 5.5, 3, "stone", 1, 4, squash=0.4)
    return D.selout(img)


def lodge():
    """The Keeper's Hollow: a lived-in stump home. Signature landmark."""
    W, H = 88, 86
    img = D.new(W, H)
    cx = 44
    # stump body (cylinder shaded left-lit)
    for y in range(26, 80):
        flare = max(0, y - 70) * 1.2
        hw = 30 + flare
        for x in range(int(cx - hw), int(cx + hw)):
            nx = (x + 0.5 - cx) / hw
            i = D.shade_index(nx, 0.1, math.sqrt(max(0, 1 - nx * nx)), 4, x, y, bias=0.3)
            c = col("bark", i)
            if (x * 7 + y // 3) % 11 == 0:  # bark grain
                c = col("bark", max(0, i - 1))
            D.put(img, x, y, c)
    # mossy cap roof (ring of canopy)
    D.paste(img, D.canopy(76, 34, 7, lo=1, hi=6, clumps=40), 6, 4)
    # round door + frame
    D.ellipse(img, cx + 4, 60, 9, 11, col("bark", 0))
    D.ellipse(img, cx + 4, 61, 7.5, 9.5, col("moss", 1))
    D.rect(img, cx - 5, 62, cx + 14, 80, col("bark", 0))
    D.rect(img, cx - 3, 61, cx + 12, 80, col("moss", 1))
    D.rect(img, cx + 3, 52, cx + 5, 80, col("moss", 0))
    D.put(img, cx + 9, 68, key("A"))  # knob
    # glowing round window
    D.ellipse(img, cx - 16, 50, 6, 6, col("bark", 0))
    D.blob(img, cx - 16, 50, 4.6, 4.6, "amber", 2, 4, bias=1.0)
    D.line(img, cx - 20, 50, cx - 12, 50, col("bark", 1)); D.line(img, cx - 16, 46, cx - 16, 54, col("bark", 1))
    # hanging lantern
    D.line(img, cx + 20, 40, cx + 20, 44, col("ink", 1))
    D.blob(img, cx + 20, 47, 2.4, 3, "amber", 2, 4, bias=1)
    # mushrooms on base
    for mx, my in ((cx - 24, 76), (cx - 20, 78), (cx + 26, 74)):
        D.rect(img, mx, my, mx + 1, my + 3, key("w"))
        D.blob(img, mx + 0.5, my, 2.4, 1.6, "berry", 1, 3, bias=0.4)
    return D.selout(img)


def moth(frame=0):
    img = D.new(9, 7)
    D.rect(img, 4, 2, 5, 6, key("B"))
    wing = [(1, 1), (2, 1), (1, 2), (2, 2), (3, 2), (2, 3)] if frame == 0 else [(1, 3), (2, 3), (3, 3), (2, 4), (1, 4)]
    for x, y in wing:
        D.put(img, x + 0, y, key("W")); D.put(img, 8 - x, y, key("w"))
    D.put(img, 4, 1, key("K"))
    return img


def stairs(w=26, steps=5):
    img = D.new(w, steps * 5 + 2)
    for s in range(steps):
        y = s * 5
        D.rect(img, 0, y, w, y + 2, col("stone", 3))
        D.rect(img, 0, y + 2, w, y + 5, col("stone", 1))
        D.rect(img, 0, y + 1, w, y + 2, col("stone", 2))
    return D.selout(img)
