// Sprite registry: rasterize any card monster, Tamer or UI icon into { w, h, grid, pal }.
import { Pix, BASE_PALETTE, shadeMap, outlineMap, mix, FLAT_KEYS } from './pixel.js';
import { MONSTERS } from './monsters.js';
import { TAMERS } from './tamers.js';
import { BEASTS } from './beasts.js';
import { BEASTS_TURNED } from './beasts-turned.js';
import { PORTRAITS, PORTRAIT_SIZE } from './tamers-portraits.js';
import { CARDS_FIELD, CARD_SIZE } from './cards.js';
import { face } from './kit.js';

// Pako the mascot: 'pako' has his mouth open, 'pako-rest' closed (he announces the battle with both).
const pakoIcon = (mouth) => ({
  size: 32,
  pal: { b: '#ff9ac8', a: '#d8dce8', c: '#ffd0e6', d: '#c8508a', g: '#ffe36e' },
  draw: (p) => {
    p.both((q) => { q.ellipse(4.8, 17, 2, 2.8, 'b'); q.ellipse(11.5, 30, 2.4, 1.3, 'd'); });
    p.rect(7, 5, 18, 23, 'b');
    p.rect(7, 2.5, 18, 3, 'a'); p.rect(7, 26.5, 18, 3, 'a');
    for (let x = 7; x < 25; x += 2) { p.dot(x, 2, null); p.dot(x + 1, 29, null); }
    p.poly([[7, 22], [25, 9], [25, 13], [7, 26]], 'c', ['b']);
    p.stamp(['..g..', '.ggg.', 'ggggg', '.g.g.'], 18, 20);
    face(p, { y: 10, dx: 3.5, mouth, my: 15, by: 14, bdx: 6 });
  },
});

// Small UI sprites (Pako, pixel stars, sparkles, rarity gems).
export const ICONS = {
  pako: pakoIcon('open'),
  'pako-rest': pakoIcon('smile'),
  // The Sparkle Cup (tournament bracket)
  cup: {
    size: 24, pal: { y: '#ffcf3f', h: '#fff1a8', d: '#d18a22', s: '#ff7eb6' },
    draw: (p) => p.stamp([
      '....yyyyyyyyyyyy....',
      '....hhyyyyyyyyyd....',
      '.yyyhyyyyyyyyyydyyy.',
      '.y..hyyyyyyyyyyd..y.',
      '.y..hyyyyssyyyyd..y.',
      '.y..hyyyssssyyyd..y.',
      '.yy.hyyyyssyyyyd.yy.',
      '..yyhyyyyyyyyyydyy..',
      '....yhyyyyyyyydd....',
      '.....yyyyyyyydd.....',
      '......yyyyyydd......',
      '........yydd........',
      '.........yd.........',
      '.........yd.........',
      '........yydd........',
      '......yyyyyydd......',
      '......dddddddd......',
    ], 2, 4),
  },
  star: { size: 9, pal: { y: '#ffe36e' }, draw: (p) => p.stamp(['....y....', '...yyy...', 'yyyyyyyyy', '.yyyyyyy.', '..yyyyy..', '..yy.yy..', '.y.....y.'], 0, 1) },
  sparkle: { size: 7, pal: {}, draw: (p) => p.stamp(['...p...', '...p...', '..ppp..', 'ppp.ppp', '..ppp..', '...p...', '...p...'], 0, 0, { p: 'n' }) },
  'gem-common': { size: 7, pal: { g: '#b8b4c4' }, draw: (p) => p.stamp(['.ggggg.', 'gggggggg', '.ggggg.', '..ggg..', '...g...'], 0, 1) },
  'gem-rare': { size: 7, pal: { g: '#4a9af0' }, draw: (p) => p.stamp(['.ggggg.', 'gggggggg', '.ggggg.', '..ggg..', '...g...'], 0, 1) },
  'gem-epic': { size: 7, pal: { g: '#a05af0' }, draw: (p) => p.stamp(['.ggggg.', 'gggggggg', '.ggggg.', '..ggg..', '...g...'], 0, 1) },
  'gem-legendary': { size: 7, pal: { g: '#ffc23a' }, draw: (p) => p.stamp(['.ggggg.', 'gggggggg', '.ggggg.', '..ggg..', '...g...'], 0, 1) },
};

