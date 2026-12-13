"""Sunny Meadow, 480x240: a flower valley on a bright day (twice the detail of the other backdrops).

Brief
- far to near: azure sky and big cumulus, hazy blue ranges with one snowy peak, forest, sunlit
  hills, then the meadow with a winding path and banks of wildflowers
- light from the top-left. Clouds, trees and bushes are heaps of balls: each pixel takes the light of the
  ball in front, quantized to a 5-step hue-shifted ramp (hard steps, no smooth gradients)
- the beasts stand on the meadow: its middle stays calm (low contrast, tiny flowers); the colour
  lives in the sky, the valley and the flower banks at the sides and bottom
- a battle shows only a tall strip in the middle (about x 189-291, style.css .bf-sunny), the lineup and
  the rest show it all: so the mountain, the valley, the path and some flowers sit in that strip
- all randomness is seeded

Painted by build.py (sunny()); run this file alone for a quick look: python meadow.py -> out/sunny@4x.png
"""
import sys, os, math, random
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parents[2] / ".claude/skills/pixel-art-studio/scripts"))
from pixelstudio import Sprite, mix

W, H = 480, 240
HZ = 78                        # where the meadow begins
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

SKY = ["#3c97e4", "#4aa1e8", "#58abec", "#68b5ef", "#79c0f2", "#8bcaf5", "#9ed4f7", "#b2def9", "#c6e8fa", "#daf1fb", "#eaf8fb"]
CLOUD = ["#93abd8", "#b4c8ea", "#d5e2f6", "#f1f6fd", "#ffffff"]
FAR = ["#7fa9d6", "#8db6de", "#9dc3e5", "#afd0ec", "#c2ddf2"]
PEAK = ["#4f74ac", "#6088bc", "#759dcb", "#8db3d9", "#a9c9e4"]
SNOW = ["#9fbce2", "#c3d7f0", "#e4eefa", "#ffffff"]
RIDGE = ["#3d6a8c", "#4a7c96", "#5b90a0", "#70a5a8", "#8bbab0"]
WOOD = ["#1f5148", "#2b6a4c", "#3d8650", "#5fa552", "#92c65a"]
LEAF = ["#1c4a3c", "#2a6a3e", "#43893f", "#6cad46", "#a5d257"]
HILL = ["#4f9a48", "#6cb24a", "#8dc850", "#b0da58", "#d2e868", "#edf288"]
MEAD = ["#3f8a40", "#569f42", "#72b444", "#93c84a", "#b6d851", "#d6e45c", "#f0ea74"]
PATH = ["#a98a58", "#c4a46a", "#dcc084", "#eed8a0"]
PINK = ["#b83a86", "#e45ca8", "#ff8ec6", "#ffc4e2"]
VIOLET = ["#6a48b0", "#8c68d4", "#b394f0", "#dcc8ff"]
GOLD = ["#d07a18", "#f4a41e", "#ffc93a", "#ffe98a"]
WHITE = ["#a9b8d8", "#dbe4f4", "#ffffff", "#ffffff"]
CORAL = ["#b8305a", "#ee5a78", "#ff869a", "#ffc2c8"]


def h2(x, y, s):
    n = (x * 374761393 + y * 668265263 + s * 1442695041) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF) / 65535


def noise(x, y, s):
    xi, yi = math.floor(x), math.floor(y)
    u, v = x - xi, y - yi
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    a = h2(xi, yi, s) * (1 - u) + h2(xi + 1, yi, s) * u
    b = h2(xi, yi + 1, s) * (1 - u) + h2(xi + 1, yi + 1, s) * u
    return a * (1 - v) + b * v


def fbm(x, y, s, n=4):
    t = a = 0; k = 0.5
    for i in range(n):
        t += k * noise(x, y, s + i * 17); a += k
        x *= 2.03; y *= 2.03; k *= 0.5
    return t / a


def clamp(v, a=0.0, b=1.0):
    return a if v < a else b if v > b else v


