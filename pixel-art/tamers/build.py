"""Booster Pack Tamers — the 12 Tamers, redrawn at 48x48 (game size).

Style brief
- chibi JRPG (study card 001): head ~55% of height, big low-set anime eyes, tiny feet
- light from the top-left; cel shading = 1 shadow band + 1 highlight band per material
- hue-shifted ramps (pixelstudio.ramp), selective outline: each silhouette pixel takes the
  darkest shade of the material it borders, nudged toward a plum ink (never pure black)
- no dither (too small, and the sprites bob in battle)
- each Tamer keeps its identity from the old sprite: colours, props, race features

Run:  python build.py   ->  out/<id>.png (1x master), out/<id>@8x.png, sheet.png, preview pages
"""
import sys, os, math, json
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parents[2] / ".claude/skills/pixel-art-studio/scripts"))
from pixelstudio import Sprite, ramp, mix, hex2rgba

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)

INK = "#2a1a35"
W = H = 48


def lum(c):
    r, g, b, _ = hex2rgba(c)
    return 0.299 * r + 0.587 * g + 0.114 * b


class T:
    """One Tamer canvas plus the material registry used by the selective outline."""

    def __init__(self, tid):
        self.id = tid
        self.s = Sprite(W, H, snap=False)
        self.edge = {}  # colour -> outline colour

    # ---------- materials ----------
    def mat(self, base, hue=16, dark=0.5, light=0.7):
        r = ramp(base, 5, hue_shift=hue, dark=dark, light=light)
        o = mix(r[0], INK, 0.35)
        for c in r:
            self.edge.setdefault(c.lower(), o)
        return r  # [darkest, shadow, base, light, lightest]

    # ---------- shape adapters: fn(colour, dx, dy, only) ----------
    def E(self, x0, y0, x1, y1):
        return lambda c, dx=0, dy=0, o=None: self.s.ellipse(x0 + dx, y0 + dy, x1 + dx, y1 + dy, c, only=o)

    def P(self, pts):
        return lambda c, dx=0, dy=0, o=None: self.s.polygon([(x + dx, y + dy) for x, y in pts], c, only=o)

    def R(self, x0, y0, x1, y1):
        return lambda c, dx=0, dy=0, o=None: self.s.rect(x0 + dx, y0 + dy, x1 + dx, y1 + dy, c, only=o)

    def L(self, pts, w=1):
        """Polyline of width w (1..3)."""
        def f(c, dx=0, dy=0, o=None):
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                for ox in range(w):
                    for oy in range(w):
                        self.s.line(ax + dx + ox, ay + dy + oy, bx + dx + ox, by + dy + oy, c, only=o)
        return f

    def C(self, cx, cy, r):
        return lambda c, dx=0, dy=0, o=None: self.s.circle(cx + dx, cy + dy, r, c, fill=True, only=o)

    def group(self, *fns):
        def f(c, dx=0, dy=0, o=None):
            for fn in fns:
                fn(c, dx, dy, o)
        return f

    # ---------- cel-shaded form ----------
    def form(self, shape, R, d=1, sep=False, hi=None):
        """shadow-coloured silhouette, base shifted toward the light on top (clipped), so a
        shadow crescent is left on the bottom-right. sep: 1px dark line under the form
        (separates it from what is behind). hi: callable(colour, only) for the highlight."""
        if sep:
            shape(R[0], 0, 1)
        shape(R[1])
        shape(R[2], -d, -d, R[1])
        if hi:
            hi(R[3], R[2])

    def arc(self, cx, cy, rx, ry, a0, a1, c, only=None, thick=1):
        """Pixel arc (angles in degrees, 0 = right, 90 = down)."""
        seen = set()
        steps = int(max(rx, ry) * 8)
        for i in range(steps + 1):
            a = math.radians(a0 + (a1 - a0) * i / steps)
            for t in range(thick):
                x = round(cx + (rx - t) * math.cos(a))
                y = round(cy + (ry - t) * math.sin(a))
                if (x, y) not in seen:
                    seen.add((x, y))
                    self.s.px(x, y, c, only=only)

    def stamp(self, rows, x, y, cmap, only=None):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in cmap and cmap[ch] is not None:
                    self.s.px(x + i, y + j, cmap[ch], only=only)
                elif ch == "_":
                    self.s.px(x + i, y + j, None)

    # ---------- finish ----------
    def outline(self):
        im = self.s._img()
        src = im.load()
        todo = []
        for y in range(H):
            for x in range(W):
                if src[x, y][3]:
                    continue
                best = None
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H and src[nx, ny][3]:
                        r, g, b, _ = src[nx, ny]
                        c = "#%02x%02x%02x" % (r, g, b)
                        o = self.edge.get(c, mix(c, INK, 0.7))
                        if best is None or lum(o) < lum(best):
                            best = o
                if best:
                    todo.append((x, y, best))
        for x, y, c in todo:
            self.s.px(x, y, c)
        # light-side rule: soften the outline on the top-left of the silhouette a touch
        return self


# ======================================================================
# Shared chibi rig
# ======================================================================
HX0, HY0, HX1, HY1 = 12, 6, 36, 30          # head (skin) box
EYE_Y = 17
EYE_L, EYE_R = 15, 28                        # left x of each 6-wide eye


