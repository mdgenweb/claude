"""Mock v2: WILDSHIFT as a pixel incremental. World view (clickable garden) + top resource bar + Tending panel.
World 480x270 art px drawn x4 (1920x1080); UI composed on a 640x360 grid drawn x3 (1 UI px = 3 screen px).
Composition mock, NOT an in-engine capture. Run: python3 tools/art/mock_incremental.py [crest]"""
import math
import os
import random
import sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import draw as D
import ui as U
import ui_kit as K
from palette import col, key
from sprites import KEEPER_DOWN

HERE = os.path.dirname(__file__)
SPR = lambda n: Image.open(os.path.join(HERE, "..", "..", "assets", "sprites", n + ".png"))
WW, WH = 480, 270
# garden sits in the left 2/3 so the Tending panel never hides it
BEDS = {"A": (128, 150), "B": (176, 170), "C": (232, 166), "D": (270, 138), "E": (150, 212), "F": (216, 216)}
ROOTS = [("A", "B"), ("B", "C"), ("C", "D"), ("B", "E"), ("C", "F"), ("E", "F")]
PLANTED = {"A": "sprigmint_2", "B": "puffcap_2", "C": "thistlecomb_1", "D": "lanternbell_2", "E": "sprigmint_1"}
LOCKED = {"F"}


