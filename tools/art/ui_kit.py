"""WILDSHIFT UI kit v2 — "Mossglass & Brass". Hand-authored corners/icons, chunky bevelled pixel buttons.
Panels: dark mossy slate body, 4px bevel frame, brass corner brackets with rivets. Text: cream w/ ink drop shadow.
All sizes in UI px (render x3 @1080p, x2 on phones). 9-slice corner = 8px for panels, 4px for buttons."""
import draw as D
from draw import ascii_sprite as A
from palette import col, key
import ui as U  # reuse bitmap text

INK = col("ink", 0)
CREAM = col("paper", 4)

CORNER = [  # top-left brass bracket, mirrored for others
    "KKKKKKKK",
    "KyyAAAaK",
    "KyAAAazK",
    "KAAKKKKK",
    "KAaKMMMM",
    "KAaKMNNN",
    "KazKMN..",
    "KKKKMN..",
]

ICONS16 = {
    "sprig": [
        "................",
        "..........KKK...",
        ".........KhGGK..",
        "....KK..KhGgMK..",
        "...KhGK.KGgMK...",
        "..KhGgMKKgMK....",
        "..KGgMMKbKK.....",
        "...KgMKbK.KKK...",
        "....KKbKKKhGGK..",
        ".....KbK.KGgMK..",
        "....KbBKKGgMMK..",
        "...KbBK.KMMKK...",
        "..KbBK...KK.....",
        "..KBK...........",
        "..KK............",
        "................",
    ],
    "dew": [
        "................",
        ".......KK.......",
        "......KEeK......",
        "......KEeK......",
        ".....KEeeVK.....",
        ".....KEeVVK.....",
        "....KEeVVVvK....",
        "....KeVVVVvK....",
        "...KEeVVVVvvK...",
        "...KeVVVVVvvK...",
        "...KVVVVVvvvK...",
        "...KVVVVvvvfK...",
        "....KVvvvvffK...",
        "....KKvvvffKK...",
        "......KKKKK.....",
        "................",
    ],
    "can": [
        "................",
        "................",
        ".....KKKKK......",
        "....KtKKKtK.....",
        "....KK...KK.....",
        "..KKKKKKKKKK..KK",
        ".KTuUUUUUuTK.KeK",
        ".KtTuuuuuTtKKeK.",
        ".KtTTTTTTTtKKK..",
        "KKtTTTTTTTtKtK..",
        "KtKtTTTTTTtKK...",
        "KKKtttttttfK....",
        "...KtttttttK....",
        "...KKKKKKKKK....",
        "................",
        "................",
    ],
    "sickle": [
        "................",
        ".......KKKK.....",
        ".....KKUuuuKK...",
        "....KUuKKKKuuK..",
        "...KUuK....KuK..",
        "...KuK......KK..",
        "..KUuK..........",
        "..KuK...........",
        "..KuK.......KK..",
        "..KTuK.....KcK..",
        "...KTuKK..KcK...",
        "....KKTTKKcK....",
        "......KKKcBK....",
        ".........KbK....",
        "........KbK.....",
        "........KK......",
    ],
    "moth": [
        "................",
        "...K........K...",
        "....K......K....",
        ".....K.KK.K.....",
        ".KKK..KBBK..KKK.",
        "KWWwKKKBBKKKwWWK",
        "KWyWwKKBBKKwWyWK",
        "KWwwPwKBBKwPwwWK",
        ".KwPPwKbBKwPPwK.",
        "..KKwPKbBKPwKK..",
        "..KwPKKbbKKPwK..",
        "..KPPK.KbK.KPPK.",
        "...KK..KbK..KK..",
        "........K.......",
        "................",
        "................",
    ],
    "bell": [
        "................",
        ".......KK.......",
        "......KcBK......",
        "......KKKK......",
        ".....KyAAAK.....",
        "....KyYAAAaK....",
        "....KyAAAAaK....",
        "....KYAAAAaK....",
        "...KyAAAAAaaK...",
        "...KyAAAAAaaK...",
        "..KyAAAAAAaazK..",
        "..KKKKKKKKKKKK..",
        "......KzzK......",
        ".......KK.......",
        "................",
        "................",
    ],
    "bag": [
        "................",
        "......KKKK......",
        ".....KcKKcK.....",
        "......KccK......",
        ".....KKKKKK.....",
        "....KPwwwwPK....",
        "...KPwwwwwwPK...",
        "...KwwwGhwwwK...",
        "..KPwwGgMwwwPK..",
        "..KwwwwMgwwwpK..",
        "..KwwwwMwwwwpK..",
        "..KPwwwwwwwppK..",
        "..KpPPPPPPpppK..",
        "...KKKKKKKKKK...",
        "................",
        "................",
    ],
    "lock": [
        "................",
        "......KKKK......",
        ".....KuTTuK.....",
        "....KuK..KtK....",
        "....KTK..KtK....",
        "...KKKKKKKKKK...",
        "...KyAAAAAAaK...",
        "...KAAAKKAAaK...",
        "...KAAAKKAAaK...",
        "...KAAAAKAAaK...",
        "...KaaaaaaazK...",
        "...KKKKKKKKKK...",
        "................",
        "................",
        "................",
        "................",
    ],
}


