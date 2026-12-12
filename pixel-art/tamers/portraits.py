"""Booster Pack Tamers: close-up portraits (72x64), front-facing, for the battle cut-ins.

Head and shoulders, cropped by the bottom edge. Same brief as build.py (light from the top-left, cel shading,
selective plum outline) and each Tamer's own colours, but with room for big anime eyes and a talking mouth.
Three frames per Tamer: 'rest' (mouth closed), 'talk' (mouth open), 'blink'.

Run:  python portraits.py [id ...]   ->  portraits/<id>.png (3 frames), sheet-portraits.png, preview-portraits.png
"""
import os, sys, math
import build
from build import T, mix, INK, HERE
from pixelstudio import Sprite

W, H = 72, 64
CX = 36
OUT = os.path.join(HERE, "portraits")
FRAMES = ("rest", "talk", "blink")


class P(T):
    """A portrait canvas: T's tools on a bigger sheet."""

    def __init__(self, tid, frame):
        super().__init__(tid)
        self.s = Sprite(W, H, snap=False)
        self.frame = frame

    def outline(self):
        build.W, build.H = W, H
        try:
            return super().outline()
        finally:
            build.W = build.H = 48


# ---------- shared rig ----------
FACE = [(17, 24), (19, 16), (25, 11), (36, 9), (47, 11), (53, 16), (55, 24), (55, 33), (53, 39), (49, 44), (43, 49), (38, 51),
        (34, 51), (29, 49), (23, 44), (19, 39), (17, 33)]


def mirror(pts):
    return [(2 * CX - x, y) for x, y in pts]


def neck(t, skin):
    t.form(t.R(30, 46, 42, 57), skin, d=0)
    t.s.polygon([(30, 48), (42, 48), (42, 53), (36, 55), (30, 52)], skin[1])      # the chin's shadow


def shoulders(t, cloth, top=53, spread=6):
    shape = t.P([(29, top), (43, top), (54, top + 3), (61, top + 7), (66 + spread - 6, 66), (6 - spread + 6, 66), (11, top + 7), (18, top + 3)])
    t.form(shape, cloth, d=2)
    return shape


def face(t, skin):
    shape = t.P(FACE)
    shape(skin[1])
    t.s.polygon([(x - (2 if x > CX + 4 else 0), y - (1 if y > 40 else 0)) for x, y in FACE], skin[2], only=skin[1])
    t.arc(29, 22, 9, 9, 185, 235, skin[3], only=skin[2])


def ears(t, skin, kind="round"):
    for side in (-1, 1):
        if kind == "round":
            pts = [(18, 27), (14, 27), (12, 30), (13, 35), (16, 38), (19, 37)]
            inner = [(15, 30), (15, 34), (17, 35)]
        else:                                                        # long, pointed, level with the eyes
            pts = [(19, 27), (12, 22), (3, 15), (5, 22), (9, 30), (14, 36), (19, 37)]
            inner = [(8, 21), (13, 27), (16, 33)]
        m = (lambda p: p) if side < 0 else mirror
        t.form(t.P(m(pts)), skin, d=1)
        a = m(inner)
        for p, q in zip(a, a[1:]):
            t.s.line(*p, *q, skin[1])


EYE = {   # left eye, 13 wide (outer corner on the left); K lash, W white, I iris (filled below), k lower lid
    "open": ["....KKKKKK...", "..KKKKKKKKKK.", ".KKKIIIIIIKKK", "KKKIIIIIIIIKK", "K.WIIIIIIIIW.", "..WIIIIIIIIW.", "..WIIIIIIIIW.",
             "..WIIIIIIIIW.", "..WIIIIIIIIW.", "..WIIIIIIIIW.", "...WIIIIIIW..", "....kkkkkk..."],
    "sly": [".............", ".............", "KK...........", "KKKKKKKK.....", ".KKKKKKKKKKK.", "..KKIIIIIIKKK", "..WIIIIIIIIW.",
            "..WIIIIIIIIW.", "..WIIIIIIIIW.", "..WIIIIIIIIW.", "...WIIIIIIW..", "....kkkkkk..."],
    "fierce": [".............", "KKK..........", "KKKKKKK......", ".KKKKKKKKKKK.", "..KKIIIKKKKKK", "..WIIIIIIIIKK", "..WIIIIIIIIW.",
               "..WIIIIIIIIW.", "..WIIIIIIIIW.", "..WIIIIIIIIW.", "...WIIIIIIW..", "....kkkkkk..."],
}
BLINK = {
    "open": ["............."] * 6 + ["K...........K", "KK.........KK", ".KKK.....KKK.", "...KKKKKKK..."],
    "sly": ["............."] * 7 + ["KK.........KK", ".KKKKKKKKKKK.", "...KKKKKKK..."],
}


BLINK["fierce"] = BLINK["sly"]


def eyes(t, iris, shape="open", y=27):
    """Two big eyes. The shape mirrors; the glints stay top-left in both."""
    K, k = "#2a1a35", mix("#2a1a35", iris[1], 0.45)
    rows = (BLINK if t.frame == "blink" else EYE)[shape]
    top = {"open": 3, "fierce": 5, "sly": 6}[shape]
    for x0, flip in ((20, False), (40, True)):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row[::-1] if flip else row):
                if ch in "Kk":
                    t.s.px(x0 + i, y + j, K if ch == "K" else k)
                elif ch == "W":
                    t.s.px(x0 + i, y + j, "#d8d2ee" if j <= top + 1 else "#ffffff")
                elif ch == "I":
                    t.s.px(x0 + i, y + j, iris[0] if j <= 4 else iris[1] if j <= 6 else iris[2] if j <= 8 else iris[3])
        if t.frame == "blink":
            continue
        ix = x0 + (2 if flip else 3)                                              # left edge of the iris
        t.s.rect(ix + 3, y + max(5, top), ix + 4, y + 8, "#1a0f2a")               # pupil
        t.s.rect(ix + 1, y + top, ix + 2, y + top + 2, "#ffffff")                 # big glint
        t.s.px(ix + 3, y + top, "#ffffff")
        t.s.rect(ix + 5, y + 9, ix + 6, y + 9, iris[4])                           # bounce light


def brows(t, c, y=23, tilt=0):
    """Drawn over the fringe, as anime brows are. tilt > 0: inner ends lower (cool), < 0: raised (soft)."""
    if t.frame == "blink":
        y += 1
    for m in (lambda p: p, mirror):
        (ax, ay), (bx, by) = m([(22, y - tilt), (30, y + tilt)])
        t.s.line(ax, ay, bx, by, c)
        t.s.line(ax + (1 if ax < CX else -1), ay + 1, bx, by + 1, c)


