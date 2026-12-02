"""Export every asset as PNG (1x, for Roblox upload with ResampleMode=Pixelated) + a x4 contact sheet for review.
Run: python3 tools/art/build_assets.py"""
import os
import sys
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import draw as D
import world as Wd
import ui as U
from sprites import KEEPER_DOWN, ICONS
from palette import ALL

ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "assets")


def lint(name, img):
    """Palette lock: every opaque pixel must be a palette colour (shadows are the only translucent pixels)."""
    bad = {p[:3] for p in img.get_flattened_data() if p[3] == 255 and p[:3] not in ALL}
    if bad:
        raise SystemExit(f"palette violation in {name}: {list(bad)[:4]}")


def save(sub, name, img):
    lint(name, img)
    p = os.path.join(ROOT, sub, name + ".png")
    os.makedirs(os.path.dirname(p), exist_ok=True)
    img.save(p)
    return img


def build():
    out = {}
    out["keeper_down"] = save("sprites", "keeper_down", D.ascii_sprite(KEEPER_DOWN))
    for sp, fn in Wd.PLANTS.items():
        for s in range(3):
            out[f"{sp}_{s}"] = save("sprites", f"{sp}_{s}", fn(s))
    out["mintcap"] = save("sprites", "mintcap", Wd.mintcap())
    out["bed"] = save("sprites", "bed", Wd.bed(True))
    out["bed_bramble"] = save("sprites", "bed_bramble", Wd.bed(False))
    out["lodge"] = save("sprites", "lodge", Wd.lodge())
    for i, w in enumerate((56, 64, 72)):
        out[f"tree_{i}"] = save("sprites", f"tree_{i}", Wd.tree(w, seed=i + 11))
        out[f"tree_dark_{i}"] = save("sprites", f"tree_dark_{i}", Wd.tree(w + 16, seed=i + 21, dark=True))
    for i in range(3):
        out[f"bush_{i}"] = save("sprites", f"bush_{i}", Wd.bush(i + 3, "IFW"[i]))
        out[f"rock_{i}"] = save("sprites", f"rock_{i}", Wd.rock(i, 10 + i * 3))
    out["stepstone"] = save("sprites", "stepstone", Wd.stepstone())
    out["moth_0"] = save("sprites", "moth_0", Wd.moth(0))
    out["moth_1"] = save("sprites", "moth_1", Wd.moth(1))
    out["stairs"] = save("sprites", "stairs", Wd.stairs())
    for n in ICONS:
        out["icon_" + n] = save("icons", n, U.icon_img(n))
    out["panel"] = save("ui", "panel_page", U.panel(48, 48))
    for v in ("paper", "moss"):
        for st in ("normal", "hover", "pressed", "disabled"):
            out[f"btn_{v}_{st}"] = save("ui", f"button_{v}_{st}", U.button(32, 16, st, v))
    for ph in range(6):
        out[f"tide_{ph}"] = save("ui", f"tide_{ph}", U.tide_flower(ph))
    # bitmap font atlas: one row, glyph rects exported as JSON for the Luau BitmapText component
    import json
    from sprites import FONT
    x, rects, atlas = 0, {}, D.new(sum(len(g[0]) + 1 for g in FONT.values()), 7)
    for ch, g in FONT.items():
        gi = U.text(ch, (255, 255, 255, 255)) if ch != " " else D.new(3, 7)
        atlas.paste(gi, (x, 0))
        rects[ch] = [x, 0, gi.width, 7]
        x += gi.width + 1
    atlas.save(os.path.join(ROOT, "font", "fieldhand.png"))  # white glyphs, tinted in-engine
    json.dump(rects, open(os.path.join(ROOT, "font", "fieldhand.json"), "w"), separators=(",", ":"))
    return out


def contact_sheet(out, scale=4, cols=10):
    items = list(out.items())
    cw = max(i.width for _, i in items) + 4
    ch = max(i.height for _, i in items) + 12
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGBA", (cw * cols, ch * rows), (60, 70, 64, 255))
    for n, (name, img) in enumerate(items):
        x, y = (n % cols) * cw, (n // cols) * ch
        sheet.alpha_composite(img, (x + 2, y + 2))
        t = U.text(name[:16], (230, 230, 220, 255))
        if t.width < cw:
            sheet.alpha_composite(t, (x + 2, y + ch - 9))
    sheet = sheet.resize((sheet.width * scale // 2, sheet.height * scale // 2), Image.NEAREST)
    sheet.save(os.path.join(ROOT, "mock", "contact_sheet.png"))


if __name__ == "__main__":
    o = build()
    contact_sheet(o)
    print(len(o), "assets OK")
