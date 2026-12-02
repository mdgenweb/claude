"""Field-Journal UI kit. UI language: ink outline + paper + one accent per state.
All pieces are 9-slice friendly (corner size noted) and authored at 1 UI px (rendered x2/x3 integer only)."""
import draw as D
from palette import col, key
from sprites import FONT, ICONS

INK, INK2 = col("ink", 0), col("ink", 1)


def text(s, c=INK, shadow=None):
    s = s.upper()
    widths = [len(FONT.get(ch, FONT["?"])[0]) for ch in s]
    w = sum(widths) + len(s) - 1
    img = D.new(max(1, w + (1 if shadow else 0)), 7 + (1 if shadow else 0))
    x = 0
    for ch, cw in zip(s, widths):
        g = FONT.get(ch, FONT["?"])
        for yy, row in enumerate(g):
            for xx, p in enumerate(row):
                if p == "#":
                    if shadow:
                        D.put(img, x + xx, yy + 1, shadow)
                    D.put(img, x + xx, yy, c)
        x += cw + 1
    return img


def text_w(s):
    return text(s).width


def panel(w, h, accent="amber"):
    """Journal page. 9-slice corner = 6px. Ink frame, paper body, ruled inner border, pinned corners, 2px drop shadow."""
    img = D.new(w, h)
    D.rect(img, 2, 2, w, h, INK2[:3] + (255,))                      # drop shadow
    D.rect(img, 0, 0, w - 2, h - 2, INK)                            # frame
    D.rect(img, 1, 1, w - 3, h - 3, col("paper", 4))                # page
    D.rect(img, 1, h - 5, w - 3, h - 3, col("paper", 2))            # page thickness (bottom)
    D.rect(img, 1, h - 4, w - 3, h - 3, col("paper", 1))
    for x in range(3, w - 5):                                       # ruled inner border (dotted = stitched)
        if x % 2 == 0:
            D.put(img, x, 3, col("paper", 2)); D.put(img, x, h - 7, col("paper", 2))
    for y in range(3, h - 7):
        if y % 2 == 0:
            D.put(img, 3, y, col("paper", 2)); D.put(img, w - 6, y, col("paper", 2))
    for x, y in ((2, 2), (w - 5, 2)):                               # corner pins
        D.put(img, x, y, col(accent, 2)); D.put(img, x + 1, y + 1, col(accent, 0))
        D.put(img, x + 1, y, col(accent, 3)); D.put(img, x, y + 1, col(accent, 1))
    return img


def button(w, h, state="normal", variant="paper", label=None, icon=None):
    """Pressed tag button. States: normal/hover/pressed/disabled/locked. Variants: paper (neutral), moss (confirm/buy)."""
    img = D.new(w, h)
    down = 1 if state == "pressed" else 0
    face = {"paper": ("paper", 3, 4, 1), "moss": ("moss", 4, 5, 2)}[variant]
    ramp, fi, hi, lo = face
    if state in ("disabled", "locked"):
        ramp, fi, hi, lo = "stone", 2, 3, 1
    if not down:
        D.rect(img, 1, 2, w, h, INK2)                                # cast edge (depth 1px)
    D.rect(img, 0, down, w - 1, h - 1 + down, INK)
    D.rect(img, 1, 1 + down, w - 2, h - 2 + down, col(ramp, fi))
    D.rect(img, 1, 1 + down, w - 2, 2 + down, col(ramp, hi))        # top light
    D.rect(img, 1, h - 3 + down, w - 2, h - 2 + down, col(ramp, lo))  # bottom shade
    if state == "hover":                                             # amber rim = "this is live"
        for x in range(1, w - 2):
            D.put(img, x, 1, col("amber", 3)); D.put(img, x, h - 3, col("amber", 2))
        for y in range(1, h - 2):
            D.put(img, 1, y, col("amber", 3)); D.put(img, w - 3, y, col("amber", 2))
    cx = 0
    parts = []
    if icon:
        parts.append(("i", icon_img(icon, dim=state in ("disabled", "locked"))))
    if label:
        tc = col("paper", 4) if variant == "moss" and state not in ("disabled", "locked") else INK
        if state in ("disabled", "locked"):
            tc = col("stone", 0)
        parts.append(("t", text(label, tc)))
    if state == "locked":
        parts = [("i", icon_img("lock"))] + parts[1:]
    tot = sum(p.width for _, p in parts) + 3 * (len(parts) - 1)
    x = (w - 1 - tot) // 2
    for kind, p in parts:
        y = (h - 1 - p.height) // 2 + down
        D.paste(img, p, x, y)
        x += p.width + 3
    return img


def icon_img(name, dim=False):
    from draw import ascii_sprite
    img = ascii_sprite(ICONS[name])
    if dim:
        px = img.load()
        for y in range(img.height):
            for x in range(img.width):
                if px[x, y][3] and px[x, y][:3] != INK[:3]:
                    px[x, y] = col("stone", 2)
    return img


def counter_tag(icon, value, w=None):
    """HUD resource tag hung from twine: [icon value]. 9-slice corner 4px."""
    t = text(value)
    w = w or (t.width + 22)
    h = 16
    img = D.new(w, h + 4)
    D.line(img, 4, 0, 4, 3, col("bark", 2)); D.line(img, w - 6, 0, w - 6, 3, col("bark", 2))  # twine
    D.rect(img, 1, 5, w, h + 4, INK2)
    D.rect(img, 0, 3, w - 1, h + 3, INK)
    D.rect(img, 1, 4, w - 2, h + 2, col("paper", 3))
    D.rect(img, 1, 4, w - 2, 5, col("paper", 4))
    D.rect(img, 1, h + 1, w - 2, h + 2, col("paper", 1))
    D.paste(img, icon_img(icon), 2, 5)
    D.paste(img, t, 16, 7)
    return img


def tide_flower(phase):
    """Tide Bloom indicator, phase 0..5 (bud -> crest). 20x20, the HUD's signature element."""
    import math
    img = D.new(22, 22)
    c = 11
    D.ellipse(img, c, c, 10, 10, INK)
    D.ellipse(img, c, c, 9, 9, col("moss", 1) if phase < 5 else col("dew", 0))
    open_ = phase / 5
    petals = 6
    for i in range(petals):
        a = i / petals * math.tau - math.pi / 2
        r = 2 + open_ * 5
        D.blob(img, c + math.cos(a) * r * 0.8, c + math.sin(a) * r * 0.8, 1.6 + open_ * 1.6, 1.6 + open_ * 1.6,
               "dew" if phase == 5 else "petal", 1, 3 if phase < 5 else 4, bias=0.5)
    D.blob(img, c, c, 1.8 + open_, 1.8 + open_, "amber", 2, 4, bias=0.8)
    return img
