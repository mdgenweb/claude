"""Pixel drawing primitives. Everything snaps to integer pixels; light comes from upper-left (LIGHT)."""
import math
import random
from PIL import Image
from palette import col, key, darker, RAMPS

LIGHT = (-0.55, -0.75, 0.55)  # x, y(screen down +), z(toward viewer)
_l = math.sqrt(sum(c * c for c in LIGHT))
LIGHT = tuple(c / _l for c in LIGHT)
BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def new(w, h):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))


def ascii_sprite(rows):
    rows = [r for r in rows]
    w = max(len(r) for r in rows)
    img = new(w, len(rows))
    px = img.load()
    for y, r in enumerate(rows):
        assert len(r) == w, f"row {y} len {len(r)} != {w}: {r!r}"
        for x, ch in enumerate(r):
            if ch not in ". ":
                px[x, y] = key(ch)
    return img


def put(img, x, y, c):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


def shade_index(nx, ny, nz, levels, x, y, bias=0.0):
    d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]
    v = (d * 0.5 + 0.5) * (levels - 1) + bias
    base = int(math.floor(v))
    frac = v - base
    # ordered dither only in a narrow band -> clean pixel clusters, not noise
    if 0.42 < frac < 0.58 and BAYER4[y % 4][x % 4] < 8:
        base += 1
    elif frac >= 0.58:
        base += 1
    return max(0, min(levels - 1, base))


def blob(img, cx, cy, rx, ry, ramp, lo=0, hi=None, bias=0.0, squash=1.0):
    """Shaded ellipsoid. lo/hi restrict ramp range used."""
    r = RAMPS[ramp]
    hi = len(r) - 1 if hi is None else hi
    levels = hi - lo + 1
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - cy) / ry
            dd = dx * dx + dy * dy
            if dd <= 1.0:
                nz = math.sqrt(max(0.0, 1 - dd)) * squash
                i = shade_index(dx, dy, nz, levels, x, y, bias)
                put(img, x, y, col(ramp, lo + i))


def ellipse(img, cx, cy, rx, ry, c):
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - cy) / ry
            if dx * dx + dy * dy <= 1.0:
                put(img, x, y, c)


def rect(img, x0, y0, x1, y1, c):
    for y in range(y0, y1):
        for x in range(x0, x1):
            put(img, x, y, c)


def line(img, x0, y0, x1, y1, c):
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
        put(img, x0, y0, c)
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy


def selout(img, bottom_only_dark=True):
    """Selective outline: silhouette edge pixels become darker shade of themselves;
    bottom/right edges go darker still (grounding) -> no flat black outline."""
    src = img.copy()
    p, s = img.load(), src.load()
    W, H = img.size
    for y in range(H):
        for x in range(W):
            c = s[x, y]
            if c[3] == 0:
                continue
            def t(xx, yy):
                return not (0 <= xx < W and 0 <= yy < H) or s[xx, yy][3] == 0
            down, right, up, left = t(x, y + 1), t(x + 1, y), t(x, y - 1), t(x - 1, y)
            if down or right:
                p[x, y] = darker(c, 2)
            elif up or left:
                p[x, y] = darker(c, 1)
    return img


def shadow(img, cx, cy, rx, ry, alpha=90):
    """Soft contact shadow as 1-colour translucent ink ellipse (only translucency allowed: shadows)."""
    c = col("ink", 0)[:3] + (alpha,)
    for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
        for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
            dx = (x + 0.5 - cx) / rx
            dy = (y + 0.5 - cy) / ry
            if dx * dx + dy * dy <= 1.0 and 0 <= x < img.width and 0 <= y < img.height:
                base = img.getpixel((x, y))
                img.putpixel((x, y), _over(base, c))


def _over(dst, src):
    a = src[3] / 255
    if dst[3] == 0:
        return src
    return tuple(int(src[i] * a + dst[i] * (1 - a)) for i in range(3)) + (255,)


def paste(dst, spr, x, y):
    dst.alpha_composite(spr, (int(x), int(y)))


def canopy(w, h, seed, lo=1, hi=6, clumps=None):
    """Scalloped tree canopy from many shaded leaf-clumps, drawn top-down so lower clumps overlap
    upper ones (reads as volume from a 3/4 camera)."""
    rnd = random.Random(seed)
    img = new(w, h)
    cx, cy = w / 2, h / 2
    pts = []
    n = clumps or int(w * h / 70)
    for _ in range(n):
        a = rnd.random() * math.tau
        rr = math.sqrt(rnd.random())
        x = cx + math.cos(a) * rr * (w / 2 - 6)
        y = cy + math.sin(a) * rr * (h / 2 - 6)
        pts.append((x, y, rnd.uniform(4.0, 8.5)))
    pts.sort(key=lambda p: p[1])
    for x, y, r in pts:
        # global sphere normal biases each clump so the whole canopy is lit as one mass
        gx, gy = (x - cx) / (w / 2), (y - cy) / (h / 2)
        bias = -(gx * LIGHT[0] + gy * LIGHT[1]) * 2.2 - 1.1 + rnd.uniform(-0.3, 0.3)
        blob(img, x, y, r, r * 0.85, "moss", lo, hi, bias=bias)
    return selout(img)
