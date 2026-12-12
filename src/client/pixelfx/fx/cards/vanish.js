// A card lying on the ground is about 28 x 17 px, its middle at (0, 0). Hide the card on this effect's first frame.
import { Particles, Lights, P, Rng, fit, ease, sparkle, clamp, WHITE } from "../../core/index.js";

export const meta = {
  name: "Card vanish",
  desc: "A used card lets go: it flashes white, breaks into little squares from one corner to the other, and they drift up as twinkles that thin out.",
  tags: ["card", "despawn", "dissolve", "sparkle", "one-shot"],
  size: [84, 88], origin: [42, 66], duration: 1.05, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#20103a", "#4a2a86", "#7a4ad8", "#b48cff", "#e4d2ff", "#ffffff"], seed: 7 },
};

export function create(o) {
  const C = fit(o.palette, 6), R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 999 }), lights = new Lights();
  const flakes = [];
  for (let y = -8; y < 8; y += 2) {
    const w = 12 + (y + 8) * 0.14;
    for (let x = -Math.round(w); x < w; x += 2) {
      const go = 0.1 + ((x + 14) / 28) * 0.28 + ((8 - y) / 16) * 0.08 + R.range(0, 0.07);
      flakes.push({ x, y, go, vx: R.range(-4, 14), up: R.range(26, 62), life: R.range(0.28, 0.55), ph: R.range(0, 6), c: R.pick([C[4], C[3], C[3], C[2]]) });
    }
  }
  for (let i = 0; i < 14; i++) ps.spawn(P.STAR, R.range(-12, 12), R.range(-7, 5), R.range(-8, 14), -R.range(22, 60), R.range(0.3, 0.55), R.pick([WHITE, C[4], C[3]]), R.range(0.7, 1.9), R.range(0.12, 0.45));
  lights.add(0, 0, 26, C[4], 0.5, 0.3);
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      for (const f of flakes) {
        const u = (t - f.go) / f.life;
        if (u >= 1) continue;
        if (u <= 0) { const hot = t < 0.07 || -u * f.life < 0.06; p.rect(f.x, f.y, 2, 2, hot ? WHITE : C[4]); continue; }
        const x = f.x + f.vx * u * f.life + Math.sin(f.ph + u * 5) * 1.5, y = f.y - f.up * ease.outQuad(u) * f.life;
        if (u < 0.45) p.rect(Math.round(x), Math.round(y), 2, 2, u < 0.08 ? WHITE : f.c);
        else p.blend(Math.round(x), Math.round(y), f.c, 1 - clamp((u - 0.6) / 0.4));
      }
      ps.draw(p); lights.draw(p);
      const g = (t - 0.28) / 0.3;
      if (g > 0 && g < 1) sparkle(p, 5, -9, 7 * Math.sin(Math.PI * g), WHITE, C[4]);
    },
  };
}
