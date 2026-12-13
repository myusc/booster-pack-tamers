"""Booster Pack Tamers — the 6 battlefield backdrops, 480x240 each, shown scaled up, crisp.
Each has its own painter; they share the brushes in meadow.py.

Brief
- 3 depth layers per scene: far (paler, bluer, low contrast) / mid / ground (calm, mid-value,
  because the beasts stand on it — detail lives in the sky and the back layers)
- low horizon: battles on phones only show the strip x 189-291 from y 37 down
- forms are cel-shaded with hue-shifted ramps; no outlines on scenery
- every random choice is seeded: renders are deterministic

Run:  python build.py  ->  src/client/art/backdrops/<id>.png (game), out/<id>@4x.png, sheet.png
"""
import os, sys
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parents[2] / ".claude/skills/pixel-art-studio/scripts"))
from PIL import Image
from desert import Desert
from meadow import Meadow
from rainbow import RainbowBeach
from river import River
from sandcave import SandCave
from snowfield import Snowfield

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, "..", "..", "src", "client", "art", "backdrops"))
OUT = os.path.join(HERE, "out")

# Battlefield id -> painter. River Rocks and Dry Desert keep their old ids (Hush Library, Heatwave).
SCENES = {"sunny": Meadow, "hush": River, "hailstorm": Snowfield, "cave": SandCave, "heatwave": Desert, "rainbow": RainbowBeach}


def main():
    os.makedirs(GAME, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    W, H, cols = 480, 240, 3
    rows = (len(SCENES) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * (W + 8), rows * (H + 8)), "#ffffff")
    for n, (sid, painter) in enumerate(SCENES.items()):
        art = painter().paint()
        game = os.path.join(GAME, f"{sid}.png")
        art.save_png(game)
        art.save_png(os.path.join(OUT, f"{sid}@4x.png"), scale=2)
        sheet.alpha_composite(Image.open(game).convert("RGBA"), ((n % cols) * (W + 8) + 4, (n // cols) * (H + 8) + 4))
    sheet.save(os.path.join(HERE, "sheet.png"))


if __name__ == "__main__":
    main()
