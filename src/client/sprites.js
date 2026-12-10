// Draws pixel sprites to canvas (auto outline + top-left lighting) and caches them as data URLs.
import { rasterize, SPRITE_IDS } from '../shared/art/index.js';
import { shadeMap, outlineMap, mix, FLAT_KEYS } from '../shared/art/pixel.js';

const INK = '#2a1a35';
const cache = new Map();

export function spriteCanvas(id, scale = 1) {
  const s = rasterize(id);
  if (!s) return null;
  const c = document.createElement('canvas');
  c.width = s.w * scale; c.height = s.h * scale;
  const ctx = c.getContext('2d');
  const shade = shadeMap(s.grid);
  const outline = outlineMap(s.grid);
  const color = (k) => s.pal[k] || '#ff00ff';
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const k = s.grid[y][x];
      let fill = null;
      if (k != null) {
        const base = color(k);
        fill = FLAT_KEYS.has(k) ? base
          : shade[y][x] < 0 ? mix(base, '#3b2142', 0.26) : shade[y][x] > 0 ? mix(base, '#ffffff', 0.38) : base;
      } else if (outline[y][x]) {
        fill = mix(color(outline[y][x]), INK, 0.72);
      }
      if (!fill) continue;
      ctx.fillStyle = fill;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

export function spriteUrl(id) {
  if (!cache.has(id)) cache.set(id, spriteCanvas(id)?.toDataURL() || '');
  return cache.get(id);
}

// HTML for a sprite; cls picks the display size in CSS (px-inline, px-card, px-battle, px-big…).
export function spriteImg(id, cls = 'px-inline', alt = '') {
  const url = spriteUrl(id);
  return url ? `<img class="px ${cls}" src="${url}" alt="${alt}" draggable="false">` : '';
}

// The same lookups the emoji ART map offered, now pixel sprites.
export const ART = new Proxy({}, { get: (_, id) => (typeof id === 'string' ? spriteImg(id) : undefined) });

export function allSpriteIds() { return SPRITE_IDS; }

// ---------- Pixel card frames, gems, sparkles ----------

const FRAME_COLORS = {
  neutral: '#b9a4e0', wind: '#5ccfac', earth: '#b88a4e', water: '#4aa8f0', fire: '#ff7a52', spooky: '#8a68c8', legendary: '#f2b705',
};
// 7×7 nine-slice frame (slice 3): ink outline, element colour, light inner rim.
const FRAME = ['.ooooo.', 'obbbbbo', 'oblllbo', 'obl.lbo', 'oblllbo', 'obbbbbo', '.ooooo.'];

function frameUrl(color) {
  const c = document.createElement('canvas');
  c.width = 7; c.height = 7;
  const ctx = c.getContext('2d');
  const cols = { o: mix(color, INK, 0.7), b: color, l: mix(color, '#ffffff', 0.55) };
  FRAME.forEach((row, y) => [...row].forEach((ch, x) => { if (cols[ch]) { ctx.fillStyle = cols[ch]; ctx.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
}

export function gemsHtml(rarity) {
  const n = { common: 1, rare: 2, epic: 3, legendary: 3 }[rarity] || 1;
  return spriteImg(`gem-${rarity}`, 'px-gem').repeat(n);
}

// Installs the generated frames and the sparkle image as CSS, once.
export function installPixelStyles() {
  if (document.getElementById('px-styles')) return;
  const css = Object.entries(FRAME_COLORS).map(([el, col]) => (el === 'legendary'
    ? `.card.rarity-legendary, .bunit.rarity-legendary { border-image-source: url(${frameUrl(col)}); }`
    : `.el-${el}.card, .el-${el}.tamer, .el-${el}.bunit { border-image-source: url(${frameUrl(col)}); }`));
  css.push(`:root { --px-sparkle: url(${spriteUrl('sparkle')}); --px-star: url(${spriteUrl('star')}); }`);
  const style = document.createElement('style');
  style.id = 'px-styles';
  style.textContent = css.join('\n');
  document.head.appendChild(style);
}
