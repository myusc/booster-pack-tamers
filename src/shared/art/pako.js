// Pako the mascot, a smiling booster pack: the small icon, the menu prize (holding up the Sparkle Cup)
// and the secret boss's close-ups with a crown and a cape. Drawn with the toolkit in pixel.js.
import { face } from './kit.js';

const SKIN = { b: '#ff9ac8', a: '#d8dce8', c: '#ffd0e6', d: '#c8508a', g: '#ffe36e' };

// 'open' has his mouth open, 'smile' closed (he announces the battle with both).
export const pakoIcon = (mouth) => ({
  size: 32,
  pal: SKIN,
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

// The Sparkle Cup: 20 wide, 17 high.
export const CUP_PAL = { y: '#ffcf3f', h: '#fff1a8', d: '#d18a22', s: '#ff7eb6' };
export const CUP_ROWS = [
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
];

// The prize for beating him: he holds the cup over his head.
export const pakoCup = {
  size: 48,
  pal: { ...SKIN, y: CUP_PAL.y, h: CUP_PAL.h, q: CUP_PAL.d, s: CUP_PAL.s },
  draw: (p) => {
    p.both((q) => { q.ellipse(19.5, 46, 2.6, 1.4, 'd'); q.path([[15, 32], [11.5, 26], [14.5, 19.5]], 'b', 3.4); });
    p.rect(15, 23, 18, 21, 'b');
    p.rect(15, 20.5, 18, 3, 'a'); p.rect(15, 42.5, 18, 3, 'a');
    for (let x = 15; x < 33; x += 2) { p.dot(x, 20, null); p.dot(x + 1, 45, null); }
    p.poly([[15, 39], [33, 27], [33, 31], [15, 43]], 'c', ['b']);
    p.stamp(['..g..', '.ggg.', 'ggggg', '.g.g.'], 26, 37);
    face(p, { y: 27, dx: 3.5, eye: 'closed', mouth: 'open', my: 32, by: 31, bdx: 6 });
    p.stamp(CUP_ROWS, 14, 2, { d: 'q' });
    p.both((q) => q.circle(18.5, 18.4, 1.9, 'b'));      // hands on the cup's foot
    p.stamp(['.p.', 'ppp', '.p.'], 5, 6); p.stamp(['.p.', 'ppp', '.p.'], 40, 3); p.dot(8, 14, 'p'); p.dot(41, 13, 'p');
  },
};

// Close-ups, the same size as the Tamers' (tamers-portraits.js).
const EYE = [
  '.ooooooo.',
  'oovvvvvoo',
  'owwwoovvo',
  'owwwooovo',
  'owwooooto',
  'ovooooovo',
  'ovvooovto',
  'ovttttwwo',
  'oottttwoo',
  '.ooooooo.',
];
const SHUT = ['o.......o', 'oo.....oo', '.ooooooo.', '..ooooo..'];
const MOUTH = {
  rest: ['o.........o', 'oo.......oo', '.ooo...ooo.', '...ooooo...'],
  talk: ['ooooooooooo', 'omnnnnnnnmo', 'ommmmmmmmmo', '.ommrrrmmo.', '..omrrrmo..', '...ooooo...'],
};
MOUTH.blink = MOUTH.rest;

export const pakoClose = (frame) => ({
  pal: { ...SKIN, v: '#7a3fd0', t: '#c79bff', r: '#ff6f93', y: '#ffcf3f', h: '#fff1a8', q: '#d18a22', j: '#4fd0ff',
    u: '#8a2be0', f: '#fff6ea', i: '#ff6fa6' },
  draw: (p) => {
    // the cape behind him, its collar standing up
    p.both((q) => {
      q.poly([[0, 64], [1, 53], [6, 46], [5, 28], [13, 35], [20, 46], [20, 64]], 'u');
    });
    // the pack: foil crimp on top, a shiny stripe across
    p.rect(17, 17, 38, 47, 'b');
    p.rect(17, 12, 38, 6, 'a');
    for (let x = 17; x < 55; x += 3) { p.dot(x, 12, null); p.dot(x + 1, 12, null); }
    for (let x = 19; x < 55; x += 4) for (let y = 14; y < 17; y++) p.dot(x, y, 'w');
    p.poly([[17, 57], [55, 33], [55, 41], [17, 64]], 'c', ['b']);
    // the crown
    p.stamp([
      '..........y..........',
      '.........yyy.........',
      'y........yyy........y',
      'yy......yyyyy......yy',
      'yyy....yyyyyyy....yyy',
      'yyyy..yyyyyyyyy..yyyy',
      'hyyyyyyyyyyyyyyyyyyyq',
      'hyyjjyyyyrrryyyyjjyyq',
      'hyyjjyyyyrrryyyyjjyyq',
      'hyyyyyyyyyyyyyyyyyyyq',
      '.qqqqqqqqqqqqqqqqqqq.',
    ], 26, 2);
    // the face: cheeky eyebrows, big eyes, blush
    const eye = frame === 'blink' ? SHUT : EYE; const ey = frame === 'blink' ? 31 : 27;
    p.stamp(eye, 22, ey); p.stamp(eye, 41, ey);
    p.both((q) => { q.path([[23, 23.5], [30, 25.5]], 'o', 1.6); });
    for (const [x, y] of [[20, 39], [46, 39]]) p.stamp(['.xxxx.', 'xxxxxx', '.xxxx.'], x, y, { x: 'i' });
    p.stamp(MOUTH[frame], 30, 39);
    // fluffy collar with a star brooch
    for (let i = 0; i <= 8; i++) p.circle(10 + i * 6.5, 52 + 7.5 * Math.sin((i / 8) * Math.PI), 4.6, 'f');
    p.stamp(['...g...', '..ggg..', 'ggggggg', '.ggggg.', '.gg.gg.', '.g...g.'], 33, 57);
  },
});
