import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CHANNELS, CHIRPS, parseTrack, noteToMidi, STEPS_PER_BAR } from '../src/client/audio/score.js';
import { TAMERS } from '../src/shared/data/tamers.js';

test('note names parse to MIDI numbers', () => {
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(noteToMidi('C#6'), 85);
  assert.equal(noteToMidi('Bb5'), 82);
  assert.equal(noteToMidi('H2'), null);
});

test('the 4 music tracks are well formed: whole bars, channels in step, every note valid', () => {
  assert.deepEqual(Object.keys(TRACKS).sort(), ['battle', 'champion', 'final', 'lobby']);
  for (const [id, track] of Object.entries(TRACKS)) {
    const p = parseTrack(track);
    const steps = p.lead.steps;
    assert.equal(steps % STEPS_PER_BAR, 0, `${id}: lead is not whole bars`);
    for (const ch of CHANNELS) {
      assert.equal(p[ch].steps, steps, `${id}.${ch} has ${p[ch].steps} steps, lead has ${steps}`);
      for (const e of p[ch].events) {
        if (ch === 'drums') assert.match(e.drum, /^[ksho]$/, `${id}: unknown drum "${e.drum}"`);
        else assert.ok(Number.isInteger(e.midi), `${id}.${ch}: bad note at step ${e.step} ("${p[ch].tokens[e.step]}")`);
      }
    }
    assert.ok(track.bpm >= 90 && track.bpm <= 200, `${id}: bpm ${track.bpm}`);
    if (!track.loop) assert.ok(TRACKS[track.then], `${id}: one-shot track must hand over to another track`);
  }
  assert.ok(TRACKS.final.bpm > TRACKS.battle.bpm, 'the final should be faster than the semifinal battle music');
});

test('holds extend notes and rests cut them', () => {
  const p = parseTrack({ lead: 'C5 - - . D5 - . .', bass: '. . . . . . . .', arp: '. . . . . . . .', drums: 'k . . . s . - .' });
  assert.deepEqual(p.lead.events.map((e) => [e.step, e.len]), [[0, 3], [4, 2]]);
});

test('every Tamer has a 3-note voice chirp', () => {
  for (const t of TAMERS) {
    const c = CHIRPS[t.id];
    assert.ok(c, `no chirp for ${t.id}`);
    assert.equal(c.notes.length, 3);
    for (const n of c.notes) assert.ok(noteToMidi(n) != null, `${t.id}: bad note ${n}`);
  }
  assert.equal(Object.keys(CHIRPS).length, TAMERS.length + 1);      // and Pako, the secret boss
});
