// The patch of ground each team stands on in the tall (phone) battle: a small pixel-art oval per Battlefield,
// drawn once and scaled up with crisp pixels.
const PATCHES = {            // [fill, light marks, rim]
  sunny: ['#a9dc78', '#cdf2a0', '#5c9a46'], hush: ['#8c9c98', '#b9c6bd', '#2a3b42'], hailstorm: ['#a9dcf2', '#e9faff', '#77a6ca'],
  cave: ['#6b5a86', '#9080ac', '#271c36'],
  heatwave: ['#f8d694', '#fff2c8', '#bd7c3e'], rainbow: ['#ffffff', '#ffd9ec', '#b3c3ee'],
};
// These pictures are worth seeing, so the teams stand on a see-through clearing: short grass with flowers around it, thin ice with crystals, pale sand with dry grass, smoothed sand with pebbles, or shallows with foam and seashells.
const CLEARINGS = {
  sunny: { ground: '#cdf2a0', edge: ['#ffffff', '#ff8ec6', '#ffc93a', '#b394f0'] },
  hailstorm: { ground: '#7cc8ee', edge: ['#ffffff', '#c4ecff', '#8fd0f4', '#e4f7ff'], ice: true },
  cave: { ground: '#ffe9cc', edge: ['#cf9c8a', '#b88278', '#c9a08c', '#a8766c'], pebbles: true },
  rainbow: { ground: '#c8f4ff', edge: ['#ff9aa8', '#ffd08a', '#ffffff', '#f7b6e0'], shells: true },
  heatwave: { ground: '#fff0cc', edge: ['#f6eecb', '#beb586', '#ded5a8', '#9d956a'], dry: true },
};
const W = 88; const H = 52;

// River Rocks: not a patch under the team but one flat stone, drawn under every beast and trap card.
function stone() {
  const c = document.createElement('canvas');
  c.width = 56; c.height = 24;
  const ctx = c.getContext('2d');
  const ramp = ['#1d2c34', '#33454b', '#4c6062', '#6b7f7d', '#8c9c98', '#a9b8b0', '#cdd7cb'];
  const rnd = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return n - Math.floor(n); };
  for (let x = 0; x < 56; x++) {
    const t = (x + 0.5 - 28) / (26 + 0.8 * Math.sin(x * 0.7));
    if (Math.abs(t) >= 1) continue;
    const r = Math.sqrt(1 - Math.abs(t) ** 2.4);
    const top = Math.round(8 - 7 * r + 0.7 * Math.sin(x * 0.55)); const lip = Math.round(8 + 6.5 * r); const foot = Math.round(11 + 8 * r);
    for (let y = top; y <= foot; y++) {
      const side = y > lip;
      let k = side ? 2 - Math.min(2, Math.floor((y - lip) / 2)) : 4;
      if (!side && (y === top || y === top + 1 && x % 5)) k = 6;                                     // the light upper edge
      else if (!side) k += Math.sin(x * 0.4 + y * 1.1) + Math.sin(x * 0.17 - y * 0.6) > 0.9 ? 1 : rnd(x, y) > 0.9 ? -1 : 0;
      else if (rnd(x >> 1, y) > 0.8) k += 1;
      if (y === lip) k = 5;
      ctx.fillStyle = ramp[Math.max(0, Math.min(6, k))]; ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = 'rgba(20, 44, 54, .5)'; ctx.fillRect(x, foot + 1, 1, 2);                         // its shade in the water
    if (rnd(x >> 2, 3) > 0.3) { ctx.fillStyle = '#b9dcdc'; ctx.fillRect(x, foot + 1, 1, 1); }        // where the water meets it
  }
  for (const [x, y] of [[9, 6], [10, 6], [11, 7], [8, 7], [45, 10], [46, 10], [44, 11]]) { ctx.fillStyle = y % 2 ? '#5a7c48' : '#86a45c'; ctx.fillRect(x, y, 1, 1); }   // moss
  return c.toDataURL();
}
const cache = new Map();

