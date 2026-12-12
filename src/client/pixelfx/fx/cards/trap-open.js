// A card lying on the ground is about 28 x 17 px, its middle at (0, 0).
import { Particles, Lights, Bits, P, B, Rng, fit, band, flare, clamp, ease, TAU, WHITE } from "../../core/index.js";

export const meta = {
  name: "Trap open",
  desc: "A trap springs from its card: a white pop, a fan of light beams thrown up from its face, a ring tearing along the ground and bright shards tumbling out between sparks.",
  tags: ["card", "trap", "burst", "magic", "rays", "one-shot"],
  size: [156, 112], origin: [78, 84], duration: 0.95, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#20103a", "#4a2a86", "#7a4ad8", "#b48cff", "#e4d2ff", "#ffffff"], seed: 12 },
};

export function create(o) {
  const C = fit(o.palette, 6), R = new Rng(o.seed), floor = () => 7;
  const ps = new Particles({ rng: R, ground: floor, sparks: [WHITE, C[4], C[3], C[2]], haze: C[2] }), lights = new Lights(), bits = new Bits({ ground: floor });
  const rays = Array.from({ length: 11 }, (_, i) => ({ a: -Math.PI + (i + 0.5) / 11 * Math.PI + R.range(-0.08, 0.08), l: R.range(38, 72), w: R.range(6, 11), d: R.range(0, 0.07) }));
  for (let i = 0; i < 26; i++) {
    const a = R.range(-Math.PI * 0.95, -0.05 * Math.PI), v = R.range(80, 210);
    ps.spawn(P.SPARK, Math.cos(a) * 8, -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.6), 0, 1, R.range(0, 0.05));
  }
  for (let i = 0; i < 12; i++) {
    const a = R.range(-Math.PI, 0), v = R.range(25, 70);
    ps.spawn(P.STAR, R.range(-10, 10), -4, Math.cos(a) * v, Math.sin(a) * v, R.range(0.4, 0.75), R.pick([WHITE, C[4], C[3]]), R.range(0.8, 2), R.range(0.05, 0.25));
  }
  for (let i = 0; i < 10; i++) {
    const s = R.sign();
    bits.add({ kind: B.SHARD, x: s * R.range(2, 10), y: -3, vx: s * R.range(20, 75), vy: -R.range(130, 220), g: 1, drag: 0.6, bounce: 0.4, life: R.range(0.5, 0.85), a: R.range(0, TAU), va: s * R.range(6, 14), s: R.range(3, 5), ramp: [C[1], C[2], C[3], C[4], WHITE] });
  }
  lights.add(0, -8, 58, C[3], 0.7, 0.45); lights.add(0, -4, 24, WHITE, 0.7, 0.14);
  let t = 0;
  const ring = (p, far) => {
    const g = t / 0.4;
    if (g < 1) band(p, 0, 1, 12 + 44 * ease.outCubic(g), 0.36, Math.max(1, 4 * (1 - g)), 1.15 - g, [C[2], C[3], C[4], WHITE], (a) => Math.sin(a) < 0 === far);
  };
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    drawBack(p) {
      ring(p, true);
      for (const r of rays) {                                  // tapering beams: wide and hot at the card, gone at the tip
        const g = clamp((t - r.d) / 0.42);
        if (g <= 0 || g >= 1) continue;
        const L = r.l * ease.outExpo(clamp(g / 0.5)), from = L * ease.inCubic(g), ca = Math.cos(r.a), sa = Math.sin(r.a);
        for (let d = from; d < L; d += 1) {
          const u = d / L, w = r.w * (1 - u) * (1 - g * 0.6);
          for (let k = -w / 2; k <= w / 2; k += 1) {
            const rim = Math.abs(k) > w / 2 - 1;
            p.blend(Math.round(ca * d + 6 * ca - sa * k), Math.round(sa * d * 0.95 - 2 + ca * k), rim ? C[3] : u < 0.3 ? WHITE : u < 0.65 ? C[4] : C[3], (rim ? 0.6 : 0.85) * (1 - u * 0.5) * (1 - g) ** 0.6);
          }
        }
      }
    },
    draw(p) {
      ring(p, false);
      if (t < 0.08) { p.ellipse(0, 0, 15, 8.5, WHITE); flare(p, 0, -6, 30 * (1 - t / 0.16), 1 - t / 0.1, C); }
      bits.draw?.(p); ps.draw(p); lights.draw(p);
    },
  };
}
