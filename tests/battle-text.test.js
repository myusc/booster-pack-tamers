// Names in the battle log open a hover card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, termKey } from '../src/client/battle-text.js';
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
