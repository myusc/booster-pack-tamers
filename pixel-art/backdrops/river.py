"""River Rocks, 480x240: a quiet river at dawn. Painted like Sunny Meadow (meadow.py), whose tools it uses.

Brief
- a dark autumn wood behind white mist, still teal water, smooth boulders, and one warm streak where a golden
  tree mirrors in the river: the only strong colour, everything else is cool
- light from above and behind: rocks have a pale top and a dark foot, and stand on their own mirror image
- the beasts stand on flat stones (drawn by patches.js), so the water in the middle stays calm and mid-toned:
  dark and pale beasts must both stand out
- battles show only a tall strip in the middle (about x 189-291, y 37-240): the golden tree, the mist,
  the streak and a few small stones; the big boulders are at the sides

Painted by build.py (hush(), the battlefield's old name); run this file alone for a quick look: python river.py -> out/hush@4x.png
"""
import os, math, random
from meadow import Meadow, Sprite, mix, noise, fbm, clamp, h2, BAYER, W, H

HZ = 80                        # the far bank
GLOW = 238                     # the golden tree and its streak

DUSK = ["#22424f", "#2a4f5c", "#33606b", "#417480", "#568b94"]
WOODS = ["#142c36", "#1b3a42", "#24494c", "#335d58", "#4a7466"]
WOODS_FAR = ["#2a4f5b", "#315a64", "#3b6870", "#487a7f", "#5a8d90"]
GOLD = ["#6a4a26", "#99681f", "#cc9224", "#eebc3c", "#fbe07a"]
TRUNK = ["#1a2c34", "#5c7478", "#b4c8c4"]
WATER = ["#24505c", "#2b5d68", "#346b74", "#3f7a81", "#4c8a90", "#5d9ca1", "#74b0b4", "#93c6c8", "#bcdfdf"]
MIST = "#cfe8ea"
FIRE = ["#c05a28", "#e87830", "#ff9638", "#ffb24e", "#ffd07e"]
ROCK = ["#18262f", "#26383f", "#394d52", "#526869", "#728784", "#9aaba3", "#c4cfc2"]
WARM = ["#1e2428", "#33373a", "#4d4e4b", "#6b675c", "#8d8674", "#b0a78f", "#d2cab0"]
MOSS = ["#3a5a3c", "#5a7c48", "#86a45c"]


