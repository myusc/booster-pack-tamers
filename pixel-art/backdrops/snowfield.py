"""Hailstorm, 480x240: deep snow on a bright, freezing morning. Painted like Sunny Meadow (meadow.py), whose tools it uses.

Brief
- a low sun just over the valley with long rays, two dark blue mountain sides, a line of frosted trees,
  then drift behind drift of soft snow; a frosted tree on the left and a snowed-in bush on the right frame it
- the sun is behind the scene: every drift has a glowing crest and a blue front, so each crest stands out
  against the shade of the drift behind it. Warm white only where the sun hits
- it is the Hailstorm, so round hailstones fall and lie about
- the beasts stand on the drifts: big calm shapes, low contrast in the middle
- battles show only a tall strip in the middle (about x 189-291, y 37-240): the sun's rays, the valley and the drifts

Painted by build.py (hailstorm()); run this file alone for a quick look: python snowfield.py -> out/hailstorm@4x.png
"""
import os, math, random
from meadow import Meadow, Sprite, mix, noise, fbm, clamp, h2, BAYER, W, H

HZ = 80                        # where the snow begins
SUN = (213, 49)

SKY = ["#1f6fc4", "#2f80d0", "#4292da", "#58a4e2", "#72b6ea", "#90c8f0", "#b0daf5", "#cfeafa", "#e8f6fc"]
CLOUD = ["#8fb4dc", "#b6d2ec", "#d9e9f7", "#f4f9fd", "#ffffff"]
FAR = ["#4f86bd", "#5f95c8", "#74a6d3", "#8dbade", "#abd0ea"]
SIDE = ["#1f3f70", "#2a4f84", "#386299", "#4c79ae", "#6c97c4"]
CAP = ["#6c97c8", "#9dbfe2", "#cfe1f3", "#f2f8fd"]
FROST = ["#5f88bd", "#86abd6", "#b0cdea", "#d8e8f7", "#f7fbff"]
FROST_FAR = ["#4e79ad", "#6c96c6", "#90b5da", "#b6d2ea", "#dcebf7"]
SNOW = ["#5d86c2", "#7299cf", "#8aadda", "#a4c1e5", "#bdd4ee", "#d4e4f5", "#e8f1fa", "#f8fbfe", "#fffdf4"]
WOOD = ["#2c2f4e", "#454466", "#6a6484"]
ICE = ["#7fb0e0", "#c4e2f7", "#ffffff"]


