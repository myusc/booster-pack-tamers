"""Dry Desert, 480x240: saguaros in the low sun. Painted like Sunny Meadow (meadow.py), whose tools it uses.

Brief
- pale, dusty light: a milky sky, three mountain ranges fading into haze, a belt of scrub, then open sand
- the sun stands low at the back left: everything has a glowing rim on its left and throws a long blue-brown
  shadow towards the lower right; the big cactus's shadow crosses the sand
- the beasts stand on the sand: warm, light and calm in the middle; bushes live at the sides
- battles show only a tall strip in the middle (about x 189-291, y 37-240): one mid-size saguaro, the mountains
  and the shadow sit there; the giants are outside it

Painted by build.py (heatwave(), the battlefield's old name); run alone for a quick look: python desert.py -> out/heatwave@4x.png
"""
import os, math, random
from meadow import Meadow, Sprite, mix, noise, fbm, clamp, h2, BAYER, W, H

HZ = 80                        # where the plain begins
SKY = ["#8fc4cc", "#a3cfd2", "#b7d9d7", "#cbe2da", "#dde9dc", "#ebeedd", "#f5f0dc", "#fcf1d8"]
FAR = ["#93a9b4", "#a1b4bb", "#b0bfc1", "#bfcac7", "#ced5cc"]
MID = ["#7c8a96", "#8e989d", "#a1a6a5", "#b4b4ac", "#c8c2b2"]
NEAR = ["#80695f", "#9a7d6b", "#b39279", "#caa989", "#e0c19c"]
SAND = ["#b98559", "#cc9a69", "#dcae7a", "#e8bf8b", "#f1ce9d", "#f8dcb1", "#fde9c6"]
SHADE = "#7d5a62"
SCRUB = ["#6a5a44", "#87724f", "#a58c5c", "#c2a970", "#dcc78c"]
SAGE = ["#5e5a48", "#7d7757", "#9d956a", "#beb586", "#ded5a8", "#f6eecb"]
CACTUS = ["#2e4a3c", "#41644a", "#5b8153", "#7f9f5d", "#adc070", "#e6e69c"]
CHOLLA = ["#7a6a44", "#a8935a", "#d2c07c", "#f0e5ae", "#fffbe0"]
PINKS = ["#c2416a", "#f27a96", "#ffc0c6"]


