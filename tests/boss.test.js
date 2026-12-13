// The secret boss: Pako with all 6 legendaries on Sunny Meadow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, CARDS_BY_ID } from '../src/shared/data/cards.js';
import { TAMERS, TAMERS_BY_ID } from '../src/shared/data/tamers.js';
import { effectiveMana, validateLineup } from '../src/shared/engine.js';
import { playMatch, poolOf, poolCards, lineupOptions, teamOf } from '../src/shared/game.js';
import { encodeReplay, decodeReplay, runReplay } from '../src/shared/replay.js';
import { PAKO, BOSS_TEAM, BOSS_BEATER, BOSS_KEY, NO_MANA_LIMIT, createBossGame, bossLineup } from '../src/shared/boss.js';
import { faceOff } from '../src/client/tamer-lines.js';

const KIKO = BOSS_BEATER.team;
const fight = (seed, ids, spells = [], tamer = BOSS_BEATER.tamer) => {
  const g = createBossGame(seed, TAMERS_BY_ID[tamer]);
  const iid = Object.fromEntries(poolOf(g, 0).map((x) => [x.id, x.iid]));
  const lineup = { monsters: ids.map((id) => iid[id]), spells, spellElement: null };
  return { g, r: playMatch(g, 0, 1, { 0: lineup, 1: bossLineup() }, BOSS_KEY, BOSS_KEY) };
};

test('Pako has every legendary, and you can pick from every other beast', () => {
  const legends = CARDS.filter((c) => c.rarity === 'legendary').map((c) => c.id);
  assert.deepEqual([...BOSS_TEAM].sort(), legends.sort());
  const g = createBossGame(1, TAMERS[0]);
  assert.equal(poolOf(g, 0).length, CARDS.length - legends.length);
  assert.ok(poolOf(g, 0).every((x) => CARDS_BY_ID[x.id].rarity !== 'legendary'));
});

test('always Sunny Meadow, and any six beasts fit', () => {
  for (const seed of [1, 2, 3]) assert.equal(createBossGame(seed, TAMERS[0]).conditions[BOSS_KEY].battlefield, 'sunny');
  const dear = CARDS.map((c) => c.mana).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b);
  assert.ok(dear < NO_MANA_LIMIT);
  const g = createBossGame(1, TAMERS_BY_ID['big-bo']); const cond = g.conditions[BOSS_KEY];
  const six = [...poolCards(g, 0)].sort((a, b) => effectiveMana(b.card) - effectiveMana(a.card)).slice(0, 6).map((x) => x.iid);
  const check = (monsters) => validateLineup({ monsters, spells: [] }, poolCards(g, 0), lineupOptions(g, 0, cond));
  assert.ok(check(six).ok);
  assert.ok(!check(['boss-kuma-don']).ok, 'no legendaries for you');
  assert.ok(!check([six[0], six[0]]).ok, 'one of each');
});

test('the team in the developer menu beats him most of the time, a weak one does not', () => {
  const wins = (ids) => Array.from({ length: 60 }, (_, i) => fight(i + 1, ids).r.winnerId === 0).filter(Boolean).length;
  assert.ok(wins(KIKO) > 45);
  assert.ok(wins(['ember-newt', 'cloud-lamb', 'batty-bat', 'rock-mole', 'kappa-kid', 'pixie-pop']) < 3);
});

test('a boss battle can be shared, and plays out the same', () => {
  const { g, r } = fight(7, KIKO);
  const rep = decodeReplay(encodeReplay({ teams: { A: teamOf(g, 0, r.lineups[0]), B: teamOf(g, 1, r.lineups[1]) }, battlefield: 'sunny', manaCap: r.cond.manaCap, seed: r.seed, stage: BOSS_KEY }));
  assert.equal(rep.stage, 'boss');
  assert.equal(rep.teams.B.tamer, PAKO);
  assert.equal(rep.outdated, false);
  assert.deepEqual(runReplay(rep).log, r.result.log);
});

test('every Tamer can face him in the opening', () => {
  for (const t of TAMERS) for (const seed of [0, 1, 9]) {
    const [mine, his] = faceOff(t, PAKO, seed);
    assert.ok(mine.length <= 48 && his.length <= 48 && !/[{}]/.test(mine + his));
  }
  assert.ok(!TAMERS.includes(PAKO) && !TAMERS_BY_ID.pako, 'he is never dealt to a player');
});
