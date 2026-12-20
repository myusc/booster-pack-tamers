// The recorded voices: every line has a clip, and every clip fits in its file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { TAMERS } from '../src/shared/data/tamers.js';
import { PAKO } from '../src/shared/boss.js';
import { TAMER_LINES, faceOff, signatureCall, trapLine, voiceLines } from '../src/client/tamer-lines.js';
import { CLIPS, VOICE_SET } from '../src/client/audio/voice-clips.js';

const CAST = [...TAMERS, PAKO];
const file = (id) => readFileSync(new URL(`../src/voices/${id}.mp3`, import.meta.url));

test('every line has a recording, and no recording is left over', () => {
  assert.deepEqual(Object.keys(CLIPS).sort(), CAST.map((t) => t.id).sort());
  for (const t of CAST) assert.deepEqual(Object.keys(CLIPS[t.id]).sort(), voiceLines(t).sort(), `${t.id}: run tools/make-voices.mjs`);
});

test('whatever a battle can say has a recording', () => {
  for (const a of CAST) {
    for (const line of [a.intro, a.win]) assert.ok(CLIPS[a.id][line], line);
    if (a.signature) {
      assert.ok(CLIPS[a.id][signatureCall(a.signature.name)], a.id);
      for (let n = 0; n < 4; n++) assert.ok(CLIPS[a.id][trapLine(a, 12345, n)], a.id);
    }
    for (const b of CAST) if (a !== b) for (const seed of [0, 1, 8, 9, 2 ** 31 - 1]) {
      const [first, second] = faceOff(a, b, seed);
      assert.ok(CLIPS[a.id][first], `${a.id}: ${first}`);
      assert.ok(CLIPS[b.id][second], `${b.id}: ${second}`);
    }
  }
});

test('no line has a gap for a name any more', () => {
  assert.ok(!JSON.stringify(TAMER_LINES).includes('{r}'));
});

test('clips follow each other with a silence between them, and end inside the MP3', () => {
  for (const [id, clips] of Object.entries(CLIPS)) {
    let end = 0;
    for (const [line, [at, length]] of Object.entries(clips)) {
      assert.ok(at >= end, `${id}: ${line} overlaps`);
      assert.ok(length > 0.25 && length < 5, `${id}: ${line} takes ${length} s`);
      end = at + length + 0.3;
    }
    const seconds = (file(id).length * 8) / 48000;             // 48 kbit/s
    assert.ok(end <= seconds + 0.1, `${id}: ${end} s of clips in ${seconds} s`);
  }
});

test('the voices stay small, and their version matches the files', () => {
  assert.deepEqual(readdirSync(new URL('../src/voices/', import.meta.url)).sort(), CAST.map((t) => `${t.id}.mp3`).sort());
  const hash = createHash('sha256'); let size = 0;
  for (const t of CAST) { const b = file(t.id); hash.update(b); size += b.length; }
  assert.ok(size < 2.5e6, `${size} bytes`);
  assert.equal(hash.digest('hex').slice(0, 8), VOICE_SET);
});