def world(crest=False):
    img = Image.new("RGBA", (WW, WH), col("moss", 0))
    rnd = random.Random(4)
    px = img.load()
    # clearing = union of soft ellipses (irregular, not a board); light falls in from upper-left gap in canopy
    blobs = [(190, 178, 150, 78), (110, 110, 80, 48), (290, 150, 70, 60)]
    def inside(x, y, pad=0):
        return any(((x - a) / (c - pad)) ** 2 + ((y - b) / (d - pad)) ** 2 <= 1 for a, b, c, d in blobs)
    for y in range(WH):
        for x in range(WW):
            if inside(x, y):
                edge = not inside(x, y, 12)
                light = (x + y) < 330 and not edge
                base = 3 if not edge else 2
                # sparse, calm dither patches (no camo): lighter where sunlight lands
                if light and D.BAYER4[y % 4][x % 4] < 3 and ((x // 24 + y // 18) % 3 == 0):
                    base += 1
                px[x, y] = col("moss", base)
            else:
                px[x, y] = col("moss", 1 if D.BAYER4[y % 4][x % 4] < 2 and inside(x, y, -8) else 0)
    # hand-like grass blades and tiny flowers, avoiding beds
    def near_bed(x, y, r=22):
        return any(abs(x - bx) < r and abs(y - by) < r * 0.6 for bx, by in BEDS.values())
    for _ in range(420):
        x, y = rnd.randrange(WW), rnd.randrange(WH)
        if inside(x, y, 6) and not near_bed(x, y):
            D.put(img, x, y, key("g")); D.put(img, x, y - 1, key("G")); D.put(img, x + 2, y, key("g")); D.put(img, x + 2, y - 2, key("G"))
            D.put(img, x + 1, y + 1, col("moss", 2))
    for _ in range(46):
        x, y = int(rnd.gauss(100, 50)), int(rnd.gauss(110, 26))
        if inside(x, y, 8) and not near_bed(x, y):
            c = rnd.choice("WFIy")
            D.put(img, x, y, key(c)); D.put(img, x, y + 1, key("M"))
    # dirt path: lodge door -> garden -> off-screen bottom
    path = [(96, 92), (104, 110), (122, 124), (150, 132), (176, 140), (196, 190), (186, 236), (176, 270)]
    for (x0, y0), (x1, y1) in zip(path, path[1:]):
        n = int(math.dist((x0, y0), (x1, y1)))
        for s in range(n):
            t = s / n
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for dx in range(-4, 5):
                for dy in range(-2, 3):
                    if dx * dx / 16 + dy * dy / 4 <= 1 and not near_bed(int(x + dx), int(y + dy), 18):
                        c = col("soil", 2) if dy < 1 else col("soil", 1)
                        if (int(x + dx) * 5 + int(y + dy) * 3) % 17 == 0:
                            c = col("soil", 3)
                        D.put(img, int(x + dx), int(y + dy), c)
    # root network (the game's signature: what grows next to what matters)
    for a, b in ROOTS:
        (x0, y0), (x1, y1) = BEDS[a], BEDS[b]
        n = int(math.dist((x0, y0), (x1, y1)))
        for s in range(n):
            t = s / n
            x = x0 + (x1 - x0) * t
            y = y0 + (y1 - y0) * t + math.sin(t * math.pi * 2) * 3 + 2
            if 0.22 < t < 0.78:
                if crest:
                    D.put(img, int(x), int(y), col("dew", 3 if (s // 3) % 2 else 2)); D.put(img, int(x), int(y) + 1, col("dew", 1))
                else:
                    D.put(img, int(x), int(y), col("bark", 2)); D.put(img, int(x), int(y) + 1, col("bark", 0))
                if s % 11 == 0:
                    D.put(img, int(x) + 1, int(y) - 1, col("bark", 3) if not crest else col("dew", 4))
    # dew spring
    D.ellipse(img, 300, 214, 26, 11, col("stone", 1))
    D.ellipse(img, 300, 213, 24, 9.5, col("stone", 2))
    D.blob(img, 300, 214, 22, 8.5, "dew", 0, 4 if crest else 3, bias=0.4 if not crest else 1.1, squash=0.25)
    for x, y in ((290, 211), (291, 211), (309, 216), (300, 209)):
        D.put(img, x, y, key("E"))

    draws = []
    def add(spr, bx, by, sh=True):
        s = SPR(spr) if isinstance(spr, str) else spr
        draws.append((by, s, bx - s.width // 2, by - s.height, sh))
    for k, (x, y) in BEDS.items():
        b = SPR("bed_bramble" if k in LOCKED else "bed")
        img.alpha_composite(b, (x - 18, y - 11))
        if k in PLANTED:
            add(PLANTED[k], x, y + 3, sh=False)
    add("lodge", 92, 100)
    for x, y, t in [(20, 70, 1), (170, 38, 0), (232, 30, 2), (300, 50, 1), (350, 84, 0), (360, 150, 2), (10, 150, 2),
                    (140, 22, 2), (40, 12, 0), (290, 2, 0), (386, 40, 2), (380, 210, 1), (60, 200, 0)]:
        add(f"tree_{t}", x, y)
    for x, y, t in [(10, 300, 1), (90, 320, 0), (300, 312, 2), (380, 290, 0)]:
        add(f"tree_dark_{t}", x, y)
    for x, y, b in [(40, 116, 0), (150, 96, 1), (262, 96, 2), (330, 188, 0), (90, 176, 2), (250, 240, 1), (28, 236, 1)]:
        add(f"bush_{b}", x, y)
    for x, y, r in [(70, 134, 1), (322, 230, 0), (108, 242, 2), (262, 196, 1)]:
        add(f"rock_{r}", x, y)
    add(K.A(KEEPER_DOWN), 196, 196)
    for by, s, x, y, sh in sorted(draws, key=lambda d: d[0]):
        if sh:
            D.shadow(img, x + s.width / 2, by - 1, s.width * 0.3, 3)
        img.alpha_composite(s, (int(x), int(y)))
    # critter: lantern moth on its route between beds
    img.alpha_composite(SPR("moth_0"), (246, 128))
    for i, (x, y) in enumerate(((243, 133), (239, 135), (234, 136))):
        D.put(img, x, y, key("y" if i == 0 else "A"))
    if crest:
        r2 = random.Random(1)
        for k, (x, y) in BEDS.items():
            if k not in LOCKED:
                for _ in range(6):
                    D.put(img, x + r2.randint(-14, 14), y - r2.randint(8, 30), key(r2.choice("eEV")))
    return img


def ui(crest=False):
    """640x360 UI layer."""
    U_W, U_H = 640, 360
    img = D.new(U_W, U_H)
    T = K.label
    # --- top resource bar ---
    def counter(ic, val, rate, x, w):
        well = K.inset(w, 20)
        well.alpha_composite(K.icon(ic), (2, 2))
        well.alpha_composite(T(val), (21, 4))
        if rate:
            well.alpha_composite(U.text(rate, col("moss", 5)), (21, 12)) if False else None
        img.alpha_composite(well, (x, 6))
        if rate:
            r = U.text(rate, col("moss", 6))
            img.alpha_composite(r, (x + w - r.width - 4, 13))
    counter("sprig", "12,840", "+86/S", 6, 104)
    counter("dew", "18", "", 114, 48)
    # tide: bloom + bar (signature)
    img.alpha_composite(U.tide_flower(5 if crest else 3), (U_W // 2 - 70, 4))
    img.alpha_composite(T("CREST! X2" if crest else "TIDE: FLOW"), (U_W // 2 - 44, 6))
    img.alpha_composite(K.bar(84, 1.0 if crest else 0.62, "dew"), (U_W // 2 - 44, 16))
    img.alpha_composite(K.button(22, 22, "plain", "normal", ic="bell"), (U_W // 2 + 46, 3))
    # --- Tending panel (right) ---
    pw, ph = 214, 316
    px0, py0 = U_W - pw - 6, 36
    p = K.panel(pw, ph)
    tabs = [("TENDING", True), ("SEEDS", False), ("CRITTERS", False)]
    x = 8
    for t, on in tabs:
        b = K.button(U.text_w(t) + 12, 17, "gold" if on else "plain", "pressed" if on else "normal", label=t)
        p.alpha_composite(b, (x, 7)); x += b.width + 2
    # buy amount toggle
    x = 8
    p.alpha_composite(T("BUY"), (x, 30))
    for i, t in enumerate(("X1", "X10", "MAX")):
        b = K.button(24, 14, "gold" if i == 0 else "plain", "pressed" if i == 0 else "normal", label=t)
        p.alpha_composite(b, (30 + i * 26, 26))
    rows = [
        ("can", "WATERING CAN", "LV 4", "GROW SPEED +20%", ("buy", "normal", "1.2K"), 0.4),
        ("sickle", "KEEN SICKLE", "LV 2", "+1 SPRIG PER PICK", ("buy", "hover", "340"), 0.2),
        ("moth", "LANTERN MOTH", "LV 0", "PICKS RIPE BEDS /6S", ("buy", "disabled", "2.5K"), 0.0),
        ("bell", "TIDE BELL", "LV 1", "RING FOR CREST", ("dew", "normal", "5"), 0.1),
        ("bag", "ROOT REACH", "", "LINK TWO BEDS", ("buy", "locked", ""), 0.0),
    ]
    for i, (ic, name, lv, eff, (v, st, price), prog) in enumerate(rows):
        y = 46 + i * 52
        row = K.inset(pw - 16, 48)
        well = K.inset(24, 24); well.alpha_composite(K.icon(ic), (4, 4))
        row.alpha_composite(well, (4, 5))
        row.alpha_composite(T(name, col("paper", 4) if st != "locked" else col("stone", 2)), (32, 5))
        if lv:
            l = U.text(lv, col("amber", 3)); row.alpha_composite(l, (row.width - l.width - 6, 5))
        row.alpha_composite(U.text(eff if st != "locked" else "REACH 3 DISCOVERIES", col("moss", 6) if st != "locked" else col("stone", 2)), (32, 16))
        row.alpha_composite(K.bar(row.width - 80, prog), (32, 30))
        ic2 = "dew" if v == "dew" else "sprig"
        b = K.button(44, 20, v, st, label=price or None, ic=None)
        bi = D.new(44, 20); bi.alpha_composite(b, (0, 0))
        row.alpha_composite(bi, (row.width - 48, 25))
        p.alpha_composite(row, (8, y))
    img.alpha_composite(p, (px0, py0))
    # --- objective (bottom-left), compact ---
    o = K.panel(150, 34)
    o.alpha_composite(U.text("NEXT", col("amber", 3)), (10, 8))
    o.alpha_composite(T("GROW A LANTERNBELL"), (10, 18))
    o.alpha_composite(K.bar(40, 0.66), (100, 8))
    img.alpha_composite(o, (6, U_H - 40))
    # --- side buttons (journal / satchel / settings) ---
    for i, ic in enumerate(("bag", "moth", "bell")):
        pass
    img.alpha_composite(K.button(24, 24, "plain", "normal", ic="bag"), (6, 32))
    img.alpha_composite(K.button(24, 24, "plain", "normal", ic="moth"), (6, 60))
    return img


def floaters(world_img_big, crest):
    """Harvest pop-numbers in UI px over world (ui-space coords)."""
    pass


def render(crest=False):
    w = world(crest).resize((WW * 4, WH * 4), Image.NEAREST)
    u = ui(crest)
    # world-anchored UI: harvest pop + bed tooltip (UI px, positioned from world px *4/3)
    tip = K.panel(84, 34)
    tip.alpha_composite(K.label("PUFFCAP"), (9, 8))
    tip.alpha_composite(U.text("RIPE  +4", col("moss", 6)), (9, 19))
    bx, by = BEDS["B"]
    u.alpha_composite(tip, (int(bx * 4 / 3) - 42, int(by * 4 / 3) - 76))
    pop = U.text("+12" if not crest else "+24", col("paper", 4), shadow=col("ink", 0))
    ax, ay = BEDS["A"]
    u.alpha_composite(K.icon("sprig"), (int(ax * 4 / 3) - 12, int(ay * 4 / 3) - 58))
    u.alpha_composite(pop, (int(ax * 4 / 3) + 6, int(ay * 4 / 3) - 54))
    big = u.resize((640 * 3, 360 * 3), Image.NEAREST)
    w.alpha_composite(big)
    name = "mock_incremental" + ("_crest" if crest else "")
    w.save(os.path.join(HERE, "..", "..", "assets", "mock", name + ".png"))


if __name__ == "__main__":
    render("crest" in sys.argv)
