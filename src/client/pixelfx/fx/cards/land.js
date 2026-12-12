// A card lying on the ground is about 28 x 17 px, its middle at (0, 0).
import { Particles, P, Rng, fit, band, ease, TAU, WHITE } from "../../core/index.js";

export const meta = {
  name: "Card land",
  desc: "A card slaps down flat: a thin ring of light skims out along the ground, dust puffs roll from under its edges and a few blades of grit hop away.",
  tags: ["card", "impact", "landing", "dust", "ground", "one-shot"],
  size: [84, 52], origin: [42, 34], duration: 0.7, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#5a4a3a", "#8a7658", "#b8a684", "#dccfb0", "#f4ecd8", "#ffffff"], seed: 5 },
};

export function create(o) {
  const C = fit(o.palette, 6), R = new Rng(o.seed), floor = () => 6;
  const back = new Particles({ rng: R, ground: floor }), front = new Particles({ rng: R, ground: floor });
  for (let i = 0; i < 18; i++) {
    const g = (i / 18) * TAU + R.range(-0.12, 0.12), far = Math.sin(g) < 0, v = R.range(45, 85);
    (far ? back : front).spawn(P.DUST, Math.cos(g) * 12, Math.sin(g) * 7, Math.cos(g) * v, Math.sin(g) * v * 0.3 - R.range(4, 14), R.range(0.32, 0.62), R.chance(0.6) ? C[4] : C[3], R.range(2.2, 4), R.range(0, 0.04));
  }
  for (let i = 0; i < 9; i++) {
    const s = R.sign();
    front.spawn(P.GRIT, s * R.range(9, 14), 2, s * R.range(30, 80), -R.range(60, 120), R.range(0.3, 0.55), R.pick([C[1], C[2], C[4]]), 1);
  }
  let t = 0;
  const ring = (p, far) => {
    const g = t / 0.3;
    if (g < 1) band(p, 0, 1, 12 + 20 * ease.outCubic(g), 0.45, Math.max(1, 2.6 * (1 - g)), 1.1 - g, [C[3], C[4], WHITE], (a) => Math.sin(a) < 0 === far);
  };
  return {
    update(dt) { t += dt; back.update(dt); front.update(dt); },
    drawBack(p) { ring(p, true); back.draw(p); },
    draw(p) {
      ring(p, false); front.draw(p);
      if (t < 0.12) p.glow(0, 0, 24, C[4], 0.35 * (1 - t / 0.12));
    },
  };
}
