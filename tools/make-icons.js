// Draws the home-screen app icons (Pako on a soft pink tile) as PNG files in icons/.
// Run after changing Pako's sprite:  node tools/make-icons.js
// PNG is written by hand (zlib + CRC32), so there's still nothing to install.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { rasterize, colorGrid } from '../src/shared/art/index.js';
import { hex } from '../src/shared/art/pixel.js';

const BG_TOP = [255, 236, 245];
const BG_BOTTOM = [255, 205, 229];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
export function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Colours come as '#rrggbb' or 'rgba(r,g,b,a)' (from mix()).
const rgb = (c) => (c.startsWith('#') ? hex(c).slice(0, 3) : c.match(/[\d.]+/g).slice(0, 3).map(Number));

// size: icon edge in px; art: how much of the edge Pako may use (maskable icons keep to the middle 80%).
export function drawIcon(size, art = 0.7) {
  const s = rasterize('pako');
  const colors = colorGrid(s);
  const scale = Math.max(1, Math.floor((size * art) / s.w));
  const off = Math.floor((size - s.w * scale) / 2);
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const bg = BG_TOP.map((v, i) => Math.round(v + (BG_BOTTOM[i] - v) * t));
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const sx = Math.floor((x - off) / scale); const sy = Math.floor((y - off) / scale);
      const c = sx >= 0 && sy >= 0 && sx < s.w && sy < s.h ? colors[sy][sx] : null;
      const [r, g, b] = c ? rgb(c) : bg;
      px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = 255;
    }
  }
  return encodePng(size, size, px);
}

const ICONS = [
  ['icon-192.png', 192, 0.7], ['icon-512.png', 512, 0.7],
  ['icon-maskable-512.png', 512, 0.56], ['apple-touch-icon.png', 180, 0.72],
];

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/').replace(/^\//, '')}`) {
  const dir = new URL('../icons/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  for (const [file, size, art] of ICONS) {
    writeFileSync(new URL(file, dir), drawIcon(size, art));
    console.log(`icons/${file} (${size}×${size})`);
  }
}
