import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeQR, qrSvg, rsRemainder, gfMul, _internal } from '../src/shared/qr.js';

// Known values from the QR standard and its worked examples.
test('Reed–Solomon matches the "HELLO WORLD" 1-M worked example', () => {
  const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
  assert.deepEqual(rsRemainder(data, 10), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

test('format and version information match the standard tables', () => {
  const bin = (n, len) => n.toString(2).padStart(len, '0');
  assert.equal(bin(_internal.formatBits('M', 0), 15), '101010000010010');
  assert.equal(bin(_internal.formatBits('L', 0), 15), '111011111000100');
  assert.equal(bin(_internal.formatBits('L', 4), 15), '110011000101111');
  assert.equal(bin(_internal.versionBits(7), 18), '000111110010010100');
  assert.deepEqual(_internal.alignPositions(7), [6, 22, 38]);
  assert.deepEqual(_internal.alignPositions(17), [6, 30, 54, 78]);
  assert.deepEqual(_internal.alignPositions(32), [6, 34, 60, 86, 112, 138]);
  // Capacities (data codewords) from the standard's table.
  assert.equal(_internal.dataCodewords(1, 'M'), 16);
  assert.equal(_internal.dataCodewords(10, 'M'), 216);
  assert.equal(_internal.dataCodewords(17, 'L'), 647);
  assert.equal(_internal.dataCodewords(40, 'L'), 2956);
});

// ---------- an independent reader ----------
// Written separately from the encoder: it finds the function patterns from the standard's rules,
// reads the format bits, unmasks, walks the zigzag, splits the blocks and checks every RS syndrome.

const MASK = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 5: [6, 30], 7: [6, 22, 38], 9: [6, 26, 46], 10: [6, 28, 50], 13: [6, 34, 62], 15: [6, 26, 48, 70], 17: [6, 30, 54, 78] };

function isFunction(ver, x, y) {
  const size = ver * 4 + 17;
  if ((x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8)) return true; // finders + format
  if (x === 6 || y === 6) return true;
  if (ver >= 7 && ((x >= size - 11 && x < size - 8 && y < 6) || (y >= size - 11 && y < size - 8 && x < 6))) return true;
  const ap = ALIGN[ver];
  for (const ax of ap) for (const ay of ap) {
    if ((ax === 6 && ay === 6) || (ax === 6 && ay === ap.at(-1)) || (ax === ap.at(-1) && ay === 6)) continue;
    if (Math.abs(x - ax) <= 2 && Math.abs(y - ay) <= 2) return true;
  }
  return false;
}

function syndromesZero(block, eccLen) {
  for (let k = 0; k < eccLen; k++) {
    let alpha = 1;
    for (let i = 0; i < k; i++) alpha = gfMul(alpha, 2);
    let v = 0;
    for (const c of block) v = gfMul(v, alpha) ^ c;   // Horner
    if (v !== 0) return false;
  }
  return true;
}

function readQR({ modules, version: ver }) {
  const size = modules.length;
  assert.equal(size, ver * 4 + 17);
  // Format bits, first copy: (8,0..5), (8,7), (8,8), (7,8), then (5..0, 8).
  const coords = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  let fmt = 0;
  coords.forEach(([x, y], i) => { if (modules[y][x]) fmt |= 1 << i; });
  fmt ^= 0x5412;
  const ecl = { 1: 'L', 0: 'M' }[fmt >>> 13];
  const mask = (fmt >>> 10) & 7;
  assert.ok(modules[size - 8][8], 'dark module');
  // Zigzag read.
  const bits = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) {
      for (const x of [right, right - 1]) {
        const y = colUpward(size, right) ? size - 1 - v : v;
        if (isFunction(ver, x, y)) continue;
        bits.push(modules[y][x] !== MASK[mask](x, y) ? 1 : 0);
      }
    }
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // De-interleave.
  const nb = _internal.NUM_BLOCKS[ecl][ver - 1];
  const ecc = _internal.ECC_PER_BLOCK[ecl][ver - 1];
  const raw = Math.floor(_internal.rawDataModules(ver) / 8);
  const shortLen = Math.floor(raw / nb);
  const nShort = nb - (raw % nb);
  const lens = Array.from({ length: nb }, (_, i) => shortLen - ecc + (i < nShort ? 0 : 1));
  const blocks = lens.map(() => []);
  let k = 0;
  for (let i = 0; i < Math.max(...lens); i++) for (let b = 0; b < nb; b++) if (i < lens[b]) blocks[b].push(bytes[k++]);
  for (let i = 0; i < ecc; i++) for (let b = 0; b < nb; b++) blocks[b].push(bytes[k++]);
  for (const b of blocks) assert.ok(syndromesZero(b, ecc), 'RS syndromes are zero');
  const data = blocks.flatMap((b, i) => b.slice(0, lens[i]));
  // Byte-mode segment.
  const dbits = data.flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].map((s) => (b >>> s) & 1));
  const take = (n) => dbits.splice(0, n).reduce((a, b) => (a << 1) | b, 0);
  assert.equal(take(4), 0b0100, 'byte mode');
  const len = take(ver <= 9 ? 8 : 16);
  const out = Array.from({ length: len }, () => take(8));
  return { text: new TextDecoder().decode(new Uint8Array(out)), ecl, mask };
}
function colUpward(size, right) {
  // Column pairs alternate direction, starting upward at the right edge; the timing column is skipped.
  const pairIndex = right > 6 ? (size - 1 - right) / 2 : (size - 2 - right) / 2;
  return pairIndex % 2 === 0;
}

test('encoded QR codes read back correctly (several versions, both levels, all masks chosen)', () => {
  const samples = [
    ['https://example.com', 'M'],
    ['http://192.168.0.175:5173/?room=ABCDE', 'M'],
    ['Booster Pack Tamers ✨ キラキラ', 'M'],
    ['x'.repeat(120), 'M'],
    ['y'.repeat(200), 'L'],
    [`https://tamers.example/replay.html#r=${'eyJ2IjoyLCJmIjoic3dhbXAi'.repeat(19)}`, 'L'],
  ];
  const seenVersions = new Set();
  for (const [text, ecl] of samples) {
    const qr = encodeQR(text, { ecl });
    seenVersions.add(qr.version);
    assert.ok(ALIGN[qr.version], `test reader knows version ${qr.version}`);
    const got = readQR(qr);
    assert.equal(got.text, text);
    assert.equal(got.ecl, ecl);
    assert.equal(got.mask, qr.mask);
  }
  assert.ok(seenVersions.has(1) || seenVersions.has(2) || seenVersions.has(3));
  assert.ok([...seenVersions].some((v) => v >= 7), 'a version with version info is covered');
  assert.ok([...seenVersions].some((v) => v >= 10), 'a version with 16-bit length is covered');
});

test('qrSvg makes a square SVG with a quiet zone', () => {
  const svg = qrSvg('hello', { label: 'Join <me>' });
  assert.match(svg, /^<svg class="qr"[^>]*viewBox="0 0 29 29"/);   // version 1 = 21 modules + 2×4 quiet zone
  assert.match(svg, /aria-label="Join &lt;me&gt;"/);
});
