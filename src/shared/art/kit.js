// Shared chibi parts: eyes, mouths, blush, and a pair-stamper that keeps eye shines on the top-left.
export const EYES = {
  big: ['.ee.', 'ewee', 'eeee', '.ee.'],
  tall: ['.ee.', 'ewee', 'eeee', 'eeee', '.ee.'],
  small: ['we', 'ee'],
  closed: ['.ee.', 'e..e'],
  sleepy: ['e..e', '.ee.'],
  snooze: ['e...e', 'ee.ee', '.eee.'],
  gold: ['.ii.', 'iwei', 'iiei', '.ii.'],
  fierce: ['ee..', 'ewee', 'eeee', '.ee.'],
  // Tamers (48×48): lash line, shine, iris
  tamer: ['.eee.', 'eeeee', 'ewwie', 'ewiie', 'eiiie', 'eiine', '.eee.'],
  tamerClosed: ['.....', '.eee.', 'e...e'],
  tamerSly: ['.....', 'eeeee', 'ewwie', 'eiiie', 'eiine', '.eee.'],
};

export const MOUTHS = {
  cat: ['m.m.m', '.m.m.'],
  smile: ['m..m', '.mm.'],
  open: ['.mm.', 'mkkm', '.mm.'],
  o: ['mm', 'mm'],
  dot: ['m'],
  fang: ['m...m', '.mmm.', '.n...'],
  fangs: ['m...m', '.mmm.', '.n.n.'],
  grin: ['mmmmm', '.nnn.', '..m..'],
  wide: ['m.......m', '.mmmmmmm.'],
  beakLine: ['mmmm'],
};

// Stamp a pattern on both sides of the centre line without mirroring it.
export function pair(p, rows, y, leftX, map = {}) {
  const w = Math.max(...rows.map((r) => r.length));
  p.stamp(rows, leftX, y, map);
  p.stamp(rows, p.w - w - leftX, y, map);
}

export function centered(p, rows, y, map = {}, cx = p.w / 2) {
  const w = Math.max(...rows.map((r) => r.length));
  p.stamp(rows, Math.floor(cx - w / 2), y, map);
}

// Eyes centred dx pixels from the middle; mouth and blush placed under them.
export function face(p, { y = 16, dx = 4, eye = 'big', mouth = 'cat', my, blush = true, by, bdx, map = {} } = {}) {
  const e = EYES[eye];
  const w = Math.max(...e.map((r) => r.length));
  const cx = p.w / 2;
  pair(p, e, y, Math.round(cx - dx - w / 2), map);
  if (mouth) centered(p, MOUTHS[mouth], my ?? y + e.length + 1, map);
  if (blush) {
    const bl = Math.round(cx - (bdx ?? dx + 3) - 1);
    pair(p, ['kk'], by ?? y + e.length, bl);
  }
}
