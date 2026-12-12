// The coach: what to change after a lost battle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lossTip } from '../src/shared/coach.js';
import { simulate, validateLineup } from '../src/shared/engine.js';
import { tipHtml } from '../src/client/battle-result.js';
import { createGame, botsPickTamers, startDraft, draftRound, botsAfterDraft, rivalOf, rollConditions, botLineupFor, teamOf, poolCards, lineupOptions } from '../src/shared/game.js';

const card = (name, over) => ({ id: name, iid: name, name, element: 'neutral', rarity: 'common', mana: 1, type: 'melee', attack: 2, speed: 2, armor: 0, health: 5, abilities: [], ...over });
const team = (...cards) => ({ name: 't', tamer: null, cards, spells: [] });
const cond = { manaCap: 12, battlefield: 'sunny' };
const ask = (mine, rival, pool = mine, over = {}) => lossTip({ teams: { A: team(...mine), B: team(...rival) }, side: 'A', pool, affinity: null, cond, seed: 7, ...over });

const archers = [card('Archer 1', { type: 'ranged', attack: 4, health: 3 }), card('Archer 2', { type: 'ranged', attack: 4, health: 3 })];
const wall = card('Wall', { attack: 1, armor: 4, health: 12 });

test('a tank at the back is told to go in front', () => {
  const tip = ask([...archers, wall], [card('Foe 1', { attack: 4, health: 14 }), card('Foe 2', { attack: 4, health: 12 })]);
  assert.equal(tip.kind, 'move');
  assert.equal(tip.card.name, 'Wall');
  assert.equal(tip.to, 0);
  assert.equal(tip.toughest, true);
  assert.ok(tip.after - tip.before >= 0.12);
  assert.match(tipHtml(tip), /<b>Wall<\/b> in front\. That .*up from .*front takes most hits/);
});

test('a better unused card is suggested only if it is allowed and fits the mana cap', () => {
  const weak = [card('Weak 1', { attack: 1 }), card('Weak 2', { attack: 1 })];
  const rival = [card('Foe 1', { attack: 2, health: 8 }), card('Foe 2', { attack: 2, health: 8 })];
  const hero = (over) => [...weak, card('Hero', { type: 'magic', attack: 8, speed: 5, health: 15, mana: 6, ...over })];
  const full = { cond: { manaCap: 7, battlefield: 'sunny' } };
  const swap = ask(weak, rival, hero(), full);
  assert.equal(swap.kind, 'swap');
  assert.equal(swap.card.name, 'Hero');
  assert.match(tipHtml(swap), /<b>Hero<\/b> instead of <b>Weak/);
  assert.equal(ask(weak, rival, hero()).kind, 'add');
  assert.notEqual(ask(weak, rival, hero({ mana: 12 })).card?.name, 'Hero');
  assert.notEqual(ask(weak, rival, hero(), { cond: { manaCap: 12, battlefield: 'hush' } }).card?.name, 'Hero');
  assert.notEqual(ask(weak, rival, hero(), { cond: { manaCap: 12, battlefield: 'treehouse' } }).card?.name, 'Hero');
});

test('an even fight was bad luck, a hopeless one a tough match-up', () => {
  const twin = [card('Twin')];
  const even = ask(twin, twin);
  assert.equal(even.kind, 'unlucky');
  assert.match(tipHtml(even), /unlucky/);
  const hopeless = ask(twin, [card('Giant', { attack: 9, speed: 5, health: 60 })]);
  assert.equal(hopeless.kind, 'tough');
  assert.equal(hopeless.before, 0);
  assert.match(tipHtml(hopeless, { name: 'A <b>', round: 1 }), /almost never.*A &lt;b&gt;.*round 1/);
});

test('in real games the advice is legal, repeatable and really wins more often', () => {
  let losses = 0; let advice = 0; let worse = 0; let gain = 0;
  for (let s = 1; losses < 40; s++) {
    const g = createGame(s * 7919, 'P', 0);
    botsPickTamers(g); startDraft(g);
    while (!g.draft.done) draftRound(g);
    botsAfterDraft(g);
    const rival = rivalOf(g, 0); const c = rollConditions(g, 'x', [0, rival]);
    const lineup = botLineupFor(g, 0, c); lineup.monsters = g.rng.shuffle(lineup.monsters);
    const teams = { A: teamOf(g, 0, lineup), B: teamOf(g, rival, botLineupFor(g, rival, c)) };
    if (simulate(teams.A, teams.B, { seed: s, battlefield: c.battlefield }).winner === 'A') continue;
    losses++;
    const opts = lineupOptions(g, 0, c, lineup.spellElement); const pool = poolCards(g, 0);
    const input = { teams, side: 'A', pool: pool.map((x) => x.card), affinity: opts.affinity, cond: c, seed: s };
    const tip = lossTip(input);
    if (losses <= 5) assert.deepEqual(lossTip(input), tip);
    if (!tip.cards) continue;
    advice++;
    const check = validateLineup({ ...lineup, monsters: tip.cards.map((x) => x.iid) }, pool, opts);
    assert.ok(check.ok, check.error);
    const wins = (cards) => { let n = 0; for (let k = 0; k < 200; k++) n += simulate({ ...teams.A, cards }, teams.B, { seed: 9e8 + k, battlefield: c.battlefield, snapshots: false }).winner === 'A'; return n / 200; };
    const better = wins(tip.cards) - wins(teams.A.cards);
    gain += better; if (better <= 0) worse++;
  }
  assert.ok(advice >= 12, `${advice} of ${losses} losses got advice`);
  assert.equal(worse, 0);
  assert.ok(gain / advice > 0.12, `average gain ${gain / advice}`);
});
