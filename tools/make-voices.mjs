// Records what the Tamers and Pako say, with Kokoro: a free voice program (Apache 2.0) that runs on this computer.
// The game never needs this file or Kokoro, only the finished recordings.
//   1. In a folder outside the project: npm install kokoro-js
//   2. node tools/make-voices.mjs <that folder> [character ids]      (no ids: everyone)
// It writes src/voices/<id>.mp3 and src/client/audio/voice-clips.js. Making the MP3s needs Windows.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { TAMERS } from '../src/shared/data/tamers.js';
import { PAKO } from '../src/shared/boss.js';
import { voiceLines } from '../src/client/tamer-lines.js';

// voice: Kokoro's name, or a mix such as 'am_liam*0.5+af_sky*0.5' · pitch: above 1 is higher
// speed: how fast they talk, whatever the pitch · calm: read "!" as a full stop.
// The game's owner chose these by ear.
export const CAST = {
  'sunny-shield': { voice: 'am_liam*0.65+af_sky*0.35', pitch: 1.18, speed: 0.95, calm: true },
  'lulu-lute': { voice: 'af_bella', pitch: 1.08, speed: 1.0 },
  'fifi-feather': { voice: 'bf_emma', pitch: 1.12, speed: 1.05 },
  'pippy-pocket': { voice: 'am_puck', pitch: 1.25, speed: 1.12 },
  'bonnie-bonk': { voice: 'af_sarah', pitch: 1.0, speed: 1.05 },
  'big-bo': { voice: 'am_onyx', pitch: 0.84, speed: 0.82 },
  'kiko-cog': { voice: 'am_puck', pitch: 1.18, speed: 1.1 },
  'nami-splash': { voice: 'af_nova', pitch: 1.08, speed: 1.0 },
  'rory-roar': { voice: 'am_fenrir', pitch: 0.96, speed: 1.05 },
  'gogo-grr': { voice: 'af_kore', pitch: 0.92, speed: 1.05 },
  'mimi-moon': { voice: 'af_nicole', pitch: 1.1, speed: 0.95 },
  'kuro-kage': { voice: 'bm_lewis*0.5+bm_fable*0.5', pitch: 1.08, speed: 0.92 },
  pako: { voice: 'am_fenrir*0.5+am_eric*0.5', pitch: 1.2, speed: 1.15 },
};

const RATE = 24000;
const GAP = RATE * 0.35;                                      // silence between two lines, so neither leaks into the other

// What to read aloud, when the spelling on screen would be read out letter by letter or oddly.
export function spoken(text) {
  return text.replace(/~/g, '').replace(/^…\s*/, '').replace(/RAWR/g, 'Rahr').replace(/\bGrr\b/g, 'Gurr').replace(/\bHmph\b/g, 'Humph')
    .replace(/\bKuro\b/g, 'Koo-roh').replace(/\bFifi\b/g, 'Feefee').replace(/\bAww\b/g, 'Aw').replace(/\bLa la la\b/g, 'Lah lah lah')
    .replace(/\b([a-z])-(?=\1)/gi, '$1uh-')                        // a shy "h-hello"
    .replace(/\b(ALL|BONK|SUPREME)\b/g, (w) => w.toLowerCase()).replace(/’/g, "'").trim();
}

// Playing it faster raises the pitch, like a tape. The speed was set the other way first, so the talking speed stays.
function repitch(x, p) {
  const out = new Float32Array(Math.floor(x.length / p));
  for (let i = 0; i < out.length; i++) { const at = i * p; const j = Math.floor(at); const f = at - j; out[i] = x[j] * (1 - f) + (x[j + 1] ?? 0) * f; }
  return out;
}

// Cut the silence at both ends (a little stays, so no letter is clipped), even out the loudness, fade the edges.
export function tidy(x) {
  const win = 240; const rms = [];
  for (let i = 0; i + win <= x.length; i += win) { let s = 0; for (let k = 0; k < win; k++) s += x[i + k] ** 2; rms.push(Math.sqrt(s / win)); }
  const top = Math.max(...rms); const loud = rms.map((v) => v > top * 0.03);
  const a = Math.max(0, (loud.indexOf(true) - 3) * win); const b = Math.min(x.length, (loud.lastIndexOf(true) + 9) * win);
  const y = x.slice(a, b);
  const on = rms.filter((v) => v > top * 0.1); const level = Math.sqrt(on.reduce((s, v) => s + v * v, 0) / on.length);
  const gain = 0.13 / level; const soft = (v) => (Math.abs(v) < 0.7 ? v : Math.sign(v) * (0.7 + 0.25 * Math.tanh((Math.abs(v) - 0.7) / 0.25)));
  const fade = 120;
  for (let i = 0; i < y.length; i++) y[i] = soft(y[i] * gain) * Math.min(1, i / fade, (y.length - 1 - i) / fade);
  return y;
}

