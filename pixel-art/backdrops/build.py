"""Booster Pack Tamers — the 13 battlefield backdrops, 240x120 (shown scaled up, crisp).

Brief
- 3 depth layers per scene: far (paler, bluer, low contrast) / mid / ground (calm, mid-value,
  because the beasts stand on it — detail lives in the sky and the back layers)
- skies: stepped gradients with a dithered seam row (large spans only, per techniques.md)
- forms (clouds, hills, trees, rocks, mountains) cel-shaded with hue-shifted ramps,
  light from the top-left, 1 highlight cluster + 1 shadow band — no pillow, no banding
- no outlines on scenery (soft, painterly) except where a prop needs separation
- every random choice goes through a seeded RNG: renders are deterministic
- horizon at y=54 for outdoor scenes (matches the battle stage's lineup area)

Run:  python build.py  ->  src/client/art/backdrops/<id>.png (game), out/<id>@4x.png, sheet.png
"""
import sys, os, math, random
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parents[2] / ".claude/skills/pixel-art-studio/scripts"))
from pixelstudio import Sprite, ramp, mix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
GAME = os.path.join(ROOT, "src", "client", "art", "backdrops")
OUT = os.path.join(HERE, "out")
os.makedirs(GAME, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

W, H, HZ = 240, 120, 54


class Scene:
    def __init__(self, sid, seed):
        self.id = sid
        self.s = Sprite(W, H, snap=False)
        self.r = random.Random(seed)

    # ---- primitives ----
    def px(self, x, y, c, only=None):
        if 0 <= x < W and 0 <= y < H:
            self.s.px(int(x), int(y), c, only=only)

    def rect(self, x0, y0, x1, y1, c, only=None):
        self.s.rect(int(x0), int(y0), int(x1), int(y1), c, only=only)

    def disc(self, cx, cy, rx, ry, c, only=None):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            dy = (y + 0.5 - cy) / ry
            if abs(dy) > 1:
                continue
            half = rx * math.sqrt(1 - dy * dy)
            x0, x1 = round(cx - half), round(cx + half) - 1
            if x1 >= x0:
                self.rect(max(0, x0), y, min(W - 1, x1), y, c, only)

    def tri(self, ax, ay, bx, cx, by, c, only=None):
        """apex (ax, ay), base from bx..cx at by."""
        for y in range(int(min(ay, by)), int(max(ay, by)) + 1):
            t = (y - ay) / ((by - ay) or 1)
            x0 = ax + (bx - ax) * t
            x1 = ax + (cx - ax) * t
            if round(x1) >= round(x0):
                self.rect(max(0, round(x0)), y, min(W - 1, round(x1)), y, c, only)

    # ---- sky ----
    def sky(self, y0, y1, colors, steps=None):
        """Stepped gradient through `colors` with a 50% dithered row at each seam."""
        steps = steps or max(4, (y1 - y0) // 7)
        bands = []
        for k in range(steps):
            t = k / (steps - 1)
            seg = t * (len(colors) - 1)
            i = min(int(seg), len(colors) - 2)
            bands.append(mix(colors[i], colors[i + 1], seg - i))
        h = (y1 - y0) / steps
        for k, c in enumerate(bands):
            ya, yb = y0 + round(k * h), y0 + round((k + 1) * h) - 1
            self.rect(0, ya, W - 1, yb, c)
            if k:
                for x in range(k % 2, W, 2):
                    self.px(x, ya, bands[k - 1])

    def stars(self, y0, y1, n, cols=("#ffffff", "#fff2b0"), big=4):
        for i in range(n):
            x, y = self.r.randrange(W), self.r.randrange(y0, y1)
            self.px(x, y, self.r.choice(cols))
        for i in range(big):
            x, y = self.r.randrange(6, W - 6), self.r.randrange(y0 + 2, max(y0 + 3, y1 - 2))
            c = cols[0]
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                self.px(x + dx, y + dy, c)

    # ---- forms ----
    def cloud(self, cx, cy, w, R, puffs=None):
        """Puffy cumulus: shadow-coloured base, lit puffs restacked up-left, flat bottom."""
        puffs = puffs or [(-0.32, 0.1, 0.24), (-0.05, -0.15, 0.32), (0.27, 0.05, 0.26), (0.0, 0.12, 0.3)]
        for dx, dy, r in puffs:
            self.disc(cx + dx * w, cy + dy * w, r * w, r * w * 0.8, R[1])
        for dx, dy, r in puffs:
            self.disc(cx + dx * w - 1, cy + dy * w - 1, r * w * 0.9, r * w * 0.72, R[2], only=R[1])
        for dx, dy, r in puffs[:2]:
            self.disc(cx + dx * w - 2, cy + dy * w - 2, r * w * 0.45, r * w * 0.35, R[3], only=R[2])
        self.rect(cx - w * 0.5, cy + w * 0.17, cx + w * 0.55, cy + w * 0.3, None)   # flat base

    def hills(self, base, amp, freq, phase, R, bottom=HZ, hi=True):
        """Rolling ridge filled to `bottom`; a lit rim on the top-left-facing slopes."""
        top = []
        for x in range(W):
            y = base - amp * (0.6 * math.sin(x * freq + phase) + 0.4 * math.sin(x * freq * 2.3 + phase * 1.7))
            top.append(round(y))
            self.rect(x, top[-1], x, bottom, R[2])
        for x in range(W):
            slope = top[x] - top[x - 1] if x else 0
            if hi and slope < 0:            # rising to the right = faces the light
                self.px(x, top[x], R[3]); self.px(x, top[x] + 1, R[3])
            elif slope > 0:                 # falling = in shade
                self.rect(x, top[x], x, top[x] + 2, R[1])
        return top

    def mountain(self, ax, ay, bx, cx, by, R, snow=None):
        self.tri(ax, ay, bx, cx, by, R[2])
        self.tri(ax, ay, ax, cx, by, R[1])                    # right face in shade
        self.tri(ax, ay, bx, ax - (ax - bx) * 0.35, by, R[3], only=R[2])   # lit ridge band
        if snow:
            sh = (by - ay) * 0.32
            for y in range(int(ay), int(ay + sh)):
                t = (y - ay) / (by - ay)
                x0 = ax + (bx - ax) * t; x1 = ax + (cx - ax) * t
                wob = 1 if (y // 2) % 2 else 0
                self.rect(round(x0), y, round(ax) - 1, y, snow[3])
                self.rect(round(ax), y, round(x1) - wob, y, snow[1])

    def tree(self, x, ground, h, leaf, trunk, kind="round"):
        tw = max(1, h // 8)
        self.rect(x - tw // 2, ground - h // 2, x - tw // 2 + tw, ground, trunk[1])
        self.rect(x - tw // 2, ground - h // 2, x - tw // 2, ground, trunk[2])
        if kind == "round":
            r = h * 0.36
            cy = ground - h * 0.62
            self.disc(x, cy, r, r * 0.9, leaf[1])
            self.disc(x - 1, cy - 1, r * 0.85, r * 0.75, leaf[2], only=leaf[1])
            self.disc(x - r * 0.35, cy - r * 0.35, r * 0.4, r * 0.32, leaf[3], only=leaf[2])
            for i in range(3):
                self.px(x + self.r.randint(-int(r * 0.6), int(r * 0.6)), cy + self.r.randint(0, int(r * 0.5)), leaf[1])
        elif kind == "pine":
            for k in range(3):
                yb = ground - h * 0.18 - k * h * 0.24
                hw = h * (0.32 - k * 0.07)
                self.tri(x, yb - h * 0.34, x - hw, x + hw, yb, leaf[1])
                self.tri(x, yb - h * 0.34, x - hw, x, yb, leaf[2])
                self.rect(x - hw * 0.7, yb - 1, x - 1, yb - 1, leaf[3])

    def tufts(self, y0, y1, n, cols):
        for i in range(n):
            x, y = self.r.randrange(W), self.r.randrange(y0, y1)
            c = self.r.choice(cols)
            self.px(x, y, c); self.px(x - 1, y - 1, c); self.px(x + 1, y - 1, c)

    def flowers(self, y0, y1, n, cols, centre="#ffe36e"):
        for i in range(n):
            x, y = self.r.randrange(2, W - 2), self.r.randrange(y0, y1)
            c = self.r.choice(cols)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                self.px(x + dx, y + dy, c)
            self.px(x, y, centre)

    def ground(self, y0, colors, speck=None, density=0.05):
        """Ground plane: bands that get taller toward the viewer (cheap perspective)."""
        y, k, hgt = y0, 0, 3
        while y < H:
            c = colors[min(k, len(colors) - 1)]
            self.rect(0, y, W - 1, min(H - 1, y + hgt - 1), c)
            if k:
                for x in range(k % 2, W, 2):
                    self.px(x, y, colors[min(k - 1, len(colors) - 1)])
            y += hgt; k += 1; hgt += 3
        if speck:
            for i in range(int(W * (H - y0) * density)):
                x, yy = self.r.randrange(W), self.r.randrange(y0 + 2, H)
                self.px(x, yy, speck)

    def save(self):
        self.s.save_png(os.path.join(GAME, f"{self.id}.png"))
        self.s.save_png(os.path.join(OUT, f"{self.id}@4x.png"), scale=4)
        return self


def R(c, hue=14, dark=0.4, light=0.6):
    return ramp(c, 5, hue_shift=hue, dark=dark, light=light)


# ======================================================================
def sunny():
    sc = Scene("sunny", 11)
    sc.sky(0, HZ, ["#7cc8ff", "#a8dcff", "#d8f0ff", "#effaff"])
    # sun + soft rings
    for r_, c in ((14, "#fff6c8"), (11, "#fff0a0")):
        sc.disc(204, 16, r_, r_, c)
    sc.disc(204, 16, 8, 8, "#ffe36e"); sc.disc(202, 14, 4, 4, "#fff8d0")
    cl = R("#ffffff", dark=0.18, light=0.3); cl = ["#c9d8f0", "#dbe6f8", "#ffffff", "#ffffff", "#ffffff"]
    sc.cloud(40, 14, 26, cl); sc.cloud(120, 10, 18, cl); sc.cloud(160, 24, 14, cl)
    sc.hills(40, 5, 0.035, 1.0, R("#9fd6c8", dark=0.15, light=0.3), hi=False)       # far, bluish
    sc.hills(47, 4, 0.05, 2.5, R("#8fd47a", dark=0.25))
    for x, h in ((22, 22), (34, 16), (196, 20), (214, 26), (228, 16)):
        sc.tree(x, 50, h, R("#5fbf5a"), R("#8a5a34"))
    sc.ground(HZ - 3, ["#a4e07c", "#9ad874", "#90d06c", "#86c864", "#7cc05c", "#74b856"])
    sc.tufts(HZ, H, 140, ["#6aaa4c", "#b8ea8c"])
    sc.flowers(HZ + 4, H - 2, 28, ["#ffffff", "#ff9ac8", "#ffd84a", "#b8a0f0"])
    return sc.save()


def hush():
    sc = Scene("hush", 12)
    wall = R("#f2e2cc", dark=0.2, light=0.3)
    sc.rect(0, 0, W - 1, HZ + 6, wall[2])
    for x in range(0, W, 12):                       # wallpaper stripes
        sc.rect(x, 0, x + 5, HZ + 6, mix(wall[2], "#e8cfae", 0.6))
    sc.rect(0, HZ + 4, W - 1, HZ + 6, "#b07a4e")    # skirting
    wood = R("#9a6238")
    books = ["#e86a6a", "#4a9ae8", "#5ac88a", "#f2c14e", "#b07ae8", "#ff9ac8", "#4ab8c8", "#e8904a"]

    def shelf(x0, x1):
        sc.rect(x0, 2, x1, HZ + 4, wood[1])
        sc.rect(x0 + 2, 4, x1 - 2, HZ + 2, wood[0])
        for row in range(4):
            y1 = 15 + row * 13; y0 = y1 - 10
            x = x0 + 3
            while x < x1 - 3:
                w = sc.r.choice((2, 2, 3, 4)); hgt = sc.r.randint(7, 10)
                if x + w > x1 - 3:
                    break
                c = sc.r.choice(books); cr = R(c)
                sc.rect(x, y1 - hgt + 1, x + w - 1, y1, cr[2])
                sc.rect(x, y1 - hgt + 1, x, y1, cr[3])
                sc.rect(x + w - 1, y1 - hgt + 1, x + w - 1, y1, cr[1])
                sc.px(x + w // 2, y1 - hgt + 3, "#fff6dc")
                x += w + (1 if sc.r.random() < 0.15 else 0)
            sc.rect(x0 + 2, y1 + 1, x1 - 2, y1 + 2, wood[3])
        sc.rect(x0, 2, x0 + 1, HZ + 4, wood[3])
    shelf(4, 74); shelf(166, 236)
    # round window with night sky + moon
    sc.disc(120, 26, 21, 21, wood[1])
    sc.disc(120, 26, 18, 18, "#2c2a6a")
    sc.disc(120, 22, 18, 14, "#3a3a86", only="#2c2a6a")
    sc.disc(127, 19, 6, 6, "#fff2b0"); sc.disc(129, 17, 5, 5, "#3a3a86")
    for x, y in ((108, 14), (113, 30), (130, 33), (104, 24), (124, 10)):
        sc.px(x, y, "#ffffff")
    sc.rect(119, 8, 120, 44, wood[1]); sc.rect(102, 25, 138, 26, wood[1])
    # hanging lamps
    for x in (90, 150):
        sc.rect(x, 0, x, 8, "#6a4a3a")
        sc.disc(x, 11, 4, 3, "#ffd27a"); sc.disc(x - 1, 10, 2, 1, "#fff6d0")
        for rr, a in ((7, 0.35),):
            sc.disc(x, 13, rr, rr - 2, mix("#ffd27a", wall[2], 0.75), only=wall[2])
    # floor planks
    fl = R("#c89060", dark=0.3)
    sc.ground(HZ + 7, [fl[3], fl[2], fl[2], fl[1], fl[1]])
    for x in range(-200, W + 200, 22):              # converging plank seams
        sc.s.line(120 + (x - 120) // 4, HZ + 7, x, H - 1, fl[0])
    for y in (HZ + 16, HZ + 30, HZ + 50):           # plank ends
        for x in range(sc.r.randrange(20), W, 37):
            sc.rect(x, y, x, y + 3, fl[0])
    # rug
    sc.disc(120, 96, 64, 15, "#c84a7a"); sc.disc(120, 96, 59, 12, "#ff8ab8"); sc.disc(118, 94, 50, 9, "#ffa8c8", only="#ff8ab8")
    for a in range(0, 360, 20):
        sc.px(120 + 61 * math.cos(math.radians(a)), 96 + 13.5 * math.sin(math.radians(a)), "#ffe36e")
    return sc.save()


def hailstorm():
    sc = Scene("hailstorm", 13)
    sc.sky(0, HZ, ["#9fb6d4", "#bccde4", "#dbe6f4", "#eef4fc"])
    rock = R("#8a9ab8", dark=0.3, light=0.5); snow = R("#f4f8ff", dark=0.15, light=0.3)
    snow = ["#b8c8e4", "#cbd8ee", "#e6eefa", "#ffffff", "#ffffff"]
    for ax, ay, w in ((40, 14, 44), (100, 8, 52), (170, 16, 46), (222, 20, 34)):
        sc.mountain(ax, ay, ax - w, ax + w, HZ - 6, rock, snow=snow)
    sc.hills(HZ - 6, 3, 0.04, 0.4, ["#c4d2ea", "#d4e0f2", "#e8f0fa", "#ffffff", "#ffffff"], bottom=HZ)
    for x, h in ((12, 18), (24, 24), (36, 16), (200, 22), (214, 16), (230, 24)):
        sc.tree(x, HZ - 1, h, R("#3a8a6a", dark=0.35), R("#6a4a3a"), "pine")
        sc.px(x, HZ - 1 - h + 6, "#ffffff"); sc.rect(x - 2, HZ - h + 10, x + 1, HZ - h + 10, "#ffffff")
    sc.ground(HZ, ["#f4f8ff", "#eaf1fb", "#e0eaf7", "#d6e3f3", "#cfdcef", "#c8d6ec"])
    for i in range(22):                              # snow drifts: soft mounds
        x, y = sc.r.randrange(W), sc.r.randrange(HZ + 8, H)
        w = sc.r.randint(6, 14)
        sc.disc(x, y, w, 2, "#ffffff"); sc.rect(x - w + 2, y + 1, x + w - 2, y + 1, "#d6e3f3")
    for i in range(110):                             # falling hail
        x, y = sc.r.randrange(W), sc.r.randrange(0, H)
        sc.px(x, y, "#ffffff"); sc.px(x + 1, y + 1, "#dfe8f6")
    return sc.save()


def cave():
    sc = Scene("cave", 14)
    sc.sky(0, HZ + 4, ["#2e2340", "#3e3054", "#4e3d66", "#5c4a74"])
    # distant opening glow
    sc.disc(120, 40, 34, 22, "#6e5c8a"); sc.disc(120, 42, 24, 16, "#8a78a6"); sc.disc(120, 44, 14, 10, "#a896c2")
    rock = R("#5a4870", dark=0.4, light=0.35)
    for x in range(0, W, 9):                         # stalactites
        L = sc.r.randint(6, 18)
        sc.tri(x + 4, L, x, x + 8, 0, rock[1]); sc.tri(x + 4, L, x, x + 3, 0, rock[2])
    sc.hills(HZ - 2, 6, 0.06, 0.8, rock, bottom=HZ + 6)
    sc.ground(HZ + 4, ["#4a3b5c", "#46385a", "#423456", "#3e3052", "#3a2c4e"], speck="#5a4a6c", density=0.03)
    for i in range(40):                              # pebbles
        x, y = sc.r.randrange(W), sc.r.randrange(HZ + 8, H)
        sc.rect(x, y, x + 1, y, "#5e4e72"); sc.px(x, y - 1, "#6e5e84")

    def crystal(x, y, col, s=1.0):
        cr = R(col, dark=0.3, light=0.7)
        sc.disc(x, y - 4 * s, 9 * s, 6 * s, mix(col, "#3e3052", 0.65), only="#3e3052")
        for dx, h in ((-3, 8), (0, 12), (3, 7)):
            hx = x + dx * s
            sc.tri(hx, y - h * s, hx - 2 * s, hx + 2 * s, y, cr[2])
            sc.tri(hx, y - h * s, hx - 2 * s, hx, y, cr[3])
            sc.px(hx - 1, y - h * s + 3, "#ffffff")
    for x, y, c, s in ((24, HZ + 6, "#7ae4ff", 1.2), (60, HZ + 2, "#ff9ad8", 0.9), (182, HZ + 3, "#b89aff", 1.0), (220, HZ + 8, "#7ae4ff", 1.3)):
        crystal(x, y, c, s)
    for x, y, c in ((40, 112, "#ff9ad8"), (204, 108, "#7ae4ff"), (110, 116, "#ffd27a")):
        sc.rect(x, y - 2, x, y, "#e8dcd0"); sc.disc(x, y - 3, 3, 2, c)
    return sc.save()


def treehouse():
    sc = Scene("treehouse", 15)
    sc.sky(0, HZ, ["#bfeaf6", "#d8f4f0", "#ecfbe8"])
    leaf = R("#5fbf5a")
    for i in range(46):                              # canopy clusters across the top
        x, y = sc.r.randrange(-10, W + 10), sc.r.randrange(-6, 14)
        r_ = sc.r.randint(7, 13)
        sc.disc(x, y, r_, r_ * 0.8, leaf[1])
    for i in range(46):
        x, y = sc.r.randrange(-10, W + 10), sc.r.randrange(-8, 10)
        r_ = sc.r.randint(5, 9)
        sc.disc(x, y, r_, r_ * 0.8, leaf[2], only=leaf[1])
        sc.disc(x - 2, y - 2, r_ * 0.4, r_ * 0.3, leaf[3], only=leaf[2])
    bark = R("#8b5e34")
    for x0 in (0, 222):                              # big trunks framing the scene
        sc.rect(x0, 8, x0 + 17, HZ + 4, bark[2])
        sc.rect(x0 + 13, 8, x0 + 17, HZ + 4, bark[1])
        sc.rect(x0 + 2, 8, x0 + 3, HZ + 4, bark[3])
        for y in range(14, HZ, 9):
            sc.rect(x0 + 5, y, x0 + 9, y, bark[1])
    # fairy lights
    for i, x in enumerate(range(20, 222, 8)):
        y = 22 + round(5 * math.sin((x - 20) / 202 * math.pi))
        sc.px(x, y - 1, "#7a5a3a")
        sc.px(x, y, ["#ffe36e", "#ff9ac8", "#7ae4ff"][i % 3])
    # railing
    sc.rect(18, 34, 221, 35, bark[3]); sc.rect(18, 36, 221, 36, bark[1])
    for x in range(22, 220, 10):
        sc.rect(x, 36, x + 1, HZ + 2, bark[2]); sc.px(x + 1, 37, bark[1])
    plank = R("#b88350", dark=0.3)
    sc.ground(HZ + 2, [plank[3], plank[2], plank[2], plank[1]])
    y, k = HZ + 2, 0
    while y < H:
        sc.rect(0, y, W - 1, y, plank[0])
        sc.rect(0, y + 1, W - 1, y + 1, plank[3])
        nxt = y + 4 + k * 2
        for x in range(sc.r.randrange(30), W, 41):   # staggered plank ends
            sc.rect(x, y + 1, x, min(H - 1, nxt - 1), plank[0])
        y, k = nxt, k + 1
    for i in range(30):
        x, yy = sc.r.randrange(W), sc.r.randrange(HZ + 4, H)
        sc.rect(x, yy, x + 3, yy, plank[1])
    for i in range(16):                              # fallen leaves
        x, yy = sc.r.randrange(W), sc.r.randrange(HZ + 6, H)
        sc.px(x, yy, leaf[3]); sc.px(x + 1, yy, leaf[2])
    return sc.save()


def festival():
    sc = Scene("festival", 16)
    sc.sky(0, HZ, ["#1e1a46", "#2c2560", "#463a80", "#6a4c90"])
    sc.stars(0, 30, 50)
    sc.disc(206, 14, 8, 8, "#fff2b0"); sc.disc(209, 12, 7, 7, "#1e1a46")
    # distant rooftops with lit windows
    roof = "#2a2050"
    for x in range(0, W, 26):
        h = sc.r.randint(8, 14)
        sc.rect(x, HZ - h, x + 22, HZ, roof)
        sc.tri(x + 11, HZ - h - 6, x - 2, x + 24, HZ - h, "#241a46")
        for wx in range(x + 4, x + 20, 6):
            if sc.r.random() < 0.7:
                sc.rect(wx, HZ - h + 3, wx + 2, HZ - h + 5, "#ffcf6a")
    # torii gate
    red = R("#e8403a")
    sc.rect(104, 20, 108, HZ, red[2]); sc.rect(132, 20, 136, HZ, red[2])
    sc.rect(107, 20, 108, HZ, red[1]); sc.rect(135, 20, 136, HZ, red[1])
    sc.rect(96, 16, 144, 19, red[2]); sc.rect(96, 16, 144, 16, red[3]); sc.rect(94, 15, 98, 16, red[2]); sc.rect(142, 15, 146, 16, red[2])
    sc.rect(100, 24, 140, 26, red[1])
    # stalls with striped awnings
    for x0, col in ((10, "#ff7ab8"), (50, "#4a9ae8"), (160, "#f2c14e"), (200, "#5ac88a")):
        sc.rect(x0 + 2, 38, x0 + 30, HZ, "#6a4a3a")
        sc.rect(x0 + 4, 44, x0 + 28, 50, "#ffe7b0")
        for i in range(0, 32, 4):
            sc.rect(x0 + i, 32, x0 + i + 1, 37, col); sc.rect(x0 + i + 2, 32, x0 + i + 3, 37, "#ffffff")
        for i in range(0, 32, 4):
            sc.px(x0 + i + 1, 38, col)
    # lantern strings
    for y0, xs in ((8, range(0, W, 14)), (26, range(7, W, 14))):
        for x in xs:
            y = y0 + round(3 * math.sin(x / 18))
            sc.px(x, y - 2, "#5a3a2a")
            sc.disc(x, y + 1, 3, 3, "#ff6a4a"); sc.disc(x - 1, y, 1, 1, "#ffd27a")
            sc.px(x, y + 4, "#ffd84a")
    dirt = R("#7a5a48", dark=0.3)
    sc.ground(HZ, [dirt[3], dirt[2], dirt[2], dirt[1], dirt[1]], speck=dirt[1], density=0.02)
    for i in range(170):                             # cobbles
        x, y = sc.r.randrange(W), sc.r.randrange(HZ + 4, H)
        w = 3 + (y - HZ) // 14
        sc.rect(x, y, x + w, y, dirt[3]); sc.rect(x, y + 1, x + w, y + 1, dirt[1])
    for i in range(80):                              # confetti
        x, y = sc.r.randrange(W), sc.r.randrange(HZ + 3, H)
        sc.px(x, y, sc.r.choice(["#ff7ab8", "#ffd84a", "#7ae4ff", "#a8f08a"]))
    return sc.save()


def picnic():
    sc = Scene("picnic", 17)
    sc.sky(0, HZ, ["#9fd8ff", "#c4e8ff", "#e6f6ff", "#fff8fb"])
    cl = ["#d8e0f4", "#e6ecfa", "#ffffff", "#ffffff", "#ffffff"]
    sc.cloud(60, 14, 20, cl); sc.cloud(172, 10, 24, cl)
    sc.hills(42, 4, 0.03, 0.5, R("#a8dcc4", dark=0.12, light=0.3), hi=False)
    sc.hills(48, 3, 0.05, 2.0, R("#9adc84", dark=0.2))
    blossom = R("#ffb8d4", dark=0.25, light=0.5)
    for x, h in ((20, 34), (48, 24), (196, 28), (224, 36)):
        sc.tree(x, 52, h, blossom, R("#8a5a44"))
    sc.ground(HZ - 3, ["#b0e48a", "#a6de82", "#9cd67a", "#92ce72", "#88c66a"])
    sc.tufts(HZ, H, 110, ["#78b85a", "#c4f09a"])
    # blanket (checker) + basket, set off to the side so the middle stays clear
    bx0, by0 = 150, 100
    for j in range(5):
        for i in range(10):
            x = bx0 + i * 6 - j * 2; y = by0 + j * 3
            c = "#ff6a8a" if (i + j) % 2 else "#ffffff"
            sc.rect(x, y, x + 5, y + 2, c)
    sc.rect(bx0 - 8, by0 + 15, bx0 + 52, by0 + 15, "#d84a6a")
    sc.rect(bx0 + 8, by0 - 6, bx0 + 20, by0, "#c48a4a"); sc.rect(bx0 + 8, by0 - 6, bx0 + 20, by0 - 6, "#e8b070")
    sc.s.line(bx0 + 9, by0 - 7, bx0 + 14, by0 - 11, "#8a5a34"); sc.s.line(bx0 + 14, by0 - 11, bx0 + 19, by0 - 7, "#8a5a34")
    for i in range(40):                              # drifting petals
        x, y = sc.r.randrange(W), sc.r.randrange(0, H)
        sc.px(x, y, "#ffc8dc"); sc.px(x + 1, y, "#ffa8c8")
    return sc.save()


def swamp():
    sc = Scene("swamp", 18)
    sc.sky(0, HZ, ["#a8b890", "#bccaa4", "#d0dab8", "#dde4c8"])
    sc.hills(40, 5, 0.04, 0.2, R("#9aae84", dark=0.12, light=0.2), hi=False)
    sc.hills(48, 4, 0.06, 1.4, R("#7f9a5a", dark=0.25))
    bark = R("#5a4a3a", dark=0.35)

    def dead_tree(x, base, h):
        sc.rect(x, base - h, x + 2, base, bark[2]); sc.rect(x + 2, base - h, x + 2, base, bark[1])
        sc.s.line(x + 1, base - h + 5, x - 6, base - h, bark[2]); sc.s.line(x + 2, base - h + 9, x + 9, base - h + 3, bark[2])
        for mx in (x - 5, x - 3, x + 7):          # hanging moss
            sc.rect(mx, base - h + 2, mx, base - h + 6, "#8aa860")
    for x, h in ((16, 30), (60, 20), (186, 24), (222, 34)):
        dead_tree(x, HZ, h)
    mud = R("#6a844a", dark=0.3)
    sc.ground(HZ, [mud[3], mud[2], mud[2], mud[1], mud[1]], speck=mud[1], density=0.03)
    water = R("#4a7a72", dark=0.3, light=0.5)
    for cx, cy, rx in ((40, 74, 26), (190, 70, 22), (110, 104, 40), (226, 108, 18)):
        sc.disc(cx, cy, rx, rx * 0.22 + 2, water[1])
        sc.disc(cx - 2, cy - 1, rx * 0.85, rx * 0.15 + 1, water[2], only=water[1])
        sc.rect(cx - rx * 0.4, cy - 1, cx - rx * 0.1, cy - 1, water[3], only=water[2])
        for i in range(2):                          # lily pads
            lx = cx + sc.r.randint(-int(rx * 0.6), int(rx * 0.6))
            sc.disc(lx, cy, 3, 1.6, "#6ab85a"); sc.px(lx + 1, cy, water[2])
    for x in (10, 18, 84, 150, 160, 232):          # cattails
        sc.rect(x, HZ - 4, x, HZ + 6, "#5a7a3a"); sc.rect(x, HZ - 6, x, HZ - 3, "#7a4a2a")
    for i in range(18):                              # fireflies
        x, y = sc.r.randrange(W), sc.r.randrange(10, HZ + 30)
        sc.px(x, y, "#f4ff8a")
    return sc.save()


def heatwave():
    sc = Scene("heatwave", 19)
    sc.sky(0, HZ, ["#ff9a5a", "#ffb870", "#ffd48a", "#ffeab0"])
    for r_, c in ((22, "#ffe0a0"), (17, "#fff0b8")):
        sc.disc(120, 26, r_, r_, c)
    sc.disc(120, 26, 13, 13, "#fff8d8")
    for y in (30, 34, 38):                           # heat shimmer through the sun
        sc.rect(100, y, 140, y, "#ffd48a", only="#fff8d8"); sc.rect(100, y, 140, y, "#ffe8b0", only="#fff0b8")
    mesa = R("#d88a5a", dark=0.3)
    for x0, x1, top in ((0, 46, 34), (180, 240, 30)):
        sc.rect(x0, top, x1, HZ, mesa[2]); sc.rect(x0, top, x1, top + 1, mesa[3])
        sc.rect(x1 - 6, top, x1, HZ, mesa[1])
        for y in range(top + 6, HZ, 6):
            sc.rect(x0, y, x1, y, mesa[1])
    dune = R("#f0b46a", dark=0.25)
    sc.hills(HZ - 2, 4, 0.03, 0.8, dune, bottom=HZ + 2)
    sc.ground(HZ, ["#f6c88a", "#f2c080", "#eeb878", "#eab070", "#e4a868"])
    for y in range(HZ + 6, H, 9):                    # wind ripples
        for x in range(sc.r.randrange(6), W, 14):
            sc.rect(x, y, x + 5, y, "#dc9c5c"); sc.rect(x + 1, y - 1, x + 4, y - 1, "#fad49a")
    cact = R("#5aa858")

    def cactus(x, base, h):
        sc.rect(x, base - h, x + 3, base, cact[2]); sc.rect(x + 3, base - h, x + 3, base, cact[1]); sc.px(x + 1, base - h, cact[3])
        sc.rect(x - 4, base - h * 0.6, x - 1, base - h * 0.6 + 2, cact[2]); sc.rect(x - 4, base - h * 0.85, x - 3, base - h * 0.6, cact[2])
        sc.rect(x + 4, base - h * 0.45, x + 6, base - h * 0.45 + 2, cact[2]); sc.rect(x + 6, base - h * 0.7, x + 7, base - h * 0.45, cact[1])
    for x, h in ((60, 18), (168, 22), (30, 12)):
        cactus(x, HZ + 2, h)
    return sc.save()


def onsen():
    sc = Scene("onsen", 20)
    sc.sky(0, HZ, ["#b8a8e8", "#ccbcf0", "#e4d8f8", "#f6eefc"])
    rock = R("#8a84b0", dark=0.3, light=0.4)
    snow = ["#c8c4e4", "#d8d4f0", "#eeeaff", "#ffffff", "#ffffff"]
    for ax, ay, w in ((50, 12, 50), (130, 6, 60), (206, 14, 46)):
        sc.mountain(ax, ay, ax - w, ax + w, HZ - 8, rock, snow=snow)
    # bamboo fence
    bam = R("#9ac86a", dark=0.35)
    for x in range(0, W, 5):
        top = HZ - 18 + (2 if (x // 5) % 2 else 0)
        sc.rect(x, top, x + 3, HZ + 2, bam[2]); sc.px(x, top, bam[3]); sc.rect(x + 3, top, x + 3, HZ + 2, bam[1])
        sc.rect(x, top + 8, x + 3, top + 8, bam[1])
    sc.rect(0, HZ - 10, W - 1, HZ - 9, "#7a5a3a")
    stone = R("#b8b0a8", dark=0.3)
    sc.ground(HZ + 2, [stone[3], stone[2], stone[2], stone[1], stone[1]])
    for i in range(150):                             # flagstones: lit top edge, shaded bottom
        x, y = sc.r.randrange(W), sc.r.randrange(HZ + 12, H)
        w = 4 + (y - HZ) // 10
        sc.rect(x, y, x + w, y, stone[3]); sc.rect(x, y + 1, x + w, y + 1, stone[1])
    # the hot spring, kept to the back so it frames rather than fills the stage
    water = R("#7cc6db", dark=0.25, light=0.5)
    sc.disc(120, HZ + 9, 58, 7, "#7a7090")
    sc.disc(120, HZ + 9, 54, 5.5, water[2])
    sc.disc(114, HZ + 8, 30, 2.5, water[3], only=water[2])
    for x in range(64, 178, 9):                      # rim rocks
        sc.disc(x, HZ + 3 + (1 if x % 2 else 0), 4, 2.5, "#9890b0"); sc.px(x - 1, HZ + 2, "#c8c0dc")
    for x0 in (80, 104, 128, 152):                   # steam
        for k in range(6):
            sc.px(x0 + round(2 * math.sin(k)), HZ + 2 - k * 3, "#ffffff")
            sc.px(x0 + 1 + round(2 * math.sin(k)), HZ + 1 - k * 3, "#f4f0ff")
    for x in (40, 200):                              # stone lanterns
        sc.rect(x - 1, HZ - 2, x + 1, HZ + 6, "#9890a8"); sc.rect(x - 4, HZ - 6, x + 4, HZ - 3, "#a8a0b8")
        sc.rect(x - 2, HZ - 3, x + 2, HZ - 1, "#ffd27a"); sc.rect(x - 5, HZ - 8, x + 5, HZ - 7, "#8880a0")
    return sc.save()


def rainbow():
    sc = Scene("rainbow", 21)
    sc.sky(0, HZ, ["#ffc8dc", "#ffe4c8", "#fff4c4", "#e0f6e0", "#d0eaff"])
    cols = ["#ff6a6a", "#ffa04a", "#ffe04a", "#6ad86a", "#4ab8ff", "#8a7af0"]
    for y in range(0, HZ):
        for x in range(W):
            d = math.hypot((x + 0.5 - 120), (y + 0.5 - 66) / 0.75)
            band = int((70 - d) // 3)
            if 0 <= band < len(cols) and d <= 70:
                sc.px(x, y, cols[band])
    cl = ["#e8d8f0", "#f2e8f8", "#ffffff", "#ffffff", "#ffffff"]
    sc.cloud(54, 46, 22, cl); sc.cloud(188, 46, 22, cl); sc.cloud(120, 12, 14, cl)
    sc.hills(50, 3, 0.05, 1.0, R("#a8e08c", dark=0.2))
    sc.ground(HZ - 2, ["#c0eca0", "#b6e698", "#acde90", "#a2d688", "#98ce80"])
    sc.tufts(HZ, H, 110, ["#88c070", "#d4f8b4"])
    sc.flowers(HZ + 4, H - 2, 36, cols, centre="#ffffff")
    for i in range(14):
        x, y = sc.r.randrange(W), sc.r.randrange(2, HZ - 4)
        sc.px(x, y, "#ffffff")
    return sc.save()


def misty():
    sc = Scene("misty", 22)
    sc.sky(0, HZ, ["#d4d9e2", "#e0e4ea", "#eceef2", "#f4f5f8"])
    for base, amp, ph, c in ((36, 6, 0.3, "#c4ccd4"), (42, 5, 1.6, "#b4c0c0"), (48, 4, 2.8, "#a4b4ac")):
        sc.hills(base, amp, 0.04, ph, [c, c, c, mix(c, "#ffffff", 0.3), c], bottom=HZ, hi=False)
        for x in range(0, W, 13):                    # pine silhouettes on each ridge
            if sc.r.random() < 0.45:
                h = sc.r.randint(8, 14)
                sc.tri(x, base - h - 2, x - 4, x + 4, base + 2, mix(c, "#5a6a6a", 0.25))
        # fog band over each layer: a pale wavy strip
        for x in range(W):
            yy = base + 1 + round(1.5 * math.sin(x * 0.07 + ph * 3))
            sc.rect(x, yy, x, yy + 2, mix(c, "#f4f5f8", 0.7))
    sc.ground(HZ, ["#cfd8cf", "#c8d2c8", "#c2ccc1", "#bcc6ba", "#b6c0b3"])
    sc.tufts(HZ + 4, H, 80, ["#a8b8a4", "#dfe6dc"])
    for y0, ph in ((HZ + 8, 0.0), (HZ + 30, 2.0)):  # low fog drifting over the field
        for x in range(W):
            yy = y0 + round(2 * math.sin(x * 0.05 + ph))
            sc.px(x, yy, "#e4eae3"); sc.px(x, yy + 1, "#dde4dc")
    for i in range(30):                              # dew sparkles
        sc.px(sc.r.randrange(W), sc.r.randrange(HZ + 4, H), "#ffffff")
    return sc.save()


def idol():
    sc = Scene("idol", 23)
    sc.sky(0, HZ - 4, ["#1c1240", "#2c1a5a", "#44247a", "#5a2e90"])
    # LED screen with a heart
    sc.rect(84, 8, 156, 40, "#1a1030"); sc.rect(86, 10, 154, 38, "#2a1a50")
    for y in range(10, 39, 2):
        sc.rect(86, y, 154, y, "#24164a")
    heart = ["..HH...HH..", ".HHHH.HHHH.", "HHHHHHHHHHH", "HHHHHHHHHHH", ".HHHHHHHHH.", "..HHHHHHH..", "...HHHHH...", "....HHH....", ".....H....."]
    for j, row in enumerate(heart):
        for i, ch in enumerate(row):
            if ch == "H":
                sc.rect(120 - 11 + i * 2, 13 + j * 2, 120 - 10 + i * 2, 14 + j * 2, "#ff7ab8")
    sc.rect(108, 15, 109, 16, "#ffd0e6")
    # spotlight beams (dithered, so they read as light, not paint)
    for x0, c in ((30, "#ffe8a0"), (120, "#ffb8e0"), (210, "#a8e8ff")):
        for y in range(0, HZ + 6):
            w = 2 + y * 0.45
            sc.s.dither(int(x0 - w), y, int(x0 + w), y, "keep", c, mix=0.18, pattern="bayer4")
        sc.disc(x0, 2, 5, 3, "#fff8e0")
    # stage lights row + truss
    sc.rect(0, 0, W - 1, 3, "#3a2a5a")
    for x in range(6, W, 12):
        sc.disc(x, 4, 2, 2, ["#ff7ab8", "#7ae4ff", "#ffd84a"][(x // 12) % 3])
    sc.rect(0, HZ - 4, W - 1, HZ - 2, "#ffd84a"); sc.rect(0, HZ - 2, W - 1, HZ - 2, "#d8a020")
    for x in range(4, W, 10):
        sc.px(x, HZ - 3, "#fff8c8")
    # glossy stage floor
    sc.ground(HZ - 1, ["#4a2e78", "#432a70", "#3c2668", "#352260", "#2e1e58"])
    for x0, c in ((30, "#5a3e88"), (120, "#5e3a8a"), (210, "#4a4a90")):
        sc.disc(x0, 90, 28, 8, c, only=None)
        sc.disc(x0 - 3, 89, 16, 4, mix(c, "#ffffff", 0.15))
    for i in range(36):                              # glow sticks at the edge of the crowd
        x = sc.r.randrange(W); y = sc.r.randrange(H - 8, H)
        sc.rect(x, y, x, y + 2, sc.r.choice(["#ff7ab8", "#7ae4ff", "#ffd84a", "#a8f08a"]))
    sc.stars(4, HZ - 8, 18, cols=("#ffffff", "#ffd0e6"), big=3)
    return sc.save()


ALL = [sunny, hush, hailstorm, cave, treehouse, festival, picnic, swamp, heatwave, onsen, rainbow, misty, idol]


def main():
    from PIL import Image
    scenes = [fn() for fn in ALL]
    S, cols = 2, 3
    rows = (len(scenes) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * (W * S + 8), rows * (H * S + 8)), "#ffffff")
    for n, sc in enumerate(scenes):
        im = Image.open(os.path.join(GAME, f"{sc.id}.png")).resize((W * S, H * S), Image.NEAREST)
        sheet.alpha_composite(im, ((n % cols) * (W * S + 8) + 4, (n // cols) * (H * S + 8) + 4))
    sheet.save(os.path.join(HERE, "sheet.png"))
    for sc in scenes:
        n = len({p for p in sc.s._img().get_flattened_data()})
        print(f"{sc.id:10s} colours={n}")


if __name__ == "__main__":
    main()