def nose(t, skin):
    t.s.px(36, 40, skin[1]); t.s.px(37, 41, skin[1]); t.s.px(36, 41, skin[1])


def blush(t, c="#ff9ab4", y=40):
    for x in (21, 46):
        t.s.rect(x, y, x + 4, y + 1, c)
        t.s.px(x + 1, y, mix(c, "#ffffff", 0.45)); t.s.px(x + 3, y, mix(c, "#ffffff", 0.45))


MOUTHS = {
    "smile": {"rest": ["M.......M", ".MM...MM.", "...MMM..."], "talk": ["MMMMMMMMM", "MWWWWWWWM", ".MRRRRRM.", ".MRTTTRM.", "..MTTTM..", "...MMM..."]},
    "sly": {"rest": [".......MM", "MM...MMM.", ".MMMMM..."], "talk": ["......MMM", "MMMMMMWWM", "MRRRRRRM.", ".MRTTTM..", "..MMMM..."]},
    "grin": {"rest": ["M.........M", "MMMMMMMMMMM", ".MWWWWWWWM.", "..MMMMMMM.."], "talk": ["MMMMMMMMMMM", "MWWWWWWWWWM", "MRRRRRRRRRM", ".MRRTTTRRM.", "..MTTTTTM..", "...MMMMM..."]},
    "cat": {"rest": ["M....M....M", "M....M....M", ".MMMM.MMMM."], "talk": ["M....M....M", ".MMMMMMMMM.", "..MWRRRWM..", "..MRTTTRM..", "...MMMMM..."]},
    "dot": {"rest": ["M...M", ".MMM."], "talk": [".MMM.", "MRRRM", "MTTTM", ".MMM."]},
    "fang": {"rest": ["M.........M", ".MMM...MMM.", "...MMMMMWW.", ".......WW..", "........W.."], "talk": ["MMMMMMMMMMM", "MWWRRRRRWWM", ".MWRRRRRWM.", ".MRRTTTRRM.", "..MTTTTTM..", "...MMMMM..."]},
    "tusk": {"rest": [".W.........W.", "WWW.......WWW", "WWMMMMMMMMMWW", ".WM.......MW."], "talk": [".W.........W.", "WWWMMMMMMMWWW", "WWMRRRRRRRMWW", ".WMRRTTTRRMW.", "...MTTTTTM...", "....MMMMM...."]},
}