def legs(t, pants, shoes, bare=False):
    t.form(t.R(19, 38, 22, 43), pants, d=0)
    t.form(t.R(26, 38, 29, 43), pants, d=0)
    t.s.rect(22, 38, 22, 43, pants[1])        # inner leg shade
    t.s.rect(29, 38, 29, 43, pants[1])
    if bare:
        t.form(t.E(16, 42, 23, 46), shoes, d=1)
        t.form(t.E(25, 42, 32, 46), shoes, d=1)
    else:
        t.form(t.E(17, 42, 23, 46), shoes, d=1, hi=lambda c, o: t.s.px(19, 43, c, only=o))
        t.form(t.E(25, 42, 31, 46), shoes, d=1, hi=lambda c, o: t.s.px(27, 43, c, only=o))


def torso(t, cloth, x0=16, x1=32, y0=29, y1=41, flare=1):
    shape = t.P([(x0 + 2, y0), (x1 - 2, y0), (x1 + flare, y1), (x0 - flare, y1)])
    t.form(shape, cloth, d=2)
    # lit-side highlight: a short stroke down the upper-left of the chest
    t.s.line(x0 + 4, y0 + 2, x0 + 3, y0 + 6, cloth[3], only=cloth[2])
    return shape


def arm(t, side, sleeve, skin, dx=0, raise_=0, hand=True):
    """side -1 = left (viewer's), +1 = right."""
    if side < 0:
        x0, x1 = 11 + dx, 16 + dx
    else:
        x0, x1 = 32 - dx, 37 - dx
    shape = t.E(x0, 29 - raise_, x1, 38 - raise_)
    shape(sleeve[0], -side, 1)          # dark line between arm and torso
    t.form(shape, sleeve, d=1)
    if hand:
        cx = (x0 + x1) // 2
        t.form(t.C(cx, 38 - raise_, 2), skin, d=1)


def head(t, skin):
    t.form(t.E(HX0, HY0, HX1, HY1), skin, d=1)
    # chin shadow onto the neck/torso
    t.s.rect(21, 30, 27, 30, skin[1])


def ears(t, skin, kind="round"):
    if kind == "round":
        for x0 in (10, 34):
            t.form(t.E(x0, 17, x0 + 4, 23), skin, d=1)
            t.s.px(x0 + 2, 20, skin[1])
    elif kind in ("elf", "long", "orc"):
        L = {"elf": 8, "long": 11, "orc": 6}[kind]
        for side in (-1, 1):
            if side < 0:
                pts = [(14, 17), (14 - L, 12 - (L - 8)), (14 - L + 2, 14 - (L - 8)), (14, 24)]
            else:
                pts = [(34, 17), (34 + L, 12 - (L - 8)), (34 + L - 2, 14 - (L - 8)), (34, 24)]
            t.form(t.P(pts), skin, d=1)
            # inner ear
            ix = 12 if side < 0 else 36
            t.s.line(ix, 17, ix - 2 * side if False else ix, 21, skin[1])


def eyes(t, iris, shape="open", lash=None):
    """6x7 anime eyes. iris: ramp (uses darkest/shadow/base/light). Glints stay top-left."""
    K = lash or "#2a1a35"
    D, M, Lt = iris[0], iris[2], iris[3]
    Wh = "#ffffff"
    if shape == "open":
        rows = [
            ".KKKK.",
            "KKKKKK",
            "KWWDDK",
            "KWDDDK",
            "KMMMMK",
            "KMLLMK",
            ".KKKK.",
        ]
    elif shape == "sly":        # heavy upper lid, half closed
        rows = [
            "......",
            "KKKKKK",
            "KKKKKK",
            "KWDDDK",
            "KMMMMK",
            "KMLLMK",
            ".KKKK.",
        ]
    elif shape == "fierce":     # angled brow-lid
        rows = [
            "KK....",
            "KKKKK.",
            "KWWDKK",
            "KWDDDK",
            "KMMMMK",
            "KMLLMK",
            ".KKKK.",
        ]
    elif shape == "happy":      # ^ ^ closed smile
        rows = [
            "......",
            "......",
            ".KKKK.",
            "KK..KK",
            "K....K",
            "......",
            "......",
        ]
    cm = {"K": K, "W": Wh, "D": D, "M": M, "L": Lt}
    t.stamp(rows, EYE_L, EYE_Y, cm)
    # right eye: mirrored outline, but glint kept on the left (single light source)
    rrows = [r[::-1] for r in rows]
    rrows = [r.replace("W", "D") for r in rrows]
    t.stamp(rrows, EYE_R, EYE_Y, cm)
    if shape in ("open", "fierce", "sly"):
        gy = 19 if shape != "sly" else 20
        t.s.px(EYE_R + 1, gy, Wh)
        t.s.px(EYE_R + 1, gy + 1, Wh)
        if shape != "sly":
            t.s.px(EYE_R + 2, gy, Wh)
        # lash flick on the outer corners
        t.s.px(EYE_L - 1, EYE_Y + 1, K)
        t.s.px(EYE_R + 6, EYE_Y + 1, K)


