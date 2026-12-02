"""WILDSHIFT master palette ("Moss & Lantern"). Single source of truth for every asset.
Ramps run dark -> light. Every pixel in every asset must come from here (checked by build_assets.lint)."""

RAMPS = {
    "ink":   ["#141318", "#26232c", "#3b3742"],
    "moss":  ["#172624", "#203a35", "#2b4f43", "#3c654d", "#567f52", "#7c9c5e", "#b0c282"],
    "bark":  ["#2e201d", "#4a3227", "#6b4632", "#8f6340", "#b88a5a"],
    "soil":  ["#2a1d1b", "#43302a", "#634537", "#82604a"],
    "stone": ["#3e4350", "#5f6775", "#8a929a", "#b9bdb4", "#e1e1d2"],
    "paper": ["#8c7055", "#b99c76", "#dcc49a", "#efe0bd", "#fbf3dc"],
    "amber": ["#7a3f1c", "#c27a2a", "#eab04a", "#fbdc86", "#fff4c8"],
    "dew":   ["#2f3874", "#4f62ad", "#7f9be0", "#b5cdf4", "#e6f1ff"],
    "berry": ["#5a1c2e", "#9c3a45", "#d4665e", "#f0a08a"],
    "petal": ["#8c5aa8", "#c08ad6", "#e8b6d0", "#f7ecf0"],
}

# short keys used by ASCII sprites  (key -> (ramp, index))
KEYS = {
    "K": ("ink", 0), "k": ("ink", 1), "q": ("ink", 2),
    "n": ("moss", 0), "N": ("moss", 1), "m": ("moss", 2), "M": ("moss", 3),
    "g": ("moss", 4), "G": ("moss", 5), "h": ("moss", 6),
    "d": ("bark", 0), "b": ("bark", 1), "B": ("bark", 2), "c": ("bark", 3), "C": ("bark", 4),
    "o": ("soil", 0), "O": ("soil", 1), "l": ("soil", 2), "L": ("soil", 3),
    "t": ("stone", 1), "T": ("stone", 2), "u": ("stone", 3), "U": ("stone", 4),
    "p": ("paper", 1), "P": ("paper", 2), "w": ("paper", 3), "W": ("paper", 4), "x": ("paper", 0),
    "a": ("amber", 1), "A": ("amber", 2), "y": ("amber", 3), "Y": ("amber", 4), "z": ("amber", 0),
    "v": ("dew", 1), "V": ("dew", 2), "e": ("dew", 3), "E": ("dew", 4), "f": ("dew", 0),
    "r": ("berry", 1), "R": ("berry", 2), "s": ("berry", 3), "j": ("berry", 0),
    "i": ("petal", 1), "I": ("petal", 2), "F": ("petal", 3), "H": ("petal", 0),
}
# skin uses berry/amber-ish warm tones already in palette: s (berry3) light, R (berry2) shade


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def col(ramp, i):
    r = RAMPS[ramp]
    return hex2rgb(r[max(0, min(len(r) - 1, i))]) + (255,)


def key(k):
    return col(*KEYS[k])


ALL = {hex2rgb(c) for r in RAMPS.values() for c in r}
# reverse lookup rgb -> (ramp, idx)
REV = {hex2rgb(c): (n, i) for n, r in RAMPS.items() for i, c in enumerate(r)}


def darker(rgba, steps=1):
    if rgba[3] == 0:
        return rgba
    n, i = REV[rgba[:3]]
    if i - steps < 0:
        return col("ink", 0) if n != "ink" else rgba
    return col(n, i - steps)


def lighter(rgba, steps=1):
    n, i = REV[rgba[:3]]
    return col(n, i + steps)
