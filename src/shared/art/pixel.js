// Tiny pixel-art toolkit. A sprite is a grid of palette keys (one char each, null = empty).
// Shapes use continuous coordinates (pixel centers at x+0.5), so a shape centred on w/2 is symmetric.
// p.flip() returns a mirrored view that draws into the same grid; p.both(fn) draws a part on both sides.

export class Pix {
  constructor(w, h, grid = null, mx = false) {
    this.w = w;
    this.h = h;
    this.g = grid || Array.from({ length: h }, () => Array(w).fill(null));
    this.mx = mx;
  }

  flip() { return new Pix(this.w, this.h, this.g, !this.mx); }
  both(fn) { fn(this); fn(this.flip()); return this; }
  X(x) { return this.mx ? this.w - x : x; }

  put(x, y, k) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = k; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.g[y][x] : null; }

  // Integer pixel (mirrored as w-1-x).
  dot(x, y, k) { this.put(this.mx ? this.w - 1 - x : x, y, k); return this; }
  dots(list, k) { for (const [x, y] of list) this.dot(x, y, k); return this; }

  ellipse(cx, cy, rx, ry, k, only = null) {
    cx = this.X(cx);
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx; const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1 && (!only || only.includes(this.get(x, y)))) this.put(x, y, k);
      }
    }
    return this;
  }

  circle(cx, cy, r, k, only) { return this.ellipse(cx, cy, r, r, k, only); }

  poly(pts, k, only = null) {
    const P = pts.map(([x, y]) => [this.X(x), y]);
    const xs = P.map((q) => q[0]); const ys = P.map((q) => q[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
        const px = x + 0.5; const py = y + 0.5;
        let inside = false;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          const [xi, yi] = P[i]; const [xj, yj] = P[j];
          if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside && (!only || only.includes(this.get(x, y)))) this.put(x, y, k);
      }
    }
    return this;
  }

  rect(x, y, w, h, k, only) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], k, only); }

  // Thick line between continuous points (stamps discs along it).
  line(x0, y0, x1, y1, k, t = 1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n; const y = y0 + ((y1 - y0) * i) / n;
      if (t <= 1) this.dot(Math.floor(x), Math.floor(y), k);
      else this.circle(x, y, t / 2, k);
    }
    return this;
  }

  // Polyline through points.
  path(pts, k, t = 1) {
    for (let i = 1; i < pts.length; i++) this.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], k, t);
    return this;
  }

  // Stamp a pattern: rows of chars, '.' = skip. Top-left at integer (x, y). Mirrors as a whole.
  stamp(rows, x, y, map = {}) {
    rows.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      const k = ch === '_' ? null : (map[ch] ?? ch);
      const px = this.mx ? this.w - 1 - (x + c) : x + c;
      this.put(px, y + r, k);
    }));
    return this;
  }

  // Shift every pixel (used to re-centre a finished sprite).
  shift(dx, dy) {
    const g = Array.from({ length: this.h }, () => Array(this.w).fill(null));
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = this.g[y][x];
      if (v != null && y + dy >= 0 && y + dy < this.h && x + dx >= 0 && x + dx < this.w) g[y + dy][x + dx] = v;
    }
    for (let y = 0; y < this.h; y++) this.g[y] = g[y];
    return this;
  }

  rows() { return this.g.map((r) => r.map((v) => v ?? '.').join('')); }
}

// Keys that are drawn flat (no auto shading): eyes, whites, blush, mouth, sparkles, outline.
export const FLAT_KEYS = new Set(['e', 'w', 'k', 'm', 'n', 'o', 'i', 'p', 'z']);
// Keys drawn without the automatic outline (glows, floating zZ letters).
export const NO_OUTLINE = new Set(['p', 'z']);

export const BASE_PALETTE = {
  e: '#2b1d3a', // eye
  w: '#ffffff', // eye shine / white
  k: '#ff9fbf', // blush
  m: '#5a2a3a', // mouth
  n: '#ffffff', // flat white (teeth, sparkles)
  o: '#3b2142', // hand-drawn outline/detail
  p: '#ffe36e', // flat glow
};

// Light and shade for a key's pixel, from its position in its connected region (light from top-left).
// Returns a grid of -1 (shade), 0, +1 (light). Pure, so it can be tested in Node.
export function shadeMap(grid) {
  const h = grid.length; const w = grid[0].length;
  const out = Array.from({ length: h }, () => Array(w).fill(0));
  const seen = Array.from({ length: h }, () => Array(w).fill(false));
  for (let y0 = 0; y0 < h; y0++) for (let x0 = 0; x0 < w; x0++) {
    const k = grid[y0][x0];
    if (k == null || seen[y0][x0] || FLAT_KEYS.has(k)) continue;
    const cells = []; const stack = [[x0, y0]]; seen[y0][x0] = true;
    let minx = x0; let maxx = x0; let miny = y0; let maxy = y0;
    while (stack.length) {
      const [x, y] = stack.pop();
      cells.push([x, y]);
      minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx; const ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny][nx] && grid[ny][nx] === k) { seen[ny][nx] = true; stack.push([nx, ny]); }
      }
    }
    const bw = Math.max(1, maxx - minx); const bh = Math.max(1, maxy - miny);
    const small = cells.length < 10;
    for (const [x, y] of cells) {
      const t = ((x - minx) / bw) * 0.4 + ((y - miny) / bh) * 0.6; // mostly top-down light
      const same = (dx, dy) => (grid[y + dy]?.[x + dx] ?? null) === k;
      const edgeBR = !same(0, 1) || !same(1, 0);
      const edgeTL = !same(0, -1) || !same(-1, 0);
      if (small) out[y][x] = edgeTL && t < 0.4 ? 1 : 0;
      else if (t > 0.74 || (edgeBR && t > 0.5)) out[y][x] = -1;
      else if (edgeTL && t < 0.42) out[y][x] = 1;
    }
  }
  return out;
}

// Pixels that get the automatic outline: empty, with a filled 4-neighbour.
export function outlineMap(grid) {
  const h = grid.length; const w = grid[0].length;
  return grid.map((row, y) => row.map((v, x) => {
    if (v != null) return null;
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const n = grid[y + dy]?.[x + dx];
      if (n != null && !NO_OUTLINE.has(n)) return n; // glows and zZ letters don't get outlined
    }
    return null;
  }));
}

export const hex = (c) => {
  const s = c.replace('#', '');
  const f = s.length <= 4 ? [...s].map((ch) => ch + ch).join('') : s;
  return [0, 2, 4, 6].map((i) => (i < f.length ? parseInt(f.slice(i, i + 2), 16) : 255));
};

export const mix = (a, b, t) => {
  const A = hex(a); const B = hex(b);
  return `rgba(${[0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * t)).join(',')},${(A[3] / 255).toFixed(3)})`;
};
