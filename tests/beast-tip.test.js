import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, CARDS_BY_ID } from '../src/shared/data/cards.js';
import { ABILITIES } from '../src/shared/data/abilities.js';
import { makeInstance } from '../src/shared/draft.js';
import { esc } from '../src/client/battle-text.js';
import { lineupTip, reachText, spotTrouble } from '../src/client/beast-tip.js';

const sprite = (id) => `<img alt="${id}">`;
const tip = (id, o = {}) => lineupTip(makeInstance(id), { battlefield: 'sunny', sprite, ...o });

test('the info card names every stat and explains every ability of all 48 beasts', () => {
  for (const c of CARDS) {
    const html = tip(c.id);
    for (const t of [esc(c.name), esc(c.beast), c.rarity, `Health <b>${c.health}</b>`, `Speed <b>${c.speed}</b>`, `Armor <b>${c.armor}</b>`, `attack <b>${c.attack}</b>`, reachText(c, 'sunny')]) assert.ok(html.includes(t), `${c.id}: ${t}`);
    for (const a of c.abilities) assert.ok(html.includes(esc(ABILITIES[a].name)) && html.includes(esc(ABILITIES[a].text)), `${c.id}: ${a}`);
    assert.ok(!/undefined|null|NaN/.test(html), c.id);
  }
});

test('bad spots: ranged in front, melee behind, unless an ability or the cave helps', () => {
  const c = (id) => CARDS_BY_ID[id];
  assert.equal(spotTrouble(c('flame-ferret'), 0, 'sunny'), 'front');
  assert.equal(spotTrouble(c('flame-ferret'), 1, 'sunny'), null);
  assert.equal(spotTrouble(c('kappa-kid'), 0, 'sunny'), null);
  assert.equal(spotTrouble(c('kappa-kid'), 1, 'sunny'), 'wait');
  assert.equal(spotTrouble(c('kappa-kid'), 4, 'cave'), null);
  assert.equal(spotTrouble(c('kelpie-kun'), 1, 'sunny'), null);      // Reach
  assert.equal(spotTrouble(c('kelpie-kun'), 2, 'sunny'), 'wait');
  assert.equal(spotTrouble(c('sala-mochi'), 0, 'sunny'), null);      // magic
  for (const s of CARDS.filter((x) => x.type === 'melee' && x.abilities.includes('sneak'))) assert.equal(spotTrouble(s, 5, 'sunny'), null);
});

test('the info card shows your mana cost, bans and warnings', () => {
  assert.match(tip('kappa-kid', { affinity: 'water' }), /Water costs you 1 less mana/);
  assert.match(tip('kappa-kid', { affinity: 'water' }), / 1💎/);
  assert.doesNotMatch(tip('bubble-axolotl', { affinity: 'water' }), /less mana/);    // already costs 1
  assert.match(tip('sala-mochi', { battlefield: 'hush' }), /🚫 Hush Library/);
  assert.match(tip('flame-ferret', { pos: 0 }), /can’t attack from the front/);
  assert.match(tip('kelpie-kun', { pos: 3 }), /moves up to spot 2/);
  assert.doesNotMatch(tip('flame-ferret'), /⚠️/);
});
