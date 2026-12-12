"""The 12 Tamers in three-quarter view, turned towards their rival: used in battles and the signature cut-in.
(The front view from build.py stays for the Tamer pick, bracket, results and champion screens.)

Same pixel-art-studio canvas, materials, light (top-left) and selective outline as build.py.
Drawn facing RIGHT: near side = left (full size), far side = right (narrower, darker, partly hidden).
The game file is exported mirrored (facing LEFT) so Tamers and beasts share one rule: the left team is flipped.

Run:  python turned.py   ->  turned/<id>.png, sheet-turned.png, src/shared/art/tamers-turned.js
"""
import os
from PIL import Image
import build as B
from build import T, mix

HERE = B.HERE
DEST = os.path.join(HERE, "turned")
JS = os.path.join(HERE, "..", "..", "src", "shared", "art", "tamers-turned.js")
K, WH = "#2a1a35", "#ffffff"
BLUSH = "#ff9ab4"

NEAR = {
    "open": [".KKKKK", "KKKKKK", "KKWWDK", ".KWDDK", ".KMMMK", ".KMLMK", "..KKK."],
    "sly": ["......", "KKKKKK", ".KKKKK", ".KWDDK", ".KMMMK", ".KMLMK", "..KKK."],
    "fierce": ["KK....", "KKKKK.", ".KWWKK", ".KWDDK", ".KMMMK", ".KMLMK", "..KKK."],
}
FAR = {
    "open": ["KKKK", "KKKK", "KWDK", "KWDK", "KMMK", "KLMK", ".KK."],
    "sly": ["....", "KKKK", "KKKK", "KWDK", "KMMK", "KLMK", ".KK."],
    "fierce": ["..KK", ".KKK", "KKDK", "KWDK", "KMMK", "KLMK", ".KK."],
}


# ---------- turned rig ----------
def dim(m):
    """The same material in shade, for far-side parts."""
    return [m[0], m[0], m[1], m[2], m[3]]


def eyes(t, iris, shape="open", blush=True):
    cm = {"K": K, "W": WH, "D": iris[0], "M": iris[2], "L": iris[3]}
    t.stamp(NEAR[shape], 21, 17, cm)
    t.stamp(FAR[shape], 31, 17, cm)
    if blush:
        t.s.rect(20, 25, 22, 25, BLUSH)
        t.s.rect(34, 25, 35, 25, BLUSH, only="opaque")


def mouth(t, kind, y=26):
    """build.mouth, moved over to the turned face."""
    plain = t.stamp
    t.stamp = lambda rows, x, y, cmap, only=None: plain(rows, x + 6, y, cmap, only)
    B.mouth(t, kind, y)
    t.stamp = plain


def legs(t, pants, shoes, bare=False):
    far = dim(shoes)
    t.form(t.R(27, 38, 30, 42), dim(pants), d=0)
    t.form(t.E(26, 41, 34, 45), far, d=1)
    t.form(t.R(20, 38, 24, 43), pants, d=0)
    t.E(20, 41, 28, 46)(shoes[0], o="opaque")
    t.form(t.E(19, 42, 27, 46), shoes, d=1, hi=lambda c, o: None if bare else t.s.rect(22, 43, 23, 43, c, only=o))


def torso(t, cloth, x0=18, x1=31, flare=1, y1=41):
    t.form(t.P([(x0, 29), (x1, 29), (x1 + 1 + flare, y1), (x0 - flare, y1)]), cloth, d=1)
    t.s.line(x0 + 2, 31, x0 + 1, 35, cloth[3], only=cloth[2])


def far_arm(t, sleeve, skin, x=31):
    t.form(t.E(x, 30, x + 4, 37), dim(sleeve), d=1)
    t.form(t.R(x + 2, 36, x + 4, 38), skin, d=0)
    t.s.rect(x + 2, 38, x + 4, 38, skin[1])


def near_arm(t, sleeve, skin, x=15, hand=True):
    t.form(t.E(x, 29, x + 6, 38), sleeve, d=1, sep=True)
    if hand:
        t.form(t.C(x + 4, 38, 2), skin, d=1)


