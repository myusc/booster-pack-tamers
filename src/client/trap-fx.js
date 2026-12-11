// Trap spell effects, drawn live with pixelfx (vendored in ./pixelfx: MIT, github.com/patch-gg/pixelfx @5294518).
// Each trap plays one effect, recoloured to its element, at the right place on the field:
//   allies  = middle of the trap owner's team        enemies = middle of the other team
//   unit    = the ally it protects (or the front ally) attacker = the enemy that set it off
// Effects that wrap a character (curse, shield, heal...) get the beast's own pixels as their "actor",
// so the magic hugs the real silhouette. Everything is drawn at the beasts' pixel size, so pixels match.
import { rasterize, colorGrid } from '../shared/art/index.js';

const PAL = {
  fire: ['#1f0b10', '#4a1118', '#8c1d1c', '#cc3a1a', '#f2701f', '#ffae35', '#ffe27a', '#fff8d6'],
  ember: ['#1a0a0e', '#3d1012', '#701a14', '#a8301a', '#e0561e', '#ff8a2a', '#ffc46a'],
  stone: ['#0e0e12', '#1c1c24', '#2c2c38', '#42424f', '#5c5c6b', '#7d7d8c', '#a4a4b2', '#d0d0da'],
  earth: ['#140e0a', '#2a1e14', '#47321e', '#69492a', '#8e6638', '#b88a52', '#dcb47c'],
  water: ['#081830', '#0e2e5a', '#14508c', '#1c76bc', '#36a2e0', '#78ccf4', '#c4ecff', '#ffffff'],
  arcane: ['#140a26', '#2b1252', '#481c88', '#6b2cc0', '#9a48ec', '#c684ff', '#ecc8ff', '#ffffff'],
  shadow: ['#050308', '#0f0a18', '#1c1230', '#2c1a4a', '#432468', '#5e3290', '#8048b8', '#a970e0'],
  wind: ['#0c2420', '#14443a', '#1e6a58', '#2f957a', '#52c29c', '#8ee6c4', '#d2fff0', '#ffffff'],
  golem: ['#3a2e26', '#5a4836', '#7a644a', '#9a8262', '#b8a07c', '#d4be98', '#ecdcb8', '#fff6e0'],
  veil: ['#1a1030', '#33245c', '#54408c', '#7a66b8', '#a592dc', '#cdbff2', '#f0eaff', '#ffffff'],
};

// fx: pixelfx effect id. loopFor: seconds to show a looping effect. face: points at the enemy side.
export const TRAP_FX = {
  smokePuff:   { fx: 'spawn/poof',            at: 'allies',   opts: { palette: PAL.veil } },
  luckyCharm:  { fx: 'holy/heal',             at: 'unit',     opts: { palette: PAL.fire } },
  gustTrap:    { fx: 'holy/feather-burst',    at: 'allies',   opts: { palette: PAL.wind } },
  tailwind:    { fx: 'arcane/rune-circle',    at: 'allies',   opts: { palette: PAL.wind }, loopFor: 1.6 },
  pitfall:     { fx: 'shadow/grasping-hands', at: 'attacker', opts: { palette: PAL.golem } },
  rockWall:    { fx: 'holy/divine-shield',    at: 'unit',     opts: { palette: PAL.earth }, loopFor: 1.6 },
  bubbleNet:   { fx: 'status/sleep',          at: 'attacker', opts: { palette: PAL.water }, loopFor: 2 },
  healingRain: { fx: 'holy/heal-aoe',         at: 'allies',   opts: { palette: PAL.water } },
  hotCoals:    { fx: 'shadow/hex-sigil',      at: 'attacker', opts: { palette: PAL.ember } },
  fireworks:   { fx: 'fire/meteor',           at: 'enemies',  opts: {} },
  mirrorMimic: { fx: 'impacts/shield-block',  at: 'unit',     opts: { palette: PAL.arcane }, face: true },
  curseDoll:   { fx: 'shadow/curse',          at: 'attacker', opts: { palette: PAL.shadow } },
};
const MAX_SECONDS = 2.2;   // long effects play faster so they fit the battle's pace

let corePromise = null;
const modPromises = {};
const loadCore = () => (corePromise ??= import('./pixelfx/core/index.js'));
const loadFx = (fx) => (modPromises[fx] ??= import(`./pixelfx/fx/${fx}.js`));
export { loadCore, loadFx };

/** Start loading the effects for these trap ids (so the first one plays without a hitch). */
export function preloadTrapFx(ids) {
  for (const id of ids) if (TRAP_FX[id]) Promise.all([loadCore(), loadFx(TRAP_FX[id].fx), loadFx('arcane/mana-burst')]).catch(() => {});
}

