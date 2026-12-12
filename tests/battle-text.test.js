// Names in the battle log open a hover card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, termKey, turnStates, lineRows, lineSpot } from '../src/client/battle-text.js';
import { battleLine } from '../src/client/battle-lines.js';
import { TAMERS } from '../src/shared/data/tamers.js';
import { SPELLS } from '../src/shared/data/rules.js';
import { ABILITIES } from '../src/shared/data/abilities.js';

const names = { A: 'Ann', B: 'Bob' };

test('every trap, signature move and ability has its own tip', () => {
  for (const t of TAMERS) {
    assert.equal(termKey(t.signature.name), `sig:${t.id}`);
    assert.match(describe({ type: 'signature', side: 'A', tamer: t.name, name: t.signature.name }, names), new RegExp(`data-tip="sig:${t.id}"`));
  }
  for (const s of SPELLS) {
    assert.equal(termKey(s.name), `spell:${s.id}`);
    assert.match(describe({ type: 'trap', side: 'B', spell: s.id, name: s.name, icon: s.icon }, names), new RegExp(`data-tip="spell:${s.id}"`));
  }
  for (const [id, a] of Object.entries(ABILITIES)) {
    assert.equal(termKey(a.name), `ability:${id}`);
    assert.match(describe({ type: 'grant', unit: 'A1', name: 'Rock Mole', ability: id }, names), new RegExp(`data-tip="ability:${id}"`));
  }
});

test('damage sources get a tip when they have one', () => {
  const hurt = (source) => describe({ type: 'hurt', unit: 'A1', name: 'Rock Mole', amount: 1, kind: 'raw', source }, names);
  assert.match(hurt('Meteor Spell'), /from <span class="term" data-tip="spell:fireworks"/);
  assert.match(hurt('Rhino Ram’s Thorns'), /from Rhino Ram’s <span class="term" data-tip="ability:thorns"[^>]*>Thorns</);
  assert.match(hurt('Sudden death'), /from Sudden death</);
});

test('the attack order bar shows who acted, acts, waits, is stunned or fainted', () => {
  const u = (uid, over = {}) => ({ uid, alive: true, stunned: false, ...over });
  const order = ['A0', 'B0', 'A1', 'B1', 'A2'];
  const units = [u('A0'), u('B0'), u('A1', { stunned: true }), u('B1', { alive: false }), u('A2')];
  const look = (at, skips) => turnStates(order, units, at, skips).map((x) => x.state + (x.dazed ? '*' : '')).join(' ');
  assert.equal(look(-1), 'wait wait stunned* fainted wait');
  assert.equal(look(1), 'done now stunned* fainted wait');
  assert.equal(look(2, true), 'done done now* fainted wait');
  assert.equal(look(5), 'done done done fainted done');
});

test('turn order events never show up in the battle log', () => {
  assert.equal(describe({ type: 'order', round: 1, order: ['A0'] }, names), '');
  assert.equal(describe({ type: 'turn', round: 1, unit: 'A0' }, names), '');
});

test('the line of beasts is a triangle: 1, then 2, then 3 beasts, each place a short step from the next', () => {
  const at = [0, 1, 2, 3, 4, 5].map(lineSpot);
  assert.equal(new Set(at.map((p) => `${p.row}:${p.col}`)).size, 6);
  assert.deepEqual(at.map((p) => p.row), [0, 1, 1, 2, 2, 2]);
  assert.equal(at[0].col, 0, 'the front beast is in the middle');
  for (const row of [0, 1, 2]) assert.equal(at.filter((p) => p.row === row).reduce((sum, p) => sum + p.col, 0), 0, `row ${row + 1} is centred`);
  for (let i = 1; i < 6; i++) assert.ok(Math.abs(at[i].col - at[i - 1].col) <= 1 && at[i].row - at[i - 1].row <= 1, `${i} to ${i + 1}`);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(lineRows), [1, 2, 2, 3, 3, 3]);
});

test('Pako calls every round, with a cheer each time', () => {
  for (let round = 1; round <= 60; round++) {
    const line = battleLine({ type: 'round', round }, names, () => null);
    assert.equal(line.text, `Round ${round}!`);
    assert.ok(line.sub && line.sub.length <= 32, `round ${round}`);
  }
});

test('news that used to pop up over the field has its own line for Pako', () => {
  const line = (e) => battleLine(e, names, () => null);
  assert.deepEqual(line({ type: 'setBonus', side: 'B', name: 'Water Trio', text: 'Heals.' }), { text: '✨ Water Trio!', sub: 'Heals.', side: 'B', wrap: true });
  const full = line({ type: 'unique', unit: 'A1', name: 'Wolfie Moon', ability: 'fullMoon', text: 'transforms!' });
  assert.ok(full.text.endsWith('Wolfie Moon') && full.sub === 'Transforms!' && full.side === 'A');
  assert.match(line({ type: 'sudden' }).text, /Sudden death/);
});