class Snowfield(Meadow):
    def sky(self):
        for y in range(HZ + 12):
            for x in range(W):
                far = math.hypot((x - SUN[0]) / 1.7, y - SUN[1]) / 150
                self.put(x, y, self.step(SKY, 1.0 - far ** 0.62 * 0.98, x, y, 0.6))

    def sun(self):
        """A white core, a warm halo and star rays, laid over the sky and the mountains in hard steps."""
        for y in range(0, 190):
            for x in range(W):
                dx, dy = x + 0.5 - SUN[0], y + 0.5 - SUN[1]
                r = math.hypot(dx, dy)
                a = math.atan2(dy, dx) + 0.13
                long = abs(math.cos(a * 4)) ** 70 * 1.0 + abs(math.cos(a * 4 + math.pi / 2)) ** 90 * 0.6
                glow = 1.25 * math.exp(-r / 13) + 0.34 * math.exp(-r / 46) + long * math.exp(-r / 48) * 0.75
                if y > HZ:
                    glow *= 0.55
                q = int(glow * 7 + BAYER[y % 4][x % 4] / 16 * 0.8) / 7
                if r < 6.5:
                    self.put(x, y, "#ffffff")
                elif q > 0:
                    self.put(x, y, mix(self.g[y][x], "#fff6d8", min(0.95, q)))

    def slope(self, ridge, bottom, seed, trees=0.5):
        """A mountain side in shade: dark woods below, snow showing between them higher up."""
        for x in range(W):
            top = ridge(x) + (fbm(x / 13, 0, seed) - 0.5) * 11
            for y in range(max(0, round(top)), bottom):
                d = y - top
                grain = fbm((x + d * 0.5) / 5, y / 13, seed + 3)
                bare = grain - trees - 0.2 * clamp(d / 40) + 0.16 * noise(x / 22, y / 10, seed + 9)
                if bare > 0.02:
                    c = self.step(CAP, 0.2 + bare * 2.6 + (0.2 if d < 3 else 0))
                else:
                    spike = ((y + int(3 * h2(x // 3, 0, seed))) % 5) / 5
                    c = self.step(SIDE, 0.3 + 0.3 * (grain - 0.4) + 0.2 * spike - 0.1 * (x % 3 == 0) + 0.3 * clamp(d / 70))
                # cold haze where the valley floor meets the slope
                self.put(x, y, mix(c, "#a9cdea", 0.55 * clamp((y - bottom + 24) / 24)))

    def branch(self, x, y, a, length, width, seed, snow=True, depth=0):
        """A limb that splits into twigs. Snow sits on its upper side."""
        r = random.Random(seed)
        tips = []
        n = max(2, int(length))
        for k in range(n):
            a += r.uniform(-0.09, 0.09)
            x += math.cos(a); y += math.sin(a)
            w = max(1, round(width * (1 - 0.55 * k / n)))
            for i in range(w):
                self.put(x + i - w // 2, y, WOOD[0 if i == w - 1 and w > 1 else 1])
            if snow and abs(math.cos(a)) > 0.16 and h2(int(x), int(y), seed) > 0.14:
                for j in range(1, 2 + (w > 1) + (h2(int(x) // 3, 1, seed) > 0.5)):
                    self.put(x - w // 2, y - j, FROST[4] if j > 1 or w == 1 else FROST[3])
            if depth < 4 and k > n * 0.25 and r.random() < 0.17 + 0.03 * depth:
                side = r.choice((-1, 1))
                tips.append((x, y, a + side * r.uniform(0.35, 0.85), length * r.uniform(0.35, 0.6), width * 0.55))
        for i, t in enumerate(tips):
            self.branch(*t, seed * 7 + i + 1, snow, depth + 1)
        if depth >= 1:                                   # a frosted end
            for dx, dy in ((0, 0), (1, 0), (0, -1), (-1, 0)):
                self.put(x + dx, y + dy, FROST[4 if dy < 0 or dx < 0 else 2])

    def drift(self, top, bottom, seed, deep, calm=1.0):
        """One swell of snow: a sunlit crest that rolls over into blue shade."""
        tops = [top(x) for x in range(-6, W + 6)]
        for x in range(W):
            t = tops[x + 6]; slope = (tops[x + 12] - tops[x]) / 12
            for y in range(max(0, round(t)), min(H, bottom)):
                d = y - t
                v = 0.99 - 0.76 * clamp(d / deep) ** 0.6 + 0.2 * clamp((d - deep) / (deep * 1.6))
                v += slope * 0.5 * clamp(1.4 - d / deep)                 # the side that faces the sun stays bright
                v += (fbm((x + d * 1.5) / 40, d / 9, seed) - 0.5) * 0.34 * calm
                # grains of snow near the crest
                g = h2(x, y, seed)
                if d < deep * 0.9 and g > 0.93:
                    v += 0.2
                elif g < 0.03:
                    v -= 0.1
                self.put(x, y, self.step(SNOW, v, x, y, 0.45))

    def stones(self):
        """Hail: round ice in the air and on the snow."""
        for i in range(90):
            x, y = self.r.randrange(W), self.r.randrange(H - 4)
            if math.hypot(x - SUN[0], y - SUN[1]) < 26:
                continue
            big = y > 120 and self.r.random() < 0.28
            if big:
                for dx, dy, k in ((0, 0, 1), (1, 0, 1), (0, 1, 1), (1, 1, 0), (0, -1, 2), (1, -1, 1), (-1, 0, 2), (-1, 1, 1), (2, 0, 0), (2, 1, 0), (0, 2, 0), (1, 2, 0)):
                    self.put(x + dx, y + dy, ICE[k])
            else:
                self.put(x, y, ICE[2]); self.put(x + 1, y, ICE[1]); self.put(x, y + 1, ICE[1]); self.put(x + 1, y + 1, ICE[0])

    def sparkle(self):
        for i in range(34):
            x, y = self.r.randrange(W), self.r.randrange(HZ + 14, H)
            if self.g[y][x] in SNOW[5:]:
                self.put(x, y, "#ffffff")
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    self.put(x + dx, y + dy, "#fff3c4")

    def paint(self):
        self.sky()
        self.cloud(318, 30, 74, 16, 12, 12)
        self.cloud(368, 17, 46, 9, 5, 10)
        self.range_(lambda x: 50 + abs(x - 262) * 0.16 + 5 * math.sin(x / 15), HZ + 10, FAR, 211, 0.9, snow=lambda x: 64, haze=34)
        self.slope(lambda x: 92 - clamp((206 - x) / 206) ** 0.72 * 84, HZ + 8, 401, 0.56)
        self.slope(lambda x: 92 - clamp((x - 258) / 222) ** 0.74 * 92, HZ + 8, 431, 0.54)
        self.sun()
        edge = lambda x: HZ + 2 + 2.5 * math.sin(x / 37 + 1) - abs(x - 240) * 0.012
        self.forest(lambda x: edge(x) + 1, 4.6, FROST_FAR, 501)
        self.forest(lambda x: edge(x) + 4, 8.5, FROST, 511, x1=176, gap=0.3)
        self.forest(lambda x: edge(x) + 4, 8.5, FROST, 512, x0=300, gap=0.3)
        # Drift behind drift, each lower, wider and softer than the last
        self.drift(edge, H, 601, 10, 0.8)
        self.drift(lambda x: 97 + 4.5 * math.sin(x / 52 + 2.2) + 2 * math.sin(x / 21), H, 611, 15)
        self.drift(lambda x: 115 + 7 * math.sin(x / 61 + 4.9) + 2.5 * math.sin(x / 27 + 1), H, 621, 21)
        self.bush(412, 158, 31)
        self.tree_left()
        self.drift(lambda x: 140 + 10 * math.sin(x / 70 + 1.1) + 3 * math.sin(x / 33), H, 631, 29)
        self.drift(lambda x: 172 + 12 * math.sin(x / 83 + 3.7) + 4 * math.sin(x / 37 + 2), H, 641, 38)
        self.drift(lambda x: 208 + 11 * math.sin(x / 77 + 0.6) + 4 * math.sin(x / 41 + 4), H, 651, 46)
        self.stones(); self.sparkle()
        for y in range(H):
            for x in range(W):
                self.s.px(x, y, self.g[y][x])
        return self.s

    def tree_left(self):
        self.branch(19, 162, -1.5, 100, 8, 3)
        for i, (x, y, a, n) in enumerate(((20, 92, -0.5, 66), (22, 80, -0.85, 60), (20, 70, -0.25, 74), (18, 62, -1.2, 52), (14, 84, -2.4, 40), (22, 98, -0.1, 52), (24, 58, -0.55, 62))):
            self.branch(x, y, a, n, 3.4, 40 + i * 3)

    def bush(self, cx, base, seed):
        r = random.Random(seed)
        for i in range(17):
            t = (i + 0.5) / 17 * 2 - 1
            self.branch(cx + t * 34, base + r.uniform(-4, 4), -math.pi / 2 + t * 0.62 + r.uniform(-0.14, 0.14), r.uniform(52, 92) * (1 - 0.3 * abs(t)), 2.4, seed + i * 5)


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    Snowfield().paint().save_png(os.path.join(here, "out", "hailstorm@4x.png"), scale=2)
