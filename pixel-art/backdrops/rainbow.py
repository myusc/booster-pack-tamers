"""Rainbow Beach, 480x240: a rainbow after the rain and its mirror image. Painted like Sunny Meadow (meadow.py).

Brief
- a big rainbow over a calm bay; the wet shore mirrors it, so arc and reflection make one ring of colour
- light from the low left: clouds have cream tops and slate-blue bellies; the sky under the rain cloud is dark,
  which makes the rainbow glow
- pale beach and a dune with low trees at the left, blue hills at the right
- the beasts stand on the mirror: it stays soft (flattened clouds, thin ripples), the ring is see-through
- battles show only a tall strip in the middle (about x 189-291, y 37-240): the left leg of the rainbow rises
  there and its reflection sweeps under both teams

Painted by build.py (rainbow()); run this file alone for a quick look: python rainbow.py -> out/rainbow@4x.png
"""
import os, math
from meadow import Meadow, Sprite, mix, noise, fbm, clamp, h2, BAYER, W, H

HZ = 82
ARC = (300, 100, 68, 13)       # centre x, half width, height, thickness
BLUE = ["#2c62a8", "#3b78bd", "#4d90d0", "#66a9de", "#86c1ea", "#aad8f2", "#cfebf7"]
CLOUD = ["#56729f", "#6b87b0", "#86a1c3", "#a5bad3", "#bccbdc", "#dfe3e4", "#f6eeda", "#fffaea"]
BOW = ["#ff6a6a", "#ff9a4a", "#ffd84e", "#8ede6c", "#4fc6e8", "#5a86f0", "#a274e8"]
SEA = ["#2f5f96", "#3d74a8", "#5490bd", "#7ab0d2", "#b4d6e6"]
HILL = ["#3d5c86", "#4b6c94", "#5f80a5", "#7c9ab8"]
TREE = ["#25402e", "#375c36", "#527c40", "#7aa050", "#acc46c"]
BEACH = ["#b99c80", "#cfb394", "#e2cbab", "#f0dfc2", "#faf0da", "#fffaf0"]


