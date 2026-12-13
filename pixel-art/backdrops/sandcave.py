"""Cozy Cave, 480x240: a sandstone cave with sunny windows. Painted like Sunny Meadow (meadow.py), whose tools it uses.

Brief
- we sit inside, looking out: three round openings onto a bright red-rock valley, fat pillars between them
- all light comes through the openings: the rock around them glows yellow and orange, then falls off in steps
  to umber at the ceiling and the near walls; worn layers flow round every opening
- the floor is soft sand full of dents: each has a shaded far side and a lit near lip, small far away and
  bigger towards us. Calm enough in the middle for the beasts
- battles show only a tall strip in the middle (about x 189-291, y 37-240): the middle opening, the
  glowing rock round it and the sand sit there; the rival's beasts stand in the light, clear of the pillars

Painted by build.py (cave()); run this file alone for a quick look: python sandcave.py -> out/cave@4x.png
"""
import os, math
from meadow import Meadow, Sprite, mix, noise, fbm, clamp, h2, BAYER, W, H

HZ = 88                        # where the sand meets the light
SKY = ["#79bfe6", "#97d0ee", "#b7e0f4", "#d8eff9", "#f6fbfd"]
CLIFF = ["#a8574a", "#c4705a", "#dc8f74", "#ecb198", "#f7d3be", "#fdeee0"]
TREES = ["#3f7048", "#5a8f4c", "#82b058", "#b3d070"]
ROCK = ["#2f1a24", "#452530", "#5f3232", "#7f4434", "#a35c36", "#c67a3a", "#e39a42", "#f6bc56", "#fddb84", "#fff2bc"]
SAND = ["#6d4450", "#85555a", "#9f6a68", "#b88278", "#cf9c8a", "#e3b79f", "#f2d0b5", "#fce6cc", "#fff5df"]
# centre, half width, height, squareness
HOLES = [(78, 44, 50, 2.5), (247, 44, 44, 2.4), (388, 56, 57, 2.5)]


