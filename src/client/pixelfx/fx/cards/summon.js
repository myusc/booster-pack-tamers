// A card lying on the ground is about 28 x 17 px, its middle at (0, 0). The creature itself is drawn by the game.
import { Particles, Lights, P, Rng, fit, band, clamp, smooth, ease, sparkle, TAU, WHITE } from "../../core/index.js";

export const meta = {
  name: "Card summon",
  desc: "The way out of a card on the ground: its face lights up, soft shafts of light stand up from it, motes stream upwards, then a ring bursts along the floor.",
  tags: ["card", "summon", "spawn", "light", "magic", "one-shot"],
  size: [84, 92], origin: [42, 76], duration: 1.4, loop: false, fps: 30, bg: "ground",
  options: { palette: ["#20103a", "#4a2a86", "#7a4ad8", "#b48cff", "#e4d2ff", "#ffffff"], seed: 3 },
};
const UP = 0.85;   // the creature is all the way out

export function create(o) {
  const C = fit(o.palette, 6), R = new Rng(o.seed);
  const back = new Particles({ rng: R, ground: () => 999 }), front = new Particles({ rng: R, ground: () => 999 }), lights = new Lights();
  const shafts = Array.from({ length: 9 }, (_, i) => ({ x: -11 + i * 2.75 + R.range(-0.6, 0.6), h: R.range(30, 64), w: R.chance(0.5) ? 2 : 1, d: R.range(0, 0.18), ph: R.range(0, TAU) }));
  for (let i = 0; i < 26; i++) {
    const x = R.range(-12, 12), near = R.chance(0.4);
    (near ? front : back).spawn(P.STAR, x, R.range(-4, 5), x * R.range(0.2, 0.9), -R.range(45, 110), R.range(0.35, 0.6), R.pick([WHITE, C[4], C[3]]), R.range(0.8, 2.2), R.range(0.05, UP - 0.1));
  }
  let t = 0, burst = false;
  const level = () => smooth(0, 0.14, t) * (1 - smooth(UP - 0.1, UP + 0.2, t));
  const quad = (p, grow, c, a) => {                         // the card's face, glowing
    for (let y = -8; y <= 7; y++) { const w = 11.5 + (y + 8) * 0.14 + grow; for (let x = Math.ceil(-w); x <= w; x++) p.blend(x, y, c, a); }
  };
  const ring = (p, far) => {
    const g = (t - UP) / 0.42;
    if (g > 0 && g < 1) band(p, 0, 1, 12 + 24 * ease.outCubic(g), 0.4, Math.max(1, 3 * (1 - g)), 1.1 - g, [C[2], C[3], C[4], WHITE], (a) => Math.sin(a) < 0 === far);
  };
  return {
    update(dt) {
      t += dt;
      if (!burst && t >= UP) {
        burst = true;
        lights.add(0, -10, 34, C[3], 0.55, 0.35);
        for (let i = 0; i < 12; i++) {
          const g = (i / 12) * TAU + R.range(-0.2, 0.2), v = R.range(50, 100);
          (Math.sin(g) < 0 ? back : front).spawn(P.STAR, Math.cos(g) * 12, Math.sin(g) * 6, Math.cos(g) * v, Math.sin(g) * v * 0.35 - R.range(10, 40), R.range(0.25, 0.5), R.pick([WHITE, C[4], C[3]]), R.range(0.6, 1.6));
        }
      }
      back.update(dt); front.update(dt); lights.update(dt);
    },
    drawBack(p) {
      const k = level();
      if (k > 0) {
        quad(p, 0, C[3], 0.55 * k); quad(p, -3, WHITE, 0.55 * k);
        p.glow(0, 0, 26, C[3], 0.4 * k);
        for (let y = 0; y < 44 * k; y++) {                 // a soft column the creature rises through
          const u = y / 44, w = 11.5 - u * 2;
          for (let x = Math.ceil(-w); x <= w; x++) p.blend(x, -3 - y, Math.abs(x) > w - 2 ? C[4] : C[3], (1 - u) ** 1.2 * (Math.abs(x) > w - 2 ? 0.7 : 0.42) * k);
        }
        for (const s of shafts) {                             // light standing up from the card, thinning towards the top
          const g = ease.outCubic(clamp((t - s.d) / 0.3)) * k, h = s.h * g * (0.9 + 0.1 * Math.sin(t * 16 + s.ph));
          for (let y = 0; y < h; y++) { const a = (1 - y / h) ** 1.3 * 0.6 * k; for (let i = 0; i < s.w; i++) p.blend(Math.round(s.x) + i, -2 - y, i ? C[3] : y < h * 0.45 ? WHITE : C[4], Math.min(1, a * 1.4)); }
        }
      }
      ring(p, true); back.draw(p);
    },
    draw(p) {
      const k = level();
      if (k > 0) for (let x = -13; x <= 13; x++) p.blend(x, 7, Math.abs(x) < 8 ? WHITE : C[4], 0.8 * k);   // the card's near edge
      ring(p, false); front.draw(p); lights.draw(p);
      const g = (t - UP) / 0.2;
      if (g > 0 && g < 1) { sparkle(p, -13, -18, 5 * (1 - g), WHITE, C[4]); sparkle(p, 14, -30, 6 * (1 - g), WHITE, C[4]); }
    },
  };
}