class Meadow:
    def __init__(self):
        self.s = Sprite(W, H, snap=False)
        self.g = [["#000000"] * W for _ in range(H)]
        self.r = random.Random(11)

    def put(self, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < W and 0 <= y < H:
            self.g[y][x] = c

    def step(self, ramp, v, x=None, y=None, d=0.0):
        """Ramp step for v in 0..1; d > 0 dithers that much around each seam."""
        f = clamp(v) * len(ramp)
        if d:
            f += (BAYER[y % 4][x % 4] / 16 - 0.47) * d
        return ramp[int(clamp(f, 0, len(ramp) - 1))]

    # ---- heaps of balls: clouds, trees, bushes ----
    def heap(self, balls, ramp, rough=0.0, seed=0, floor=None, gain=1.0, lift=0.0, belly=0.22):
        """balls: (x, y, r). Each pixel is lit by the front-most ball."""
        x0 = int(min(b[0] - b[2] for b in balls)) - 1; x1 = int(max(b[0] + b[2] for b in balls)) + 2
        y0 = int(min(b[1] - b[2] for b in balls)) - 1; y1 = int(max(b[1] + b[2] for b in balls)) + 2
        mid = (y0 + y1) / 2; half = (y1 - y0) / 2
        for y in range(max(0, y0), min(H, y1)):
            for x in range(max(0, x0), min(W, x1)):
                if floor is not None and y > floor + 2.2 * (noise(x / 7, 1, seed) - 0.5):
                    continue
                best = None
                for bx, by, br in balls:
                    dx, dy = (x + 0.5 - bx) / br, (y + 0.5 - by) / br
                    d = dx * dx + dy * dy
                    edge = 1 - rough * h2(x, y, seed)
                    if d < edge:
                        z = math.sqrt(1 - d)
                        depth = z * br + (by - mid) * 0.35
                        if best is None or depth > best[0]:
                            best = (depth, dx, dy, z)
                if best:
                    _, dx, dy, z = best
                    light = 0.46 - 0.34 * dx - 0.5 * dy + 0.14 * z
                    light = (light - 0.5) * gain + 0.5 + lift - belly * (y - mid) / half
                    if rough:
                        light += (h2(x, y, seed + 5) - 0.5) * 0.28
                    self.put(x, y, self.step(ramp, light))

    def sky(self):
        for y in range(HZ + 4):
            for x in range(W):
                self.put(x, y, self.step(SKY, (y / (HZ - 4)) ** 0.9, x, y, 0.6))

    def cloud(self, cx, base, w, h, seed, n=16):
        r = random.Random(seed)
        balls = []
        for i in range(n):
            t = (i + 0.5) / n * 2 - 1
            top = (1 - abs(t) ** 1.7) * h * r.uniform(0.6, 1.0)
            br = max(2.5, h * 0.36 * (1 - 0.55 * abs(t)) * r.uniform(0.7, 1.25))
            x = cx + t * w / 2
            y = base - max(br * 0.4, top - br)
            balls.append((x, y, br))
            while y < base - br * 0.5:          # fill down to the base
                y += br * 0.95
                balls.append((x + r.uniform(-2, 2), min(y, base), br * r.uniform(0.95, 1.2)))
        self.heap(balls, CLOUD, seed=seed, floor=base, gain=0.85, lift=0.06, belly=0.46)

    # ---- mountains ----
    def range_(self, ridge, bottom, ramp, seed, scale=1.0, snow=None, haze=None):
        tops = [ridge(x) + (fbm(x / 11, 0, seed) - 0.5) * 9 * scale for x in range(W)]
        for x in range(W):
            for y in range(max(0, round(tops[x])), bottom):
                d = y - tops[x]
                # Gullies run down and outwards: lit where the slope faces left
                u = x + d * 0.55 * math.sin(x / 23 + seed)
                a = fbm(u / (7 * scale + 3), y / 26, seed + 3) - fbm((u + 2.4) / (7 * scale + 3), y / 26, seed + 3)
                slope = tops[min(W - 1, x + 3)] - tops[max(0, x - 3)]
                v = 0.46 + a * 3.1 - slope * 0.035
                if haze:
                    v += 0.5 * clamp(d / haze) ** 1.6
                c = self.step(ramp, v)
                if snow:
                    line = snow(x) + (fbm(x / 5, y / 9, seed + 8) - 0.5) * 26
                    if y < line:
                        c = self.step(SNOW, 0.62 + a * 4.2 - slope * 0.05)
                self.put(x, y, c)

    def forest(self, base, size, ramp, seed, x0=0, x1=W, gap=0.0):
        """A line of round and pointed trees along base(x)."""
        r = random.Random(seed)
        x = x0
        while x < x1:
            s = size * r.uniform(0.7, 1.25)
            if fbm(x / 34, 0, seed) > gap:
                y = base(x)
                if r.random() < 0.4:                 # conifer
                    hh = s * 2.3
                    for k in range(int(hh)):
                        half = (k / hh) * s * 0.62 * (0.75 + 0.25 * ((k % 4) / 3))
                        for xx in range(round(x - half), round(x + half) + 1):
                            self.put(xx, y - hh + k + 1, self.step(ramp, 0.5 - 0.42 * (xx - x) / max(1, half) - 0.15))
                else:
                    self.heap([(x, y - s * 0.6, s * 0.7), (x - s * 0.4, y - s * 0.4, s * 0.5), (x + s * 0.42, y - s * 0.35, s * 0.5)], ramp, rough=0.25, seed=seed + int(x))
            x += s * r.uniform(0.6, 1.0)

    def tree(self, x, base, size, seed):
        r = random.Random(seed)
        for k in range(int(size * 0.8)):
            for xx in range(-max(1, int(size / 13)), max(1, int(size / 13)) + 1):
                self.put(x + xx, base - k, ["#8a6444", "#6b4a3a", "#4a3434"][clamp(xx + 1, 0, 2)])
        balls = []
        for i in range(15):
            a = r.uniform(0, 2 * math.pi); d = math.sqrt(r.random())
            balls.append((x + math.cos(a) * d * size * 0.48, base - size * 0.95 + math.sin(a) * d * size * 0.5, size * r.uniform(0.19, 0.3)))
        balls.append((x, base - size * 0.9, size * 0.4))
        self.heap(balls, LEAF, rough=0.28, seed=seed, gain=1.1)

    # ---- grass land ----
    def hill(self, top, bottom, ramp, seed, lit=0.5):
        for x in range(W):
            t = round(top(x))
            slope = top(x + 4) - top(x - 4)
            for y in range(max(0, t), bottom):
                d = y - t
                v = lit + (fbm(x / 46, d / 7 + x / 90, seed) - 0.5) * 1.1 - slope * 0.03 - d * 0.010
                if d == 0:
                    v += 0.22
                v += (h2(x, y, seed) - 0.5) * 0.12
                self.put(x, y, self.step(ramp, v))

    def path_x(self, y):
        t = (y - HZ) / (H - HZ)
        return 243 + 34 * math.sin(t * 6.4 + 0.2) * (0.3 + 0.8 * t) - 10 * t * t

    def path_w(self, y):
        t = clamp((y - HZ) / (H - HZ), 0, 1.1)
        return 0.9 + 15 * t ** 1.35

    def meadow_top(self, x):
        return HZ + 6 + 3 * math.sin(x / 47 + 0.8) - 22 * (abs(x - 246) / 240) ** 1.7 + (fbm(x / 30, 2, 5) - 0.5) * 3

    def tone(self, x, y):
        """Soft drifts of light over the meadow (0 dark .. 1 gold), stretched with the perspective."""
        t = clamp((y - HZ) / (H - HZ))
        k = 0.35 + t * 1.3
        v = 0.74 - 0.27 * t + (fbm((x - 240) / (64 * k), 5.5 * math.log(max(0.02, (y - HZ) / (H - HZ) + 0.17)), 41) - 0.5) * 0.85
        side = abs(x - 240) / 240
        return v - 0.16 * max(0, side - 0.45) * (0.4 + t)

    def meadow(self):
        tops = [round(self.meadow_top(x)) for x in range(W)]
        for x in range(W):
            for y in range(tops[x], H):
                self.put(x, y, self.step(MEAD, self.tone(x, y) + (0.15 if y == tops[x] else 0), x, y, 0.3))
        # The path: worn earth, lit on its right bank, with a broken grass edge
        for y in range(HZ - 4, H):
            c, w = self.path_x(y), self.path_w(y)
            for x in range(int(c - w) - 4, int(c + w) + 5):
                if not (0 <= x < W) or y < tops[x]:
                    continue
                d = (x + 0.5 - c) / w
                if abs(d) < 1 + (noise(x / 2.5, y / 2, 61) - 0.5) * 0.55:
                    v = 0.5 + 0.33 * d + (fbm(x / 8, y / 3, 62) - 0.5) * 0.9
                    self.put(x, y, self.step(PATH, v))
        # Grass blades, back to front: short strokes that take the tone where they grow
        for y in range(HZ + 4, H + 8):
            t = clamp((y - HZ) / (H - HZ))
            ln = 1 + 5.5 * t
            for i in range(int(W * (0.15 - 0.075 * t))):
                x = self.r.randrange(W)
                if y < tops[x] + 3:
                    continue
                d = abs(x - self.path_x(y)) / self.path_w(y)
                if d < 0.9 or (d < 1.15 and self.r.random() < 0.4):
                    continue
                base = self.tone(x, y) + self.r.choice((-0.13, -0.1, 0.1, 0.15)) * (0.8 + 0.4 * t)
                L = max(1, round(ln * self.r.uniform(0.5, 1.2))); lean = self.r.choice((-1, 0, 0, 1))
                for k in range(L):
                    self.put(x + (lean if k > L * 0.55 else 0), y - k, self.step(MEAD, base + 0.1 * k / L))

    # ---- flowers ----
    def flower(self, x, y, R_, size, seed=0):
        x, y = round(x), round(y)
        hot = "#ffe36e" if R_ is not GOLD else "#b8560e"
        if size < 1:
            self.put(x, y, R_[2])
        elif size < 2:
            self.put(x, y, R_[2]); self.put(x + 1, y, R_[1]); self.put(x, y - 1, R_[3])
        elif size < 3:
            for dx, dy, k in ((0, -1, 3), (-1, 0, 2), (1, 0, 2), (0, 1, 1)):
                self.put(x + dx, y + dy, R_[k])
            self.put(x, y, hot)
        else:                                     # five petals, shaded from the top-left
            shape = ["..33..", ".3332.", "33oo22", "32oo21", ".2221.", "..11.."] if size < 4 else \
                    ["..333..", ".33322.", "333o222", "33ooo21", "322o211", ".22111.", "..111.."]
            for j, row in enumerate(shape):
                for i, ch in enumerate(row):
                    if ch != ".":
                        self.put(x + i - 3, y + j - 3, hot if ch == "o" else R_[int(ch)])

    def bank(self, x, y):
        """How flowery a spot is: full at the sides and the bottom corners, sparse in the middle."""
        t = clamp((y - HZ) / (H - HZ))
        edge = abs(x - 236) / 240
        near = clamp((edge - 0.09) * 4) * clamp((t - 0.16) * 3) * 0.34          # a lighter sprinkle, seen in battles
        return near + clamp((edge - (0.5 - 0.22 * t)) * 3.4) * clamp(0.35 + t * 2.5) + clamp((t - 0.88) * 5) * 0.5

    def flowers(self):
        kinds = [CORAL, WHITE, GOLD, VIOLET, PINK, PINK]
        spots = []
        # Drifts: each kind gathers where its own noise is high, so colours come in patches
        for i in range(9000):
            y = HZ + 6 + (H + 2 - HZ - 6) * self.r.random() ** 0.8
            x = self.r.randrange(W)
            if y < self.meadow_top(x) + 4:
                continue
            t = clamp((y - HZ) / (H - HZ)); b = self.bank(x, y)
            if abs(x - self.path_x(y)) < self.path_w(y) * 1.25 + 1:
                continue
            k = 0.4 + t
            best = max(range(6), key=lambda n: noise(x / (26 * k) + n * 9, y / (12 * k), 70 + n) + self.r.random() * 0.16)
            if self.r.random() < 0.016 + 0.62 * b * (1 - 0.5 * t):
                spots.append((y, x, kinds[best], b))
        for y, x, R_, b in sorted(spots, key=lambda s: s[0]):
            t = clamp((y - HZ) / (H - HZ))
            size = (0.5 + 4.3 * t ** 1.2) * self.r.uniform(0.6, 1.08)
            if b < 0.25:
                size = min(size, 2.4)                        # the middle stays calm
            if size >= 1.5:
                for k in range(1, int(2 + size * 1.7)):     # stem and a dark nook beneath
                    self.put(x, y + k, MEAD[0] if k % 3 else MEAD[1])
            if size >= 3:
                self.put(x - 1, y + 5, MEAD[3]); self.put(x - 2, y + 4, MEAD[4]); self.put(x + 1, y + 6, MEAD[2]); self.put(x + 2, y + 5, MEAD[3])
            self.flower(x, y, R_, size)

    def paint(self):
        self.sky()
        self.cloud(398, 44, 170, 36, 5, 18)
        self.cloud(88, 34, 150, 30, 8, 17)
        self.cloud(277, 40, 66, 17, 21, 12)
        self.cloud(300, 15, 50, 10, 34, 12)
        self.cloud(183, 22, 44, 10, 41, 11)
        # Far range, the snowy peak, then a darker shoulder on each side
        self.range_(lambda x: 54 + 6 * math.sin(x / 31) + 4 * math.sin(x / 13 + 1), HZ + 14, FAR, 101, 0.7, haze=24)
        self.range_(lambda x: 23 + abs(x - 220) * (0.44 if x < 220 else 0.5) + 4 * math.sin(x / 17), HZ + 14, PEAK, 131, 1.1,
                    snow=lambda x: 46 - abs(x - 220) * 0.12, haze=46)
        self.range_(lambda x: 80 - clamp((x - 300) / 150) * 40 + 4 * math.sin(x / 19 + 2), HZ + 14, RIDGE, 161, 1.0, haze=56)
        self.range_(lambda x: 80 - clamp((130 - x) / 130) * 34 + 3 * math.sin(x / 15), HZ + 14, RIDGE, 191, 1.0, haze=50)
        # The valley: woods and sunny fields, hill behind hill
        a = lambda x: HZ - 10 + 3 * math.sin(x / 41 + 1) - abs(x - 235) * 0.02
        self.forest(lambda x: a(x) + 1, 3.6, [mix(c, "#8fbfd0", 0.38) for c in WOOD], 301)
        self.hill(a, HZ + 14, [mix(c, "#bfe0c8", 0.25) for c in HILL], 311, 0.62)
        b = lambda x: HZ - 3 + 4 * math.sin(x / 33 + 3.6) - abs(x - 250) * 0.03
        self.forest(lambda x: b(x) + 1, 5.2, WOOD, 321, gap=0.46)
        self.hill(b, HZ + 14, HILL, 331, 0.7)
        self.forest(lambda x: self.meadow_top(x) + 2, 7.5, WOOD, 341, x0=0, x1=165, gap=0.36)
        self.forest(lambda x: self.meadow_top(x) + 2, 7.5, WOOD, 342, x0=318, x1=W, gap=0.36)
        self.meadow()
        for x, dy, s, sd in ((30, 4, 44, 1), (66, 5, 30, 2), (97, 6, 20, 3), (452, 5, 38, 4), (415, 6, 25, 6), (388, 5, 16, 7)):
            self.tree(x, round(self.meadow_top(x)) + dy, s, sd)
        self.flowers()
        for y in range(H):
            for x in range(W):
                self.s.px(x, y, self.g[y][x])
        return self.s


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    Meadow().paint().save_png(os.path.join(here, "out", "sunny@4x.png"), scale=2)   # as wide as the other previews