export const SPRITE_IDS = [...Object.keys(MONSTERS), ...Object.keys(TAMERS)];

// The 48 beasts turned towards their rival (three-quarter view), for battles and the lineup field. They face left:
// the team on the left (side A) is mirrored in style.css.
const TURNED = ':turned';
export const turned = (id) => id + TURNED;

// How far down its picture a turned beast's head starts (0 = the top edge), so its health bar can sit right above it.
// Single pixels, sparkles (p) and sleepy Zs (z) don't count.
export function headTop(id) {
  const { grid, h } = rasterize(turned(id));
  return Math.max(0, grid.findIndex((row) => row.filter((k) => k != null && k !== 'p' && k !== 'z').length >= 2)) / h;
}

// Front-facing close-ups of the Tamers for the battle cut-ins. Frames: 'rest', 'talk', 'blink'.
const CLOSE = ':close:';
export const hasPortrait = (id) => !!PORTRAITS[id];
export const portrait = (id, frame = 'rest') => id + CLOSE + frame;

// Cards lying on the battlefield. kind: mine | rival | trap | open-<element>; turn: 0 flat, 1 half turned, 2 edge-on.
const FIELD_CARD = 'fieldcard:';
export const fieldCard = (kind, turn = 0) => `${FIELD_CARD}${kind}-${turn}`;

export function rasterize(name) {
  if (name.startsWith(FIELD_CARD)) {
    const c = CARDS_FIELD[name.slice(FIELD_CARD.length)];
    return c ? { id: name, ...CARD_SIZE, grid: c.rows.map((r) => [...r].map((k) => (k === '.' ? null : k))), pal: c.pal, kind: 'card', baked: true } : null;
  }
  if (name.includes(CLOSE)) {
    const [id, frame] = name.split(CLOSE);
    const p = PORTRAITS[id];
    if (!p) return null;
    const rows = frame === 'rest' ? p.rest : p.rest.map((r, y) => p[frame][y] ?? r);
    return { id: name, ...PORTRAIT_SIZE, grid: rows.map((r) => [...r].map((k) => (k === '.' ? null : k))), pal: p.pal, kind: 'portrait', baked: true };
  }
  const isTurned = name.endsWith(TURNED);
  const id = isTurned ? name.slice(0, -TURNED.length) : name;
  const m = MONSTERS[id]; const t = TAMERS[id]; const icon = ICONS[id];
  const def = m || t || icon;
  if (!def) return null;
  // Tamers and beasts are hand-shaded pixel maps (pixel-art/tamers, pixel-art/beasts): drawn exactly as stored.
  const baked = isTurned ? BEASTS_TURNED[id] : t || BEASTS[id];
  if (isTurned && !baked) return null;
  if (baked) {
    const size = t ? 48 : 32;
    return { id: name, w: size, h: size, grid: baked.rows.map((r) => [...r].map((k) => (k === '.' ? null : k))), pal: baked.pal, kind: t ? 'tamer' : 'monster', baked: true };
  }
  const size = m ? 32 : icon.size;
  const p = new Pix(size, size);
  def.draw(p);
  return { id, w: size, h: size, grid: p.g, pal: { ...BASE_PALETTE, ...def.pal }, kind: m ? 'monster' : 'icon' };
}

// The final colour of every pixel (auto outline + top-left lighting), or null for transparent.
// Used by the browser (canvas sprites) and by tools/make-icons.js (PNG app icons).
const INK = '#2a1a35';
export function colorGrid(s) {
  if (s.baked) return s.grid.map((row) => row.map((k) => (k == null ? null : s.pal[k])));
  const shade = shadeMap(s.grid);
  const outline = outlineMap(s.grid);
  const color = (k) => s.pal[k] || '#ff00ff';
  return s.grid.map((row, y) => row.map((k, x) => {
    if (k != null) {
      const base = color(k);
      if (FLAT_KEYS.has(k)) return base;
      return shade[y][x] < 0 ? mix(base, '#3b2142', 0.26) : shade[y][x] > 0 ? mix(base, '#ffffff', 0.38) : base;
    }
    return outline[y][x] ? mix(color(outline[y][x]), INK, 0.72) : null;
  }));
}