class River(Meadow):
    def wood(self):
        for y in range(HZ + 2):
            for x in range(W):
                v = 0.2 + 0.75 * (y / HZ) + (fbm(x / 60, y / 26, 3) - 0.5) * 0.9
                self.put(x, y, self.step(DUSK, v, x, y, 0.5))
        self.trunks(22, WOODS_FAR, 41, 1)
        self.forest(lambda x: HZ - 8 + 3 * math.sin(x / 30), 15, WOODS_FAR, 51, gap=0.2)
        self.trunks(16, WOODS, 42, 2)
        self.forest(lambda x: HZ - 1, 12, WOODS, 61, gap=0.42)
        # Autumn birches
        for x, s, sd in ((30, 30, 5), (112, 22, 6), (160, 26, 7), (GLOW, 34, 8), (278, 22, 9), (352, 25, 10), (438, 34, 11)):
            self.birch(x, HZ - 1, s, sd)

    def trunks(self, n, ramp, seed, w):
        """Tall firs whose tops leave the picture."""
        r = random.Random(seed)
        for i in range(n):
            x = (i + r.uniform(0.1, 0.9)) * W / n; top = r.uniform(-50, 26)
            for y in range(max(0, int(top)), HZ):
                d = y - top; half = d * 0.13 * (0.62 + 0.38 * ((d % 9) / 9)) + 0.6
                for xx in range(round(x - half), round(x + half) + 1):
                    if h2(xx, y, seed) > 0.12:
                        self.put(xx, y, self.step(ramp, 0.42 - 0.3 * (xx - x) / max(1, half) - 0.1 * ((d % 9) > 6)))

    def birch(self, x, base, size, seed):
        r = random.Random(seed)
        for k in range(int(size * 1.55)):
            xx = x + round(math.sin(k / 15 + seed) * 1.2)
            self.put(xx, base - k, TRUNK[2] if h2(x, k, seed) > 0.22 else TRUNK[1]); self.put(xx + 1, base - k, TRUNK[1 if h2(x, k, 3) > 0.4 else 0])
        for i in range(17):                          # loose puffs of leaves, dark wood showing between them
            t = i / 17
            a = r.uniform(-1, 1); y = base - size * (0.5 + 1.15 * t)
            bx = x + a * size * 0.42 * math.sin(math.pi * (0.22 + 0.74 * t)); br = size * r.uniform(0.07, 0.15)
            self.heap([(bx, y, br), (bx + br, y + br * 0.5, br * 0.7), (bx - br, y + br * 0.4, br * 0.75)], GOLD, rough=0.55, seed=seed * 31 + i, gain=1.05, lift=0.04)

    def water(self):
        for y in range(HZ, H):
            t = (y - HZ) / (H - HZ)
            for x in range(W):
                # long flat ripples: noise squeezed flat, closer together in the distance
                k = 0.3 + t
                rip = fbm(x / (70 * k) + 3, y / (3.2 * k + 1.2), 21) - 0.5
                v = 0.8 - 0.5 * t ** 0.55 + rip * (0.16 + 0.16 * t)
                v -= 0.2 * (fbm(x / 26, 1.5 + t * 0.6, 71) - 0.44) * clamp(1.5 - t * 1.6) * 1.9       # the wood, mirrored
                v -= 0.1 * clamp((abs(x - 240) - 120) / 120) * t
                self.put(x, y, self.step(WATER, v, x, y, 0.5))

    def streak(self, cx, top, bottom, wide, seed, power):
        """Golden light on the water: level dashes, dense at its heart."""
        for y in range(top, bottom):
            t = (y - top) / (bottom - top); half = wide * (0.55 + 0.75 * t)
            fade = clamp(t * 5) * clamp((1 - t) * 2.2) * power
            for x in range(int(cx - half * 1.6), int(cx + half * 1.6) + 1):
                d = abs(x + 0.5 - cx - 3 * math.sin(y / 11)) / half
                v = (1 - d) * 0.9 + (fbm(x / 10, y / 1.7, seed) - 0.5) * 1.7
                v *= fade
                if 0 <= x < W and v > 0.2:
                    q = int(clamp(0.16 + v * 0.78, 0, 0.84) * 6 + BAYER[y % 4][x % 4] / 16 * 0.9) / 6
                    self.put(x, y, mix(self.g[y][x], self.step(FIRE, v * 1.05), min(1, q)))

    def mist(self):
        """White breath over the far bank, thick on the water and torn at the top."""
        for y in range(HZ - 40, HZ + 46):
            for x in range(W):
                d = y - HZ
                wisp = fbm(x / 58, y / 13 + x / 300, 91)
                a = math.exp(-(d / (13 + 10 * wisp)) ** 2) * 0.9 if d < 0 else math.exp(-d / 13) * 0.9
                a += (wisp - 0.52) * 1.0 * math.exp(-((d + 8) / 24) ** 2)
                q = int(clamp(a, 0, 0.93) * 9 + BAYER[y % 4][x % 4] / 16) / 9
                if q > 0:
                    self.put(x, y, mix(self.g[y][x], MIST, min(0.93, q)))

    def rock(self, cx, base, w, h, seed, ramp=ROCK, flat=2.4, moss=0.0):
        """A river boulder, its mirror image and the line where it meets the water."""
        half = w / 2; top = {}
        for x in range(round(cx - half), round(cx + half) + 1):
            t = (x - cx) / half
            body = max(0.0, 1 - abs(t + 0.14 * math.sin(seed)) ** flat) ** 0.62 if abs(t + 0.14 * math.sin(seed)) < 1 else 0
            top[x] = h * body * (0.8 + 0.42 * fbm(x / (w * 0.2 + 2), seed, seed))
        # mirror image first, squeezed and cut by ripples
        for x, hh in top.items():
            for k in range(1, int(hh * 0.62) + 2):
                xx = x + round(1.6 * math.sin((base + k) * 1.3 + seed) * clamp(k / 6))
                y = base + k
                if 0 <= xx < W and 0 <= y < H and h2(xx // 7, y, seed) > 0.1 + 0.6 * (k / (hh * 0.62 + 1)) ** 2:
                    self.put(xx, y, mix(self.g[y][xx], ramp[0], 0.72 if k < hh * 0.3 else 0.5))
        for x, hh in top.items():
            for k in range(int(hh) + 1):
                y = base - k
                up = k / max(1, h); t = (x - cx) / half
                # planes: cells of noise tilt the surface, so it reads as stone and not as a ball
                u, v_ = x / (w * 0.16 + 3), y / (h * 0.3 + 2)
                tilt = fbm(u, v_, seed + 5) - fbm(u + 0.35, v_ + 0.5, seed + 5)
                v = 0.14 + 0.5 * up + tilt * 1.5 - 0.16 * t + (fbm(x / 3, y / 2.4, seed + 9) - 0.5) * 0.3
                rim = hh - k
                if rim < 2.2 and hh > 2:
                    v += 0.26                                      # light on the upper edge
                if k < 2:
                    v = 0.04
                c = self.step(ramp, v)
                g = h2(x, y, seed + 3)
                if g > 0.965 and k > 3:
                    c = ramp[min(6, ramp.index(c) + 2)]            # lichen specks
                if moss and rim < h * 0.3 and k > 4 and fbm(x / 6, y / 4, seed + 13) > 0.62 - moss * 0.14:
                    c = self.step(MOSS, 0.2 + v * 0.9)
                self.put(x, y, c)
        # waterline: a thin light ring, broken
        for x in range(round(cx - half) - 3, round(cx + half) + 4):
            if 0 <= x < W and base + 1 < H and h2(x // 4, base, seed) > 0.34:
                self.put(x, base + 1, mix(self.g[base + 1][x], "#b9dcdc", 0.6))

    def leaves(self):
        for i in range(26):
            y = self.r.randrange(HZ + 34, H); x = self.r.randrange(W)
            c = self.r.choice(GOLD[2:4] + FIRE[1:3])
            self.put(x, y, c); self.put(x + 1, y, c)
            if y > 160:
                self.put(x, y - 1, GOLD[4]); self.put(x + 1, y + 1, WATER[0]); self.put(x, y + 1, WATER[0])

    def paint(self):
        self.wood()
        self.water()
        self.streak(GLOW + 4, HZ + 6, 226, 17, 33, 0.86)
        self.streak(436, HZ + 12, 150, 11, 34, 0.5)
        self.streak(158, HZ + 12, 146, 8, 35, 0.4)
        self.mist()
        # Boulders, back to front
        self.rock(334, 112, 104, 13, 4, ROCK, 3.0)
        self.rock(112, 124, 44, 12, 6, ROCK, 2.6)
        self.rock(203, 109, 22, 6, 5, ROCK); self.rock(216, 112, 9, 3, 7, WARM)
        self.rock(24, 148, 92, 46, 9, ROCK, 2.6, 0.5)
        self.rock(446, 150, 84, 30, 12, ROCK, 2.8, 0.4)
        self.rock(399, 162, 92, 25, 15, WARM, 3.0)
        self.rock(110, 157, 64, 13, 18, ROCK, 2.8)
        self.rock(153, 161, 22, 7, 20, WARM); self.rock(174, 163, 12, 4, 21, ROCK)
        self.rock(283, 150, 12, 4, 22, ROCK); self.rock(296, 153, 18, 6, 23, WARM)
        self.rock(46, 196, 138, 62, 27, ROCK, 2.5, 0.7)
        self.rock(134, 206, 86, 32, 30, WARM, 2.7)
        self.rock(277, 187, 30, 12, 31, ROCK, 2.6, 0.4); self.rock(262, 191, 13, 5, 32, WARM); self.rock(281, 211, 16, 5, 29, WARM)
        self.rock(352, 203, 46, 14, 33, ROCK); self.rock(384, 208, 26, 9, 34, WARM)
        self.rock(438, 232, 110, 42, 36, ROCK, 2.6, 0.6)
        self.rock(10, 232, 78, 34, 39, WARM, 2.6)
        self.rock(82, 236, 88, 24, 42, ROCK, 2.8)
        self.rock(160, 226, 34, 13, 45, WARM); self.rock(191, 231, 24, 8, 46, ROCK)
        self.rock(330, 237, 60, 14, 48, WARM, 2.8)
        self.leaves()
        for y in range(H):
            for x in range(W):
                self.s.px(x, y, self.g[y][x])
        return self.s


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    River().paint().save_png(os.path.join(here, "out", "hush@4x.png"), scale=2)
