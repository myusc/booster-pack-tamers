// The staged battle: portraits, field cards, lines and card places (no browser needed).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TAMERS } from '../src/shared/data/tamers.js';
import { ELEMENTS } from '../src/shared/data/cards.js';
import { rasterize, colorGrid, portrait, fieldCard } from '../src/shared/art/index.js';
import { TAMER_LINES, TAMER_PAIRS, TAMER_STORIES, faceOff, trapLine } from '../src/client/tamer-lines.js';
import { cardPlan } from '../src/client/battle-scene.js';

test('every Tamer has a close-up that can rest, talk and blink', () => {
  for (const t of TAMERS) {
    const frames = ['rest', 'talk', 'blink'].map((f) => rasterize(portrait(t.id, f)));
    for (const s of frames) {
      assert.ok(s, t.id);
      assert.equal(s.grid.length, s.h);
      assert.ok(s.grid.every((r) => r.length === s.w), `${t.id}: row length`);
      assert.ok(colorGrid(s).flat().every((c) => c === null || /^#[0-9a-f]{6}$/.test(c)), `${t.id}: colours`);
    }
    const [rest, talk, blink] = frames.map((s) => JSON.stringify(colorGrid(s)));
    assert.notEqual(rest, talk); assert.notEqual(rest, blink);
  }
});

test('the field cards have a flat, half-turned and edge-on picture for every kind', () => {
  for (const kind of ['mine', 'rival', 'trap', ...Object.keys(ELEMENTS).map((e) => `open-${e}`)]) {
    for (const turn of [0, 1, 2]) assert.ok(rasterize(fieldCard(kind, turn)), `${kind}-${turn}`);
  }
});

test('every Tamer has lines for every rival, with the name filled in', () => {
  for (const a of TAMERS) {
    for (const k of ['open', 'reply', 'trap']) assert.equal(TAMER_LINES[a.id][k].length, 2, `${a.id} ${k}`);
    for (const n of [0, 1, 2]) assert.ok(trapLine(a, 12345, n));
    for (const b of TAMERS) for (const seed of [0, 1, 8, 2 ** 31 - 1]) {
      const lines = faceOff(a, b, seed);
      assert.equal(lines.length, 2);
      for (const l of lines) { assert.ok(l && !l.includes('{'), `${a.id} vs ${b.id}: ${l}`); assert.ok(l.length <= 48, `too long: ${l}`); }
      assert.deepEqual(lines, faceOff(a, b, seed));
    }
  }
  for (const p of TAMER_PAIRS) for (const [id, l] of Object.entries(p)) assert.ok(TAMER_LINES[id] && l.open && l.reply, id);
});

test('every Tamer has a short story for the main menu', () => {
  assert.deepEqual(Object.keys(TAMER_STORIES).sort(), TAMERS.map((t) => t.id).sort());
  for (const [id, text] of Object.entries(TAMER_STORIES)) assert.ok(text.length >= 60 && text.length <= 170, `${id}: ${text.length} letters`);
});

test('beasts take the first places and traps the ones after, each its own', () => {
  const units = (n) => Array.from({ length: n }, (_, i) => ({ uid: `A${i}`, element: 'fire' }));
  for (let beasts = 1; beasts <= 6; beasts++) for (let traps = 0; traps + beasts <= 6; traps++) {
    const plan = cardPlan(units(beasts), Array(traps).fill('fireworks'));
    assert.deepEqual(plan.map((c) => c.place), [...Array(beasts + traps).keys()]);
    assert.deepEqual(plan.map((c) => c.kind), [...Array(beasts).fill('beast'), ...Array(traps).fill('trap')]);
  }
});
