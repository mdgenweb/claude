"""Representative art test: composes the vertical-slice clearing at the real gameplay framing
(640x360 art px, shown x3 = 1080p) with HUD, to judge scale/palette/hierarchy TOGETHER.
This is a composition mock, NOT an in-engine capture. Run: python3 tools/art/art_test.py [crest] [shop] [phone]"""
import math
import os
import random
import sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import draw as D
import world as Wd
import ui as U
from palette import col, key
from sprites import KEEPER_DOWN

W, H = 640, 360
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "mock")

# ---- layout (shared with Roblox Hollow layout: src/shared/HollowLayout.luau uses the same px coords /4 = studs) ----
BEDS = {"A": (214, 196), "B": (272, 222), "C": (344, 224), "D": (404, 196), "E": (246, 268), "F": (372, 270)}
ROOTS = [("A", "B"), ("B", "C"), ("C", "D"), ("B", "E"), ("C", "F"), ("E", "F")]
PLANTED = {"A": "sprigmint_2", "B": "puffcap_2", "C": "thistlecomb_1", "D": "lanternbell_2", "E": "sprigmint_1"}
LOCKED = {"F"}
PLATEAU = (320, 196, 268, 132)  # cx, cy, rx, ry


def in_plateau(x, y, pad=0):
    cx, cy, rx, ry = PLATEAU
    return ((x - cx) / (rx - pad)) ** 2 + ((y - cy) / (ry - pad)) ** 2 <= 1