def icon(name):
    return A(ICONS16[name])


def _flip(rows, h=False, v=False):
    r = [row[::-1] if h else row for row in rows]
    return r[::-1] if v else r


def panel(w, h):
    img = D.new(w, h)
    D.rect(img, 0, 0, w, h, INK)
    D.rect(img, 1, 1, w - 1, h - 1, col("moss", 3))        # light bevel (top/left)
    D.rect(img, 2, 2, w - 1, h - 1, col("moss", 1))        # dark bevel (bottom/right)
    D.rect(img, 2, 2, w - 2, h - 2, col("moss", 2))        # frame face
    D.rect(img, 3, 3, w - 3, h - 3, INK)                   # inner line
    D.rect(img, 4, 4, w - 4, h - 4, col("moss", 0))        # body
    D.rect(img, 4, 4, w - 4, 5, col("moss", 1))            # inner top shadow lip
    for i, (fh, fv) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
        c = A(_flip(CORNER, fh, fv))
        img.alpha_composite(c, (0 if not fh else w - 8, 0 if not fv else h - 8))
    return img


def inset(w, h):
    """Recessed well for list rows / counters."""
    img = D.new(w, h)
    D.rect(img, 0, 0, w, h, INK)
    D.rect(img, 1, 1, w, h, col("moss", 2))               # bottom-right catch light
    D.rect(img, 1, 1, w - 1, h - 1, col("ink", 1))
    D.rect(img, 2, 2, w - 1, h - 1, col("moss", 0))
    return img


FACES = {  # face, highlight, shade, thickness, text
    "buy":      (("moss", 5), ("moss", 6), ("moss", 4), ("moss", 2), "ink"),
    "gold":     (("amber", 2), ("amber", 3), ("amber", 1), ("amber", 0), "ink"),
    "dew":      (("dew", 2), ("dew", 3), ("dew", 1), ("dew", 0), "ink"),
    "plain":    (("stone", 3), ("stone", 4), ("stone", 2), ("stone", 1), "ink"),
    "disabled": (("stone", 1), ("stone", 2), ("stone", 1), ("stone", 0), "stone"),
}


def button(w, h, variant="buy", state="normal", label=None, ic=None):
    """Chunky bevel button. 3px thickness; pressed sinks 2px; hover = brighter face + cream rim."""
    img = D.new(w, h)
    v = "disabled" if state in ("disabled", "locked") else variant
    face, hi, sh, thick, tc = FACES[v]
    if state == "hover":
        face, hi = (face[0], min(face[1] + 1, 6)), ("paper", 4)
    sink = 2 if state == "pressed" else 0
    t = 3 - sink
    # outline + thickness
    D.rect(img, 1, sink, w - 1, h, INK); D.rect(img, 0, sink + 1, w, h - 1, INK)
    D.rect(img, 1, h - 1 - t, w - 1, h - 1, col(*thick))
    D.rect(img, 1, sink + 1, w - 1, h - 1 - t, col(*face))
    D.rect(img, 2, sink + 1, w - 2, sink + 2, col(*hi))      # top highlight
    D.rect(img, 1, sink + 2, 2, h - 2 - t, col(*hi))          # left highlight
    D.rect(img, 1, h - 2 - t, w - 1, h - 1 - t, col(*sh))     # lower shade
    D.put(img, 1, sink + 1, INK); D.put(img, w - 2, sink + 1, INK)  # rounded corners
    parts = []
    if state == "locked":
        parts.append(icon("lock"))
    elif ic:
        parts.append(icon(ic) if ic in ICONS16 else U.icon_img(ic))
    if label and state != "locked":
        c = col("ink", 0) if tc == "ink" else col("stone", 0)
        parts.append(U.text(label, c))
    tot = sum(p.width for p in parts) + 2 * (len(parts) - 1)
    x = (w - tot) // 2
    face_h = h - 1 - t - sink - 1
    for p in parts:
        y = sink + 1 + (face_h - p.height) // 2 + (1 if p.height < 10 else 0)
        img.alpha_composite(p, (x, y)); x += p.width + 2
    return img


def label(s, c=None):
    """Cream text with 1px ink drop shadow (for dark panels)."""
    return U.text(s, c or CREAM, shadow=INK)


def bar(w, frac, ramp="moss"):
    img = D.new(w, 6)
    D.rect(img, 0, 0, w, 6, INK)
    D.rect(img, 1, 1, w - 1, 5, col("ink", 1))
    fw = int((w - 2) * frac)
    if fw:
        D.rect(img, 1, 1, 1 + fw, 5, col(ramp, 4 if ramp == "moss" else 2))
        D.rect(img, 1, 1, 1 + fw, 2, col(ramp, 6 if ramp == "moss" else 3))
        D.rect(img, 1, 4, 1 + fw, 5, col(ramp, 3 if ramp == "moss" else 1))
    return img
