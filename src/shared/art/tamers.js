// The 12 Tamers as 48×48 chibi recipes (big head, small body). Keys: s skin, h hair, u outfit, v legs, f shoes,
// c/a/d/g/x extras, i iris. Draw order: back → legs → torso → arms → head → ears → bangs → face → props.
import { face, centered } from './kit.js';

const HEAD = [24, 19, 13, 12];
const legs = (p, v = 'v', f = 'f') => p.both((q) => { q.rect(19, 39, 4, 5, v); q.ellipse(20.5, 44.6, 3.2, 1.9, f); });
const torso = (p, u = 'u', rx = 8.5) => p.ellipse(24, 37, rx, 6.5, u);
const arms = (p, u = 'u', s = 's', dx = 0) => p.both((q) => { q.ellipse(15.5 - dx, 36.5, 2.4, 4, u); q.circle(15 - dx, 40, 1.9, s); });
const head = (p) => p.ellipse(...HEAD, 's');
const bangs = (p, k = 'h') => p.poly([[10.5, 17], [11, 8], [16, 4], [24, 3], [32, 4], [37, 8], [37.5, 17], [34.5, 12.5], [31, 15], [28, 11.5], [24, 14.5], [20, 11.5], [17, 15], [13.5, 12.5]], k);
const straightBangs = (p, k = 'h') => p.poly([[10.5, 17], [11, 8], [16, 4], [24, 3], [32, 4], [37, 8], [37.5, 17], [37, 13.5], [11, 13.5]], k);
const backHair = (p, k = 'h', ry = 13, cy = 18) => p.ellipse(24, cy, 14.4, ry, k);
const elfEars = (p, long = false) => p.both((q) => q.poly(long ? [[12.5, 18], [2.5, 12], [11.5, 24]] : [[12, 18.5], [6.5, 15], [11.5, 23]], 's'));
const tface = (p, o = {}) => face(p, { y: 17, dx: 6.5, eye: 'tamer', mouth: 'smile', my: 26, by: 25, bdx: 10.5, ...o });
const note = (p, x, y, k = 'o') => p.stamp(['.oo', '.o.', 'oo.'], x, y, { o: k });