def mouth(t, kind="smile", y=26, skin=None):
    m = "#6a2440"
    k = "#c84a62"
    tongue = "#f06a84"
    wh = "#ffffff"
    rows = {
        "smile": ["M..M", ".MM."],
        "open": ["MMMM", "MTTM", ".MM."],
        "grin": ["MMMMM", "MWWWM", ".MMM."],
        "fang": ["M...M", ".MMM.", ".W..."],
        "tusk": ["W...W", "MMMMM"],
        "dot": [".MM."],
        "sly": ["....M", ".MMM."],
        "cat": ["M.M.M", ".M.M."],
    }[kind]
    w = len(rows[0])
    t.stamp(rows, 24 - w // 2, y, {"M": m, "K": k, "T": tongue, "W": wh})


def blush(t, y=24, c="#ff9ab4"):
    for x in (14, 31):
        t.s.rect(x, y, x + 2, y, c)


def nose_hint(t, skin):
    t.s.px(24, 24, skin[1])


def hair_halo(t, hair, cx=24, cy=13, rx=9, ry=6, a0=200, a1=300):
    """Anime ring highlight across the top of the hair."""
    t.arc(cx, cy, rx, ry, a0, a1, hair[3], only=hair[2])
    t.arc(cx, cy, rx - 1, ry - 1, a0 + 15, a1 - 25, hair[4], only=hair[3])


def bangs_shape(t, spikes=None, top=3, bottom=16):
    """Fringe polygon: crown arc + jagged lower edge. spikes: list of (x, y) points along the
    bottom edge, left to right."""
    spikes = spikes or [(13, 13), (16, 16), (18, 12), (21, 15), (24, 11), (27, 15), (30, 12), (32, 16), (35, 13)]
    crown = [(11, 18), (11, 10), (14, 6), (18, 4), (24, top), (30, 4), (34, 6), (37, 10), (37, 18)]
    return t.P(crown + [(36, 14)] + spikes[::-1] + [(12, 14)])


def face_shadow(t, skin, bangs):
    """Fringe casts a 1px shadow on the forehead."""
    bangs(skin[1], 0, 1, skin[2])


# ======================================================================
# The 12 Tamers
# ======================================================================
def sunny_shield():
    t = T("sunny-shield")
    skin = t.mat("#ffd9bf", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#ffcc4d", hue=22)
    steel = t.mat("#c9d3e6", hue=18, dark=0.45, light=0.8)
    blue = t.mat("#3a6ad8", hue=12)
    cape = t.mat("#3f5fc4", hue=12, dark=0.55)
    gold = t.mat("#f2b83c", hue=20)
    boots = t.mat("#7a5238", hue=10)
    iris = t.mat("#3a6ad8")
    # cape behind
    t.form(t.P([(15, 29), (33, 29), (37, 45), (11, 45)]), cape, d=2)
    # back hair
    t.form(t.E(11, 5, 37, 26), hair, d=2)
    legs(t, t.mat("#4a5a8a"), boots)
    torso(t, steel)
    # tabard
    t.form(t.P([(21, 30), (27, 30), (28, 41), (20, 41)]), blue, d=1)
    t.s.line(24, 31, 24, 40, blue[3], only=blue[2])
    t.s.rect(18, 38, 30, 38, boots[2], only=steel[1])  # belt
    t.s.rect(18, 38, 30, 38, boots[2], only=steel[2])
    t.s.px(24, 38, gold[3])
    # pauldrons
    t.form(t.E(13, 28, 20, 33), steel, d=1, sep=True, hi=lambda c, o: t.s.px(15, 29, c, only=o))
    t.form(t.E(28, 28, 35, 33), steel, d=1, sep=True, hi=lambda c, o: t.s.px(30, 29, c, only=o))
    arm(t, 1, steel, skin)
    head(t, skin)
    ears(t, skin)
    bangs = bangs_shape(t, [(13, 14), (15, 17), (17, 12), (20, 16), (23, 11), (26, 15), (29, 11), (32, 16), (35, 13)])
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    hair_halo(t, hair)
    # ahoge
    t.form(t.L([(24, 4), (25, 1), (28, 1)], 2), hair, d=0)
    eyes(t, iris)
    blush(t)
    mouth(t, "open")
    # round shield, held on the left
    t.form(t.C(9, 37, 7), gold, d=1)
    t.form(t.C(9, 37, 5), steel, d=1)
    t.form(t.C(9, 37, 2), blue, d=0)
    t.s.px(7, 34, steel[4])
    t.s.px(6, 35, steel[4])
    for a in range(0, 360, 45):
        t.s.px(round(9 + 6 * math.cos(math.radians(a))), round(37 + 6 * math.sin(math.radians(a))), gold[4])
    return t


def lulu_lute():
    t = T("lulu-lute")
    skin = t.mat("#ffe0d0", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#ff8cc4", hue=18)
    dress = t.mat("#3fb3c4", hue=14)
    collar = t.mat("#fff4f8", hue=8, dark=0.25, light=0.5)
    beret = t.mat("#4fc282", hue=14)
    feather = t.mat("#ffd84a", hue=20)
    wood = t.mat("#d18d48", hue=16)
    shoes = t.mat("#7a4a5a")
    iris = t.mat("#24a56a")
    note = "#8a3fb8"
    # long hair behind
    t.form(t.group(t.E(10, 6, 38, 30), t.R(10, 18, 15, 38), t.R(33, 18, 38, 38)), hair, d=2)
    t.s.rect(10, 37, 15, 38, hair[1]); t.s.rect(33, 37, 38, 38, hair[1])
    legs(t, t.mat("#3a6a7a"), shoes)
    torso(t, dress, flare=3)
    t.form(t.E(19, 29, 29, 33), collar, d=0)
    t.s.px(24, 32, "#ff7ab8")
    arm(t, -1, dress, skin)
    head(t, skin)
    ears(t, skin, "elf")
    bangs = bangs_shape(t)
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    hair_halo(t, hair)
    # beret + feather
    t.form(t.E(12, 2, 31, 9), beret, d=1, hi=lambda c, o: t.s.line(15, 4, 21, 3, c, only=o))
    t.form(t.C(12, 7, 1), beret, d=0)
    t.form(t.L([(26, 4), (30, 1), (33, 0)], 2), feather, d=0)
    eyes(t, iris)
    blush(t)
    mouth(t, "open")
    # lute on the right, neck up to the shoulder
    t.form(t.L([(35, 34), (42, 22)], 2), wood, d=0)
    t.form(t.R(41, 20, 43, 23), wood, d=0)
    t.form(t.E(30, 33, 41, 44), wood, d=1, hi=lambda c, o: t.s.line(32, 35, 33, 34, c, only=o))
    t.s.circle(35, 38, 1, "#5a2e1a", fill=True)
    t.s.line(33, 41, 38, 41, wood[0])
    arm(t, 1, dress, skin, dx=1)
    # floating notes
    t.stamp([".NN", ".N.", "NN."], 41, 8, {"N": note})
    t.stamp([".NN", ".N.", "NN."], 3, 5, {"N": note})
    return t


def fifi_feather():
    t = T("fifi-feather")
    skin = t.mat("#ffe2cc", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#6fd4a2", hue=18)
    tunic = t.mat("#479456", hue=14)
    leaf = t.mat("#b9ebc6", hue=10, dark=0.35)
    wood = t.mat("#8a5a34", hue=14)
    pants = t.mat("#3a6a44")
    boots = t.mat("#6a4a2a")
    iris = t.mat("#1f8a5a")
    # bow on the back (right)
    t.arc(36, 32, 7, 12, -95, 95, wood[2], thick=2)
    t.s.line(36, 20, 36, 44, "#f4f4f4")
    # ponytail sweeping right
    t.form(t.L([(33, 12), (40, 18), (42, 26), (40, 33)], 3), hair, d=1)
    t.form(t.E(11, 5, 37, 27), hair, d=2)
    legs(t, pants, boots)
    torso(t, tunic)
    t.form(t.P([(18, 30), (24, 37), (30, 30)]), leaf, d=0)
    t.s.rect(17, 38, 31, 38, wood[1], only=tunic[1]); t.s.rect(17, 38, 31, 38, wood[1], only=tunic[2])
    # quiver strap
    t.s.line(18, 30, 30, 39, wood[2], only=tunic[2]); t.s.line(18, 30, 30, 39, wood[2], only=tunic[1])
    arm(t, -1, tunic, skin)
    arm(t, 1, tunic, skin)
    head(t, skin)
    ears(t, skin, "long")
    bangs = bangs_shape(t, [(13, 13), (15, 17), (18, 12), (21, 16), (25, 11), (28, 15), (31, 12), (33, 16), (35, 13)])
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    hair_halo(t, hair)
    # feather clip
    t.form(t.P([(32, 6), (39, 0), (37, 7)]), t.mat("#f4f0ff", hue=8, dark=0.3), d=0)
    t.s.line(33, 6, 38, 1, "#b8b0d8")
    eyes(t, iris)
    blush(t)
    mouth(t, "smile")
    return t


def pippy_pocket():
    t = T("pippy-pocket")
    skin = t.mat("#ffd2ad", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#8a5a3a", hue=16)
    shirt = t.mat("#fff8ec", hue=8, dark=0.25, light=0.5)
    vest = t.mat("#e8c447", hue=18)
    bag = t.mat("#a8743e", hue=14)
    pants = t.mat("#6a8a3a")
    iris = t.mat("#c8862a")
    clover = t.mat("#4ab84a")
    legs(t, pants, skin, bare=True)
    torso(t, shirt)
    t.form(t.P([(16, 30), (21, 30), (20, 41), (15, 41)]), vest, d=1)
    t.form(t.P([(27, 30), (32, 30), (33, 41), (28, 41)]), vest, d=1)
    # satchel strap + bag
    t.s.line(17, 30, 31, 41, bag[1]); t.s.line(18, 30, 32, 41, bag[2])
    t.form(t.E(28, 39, 37, 45), bag, d=1, hi=lambda c, o: t.s.line(30, 40, 33, 40, c, only=o))
    t.s.rect(31, 41, 33, 42, bag[0])
    arm(t, -1, shirt, skin)
    arm(t, 1, shirt, skin)
    head(t, skin)
    ears(t, skin)
    # big curls
    curls = t.group(*[t.C(x, y, r) for x, y, r in [(14, 11, 4), (18, 7, 4), (24, 6, 5), (30, 7, 4), (34, 11, 4), (12, 16, 3), (36, 16, 3)]])
    curls(skin[1], 0, 1, skin[2])
    t.form(curls, hair, d=1)
    front = t.group(*[t.C(x, y, r) for x, y, r in [(16, 11, 3), (21, 10, 3), (26, 10, 3), (31, 11, 3)]])
    t.form(front, hair, d=1)
    for x, y in [(13, 9), (17, 5), (23, 4), (29, 5), (15, 9), (20, 8), (25, 8), (30, 9)]:
        t.s.px(x, y, hair[3], only=hair[2])
    eyes(t, iris)
    blush(t)
    mouth(t, "grin")
    # clover badge
    t.stamp([".C.", "CCC", ".C."], 25, 33, {"C": clover[2]})
    t.s.px(26, 34, clover[3])
    return t


def bonnie_bonk():
    t = T("bonnie-bonk")
    skin = t.mat("#ffd8bf", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#e8673a", hue=18)
    shirt = t.mat("#fff0d8", hue=8, dark=0.25, light=0.5)
    apron = t.mat("#8a5a3a", hue=14)
    gold = t.mat("#f2c14e", hue=20)
    steel = t.mat("#aab3c4", hue=14, dark=0.45, light=0.8)
    wood = t.mat("#7a4a2a", hue=14)
    iris = t.mat("#b8702a")
    # hammer behind on the right
    t.form(t.L([(35, 44), (40, 24)], 2), wood, d=0)
    t.form(t.R(34, 16, 46, 24), steel, d=1, hi=lambda c, o: t.s.line(35, 17, 44, 17, c, only=o))
    t.stamp([".G.", "GGG", ".G."], 39, 18, {"G": gold[3]})
    t.form(t.E(11, 5, 37, 27), hair, d=2)
    # braids
    for bx in (9, 35):
        braid = t.group(*[t.E(bx, y, bx + 4, y + 4) for y in (21, 25, 29, 33)])
        t.form(braid, hair, d=1)
        t.form(t.R(bx, 28, bx + 4, 29), gold, d=0)
        t.form(t.R(bx, 36, bx + 4, 37), gold, d=0)
    legs(t, t.mat("#5a4a3a"), t.mat("#3a2a2a"))
    torso(t, shirt)
    t.form(t.P([(18, 32), (30, 32), (31, 42), (17, 42)]), apron, d=1)
    t.s.line(18, 32, 18, 29, apron[1]); t.s.line(30, 32, 30, 29, apron[1])
    t.stamp(["G.G", ".G.", "G.G"], 23, 35, {"G": gold[2]})
    arm(t, -1, shirt, skin)
    arm(t, 1, shirt, skin)
    head(t, skin)
    bangs = bangs_shape(t)
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    hair_halo(t, hair, cy=12)
    # headband
    t.form(t.R(12, 8, 36, 9), gold, d=0)
    t.s.line(12, 8, 36, 8, gold[3])
    eyes(t, iris)
    blush(t)
    mouth(t, "open")
    return t


def big_bo():
    t = T("big-bo")
    skin = t.mat("#c3c8e0", hue=12, dark=0.4, light=0.6)
    hair = t.mat("#566895", hue=14)
    tunic = t.mat("#76a867", hue=14)
    stone = t.mat("#9fa2b6", hue=10, dark=0.45)
    moss = t.mat("#a3d982", hue=14)
    buddy = t.mat("#e0d2b8", hue=10, dark=0.35)
    sprout = t.mat("#5fc256", hue=14)
    rune = "#7ae4ff"
    iris = t.mat("#3a7ad8")
    legs(t, t.mat("#5a5a6e"), t.mat("#3a3a4a"))
    torso(t, tunic, x0=13, x1=35, flare=2)
    t.s.rect(13, 39, 35, 40, stone[1], only=tunic[1]); t.s.rect(13, 39, 35, 40, stone[1], only=tunic[2])
    # big stone pauldrons with moss
    for x0 in (6, 30):
        t.form(t.E(x0, 26, x0 + 12, 36), stone, d=2, sep=True, hi=lambda c, o, x0=x0: t.s.line(x0 + 3, 28, x0 + 6, 27, c, only=o))
        t.form(t.E(x0 + 1, 25, x0 + 10, 29), moss, d=1)
    # hands hugging the buddy
    head(t, skin)
    # topknot hair + sprout
    top = t.E(15, 3, 33, 12)
    top(skin[1], 0, 1, skin[2])
    t.form(top, hair, d=1)
    t.form(t.P([(19, 6), (21, 1), (24, 4), (27, 1), (29, 6)]), hair, d=1)
    t.form(t.P([(24, 3), (21, -1), (19, 2)]), sprout, d=0)
    t.form(t.P([(24, 3), (27, -1), (29, 2)]), sprout, d=0)
    # rune marks
    for x in (13, 34):
        t.s.px(x, 18, rune); t.s.px(x + (1 if x < 24 else -1), 19, rune); t.s.px(x, 20, rune)
    eyes(t, iris)
    blush(t)
    mouth(t, "open")
    # buddy (a little stone pup) held in front
    t.form(t.E(18, 33, 30, 44), buddy, d=1)
    t.form(t.E(20, 31, 28, 35), moss, d=1)
    t.stamp(["K...K", ".....", "..M.."], 22, 37, {"K": "#2a1a35", "M": "#7a3048"})
    t.s.px(21, 39, "#ff9ab4"); t.s.px(27, 39, "#ff9ab4")
    t.form(t.C(17, 39, 2), skin, d=1)
    t.form(t.C(31, 39, 2), skin, d=1)
    return t


def kiko_cog():
    t = T("kiko-cog")
    skin = t.mat("#ffe0cf", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#b39cf0", hue=16)
    shirt = t.mat("#fff8f8", hue=8, dark=0.25, light=0.5)
    overall = t.mat("#4677d6", hue=12)
    strap = t.mat("#4a3a3a", hue=8)
    brass = t.mat("#d8a040", hue=20)
    glass = t.mat("#8af0ff", hue=12, dark=0.4)
    steel = t.mat("#aab3c4", hue=14, dark=0.45, light=0.8)
    iris = t.mat("#7a4ad8")
    t.form(t.E(11, 5, 37, 27), hair, d=2)
    legs(t, t.mat("#3a5aa8"), t.mat("#4a3a3a"))
    torso(t, shirt)
    t.form(t.P([(17, 34), (31, 34), (32, 42), (16, 42)]), overall, d=1)
    t.form(t.R(18, 29, 19, 34), overall, d=0); t.form(t.R(29, 29, 30, 34), overall, d=0)
    t.s.px(19, 35, brass[3]); t.s.px(29, 35, brass[3])
    t.form(t.R(22, 37, 26, 39), overall, d=0)  # pocket
    t.s.rect(22, 37, 26, 37, overall[1])
    arm(t, -1, shirt, skin)
    head(t, skin)
    ears(t, skin, "elf")
    bangs = bangs_shape(t, [(13, 13), (15, 16), (17, 12), (20, 15), (24, 11), (28, 15), (31, 12), (33, 16), (35, 13)])
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    # spiky crown tufts
    t.form(t.P([(13, 8), (14, 2), (18, 6), (20, 1), (24, 5), (28, 1), (30, 6), (34, 2), (35, 8)]), hair, d=1)
    hair_halo(t, hair, cy=12)
    # goggles on the forehead
    t.form(t.R(11, 8, 37, 10), strap, d=0)
    for cx in (19, 29):
        t.form(t.C(cx, 9, 4), brass, d=1)
        t.form(t.C(cx, 9, 2), glass, d=1)
        t.s.px(cx - 1, 8, "#ffffff")
    eyes(t, iris)
    blush(t)
    mouth(t, "open")
    # wrench
    t.form(t.L([(32, 41), (39, 31)], 2), steel, d=0)
    t.form(t.C(40, 30, 3), steel, d=1)
    t.s.rect(40, 27, 41, 29, None)
    arm(t, 1, shirt, skin)
    return t


def nami_splash():
    t = T("nami-splash")
    skin = t.mat("#cdeef2", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#33a9cf", hue=14)
    fin = t.mat("#55ccbc", hue=14)
    robe = t.mat("#2a78b8", hue=12)
    coral = t.mat("#ffb8cc", hue=10, dark=0.35)
    gold = t.mat("#f2c14e", hue=20)
    orb = t.mat("#8ad8ff", hue=12, dark=0.4)
    iris = t.mat("#1a8ab0")
    # fin ears behind
    for side in (-1, 1):
        pts = [(12, 20), (3, 11), (4, 17), (2, 21), (5, 22), (4, 27), (12, 25)]
        if side > 0:
            pts = [(48 - x, y) for x, y in pts]
        t.form(t.P(pts), fin, d=1)
    # long wavy hair
    t.form(t.group(t.E(10, 6, 38, 31), t.L([(12, 20), (10, 28), (12, 34), (10, 39)], 4), t.L([(33, 20), (35, 28), (33, 34), (35, 39)], 4)), hair, d=2)
    legs(t, t.mat("#2a5a88"), t.mat("#1e4a6a"))
    torso(t, robe, flare=3)
    for x, y in [(20, 35), (24, 37), (28, 35), (22, 40), (26, 40)]:
        t.s.px(x, y, orb[3])
    t.s.px(19, 34, orb[4])
    arm(t, -1, robe, skin)
    head(t, skin)
    bangs = bangs_shape(t, [(13, 14), (16, 17), (18, 12), (21, 16), (24, 12), (27, 16), (30, 12), (32, 17), (35, 14)])
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    hair_halo(t, hair)
    # coral clip
    t.stamp([".C.C", "CCCC", ".CC."], 30, 5, {"C": coral[2]})
    t.s.px(31, 5, coral[3])
    # scale freckles
    for x in (13, 34):
        t.s.px(x, 22, fin[1]); t.s.px(x + (1 if x < 24 else -1), 23, fin[1])
    eyes(t, iris)
    blush(t)
    mouth(t, "cat")
    # staff with water orb
    t.form(t.R(38, 13, 39, 45), gold, d=0)
    t.s.line(38, 13, 38, 45, gold[3])
    t.form(t.C(38, 9, 4), orb, d=1, hi=lambda c, o: (t.s.px(36, 7, "#ffffff"), t.s.px(37, 7, c, only=o)))
    arm(t, 1, robe, skin)
    return t


def rory_roar():
    t = T("rory-roar")
    skin = t.mat("#ff9f63", hue=16, dark=0.4)
    belly = t.mat("#ffd9a8", hue=12, dark=0.35)
    horn = t.mat("#fff0d8", hue=10, dark=0.35)
    crest = t.mat("#e8403a", hue=14)
    robe = t.mat("#c43c3a", hue=14)
    gold = t.mat("#f2c14e", hue=20)
    flame = t.mat("#ff7a2a", hue=22)
    iris = t.mat("#ffb020", hue=18)
    # tail behind
    t.form(t.L([(28, 40), (36, 43), (41, 39)], 3), skin, d=1)
    t.form(t.P([(41, 40), (45, 33), (44, 40)]), crest, d=0)
    legs(t, t.mat("#7a2a2a"), t.mat("#4a2a2a"))
    torso(t, robe, flare=2)
    t.form(t.R(23, 30, 25, 41), gold, d=0)
    t.s.line(23, 30, 23, 41, gold[3])
    arm(t, -1, robe, skin)
    head(t, skin)
    # snout plate
    t.form(t.E(17, 22, 31, 30), belly, d=1)
    # horns
    for side in (-1, 1):
        pts = [(15, 11), (10, 4), (7, 2), (9, 6), (12, 13)]
        if side > 0:
            pts = [(48 - x, y) for x, y in pts]
        t.form(t.P(pts), horn, d=1)
    # crest
    t.form(t.P([(17, 9), (19, 2), (21, 6), (24, 0), (27, 6), (29, 2), (31, 9), (24, 11)]), crest, d=1)
    for x, y in [(13, 22), (14, 24), (34, 22), (33, 24)]:
        t.s.px(x, y, skin[1])
    eyes(t, iris, "fierce")
    mouth(t, "fang", y=26)
    t.s.px(22, 24, skin[0]); t.s.px(26, 24, skin[0])  # nostrils
    # flame in the right hand
    t.form(t.P([(33, 41), (34, 33), (36, 36), (38, 30), (40, 35), (42, 32), (42, 41)]), flame, d=1)
    t.form(t.P([(35, 41), (37, 36), (39, 41)]), t.mat("#ffe14a", hue=20), d=0)
    arm(t, 1, robe, skin, dx=1)
    return t


def gogo_grr():
    t = T("gogo-grr")
    skin = t.mat("#86cc76", hue=14, dark=0.42)
    hair = t.mat("#33334a", hue=10, dark=0.45, light=0.45)
    fur = t.mat("#efe2cc", hue=10, dark=0.35)
    leather = t.mat("#8a5a3a", hue=14)
    gold = t.mat("#f2c14e", hue=20)
    paint = "#e8503a"
    iris = t.mat("#d84a3a")
    legs(t, t.mat("#5a3a2a"), t.mat("#2e2e3a"))
    torso(t, leather, x0=14, x1=34, flare=1)
    t.form(t.R(14, 38, 34, 40), gold, d=0)
    t.s.line(14, 38, 34, 38, gold[3])
    t.form(t.R(22, 38, 26, 40), t.mat("#d84a3a"), d=0)
    # muscular bare arms
    arm(t, -1, skin, skin, dx=1)
    arm(t, 1, skin, skin, dx=1)
    # fur mantle
    t.form(t.group(t.E(10, 26, 22, 34), t.E(26, 26, 38, 34)), fur, d=1,
           hi=lambda c, o: [t.s.px(x, 27, c, only=o) for x in (13, 15, 29, 31)])
    for x in range(11, 38, 3):
        t.s.px(x, 33, fur[1])
    head(t, skin)
    ears(t, skin, "orc")
    # shaved sides (stubble) + a mohawk strip into a topknot
    t.s.ellipse(13, 7, 35, 16, skin[1], only=skin[2])
    t.s.ellipse(14, 6, 34, 14, mix(skin[2], hair[2], 0.35), only=skin[1])
    mohawk = t.P([(19, 14), (19, 6), (21, 4), (27, 4), (29, 6), (29, 14), (24, 12)])
    mohawk(skin[0], 0, 1, skin[1])
    t.form(mohawk, hair, d=1, hi=lambda c, o: t.s.line(21, 6, 21, 11, c, only=o))
    t.form(t.C(24, 3, 3), hair, d=1, hi=lambda c, o: t.s.px(23, 2, c, only=o))
    t.form(t.R(21, 5, 27, 6), t.mat("#e8503a"), d=0)
    # war paint
    for x in (13, 32):
        t.s.rect(x, 21, x + 2, 21, paint, only=skin[2])
        t.s.rect(x, 23, x + 2, 23, paint, only=skin[2])
    eyes(t, iris, "fierce")
    mouth(t, "tusk", y=26)
    return t


def mimi_moon():
    t = T("mimi-moon")
    skin = t.mat("#e8d2f8", hue=12, dark=0.35, light=0.6)
    hair = t.mat("#3e2c52", hue=12, dark=0.45, light=0.5)
    horn = t.mat("#7650a0", hue=14)
    dress = t.mat("#5a3a7c", hue=12)
    collar = t.mat("#fff8ff", hue=8, dark=0.25, light=0.5)
    bow = t.mat("#ff7ab8", hue=14)
    moon = t.mat("#ffe36e", hue=18)
    tail = t.mat("#8a5ab8", hue=14)
    iris = t.mat("#ff5aa8", hue=14)
    # tail
    t.form(t.L([(30, 41), (38, 44), (41, 39)], 2), tail, d=0)
    t.form(t.P([(39, 39), (42, 34), (45, 38), (42, 40)]), tail, d=1)
    # long straight hair
    t.form(t.group(t.E(10, 5, 38, 30),
                   t.P([(10, 18), (16, 18), (17, 38), (15, 36), (13, 40), (11, 37), (8, 39)]),
                   t.P([(32, 18), (38, 18), (40, 39), (37, 37), (35, 40), (33, 36), (31, 38)])), hair, d=2)
    t.s.line(12, 24, 12, 34, hair[3], only=hair[2])
    legs(t, t.mat("#4a3a66"), t.mat("#2a1e34"))
    torso(t, dress, flare=3)
    t.form(t.E(19, 29, 29, 33), collar, d=0)
    t.stamp(["BB.BB", ".BBB."], 22, 31, {"B": bow[2]})
    t.s.px(24, 32, bow[3])
    arm(t, -1, dress, skin)
    arm(t, 1, dress, skin)
    head(t, skin)
    # straight hime-cut bangs
    bangs = t.P([(11, 18), (11, 10), (14, 6), (18, 4), (24, 3), (30, 4), (34, 6), (37, 10), (37, 18), (36, 14), (12, 14)])
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    t.s.line(19, 14, 19, 15, hair[2]); t.s.line(29, 14, 29, 15, hair[2])
    hair_halo(t, hair)
    # curled horns
    for side in (-1, 1):
        pts = [(15, 7), (12, 1), (9, 1), (8, 4), (11, 3), (13, 9)]
        if side > 0:
            pts = [(48 - x, y) for x, y in pts]
        t.form(t.P(pts), horn, d=1)
    # crescent moon pin
    t.stamp([".MM", "M..", "M..", ".MM"], 31, 8, {"M": moon[2]})
    eyes(t, iris, "sly")
    blush(t)
    mouth(t, "dot", y=26)
    return t


def kuro_kage():
    t = T("kuro-kage")
    skin = t.mat("#9fa0d0", hue=12, dark=0.4, light=0.6)
    hair = t.mat("#e6e4fa", hue=10, dark=0.4, light=0.5)
    suit = t.mat("#2c2c5c", hue=10, dark=0.45, light=0.45)
    scarf = t.mat("#4a4a8e", hue=12)
    band = t.mat("#e8405a", hue=14)
    steel = t.mat("#d8dce8", hue=10, dark=0.45, light=0.8)
    hilt = t.mat("#8a5ab8")
    iris = t.mat("#ff5a6e", hue=14)
    legs(t, t.mat("#22224a"), t.mat("#16163a"))
    torso(t, suit)
    t.s.line(24, 33, 24, 41, suit[1])
    t.s.rect(17, 38, 31, 38, hilt[1], only=suit[2]); t.s.rect(17, 38, 31, 38, hilt[1], only=suit[1])
    arm(t, -1, suit, skin)
    head(t, skin)
    ears(t, skin, "long")
    # spiky white hair
    bangs = t.P([(11, 18), (11, 8), (13, 2), (17, 5), (20, 0), (24, 4), (28, 0), (31, 5), (35, 2), (37, 8), (37, 18),
                 (36, 14), (34, 16), (31, 12), (28, 15), (24, 11), (20, 15), (17, 12), (14, 16), (12, 14)])
    face_shadow(t, skin, bangs)
    t.form(bangs, hair, d=1)
    hair_halo(t, hair, cy=11)
    # headband with trailing ties
    t.form(t.R(11, 9, 37, 10), band, d=0)
    t.s.line(11, 9, 37, 9, band[3])
    t.form(t.L([(37, 10), (42, 8), (45, 11)], 2), band, d=0)
    t.form(t.L([(37, 10), (43, 13)], 2), band, d=0)
    eyes(t, iris, "sly")
    mouth(t, "sly", y=26)
    # scarf over the mouth line / shoulders
    t.form(t.E(13, 29, 35, 34), scarf, d=1)
    t.form(t.L([(32, 31), (39, 34), (43, 31)], 3), scarf, d=1)
    # dagger
    t.form(t.L([(35, 41), (42, 33)], 2), steel, d=0)
    t.s.line(36, 41, 42, 34, steel[4])
    t.form(t.R(33, 40, 36, 43), hilt, d=0)
    arm(t, 1, suit, skin, dx=1)
    return t


ALL = [sunny_shield, lulu_lute, fifi_feather, pippy_pocket, bonnie_bonk, big_bo,
       kiko_cog, nami_splash, rory_roar, gogo_grr, mimi_moon, kuro_kage]


KEYS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
JS = os.path.join(HERE, "..", "..", "src", "shared", "art", "tamers.js")


def export_js(sprites):
    """Write the game's Tamer sprites: per Tamer a palette (one letter per colour) and 48 rows.
    '.' = transparent. The game draws these exactly (no auto outline/lighting)."""
    lines = [
        "// GENERATED by pixel-art/tamers/build.py (pixel-art-studio). Do not edit by hand:",
        "// change build.py and run `python pixel-art/tamers/build.py`.",
        "// The 12 Tamers, 48x48, hand-shaded: each has a palette (letter -> colour) and rows ('.' = empty).",
        "export const TAMERS = {",
    ]
    for t in sprites:
        im = t.s._img()
        pal, rows = {}, []
        for y in range(H):
            row = ""
            for x in range(W):
                r, g, b, a = im.getpixel((x, y))
                if not a:
                    row += "."
                    continue
                c = "#%02x%02x%02x" % (r, g, b)
                if c not in pal:
                    pal[c] = KEYS[len(pal)]
                row += pal[c]
            rows.append(row)
        pal_js = ", ".join(f"{k}: '{c}'" for c, k in pal.items())
        lines.append(f"  '{t.id}': {{")
        lines.append(f"    pal: {{ {pal_js} }},")
        lines.append("    rows: [")
        lines += [f"      '{r}'," for r in rows]
        lines.append("    ],")
        lines.append("  },")
    lines.append("};")
    with open(JS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print("js ->", os.path.normpath(JS))


def main():
    from PIL import Image
    sprites = []
    for fn in ALL:
        t = fn().outline()
        sprites.append(t)
        t.s.save_png(os.path.join(OUT, f"{t.id}.png"))
        t.s.save_png(os.path.join(OUT, f"{t.id}@8x.png"), scale=8)
    # working contact sheet (not a deliverable)
    S, cols = 6, 6
    sheet = Image.new("RGBA", (cols * 50 * S, 2 * 50 * S), "#fff0f7")
    for n, t in enumerate(sprites):
        im = Image.open(os.path.join(OUT, f"{t.id}.png")).resize((W * S, H * S), Image.NEAREST)
        sheet.alpha_composite(im, ((n % cols) * 50 * S + S, (n // cols) * 50 * S + S))
    sheet.save(os.path.join(HERE, "sheet.png"))
    # silhouettes
    sil = Image.new("RGB", (cols * 50 * 3, 2 * 50 * 3), "#e8e4da")
    for n, t in enumerate(sprites):
        im = Image.open(os.path.join(OUT, f"{t.id}.png"))
        m = Image.new("RGB", im.size, "#22242e")
        sil.paste(m.resize((W * 3, H * 3), Image.NEAREST), ((n % cols) * 150 + 3, (n // cols) * 150 + 3),
                  im.split()[3].resize((W * 3, H * 3), Image.NEAREST))
    sil.save(os.path.join(HERE, "silhouettes.png"))
    export_js(sprites)
    for t in sprites:
        cols_used = len({p for p in t.s._img().get_flattened_data() if p[3]})
        print(f"{t.id:14s} colours={cols_used}")


if __name__ == "__main__":
    main()