// A pixelfx actor from a sprite: mask + own colours, feet at (0, 0), optionally mirrored.
export function actorFor(core, spriteId, mirror) {
  const s = rasterize(spriteId);
  const g = colorGrid(s), w = s.w, h = s.h;
  let top = h, bottom = -1;
  const mask = new Uint8Array(w * h), pixels = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = g[y][mirror ? w - 1 - x : x];
    if (!c) continue;
    mask[y * w + x] = 1; pixels[y * w + x] = core.hex(c);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  const x0 = -Math.floor(w / 2), y0 = -(bottom + 1);
  return { actor: { mask: { w, h, data: mask }, pixels, x: x0, y: y0, w, h, k: 2,
    head: [0, y0 + top], chest: [0, Math.round(y0 + top + (bottom - top) * 0.45)] }, feet: bottom + 1, w };
}

/** Where `el` sits inside `layer`, in layout px (ignores CSS transforms, so it works in the rotated phone view). */
export function boxIn(el, layer) {
  let x = 0, y = 0;
  for (let e = el; e && e !== layer; e = e.offsetParent) {
    x += e.offsetLeft; y += e.offsetTop;
    if (e.offsetParent && e.offsetParent !== layer) { x += e.offsetParent.clientLeft; y += e.offsetParent.clientTop; }
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/**
 * Play trap `id` on `layer` (a positioned element). `place` = { spriteEl, spriteId, mirrored } to stand on a
 * beast, or { x, y, scale } (layer px; y = the floor) for a spot. `side` says which way "towards the enemy" is.
 * `rate()` gives the battle speed. Resolves when the effect has finished.
 */
export function playTrapFx(layer, id, place, side, rate = () => 1) {
  const cfg = TRAP_FX[id];
  return cfg ? playFx(layer, cfg, place, side, rate) : Promise.resolve();
}

/** The Tamer's casting burst for trap `id`, in the trap's colours. `onRelease` fires when the magic leaves the hand. */
export function playCastFx(layer, id, place, side, rate = () => 1, onRelease = () => {}) {
  const pal = TRAP_FX[id]?.opts?.palette || PAL.fire;
  return playFx(layer, { fx: 'arcane/mana-burst', opts: { palette: pal }, maxSeconds: 1.2, releaseAt: 0.22, onRelease, minScale: 2 }, place, side, rate);
}

async function playFx(layer, cfg, place, side, rate) {
  if (!layer) return;
  const [core, mod] = await Promise.all([loadCore(), loadFx(cfg.fx)]);
  const meta = mod.meta, [W, H] = meta.size, [OX, OY] = meta.origin;
  const flip = !!cfg.face && side === 'B';
  let ax, ay, scale, actor;
  if (place.spriteEl) {
    const r = boxIn(place.spriteEl, layer);
    const a = actorFor(core, place.spriteId, !!place.mirrored !== flip);
    scale = r.w / a.w;
    ax = r.x + (a.w / 2) * scale;
    ay = r.y + a.feet * scale;
    if (meta.actor) actor = a.actor;
  } else {
    ({ x: ax, y: ay, scale } = place);
    scale = Math.min(scale, 2.5);            // team-wide effects: don't swamp the field
  }
  scale = Math.max(cfg.minScale ?? 1, scale);                // same pixel size as the beasts, so the magic lines up with them

  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H; cv.className = 'trapfx';
  Object.assign(cv.style, { left: `${ax - OX * scale}px`, top: `${ay - OY * scale}px`, width: `${W * scale}px`, height: `${H * scale}px` });
  layer.appendChild(cv);
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(W, H);
  const frame = core.createFrame(W, H);
  const inst = core.createFx(mod, { x: OX, y: OY, flip, ...cfg.opts, ...(actor ? { actor } : {}) });
  const speedUp = meta.loop ? 1 : Math.max(1, meta.duration / (cfg.maxSeconds ?? MAX_SECONDS));
  let released = !cfg.onRelease;
  const showFor = meta.loop ? (cfg.loopFor ?? 1.5) : Infinity;

  return new Promise((resolve) => {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000) * speedUp * rate();
      last = now;
      if (dt > 0) inst.update(dt);
      if (inst.t >= showFor) inst.stop();
      if (!released && inst.t >= cfg.releaseAt) { released = true; cfg.onRelease(); }
      core.clearFrame(frame);
      inst.draw(frame);
      core.composite(frame, img.data, null);
      ctx.putImageData(img, 0, 0);
      if (inst.done() || !cv.isConnected) { if (!released) cfg.onRelease(); cv.remove(); resolve(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
