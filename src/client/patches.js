// The patch of ground each team stands on in the tall (phone) battle: a small pixel-art oval per Battlefield,
// drawn once and scaled up with crisp pixels.
const PATCHES = {            // [fill, light marks, rim]
  sunny: ['#a9dc78', '#cdf2a0', '#5c9a46'], hush: ['#cfa2e4', '#ead0f6', '#8a5aa8'], hailstorm: ['#a9dcf2', '#e9faff', '#77a6ca'],
  cave: ['#6b5a86', '#9080ac', '#271c36'], treehouse: ['#8cc46a', '#b8e290', '#48753a'], festival: ['#d8c080', '#efdca6', '#84633a'],
  picnic: ['#ffd0dc', '#ffffff', '#dd7496'], swamp: ['#8fb458', '#b8d880', '#36552b'], heatwave: ['#f8d694', '#fff2c8', '#bd7c3e'],
  onsen: ['#d4ccc4', '#f0ebe6', '#776e69'], rainbow: ['#ffffff', '#ffd9ec', '#b3c3ee'], misty: ['#dfe8dc', '#f8fbf6', '#8b998d'],
  idol: ['#8256c8', '#c09cf8', '#ffd24a'],
};
const W = 88; const H = 52;
const cache = new Map();

export function patchUrl(id) {
  const key = PATCHES[id] ? id : 'sunny';
  if (cache.has(key)) return cache.get(key);
  const [fill, light, rim] = PATCHES[key];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const inside = (x, y, inset, lift = 0) => {
    const rx = W / 2 - inset; const ry = (H - 4) / 2 - inset;
    return ((x + 0.5 - W / 2) / rx) ** 2 + ((y + 0.5 - (H - 4) / 2 - lift) / ry) ** 2 <= 1;
  };
  const px = (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); };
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