export function wav(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}

// A mix is the weighted average of two or more of Kokoro's voice files, saved next to them. Returns its name.
function mixed(dir, voice) {
  if (!voice.includes('+')) return voice;
  let sum;
  for (const part of voice.split('+')) {
    const [name, w] = part.split('*'); const b = readFileSync(join(dir, `${name}.bin`));
    const v = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    sum ||= new Float32Array(v.length); v.forEach((x, i) => { sum[i] += x * Number(w); });
  }
  const name = `${voice[0]}x_${voice.replace(/[^a-z0-9]+/g, '_')}`;
  writeFileSync(join(dir, `${name}.bin`), Buffer.from(sum.buffer));
  return name;
}

// The recordings in `dir` become the game's MP3s and its list of clips.
function pack(dir) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  mkdirSync(join(root, 'src/voices'), { recursive: true });
  const hash = createHash('sha256'); const all = {};
  for (const { id } of [...TAMERS, PAKO]) {
    const mp3 = join(root, 'src/voices', `${id}.mp3`);
    execFileSync('powershell', ['-NoProfile', '-File', join(root, 'tools', 'wav-to-mp3.ps1'), '-in', resolve(dir, `${id}.wav`), '-out', mp3], { stdio: 'inherit' });
    hash.update(readFileSync(mp3));
    all[id] = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8'));
  }
  const rows = Object.entries(all).map(([id, clips]) => `  '${id}': {\n${Object.entries(clips).map(([line, at]) => `    ${JSON.stringify(line)}: [${at.join(', ')}],`).join('\n')}\n  },`);
  writeFileSync(join(root, 'src/client/audio/voice-clips.js'), `// Made by tools/make-voices.mjs, don't edit. For each character, what they say: [where it starts in the MP3, how long it is], in seconds.
export const VOICE_SET = '${hash.digest('hex').slice(0, 8)}';   // changes with the recordings, so browsers fetch the new ones
export const CLIPS = {\n${rows.join('\n')}\n};\n`);
}

async function main([kokoro, ...only]) {
  const out = join(resolve(kokoro), 'recordings');
  if (only[0] === '--pack') { pack(out); return; }             // the recordings are fine, only make the files again
  const { KokoroTTS } = await import(pathToFileURL(join(resolve(kokoro), 'node_modules/kokoro-js/dist/kokoro.js')));
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' });
  const voices = join(resolve(kokoro), 'node_modules/kokoro-js/voices');
  tts._validate_voice = (v) => v[0];                          // so it takes our mixes; the first letter is the accent
  const say = async (c, text) => tidy(repitch((await tts.generate(c.calm ? spoken(text).replace(/!/g, '.') : spoken(text), { voice: mixed(voices, c.voice), speed: c.speed / c.pitch })).audio, c.pitch));
  mkdirSync(out, { recursive: true });
  for (const t of [...TAMERS, PAKO]) {
    if (only.length && !only.includes(t.id)) continue;
    const clips = {}; const parts = []; let at = 0;
    for (const line of voiceLines(t)) {
      const x = await say(CAST[t.id], line);
      clips[line] = [at / RATE, x.length / RATE].map((v) => +v.toFixed(3));
      parts.push(x, new Float32Array(GAP)); at += x.length + GAP;
    }
    const all = new Float32Array(at); let i = 0;
    for (const p of parts) { all.set(p, i); i += p.length; }
    writeFileSync(join(out, `${t.id}.wav`), wav(all));
    writeFileSync(join(out, `${t.id}.json`), JSON.stringify(clips));
    console.log(t.id, Object.keys(clips).length, 'lines', (at / RATE).toFixed(1), 's');
  }
  pack(out);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main(process.argv.slice(2));