class RainbowBeach(Meadow):
    def dense(self, x, y):
        """How much cloud: long banks, flatter towards the horizon."""
        k = 1 + clamp(y / HZ) * 1.5
        return fbm(x / (62 - 18 * clamp(y / HZ)), y * k / 27 + 3, 12, 5)

    glow = 1.0                     # strength of the bow: less in the water

    def sky_at(self, x, y):
        c = self.step(BLUE, 0.16 + 0.8 * clamp((y + 40) / (HZ + 40)) ** 1.6, x, y, 0.5)
        # rain cloud: heavy at the upper middle and right, broken towards the sun
        heavy = 0.13 * math.exp(-((x - 370) / 120) ** 2 - ((y - 18) / 50) ** 2) - 0.05 * math.exp(-((x - 225) / 70) ** 2) - 0.1 * clamp((y - 56) / 24)
        d = self.dense(x, y) + heavy - 0.5
        if d > 0:
            lit = (self.dense(x, y) - self.dense(x - 4, y - 5)) * 5.2          # the side that looks at the sun
            v = 0.54 + lit * 0.85 - 0.8 * clamp(d * 1.5) + 0.2 * math.exp(-((x - 90) / 130) ** 2) - heavy * 0.7
            if d < 0.03:
                v = max(v, 0.62)
            c = self.step(CLOUD, v, x, y, 0.35)
        return self.bow(c, x, y)

    def bow(self, c, x, y):
        cx, rx, ry, th = ARC
        dx, dy = x + 0.5 - cx, HZ - y
        if dy < 0:
            return c
        r = math.hypot(dx / rx, dy / ry)
        s = math.hypot(dx / rx ** 2, dy / ry ** 2) / max(r, 0.01)                # turns the ellipse's r into pixels
        d = (1 - r) / max(s, 1e-6)
        if 0 <= d < th:
            k = int(d / th * 7)
            a = 0.8 if 0.8 < d < th - 0.8 else 0.5
            return mix(c, BOW[k], a * self.glow * (0.82 + 0.18 * clamp(dy / 30)))
        if th <= d < th + 40:
            return mix(c, "#fff4dc", int((1 - (d - th) / 40) * 4 + BAYER[int(y) % 4][int(x) % 4] / 16) / 4 * 0.16)   # it is lighter inside
        return c

    def shore(self, y):
        """x where the beach ends and the mirror begins."""
        t = clamp((y - HZ) / (H - HZ))
        return 236 - 330 * t ** 0.62 + 7 * math.sin(y / 9) * t ** 0.3 + (fbm(y / 13, 1, 51) - 0.5) * 22 * clamp(t * 6)

    def paint(self):
        for y in range(HZ):
            for x in range(W):
                self.put(x, y, self.sky_at(x, y))
        # hills across the bay, in the rain's haze
        for x in range(W):
            top = HZ - 2 - 11 * math.exp(-((x - 372) / 30) ** 2) - 8 * math.exp(-((x - 322) / 22) ** 2) - 7 * math.exp(-((x - 432) / 34) ** 2) - 2.5 * noise(x / 6, 0, 31)
            top = HZ - (HZ - top) * clamp((x - 258) / 40)
            if x > 262:
                for y in range(int(top), HZ):
                    c = self.step(HILL, 0.3 + 0.5 * noise((x + y) / 5, y / 5, 32) + (0.25 if y == int(top) else 0))
                    self.put(x, y, self.bow(c, x, y))
        self.water()
        self.glow = 1.0
        self.beach()
        self.dune()
        self.ripples()
        for y in range(H):
            for x in range(W):
                self.s.px(x, y, self.g[y][x])
        return self.s

    def water(self):
        for y in range(HZ, H):
            t = (y - HZ) / (H - HZ)
            for x in range(W):
                # the mirror: the sky turned over, shaken a little by flat ripples
                a = 0.6 + 5 * t
                sway = (fbm(x / (26 + 60 * t), y / (1.6 + 3 * t), 41) - 0.5)
                sx = x + sway * a * 3.2; sy = HZ - 1 - (y - HZ) * 0.94 - sway * a * 2.4
                # the bow fades and frays the further its image reaches towards us
                self.glow = (0.98 - 0.4 * clamp(t * 2)) * (1 if fbm(x / 15, y / 1.3, 43) < 0.6 - 0.1 * clamp(t * 3) else 0.45)
                c = self.sky_at(int(sx), int(sy))
                c = mix(c, "#5fb4dc", 0.34 + 0.1 * t)
                if t < 0.05:
                    c = mix(c, SEA[4], 0.5 - 9 * t if h2(x // 9, y, 42) > 0.35 else 0.15)       # bright line of the far water
                # thin wet sand shines through near us
                wet = clamp((t - 0.5) * 1.6) * 0.36
                if wet:
                    c = mix(c, "#d9c9a8", int(wet * 10 + BAYER[y % 4][x % 4] / 16) / 10)
                self.put(x, y, c)

    def beach(self):
        for y in range(HZ - 3, H):
            e = self.shore(max(y, HZ)) if y >= HZ else 236 - (HZ - y) * 30
            t = clamp((y - HZ) / (H - HZ))
            for x in range(0, int(e) + 1):
                d = e - x; band = 5 + 60 * t
                v = 0.72 + (fbm(x / 34, y / 5, 52) - 0.5) * 0.5 - 0.16 * t
                v += 0.1 if h2(x, y, 53) > 0.97 else -0.12 if h2(x, y, 54) < 0.02 else 0
                c = self.step(BEACH, v, x, y, 0.4)
                if d < band:                                  # wet sand: darker, mirrors a little
                    q = int((1 - d / band) * 5 + BAYER[y % 4][x % 4] / 16) / 5
                    c = mix(mix(c, "#a08878", 0.5 * min(1, q + 0.3)), self.g[y][x], 0.72 * q)
                self.put(x, y, c)
            # lace of foam where the last wave stopped
            if y > HZ + 2 and h2(0, y, 55) > 0.12:
                for k in range(1 + int(3 * t) + (h2(1, y, 56) > 0.5)):
                    self.put(e + k, y, "#fffdf4" if h2(k, y, 57) > 0.25 else "#d8e6ee")

    def dune(self):
        base = lambda x: HZ + 1 + 9 * clamp((150 - x) / 150) ** 1.3
        for x in range(0, 226):
            top = HZ - 2 - 11 * clamp((215 - x) / 215) ** 0.8 + 1.5 * math.sin(x / 9)
            for y in range(int(top), int(base(x)) + 1):
                v = 0.75 + (fbm((x + y) / 12, y / 4, 61) - 0.5) * 0.6 - 0.018 * (y - top)
                self.put(x, y, self.step(BEACH, v))
        self.forest(lambda x: HZ - 1 - 10 * clamp((215 - x) / 215) ** 0.8, 5, [mix(c, "#7c9ab8", 0.22) for c in TREE], 62, x0=96, x1=232, gap=0.28)
        self.forest(lambda x: HZ - 2 - 11 * clamp((215 - x) / 215) ** 0.8, 8, TREE, 63, x0=0, x1=150, gap=0.3)
        for i, (x, s) in enumerate(((14, 25), (46, 30), (84, 22), (118, 15))):
            self.tree(x, round(HZ - 4 - 11 * clamp((215 - x) / 215) ** 0.8), s, 70 + i)
        # dune grass on the slope
        for i in range(150):
            x = self.r.randrange(0, 170); y = base(x) - self.r.random() * 10 * clamp((200 - x) / 200)
            for k in range(self.r.randrange(2, 5)):
                self.put(x + (k > 1), y - k, TREE[min(4, 2 + k // 1)])

    def ripples(self):
        """Short level glints, longer towards us."""
        for i in range(250):
            y = HZ + 4 + int((H - HZ - 4) * self.r.random() ** 1.2); t = (y - HZ) / (H - HZ)
            x = self.r.randrange(W); n = int(3 + 15 * t * self.r.random() + 4 * self.r.random())
            if x < self.shore(y) + 8 + 10 * t:
                continue
            light = self.r.random() < 0.6
            for k in range(n):
                if 0 <= x + k < W:
                    yy = y + round(0.8 * math.sin((x + k) / 8 + i))
                    if yy < H:
                        self.put(x + k, yy, mix(self.g[yy][x + k], "#ffffff" if light else SEA[0], 0.4 if 0 < k < n - 1 else 0.2))


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    RainbowBeach().paint().save_png(os.path.join(here, "out", "rainbow@4x.png"), scale=2)
