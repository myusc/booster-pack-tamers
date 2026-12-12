// The result card after a battle: the star of the battle and the beasts still standing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { battleStar, beastsStanding } from '../src/client/battle-result.js';
import { simulate } from '../src/shared/engine.js';
import { CARDS, CARDS_BY_ID } from '../src/shared/data/cards.js';
import { TAMERS } from '../src/shared/data/tamers.js';
import { SPELLS } from '../src/shared/data/rules.js';
import { makeRng } from '../src/shared/rng.js';

const card = (name, over) => ({ id: name, iid: name, name, element: 'neutral', rarity: 'common', mana: 1, type: 'melee', attack: 1, speed: 1, armor: 0, health: 5, abilities: [], ...over });

test('star and beasts standing agree with the battle, over many battles', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const rng = makeRng(seed);
    const any = (list) => list[Math.floor(rng.next() * list.length)];
    const team = () => ({ name: 't', tamer: any(TAMERS), cards: Array.from({ length: 4 }, (_, k) => ({ ...any(CARDS), iid: `i${k}` })), spells: [any(SPELLS).id, any(SPELLS).id] });
    const res = simulate(team(), team(), { seed });
    const w = res.winner;
    const fainted = res.log.filter((e) => e.type === 'faint' && e.side === w).length;
    assert.equal(beastsStanding(res), 4 - fainted, `seed ${seed}`);
    const star = battleStar(res);
    if (!star) continue;
    assert.equal(star.uid[0], w);
    assert.equal(CARDS_BY_ID[star.cardId].name, star.name);
    assert.ok(star.damage > 0 && star.damage <= res.damage[w], `seed ${seed}: ${star.damage} of ${res.damage[w]}`);
  }
});

test('the star is the hardest hitter on the winning side, or nobody', () => {
  const res = simulate(
    { name: 'a', tamer: null, cards: [card('Wall', { attack: 1, health: 60 }), card('Archer', { type: 'ranged', attack: 6 })], spells: [] },
    { name: 'b', tamer: null, cards: [card('Foe', { attack: 1, health: 30 })], spells: [] }, { seed: 3 });
  assert.equal(res.winner, 'A');
  assert.equal(battleStar(res).name, 'Archer');
  assert.equal(battleStar({ winner: 'A', log: [{ type: 'end', units: [] }] }), null);
  // A reflected spell hurts its own caster, so it earns nobody anything.
  assert.equal(battleStar({ winner: 'A', log: [{ type: 'attack', reflected: true, attacker: 'A0', armorDamage: 0, healthDamage: 5 }, { type: 'end', units: [{ uid: 'A0', cardId: 'x' }] }] }), null);
});