def mouth(t, kind, y=44):
    rows = MOUTHS[kind]["talk" if t.frame == "talk" else "rest"]
    t.stamp(rows, CX - len(rows[0]) // 2, y, {"M": "#6a2440", "R": "#a8344e", "T": "#f58aa0", "W": "#ffffff"})


def strands(t, hair, lines):
    """Lock lines inside the hair, so the big shapes don't read as a helmet."""
    for pts in lines:
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            t.s.line(ax, ay, bx, by, hair[1], only=hair[2])


# ---------- the Tamers ----------
def sunny_shield(frame):
    t = P("sunny-shield", frame)
    skin = t.mat("#ffd9bf", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#ffcc4d", hue=22)
    steel = t.mat("#c9d3e6", hue=18, dark=0.45, light=0.8)
    blue = t.mat("#3a6ad8", hue=12)
    gold = t.mat("#f2b83c", hue=20)
    iris = t.mat("#3a6ad8")
    # back of the hair
    t.form(t.P([(13, 22), (18, 10), (28, 4), (44, 4), (54, 10), (59, 22), (59, 36), (55, 42), (17, 42), (13, 36)]), hair, d=0)
    t.s.polygon([(13, 24), (59, 24), (59, 36), (55, 42), (17, 42), (13, 36)], hair[1], only=hair[2])
    neck(t, skin)
    shoulders(t, steel)
    # tabard and gold collar
    t.form(t.P([(28, 54), (44, 54), (47, 66), (25, 66)]), blue, d=1)
    t.form(t.P([(28, 53), (36, 59), (44, 53), (46, 56), (36, 63), (26, 56)]), gold, d=1)
    t.s.rect(35, 60, 37, 62, gold[4])
    # pauldrons
    for x0 in (3, 49):
        t.form(t.E(x0, 54, x0 + 20, 74), steel, d=2, sep=True)
        t.arc(x0 + 10, 64, 8, 8, 200, 260, steel[4], only=steel[2])
        t.arc(x0 + 10, 66, 10, 8, 180, 360, gold[2], only=steel[1]); t.arc(x0 + 10, 67, 9, 8, 180, 360, gold[2], only=steel[2])
    face(t, skin)
    ears(t, skin)
    nose(t, skin); blush(t)
    eyes(t, iris, "open")
    mouth(t, "smile")
    # fringe
    spikes = [(15, 37), (18, 27), (21, 31), (24, 21), (29, 28), (33, 18), (38, 27), (43, 18), (48, 29), (51, 22), (54, 29), (57, 37)]
    bangs = t.P([(13, 26), (14, 16), (20, 8), (28, 4), (36, 3), (44, 4), (52, 8), (58, 16), (59, 26)] + spikes[::-1])
    bangs(skin[1], 0, 2, skin[2])
    t.form(bangs, hair, d=2)
    strands(t, hair, [[(24, 21), (22, 14), (25, 9)], [(33, 18), (31, 12)], [(43, 18), (43, 12), (40, 8)], [(51, 22), (52, 16)]])
    shine = mix(hair[2], "#fff6d8", 0.55)
    for pts in ([(19, 17), (22, 14)], [(25, 13), (30, 11)], [(33, 11), (38, 11)]):      # broken anime shine
        t.s.line(*pts[0], *pts[1], shine, only=hair[2]); t.s.line(pts[0][0], pts[0][1] + 1, pts[1][0], pts[1][1] + 1, shine, only=hair[2])
    brows(t, hair[0], y=23, tilt=0)
    # the cowlick
    t.form(t.P([(34, 5), (35, 1), (40, 0), (44, 2), (40, 3), (39, 6)]), hair, d=1)
    return t.outline()


def kuro_kage(frame):
    t = P("kuro-kage", frame)
    skin = t.mat("#9fa0d0", hue=12, dark=0.4, light=0.6)
    hair = t.mat("#e6e4fa", hue=10, dark=0.4, light=0.5)
    suit = t.mat("#2c2c5c", hue=10, dark=0.45, light=0.45)
    scarf = t.mat("#4a4a8e", hue=12)
    band = t.mat("#e8405a", hue=14)
    iris = t.mat("#ff5a6e", hue=14)
    # back of the hair
    t.form(t.P([(13, 20), (18, 8), (54, 8), (59, 20), (60, 34), (55, 30), (54, 40), (18, 40), (17, 30), (12, 34)]), hair, d=0)
    t.s.rect(12, 20, 60, 40, hair[1], only=hair[2])
    neck(t, skin)
    shoulders(t, suit)
    face(t, skin)
    ears(t, skin, "long")
    nose(t, skin)
    eyes(t, iris, "sly")
    mouth(t, "sly")
    # scarf, high round the neck
    t.form(t.P([(20, 51), (28, 52), (36, 54), (44, 52), (52, 51), (57, 56), (54, 63), (36, 66), (18, 63), (15, 56)]), scarf, d=2, sep=True)
    t.s.line(19, 56, 33, 60, scarf[1]); t.s.line(39, 60, 53, 56, scarf[1]); t.s.line(25, 62, 46, 62, scarf[1])
    t.s.line(20, 54, 27, 56, scarf[3])
    # spiky fringe
    spikes = [(14, 38), (17, 27), (20, 31), (23, 21), (28, 30), (32, 20), (36, 31), (40, 20), (46, 29), (49, 21), (53, 30), (55, 26), (58, 37)]
    crown = [(12, 26), (9, 19), (13, 18), (12, 9), (18, 11), (20, 3), (27, 7), (32, 0), (37, 6), (45, 0), (47, 7), (55, 4), (54, 11), (62, 11), (59, 18), (63, 22), (60, 26)]
    bangs = t.P(crown + spikes[::-1])
    bangs(skin[1], 0, 2, skin[2])
    t.form(bangs, hair, d=1)
    soft = mix(hair[1], hair[2], 0.55)                                            # a second, softer shadow for white hair
    t.edge[soft] = t.edge[hair[1].lower()]
    for tip, base in (((17, 27), 19), ((23, 21), 25), ((32, 20), 34), ((40, 20), 42), ((49, 21), 51), ((55, 26), 57)):
        t.s.polygon([tip, (base, 19), (base + 2, 19), (tip[0] + 4, tip[1] + 6)], soft, only=hair[2])
    t.s.polygon([(44, 1), (47, 7), (46, 12), (42, 12)], soft, only=hair[2]); t.s.polygon([(31, 2), (37, 6), (36, 11), (33, 11)], soft, only=hair[2])
    t.s.polygon([(19, 5), (26, 7), (27, 12), (22, 12)], soft, only=hair[2]); t.s.polygon([(54, 5), (61, 11), (58, 14), (52, 12)], soft, only=hair[2])
    strands(t, hair, [[(23, 21), (21, 17)], [(32, 20), (31, 16)], [(40, 20), (41, 16)], [(49, 21), (50, 17)]])
    # headband
    t.form(t.P([(12, 15), (24, 12), (36, 11), (48, 12), (60, 15), (60, 18), (48, 15), (36, 14), (24, 15), (12, 18)]), band, d=0)
    for pts in (((12, 15), (24, 12)), ((24, 12), (36, 11))):
        t.s.line(*pts[0], *pts[1], band[3], only=band[2])
    # knot and ties, in front of the ear
    t.form(t.P([(60, 17), (65, 11), (71, 8), (69, 13), (71, 16), (65, 17), (61, 20)]), band, d=1, sep=True)
    t.form(t.P([(60, 19), (65, 22), (68, 29), (64, 28), (62, 32), (58, 23)]), band, d=1, sep=True)
    t.form(t.E(57, 14, 62, 20), band, d=1, sep=True)
    t.s.px(59, 16, band[4])
    brows(t, hair[0], y=24, tilt=2)
    return t.outline()


def softer(t, hair, k=0.55):
    """A shade between the hair's shadow and its base, for a second, quieter lock shadow."""
    c = mix(hair[1], hair[2], k)
    t.edge[c] = t.edge[hair[1].lower()]
    return c


def fringe(t, hair, skin, crown, spikes, locks=(), d=2, shine=((19, 17, 22, 14), (25, 13, 30, 11), (33, 11, 38, 11)), tint="#fff6d8"):
    bangs = t.P(crown + spikes[::-1])
    bangs(skin[1], 0, 2, skin[2])
    t.form(bangs, hair, d=d)
    strands(t, hair, locks)
    c = mix(hair[2], tint, 0.5)
    for x0, y0, x1, y1 in shine:
        t.s.line(x0, y0, x1, y1, c, only=hair[2]); t.s.line(x0, y0 + 1, x1, y1 + 1, c, only=hair[2])


DOME = [(13, 28), (13, 18), (18, 9), (27, 4), (36, 3), (45, 4), (54, 9), (59, 18), (59, 28)]
BACK = [(12, 22), (17, 10), (27, 4), (45, 4), (55, 10), (60, 22)]


def back_hair(t, hair, lower):
    t.form(t.P(BACK + lower), hair, d=0)
    t.s.rect(0, 20, 71, 63, hair[1], only=hair[2])


def half_elf_ears(t, skin):
    for m in (lambda p: p, mirror):
        t.form(t.P(m([(19, 28), (13, 24), (7, 20), (9, 27), (13, 34), (19, 37)])), skin, d=1)
        a = m([(11, 25), (14, 29), (16, 33)])
        for p, q in zip(a, a[1:]):
            t.s.line(*p, *q, skin[1])


def lulu_lute(frame):
    t = P("lulu-lute", frame)
    skin = t.mat("#ffe0d0", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#ff8cc4", hue=18)
    dress = t.mat("#3fb3c4", hue=14)
    collar = t.mat("#fff4f8", hue=8, dark=0.25, light=0.5)
    beret = t.mat("#4fc282", hue=14)
    feather = t.mat("#ffd84a", hue=20)
    wood = t.mat("#d18d48", hue=16)
    iris = t.mat("#24a56a")
    # the lute's neck over the shoulder
    t.form(t.P([(58, 64), (64, 34), (68, 35), (64, 64)]), wood, d=1)
    t.form(t.P([(62, 34), (64, 25), (70, 27), (69, 36)]), wood, d=1)
    for x, y in ((61, 28), (60, 32), (71, 30)):
        t.s.rect(x, y, x + 1, y + 1, feather[2])
    back_hair(t, hair, [(61, 40), (63, 54), (60, 66), (12, 66), (9, 54), (11, 40)])
    neck(t, skin)
    shoulders(t, dress)
    t.form(t.P([(27, 53), (36, 58), (45, 53), (51, 57), (44, 64), (36, 60), (28, 64), (21, 57)]), collar, d=1, sep=True)
    t.form(t.E(33, 58, 39, 63), t.mat("#ff7ab8"), d=1)
    # two long locks in front of the shoulders
    for pts in ([(12, 36), (18, 38), (20, 50), (18, 66), (9, 66), (10, 50)], mirror([(12, 36), (18, 38), (20, 50), (18, 66), (9, 66), (10, 50)])):
        t.form(t.P(pts), hair, d=2, sep=True)
    face(t, skin); half_elf_ears(t, skin); nose(t, skin); blush(t)
    eyes(t, iris)
    mouth(t, "smile")
    fringe(t, hair, skin, DOME, [(15, 39), (18, 29), (22, 32), (26, 22), (31, 30), (36, 20), (41, 30), (46, 22), (50, 32), (54, 29), (57, 39)],
           [[(26, 22), (25, 16)], [(36, 20), (36, 15)], [(46, 22), (47, 16)]], shine=())
    brows(t, hair[0], y=23)
    # beret, tilted, with a feather
    t.form(t.P([(44, 6), (50, 0), (60, -2), (66, 1), (60, 4), (52, 9)]), feather, d=1)
    t.s.line(48, 6, 60, 0, feather[1])
    t.form(t.P([(10, 13), (12, 6), (20, 1), (34, -1), (46, 2), (53, 8), (54, 13), (46, 12), (32, 13), (18, 17), (12, 18)]), beret, d=2, sep=True)
    t.s.line(18, 5, 28, 2, beret[3]); t.s.line(18, 6, 26, 3, beret[3])
    note = "#8a3fb8"
    t.stamp(["..NNNN", "..N..N", "..N..N", "NNN.NN", "NN..NN"], 1, 8, {"N": note})
    return t.outline()


def fifi_feather(frame):
    t = P("fifi-feather", frame)
    skin = t.mat("#ffe2cc", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#6fd4a2", hue=18)
    tunic = t.mat("#479456", hue=14)
    leaf = t.mat("#b9ebc6", hue=10, dark=0.35)
    wood = t.mat("#8a5a34", hue=14)
    iris = t.mat("#1f8a5a")
    plume = t.mat("#f4f0ff", hue=8, dark=0.3)
    # arrows in the quiver, behind the left shoulder
    for x, y in ((8, 40), (14, 37)):
        t.form(t.R(x + 1, y + 6, x + 2, 64), wood, d=0)
        t.form(t.P([(x + 1, y), (x + 4, y + 4), (x + 4, y + 10), (x + 1, y + 12), (x - 2, y + 10), (x - 2, y + 4)]), plume, d=1)
    # high ponytail sweeping right
    t.form(t.P([(48, 8), (58, 6), (66, 12), (70, 24), (69, 38), (65, 50), (63, 40), (60, 48), (59, 30), (52, 16)]), hair, d=2)
    strands(t, hair, [[(58, 12), (64, 22), (65, 36)]])
    back_hair(t, hair, [(60, 34), (55, 42), (17, 42), (12, 34)])
    neck(t, skin)
    shoulders(t, tunic)
    t.form(t.P([(27, 53), (45, 53), (50, 57), (36, 68), (22, 57)]), leaf, d=1)
    t.s.polygon([(30, 53), (42, 53), (36, 61)], skin[1])
    t.form(t.P([(12, 57), (16, 55), (36, 66), (28, 66)]), wood, d=0)
    face(t, skin); ears(t, skin, "long"); nose(t, skin); blush(t)
    eyes(t, iris)
    mouth(t, "smile")
    fringe(t, hair, skin, DOME, [(15, 38), (17, 28), (21, 33), (25, 24), (30, 31), (38, 18), (43, 29), (47, 21), (51, 31), (54, 26), (57, 38)],
           [[(25, 24), (25, 15), (31, 8)], [(38, 18), (39, 11)], [(47, 21), (48, 14)]])
    brows(t, hair[0], y=23)
    t.form(t.P([(45, 14), (50, 5), (60, -1), (60, 6), (53, 13), (47, 17)]), plume, d=1, sep=True)
    t.s.line(47, 14, 58, 2, plume[1])
    t.form(t.E(44, 13, 48, 17), t.mat("#f2c14e"), d=1)
    return t.outline()


def pippy_pocket(frame):
    t = P("pippy-pocket", frame)
    skin = t.mat("#ffd2ad", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#8a5a3a", hue=16)
    shirt = t.mat("#fff8ec", hue=8, dark=0.25, light=0.5)
    vest = t.mat("#e8c447", hue=18)
    bag = t.mat("#a8743e", hue=14)
    iris = t.mat("#c8862a")
    clover = t.mat("#4ab84a")
    curls = t.group(*[t.C(x, y, r) for x, y, r in [(17, 18, 7), (21, 10, 7), (29, 6, 7), (38, 5, 7), (47, 8, 7), (54, 15, 7), (57, 25, 6), (15, 27, 6), (15, 36, 4), (57, 35, 4)]])
    curls(hair[1]); t.s.ellipse(16, 4, 56, 34, hair[1])
    neck(t, skin)
    shoulders(t, shirt)
    t.form(t.P([(28, 53), (36, 59), (44, 53), (48, 57), (40, 63), (36, 60), (32, 63), (24, 57)]), shirt, d=1, sep=True)
    for m in (lambda p: p, mirror):
        t.form(t.P(m([(16, 56), (23, 54), (30, 66), (12, 66)])), vest, d=1)
    t.form(t.P([(45, 54), (49, 55), (30, 68), (24, 68)]), bag, d=0)
    face(t, skin); ears(t, skin); nose(t, skin); blush(t)
    for x, y in ((24, 38), (27, 39), (45, 39), (48, 38)):                          # freckles
        t.s.px(x, y, skin[1])
    eyes(t, iris)
    mouth(t, "grin")
    front = [(16, 24, 5), (20, 15, 7), (27, 17, 5), (28, 9, 6), (35, 14, 6), (38, 7, 6), (43, 16, 5), (47, 10, 6), (51, 17, 6), (56, 24, 5)]
    t.group(*[t.C(x, y, r) for x, y, r in front])(skin[1], 0, 2, skin[2])
    for x, y, r in front:                                                         # every curl is its own little ball
        t.form(t.C(x, y, r), hair, d=1)
        t.arc(x, y, r, r, 20, 110, hair[1], only=hair[2])
        t.s.line(x - r + 3, y - 2, x - 1, y - r + 2, hair[3], only=hair[2])
        t.s.px(x - 2, y - 2, hair[4], only=hair[2])
    brows(t, hair[0], y=24, tilt=-1)
    t.stamp([".CC.CC.", "CCCCCCC", ".CCCCC.", "CCCCCCC", ".CC.CC.", "...D...", "..D...."], 50, 57, {"C": clover[2], "D": clover[0]})
    t.s.px(51, 58, clover[4]); t.s.px(54, 58, clover[4])
    return t.outline()


def bonnie_bonk(frame):
    t = P("bonnie-bonk", frame)
    skin = t.mat("#ffd8bf", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#e8673a", hue=18)
    shirt = t.mat("#fff0d8", hue=8, dark=0.25, light=0.5)
    apron = t.mat("#8a5a3a", hue=14)
    gold = t.mat("#f2c14e", hue=20)
    steel = t.mat("#aab3c4", hue=14, dark=0.45, light=0.8)
    wood = t.mat("#7a4a2a", hue=14)
    iris = t.mat("#b8702a")
    # the big hammer over the shoulder
    t.form(t.P([(60, 64), (63, 32), (67, 32), (65, 64)]), wood, d=1)
    t.form(t.R(55, 18, 71, 35), steel, d=2)
    t.s.line(56, 19, 68, 19, steel[4]); t.form(t.R(55, 24, 71, 29), gold, d=1)
    back_hair(t, hair, [(60, 34), (56, 44), (16, 44), (12, 34)])
    neck(t, skin)
    shoulders(t, shirt)
    t.form(t.P([(21, 60), (51, 60), (54, 68), (18, 68)]), apron, d=1)
    t.form(t.P([(20, 55), (25, 54), (27, 62), (22, 62)]), apron, d=1); t.form(t.P([(47, 54), (52, 55), (50, 62), (45, 62)]), apron, d=1)
    t.stamp(["GG..GG", "GGGGGG", ".GGGG.", "GGGGGG"], 33, 60, {"G": gold[2]})
    # thick braids
    for bx in (8, 54):
        for y in (38, 44, 50, 56, 62):
            t.form(t.P([(bx, y + 1), (bx + 5, y - 2), (bx + 10, y + 1), (bx + 9, y + 5), (bx + 5, y + 7), (bx + 1, y + 5)]), hair, d=1, sep=True)
        t.form(t.R(bx + 1, 59, bx + 9, 61), gold, d=0); t.s.line(bx + 1, 59, bx + 7, 59, gold[4])
    face(t, skin); ears(t, skin); nose(t, skin); blush(t)
    for x, y in ((25, 39), (34, 38), (39, 38), (47, 39)):
        t.s.px(x, y, skin[1])
    eyes(t, iris)
    mouth(t, "smile")
    fringe(t, hair, skin, DOME, [(15, 38), (18, 28), (22, 32), (27, 23), (32, 29), (36, 22), (40, 29), (45, 23), (50, 32), (54, 28), (57, 38)],
           [[(27, 23), (26, 18)], [(36, 22), (36, 18)], [(45, 23), (46, 18)], [(30, 4), (29, 9)], [(42, 4), (43, 9)]],
           shine=((21, 11, 25, 8), (28, 7, 33, 6)))
    t.form(t.P([(13, 16), (24, 12), (36, 11), (48, 12), (59, 16), (59, 20), (48, 16), (36, 15), (24, 16), (13, 20)]), gold, d=1)
    t.s.line(14, 16, 24, 13, gold[4]); t.s.line(24, 13, 34, 12, gold[4])
    brows(t, hair[0], y=24)
    return t.outline()


def big_bo(frame):
    t = P("big-bo", frame)
    skin = t.mat("#c3c8e0", hue=12, dark=0.4, light=0.6)
    hair = t.mat("#566895", hue=14)
    tunic = t.mat("#76a867", hue=14)
    stone = t.mat("#9fa2b6", hue=10, dark=0.45)
    moss = t.mat("#a3d982", hue=14)
    sprout = t.mat("#5fc256", hue=14)
    rune = "#7ae4ff"
    iris = t.mat("#3a7ad8")
    t.form(t.P([(26, 45), (46, 45), (50, 58), (22, 58)]), skin, d=0)
    t.s.polygon([(24, 47), (48, 47), (47, 54), (36, 56), (25, 54)], skin[1])
    shoulders(t, tunic, top=54)
    for m in (lambda p: p, mirror):
        t.form(t.P(m([(0, 66), (0, 53), (5, 47), (14, 45), (21, 49), (24, 56), (23, 66)])), stone, d=2, sep=True)
        t.form(t.P(m([(1, 52), (5, 45), (13, 42), (20, 46), (22, 51), (17, 49), (14, 53), (10, 49), (6, 54)])), moss, d=1)
        a = m([(10, 57), (14, 60), (12, 64)])
        t.s.line(*a[0], *a[1], stone[0]); t.s.line(*a[1], *a[2], stone[0])
    # a broad, square face
    broad = [(16, 22), (19, 14), (27, 10), (45, 10), (53, 14), (56, 22), (57, 36), (54, 44), (47, 50), (36, 52), (25, 50), (18, 44), (15, 36)]
    t.form(t.P(broad), skin, d=2)
    ears(t, skin); nose(t, skin); blush(t)
    eyes(t, iris)
    mouth(t, "smile", y=44)
    for x in (18, 52):                                                            # carved runes
        for dx, dy in ((0, 0), (1, 1), (2, 2), (1, 3), (0, 4)):
            t.s.px(x + (dx if x < 36 else 2 - dx), 24 - 8 + dy + 3, rune)
    fringe(t, hair, skin, [(14, 22), (15, 13), (22, 7), (30, 4), (42, 4), (50, 7), (57, 13), (58, 22)],
           [(17, 22), (24, 16), (31, 18), (36, 15), (41, 18), (48, 16), (55, 22)], [[(31, 18), (32, 10)], [(41, 18), (40, 10)]],
           shine=((20, 12, 23, 9), (26, 8, 30, 7)), tint="#dfe8ff")
    t.form(t.E(28, 4, 44, 12), hair, d=1, sep=True)
    for m in (lambda p: p, mirror):
        t.form(t.P(m([(36, 7), (33, 2), (27, 0), (21, 1), (24, 5), (30, 7)])), sprout, d=1, sep=True); a = m([(34, 5), (26, 2)]); t.s.line(*a[0], *a[1], sprout[1], only=sprout[2])
    brows(t, hair[0], y=22, tilt=-1)
    return t.outline()


def kiko_cog(frame):
    t = P("kiko-cog", frame)
    skin = t.mat("#ffe0cf", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#b39cf0", hue=16)
    shirt = t.mat("#fff8f8", hue=8, dark=0.25, light=0.5)
    overall = t.mat("#4677d6", hue=12)
    strap = t.mat("#4a3a3a", hue=8)
    brass = t.mat("#d8a040", hue=20)
    glass = t.mat("#8af0ff", hue=12, dark=0.4)
    steel = t.mat("#aab3c4", hue=14, dark=0.45, light=0.8)
    iris = t.mat("#7a4ad8")
    # a wrench, ready
    t.form(t.P([(59, 66), (62, 44), (66, 44), (65, 66)]), steel, d=1)
    t.form(t.C(64, 40, 6), steel, d=1); t.s.rect(62, 32, 66, 39, None)
    back_hair(t, hair, [(60, 34), (55, 42), (17, 42), (12, 34)])
    neck(t, skin)
    shoulders(t, shirt)
    t.form(t.P([(28, 53), (36, 58), (44, 53), (47, 56), (40, 62), (36, 59), (32, 62), (25, 56)]), shirt, d=1, sep=True)
    t.form(t.P([(22, 62), (50, 62), (52, 68), (20, 68)]), overall, d=1)
    for x in (17, 49):
        t.form(t.P([(x, 55), (x + 5, 54), (x + 7 if x < 36 else x + 3, 64), (x + 2 if x < 36 else x - 2, 64)]), overall, d=1)
    for x in (22, 48):
        t.form(t.E(x, 60, x + 3, 63), brass, d=1)
    face(t, skin); half_elf_ears(t, skin); nose(t, skin); blush(t)
    eyes(t, iris)
    mouth(t, "grin")
    fringe(t, hair, skin, [(13, 28), (10, 20), (14, 19), (10, 10), (18, 11), (19, 3), (27, 7), (32, 0), (37, 6), (44, 0), (46, 7), (54, 3), (54, 11), (62, 10), (58, 19), (62, 21), (59, 28)],
           [(15, 37), (18, 28), (22, 33), (27, 24), (32, 30), (37, 23), (42, 31), (46, 24), (50, 32), (54, 27), (57, 37)],
           [[(27, 7), (29, 10)], [(37, 6), (37, 9)], [(46, 7), (45, 10)]], shine=((21, 8, 24, 10), (33, 4, 35, 7)))
    t.form(t.P([(12, 16), (24, 13), (48, 13), (60, 16), (60, 20), (48, 17), (24, 17), (12, 20)]), strap, d=0)
    for cx in (27, 45):
        t.form(t.C(cx, 15, 8), brass, d=1, sep=True)
        t.form(t.C(cx, 15, 5), glass, d=1)
        t.arc(cx, 15, 5, 5, 0, 360, brass[0])
        t.s.line(cx - 3, 15, cx, 12, "#ffffff"); t.s.line(cx - 2, 16, cx + 1, 13, "#ffffff")
    t.form(t.R(34, 14, 38, 16), brass, d=0)
    brows(t, hair[0], y=25, tilt=-1)
    return t.outline()


def nami_splash(frame):
    t = P("nami-splash", frame)
    skin = t.mat("#cdeef2", hue=10, dark=0.35, light=0.6)
    hair = t.mat("#33a9cf", hue=14)
    fin = t.mat("#55ccbc", hue=14)
    robe = t.mat("#2a78b8", hue=12)
    coral = t.mat("#ffb8cc", hue=10, dark=0.35)
    gold = t.mat("#f2c14e", hue=20)
    orb = t.mat("#8ad8ff", hue=12, dark=0.4)
    iris = t.mat("#1a8ab0")
    back_hair(t, hair, [(62, 34), (59, 42), (63, 52), (60, 66), (12, 66), (9, 52), (13, 42), (10, 34)])
    # fin ears
    for m in (lambda p: p, mirror):
        t.form(t.P(m([(18, 26), (9, 17), (2, 13), (4, 21), (0, 25), (4, 29), (2, 35), (8, 35), (10, 40), (18, 37)])), fin, d=1, sep=True)
        for a in ([(16, 29), (6, 19)], [(16, 32), (5, 27)], [(16, 34), (7, 34)]):
            a = m(a)
            t.s.line(*a[0], *a[1], fin[1])
    neck(t, skin)
    shoulders(t, robe)
    t.form(t.P([(27, 54), (36, 60), (45, 54), (48, 58), (36, 66), (24, 58)]), gold, d=1)
    t.form(t.E(33, 59, 39, 65), orb, d=1); t.s.px(35, 61, "#ffffff")
    for pts in ([(13, 38), (19, 40), (16, 48), (21, 56), (17, 66), (8, 66), (13, 56), (9, 47)],):
        t.form(t.P(pts), hair, d=2, sep=True); t.form(t.P(mirror(pts)), hair, d=2, sep=True)
    face(t, skin); nose(t, skin); blush(t)
    for x in (20, 50):                                                            # a few scales on the cheeks
        for dx, dy in ((0, 38), (2, 37)):
            t.s.px(x + dx, dy + 5, fin[2])
    eyes(t, iris)
    mouth(t, "cat")
    fringe(t, hair, skin, DOME, [(15, 40), (19, 30), (22, 33), (27, 22), (31, 29), (38, 19), (42, 30), (46, 23), (50, 33), (53, 30), (57, 40)],
           [[(27, 22), (24, 15), (28, 8)], [(38, 19), (37, 12)], [(46, 23), (48, 14)]], tint="#e8ffff")
    brows(t, hair[0], y=23)
    c, o = coral[2], mix(coral[0], INK, 0.35)                                      # coral branch clip
    tw = [[(48, 15), (45, 9), (42, 6)], [(48, 15), (49, 8), (47, 3)], [(49, 9), (53, 5)], [(48, 15), (53, 11), (57, 9)], [(45, 10), (41, 11)]]
    for grow, col in ((1, o), (0, c)):
        for q in tw:
            for (ax, ay), (bx, by) in zip(q, q[1:]):
                for dx in range(-grow, 2 + grow):
                    for dy in range(-grow, 2 + grow):
                        t.s.line(ax + dx, ay + dy, bx + dx, by + dy, col)
    for x, y in ((42, 6), (47, 3), (53, 5), (57, 9), (41, 11)):
        t.s.px(x, y, "#ffffff")
    return t.outline()


def rory_roar(frame):
    t = P("rory-roar", frame)
    skin = t.mat("#ff9f63", hue=16, dark=0.4)
    belly = t.mat("#ffd9a8", hue=12, dark=0.35)
    horn = t.mat("#fff0d8", hue=10, dark=0.35)
    crest = t.mat("#e8403a", hue=14)
    robe = t.mat("#c43c3a", hue=14)
    gold = t.mat("#f2c14e", hue=20)
    iris = t.mat("#ffb020", hue=18)
    for m in (lambda p: p, mirror):                                               # frilled cheeks, then horns
        t.form(t.P(m([(19, 30), (10, 27), (13, 32), (7, 35), (13, 38), (10, 43), (22, 42)])), crest, d=1)
    t.form(t.P([(26, 14), (25, 6), (30, 9), (31, 1), (36, 6), (41, 1), (42, 9), (47, 6), (46, 14)]), crest, d=1)
    t.form(t.R(28, 45, 44, 57), skin, d=0); t.s.rect(28, 48, 44, 53, skin[1])
    shoulders(t, robe)
    t.form(t.P([(24, 54), (30, 52), (36, 60), (42, 52), (48, 54), (40, 66), (32, 66)]), gold, d=1)
    t.s.polygon([(31, 53), (41, 53), (36, 59)], belly[1])
    for x in (13, 50):
        t.s.line(x, 59, x + 8, 59, gold[2]); t.s.line(x - 1, 61, x + 9, 61, gold[1])
    head = [(16, 26), (18, 17), (25, 11), (36, 9), (47, 11), (54, 17), (56, 26), (56, 35), (52, 42), (46, 48), (36, 51), (26, 48), (20, 42), (16, 35)]
    t.form(t.P(head), skin, d=2)
    for m in (lambda p: p, mirror):
        t.form(t.P(m([(22, 15), (15, 12), (9, 5), (9, -1), (14, 4), (21, 8), (27, 11)])), horn, d=1, sep=True)
        for a in ([(13, 8), (15, 5)], [(17, 11), (19, 8)]):
            a = m(a)
            t.s.line(*a[0], *a[1], horn[1])
    # muzzle and brow plates
    t.form(t.P([(27, 41), (31, 37), (41, 37), (45, 41), (46, 46), (41, 50), (31, 50), (26, 46)]), belly, d=1)
    t.s.rect(33, 39, 34, 40, skin[0]); t.s.rect(38, 39, 39, 40, skin[0])
    t.form(t.P([(31, 14), (36, 11), (41, 14), (38, 21), (36, 23), (34, 21)]), crest, d=1)
    for x, y in ((21, 40), (23, 42), (50, 40), (48, 42), (25, 17), (28, 19), (46, 17), (43, 19)):
        t.s.rect(x, y, x + 1, y, skin[1])
    eyes(t, iris, "fierce", y=25)
    brows(t, crest[0], y=22, tilt=2)
    mouth(t, "fang", y=43)
    return t.outline()


def gogo_grr(frame):
    t = P("gogo-grr", frame)
    skin = t.mat("#86cc76", hue=14, dark=0.42)
    hair = t.mat("#33334a", hue=10, dark=0.45, light=0.45)
    fur = t.mat("#efe2cc", hue=10, dark=0.35)
    leather = t.mat("#8a5a3a", hue=14)
    red = t.mat("#e8503a", hue=14)
    gold = t.mat("#f2c14e", hue=20)
    iris = t.mat("#d84a3a")
    t.form(t.P([(26, 45), (46, 45), (50, 58), (22, 58)]), skin, d=0); t.s.polygon([(25, 47), (47, 47), (46, 54), (36, 56), (26, 54)], skin[1])
    shoulders(t, leather, top=55)
    # shaggy fur mantle
    for m in (lambda p: p, mirror):
        t.form(t.P(m([(1, 66), (0, 58), (4, 59), (3, 52), (9, 53), (11, 48), (17, 51), (22, 48), (26, 53), (33, 56), (31, 60), (33, 64), (27, 62), (25, 68), (19, 63), (15, 69), (10, 63), (6, 69)])), fur, d=2, sep=True)
        for a in ([(9, 55), (8, 59)], [(17, 54), (16, 58)], [(24, 55), (23, 59)]):
            a = m(a)
            t.s.line(*a[0], *a[1], fur[1])
    t.stamp(["WWW", "WWW", ".W.", ".W."], 35, 60, {"W": fur[3]}); t.s.line(30, 58, 42, 58, gold[1])
    broad = [(16, 24), (19, 15), (27, 10), (45, 10), (53, 15), (56, 24), (57, 36), (54, 44), (46, 50), (36, 52), (26, 50), (18, 44), (15, 36)]
    t.form(t.P(broad), skin, d=2)
    for m in (lambda p: p, mirror):                                               # wide orc ears with a gold ring
        t.form(t.P(m([(18, 27), (10, 24), (3, 24), (8, 30), (13, 36), (18, 37)])), skin, d=1)
        a = m([(9, 27), (15, 32)])
        t.s.line(*a[0], *a[1], skin[1])
    t.s.circle(11, 36, 2, gold[2])
    stub = mix(skin[2], hair[2], 0.4); t.edge[stub] = t.edge[skin[1].lower()]
    t.s.polygon([(16, 22), (19, 14), (27, 9), (45, 9), (53, 14), (56, 22), (50, 18), (46, 21), (26, 21), (22, 18)], stub, only=skin[2]); t.s.polygon([(46, 9), (56, 20), (56, 24), (50, 18)], stub, only=skin[1])
    t.form(t.P([(27, 22), (26, 13), (30, 9), (42, 9), (46, 13), (45, 22), (41, 18), (36, 23), (31, 18)]), hair, d=1, sep=True)
    strands(t, hair, [[(32, 17), (32, 12)], [(40, 17), (40, 12)]]); t.s.line(29, 13, 29, 17, hair[4])
    t.form(t.P([(30, 9), (26, 6), (27, 2), (32, 0), (40, 0), (45, 2), (46, 6), (42, 9)]), hair, d=1); t.s.line(30, 3, 33, 2, hair[4]); t.s.line(30, 4, 32, 3, hair[4])
    t.form(t.R(30, 8, 42, 10), red, d=0); t.s.line(30, 8, 40, 8, red[3])
    nose(t, skin)
    eyes(t, iris, "fierce", y=26)
    for m in (lambda p: p, mirror):                                               # war paint
        for y in (40, 43):
            a = m([(19, y), (25, y + 1)])
            t.s.line(*a[0], *a[1], red[2]); t.s.line(a[0][0], a[0][1] + 1, a[1][0], a[1][1] + 1, red[2])
    brows(t, hair[1], y=23, tilt=2)
    mouth(t, "tusk", y=43)
    return t.outline()


def mimi_moon(frame):
    t = P("mimi-moon", frame)
    skin = t.mat("#e8d2f8", hue=12, dark=0.35, light=0.6)
    hair = t.mat("#4a3462", hue=12, dark=0.45, light=0.5)
    horn = t.mat("#7650a0", hue=14)
    dress = t.mat("#6a468e", hue=12)
    collar = t.mat("#fff8ff", hue=8, dark=0.25, light=0.5)
    bow = t.mat("#ff7ab8", hue=14)
    moon = t.mat("#ffe36e", hue=18)
    iris = t.mat("#ff5aa8", hue=14)
    back_hair(t, hair, [(61, 40), (62, 66), (10, 66), (11, 40)])
    neck(t, skin)
    shoulders(t, dress)
    t.form(t.P([(27, 53), (36, 57), (45, 53), (50, 58), (42, 63), (36, 59), (30, 63), (22, 58)]), collar, d=1, sep=True)
    t.form(t.P([(36, 60), (29, 57), (28, 64), (36, 62), (44, 64), (43, 57)]), bow, d=1, sep=True); t.form(t.R(35, 59, 37, 62), bow, d=0)
    face(t, skin)
    for m in (lambda p: p, mirror):                                               # small pointed ears peeking out
        t.form(t.P(m([(18, 29), (9, 25), (12, 33), (18, 36)])), skin, d=1)
    nose(t, skin); blush(t)
    eyes(t, iris, "open")
    mouth(t, "dot", y=45)
    fringe(t, hair, skin, DOME, [(16, 28), (18, 25), (27, 25), (28, 23), (29, 25), (43, 25), (44, 23), (45, 25), (54, 25), (56, 28)],
           [[(28, 23), (27, 14)], [(36, 25), (36, 16)], [(44, 23), (45, 14)]], d=1, tint="#d8b8ff", shine=((18, 16, 22, 13), (25, 12, 31, 11), (34, 11, 37, 11)))
    for m in (lambda p: p, mirror):                                               # long, straight side locks
        t.form(t.P(m([(13, 24), (19, 26), (20, 44), (18, 66), (9, 66), (11, 44)])), hair, d=1, sep=True)
        a = m([(14, 32), (14, 56)])
        t.s.line(*a[0], *a[1], hair[3], only=hair[2])
        # curled horns
        t.form(t.P(m([(22, 12), (15, 9), (12, 3), (5, 2), (4, 8), (8, 10), (7, 6), (10, 7), (11, 13), (17, 17)])), horn, d=1, sep=True)
        a = m([(15, 13), (18, 10)])
        t.s.line(*a[0], *a[1], horn[0])
    brows(t, hair[1], y=24, tilt=-2)
    t.stamp(["..MMM", ".MMM.", "MMM..", "MMM..", "MMM..", ".MMM.", "..MMM"], 46, 15, {"M": moon[2]}); t.s.px(48, 16, moon[4]); t.s.px(47, 17, moon[4])
    return t.outline()


ALL = [sunny_shield, lulu_lute, fifi_feather, pippy_pocket, bonnie_bonk, big_bo, kiko_cog, nami_splash, rory_roar, gogo_grr, mimi_moon, kuro_kage]



JS = os.path.join(HERE, "..", "..", "src", "shared", "art", "tamers-portraits.js")


def export_js(fns):
    """Per Tamer: one palette and three frames of rows ('.' = empty), like tamers.js. Repeated rows are stored once:
    'talk' and 'blink' list only the rows that differ from 'rest'."""
    out = ["// GENERATED by pixel-art/tamers/portraits.py (pixel-art-studio). Do not edit by hand:",
           "// change portraits.py and run `python pixel-art/tamers/portraits.py`.",
           f"// Front-facing close-ups, {W}x{H}, for the battle cut-ins: a palette, the 'rest' rows, and for 'talk' and 'blink'",
           "// only the rows that change ({ row number: row }). '.' = empty.",
           f"export const PORTRAIT_SIZE = {{ w: {W}, h: {H} }};", "export const PORTRAITS = {"]
    for fn in fns:
        pal, frames = {}, {}
        for fr in FRAMES:
            im, rows = fn(fr).s._img(), []
            for y in range(H):
                row = ""
                for x in range(W):
                    r, g, b, a = im.getpixel((x, y))
                    row += pal.setdefault("#%02x%02x%02x" % (r, g, b), build.KEYS[min(len(pal), 61)]) if a else "."
                rows.append(row)
            frames[fr] = rows
        assert len(pal) <= len(build.KEYS), fn.__name__
        out.append(f"  '{fn.__name__.replace('_', '-')}': {{")
        out.append("    pal: { " + ", ".join(f"{k if k.isalpha() else repr(k)}: '{c}'" for c, k in pal.items()) + " },")
        out.append("    rest: [")
        out += [f"      '{r}'," for r in frames["rest"]]
        out.append("    ],")
        for fr in FRAMES[1:]:
            out.append(f"    {fr}: {{ " + ", ".join(f"{y}: '{r}'" for y, r in enumerate(frames[fr]) if r != frames["rest"][y]) + " },")
        out.append("  },")
    out.append("};")
    with open(JS, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out) + "\n")


def main():
    from PIL import Image
    os.makedirs(OUT, exist_ok=True)
    want = sys.argv[1:]
    todo = [f for f in ALL if not want or f.__name__.replace("_", "-") in want]
    sheet = Image.new("RGBA", (W * 3, H * len(todo)), (0, 0, 0, 0))
    for r, fn in enumerate(todo):
        strip = Image.new("RGBA", (W * 3, H), (0, 0, 0, 0))
        for c, fr in enumerate(FRAMES):
            strip.paste(fn(fr).s._img(), (c * W, 0))
        strip.save(os.path.join(OUT, fn.__name__.replace("_", "-") + ".png"))
        sheet.paste(strip, (0, r * H))
        n = len({p[:3] for p in list(strip.getdata()) if p[3]})
        print(fn.__name__, "colours:", n)
    sheet.save(os.path.join(HERE, "sheet-portraits.png"))
    if not want:
        export_js(todo)
    cols = 1 if len(todo) < 3 else 4
    rows = -(-len(todo) // cols)
    k = 6 if cols == 1 else 4
    fr = 3 if cols == 1 else 1                                                    # all frames for one or two, else: first row rest, next talk
    bg = Image.new("RGBA", (W * fr * cols * k, H * rows * k * (1 if fr == 3 else 2)), "#fff0f6")
    for i in range(len(todo)):
        for j in range(1 if fr == 3 else 2):
            im = sheet.crop((j * W, i * H, (j + fr) * W, (i + 1) * H))
            bg.alpha_composite(im.resize((im.width * k, im.height * k), Image.NEAREST), ((i % cols) * W * k * fr, (i // cols * (2 if fr == 1 else 1) + j) * H * k))
    bg.convert("RGB").save(os.path.join(HERE, "preview-portraits.png"))


if __name__ == "__main__":
    main()
