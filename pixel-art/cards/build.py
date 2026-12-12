"""Booster Pack Tamers: the cards that drop onto the battlefield (32x24, lying on the ground, seen from the front).

Style brief
- a chunky card lying flat: a trapezoid (narrower at the far edge) with a 2px thick front edge, lit from the top-left
- drawn at the beasts' pixel size, so they sit in the same world (plum ink outline, hue-shifted ramps)
- backs: Pako's pack star in a round seal. 'mine' is pink, 'rival' is violet (the team colours used in battle)
- a set trap is dark plum with an amber rim and a snapping-jaws emblem; an opened trap shows its element's colour
- each card has 3 heights (full, half, edge-on), so it can tumble while falling and flip over on the ground

Run:  python build.py   ->  sheet.png, preview.png and src/shared/art/cards.js
"""
import os, sys
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parents[2] / ".claude/skills/pixel-art-studio/scripts"))
from pixelstudio import Sprite, ramp, mix
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(HERE, "..", "..", "src", "shared", "art", "cards.js")
W, H, CX, CY = 32, 24, 16, 12                 # CY: the middle of the card, where it touches the ground
INK = "#2a1a35"
CREAM = ["#a88a9c", "#e8d4d0", "#fff6e8", "#ffffff"]
KEYS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
ELEMENTS = {"neutral": "#b9a4e0", "wind": "#5ccfac", "earth": "#c8924e", "water": "#4aa8f0", "fire": "#ff7a52", "spooky": "#8a68c8"}
HEIGHTS = {0: 8.5, 1: 4.5, 2: 0.6}            # half the card's height on screen


def quad(half, inset):
    """The card's outline at a given half height, shrunk by `inset` px on each side."""
    i = inset
    ky = max(0.4, half / 8.5)
    far, near = 11.5 + 1.0 * (1 - ky), 14 - 1.0 * (1 - ky)
    t, b = CY - half + i * ky, CY + half - i * ky
    s = (near - far) / max(1, 2 * half)
    xt, xb = far - i + s * i * ky, near - i - s * i * ky
    return [(round(CX - 0.5 - xt), round(t)), (round(CX - 0.5 + xt), round(t)), (round(CX - 0.5 + xb), round(b)), (round(CX - 0.5 - xb), round(b))]


def disc(s, rx, ry, c, only=None, dy=0):
    s.ellipse(round(CX - 0.5 - rx), round(CY - ry + dy), round(CX - 0.5 + rx), round(CY + ry + dy), c, only=only)


STAR = ["......AA......", ".....AAAA.....", "AAAAAAAAAAAAAA", "..AAAAAAAAAA..", "...AAAAAAAA...", "..AAAA..AAAA..", ".AA........AA."]
JAWS = ["B............B", "BBB.B.BB.B.BBB", ".BBBBBBBBBBBB.", "..............", ".BBBBBBBBBBBB.", "BBB.B.BB.B.BBB", "B............B"]


def stamp(s, rows, c, hi):
    x0, y0 = CX - len(rows[0]) // 2, CY - len(rows) // 2
    for j, r in enumerate(rows):
        for i, ch in enumerate(r):
            if ch != ".":
                s.px(x0 + i, y0 + j, hi if j < 2 else c)