export function patchUrl(id) {
  const key = PATCHES[id] ? id : 'sunny';
  if (cache.has(key)) return cache.get(key);
  if (key === 'hush') { cache.set(key, stone()); return cache.get(key); }
  const [fill, light, rim] = PATCHES[key];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const inside = (x, y, inset, lift = 0) => {
    const rx = W / 2 - inset; const ry = (H - 4) / 2 - inset;
    return ((x + 0.5 - W / 2) / rx) ** 2 + ((y + 0.5 - (H - 4) / 2 - lift) / ry) ** 2 <= 1;
  };
  const px = (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); };
  const clearing = CLEARINGS[key];
  if (clearing) {
    for (let y = 8; y < H; y++) for (let x = 0; x < W; x++) if (inside(x, y, 5) || (inside(x, y, 2) && (x + y) % 2)) { ctx.globalAlpha = Math.min(0.42, (y - 7) * 0.03); px(x, y, clearing.ground); }   // fades out at the far side
    ctx.globalAlpha = 1;
    const n = 34;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2; if (Math.sin(a) < -0.5) continue; const wob = [0, 2, 1, 3, 0.5][i % 5];
      const x = Math.round(W / 2 + Math.cos(a) * (W / 2 - 3 - wob)); const y = Math.round((H - 4) / 2 + Math.sin(a) * ((H - 4) / 2 - 3 - wob));
      const col = clearing.edge[(i * 7 + (i >> 2)) % 4];
      if (clearing.shells) {                                                      // foam, and a fan-shaped shell here and there
        if (i % 4) { for (let k = 0; k < 2 + (i % 3); k++) px(x + k - 1, y, k % 3 === 2 ? '#d8e6ee' : '#ffffff'); continue; }
        px(x, y - 1, '#fffaf0'); px(x + 1, y - 1, col); for (let k = -1; k < 3; k++) px(x + k, y, k % 2 ? col : '#fffaf0'); px(x, y + 1, col); px(x + 1, y + 1, '#7a6a88');
        continue;
      }
      if (clearing.pebbles) {                                                     // round stones, lit from the far side
        if (i % 2) continue;
        const wide = i % 3 ? 2 : 3;
        for (let k = 0; k < wide; k++) { px(x + k, y - 1, k < wide - 1 ? '#fce6cc' : col); px(x + k, y, col); px(x + k, y + 1, '#85555a'); }
        continue;
      }
      if (clearing.dry) {                                                         // a tuft of dry grass, or a pebble
        if (i % 4 === 1) { px(x, y, '#fde9c6'); px(x + 1, y, '#b98559'); px(x, y + 1, '#8d6450'); px(x + 1, y + 1, '#8d6450'); continue; }
        const tall = i % 3 ? 2 : 3;
        for (let k = 0; k < tall; k++) { px(x, y - k, col); px(x - 1 - (k > 1), y - k, '#f6eecb'); px(x + 1 + (k > 1), y - k, '#7d7757'); }
        px(x + 1, y + 1, rim); px(x + 2, y + 1, rim);
        continue;
      }
      if (clearing.ice) {                                                         // a crystal, tall or small, lit from the left
        const tall = i % 3 ? 1 : 3;
        for (let k = 0; k <= tall; k++) { px(x, y - k, k === tall ? '#ffffff' : col); if (k < tall) px(x + 1, y - k, rim); }
        px(x, y + 1, rim); px(x + 1, y + 1, rim);
        continue;
      }
      px(x, y + 1, rim); px(x + 1, y + 2, rim);                                   // leaves
      if (i % 3) { px(x, y, col); continue; }                                     // a bud
      px(x - 1, y, col); px(x + 1, y, col); px(x, y - 1, col); px(x, y + 1, col); // an open flower
      px(x, y, col === '#ffc93a' ? '#c8641a' : '#ffd84a');
    }
    cache.set(key, c.toDataURL());
    return cache.get(key);
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (inside(x, y, 2)) {
        // A lit upper edge, then flat ground with short marks in staggered rows.
        const edge = !inside(x, y, 4) && y < H / 2;
        const mark = inside(x, y, 7) && y % 7 === 4 && (x * 5 + y * 11) % 23 < 3 + (y % 2);
        px(x, y, edge || mark ? light : fill);
      } else if (inside(x, y, 0) || inside(x, y, 0, 4)) px(x, y, rim);      // rim, thicker at the bottom
    }
  }
  cache.set(key, c.toDataURL());
  return cache.get(key);
}
