// The bar over a beast in battle: one section per point of max health, armor in dark green.
import test from 'node:test';
import assert from 'node:assert/strict';
import { barSections } from '../src/client/battle-text.js';
import { playBotGame } from '../src/shared/game.js';

const bar = (health, maxHealth, armor) => barSections({ health, maxHealth, armor }).map((c) => c[0]).join('');

test('sections show max health, what is left, and armor', () => {
  assert.equal(bar(3, 3, 0), 'lll');
  assert.equal(bar(3, 3, 2), 'ldd');
  assert.equal(bar(3, 3, 1), 'lld');
  assert.equal(bar(2, 3, 0), 'lle');
  assert.equal(bar(1, 3, 2), 'dee');   // more armor than health left
  assert.equal(bar(0, 3, 2), 'eee');
  assert.equal(bar(-2, 3, 0), 'eee');
});

test('in real battles the filled sections are always the health left', () => {
  for (let s = 1; s <= 40; s++) {
    for (const r of playBotGame(s * 7919, { snapshots: true }).results) {
      for (const u of r.result.log.flatMap((e) => e.units || [])) {
        const list = barSections(u);
        const count = (c) => list.filter((x) => x === c).length;
        assert.equal(list.length, u.maxHealth);
        assert.equal(count('light') + count('dark'), Math.max(0, u.health));
        assert.equal(count('dark'), Math.min(Math.max(0, u.health), u.armor));
      }
    }
  }
});
