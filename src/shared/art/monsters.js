// The 48 card monsters as 32×32 chibi pixel recipes. Draw order: back parts → feet → body → face → front props.
// Palette keys: b body, c cream/belly, a accent, d detail, f flame/fx, g extra, h horn; e/w/k/m/n/o/p/i are flat
// (eye, white, blush, mouth, white, outline, glow, iris). Shading and the outline are added when rendered.
import { face, centered } from './kit.js';

const body = (p, x = 16, y = 20, rx = 10, ry = 8.5, k = 'b') => p.ellipse(x, y, rx, ry, k);
const belly = (p, y = 24, rx = 5.5, ry = 3.8, k = 'c', on = ['b']) => p.ellipse(16, y, rx, ry, k, on);
const feet = (p, dx = 5, y = 28.3, k = 'b', rx = 2.6, ry = 1.8) => p.both((q) => q.ellipse(16 - dx, y, rx, ry, k));
// Scalloped lion mane ringing the face.
const mane = (p) => {
  p.circle(16, 15.5, 9.6, 'a');
  for (let t = 0; t < 12; t++) { const a = (t / 12) * Math.PI * 2; p.circle(16 + Math.cos(a) * 9.4, 15.5 + Math.sin(a) * 9.4, 2.2, 'a'); }
};
const sparkle = (p, x, y) => p.stamp(['.p.', 'ppp', '.p.'], x, y);
// Pony template (front view): legs, body, big head.
const pony = (p, k = 'b') => {
  p.both((q) => q.rect(10, 23, 3.2, 7, k));
  p.ellipse(16, 24, 8, 5.2, k);
  p.circle(16, 13.5, 8.2, k);
};