def head(t, skin):
    t.form(t.group(t.E(13, 6, 36, 29), t.P([(18, 22), (36, 20), (36, 25), (33, 29), (29, 31), (22, 29)])), skin, d=1)


def far_ear(t, skin, kind):
    """Only the tip shows past the far cheek. Drawn before the head."""
    tip = {"elf": (41, 12), "long": (43, 9), "orc": (40, 14)}[kind]
    t.form(t.P([(35, 17), tip, (tip[0] - 1, tip[1] + 4), (35, 23)]), dim(skin), d=0)


def near_ear(t, skin, kind="round", x=14):
    if kind == "round":
        t.form(t.E(x, 19, x + 4, 25), skin, d=1)
        t.s.rect(x + 2, 22, x + 2, 23, skin[1])
        return
    n = {"elf": 8, "long": 12, "orc": 7}[kind]
    tip = (x + 3 - n, 13 - (n - 8))
    t.form(t.P([(x + 4, 18), tip, (tip[0] + 1, tip[1] + 4), (x + 3, 25)]), skin, d=1, sep=True)
    t.s.line(x + 2, 19, x + 1, 22, skin[1])


CROWN = [(10, 20), (10, 11), (13, 6), (18, 4), (25, 3), (31, 4), (35, 7), (37, 12), (37, 17)]


def fringe(t, skin, hair, lower=None, halo=True, cy=13):
    """Crown plus a jagged fringe and a side lock on the near side. lower: edge points, right to left."""
    lower = lower or [(35, 14), (33, 16), (31, 12), (28, 16), (25, 11), (22, 16), (20, 13), (18, 18), (16, 19), (14, 23), (11, 23)]
    shape = t.P(CROWN + lower)
    shape(skin[1], 0, 1, skin[2])
    t.form(shape, hair, d=1)
    if halo:
        B.hair_halo(t, hair, cx=23, cy=cy, rx=9, ry=6, a0=195, a1=290)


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
    t.form(t.P([(16, 29), (31, 29), (31, 44), (9, 45), (12, 39)]), cape, d=2)
    t.form(t.E(10, 5, 33, 27), hair, d=2)
    legs(t, t.mat("#4a5a8a"), boots)
    t.form(t.P([(18, 29), (31, 29), (33, 41), (17, 41)]), steel, d=1)
    t.form(t.P([(24, 30), (30, 30), (32, 41), (24, 41)]), blue, d=1)
    t.s.rect(17, 38, 33, 38, boots[2], only="opaque")
    t.s.px(28, 38, gold[3])
    far_arm(t, steel, skin)
    head(t, skin)
    fringe(t, skin, hair, [(35, 14), (33, 16), (31, 12), (28, 16), (25, 11), (22, 16), (20, 13), (18, 19), (17, 24), (14, 25), (11, 23)])
    t.form(t.L([(23, 4), (22, 1), (19, 1)], 2), hair, d=0)
    near_ear(t, skin)
    eyes(t, blue)
    mouth(t, "open")
    t.form(t.E(15, 28, 22, 34), steel, d=1, sep=True)
    t.form(t.L([(17, 33), (20, 36)], 3), steel, d=0)
    t.form(t.E(12, 31, 24, 45), gold, d=1)
    t.form(t.E(14, 33, 23, 43), steel, d=1)
    t.form(t.E(17, 36, 21, 40), blue, d=0)
    t.s.line(15, 36, 16, 35, steel[4])
    for x, y in ((18, 31), (12, 38), (24, 38), (18, 45)):
        t.s.px(x, y, gold[4])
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
    note = "#8a3fb8"
    t.form(t.group(t.E(9, 5, 36, 29), t.P([(9, 16), (20, 16), (20, 37), (15, 39), (9, 37)]), t.P([(34, 19), (37, 19), (38, 33), (34, 34)])), hair, d=2)
    far_ear(t, skin, "elf")
    legs(t, t.mat("#3a6a7a"), t.mat("#7a4a5a"))
    torso(t, dress, flare=2)
    t.form(t.E(21, 29, 32, 33), collar, d=0)
    t.s.px(28, 32, "#ff7ab8")
    far_arm(t, dress, skin, x=32)
    head(t, skin)
    fringe(t, skin, hair)
    t.form(t.E(9, 2, 30, 9), beret, d=1, hi=lambda c, o: t.s.line(13, 4, 19, 3, c, only=o))
    t.form(t.L([(15, 4), (11, 1), (8, 1)], 2), feather, d=0)        # feather sweeps back
    near_ear(t, skin, "elf")
    eyes(t, t.mat("#24a56a"))
    mouth(t, "open")
    # lute across the front, neck pointing up towards the rival
    t.form(t.L([(27, 38), (38, 30)], 2), wood, d=0)
    t.form(t.R(38, 28, 41, 31), wood, d=0)
    t.form(t.E(17, 33, 29, 44), wood, d=1, sep=True, hi=lambda c, o: t.s.line(19, 36, 21, 34, c, only=o))
    t.s.circle(24, 38, 1, "#5a2e1a", fill=True)
    t.s.line(19, 41, 23, 42, wood[0])
    t.form(t.E(14, 29, 20, 37), dress, d=1, sep=True)
    t.form(t.C(21, 37, 2), skin, d=1)
    t.stamp([".NN", ".N.", "NN."], 43, 20, {"N": note})
    t.stamp([".NN", ".N.", "NN."], 41, 9, {"N": note})
    return t


