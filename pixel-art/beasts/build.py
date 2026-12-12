"""Booster Pack Tamers — the 48 beast cards, repainted at 32x32 (game size).

Shapes come from the card designs in src/shared/art/monsters.js (the recipes players know);
this script repaints them in the same style as the redrawn Tamers (pixel-art/tamers):
- every material gets a hue-shifted 5-step ramp (pixelstudio.ramp)
- cel shading by the shifted-shape rule, light from the top-left: a shadow band on the
  bottom-right of each form, a highlight band on its top-left (never all round = no pillow)
- big round forms get a 2px shadow and a specular glint
- selective outline: each edge pixel takes the darkest shade of the material it touches,
  pushed toward plum ink; lit-side (top/left) outline is one step lighter
- eyes, mouths, sparkles (flat keys) stay flat; legendary sparkles keep key 'p'
- per-beast touch-ups in TOUCH (colour tweaks + extra pixels) for the ones that read muddy

Run:  python build.py   ->  out/<id>.png, out/<id>@8x.png, sheet.png, src/shared/art/beasts.js
"""
import sys, os, json, subprocess
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parents[2] / ".claude/skills/pixel-art-studio/scripts"))
from pixelstudio import Sprite, ramp, mix, hex2rgba

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
INK = "#2a1a35"
N = 32
FLAT = set("ewkmnoipz")       # eyes, white, mouth, fangs, flat details, iris, sparkle
NO_OUTLINE = set("pz")

# ---------- per-beast touch-ups ----------
# pal: override recipe colours (key -> hex) before ramps are built
# hue/dark/light: ramp shaping per key
TOUCH = {
    # muddy dark-brown trio -> warmer, more separated browns + brighter collar
    "cerberus-pup": {"pal": {"b": "#7a5444", "g": "#a8805e", "d": "#4a2e26", "c": "#f0d4b0", "a": "#d8403a"}},
    "nightmare-pony": {"pal": {"b": "#3e2f63"}},
    "basil-lisk": {"pal": {"b": "#4fae5c"}},
    "hydra-hatchling": {"pal": {"b": "#3fae96"}},
    "midnight-kitty": {"pal": {"b": "#33304e"}},
    "gloom-toad": {"pal": {"b": "#5b7e84"}},
}