class SandCave(Meadow):
    def edge(self, x, y):
        """Rough distance to the nearest opening (negative: inside it), and which one."""
        best = (999, 0)
        for i, (cx, hw, hh, p) in enumerate(HOLES):
            wob = (fbm(x / 24, y / 24, 300 + i) - 0.5) * 11
            dx = abs(x - cx) / hw; dy = max(0, HZ - y) / hh
            f = (dx ** p + dy ** p) ** (1 / p)
            d = (f - 1) * (hw * 0.45 + hh * 0.55) + wob
            if d < best[0]:
                best = (d, i)
        return best

    def outside(self):
        for y in range(HZ + 6):
            for x in range(W):
                v = y / 62 + (0.34 if fbm(x / 26, y / 8, 12) > 0.6 else 0)
                c = self.step(SKY, v, x, y, 0.5)
                # two red-rock terraces with pale bands, then trees
                r1 = 52 + 9 * (fbm(x / 34, 0, 21) - 0.5) * 2 - 5 * math.sin(x / 40)
                r2 = 66 + 12 * (fbm(x / 22, 3, 22) - 0.5)
                r3 = 78 + 9 * (fbm(x / 9, 5, 23) - 0.5) + 4 * math.sin(x / 28 + 1)
                if y > r1:
                    c = mix(self.step(CLIFF, 0.5 + 0.34 * math.sin((y - r1) * 0.75 + 2 * fbm(x / 20, 0, 24)) + (fbm(x / 4, y / 9, 25) - 0.5) * 0.7), "#d9e4ee", 0.3)
                if y > r2:
                    c = self.step(CLIFF, 0.62 + 0.3 * math.sin((y - r2) * 0.9 + 3 * fbm(x / 24, 1, 26)) + (fbm(x / 3, y / 7, 27) - 0.5) * 0.8)
                if y > r3:
                    c = self.step(TREES, 0.55 - (y - r3) * 0.035 + (h2(x // 2, y // 2, 28) - 0.5) * 0.7)
                self.put(x, y, c)

    def foot(self, x):
        """Where the rock meets the sand: pillars bulge towards us."""
        d = max(0, self.edge(x, HZ)[0])
        return HZ + 17 * clamp(d / 22) ** 0.7 + 1.5 * math.sin(x / 7)

    def rock(self):
        self.feet = [self.foot(x) for x in range(W)]
        for x in range(W):
            for y in range(int(self.feet[x]) + 1):
                d, i = self.edge(x, y)
                if d < 0:
                    continue
                cx = HOLES[i][0]
                glow = 0.62 * math.exp(-d / 11) + 0.34 * math.exp(-d / 34)
                # worn layers: bands that run level on the walls and bend round the openings
                s = y * 0.62 + d * 0.55 + (fbm(x / 60, y / 34, 41) - 0.5) * 20
                band = math.sin(s * 0.62) * 0.07 + math.sin(s * 1.7 + 1) * 0.06 + (fbm(x / 30, s / 2.6, 42) - 0.5) * 0.3
                v = 0.16 + glow * 0.86 + band * (0.75 + 0.5 * glow)
                v -= 0.2 * clamp((34 - y) / 34) * (1 - glow)                      # the ceiling darkens over our heads
                v += 0.1 * clamp((y - HZ + 22) / 30)                              # light thrown up by the sand
                # small weathered holes
                gx, gy = x // 15, y // 12
                if h2(gx, gy, 43) > 0.6 and d > 5:
                    px = gx * 15 + 3 + 9 * h2(gx, gy, 44); py = gy * 12 + 3 + 6 * h2(gx, gy, 45); r = 1.4 + 2 * h2(gx, gy, 46)
                    q = math.hypot((x - px) / 1.25, y - py) / r
                    if q < 1:
                        v -= 0.24 * (1 - 0.6 * q) + (0.08 if y < py else -0.06)
                    elif q < 1.5 and y > py:
                        v += 0.1
                if d < 1.5:
                    v = 0.97                                                       # the burning edge
                self.put(x, y, self.step(ROCK, v))

    def dents(self, u, w):
        """Height of the sand: soft bowls that melt into each other, with rounded lips."""
        u += (noise(u * 0.8, w * 0.8, 61) - 0.5) * 1.1; w += (noise(u * 0.8 + 9, w * 0.8, 62) - 0.5) * 0.8
        iu, iw = math.floor(u), math.floor(w); t = 0
        for j in (-1, 0, 1, 2):
            for i in (-1, 0, 1, 2):
                a, b = iu + i, iw + j
                d2 = (u - a - 0.5 * h2(a, b, 63)) ** 2 + (w - b - 0.5 * h2(a, b, 64)) ** 2
                t += (0.55 + 0.45 * h2(a, b, 67)) * math.exp(-d2 * 5.5)
        return -t

    def sand(self):
        for x in range(W):
            for y in range(int(min(self.feet[x], HZ + 40)), H):
                if y <= self.feet[x] and self.edge(x, y)[0] >= 0:
                    continue
                t = clamp((y - HZ) / (H - HZ))
                z = 1 / (t + 0.2)                                                 # flat floor in perspective
                u = (x - 240) * z * 0.066 + 40; w = 40 - 13 * math.log(t + 0.2)
                # the light comes from the far side: what faces away from us there is lit
                e = 0.16
                slope = (self.dents(u, w - e) - self.dents(u, w + e)) / (2 * e)
                lean = (self.dents(u + e, w) - self.dents(u - e, w)) / (2 * e)
                middle = clamp((abs(x - 240) - 34) / 120)                         # calmer in the middle
                near = 9
                for cx, hw, hh, p in HOLES:
                    near = min(near, math.hypot((x - cx) / (hw * 1.15), max(0, y - HZ) / 38))
                v = 0.6 + 0.3 * math.exp(-near ** 1.4 * 0.8) - 0.15 * t - 0.16 * clamp((abs(x - 240) - 110) / 130)
                v += clamp(-slope * 0.34 + lean * 0.07, -0.34, 0.3) * (0.52 + 0.48 * middle) * clamp(0.25 + t * 4)
                v += (fbm(x / 60, y / 14, 68) - 0.5) * 0.22
                v += 0.1 if h2(x, y, 65) > 0.982 else -0.08 if h2(x, y, 66) < 0.014 else 0
                self.put(x, y, self.step(SAND, v, x, y, 0.3))
        # a soft shade where the pillars stand
        for x in range(W):
            f = int(self.feet[x])
            if self.edge(x, HZ)[0] > 3:
                for k in range(1, 5):
                    if f + k < H:
                        self.put(x, f + k, mix(self.g[f + k][x], "#7a4638", (0.5, 0.36, 0.24, 0.12)[k - 1]))

    def near_wall(self, side):
        """The dark walls right beside us frame the picture."""
        for y in range(H):
            reach = 18 + 34 * clamp((58 - y) / 58) ** 1.5 + 22 * clamp((y - 150) / 60) * (1 if side > 0 else 0.5) + (fbm(y / 22, side + 3, 71) - 0.5) * 22
            foot = 196 if side > 0 else 176
            reach *= clamp((foot + 14 - y) / 22) ** 0.5
            for k in range(int(reach)):
                x = W - 1 - k if side > 0 else k
                d = reach - k
                s = y * 0.8 + k * 0.35 + (fbm(x / 46, y / 40, 72) - 0.5) * 22
                v = 0.14 + 0.36 * math.exp(-d / 7) + math.sin(s * 0.6) * 0.06 + (fbm(x / 16, s / 2, 73) - 0.5) * 0.34
                self.put(x, y, self.step(ROCK, v))

    def paint(self):
        self.outside()
        self.rock()
        self.sand()
        self.near_wall(-1); self.near_wall(1)
        for y in range(H):
            for x in range(W):
                self.s.px(x, y, self.g[y][x])
        return self.s


if __name__ == "__main__":
    here = os.path.dirname(os.path.abspath(__file__))
    SandCave().paint().save_png(os.path.join(here, "out", "cave@4x.png"), scale=2)