export const MONSTERS = {
  // ---------------- Neutral ----------------
  'jackalope-hop': {
    pal: { b: '#c9a27a', c: '#fff3e0', a: '#ffb3c6', d: '#8a6040' },
    draw(p) {
      p.both((q) => { q.ellipse(9.5, 8, 2.4, 6.2, 'b'); q.ellipse(9.5, 8.6, 1.1, 4.2, 'a'); });
      p.both((q) => { q.path([[14.5, 12], [13.5, 4]], 'd'); q.path([[14, 7.5], [11.8, 5]], 'd'); });
      feet(p); body(p, 16, 21, 9.5, 8); belly(p, 25);
      face(p, { y: 17, dx: 4 });
    },
  },
  'tanuki-trickster': {
    pal: { b: '#a88a6e', c: '#f1e2cc', d: '#6b5444', a: '#7bc96f', g: '#5a4538' },
    draw(p) {
      p.ellipse(26, 24, 4, 3.2, 'g'); p.rect(27, 22, 1, 4, 'b', ['g']);
      p.both((q) => { q.circle(9, 12, 3, 'g'); q.circle(9, 12.5, 1.3, 'c'); });
      feet(p); body(p); belly(p);
      p.both((q) => q.ellipse(11.6, 18, 3.6, 2.7, 'd', ['b']));
      face(p, { y: 16, dx: 4.5, mouth: 'cat', my: 22 });
      p.dots([[15, 20], [16, 20]], 'm');
      p.poly([[13, 11.5], [18, 3.5], [20.5, 9.5]], 'a'); p.line(14, 11, 18, 6, 'g');
    },
  },
  wolpertinger: {
    pal: { b: '#d98b4a', c: '#ffe6c8', d: '#8a5a34', a: '#f4f0ff', g: '#b8693a' },
    draw(p) {
      p.ellipse(25, 13, 5, 7, 'g');
      p.both((q) => q.ellipse(5, 19, 3, 4.5, 'a'));
      p.both((q) => { q.path([[13.5, 11], [12.5, 4.5]], 'd'); q.path([[13, 7], [10.5, 5]], 'd'); });
      p.both((q) => q.poly([[7.5, 14], [9, 8], [12.5, 12]], 'b'));
      feet(p); body(p); belly(p);
      face(p, { y: 16, dx: 4.5 });
    },
  },
  'mimic-box': {
    pal: { b: '#a86b3c', a: '#f2c14e', d: '#3a1a2a', i: '#ffe36e' },
    draw(p) {
      p.poly([[5, 12.5], [6, 7], [26, 7], [27, 12.5]], 'b'); p.rect(5, 11, 22, 1.5, 'a');
      p.rect(6, 12.5, 20, 5, 'd');
      p.rect(5, 17.5, 22, 12, 'b'); p.rect(5, 17.5, 22, 1.2, 'a');
      p.both((q) => q.rect(5, 17.5, 1.5, 12, 'a'));
      p.dots([[7, 17], [9, 17], [22, 17], [24, 17], [7, 12], [9, 12], [22, 12], [24, 12]], 'n');
      face(p, { y: 13, dx: 5, eye: 'gold', mouth: null, blush: false });
      p.ellipse(16, 18.5, 2.4, 2.2, 'k');
      p.rect(14.5, 22, 3, 4, 'a'); p.dot(15, 23, 'o'); p.dot(16, 23, 'o'); p.dot(15, 24, 'o');
      p.both((q) => q.ellipse(9, 29.6, 2, 1, 'd'));
    },
  },
  'griffin-cub': {
    pal: { b: '#e0b060', c: '#ffffff', a: '#ffb02a', d: '#a06a3a' },
    draw(p) {
      p.both((q) => q.poly([[9, 18], [1.5, 12], [2, 17], [1, 20], [5, 24], [9, 24]], 'd'));
      p.ellipse(26, 26, 2.2, 2.2, 'd');
      feet(p, 5, 29, 'a', 2.2, 1.4); p.ellipse(16, 23.5, 8.5, 6.2, 'b');
      p.both((q) => q.poly([[9.5, 11], [8, 3.5], [12.5, 8]], 'c'));
      p.ellipse(16, 13.5, 8, 7, 'c');
      face(p, { y: 11, dx: 4, mouth: null, by: 16 });
      p.poly([[13.5, 15.5], [18.5, 15.5], [16, 19.5]], 'a');
    },
  },
  'sphinx-kitty': {
    pal: { b: '#e8c48a', c: '#fff1d6', a: '#3b6fd1', d: '#f2c14e', i: '#3fb8a8' },
    draw(p) {
      p.both((q) => { q.poly([[16, 7], [6, 9], [3.5, 23], [9.5, 23]], 'd'); for (const y of [11, 14, 17, 20]) q.rect(2, y, 8, 1, 'a', ['d']); });
      p.both((q) => q.poly([[8, 12], [9, 4], [13.5, 9]], 'b'));
      feet(p); body(p, 16, 20.5, 9.5, 8.5); belly(p);
      p.rect(7, 11, 18, 2, 'a', ['b']); p.dot(15, 11, 'p'); p.dot(16, 11, 'p');
      face(p, { y: 15, dx: 4, eye: 'gold' });
    },
  },
  'manticore-pup': {
    pal: { b: '#eda05a', l: '#e08f4c', c: '#ffe0b8', a: '#c8453a', d: '#8a4aa8', g: '#b05a8a' },
    draw(p) {
      p.path([[23, 25], [28.5, 21], [28.5, 12], [25, 8]], 'd', 2.6); p.poly([[22, 5], [27, 4.5], [24, 9.5]], 'd');
      p.both((q) => q.poly([[8, 17], [1, 10], [2.5, 15], [1, 18], [6, 21]], 'g'));
      feet(p, 4.5, 29); p.ellipse(16, 26, 7.5, 4, 'l');
      mane(p);
      p.both((q) => q.circle(10.5, 8.5, 2.3, 'b'));
      p.circle(16, 15.5, 7, 'b');
      p.ellipse(16, 19, 3.2, 2, 'c');
      face(p, { y: 11, dx: 3.5, mouth: 'cat', my: 19, by: 16, bdx: 5.5 });
      p.dots([[15, 17], [16, 17]], 'm');
    },
  },
  'chimi-chan': {
    pal: { b: '#f2c94c', l: '#e8bb3c', a: '#e07a3a', c: '#fff2cc', d: '#7a5af0', g: '#5cbf6a', h: '#efe3c8' },
    draw(p) {
      p.both((q) => q.poly([[9, 15], [1, 6], [2, 12], [0.5, 15], [4, 17], [2, 21], [8, 21]], 'd'));
      p.path([[23, 26], [28.5, 24.5], [29.5, 19], [27.5, 16.5]], 'g', 2.6);
      p.circle(27.5, 15, 2.2, 'g'); p.dot(28, 14, 'e');
      feet(p, 4.5, 29); p.ellipse(16, 26, 7.5, 4, 'l');
      mane(p);
      p.both((q) => q.path([[12, 9], [10, 4.5], [7, 3.5], [6, 6]], 'h', 2));
      p.circle(16, 15.5, 7, 'b');
      p.ellipse(16, 19, 3.2, 2, 'c');
      face(p, { y: 11, dx: 3.5, mouth: 'cat', my: 19, by: 16, bdx: 5.5 });
      p.dots([[15, 17], [16, 17]], 'm');
      sparkle(p, 1, 25); sparkle(p, 28, 4);
    },
  },

  // ---------------- Wind ----------------
  'pixie-pop': {
    pal: { b: '#8fe0c0', a: '#c8f4ffcc', d: '#4fb39a', c: '#ffffff' },
    draw(p) {
      p.both((q) => { q.ellipse(7.5, 11.5, 6, 4.3, 'a'); q.ellipse(8.5, 20, 5, 3.4, 'a'); q.path([[13, 13], [4, 10]], 'd'); });
      p.both((q) => { q.path([[14, 12], [12, 6], [11, 4]], 'd'); q.dot(10, 3, 'p'); });
      p.ellipse(16, 26, 2.2, 3.4, 'b');
      p.ellipse(16, 18, 6.2, 6.6, 'b');
      face(p, { y: 15, dx: 3, mouth: 'smile', bdx: 5 });
    },
  },
  'cloud-lamb': {
    pal: { c: '#ffffff', b: '#e2d6ff', a: '#f0c87a', d: '#8a7ac0' },
    draw(p) {
      p.both((q) => q.rect(10, 24, 2.6, 6, 'd'));
      for (const [x, y, r] of [[16, 18, 9], [8.5, 20, 5], [23.5, 20, 5], [11.5, 12, 4.5], [20.5, 12, 4.5], [16, 24, 7.5]]) p.circle(x, y, r, 'c');
      p.ellipse(16, 19.5, 6, 5.4, 'b');
      p.both((q) => { q.circle(9, 15.5, 2.6, 'a'); q.dot(9, 15, 'o'); });
      p.circle(16, 13.5, 2.6, 'c');
      face(p, { y: 17, dx: 3, mouth: 'cat', bdx: 5, by: 21 });
    },
  },
  'gale-swallow': {
    pal: { b: '#3a4f9a', c: '#ffffff', a: '#e8503a', d: '#f2c14e' },
    draw(p) {
      p.both((q) => q.poly([[14, 23], [9.5, 31], [16, 26]], 'b'));
      p.both((q) => q.poly([[8, 15], [0.5, 22], [3, 24.5], [9, 22]], 'b'));
      p.circle(16, 17, 9, 'b');
      p.ellipse(16, 22, 6, 4.6, 'c', ['b']);
      p.both((q) => q.circle(11.5, 14.6, 3, 'c'));
      face(p, { y: 13, dx: 4.5, mouth: null, by: 17, bdx: 6.5 });
      p.ellipse(16, 19.6, 2.6, 1.2, 'a');
      p.poly([[14.5, 16.5], [17.5, 16.5], [16, 19]], 'd');
    },
  },
  'nimbus-puff': {
    pal: { b: '#f4f9ff', a: '#bcd4ff' },
    draw(p) {
      for (const [x, y, r] of [[10, 23, 6], [22, 23, 6], [16, 25, 6.5]]) p.circle(x, y, r, 'a');
      for (const [x, y, r] of [[16, 17.5, 9], [7.5, 20, 5], [24.5, 20, 5], [11, 12, 5], [21, 12.5, 4.6]]) p.circle(x, y, r, 'b');
      face(p, { y: 16, dx: 4, mouth: 'smile' });
      p.stamp(['.n', 'nn'], 27, 26); p.stamp(['n.', 'nn'], 4, 27);
    },
  },
  'roc-chick': {
    pal: { b: '#ffd84a', c: '#fffaf0', a: '#ff9a3a', d: '#f0b020' },
    draw(p) {
      p.path([[16, 9], [15, 3.5], [17, 5.5], [18.5, 2.5]], 'd', 1.6);
      p.both((q) => q.ellipse(6, 18.5, 2.6, 4.2, 'd'));
      p.circle(16, 17, 9.5, 'b');
      p.poly([[5.5, 23], [8, 20], [11, 23], [14, 20], [17, 23], [20, 20], [23, 23], [26, 20], [27, 23], [25.5, 29.5], [6.5, 29.5]], 'c');
      face(p, { y: 13, dx: 4, mouth: null, by: 17 });
      p.poly([[14, 17], [18, 17], [16, 19.6]], 'a');
    },
  },
  'pegasus-pal': {
    pal: { b: '#fbf7ff', c: '#ffe4f0', a: '#bfe2ff', d: '#ff9ad5', g: '#8fcaff' },
    draw(p) {
      p.both((q) => q.poly([[9, 18], [0.5, 9], [1.5, 14], [0.5, 17], [3, 18.5], [2, 22], [9, 23]], 'a'));
      p.both((q) => q.poly([[10, 9], [10, 2.5], [13.5, 7]], 'b'));
      pony(p);
      p.path([[22.5, 8], [25, 12], [23.5, 16], [25.5, 20]], 'g', 2.4);
      p.ellipse(16, 7, 4.5, 2.6, 'd'); p.circle(12.5, 8, 2, 'g');
      p.ellipse(16, 17.5, 4.6, 3, 'c'); p.dots([[14, 17], [17, 17]], 'm');
      face(p, { y: 10, dx: 3.5, mouth: null, by: 14, bdx: 6 });
    },
  },
  raiju: {
    pal: { b: '#ffe04a', a: '#3a7aff', c: '#fff8c8' },
    draw(p) {
      p.path([[23, 25], [28.5, 22], [25.5, 19], [30, 14.5], [27, 12]], 'a', 2.6);
      p.both((q) => { q.poly([[7, 14], [7, 3.5], [13, 10]], 'b'); q.poly([[7, 7], [7, 3.5], [9, 6]], 'a'); });
      feet(p); body(p); belly(p);
      p.both((q) => q.poly([[5.5, 17], [10, 18.5], [5.5, 20.5]], 'a', ['b']));
      p.poly([[16.5, 11], [14, 14.5], [16, 14.5], [15, 17], [18, 13], [16, 13], [17.5, 11]], 'a', ['b']);
      face(p, { y: 15, dx: 4.5, eye: 'fierce' });
    },
  },
  snoozala: {
    // Same chubby build as Kuma-don: a grey koala hugging a little cloud.
    pal: { b: '#a8a8bc', c: '#f4f4fa', d: '#3b3b4a', g: '#dcecff', a: '#a8c4f4', z: '#6a7cff' },
    draw(p) {
      p.both((q) => { q.circle(7.5, 10, 4.6, 'b'); q.circle(7.5, 10.5, 2.8, 'c'); });
      feet(p); body(p, 16, 20, 10.5, 9); belly(p, 25.5, 6, 3.4);
      p.ellipse(16, 19.5, 2, 2.5, 'd');
      face(p, { y: 14, dx: 5, mouth: null, by: 18, bdx: 7.5 });
      // a cloud held at the side, like Kuma-don's honey pot
      for (const [x, y, r] of [[22.5, 25.5, 3.4], [25.5, 23.5, 3.6], [28.5, 25.5, 2.8], [25.5, 27, 3.2]]) p.circle(x, y, r, 'g');
      p.ellipse(25.5, 28.6, 4, 1.2, 'a', ['g']);
      p.stamp(['zzzzz', '...zz', '..zz.', '.zz..', 'zzzzz'], 18, 0); p.stamp(['zzzz', '..z.', '.z..', 'zzzz'], 13, 5);
      sparkle(p, 1, 2); sparkle(p, 27, 3);
    },
  },

  // ---------------- Earth ----------------
  'rock-mole': {
    pal: { b: '#8a6a5a', c: '#f0c8b0', d: '#a8aeb8', a: '#ff8fa8' },
    draw(p) {
      p.poly([[9.5, 12], [12.5, 5], [19, 4], [23, 8], [22.5, 12]], 'd');
      feet(p, 5, 28.5, 'c');
      body(p, 16, 20.5);
      p.both((q) => { q.ellipse(6.5, 24, 3, 2.6, 'c'); q.dots([[5, 25], [7, 25]], 'o'); });
      belly(p, 25, 4.5, 3);
      face(p, { y: 16, dx: 4.5, eye: 'small', mouth: 'cat', my: 22, by: 19 });
      p.ellipse(16, 20, 2, 1.4, 'a');
    },
  },
  'dillo-roller': {
    pal: { b: '#efc8a8', a: '#c0925e', g: '#8a6040', c: '#f4e8d0' },
    draw(p) {
      p.both((q) => q.ellipse(6.5, 27, 2.6, 2, 'b'));
      for (const x of [6, 10, 14, 18, 22]) p.poly([[x, 10], [x + 2, 4.5], [x + 4, 10]], 'c');
      p.ellipse(16, 15.5, 12, 7.5, 'a');
      for (const y of [10, 13.5, 17]) p.rect(3, y, 26, 1.3, 'g', ['a']);
      p.ellipse(16, 22.5, 8, 6.4, 'b');
      p.both((q) => q.ellipse(9.5, 17.5, 1.8, 2.6, 'b'));
      face(p, { y: 19, dx: 3.5, mouth: null, bdx: 5.5, by: 23 });
      p.ellipse(16, 25.5, 1.6, 1.1, 'm');
    },
  },
  'burrow-badger': {
    pal: { b: '#7a7a8a', c: '#ffffff', d: '#2e2e3a', a: '#d8b090' },
    draw(p) {
      p.both((q) => q.circle(9, 12, 2.6, 'd'));
      feet(p, 5, 28.4, 'd');
      body(p);
      p.ellipse(16, 18, 8.4, 6.6, 'c', ['b']);
      p.both((q) => q.poly([[9.5, 11], [13.5, 11.5], [14, 17], [10, 16.5]], 'd', ['c', 'b']));
      p.both((q) => { q.ellipse(7, 25, 2.6, 2.2, 'a'); q.dots([[6, 26], [8, 26]], 'o'); });
      face(p, { y: 16, dx: 4.5, mouth: 'cat', my: 22, by: 20 });
      p.dots([[15, 20], [16, 20]], 'm');
    },
  },
  'mossback-tortoise': {
    pal: { b: '#b4c878', a: '#6a9a4a', d: '#4a7a34', g: '#9ad87a' },
    draw(p) {
      p.both((q) => q.ellipse(7.5, 27, 3, 2.3, 'b'));
      p.ellipse(16, 17.5, 12.5, 9.5, 'a');
      p.path([[8, 13], [11, 10], [16, 9], [21, 10], [24, 13]], 'd'); p.path([[16, 9], [16, 15]], 'd');
      for (const [x, y, r] of [[11.5, 10, 3], [17, 8.5, 3.6], [21.5, 10.5, 2.6]]) p.circle(x, y, r, 'g');
      p.stamp(['.k.', 'kpk', '.k.'], 16, 4);
      p.ellipse(16, 22, 7, 5.6, 'b');
      face(p, { y: 19, dx: 3, mouth: 'smile', my: 24, bdx: 5.2, by: 23 });
    },
  },
  'cockatrice-chick': {
    pal: { b: '#d0d0de', g: '#a8a8bc', a: '#e8403a', c: '#f2c14e', d: '#6ab04a' },
    draw(p) {
      p.path([[23, 24], [28.5, 25], [29.5, 20], [27.5, 17]], 'd', 2.6); p.circle(27.5, 15.5, 2.1, 'd'); p.dot(28, 15, 'e');
      for (const [x, y, r] of [[13.5, 7.5, 2], [16.5, 6, 2.3], [19.3, 7.6, 1.8]]) p.circle(x, y, r, 'a');
      p.both((q) => q.path([[13, 26], [12, 30], [10, 30.5]], 'c'));
      p.circle(16, 17.5, 9.5, 'b');
      p.both((q) => q.ellipse(7.5, 20, 2.4, 4.4, 'g'));
      face(p, { y: 13, dx: 4, mouth: null, by: 17 });
      p.poly([[14, 17], [18, 17], [16, 19.5]], 'c'); p.ellipse(16, 21, 1.1, 1.4, 'a');
    },
  },
  'rhino-ram': {
    pal: { b: '#8a9ab8', c: '#c8d4e8', a: '#8af0ff' },
    draw(p) {
      p.both((q) => q.poly([[8, 13.5], [7, 7], [11.5, 11]], 'b'));
      feet(p); body(p, 16, 20.5, 10.5, 8.5);
      p.ellipse(16, 23.5, 6, 4.4, 'c');
      p.dots([[14, 24], [17, 24]], 'm');
      p.poly([[13.5, 20.5], [16, 8], [18.5, 20.5]], 'a');
      p.dots([[15, 15], [15, 16], [16, 11], [15, 18]], 'n');
      face(p, { y: 14, dx: 5.5, eye: 'small', mouth: null, by: 18, bdx: 7 });
    },
  },
  'basil-lisk': {
    pal: { b: '#5aa05a', c: '#d8f0a8', a: '#f2c14e', d: '#3a7a3a', i: '#ff5a5a' },
    draw(p) {
      p.ellipse(16, 27.5, 11, 3.4, 'b'); p.ellipse(16, 23.8, 8.5, 3, 'b');
      p.rect(13, 17, 6, 7, 'b'); p.rect(14.5, 18, 3, 9, 'c', ['b']);
      p.dots([[8, 27], [11, 28], [21, 28], [24, 27], [10, 24], [22, 24]], 'd');
      p.circle(16, 12.5, 8, 'b');
      p.poly([[10, 7.5], [10.5, 1.5], [13, 4.5], [16, 0.5], [19, 4.5], [21.5, 1.5], [22, 7.5]], 'a');
      p.dot(15, 5, 'k'); p.dot(16, 5, 'k');
      face(p, { y: 10, dx: 4, eye: 'gold', mouth: null, by: 14 });
      p.dots([[16, 17], [15, 18], [17, 18]], 'k');
    },
  },
  'kuma-don': {
    pal: { b: '#9a6a44', c: '#e8c8a0', a: '#f2b030', d: '#c87a2a', g: '#ffd85a' },
    draw(p) {
      p.both((q) => { q.circle(8.5, 10, 3.6, 'b'); q.circle(8.5, 10.4, 1.8, 'c'); });
      feet(p); body(p, 16, 20, 10.5, 9); belly(p, 25.5, 6, 3.4);
      p.ellipse(16, 20.5, 4.2, 3.2, 'c'); p.ellipse(16, 19.2, 1.7, 1.1, 'm');
      face(p, { y: 14, dx: 4.5, mouth: 'cat', my: 21, by: 18, bdx: 7.5 });
      p.ellipse(24, 25.5, 4.5, 4, 'a'); p.rect(20.5, 20.5, 7, 1.6, 'd'); p.ellipse(23, 22, 2, 1, 'g');
      sparkle(p, 1, 2); sparkle(p, 27, 3);
    },
  },

  // ---------------- Water ----------------
  'bubble-axolotl': {
    pal: { b: '#ffb8d0', a: '#e8508a', c: '#ffe4ee', g: '#bfeaff' },
    draw(p) {
      p.both((q) => { q.ellipse(5, 11, 2.8, 1.4, 'a'); q.ellipse(4, 15.5, 3, 1.4, 'a'); q.ellipse(5, 20, 2.8, 1.4, 'a'); });
      feet(p); body(p, 16, 19.5, 10.5, 8.5); belly(p);
      face(p, { y: 16, dx: 6, eye: 'small', mouth: 'wide', my: 20, by: 19, bdx: 8 });
      p.circle(27, 5, 2.6, 'g'); p.dot(26, 4, 'n');
    },
  },
  'kappa-kid': {
    pal: { b: '#7ac870', a: '#f2c14e', c: '#cdeeff', d: '#3a8a5a', g: '#5a9a4a' },
    draw(p) {
      p.ellipse(16, 22, 11.5, 8, 'g');
      feet(p); body(p, 16, 20, 9.5, 8.5);
      p.ellipse(16, 11, 8.5, 4.2, 'd');
      p.both((q) => q.poly([[8, 11], [6, 15.5], [10.5, 13]], 'd'));
      p.ellipse(16, 9.5, 5, 2.4, 'c'); p.dot(14, 9, 'n');
      face(p, { y: 15, dx: 4, mouth: null, by: 19 });
      p.ellipse(16, 21, 3.4, 1.9, 'a'); p.rect(13, 20.5, 6, 0.8, 'm', ['a']);
    },
  },
  'shellcrab-guard': {
    pal: { b: '#ee6a4e', c: '#ffd0b8' },
    draw(p) {
      p.both((q) => { q.path([[8.5, 24], [4, 28]], 'b'); q.path([[9.5, 26], [6.5, 30]], 'b'); });
      p.both((q) => { q.line(9, 19, 5.5, 15, 'b', 2.2); q.circle(4.8, 12.5, 4.2, 'b'); q.poly([[2.5, 8], [5.5, 12], [1, 12.5]], null); });
      p.both((q) => q.line(12.5, 16, 12.5, 10, 'b', 1.6));
      p.ellipse(16, 21, 10, 7, 'b'); belly(p, 24.5, 5, 2.4);
      p.both((q) => q.circle(12.5, 9, 2.6, 'n'));
      p.stamp(['we', 'ee'], 11, 8); p.stamp(['we', 'ee'], 19, 8);
      centered(p, ['m..m', '.mm.'], 20); p.stamp(['kk'], 8, 20); p.stamp(['kk'], 22, 20);
    },
  },
  'kelpie-kun': {
    pal: { b: '#5ac8c0', c: '#c8f4ee', a: '#3a9a5a', d: '#a0e8ff' },
    draw(p) {
      p.both((q) => q.poly([[9.5, 9], [5, 2], [12.5, 6]], 'd'));
      pony(p);
      p.path([[22.5, 7], [25, 10], [23, 14], [25.5, 18], [23.5, 22]], 'a', 2.4);
      p.ellipse(16, 6.8, 4.5, 2.6, 'a');
      p.ellipse(16, 17.5, 4.6, 3, 'c'); p.dots([[14, 17], [17, 17]], 'm');
      face(p, { y: 10, dx: 3.5, mouth: null, by: 14, bdx: 6 });
    },
  },
  'selkie-seal': {
    pal: { b: '#c8d0dc', c: '#f4f8ff', d: '#8a98ac' },
    draw(p) {
      p.both((q) => q.ellipse(6, 25, 4, 2, 'b'));
      p.ellipse(16, 19, 10, 9.6, 'b'); belly(p, 24, 6, 4);
      p.dots([[9, 13], [11, 11], [22, 12], [20, 10], [24, 15]], 'd');
      face(p, { y: 15, dx: 4.5, mouth: null, by: 19, bdx: 7.5 });
      p.both((q) => q.ellipse(14.4, 21.4, 1.9, 1.5, 'c'));
      p.ellipse(16, 20.2, 1.5, 1, 'm');
      p.both((q) => q.dots([[9, 21], [10, 22], [8, 23]], 'o'));
    },
  },
  'narwhal-lancer': {
    pal: { b: '#6a90d8', c: '#e8f0ff', a: '#fff4d8', d: '#e0c890', g: '#9ab8f0' },
    draw(p) {
      p.poly([[14.6, 11], [16, 0.5], [17.4, 11]], 'a');
      for (const y of [3, 6, 9]) p.rect(14, y, 4, 0.9, 'd', ['a']);
      p.both((q) => q.poly([[7, 21], [0.5, 24], [6, 27]], 'b'));
      body(p, 16, 20, 10.5, 9); p.ellipse(16, 24.5, 7, 4.2, 'c', ['b']);
      p.dots([[10, 13], [12, 12], [20, 12], [22, 13]], 'g');
      face(p, { y: 16, dx: 4.5, mouth: 'smile' });
    },
  },
  'hydra-hatchling': {
    pal: { b: '#4ab8a0', g: '#3aa890', c: '#c8f0d8', a: '#2a7a6a' },
    draw(p) {
      p.both((q) => q.path([[11, 22], [7, 17], [6.5, 13]], 'g', 2.6)); p.path([[16, 20], [16, 11]], 'b', 2.8);
      p.both((q) => { q.ellipse(6.5, 10.5, 4.8, 4, 'g'); q.ellipse(3.5, 12.5, 2.2, 1.6, 'g'); q.dots([[5, 7], [7, 7]], 'a'); q.stamp(['we', 'ee'], 6, 9); q.stamp(['k'], 9, 12); });
      p.ellipse(16, 7, 5, 4.4, 'b'); p.dots([[15, 3], [17, 3], [16, 2]], 'a');
      p.stamp(['we', 'ee'], 13, 6); p.stamp(['we', 'ee'], 17, 6); p.dot(16, 9, 'm'); p.stamp(['k'], 12, 8); p.stamp(['k'], 19, 8);
      feet(p); p.ellipse(16, 24, 9.5, 6.5, 'b'); belly(p, 25.5, 5, 3);
      p.dots([[9, 22], [23, 22]], 'a');
    },
  },
  'kraken-chan': {
    pal: { b: '#cf78dc', c: '#f4d0fa', a: '#7a3aa0', g: '#f2c14e' },
    draw(p) {
      p.both((q) => { q.path([[10, 21], [5, 23], [3, 27.5], [6, 30]], 'b', 3); q.path([[13.5, 23], [11.5, 28.5], [13.5, 30.5]], 'b', 3); });
      p.ellipse(16, 14.5, 10.5, 10, 'b');
      p.dots([[10, 9], [13, 7], [20, 8], [22, 11], [9, 13]], 'c');
      p.poly([[11, 6], [11.5, 1], [14, 3.5], [16, 0], [18, 3.5], [20.5, 1], [21, 6]], 'g');
      face(p, { y: 15, dx: 4.5, mouth: 'o', my: 20, by: 19, bdx: 7.5 });
      sparkle(p, 1, 4); sparkle(p, 27, 14);
    },
  },

  // ---------------- Fire ----------------
  'ember-newt': {
    pal: { b: '#f06a3a', c: '#ffd0a0', a: '#ffd84a', f: '#ffc23a', g: '#e8403a' },
    draw(p) {
      p.path([[23, 25], [28, 23.5], [29, 19.5]], 'b', 3);
      p.poly([[27, 20], [28.5, 11], [31, 15.5], [30.5, 20.5]], 'f'); p.ellipse(29, 18, 1.2, 2, 'g');
      p.both((q) => q.ellipse(7.5, 27, 3, 2, 'b'));
      body(p, 16, 20, 10, 8); belly(p, 24.5, 5, 3);
      p.dots([[9, 15], [11, 13], [22, 14], [20, 12], [24, 18]], 'a');
      face(p, { y: 16, dx: 4.5, mouth: 'smile' });
    },
  },
  'sala-mochi': {
    pal: { b: '#ffdcc8', a: '#ff7a4a', f: '#ffb03a', g: '#e8403a' },
    draw(p) {
      p.poly([[12.5, 13], [14.5, 4], [16.5, 9], [18, 4.5], [20.5, 13]], 'f'); p.poly([[15, 13], [16, 9], [18, 13]], 'g');
      p.both((q) => q.ellipse(10.5, 29.6, 2.2, 1.1, 'a'));
      p.ellipse(16, 21, 12.5, 8.8, 'b');
      p.path([[6, 22], [8, 24], [7, 26]], 'a'); p.path([[25, 21], [24, 24], [26, 25]], 'a');
      face(p, { y: 18, dx: 4.5, eye: 'closed', mouth: 'cat', my: 21, by: 21, bdx: 7.5 });
    },
  },
  'puppy-hellhound': {
    pal: { b: '#5a3a4a', c: '#e8a07a', f: '#ff7a3a', g: '#ffd84a', a: '#c8c8d8', i: '#ffb03a' },
    draw(p) {
      p.poly([[22, 22], [30, 13], [28.5, 19], [31.5, 18.5], [27, 26]], 'f'); p.poly([[24, 22], [28, 17], [27, 23]], 'g');
      p.both((q) => { q.poly([[9.5, 10], [3.5, 5.5], [4.5, 13], [8, 16]], 'f'); q.poly([[8, 11], [5.5, 9], [6, 13]], 'g'); });
      feet(p); body(p);
      p.ellipse(16, 21.5, 4.6, 3, 'c'); p.ellipse(16, 20, 1.6, 1, 'm');
      face(p, { y: 15, dx: 4.5, eye: 'gold', mouth: 'cat', my: 22, by: 19, bdx: 7.5 });
      p.rect(7, 25.5, 18, 2, 'a', ['b', 'c']); p.dots([[9, 27], [13, 27], [18, 27], [22, 27]], 'n');
    },
  },
  'flame-ferret': {
    pal: { b: '#ff9a4a', c: '#fff0dc', a: '#8a4a2a', f: '#ffd84a', g: '#e8403a' },
    draw(p) {
      p.ellipse(26, 19, 3.6, 6.5, 'f'); p.ellipse(26.5, 20.5, 1.8, 3.4, 'g');
      p.both((q) => { q.circle(9.5, 11.5, 2.6, 'b'); q.circle(9.5, 11.8, 1.2, 'c'); });
      feet(p); body(p, 16, 20.5, 9, 8.5);
      p.both((q) => q.ellipse(12, 17.5, 3.2, 2.2, 'a', ['b']));
      p.ellipse(16, 21, 5, 3.4, 'c');
      face(p, { y: 16, dx: 4, mouth: 'cat', my: 21, by: 20, bdx: 6.5 });
      p.dot(15, 20, 'm'); p.dot(16, 20, 'm');
      p.rect(8, 25, 16, 2, 'g', ['b', 'c']);
    },
  },
  'cinder-wyvern': {
    pal: { b: '#e0503a', c: '#ffd0a0', a: '#8a2a4a', d: '#ffd84a', g: '#d0c8d4' },
    draw(p) {
      p.both((q) => q.poly([[9, 16], [1, 6], [2, 12], [0.5, 15], [4, 16.5], [2, 20], [8.5, 21]], 'a'));
      p.path([[23, 25], [28, 27], [30, 23.5]], 'b', 2.6); p.poly([[29, 24], [31.5, 20], [31.5, 25]], 'a');
      p.both((q) => q.poly([[11, 11], [10, 5], [13.5, 9.5]], 'd'));
      feet(p); body(p, 16, 20, 9.5, 8.5);
      p.ellipse(16, 24, 5, 4, 'c', ['b']); for (const y of [22, 24, 26]) p.rect(12, y, 8, 0.8, 'b', ['c']);
      face(p, { y: 14, dx: 4, mouth: 'fang', my: 19, by: 18, bdx: 6.5 });
      p.circle(25, 6, 2, 'g'); p.circle(28, 3.5, 1.5, 'g');
    },
  },
  'kirin-spark': {
    pal: { b: '#ffd060', c: '#fff4c8', f: '#5ab8ff', g: '#c8ecff', a: '#e8f4ff', d: '#d09a3a' },
    draw(p) {
      p.both((q) => { q.poly([[9.5, 10], [2.5, 8], [5.5, 12.5], [1.5, 16], [8, 17.5]], 'f'); q.poly([[8, 12], [5, 11], [7, 15]], 'g'); });
      p.both((q) => { q.path([[13, 7], [11, 1.5]], 'a', 1.6); q.path([[12, 4.5], [9.5, 3]], 'a'); });
      pony(p);
      p.dots([[11, 23], [14, 25], [18, 25], [21, 23]], 'd');
      p.ellipse(16, 17.5, 4.6, 3, 'c'); p.dots([[14, 17], [17, 17]], 'm');
      face(p, { y: 10, dx: 3.5, mouth: null, by: 14, bdx: 6 });
    },
  },
  'cerberus-pup': {
    pal: { b: '#6a4a3a', g: '#80604a', c: '#e4c49e', d: '#3e2820', a: '#e8403a' },
    draw(p) {
      feet(p); p.ellipse(16, 25, 9.5, 5.6, 'b');
      p.both((q) => { q.circle(6.5, 15.5, 4.6, 'g'); q.poly([[3, 12], [1, 16.5], [4, 17]], 'd'); q.ellipse(6.5, 18, 2.3, 1.5, 'c'); q.dot(6, 17, 'm'); q.stamp(['we', 'ee'], 4, 13); });
      p.circle(16, 11.5, 5.8, 'b'); p.both((q) => q.poly([[11.5, 7.5], [9.5, 12.5], [12.5, 12]], 'd'));
      p.ellipse(16, 14.4, 2.6, 1.7, 'c'); p.dots([[15, 13], [16, 13]], 'm');
      p.stamp(['we', 'ee'], 13, 9); p.stamp(['we', 'ee'], 17, 9);
      p.rect(8, 20.5, 16, 2, 'a'); p.stamp(['pp', 'pp'], 15, 22);
    },
  },
  'phoenix-hime': {
    pal: { b: '#ff6a3a', c: '#ffe0a0', f: '#ffd84a', a: '#e8403a', d: '#f2c14e' },
    draw(p) {
      p.both((q) => { q.poly([[9, 17], [1, 7.5], [3, 13], [0.5, 16], [4, 18], [1.5, 22], [8.5, 22]], 'f'); q.poly([[8.5, 18], [4, 13], [5, 19]], 'a'); });
      p.poly([[12, 25], [9.5, 31], [16, 27.5], [22.5, 31], [20, 25]], 'f');
      p.path([[16, 9], [13.5, 2.5]], 'f', 1.6); p.path([[16, 9], [16, 1]], 'f', 1.6); p.path([[16, 9], [18.5, 2.5]], 'f', 1.6);
      p.circle(16, 17, 9, 'b');
      p.ellipse(16, 21.5, 5, 3.6, 'c', ['b']);
      p.stamp(['d.d.d', 'ddddd'], 14, 8);
      face(p, { y: 13, dx: 4, mouth: null, by: 17 });
      p.poly([[14.5, 17], [17.5, 17], [16, 19]], 'd');
      sparkle(p, 1, 1); sparkle(p, 27, 26);
    },
  },

  // ---------------- Spooky ----------------
  'batty-bat': {
    pal: { b: '#7a5aa8', c: '#c8b0e8', a: '#4a3a7a' },
    draw(p) {
      p.both((q) => q.poly([[9, 16], [0.5, 8], [1.5, 14], [0.5, 19], [3, 18], [4, 22], [7, 20], [9, 22]], 'a'));
      p.both((q) => { q.poly([[8.5, 13], [8, 4], [13, 10]], 'b'); q.poly([[9.5, 11], [9.3, 7], [11.5, 10]], 'c'); });
      p.both((q) => q.ellipse(13, 26.5, 1.6, 1.2, 'b'));
      p.circle(16, 18, 8.5, 'b'); p.ellipse(16, 22.5, 4, 3, 'c', ['b']);
      face(p, { y: 14, dx: 3.5, mouth: 'fangs', my: 19, by: 18, bdx: 6 });
    },
  },
  'midnight-kitty': {
    pal: { b: '#30304e', c: '#4a4a70', i: '#ffe36e', k: '#ff8fb8' },
    draw(p) {
      p.path([[23, 26], [28, 24], [29, 18.5], [27, 15]], 'b', 2.6);
      p.both((q) => { q.poly([[7, 14], [8, 4], [13, 10]], 'b'); q.poly([[8.5, 11.5], [8.8, 7], [11.5, 10]], 'k'); });
      feet(p); body(p); belly(p);
      p.circle(16, 12.5, 2.3, 'p'); p.circle(17.2, 12, 1.9, 'b');
      face(p, { y: 15, dx: 4.5, eye: 'gold', mouth: 'cat', map: { m: 'k' }, blush: false });
      p.both((q) => q.dots([[6, 19], [5, 21]], 'c'));
    },
  },
  moonmoth: {
    pal: { b: '#f1ebff', a: '#b8a0f0', d: '#fff4b0', c: '#dcd0ff', f: '#a080d8' },
    draw(p) {
      p.both((q) => { q.poly([[12, 15], [2, 3.5], [0.5, 12], [5, 18]], 'a'); q.ellipse(6, 22.5, 5, 4, 'a'); q.circle(5, 10, 2, 'd'); q.circle(6, 22.5, 1.5, 'd'); });
      p.both((q) => { q.path([[14, 10], [11, 3]], 'f'); q.dots([[10, 4], [11, 5], [12, 6]], 'f'); });
      p.ellipse(16, 19.5, 6.6, 8, 'b'); p.ellipse(16, 13, 7, 3, 'c');
      face(p, { y: 16, dx: 3, mouth: 'smile', bdx: 5 });
      p.dots([[2, 28], [29, 27], [28, 2]], 'p');
    },
  },
  'gloom-toad': {
    pal: { b: '#5a7a8a', c: '#b8d0c8', d: '#3e5e6e', a: '#c070e0', g: '#f4e8ff' },
    draw(p) {
      p.both((q) => q.ellipse(6.5, 26.5, 4, 2.4, 'b'));
      p.both((q) => q.circle(10.5, 14, 4, 'b'));
      p.ellipse(16, 21, 11.5, 8, 'b'); p.ellipse(16, 25.5, 7, 3.2, 'c', ['b']);
      p.dots([[7, 19], [24, 18], [9, 23], [23, 22]], 'd');
      face(p, { y: 12, dx: 5.5, mouth: 'wide', my: 19, by: 17, bdx: 8 });
      p.rect(15, 6, 2, 5, 'g'); p.poly([[11, 7], [12.5, 3], [16, 1.5], [19.5, 3], [21, 7]], 'a'); p.dots([[14, 4], [18, 5]], 'g');
    },
  },
  'nightmare-pony': {
    pal: { b: '#3e3260', c: '#6e5e90', f: '#c86aff', g: '#f0b8ff', i: '#ff6ad0' },
    draw(p) {
      p.both((q) => q.poly([[10, 9], [10, 2.5], [13.5, 7]], 'b'));
      p.poly([[10, 10], [12, 2], [15, 5], [17, 0.5], [19, 4.5], [22.5, 2], [24, 9], [28.5, 12], [24, 15.5], [28, 21], [22, 20]], 'f');
      pony(p);
      p.poly([[13, 8], [15, 3.5], [16.5, 6], [18.5, 3], [19.5, 8]], 'f'); p.poly([[15, 7], [16.5, 4.5], [18, 7]], 'g');
      p.ellipse(16, 17.5, 4.6, 3, 'c'); p.dots([[14, 17], [17, 17]], 'm');
      face(p, { y: 10, dx: 3.5, eye: 'gold', mouth: null, by: 14, bdx: 6 });
      p.both((q) => q.ellipse(11.5, 29.5, 2, 0.9, 'f'));
    },
  },
  'kitsune-wisp': {
    pal: { b: '#fff4ec', c: '#ffffff', a: '#ff9ab8', d: '#d4c4ff', f: '#8a7aff', g: '#d0c8ff' },
    draw(p) {
      for (const [x, y] of [[5, 15], [7.5, 9], [12, 5], [20, 5], [24.5, 9], [27, 15]]) {
        p.ellipse(x, y, 3.2, 3.8, 'c'); p.circle(x + (x < 16 ? -1 : 1), y - 1.5, 1.6, 'd');
      }
      p.both((q) => { q.poly([[8.5, 16], [8.5, 6.5], [13.5, 11.5]], 'b'); q.poly([[9.5, 13.5], [9.7, 9], [12, 11.8]], 'a'); });
      feet(p); body(p, 16, 21, 9, 8.2);
      face(p, { y: 17, dx: 4, eye: 'closed', mouth: 'cat', my: 20, by: 19, bdx: 6.5 });
      p.both((q) => q.dots([[10, 22], [11, 23]], 'a'));
      p.both((q) => { q.poly([[2, 29], [3, 23.5], [5, 26], [6, 29]], 'f'); q.dot(4, 27, 'g'); });
    },
  },
  'baku-dreameater': {
    pal: { b: '#cdb6ec', c: '#f4e8ff', g: '#b49ad8', a: '#8a7ac8' },
    draw(p) {
      p.both((q) => { q.ellipse(8, 11, 2.6, 3.2, 'b'); q.ellipse(8, 11.3, 1.2, 1.8, 'k'); });
      feet(p); body(p); belly(p, 25.5, 5, 2.8);
      p.ellipse(16, 22, 2.6, 3.6, 'g'); p.dots([[15, 24], [16, 24]], 'm');
      face(p, { y: 16, dx: 5, eye: 'sleepy', mouth: null, by: 19, bdx: 7.5 });
      p.circle(16, 12.5, 2, 'p'); p.circle(17, 12, 1.7, 'b');
    },
  },
  'wolfie-moon': {
    pal: { b: '#8a9ac8', c: '#eef2ff', a: '#ffe8a0', d: '#5a6a98', i: '#ffd84a' },
    draw(p) {
      p.circle(23, 8.5, 7, 'a');
      p.ellipse(26.5, 24, 3.6, 4.6, 'd');
      p.both((q) => { q.poly([[7, 15], [6, 3], [13, 10]], 'b'); q.poly([[8, 12], [7.5, 6.5], [11, 10.5]], 'd'); });
      p.both((q) => q.poly([[6.5, 18], [3, 21.5], [7.5, 22.5]], 'b'));
      feet(p); body(p);
      p.ellipse(16, 25.5, 5, 3.4, 'c'); p.ellipse(16, 21.2, 4.6, 3, 'c'); p.ellipse(16, 19.8, 1.6, 1, 'm');
      face(p, { y: 14, dx: 4.5, eye: 'gold', mouth: 'fangs', my: 21, by: 18, bdx: 7.5 });
      sparkle(p, 1, 3);
    },
  },
};
