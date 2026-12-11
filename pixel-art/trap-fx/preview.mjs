// Look-at sheet for the trap effects: every trap on a real beast, 5 moments each, on grass.
//   node pixel-art/trap-fx/preview.mjs [k] [onlyId]   ->  pixel-art/trap-fx/preview.png
// Uses the game's own trap-fx.js config and the pixelfx PNG writer from the sibling checkout (../pixelfx).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TRAP_FX, loadCore, loadFx, actorFor } from '../../src/client/trap-fx.js';
import { rasterize, colorGrid } from '../../src/shared/art/index.js';
import { encodePNG } from '../../../pixelfx/tools/lib/png.mjs';

const K = +(process.argv[2] || 2), only = process.argv[3];
const BEAST = { unit: 'mimic-box', attacker: 'cerberus-pup', allies: 'pixie-pop', enemies: 'cinder-wyvern' };
const FR = [0.1, 0.25, 0.42, 0.6, 0.8], CW = 230, CH = 210, GRASS = [93, 138, 60];
const core = await loadCore();
const rows = Object.entries(TRAP_FX).filter(([id]) => !only || id === only);
const OW = CW * FR.length, OH = CH * rows.length, out = new Uint8ClampedArray(OW * OH * 4);
for (let i = 0; i < OW * OH; i++) out.set([...GRASS, 255], i * 4);
const put = (x, y, r, g, b, a) => { if (x < 0 || y < 0 || x >= OW || y >= OH || a === 0) return; const i = (y * OW + x) * 4, f = a / 255;
  out[i] = out[i] * (1 - f) + r * f; out[i + 1] = out[i + 1] * (1 - f) + g * f; out[i + 2] = out[i + 2] * (1 - f) + b * f; };
for (let r = 0; r < rows.length; r++) {
  const [id, cfg] = rows[r]; const mod = await loadFx(cfg.fx); const meta = mod.meta, [W, H] = meta.size, [OX, OY] = meta.origin;
  const beast = BEAST[cfg.at], a = actorFor(core, beast, false), grid = colorGrid(rasterize(beast));
  console.log(r, id, cfg.fx, meta.loop ? 'loop' : meta.duration + 's', W + 'x' + H);
  const total = meta.loop ? (cfg.loopFor ?? 1.5) + 0.4 : meta.duration;
  FR.forEach((f, c) => {
    const inst = core.createFx(mod, { x: OX, y: OY, ...cfg.opts, ...(meta.actor ? { actor: a.actor } : {}) });
    const frame = core.createFrame(W, H);
    for (let t = 0; t < total * f; t += 1 / 30) { inst.update(1 / 30); if (meta.loop && inst.t >= (cfg.loopFor ?? 1.5)) inst.stop(); }
    inst.draw(frame);
    const img = new Uint8ClampedArray(W * H * 4); core.composite(frame, img, null);
    const bx = c * CW + Math.floor(CW / 2), by = r * CH + 170;           // the anchor (feet) in the sheet
    if (cfg.at === 'unit' || cfg.at === 'attacker') grid.forEach((row, y) => row.forEach((col, x) => { if (!col) return; const v = parseInt(col.slice(1), 16);
      put(bx - 16 + x, by - a.feet + y, v >> 16, (v >> 8) & 255, v & 255, 255); }));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const sx = bx - OX + x, sy = by - OY + y;
      if (sx >= c * CW && sx < (c + 1) * CW && sy >= r * CH && sy < (r + 1) * CH) put(sx, sy, img[i], img[i + 1], img[i + 2], img[i + 3]); }
  });
}
const big = new Uint8ClampedArray(OW * K * OH * K * 4);
for (let y = 0; y < OH * K; y++) for (let x = 0; x < OW * K; x++) { const s = ((y / K | 0) * OW + (x / K | 0)) * 4; big.set(out.subarray(s, s + 4), (y * OW * K + x) * 4); }
writeFileSync(fileURLToPath(new URL(only ? `preview-${only}.png` : 'preview.png', import.meta.url)), encodePNG(OW * K, OH * K, big));