def card(kind, h):
    half = HEIGHTS[h]
    s = Sprite(W, H, snap=False)
    if kind.startswith("open-"):
        rim, body = ramp("#fff0d0", 5, hue_shift=10, dark=0.3), ramp(ELEMENTS[kind[5:]], 5, hue_shift=14)
    elif kind == "trap":
        rim, body = ramp("#f0a040", 5, hue_shift=18), ramp("#4a2a5c", 5, hue_shift=14, dark=0.45, light=0.45)
    else:
        rim, body = ramp("#fff0e0", 5, hue_shift=10, dark=0.3), ramp("#ff7eb6" if kind == "mine" else "#9a78e8", 5, hue_shift=16)
    q = quad(half, 0)
    # thickness: the front edge, two pixels deep
    for d in (2, 1):
        s.polygon([(x, y + d) for x, y in q], rim[0] if d == 2 else rim[1])
    s.polygon(q, rim[2])
    s.line(*q[0], *q[1], rim[4]); s.line(*q[0], *q[3], rim[3])
    if h < 2:
        i = quad(half, 2)
        s.polygon(i, body[1]); s.polygon([(x, y - (1 if y > CY else 0)) for x, y in i], body[2])
        s.line(*i[0], *i[1], body[1]); s.line(*i[0], *i[3], body[1])               # the rim casts a thin shadow
        k = half / 8.5
        if h == 0:
            if kind.startswith("open-"):
                for (x0, y0, x1, y1) in ((16, 12, 5, 6), (16, 12, 26, 6), (16, 12, 3, 13), (16, 12, 28, 13), (16, 12, 8, 19), (16, 12, 23, 19), (16, 12, 16, 5), (16, 12, 16, 19)):
                    s.line(x0, y0, x1, y1, body[3], only=body[2])
                disc(s, 7.5, 4.5, body[4]); disc(s, 6, 3.5, "#ffffff")
            elif kind == "trap":
                disc(s, 9, 5.6, body[1], only=body[2]); disc(s, 8, 4.8, body[0], only=body[1])
                stamp(s, JAWS, rim[2], rim[3])
                for x, y in ((6, 6), (25, 6), (5, 17), (26, 17)):
                    s.px(x, y, rim[2]); s.px(x + (1 if x < 16 else -1), y, rim[1])
            else:
                for x in range(4, 30, 4):                                          # faint diagonal stripes
                    s.line(x - 3, 20, x + 3, 4, mix(body[2], body[1], 0.35), only=body[2])
                disc(s, 9, 5.6, body[1]); disc(s, 8, 4.8, body[3]); disc(s, 8, 4.6, body[2], dy=0.6, only=body[3])
                stamp(s, STAR, "#ffe36e", "#fff6b8")
        else:
            disc(s, 8, 5 * k, body[1], only=body[2]); disc(s, 6, 3 * k, "#ffffff" if kind.startswith("open-") else rim[2] if kind == "trap" else "#ffe36e")
    s.outline(mix(body[0], INK, 0.6))
    return s._img()


KINDS = ["mine", "rival", "trap"] + ["open-" + e for e in ELEMENTS]


def main():
    sheet = Image.new("RGBA", (W * 3, H * len(KINDS)), (0, 0, 0, 0))
    out = ["// GENERATED by pixel-art/cards/build.py (pixel-art-studio). Do not edit by hand:",
           "// change build.py and run `python pixel-art/cards/build.py`.",
           f"// Cards lying on the battlefield, {W}x{H}. '<kind>-0' flat, '-1' half turned, '-2' edge-on. '.' = empty.",
           f"export const CARD_SIZE = {{ w: {W}, h: {H} }};", "export const CARDS_FIELD = {"]
    for r, kind in enumerate(KINDS):
        for h in range(3):
            im = card(kind, h)
            sheet.paste(im, (h * W, r * H))
            pal, rows = {}, []
            for y in range(H):
                row = ""
                for x in range(W):
                    p = im.getpixel((x, y))
                    row += pal.setdefault("#%02x%02x%02x" % p[:3], KEYS[len(pal)]) if p[3] else "."
                rows.append(row)
            out.append(f"  '{kind}-{h}': {{")
            out.append("    pal: { " + ", ".join(f"{k}: '{c}'" for c, k in pal.items()) + " },")
            out.append("    rows: [")
            out += [f"      '{x}'," for x in rows]
            out += ["    ],", "  },"]
    out.append("};")
    with open(JS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out) + "\n")
    sheet.save(os.path.join(HERE, "sheet.png"))
    k, cols = 6, 3
    bg = Image.new("RGBA", (W * 3 * cols * k, H * 3 * k), "#7cc35a")
    for i in range(len(KINDS)):
        im = sheet.crop((0, i * H, W * 3, (i + 1) * H))
        bg.alpha_composite(im.resize((im.width * k, im.height * k), Image.NEAREST), ((i // 3) * W * 3 * k, (i % 3) * H * k))
    bg.convert("RGB").save(os.path.join(HERE, "preview.png"))


if __name__ == "__main__":
    main()