def dump_recipes():
    """Draw each card's recipe into a key grid (bypasses any baked sprites)."""
    js = r"""
import { Pix, BASE_PALETTE } from './src/shared/art/pixel.js';
import { MONSTERS } from './src/shared/art/monsters.js';
import { CARDS } from './src/shared/data/cards.js';
const out = {};
for (const c of CARDS) {
  const m = MONSTERS[c.id]; const p = new Pix(32, 32); m.draw(p);
  out[c.id] = { rarity: c.rarity, grid: p.g, pal: { ...BASE_PALETTE, ...m.pal } };
}
process.stdout.write(JSON.stringify(out));
"""
    res = subprocess.run(["node", "--input-type=module", "-e", js], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def lum(c):
    r, g, b, _ = hex2rgba(c)
    return 0.299 * r + 0.587 * g + 0.114 * b


def components(grid, key):
    seen, comps = set(), []
    for y in range(N):
        for x in range(N):
            if grid[y][x] == key and (x, y) not in seen:
                stack, comp = [(x, y)], set()
                seen.add((x, y))
                while stack:
                    cx, cy = stack.pop()
                    comp.add((cx, cy))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < N and 0 <= ny < N and (nx, ny) not in seen and grid[ny][nx] == key:
                            seen.add((nx, ny))
                            stack.append((nx, ny))
                comps.append(comp)
    return comps


def solid(grid, x, y):
    return 0 <= x < N and 0 <= y < N and grid[y][x] is not None


def repaint(bid, data):
    grid, pal = data["grid"], dict(data["pal"])
    pal.update(TOUCH.get(bid, {}).get("pal", {}))
    keys = {k for row in grid for k in row if k is not None}
    ramps = {}
    for k in keys:
        if k in FLAT:
            continue
        base = pal.get(k, "#ff00ff")
        # very light materials (white fluff, bone) need a gentler, cooler shadow
        L = lum(base)
        ramps[k] = ramp(base, 5, hue_shift=16, dark=0.38 if L > 200 else 0.5, light=0.55 if L > 200 else 0.7)
    color = [[None] * N for _ in range(N)]
    comp_size = {}
    for k in keys:
        for comp in components(grid, k):
            for pt in comp:
                comp_size[pt] = len(comp)
    for k in keys:
        if k in FLAT:
            for y in range(N):
                for x in range(N):
                    if grid[y][x] == k:
                        color[y][x] = pal.get(k, "#ff00ff")
            continue
        R = ramps[k]
        for comp in components(grid, k):
            xs = [p[0] for p in comp]; ys = [p[1] for p in comp]
            x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
            size = len(comp)
            big = size >= 70

            def inside(x, y, comp=comp, size=size):
                # part of this form: the form itself, a face feature on it, or a smaller patch on top of it
                if (x, y) in comp:
                    return True
                if not solid(grid, x, y):
                    return False
                kk = grid[y][x]
                return kk in FLAT or comp_size[(x, y)] < size

            for (x, y) in comp:
                if size < 14:
                    shadow = not solid(grid, x + 1, y + 1)
                else:
                    shadow = not inside(x + 1, y + 1) or (big and (not inside(x + 2, y + 2) or not inside(x, y + 2)))
                color[y][x] = R[1] if shadow else R[2]
            # broad highlight: one soft cluster on the top-left of each sizeable form (no edge stripes)
            if size >= 40:
                w, h = x1 - x0 + 1, y1 - y0 + 1
                hx, hy = x0 + w * 0.33, y0 + h * 0.3
                rx, ry = max(1.2, w * 0.18), max(1.0, h * 0.13)
                for (x, y) in comp:
                    if ((x - hx) / rx) ** 2 + ((y - hy) / ry) ** 2 <= 1 and color[y][x] == R[2]:
                        color[y][x] = R[3]
                if big:
                    gx, gy = round(hx - rx * 0.3), round(hy - ry * 0.3)
                    if (gx, gy) in comp and color[gy][gx] == R[3]:
                        color[gy][gx] = R[4]
    # selective outline
    out = [row[:] for row in color]
    for y in range(N):
        for x in range(N):
            if grid[y][x] is not None:
                continue
            best, lit = None, False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < N and 0 <= ny < N:
                    k = grid[ny][nx]
                    if k is None or k in NO_OUTLINE:
                        continue
                    if k in ramps:
                        o = mix(ramps[k][0], INK, 0.35)
                    else:
                        o = mix(pal.get(k, "#000000"), INK, 0.7)
                    if best is None or lum(o) < lum(best):
                        best = o
                        lit = dx > 0 or dy > 0      # the sprite is to the right/below -> top/left edge
            if best:
                out[y][x] = mix(best, "#ffffff", 0.12) if lit else best
    return out, grid


def to_sprite(colors):
    s = Sprite(N, N, snap=False)
    for y in range(N):
        for x in range(N):
            if colors[y][x]:
                s.px(x, y, colors[y][x])
    return s


KEYS = "abcdefghijklmnoqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"   # no 'p': reserved for sparkles
JS = os.path.join(ROOT, "src", "shared", "art", "beasts.js")


def export_js(results, path=JS, name="BEASTS", note=None):
    lines = [
        "// GENERATED by pixel-art/beasts/build.py (pixel-art-studio). Do not edit by hand:",
        "// change the shapes in monsters.js or the paint in build.py, then run `python pixel-art/beasts/build.py`.",
        "// The 48 beast cards, 32x32, hand-shaded: palette (letter -> colour) + rows ('.' = empty, 'p' = sparkle).",
        f"export const {name} = {{",
    ]
    if note:
        lines[0:2] = note
    for bid, (colors, grid) in results.items():
        pal, rows = {}, []
        sparkle = None
        for y in range(N):
            row = ""
            for x in range(N):
                c = colors[y][x]
                if c is None:
                    row += "."
                elif grid[y][x] == "p":
                    sparkle = c
                    row += "p"
                else:
                    if c not in pal:
                        pal[c] = KEYS[len(pal)]
                    row += pal[c]
            rows.append(row)
        items = [f"{k}: '{c}'" for c, k in pal.items()]
        if sparkle:
            items.append(f"p: '{sparkle}'")
        lines.append(f"  '{bid}': {{")
        lines.append(f"    pal: {{ {', '.join(items)} }},")
        lines.append("    rows: [")
        lines += [f"      '{r}'," for r in rows]
        lines.append("    ],")
        lines.append("  },")
    lines.append("};")
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print("js ->", path)


def main():
    from PIL import Image
    recipes = dump_recipes()
    results = {}
    for bid, data in recipes.items():
        colors, grid = repaint(bid, data)
        results[bid] = (colors, grid)
        s = to_sprite(colors)
        s.save_png(os.path.join(OUT, f"{bid}.png"))
        s.save_png(os.path.join(OUT, f"{bid}@8x.png"), scale=8)
    # working contact sheet (8 per row)
    S, cols = 5, 8
    rows_n = (len(results) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * 34 * S, rows_n * 34 * S), "#fff0f7")
    for n, bid in enumerate(results):
        im = Image.open(os.path.join(OUT, f"{bid}.png")).resize((N * S, N * S), Image.NEAREST)
        sheet.alpha_composite(im, ((n % cols) * 34 * S + S, (n // cols) * 34 * S + S))
    sheet.save(os.path.join(HERE, "sheet.png"))
    export_js(results)


if __name__ == "__main__":
    main()