class Desert(Meadow):
    def sky(self):
        for y in range(HZ + 6):
            for x in range(W):
                glow = 0.34 * math.exp(-math.hypot((x - 70) / 170, (y - 46) / 60) ** 2)
                self.put(x, y, self.step(SKY, 0.04 + 0.78 * (y / HZ) ** 0.9 + glow, x, y, 0.6))

    def range2(self, ridge, bottom, ramp, seed, haze):
        """Dry folded slopes: lit from the left, melting into dust at the foot."""
        tops = [ridge(x) + (fbm(x / 15, 0, seed) - 0.5) * 11 + (fbm(x / 4, 1, seed) - 0.5) * 2 for x in range(W)]
        for x in range(W):
            for y in range(max(0, round(tops[x])), bottom):
                d = y - tops[x]
                u = x - d * 0.75 + 5 * math.sin(d / 9 + x / 31)
                a = fbm(u / 8, y / 34, seed + 3) - fbm((u + 2.6) / 8, y / 34, seed + 3)
                v = 0.44 + a * 2.6 - (tops[min(W - 1, x + 3)] - tops[max(0, x - 3)]) * 0.03
                self.put(x, y, mix(self.step(ramp, v), "#f0dfc0", int(clamp(d / haze) ** 1.3 * 6) / 6 * 0.62))

    def tone(self, x, y):
        t = clamp((y - HZ) / (H - HZ)); k = 0.35 + t * 1.4
        v = 0.7 - 0.1 * t + (fbm((x - 240) / (46 * k), 6 * math.log(t + 0.17), 41) - 0.5) * 0.62
        return v - 0.1 * max(0, abs(x - 240) / 240 - 0.5)

    def sand(self):
        for y in range(HZ, H):
            t = (y - HZ) / (H - HZ)
            for x in range(W):
                v = self.tone(x, y)
                # wind ripples: short slanting lines, wider towards us
                k = 2.2 + 7 * t
                w = math.sin((y + 2.4 * math.sin(x / (17 + 30 * t)) + x * 0.06) / k * 6.28)
                v += 0.07 * w * clamp(fbm(x / 44, y / 12, 77) * 3 - 1.1)
                g = h2(x, y, 5)
                v += 0.13 if g > 0.965 else -0.15 if g < 0.03 else 0
                self.put(x, y, self.step(SAND, v, x, y, 0.4))
        for i in range(330):                         # pebbles with a lit left edge
            y = HZ + 10 + (H - HZ - 10) * self.r.random() ** 0.8; x = self.r.randrange(W); t = (y - HZ) / (H - HZ)
            self.put(x, y, SAND[6]); self.put(x + 1, y, SAND[0])
            if t > 0.5 and self.r.random() < 0.4:
                self.put(x + 1, y - 1, SAND[5]); self.put(x + 2, y, "#8d6450"); self.put(x + 3, y, SAND[1])

    def shade(self, x, y, k=0.5):
        x, y = int(x), int(y)
        if 0 <= x < W and HZ < y < H and (x, y) not in self.dark:
            self.dark.add((x, y)); self.put(x, y, mix(self.g[y][x], SHADE, k))

    def shadow_blob(self, x, y, rx, ry, seed=0):
        for yy in range(int(y - ry), int(y + ry) + 1):
            for xx in range(int(x - rx), int(x + rx) + 1):
                if ((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 < 1 - 0.4 * h2(xx, yy, seed):
                    self.shade(xx, yy, 0.46)

    def scrub(self):
        """The belt of dry brush at the foot of the mountains."""
        for row in range(6):
            y = HZ - 1 + row * 2.3
            for i in range(int(150 - row * 16)):
                x = self.r.randrange(-4, W + 4); s = (1.6 + row * 0.5) * self.r.uniform(0.7, 1.3)
                if row > 2 and abs(x - 240) < 60 and self.r.random() < 0.55:
                    continue
                self.heap([(x, y - s * 0.4, s), (x + s, y - s * 0.2, s * 0.7)], SCRUB if self.r.random() < 0.7 else SAGE, rough=0.5, seed=row * 200 + i, floor=round(y + 1), lift=0.12 - 0.02 * row)

    def bush(self, x, y, s, seed, ramp=SAGE):
        """A dry bush: fine twigs fanning out, dark at the heart, glowing at the sunny rim."""
        r = random.Random(seed)
        self.shadow_blob(x + s * 0.6, y + s * 0.06, s * 1.4, max(1.5, s * 0.26), seed)
        self.heap([(x + r.uniform(-0.55, 0.55) * s, y - r.uniform(0.2, 0.55) * s, s * r.uniform(0.3, 0.46)) for _ in range(9)], ramp[:4], rough=0.5, seed=seed, floor=round(y), gain=0.8, lift=-0.14)
        for i in range(int(16 + s * 5.5)):
            a = r.uniform(-math.pi * 1.02, 0.02); L = s * r.uniform(0.62, 1.02) * (1 - 0.25 * abs(math.sin(a)))
            bx = x + r.uniform(-0.3, 0.3) * s; by = y - r.uniform(0, 0.16) * s
            for k in range(int(L * 0.35), int(L) + 1):
                f = k / L
                px = bx + math.cos(a) * k; py = by + math.sin(a) * k - 0.06 * k * f
                if py <= y:
                    self.put(px, py, self.step(ramp, 0.2 + 0.5 * f - 0.26 * math.cos(a) * f - 0.14 * math.sin(a) + r.uniform(-0.12, 0.12)))
            if r.random() < 0.6 and s > 6:
                self.put(bx + math.cos(a) * L, min(y, by + math.sin(a) * L - 0.06 * L), ramp[5 if math.cos(a) < 0.3 else 4])

    def cholla(self, x, y, s, seed):
        """A teddy-bear cactus: a dark foot and pale fuzzy arms."""
        r = random.Random(seed)
        self.shadow_blob(x + s * 0.8, y, s * 1.1, max(1.4, s * 0.2), seed)
        for k in range(int(s * 0.8)):
            for xx in range(-1, max(1, int(s / 9)) + 1):
                self.put(x + xx, y - k, "#5c4636" if xx else "#80644a")
        for i in range(13):
            a = -math.pi / 2 + r.uniform(-1.45, 1.45); d = s * r.uniform(0.35, 0.75)
            bx, by = x + math.cos(a) * d, y - s * 0.55 + math.sin(a) * d * 0.8
            self.heap([(bx, by, s * 0.17), (bx + math.cos(a) * s * 0.16, by - s * 0.13, s * 0.15)], CHOLLA, rough=0.4, seed=seed + i, lift=0.12)

    def saguaro(self, x, base, h, seed, arms, flowers=True):
        """Ribbed column with arms (side, height where it leaves, reach, length), and its long shadow."""
        w = max(2.2, h * 0.062)
        parts = [([(x, base), (x, base - h)], w)]
        for side, at, reach, up in arms:
            y0 = base - h * at; xe = x + side * (w + h * reach)
            pts = [(x, y0)]
            for i in range(1, 7):                    # the elbow
                a = i / 6 * math.pi / 2
                pts.append((x + side * (w + h * reach) * math.sin(a), y0 - h * reach * 0.75 * (1 - math.cos(a))))
            pts.append((xe, y0 - h * up)); parts.append((pts, w * 0.74))
        # the shadow: the same shape laid down towards the lower right
        for pts, ww in parts:
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                n = int(max(abs(bx - ax), abs(by - ay)) * 2) + 1
                for i in range(n + 1):
                    px = ax + (bx - ax) * i / n; up = base - (ay + (by - ay) * i / n)
                    sx = x + (px - x) * 1.75 + up * 0.62; sy = base + up * 0.52
                    for d in range(int(-ww), int(ww) + 1):
                        self.shade(sx + d, sy, 0.42); self.shade(sx + d, sy + 1, 0.42)
        for pts, ww in parts[1:] + parts[:1]:
            cover = {}
            for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                n = int(math.hypot(bx - ax, by - ay) * 2) + 1
                nx, ny = -(by - ay), bx - ax; L = math.hypot(nx, ny); nx, ny = nx / L, ny / L
                if nx < 0 or (nx == 0 and ny > 0): nx, ny = -nx, -ny
                for i in range(n + 1):
                    cx, cy = ax + (bx - ax) * i / n, ay + (by - ay) * i / n
                    for j in range(int(-ww * 2), int(ww * 2) + 1):
                        cover[(round(cx + nx * j / 2), round(cy + ny * j / 2))] = j / 2 / ww
            ex, ey = pts[-1]                          # the round tip
            for yy in range(int(ey - ww) - 1, int(ey) + 1):
                for xx in range(int(ex - ww) - 1, int(ex + ww) + 2):
                    if ((xx - ex) / (ww + 0.3)) ** 2 + ((yy - ey) / (ww + 0.3)) ** 2 < 1:
                        cover.setdefault((xx, yy), (xx - ex) / ww)
            ribs = max(2, round(ww * 0.9))
            for (xx, yy), u in cover.items():
                v = 0.6 - 0.46 * u + 0.15 * math.cos(u * ribs * math.pi) + (h2(xx, yy // 2, seed) - 0.5) * 0.12
                if u < -0.78: v = 0.97
                self.put(xx, yy, self.step(CACTUS, v))
                if h > 60 and h2(xx, yy, seed + 2) > 0.955: self.put(xx, yy, CACTUS[5])          # spines
            if flowers and ww > 2:
                for dx, k in ((-ww * 0.6, 1), (0, 2), (ww * 0.6, 0)):
                    self.put(ex + dx, ey - ww, PINKS[k]); self.put(ex + dx, ey - ww - 1, PINKS[min(2, k + 1)])

    def grass(self):
        for i in range(150):
            y = HZ + 24 + (H - HZ - 24) * self.r.random(); x = self.r.randrange(W); t = (y - HZ) / (H - HZ)
            if abs(x - 240) < 70 and self.r.random() < 0.72:
                continue
            for j in range(3 + int(3 * t)):
                lean = self.r.uniform(-0.7, 0.7); L = 2 + 5 * t * self.r.random()
                for k in range(int(L) + 1):
                    self.put(x + lean * k, y - k, SAGE[min(5, 2 + int(3 * k / (L + 1)) + (lean < 0))])
            self.shade(x + 1, y + 1); self.shade(x + 2, y + 1)

    def paint(self):
        self.dark = set()
        self.sky()
        self.range2(lambda x: 50 + 9 * math.sin(x / 63 + 0.6) + 4 * math.sin(x / 23), HZ + 4, FAR, 101, 40)
        self.range2(lambda x: 64 + 5 * math.sin(x / 41 + 2) - clamp((x - 250) / 230) * 24, HZ + 4, MID, 131, 36)
        self.range2(lambda x: 79 - clamp((x - 318) / 162) ** 0.8 * 27 - clamp((86 - x) / 86) * 14, HZ + 4, NEAR, 161, 46)
        self.sand()
        self.scrub()
        self.saguaro(318, 92, 24, 3, [(1, 0.4, 0.1, 0.34)], False)
        self.saguaro(64, 93, 27, 4, [(-1, 0.45, 0.1, 0.3), (1, 0.36, 0.1, 0.36)], False)
        self.saguaro(250, 90, 15, 5, [(-1, 0.4, 0.12, 0.3)], False)
        for x, y, s, sd in ((28, 99, 9, 1), (101, 98, 8, 2), (168, 97, 7, 3), (292, 98, 7, 4), (344, 100, 9, 5), (436, 101, 10, 6), (470, 99, 8, 7), (228, 96, 5, 8)):
            self.bush(x, y, s, sd, SAGE if sd % 2 else SCRUB + ["#f0dfa8"])
        for x, y, s, sd in ((146, 101, 12, 1), (308, 101, 10, 3), (270, 97, 7, 5), (460, 108, 15, 7), (20, 111, 14, 9)):
            self.cholla(x, y, s, sd)
        self.saguaro(202, 96, 47, 6, [(-1, 0.42, 0.1, 0.3), (1, 0.5, 0.1, 0.34)])
        self.saguaro(392, 121, 92, 7, [(-1, 0.4, 0.09, 0.32), (1, 0.48, 0.09, 0.34)])
        self.bush(352, 121, 14, 21); self.bush(424, 126, 17, 22); self.bush(60, 124, 16, 23); self.bush(160, 123, 10, 24)
        self.saguaro(106, 146, 138, 8, [(-1, 0.44, 0.085, 0.3), (1, 0.52, 0.085, 0.36)])
        self.bush(80, 152, 20, 31); self.bush(140, 154, 18, 32); self.cholla(40, 160, 24, 33)
        self.bush(322, 158, 15, 34); self.cholla(448, 166, 27, 35); self.bush(398, 170, 24, 36)
        self.grass()
        self.bush(14, 206, 34, 41); self.bush(455, 222, 40, 42); self.bush(346, 214, 18, 43); self.bush(108, 226, 20, 44)
        for y in range(H):
            for x in range(W):
                self.s.px(x, y, self.g[y][x])
        return self.s


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    Desert().paint().save_png(os.path.join(here, "out", "heatwave@4x.png"), scale=2)