def fifi_feather():
    t = T("fifi-feather")
    skin = t.mat("#ffe2cc", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#6fd4a2", hue=18)
    tunic = t.mat("#479456", hue=14)
    leaf = t.mat("#b9ebc6", hue=10, dark=0.35)
    wood = t.mat("#8a5a34", hue=14)
    # ponytail streams out behind
    t.form(t.L([(13, 11), (7, 17), (5, 25), (8, 32)], 3), hair, d=1)
    t.form(t.E(10, 5, 35, 27), hair, d=2)
    far_ear(t, skin, "long")
    # bow held out in front by the far hand
    t.s.line(38, 22, 38, 44, "#f4f4f4")
    t.arc(37, 33, 7, 12, -85, 85, wood[2], thick=2)
    t.edge[wood[2].lower()] = mix(wood[0], B.INK, 0.35)
    legs(t, t.mat("#3a6a44"), t.mat("#6a4a2a"))
    torso(t, tunic)
    t.form(t.P([(22, 30), (28, 37), (32, 30)]), leaf, d=0)
    t.s.rect(16, 38, 34, 38, wood[1], only="opaque")
    t.s.line(19, 30, 31, 39, wood[2], only=tunic[2])
    t.form(t.L([(31, 32), (40, 34)], 3), dim(tunic), d=0)
    t.form(t.C(43, 34, 2), skin, d=1)
    head(t, skin)
    fringe(t, skin, hair)
    white = t.mat("#f4f0ff", hue=8, dark=0.3)
    t.form(t.P([(18, 8), (9, 1), (12, 9)]), white, d=0)            # feather clip
    t.s.line(17, 8, 11, 3, "#b8b0d8")
    near_ear(t, skin, "long")
    eyes(t, t.mat("#1f8a5a"))
    mouth(t, "smile")
    near_arm(t, tunic, skin)
    return t


def pippy_pocket():
    t = T("pippy-pocket")
    skin = t.mat("#ffd2ad", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#8a5a3a", hue=16)
    shirt = t.mat("#fff8ec", hue=8, dark=0.25, light=0.5)
    vest = t.mat("#e8c447", hue=18)
    bag = t.mat("#a8743e", hue=14)
    clover = t.mat("#4ab84a")
    legs(t, t.mat("#6a8a3a"), skin, bare=True)
    torso(t, shirt)
    t.form(t.P([(17, 30), (24, 30), (25, 41), (16, 41)]), vest, d=1)
    t.form(t.P([(30, 30), (32, 30), (34, 41), (31, 41)]), dim(vest), d=0)
    t.s.line(30, 30, 20, 40, bag[1]); t.s.line(29, 30, 19, 40, bag[2])
    far_arm(t, shirt, skin)
    t.form(t.E(9, 9, 24, 25), hair, d=1)
    head(t, skin)
    curls = t.group(*[t.C(x, y, r) for x, y, r in [(13, 11, 4), (17, 7, 4), (23, 6, 5), (29, 6, 4), (33, 10, 4), (12, 17, 4), (14, 22, 3), (36, 14, 2)]])
    curls(skin[1], 0, 1, skin[2])
    t.form(curls, hair, d=1)
    t.form(t.group(*[t.C(x, y, r) for x, y, r in [(18, 12, 3), (23, 11, 3), (28, 11, 3), (33, 12, 2)]]), hair, d=1)
    for x, y in [(12, 9), (16, 5), (22, 4), (28, 4), (16, 11), (22, 9), (27, 9), (11, 16), (32, 9)]:
        t.s.px(x, y, hair[3], only=hair[2])
    near_ear(t, skin, x=15)
    eyes(t, t.mat("#c8862a"))
    mouth(t, "grin")
    t.stamp([".C.", "CCC", ".C."], 26, 33, {"C": clover[2]})
    t.s.px(27, 34, clover[3])
    near_arm(t, shirt, skin, hand=False)
    t.form(t.E(11, 38, 21, 45), bag, d=1, sep=True, hi=lambda c, o: t.s.line(13, 40, 16, 39, c, only=o))
    t.s.rect(15, 41, 17, 42, bag[0])
    t.form(t.C(20, 37, 2), skin, d=1)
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

    def braid(x, m, y0=21):
        t.form(t.group(*[t.E(x, y, x + 4, y + 4) for y in range(y0, y0 + 13, 4)]), m, d=1)
        t.form(t.R(x, y0 + 7, x + 4, y0 + 8), gold, d=0)
        t.form(t.R(x, y0 + 15, x + 4, y0 + 16), gold, d=0)

    t.form(t.E(10, 5, 35, 27), hair, d=2)
    # hammer rests on the near shoulder, head behind her
    t.form(t.L([(21, 39), (8, 27)], 2), wood, d=0)
    t.form(t.P([(1, 25), (7, 19), (14, 26), (8, 32)]), steel, d=1, hi=lambda c, o: t.s.line(3, 24, 7, 20, c, only=o))
    t.stamp([".G.", "GGG", ".G."], 6, 24, {"G": gold[3]})
    legs(t, t.mat("#5a4a3a"), t.mat("#3a2a2a"))
    torso(t, shirt)
    t.form(t.P([(20, 32), (32, 32), (34, 42), (19, 42)]), apron, d=1)
    t.s.line(21, 32, 21, 29, apron[1]); t.s.line(31, 32, 31, 29, apron[1])
    t.stamp(["G.G", ".G.", "G.G"], 27, 35, {"G": gold[2]})
    far_arm(t, shirt, skin, x=32)
    head(t, skin)
    fringe(t, skin, hair, cy=12)
    t.form(t.R(11, 8, 36, 9), gold, d=0)
    t.s.line(11, 8, 36, 8, gold[3])
    eyes(t, t.mat("#b8702a"))
    mouth(t, "open")
    t.form(t.E(17, 30, 23, 38), shirt, d=1, sep=True)
    t.form(t.C(22, 38, 2), skin, d=1)
    braid(13, hair, 22)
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
    legs(t, t.mat("#5a5a6e"), t.mat("#3a3a4a"))
    torso(t, tunic, x0=15, x1=34, flare=2)
    t.s.rect(13, 39, 37, 40, stone[1], only="opaque")
    # far pauldron, smaller and darker
    t.form(t.E(31, 27, 40, 35), dim(stone), d=1)
    t.form(t.E(32, 26, 39, 29), dim(moss), d=0)
    head(t, skin)
    top = t.E(13, 3, 32, 12)
    top(skin[1], 0, 1, skin[2])
    t.form(top, hair, d=1)
    t.form(t.P([(16, 6), (17, 1), (21, 4), (24, 1), (27, 6)]), hair, d=1)
    t.form(t.P([(21, 3), (17, -1), (15, 2)]), sprout, d=0)
    t.form(t.P([(21, 3), (24, -1), (26, 2)]), sprout, d=0)
    near_ear(t, skin)
    for x, y in ((19, 18), (18, 19), (19, 20)):
        t.s.px(x, y, rune)
    eyes(t, t.mat("#3a7ad8"))
    mouth(t, "open")
    # stone pup hugged in front
    t.form(t.E(23, 32, 35, 43), buddy, d=1, sep=True)
    t.form(t.E(25, 30, 33, 34), moss, d=1)
    t.stamp(["K..K", "....", ".MM."], 29, 36, {"K": K, "M": "#7a3048"})
    t.s.px(28, 38, BLUSH)
    t.form(t.C(35, 39, 1), skin, d=0)
    # near pauldron and arm
    t.form(t.L([(18, 35), (23, 38)], 4), skin, d=1)
    t.form(t.C(26, 40, 2), skin, d=1)
    t.form(t.E(9, 26, 22, 37), stone, d=2, sep=True, hi=lambda c, o: t.s.line(12, 29, 15, 28, c, only=o))
    t.form(t.E(10, 25, 20, 29), moss, d=1)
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
    t.form(t.E(10, 5, 35, 27), hair, d=2)
    far_ear(t, skin, "elf")
    legs(t, t.mat("#3a5aa8"), t.mat("#4a3a3a"))
    torso(t, shirt)
    t.form(t.P([(19, 34), (32, 34), (34, 42), (17, 42)]), overall, d=1)
    t.form(t.R(22, 29, 23, 34), overall, d=0); t.form(t.R(31, 29, 32, 34), overall, d=0)
    t.s.px(23, 35, brass[3]); t.s.px(31, 35, brass[3])
    t.s.rect(26, 37, 30, 37, overall[1])
    # wrench held up in front
    t.form(t.L([(34, 38), (39, 30)], 2), steel, d=0)
    t.form(t.C(40, 28, 3), steel, d=1)
    t.s.rect(41, 25, 42, 27, None)
    t.form(t.E(31, 30, 35, 37), dim(shirt), d=1)
    t.form(t.C(35, 37, 2), skin, d=1)
    head(t, skin)
    fringe(t, skin, hair, cy=12)
    t.form(t.P([(11, 9), (10, 3), (15, 6), (16, 1), (21, 5), (24, 0), (27, 5), (32, 2), (34, 8)]), hair, d=1)
    t.form(t.R(10, 8, 36, 10), strap, d=0)
    t.form(t.C(24, 9, 4), brass, d=1); t.form(t.C(24, 9, 2), glass, d=1); t.s.px(23, 8, WH)
    t.form(t.E(31, 5, 36, 13), brass, d=1); t.form(t.E(32, 7, 35, 11), glass, d=1); t.s.px(33, 8, WH)
    near_ear(t, skin, "elf")
    eyes(t, t.mat("#7a4ad8"))
    mouth(t, "open")
    near_arm(t, shirt, skin)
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
    t.form(t.P([(35, 18), (41, 13), (40, 18), (42, 21), (39, 23), (35, 24)]), dim(fin), d=1)
    t.form(t.group(t.E(9, 5, 36, 30), t.L([(11, 19), (9, 27), (11, 33), (8, 39)], 5), t.L([(15, 24), (16, 31), (15, 37)], 4)), hair, d=2)
    legs(t, t.mat("#2a5a88"), t.mat("#1e4a6a"))
    torso(t, robe, flare=2)
    for x, y in [(24, 35), (28, 37), (31, 34), (25, 40), (30, 40)]:
        t.s.px(x, y, orb[3])
    t.s.px(23, 33, orb[4])
    # staff in the far hand, orb leading
    t.form(t.R(38, 16, 39, 45), gold, d=0)
    t.s.line(38, 16, 38, 45, gold[3])
    t.form(t.C(39, 11, 4), orb, d=1, hi=lambda c, o: (t.s.px(37, 9, WH), t.s.px(38, 9, c, only=o)))
    t.form(t.L([(32, 33), (36, 34)], 3), dim(robe), d=0)
    t.form(t.C(38, 35, 2), skin, d=1)
    head(t, skin)
    fringe(t, skin, hair, [(35, 14), (33, 17), (31, 12), (28, 16), (25, 12), (22, 16), (20, 13), (18, 18), (16, 20), (15, 25), (11, 25)])
    t.stamp([".C.C", "CCCC", ".CC."], 15, 7, {"C": coral[2]})
    t.s.px(16, 7, coral[3])
    # near fin ear swept back
    t.form(t.P([(18, 19), (7, 11), (9, 17), (5, 20), (9, 22), (8, 27), (17, 25)]), fin, d=1, sep=True)
    t.s.line(9, 14, 15, 20, fin[1], only=fin[2]); t.s.line(8, 20, 15, 22, fin[1], only=fin[2])
    t.s.px(19, 22, fin[1]); t.s.px(20, 23, fin[1])
    eyes(t, t.mat("#1a8ab0"))
    mouth(t, "cat")
    near_arm(t, robe, skin)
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
    yellow = t.mat("#ffe14a", hue=20)
    # tail behind
    t.form(t.L([(20, 39), (11, 43), (6, 39)], 3), skin, d=1)
    t.form(t.P([(7, 40), (2, 33), (3, 41)]), crest, d=0)
    # far horn
    t.form(t.P([(31, 10), (35, 3), (39, 1), (37, 6), (35, 12)]), dim(horn), d=1)
    legs(t, t.mat("#7a2a2a"), t.mat("#4a2a2a"))
    torso(t, robe, flare=2)
    t.form(t.R(28, 30, 30, 41), gold, d=0)
    t.s.line(28, 30, 28, 41, gold[3])
    # flame held out in the far hand
    t.form(t.P([(36, 36), (36, 28), (38, 31), (41, 24), (42, 30), (45, 28), (44, 36)]), flame, d=1)
    t.form(t.P([(38, 36), (40, 30), (42, 36)]), yellow, d=0)
    t.form(t.L([(32, 33), (37, 36)], 3), dim(robe), d=0)
    t.form(t.C(40, 37, 2), skin, d=1)
    head(t, skin)
    t.form(t.E(22, 22, 37, 30), belly, d=1)                         # snout towards the rival
    t.form(t.P([(13, 14), (11, 6), (15, 8), (16, 1), (21, 6), (25, 0), (27, 6), (31, 3), (31, 9), (22, 11)]), crest, d=1)
    t.form(t.P([(21, 12), (13, 5), (8, 5), (11, 8), (16, 15)]), horn, d=1, sep=True)
    for x, y in [(16, 21), (17, 23), (15, 24)]:
        t.s.px(x, y, skin[1])
    eyes(t, t.mat("#ffb020", hue=18), "fierce", blush=False)
    mouth(t, "fang")
    t.s.px(30, 24, skin[0]); t.s.px(34, 24, skin[0])
    near_arm(t, robe, skin)
    return t


def gogo_grr():
    t = T("gogo-grr")
    skin = t.mat("#86cc76", hue=14, dark=0.42)
    hair = t.mat("#33334a", hue=10, dark=0.45, light=0.45)
    fur = t.mat("#efe2cc", hue=10, dark=0.35)
    leather = t.mat("#8a5a3a", hue=14)
    gold = t.mat("#f2c14e", hue=20)
    red = t.mat("#d84a3a")
    paint = "#e8503a"
    far_ear(t, skin, "orc")
    legs(t, t.mat("#5a3a2a"), t.mat("#2e2e3a"))
    torso(t, leather, x0=16, x1=32)
    t.form(t.R(15, 38, 34, 40), gold, d=0)
    t.s.line(15, 38, 34, 38, gold[3])
    t.form(t.R(27, 38, 31, 40), red, d=0)
    far_arm(t, skin, skin, x=32)
    t.form(t.E(28, 27, 38, 33), dim(fur), d=1)
    head(t, skin)
    t.s.ellipse(12, 7, 34, 16, skin[1], only=skin[2])
    t.s.ellipse(13, 6, 33, 14, mix(skin[2], hair[2], 0.35), only=skin[1])
    mohawk = t.P([(22, 14), (19, 7), (20, 4), (28, 4), (32, 7), (33, 13), (28, 12)])
    mohawk(skin[0], 0, 1, skin[1])
    t.form(mohawk, hair, d=1, hi=lambda c, o: t.s.line(22, 6, 23, 10, c, only=o))
    # topknot tips back
    t.form(t.L([(19, 3), (13, 3), (10, 6)], 3), hair, d=1)
    t.form(t.C(22, 3, 3), hair, d=1, hi=lambda c, o: t.s.px(21, 2, c, only=o))
    t.form(t.R(20, 5, 27, 6), t.mat(paint), d=0)
    near_ear(t, skin, "orc")
    for x in (19, 34):
        t.s.rect(x, 24, x + 2, 24, paint, only=skin[2]); t.s.rect(x, 26, x + 2, 26, paint, only=skin[2])
    eyes(t, t.mat("#d84a3a"), "fierce", blush=False)
    mouth(t, "tusk")
    near_arm(t, skin, skin, x=14)
    t.form(t.E(10, 26, 24, 34), fur, d=1, sep=True, hi=lambda c, o: [t.s.px(x, 28, c, only=o) for x in (13, 16)])
    for x in range(12, 24, 3):
        t.s.px(x, 33, fur[1])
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
    t.form(t.L([(20, 40), (11, 44), (6, 41)], 2), tail, d=0)
    t.form(t.P([(8, 41), (4, 40), (2, 36), (5, 32), (8, 36)]), tail, d=1)
    t.form(t.P([(29, 8), (32, 2), (35, 1), (37, 4), (34, 4), (33, 9)]), dim(horn), d=1)
    t.form(t.group(t.E(10, 4, 36, 29), t.P([(10, 16), (20, 16), (20, 36), (17, 35), (15, 40), (12, 36), (9, 39)]),
                   t.P([(33, 18), (37, 18), (38, 34), (36, 33), (34, 36)])), hair, d=2)
    legs(t, t.mat("#4a3a66"), t.mat("#2a1e34"))
    t.form(t.P([(18, 29), (31, 29), (35, 41), (15, 41)]), dress, d=1)
    t.form(t.E(21, 29, 32, 33), collar, d=0)
    t.stamp(["BB.BB", ".BBB."], 25, 31, {"B": bow[2]})
    far_arm(t, dress, skin, x=32)
    head(t, skin)
    fringe(t, skin, hair, [(37, 20), (35, 15), (19, 15), (19, 27), (13, 28), (10, 24)])
    t.s.line(24, 14, 24, 15, hair[2]); t.s.line(31, 14, 31, 15, hair[2])
    t.form(t.P([(18, 8), (15, 2), (11, 1), (9, 4), (12, 4), (14, 10)]), horn, d=1)
    t.stamp([".MM", "M..", "M..", ".MM"], 23, 8, {"M": moon[2]})
    eyes(t, t.mat("#ff5aa8", hue=14), "sly")
    t.s.rect(29, 26, 30, 26, "#6a2440")
    near_arm(t, dress, skin)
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
    # scarf tail and headband ties stream out behind
    t.form(t.L([(18, 31), (10, 33), (5, 30)], 3), scarf, d=1)
    t.form(t.L([(12, 9), (6, 5), (2, 7)], 2), band, d=0)
    t.form(t.L([(12, 9), (6, 8), (3, 2)], 2), band, d=0)
    t.form(t.E(10, 5, 34, 26), hair, d=2)
    far_ear(t, skin, "long")
    legs(t, t.mat("#22224a"), t.mat("#16163a"))
    torso(t, suit)
    t.s.rect(16, 38, 34, 38, hilt[1], only="opaque")
    # dagger held ready in the far hand
    t.form(t.L([(37, 36), (44, 28)], 2), steel, d=0)
    t.s.line(38, 36, 44, 29, steel[4])
    t.form(t.R(35, 35, 38, 38), hilt, d=0)
    t.form(t.L([(31, 33), (34, 36)], 3), dim(suit), d=0)
    t.form(t.C(35, 38, 2), skin, d=1)
    head(t, skin)
    shape = t.P([(10, 21), (9, 9), (7, 4), (13, 6), (14, 1), (19, 5), (23, 0), (26, 4), (31, 1), (32, 6), (37, 5), (37, 18), (35, 14),
                 (33, 16), (31, 12), (28, 15), (25, 11), (22, 15), (20, 13), (18, 18), (16, 19), (14, 24), (11, 23)])
    shape(skin[1], 0, 1, skin[2])
    t.form(shape, hair, d=1)
    B.hair_halo(t, hair, cx=23, cy=11, rx=9, ry=6, a0=195, a1=290)
    t.form(t.R(10, 9, 37, 10), band, d=0)
    t.s.line(10, 9, 37, 9, band[3])
    near_ear(t, skin, "long")
    eyes(t, t.mat("#ff5a6e", hue=14), "sly", blush=False)
    mouth(t, "sly")
    t.form(t.E(16, 29, 35, 34), scarf, d=1)
    near_arm(t, suit, skin)
    return t


ALL = [sunny_shield, lulu_lute, fifi_feather, pippy_pocket, bonnie_bonk, big_bo,
       kiko_cog, nami_splash, rory_roar, gogo_grr, mimi_moon, kuro_kage]


def export_js(sprites):
    lines = [
        "// GENERATED by pixel-art/tamers/turned.py (pixel-art-studio). Do not edit by hand: change turned.py and run it.",
        "// The 12 Tamers in three-quarter view for battles, 48x48, facing left (the game mirrors the left team).",
        "export const TAMERS_TURNED = {",
    ]
    for t in sprites:
        im = t.s._img().transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        pal, rows = {}, []
        for y in range(B.H):
            row = ""
            for x in range(B.W):
                r, g, b, a = im.getpixel((x, y))
                if not a:
                    row += "."
                    continue
                c = "#%02x%02x%02x" % (r, g, b)
                if c not in pal:
                    pal[c] = B.KEYS[len(pal)]
                row += pal[c]
            rows.append(row)
        lines.append(f"  '{t.id}': {{")
        lines.append("    pal: { " + ", ".join(f"{k}: '{c}'" for c, k in pal.items()) + " },")
        lines.append("    rows: [")
        lines += [f"      '{r}'," for r in rows]
        lines += ["    ],", "  },"]
    lines.append("};")
    with open(JS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")


def main():
    os.makedirs(DEST, exist_ok=True)
    S, cols = 5, 6
    sheet = Image.new("RGBA", (cols * 50 * S, 4 * 50 * S), "#fff0f7")
    sil = Image.new("RGBA", (cols * 150, 300), "#e8e4da")
    sprites = []
    up = lambda im, s: im.resize((im.width * s, im.height * s), Image.NEAREST)
    for n, (front, fn) in enumerate(zip(B.ALL, ALL)):
        t = fn().outline()
        sprites.append(t)
        t.s.save_png(os.path.join(DEST, f"{t.id}.png"))
        for r, im in enumerate((front().outline().s._img(), t.s._img())):      # front above, turned below
            sheet.alpha_composite(up(im, S), ((n % cols) * 50 * S + S, ((n // cols) * 2 + r) * 50 * S + S))
        dark = Image.new("RGBA", (B.W * 3, B.H * 3), "#22242e")
        sil.paste(dark, ((n % cols) * 150 + 3, (n // cols) * 150 + 3), up(t.s._img(), 3).split()[3])
    sheet.save(os.path.join(HERE, "sheet-turned.png"))
    sil.save(os.path.join(HERE, "silhouettes-turned.png"))
    export_js(sprites)


if __name__ == "__main__":
    main()