export const TAMERS = {
  // Neutral
  'sunny-shield': {
    pal: { s: '#ffe0c8', h: '#ffd25a', u: '#d8e0ee', a: '#3a6ad8', c: '#4a78d8', v: '#4a5a8a', f: '#6a4a3a', d: '#f2c14e', g: '#f6f8fc', i: '#3a6ad8' },
    draw(p) {
      p.poly([[16, 32], [32, 32], [36, 45], [12, 45]], 'c');
      backHair(p, 'h', 12.5, 18.5);
      legs(p); torso(p); p.rect(22, 31, 4, 12, 'a', ['u']);
      arms(p); head(p); bangs(p);
      p.path([[24, 4], [25, 0.5], [28, 1.5]], 'h', 1.6);
      tface(p, { mouth: 'open' });
      p.circle(9.5, 37, 6.6, 'd'); p.circle(9.5, 37, 5, 'g'); p.circle(9.5, 37, 2, 'p');
      p.dots([[9, 32], [9, 41], [5, 37], [13, 37], [6, 34], [12, 34], [6, 40], [12, 40]], 'p');
    },
  },
  'lulu-lute': {
    pal: { s: '#ffe4d4', h: '#ff9ac8', u: '#4ab8c8', c: '#ffffff', a: '#5ac88a', f: '#7a4a5a', v: '#3a6a7a', d: '#d8944e', g: '#8a5a34', x: '#ffd84a', i: '#2aa86a' },
    draw(p) {
      backHair(p, 'h', 14, 20); p.both((q) => q.rect(10, 20, 5, 17, 'h'));
      legs(p); torso(p); p.ellipse(24, 32, 5, 2, 'c');
      arms(p); head(p); elfEars(p); bangs(p);
      p.ellipse(19, 5.5, 9, 3.6, 'a'); p.circle(12, 6, 1.6, 'a'); p.path([[25, 4], [31, 0.5]], 'x', 1.6);
      tface(p, { mouth: 'open' });
      p.path([[36, 36], [43, 24]], 'g', 1.6); p.rect(42, 22, 2, 3, 'g');
      p.ellipse(35.5, 38, 4.6, 5, 'd'); p.circle(35.5, 37.5, 1.4, 'o');
      note(p, 41, 9); note(p, 3, 4);
    },
  },
  // Wind
  'fifi-feather': {
    pal: { s: '#ffe6d0', h: '#7ad8a8', u: '#4a9a5a', a: '#8a5a34', n: '#f4f4f4', c: '#bdecc8', v: '#3a6a44', f: '#6a4a2a', g: '#f4f0ff', i: '#1f8a5a' },
    draw(p) {
      p.path([[35, 20], [43, 28], [41, 38]], 'h', 4.5);
      p.path([[33, 24], [41, 32], [39, 44]], 'a', 1.6); p.line(33, 24, 39, 44, 'n');
      backHair(p, 'h', 12.5);
      legs(p); torso(p); p.poly([[17, 32], [24, 40], [31, 32]], 'c', ['u']);
      arms(p); head(p); elfEars(p, true); bangs(p);
      p.poly([[34, 6], [41, 0.5], [39, 7]], 'g');
      tface(p);
    },
  },
  'pippy-pocket': {
    pal: { s: '#ffd8b8', h: '#8a5a3a', u: '#e8c84a', c: '#ffffff', a: '#4ab84a', g: '#a8743e', v: '#6a8a3a', f: '#ffd8b8', i: '#c8862a' },
    draw(p) {
      for (const [x, y, r] of [[13, 10, 4.5], [18, 6, 5], [24, 5, 5], [30, 6, 5], [35, 10, 4.5], [11.5, 16, 3.6], [36.5, 16, 3.6]]) p.circle(x, y, r, 'h');
      legs(p); p.both((q) => q.ellipse(20, 45, 4.2, 2.1, 'f'));
      torso(p, 'c'); p.both((q) => q.poly([[16, 31], [21, 31], [20, 43], [15.5, 40]], 'u'));
      p.line(17, 31, 32, 42, 'g', 1.6); p.ellipse(32, 42, 3.2, 2.6, 'g');
      arms(p, 'c'); head(p);
      for (const [x, y, r] of [[15, 9, 3.4], [20, 7, 3.6], [25, 6.5, 3.6], [30, 7.5, 3.4], [34, 10, 3]]) p.circle(x, y, r, 'h');
      tface(p, { mouth: 'grin' });
      p.stamp(['.a.', 'aaa', '.a.'], 26, 33);
    },
  },
  // Earth
  'bonnie-bonk': {
    pal: { s: '#ffdcc4', h: '#e8683a', u: '#8a5a3a', c: '#fff2dc', a: '#f2c14e', v: '#5a4a3a', f: '#3a2a2a', g: '#7a4a2a', d: '#a8b0c0', i: '#b8702a' },
    draw(p) {
      backHair(p, 'h', 12.5);
      p.both((q) => { q.path([[11.5, 22], [10.5, 30], [11, 38]], 'h', 3.6); q.rect(9, 30, 4, 1.2, 'a'); q.rect(9, 36, 4, 1.2, 'a'); });
      legs(p); torso(p, 'c'); p.poly([[18, 33], [30, 33], [31, 44], [17, 44]], 'u');
      arms(p, 'c'); head(p); bangs(p); p.rect(11, 9, 26, 1.6, 'a', ['h']);
      tface(p, { mouth: 'open' });
      p.line(35, 44, 41, 24, 'g', 2); p.rect(35.5, 17.5, 11, 7, 'd'); p.stamp(['.p.', 'ppp', '.p.'], 39, 19);
    },
  },
  'big-bo': {
    pal: { s: '#ccd0e4', h: '#5a6a96', u: '#7aac6a', x: '#a8dc86', g: '#a2a4b8', d: '#e2d4bc', a: '#6ac85a', v: '#5a5a6e', f: '#3a3a4a', p: '#7ae4ff', i: '#3a7ad8' },
    draw(p) {
      legs(p); torso(p, 'u', 11); p.rect(14, 39, 20, 2, 'v', ['u']);
      p.both((q) => { q.circle(13, 32, 4.6, 'g'); q.ellipse(12.5, 29.4, 3.4, 1.6, 'x'); });
      p.both((q) => q.ellipse(14, 36.5, 3, 4, 's'));
      head(p);
      p.ellipse(24, 7.5, 9, 4.2, 'h', ['s', null]); p.poly([[19, 6], [21, 1.5], [24, 4], [27, 1.5], [29, 6]], 'h');
      p.poly([[24, 3], [22, -0.5], [20, 1.5]], 'a'); p.poly([[24, 3], [27, 0], [28, 2.5]], 'a'); p.line(24, 3, 24, 5, 'a');
      p.both((q) => q.dots([[13, 17], [14, 18], [13, 19], [14, 20]], 'p'));
      tface(p, { mouth: 'open' });
      p.ellipse(24, 38.5, 6, 5, 'd'); p.ellipse(24, 34.6, 3.4, 1.5, 'x');
      p.stamp(['we...we', 'ee...ee', '...m...'], 21, 37); p.dots([[19, 40], [29, 40]], 'k');
      p.both((q) => q.circle(17.5, 40, 2.2, 's'));
    },
  },
  // Water
  'kiko-cog': {
    pal: { s: '#ffe2d2', h: '#b8a0f0', u: '#4a7ad8', c: '#ffffff', d: '#4a3a3a', a: '#d8a040', g: '#8af0ff', x: '#a8b0c0', v: '#3a5aa8', f: '#4a3a3a', i: '#7a4ad8' },
    draw(p) {
      backHair(p, 'h', 12.5);
      legs(p); torso(p, 'c'); p.poly([[17, 35], [31, 35], [31, 44], [17, 44]], 'u'); p.both((q) => q.rect(18, 30, 2, 6, 'u'));
      arms(p, 'c'); head(p);
      p.poly([[10.5, 17], [11, 8], [14, 3], [17, 6], [20, 1.5], [24, 5], [28, 1.5], [31, 6], [34, 3], [37, 8], [37.5, 17], [34.5, 12.5], [31, 15], [28, 11.5], [24, 14.5], [20, 11.5], [17, 15], [13.5, 12.5]], 'h');
      p.rect(10, 8.5, 28, 2.4, 'd');
      p.both((q) => { q.circle(18.5, 8.5, 4.3, 'a'); q.circle(18.5, 8.5, 2.7, 'g'); q.dot(17, 7, 'n'); });
      tface(p, { mouth: 'open' });
      p.line(33, 42, 39, 32, 'x', 2); p.circle(39.5, 31, 2.6, 'x'); p.dot(40, 30, null);
    },
  },
  'nami-splash': {
    pal: { s: '#d6f2f4', h: '#3ab0d0', a: '#5ad0c0', u: '#2a7ab8', c: '#ffc8d8', g: '#f2c14e', x: '#8ad8ff', v: '#2a5a88', f: '#1e4a6a', i: '#1a8ab0' },
    draw(p) {
      p.both((q) => q.poly([[12, 21], [3, 12], [3.5, 18], [1.5, 22], [5, 23], [4, 28], [11.5, 25]], 'a'));
      backHair(p, 'h', 14.5, 21); p.both((q) => q.path([[11, 20], [9, 28], [12, 34], [10, 38]], 'h', 4));
      legs(p); torso(p); p.dots([[20, 35], [24, 37], [28, 35], [22, 40], [26, 40]], 'x');
      arms(p); head(p); bangs(p);
      p.stamp(['.c.', 'ccc', 'c.c'], 31, 6);
      tface(p);
      p.line(38, 44, 38, 12, 'g', 1.6); p.circle(38, 9, 3.6, 'x'); p.dot(37, 8, 'n');
    },
  },
  // Fire
  'rory-roar': {
    pal: { s: '#ffa46a', d: '#e8783a', h: '#fff0d8', a: '#e8403a', u: '#c8403a', g: '#f2c14e', f: '#4a2a2a', v: '#7a2a2a', x: '#ffd84a', y: '#ff7a2a', i: '#ffb020' },
    draw(p) {
      p.path([[30, 40], [38, 42], [42, 37]], 's', 3.2); p.poly([[41, 39], [45, 33], [44, 39]], 'a');
      legs(p); torso(p); p.rect(23, 31, 2, 13, 'g', ['u']);
      arms(p); head(p);
      p.both((q) => q.poly([[15, 10], [10, 3], [7, 2.5], [9.5, 5], [12.5, 12]], 'h'));
      p.poly([[18, 8], [20, 2], [22, 6], [24, 0.5], [26, 6], [28, 2], [30, 8]], 'a');
      p.both((q) => q.dots([[13, 22], [14, 24], [12, 25]], 'd'));
      tface(p, { mouth: 'fang' });
      p.poly([[33, 41], [34, 34], [36, 36.5], [37.5, 31.5], [40, 36], [40.5, 41]], 'y'); p.poly([[35, 41], [36.5, 37], [38.5, 41]], 'x');
    },
  },
  'gogo-grr': {
    pal: { s: '#8ad07a', h: '#2e2e3a', c: '#efe4d0', u: '#8a5a3a', a: '#f2c14e', x: '#e8503a', v: '#5a3a2a', f: '#2e2e3a', i: '#d84a3a' },
    draw(p) {
      p.circle(24, 3.5, 3.6, 'h');
      legs(p); torso(p, 'u', 9.5); p.rect(15, 39, 18, 2, 'a', ['u']);
      p.both((q) => q.ellipse(15, 32, 5.2, 3.6, 'c'));
      arms(p, 's', 's', 1); head(p);
      p.ellipse(24, 8.5, 12, 5.5, 'h', ['s']); p.rect(21, 6, 6, 2, 'x');
      p.both((q) => q.rect(13, 22, 3, 1, 'x', ['s']));
      tface(p, { mouth: null });
      centered(p, ['n...n', 'mmmmm'], 24);
    },
  },
  // Spooky
  'mimi-moon': {
    pal: { s: '#ead4fa', h: '#3a2a4a', d: '#6a4a8a', u: '#5a3a7a', c: '#ffffff', a: '#ff7ab8', x: '#8a5ab8', v: '#3a2a4a', f: '#2a1e34', i: '#ff5aa8' },
    draw(p) {
      p.path([[30, 40], [38, 43], [41, 38]], 'x', 1.6); p.poly([[39, 39], [42, 34], [45, 38.5], [42, 39.5]], 'x');
      backHair(p, 'h', 14, 20); p.both((q) => q.rect(10.5, 18, 5.5, 18, 'h'));
      legs(p); p.poly([[17, 31], [31, 31], [34, 44], [14, 44]], 'u'); p.ellipse(24, 32, 5, 2, 'c'); p.stamp(['aa.aa', '.aaa.'], 22, 32);
      arms(p); head(p); straightBangs(p);
      p.both((q) => q.path([[14, 6], [12, 2], [9.5, 2.5], [10.5, 5]], 'd', 2));
      p.stamp(['.pp', 'p..', '.pp'], 32, 8);
      tface(p, { mouth: 'dot', my: 25 });
      p.both((q) => q.stamp(['kkk'], 12, 23));
    },
  },
  'kuro-kage': {
    pal: { s: '#a2a2d2', h: '#eceaff', u: '#2a2a5a', c: '#4a4a8e', x: '#e8405a', a: '#d8dce8', g: '#8a5ab8', v: '#22224a', f: '#16163a', i: '#ff5a6e' },
    draw(p) {
      legs(p); torso(p); arms(p); head(p); elfEars(p, true);
      p.poly([[10.5, 17], [11, 8], [13, 2.5], [17, 5], [20, 1], [24, 4], [28, 1], [31, 5], [35, 2.5], [37, 8], [37.5, 17], [34.5, 12.5], [31, 15], [28, 11.5], [24, 14.5], [20, 11.5], [17, 15], [13.5, 12.5]], 'h');
      p.rect(11, 9, 26, 2, 'x', ['h']); p.path([[36, 10], [41, 8], [44, 11]], 'x', 1.6); p.path([[36, 10], [42, 12.5]], 'x', 1.4);
      tface(p, { mouth: null });
      p.stamp(['....m', 'mmmm.'], 22, 26);
      p.ellipse(24, 31.5, 10.5, 2.8, 'c'); p.path([[16, 31], [24, 32], [32, 31]], 'u');
      p.circle(33, 30, 2.4, 'c'); p.path([[34, 31], [40, 33], [44, 30]], 'c', 2.6); p.path([[34, 31], [39, 36], [43, 36]], 'c', 2.2);
      p.line(35, 42, 42, 33, 'a', 1.6); p.rect(33, 41, 3, 3, 'g');
    },
  },
};
