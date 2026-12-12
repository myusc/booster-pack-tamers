// A card lying on the ground is about 28 x 17 px, its middle at (0, 0).
import { Particles, P, Rng, fit, band, ease, sparkle, clamp, WHITE } from "../../core/index.js";

export const meta = {
  name: "Trap set",
  desc: "A trap card arms itself: a bright bar sweeps across its face, the rim flares amber, two thin snares close in along the ground and a glint winks on the corner.",
  tags: ["card", "trap", "arm", "shimmer", "one-shot"],
  size: [84, 56], origin: [42, 36], duration: 0.9, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#2a1234", "#6a2a3a", "#c8662a", "#f0a040", "#ffd890", "#ffffff"], seed: 9 },
};

export function create(o) {
  const C = fit(o.palette, 6), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 999 });
  for (let i = 0; i < 12; i++) {
    const s = R.sign();
    ps.spawn(P.STAR, s * R.range(12, 16), R.range(-7, 7), s * R.range(2, 12), -R.range(14, 40), R.range(0.3, 0.5), R.pick([C[3], C[4], WHITE]), R.range(0.5, 1.3), R.range(0.15, 0.4));
  }
  let t = 0;
  const edge = (y) => 12 + (y + 8) * 0.14;
  const snare = (p, far) => {
    for (const d of [0, 0.12]) {
      const g = (t - d) / 0.34;
      if (g > 0 && g < 1) band(p, 0, 0, 34 - 19 * ease.inQuad(g), 0.5, 1.4, Math.min(1, g * 3) * 0.95, [C[2], C[3], C[4]], (a) => Math.sin(a) < 0 === far);
    }
  };
  return {
    update(dt) { t += dt; ps.update(dt); },
    drawBack(p) { snare(p, true); },
    draw(p) {
      snare(p, false);
      const k = clamp((t - 0.36) / 0.06) * (1 - clamp((t - 0.46) / 0.3));
      if (k > 0) {
        for (let y = -9; y <= 8; y++) for (const s of [-1, 1]) p.blend(s * Math.round(edge(y) + 1), y, C[4], k);
        for (let x = -12; x <= 12; x++) p.blend(x, -9, C[4], k);
        for (let x = -15; x <= 15; x++) p.blend(x, 9, WHITE, k);
        p.glowRing(0, 0, 14, 8, C[3], 0.4 * k);
      }
      const m = (t - 0.1) / 0.3;                              // the bar of light, slanted
      if (m > 0 && m < 1) for (let y = -7; y <= 6; y++) for (let i = 0; i < 4; i++) {
        const x = Math.round(-17 + 34 * m - y * 0.6) + i;
        if (Math.abs(x) < edge(y) - 1) p.blend(x, y, i === 1 || i === 2 ? WHITE : C[4], 0.85);
      }
      const g = (t - 0.42) / 0.36;
      if (g > 0 && g < 1) sparkle(p, 11, -8, 7 * Math.sin(Math.PI * g), WHITE, C[4]);
      ps.draw(p);
    },
  };
}