def ground(img, crest):
    rnd = random.Random(3)
    px = img.load()
    # value noise for grass patches
    g = [[rnd.random() for _ in range(W // 16 + 2)] for _ in range(H // 16 + 2)]
    def noise(x, y):
        gx, gy = x / 16, y / 16
        x0, y0 = int(gx), int(gy)
        fx, fy = gx - x0, gy - y0
        a = g[y0][x0] * (1 - fx) + g[y0][x0 + 1] * fx
        b = g[y0 + 1][x0] * (1 - fx) + g[y0 + 1][x0 + 1] * fx
        return a * (1 - fy) + b * fy
    cx, cy, rx, ry = PLATEAU
    for y in range(H):
        for x in range(W):
            n = noise(x, y)
            d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if d <= 1:
                i = 3 + (1 if n > 0.62 else 0) - (1 if n < 0.3 else 0)
                if d > 0.82:
                    i -= 1  # darker rim toward forest = vignette by value, not overlay
                b = D.BAYER4[y % 4][x % 4]
                if 0.58 < n < 0.62 and b < 6:
                    i += 1
                px[x, y] = col("moss", max(1, i))
            else:
                px[x, y] = col("moss", 1 if n > 0.5 else 0)
    # tufts + flowers (denser near lodge, sparse in work area for readability)
    for _ in range(520):
        x, y = rnd.randrange(W), rnd.randrange(H)
        if in_plateau(x, y, 8) and not near_bed(x, y, 18):
            D.put(img, x, y, key("G")); D.put(img, x - 1, y - 1, key("g")); D.put(img, x + 1, y - 1, key("G"))
    for _ in range(70):
        x, y = int(rnd.gauss(320, 90)), int(rnd.gauss(150, 30))
        if in_plateau(x, y, 10) and not near_bed(x, y, 20):
            D.put(img, x, y, key(rnd.choice("WFIy")))


def near_bed(x, y, r):
    return any(abs(x - bx) < r + 6 and abs(y - by) < r for bx, by in BEDS.values())


def cliff(img):
    cx, cy, rx, ry = PLATEAU
    for x in range(W):
        t = (x - cx) / rx
        if abs(t) >= 1:
            continue
        ytop = int(cy + ry * math.sqrt(1 - t * t))
        depth = 22
        for y in range(ytop, min(H, ytop + depth)):
            k = y - ytop
            strata = (k + (x // 7) % 3) // 6
            c = col("soil", 3 - min(3, strata)) if k > 1 else col("moss", 2)
            if k in (2, 3) and (x * 13) % 7 < 3:
                c = col("moss", 1)  # moss drips
            if (x // 9 + k // 5) % 5 == 0 and k > 4:
                c = col("soil", 0)
            D.put(img, x, y, c)
        D.put(img, x, ytop - 1, col("moss", 5))  # lit rim


def roots(img, crest):
    for a, b in ROOTS:
        (x0, y0), (x1, y1) = BEDS[a], BEDS[b]
        steps = int(math.dist((x0, y0), (x1, y1)))
        for s in range(steps):
            t = s / steps
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t + math.sin(t * math.pi * 3) * 2.5 + 3
            if near_bed(int(x), int(y) - 3, 6) and (t < 0.2 or t > 0.8):
                continue
            c = col("dew", 2 if s % 6 < 3 else 3) if crest else col("bark", 1)
            D.put(img, int(x), int(y), c)
            if not crest:
                D.put(img, int(x), int(y) + 1, col("moss", 2))


def scene(crest=False):
    img = Image.new("RGBA", (W, H), col("moss", 0))
    ground(img, crest)
    cliff(img)
    roots(img, crest)
    S = lambda n: Image.open(os.path.join(OUT, "..", "sprites", n + ".png"))
    drawables = []  # (base_y, sprite, x, y)
    def add(name_or_img, bx, by, shadow=True):
        s = S(name_or_img) if isinstance(name_or_img, str) else name_or_img
        drawables.append((by, s, bx - s.width // 2, by - s.height, shadow))
    # stairs + path
    st = S("stairs"); img.alpha_composite(st, (180, 318))
    for i, (x, y) in enumerate([(196, 312), (206, 296), (222, 282), (300, 252), (312, 240), (322, 170), (330, 148)]):
        img.alpha_composite(S("stepstone"), (x - 6, y - 3))
    # beds
    for k, (x, y) in BEDS.items():
        b = S("bed_bramble" if k in LOCKED else "bed")
        img.alpha_composite(b, (x - 14, y - 9))
        if k in PLANTED:
            add(PLANTED[k], x, y + 2, shadow=False)
    # landmarks
    add("lodge", 322, 138)
    rnd = random.Random(8)
    back = [(70, 92, 2), (130, 70, 1), (196, 58, 0), (450, 60, 0), (520, 74, 2), (586, 100, 1), (40, 170, 1), (612, 190, 2),
            (250, 40, 2), (395, 42, 1), (16, 120, 0), (626, 136, 0)]
    for x, y, t in back:
        add(f"tree_{t}", x, y)
    front = [(20, 372, 2), (100, 392, 1), (560, 390, 2), (636, 360, 0), (480, 420, 1)]
    for x, y, t in front:
        add(f"tree_{t}", x, y)
    for x, y, b in [(150, 150, 0), (480, 140, 1), (118, 232, 2), (520, 250, 0), (430, 300, 2), (150, 280, 1), (268, 150, 2)]:
        add(f"bush_{b}", x, y)
    for x, y, r in [(176, 238, 1), (462, 226, 0), (96, 196, 2), (548, 190, 1)]:
        add(f"rock_{r}", x, y)
    # dew spring
    D.ellipse(img, 504, 200, 22, 10, col("stone", 1))
    D.blob(img, 504, 200, 20, 8.5, "dew", 0, 3 if not crest else 4, bias=0.3 if not crest else 1.0, squash=0.3)
    D.put(img, 496, 197, key("E")); D.put(img, 497, 197, key("E")); D.put(img, 512, 203, key("e"))
    # keeper + moth
    add(D.selout(D.ascii_sprite(KEEPER_DOWN)), 304, 252)
    for by, s, x, y, sh in sorted(drawables, key=lambda d: d[0]):
        if sh:
            D.shadow(img, x + s.width / 2, by - 1, s.width * 0.32, 3)
        img.alpha_composite(s, (int(x), int(y)))
    m = S("moth_0"); img.alpha_composite(m, (386, 176))
    D.put(img, 383, 182, key("y")); D.put(img, 380, 184, key("A"))  # faint light trail
    if crest:  # crest: dew motes rise from beds, lanternbells flare
        r2 = random.Random(1)
        for k, (x, y) in BEDS.items():
            if k in LOCKED:
                continue
            for _ in range(5):
                D.put(img, x + r2.randint(-12, 12), y - r2.randint(6, 24), key(r2.choice("eEV")))
    return img


def hud(img, crest=False, shop=False, ui=1):
    """UI drawn on the same pixel grid. ui = UI px multiplier relative to world px (1 on 1080p mock)."""
    T = lambda s, c=U.INK: U.text(s, c)
    img.alpha_composite(U.counter_tag("sprig", "1,284"), (6, 2))
    img.alpha_composite(U.counter_tag("dew", "18"), (68, 2))
    # objective card
    obj = U.panel(118, 30)
    obj.alpha_composite(T("NEXT"), (6, 5))
    obj.alpha_composite(T("GROW A LANTERNBELL", col("moss", 2)), (6, 15))
    img.alpha_composite(obj, (6, 26))
    # tide bloom
    ph = 5 if crest else 3
    img.alpha_composite(U.tide_flower(ph), (W // 2 - 11, 4))
    lab = T("CREST X2" if crest else "FLOW", col("dew", 4) if crest else col("paper", 4))
    img.alpha_composite(lab, (W // 2 - lab.width // 2, 28))
    # contextual bed tip (world-anchored)
    tip = U.panel(66, 30)
    tip.alpha_composite(T("PUFFCAP"), (6, 5))
    tip.alpha_composite(T("RIPE +4", col("moss", 2)), (6, 15))
    img.alpha_composite(tip, (272 - 33, 222 - 52))
    # action rail bottom-right
    for i, (ic, st) in enumerate([("seed", "hover" if shop else "normal"), ("journal", "normal"), ("trowel", "normal")]):
        b = U.button(22, 22, st, "paper", icon=ic)
        img.alpha_composite(b, (W - 30 - i * 26, H - 30))
    if shop:
        shop_panel(img)


def shop_panel(img):
    pw, ph = 176, 214
    p = U.panel(pw, ph)
    p.alpha_composite(U.text("SEED SATCHEL"), (10, 8))
    tabs = [("SEEDS", True), ("TENDING", False)]
    x = 10
    for t, on in tabs:
        b = U.button(U.text_w(t) + 10, 13, "pressed" if on else "normal", "paper", label=t)
        p.alpha_composite(b, (x, 20)); x += b.width + 3
    rows = [("sprigmint_2", "SPRIGMINT", "FAST. 8S", "12", "normal"),
            ("puffcap_2", "PUFFCAP", "LOVES SHADE", "60", "normal"),
            ("thistlecomb_2", "THISTLECOMB", "+15% NEIGHBOURS", "180", "disabled"),
            ("lanternbell_2", "LANTERNBELL", "SLOW. GLOWS", "", "locked")]
    for i, (spr, name, desc, price, st) in enumerate(rows):
        y = 40 + i * 40
        row = D.new(pw - 20, 36)
        D.rect(row, 0, 0, row.width, row.height, col("paper", 3))
        D.rect(row, 0, row.height - 1, row.width, row.height, col("paper", 2))
        s = Image.open(os.path.join(OUT, "..", "sprites", spr + ".png"))
        row.alpha_composite(s, (2, max(0, 32 - s.height)))
        row.alpha_composite(U.text(name), (24, 6))
        row.alpha_composite(U.text(desc, col("bark", 2)), (24, 17))
        b = U.button(36, 15, st, "moss", label=price if price else None, icon="sprig" if price else None)
        if st == "locked":
            b = U.button(36, 15, "locked", "moss")
        row.alpha_composite(b, (row.width - 38, 19))
        p.alpha_composite(row, (10, y))
    img.alpha_composite(p, (W - pw - 8, 40))


def render(crest=False, shop=False, name="art_test"):
    img = scene(crest)
    hud(img, crest, shop)
    big = img.resize((W * 3, H * 3), Image.NEAREST)
    big.save(os.path.join(OUT, name + ".png"))
    return big


if __name__ == "__main__":
    a = sys.argv[1:]
    render("crest" in a, "shop" in a, "art_test" + ("_crest" if "crest" in a else "") + ("_shop" if "shop" in a else ""))
