import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/shared/rng.js';
import { createDraft, applyPicks, cardOf, forge, heavyLifter, tidePool, nextPackFor } from '../src/shared/draft.js';
import { CARDS, CARDS_BY_ID } from '../src/shared/data/cards.js';
import { TAMERS, TAMERS_BY_ID } from '../src/shared/data/tamers.js';
import { playBotGame, createGame, botsPickTamers, startDraft, draftRound, rollConditions } from '../src/shared/game.js';
import { botLineup, completeLineup } from '../src/shared/bots.js';
import { validateLineup } from '../src/shared/engine.js';
import { BATTLEFIELDS, allowedSpells } from '../src/shared/data/rules.js';

const rarity = (inst) => CARDS_BY_ID[inst.id].rarity;
const plain = Array(4).fill(null);
const picks = (n = 4) => Array.from({ length: n }, () => ({ index: 0 }));

test('card pool: 48 cards, 8 per element with 4C/2R/1E/1L; legendaries are unique', () => {
  assert.equal(CARDS.length, 48);
  for (const el of ['neutral', 'wind', 'earth', 'water', 'fire', 'spooky']) {
    const cs = CARDS.filter((c) => c.element === el);
    assert.deepEqual(['common', 'rare', 'epic', 'legendary'].map((r) => cs.filter((c) => c.rarity === r).length), [4, 2, 1, 1], el);
  }
  assert.equal(TAMERS.length, 12);
});

test('packs: 3 commons, 2 rares, 1 epic or legendary; no duplicate cards in a draft', () => {
  let legendaries = 0;
  for (let s = 1; s <= 200; s++) {
    const d = createDraft(makeRng(s), CARDS, plain);
    for (const pack of d.packs) {
      const r = pack.map(rarity);
      assert.equal(r.filter((x) => x === 'common').length, 3);
      assert.equal(r.filter((x) => x === 'rare').length, 2);
      assert.equal(r.filter((x) => x === 'epic' || x === 'legendary').length, 1);
      legendaries += r.filter((x) => x === 'legendary').length;
    }
    const ids = d.packs.flat().map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
  }
  assert.ok(legendaries > 40 && legendaries < 130, `legendary count ${legendaries}`); // ~10% of 800 slots
});

test('draft: 6 picks each, packs pass left', () => {
  const d = createDraft(makeRng(7), CARDS, plain);
  const pack0 = d.packs[0].map((c) => c.iid);
  applyPicks(d, picks(), makeRng(1));
  assert.deepEqual(d.packs[1].map((c) => c.iid), pack0.slice(1));
  while (!d.done) applyPicks(d, picks(), makeRng(1));
  assert.deepEqual(d.picks.map((p) => p.length), [6, 6, 6, 6]);
});

const tamersWith = (perk) => [TAMERS.find((t) => t.perk.id === perk), null, null, null];

test('perks: Hoard, Keen Eye, Encore, Tinker, Pickpocket', () => {
  const h = createDraft(makeRng(3), CARDS, tamersWith('hoard'));
  assert.equal(h.packs[0].map(rarity).filter((r) => r === 'rare').length, 3);

  const k = createDraft(makeRng(3), CARDS, tamersWith('keenEye'));
  assert.equal(k.bonus[0].length, 2);
  const bonusIid = k.bonus[0][1].iid;
  applyPicks(k, [{ bonusIndex: 1 }, { index: 0 }, { index: 0 }, { index: 0 }], makeRng(1));
  assert.equal(k.picks[0][0].iid, bonusIid);

  const e = createDraft(makeRng(3), CARDS, tamersWith('encore'));
  applyPicks(e, [{ index: 0, encoreIndex: 1 }, { index: 0 }, { index: 0 }, { index: 0 }], makeRng(1));
  assert.equal(e.picks[0].length, 2);
  assert.equal(e.packs[1].length, 5); // refilled to normal size
  assert.throws(() => applyPicks(e, [{ index: 0, encoreIndex: 1 }, { index: 0 }, { index: 0 }, { index: 0 }], makeRng(1)));

  const t = createDraft(makeRng(3), CARDS, tamersWith('tinker'));
  const before = t.packs[0].map((c) => c.iid);
  applyPicks(t, [{ index: 5, tinker: true }, { index: 0 }, { index: 0 }, { index: 0 }], makeRng(1));
  assert.notDeepEqual(t.picks[0].map((c) => c.iid), [before[5]].concat([]).slice(1)); // sanity: pick happened
  assert.equal(t.perkUsed[0], true);

  const p = createDraft(makeRng(3), CARDS, tamersWith('pickpocket'));
  applyPicks(p, picks(), makeRng(1));
  const mine = p.picks[0][0].iid;
  const theirs = p.packs[0][2].iid;
  applyPicks(p, [{ index: 0, pickpocket: { give: mine, take: 2 } }, { index: 0 }, { index: 0 }, { index: 0 }], makeRng(1));
  assert.ok(p.picks[0].some((c) => c.iid === theirs));
});

test('perks: Intimidate, Poisoned Gift, Dark Pact preview', () => {
  const i = createDraft(makeRng(4), CARDS, tamersWith('intimidate'));
  applyPicks(i, [{ index: 0, intimidate: 0 }, { index: 0 }, { index: 0 }, { index: 0 }], makeRng(1));
  assert.equal(i.packs[1].length, 5);

  const g = createDraft(makeRng(4), CARDS, tamersWith('poisonedGift'));
  const marked = g.packs[0][1].iid;
  applyPicks(g, [{ index: 0, gift: 0 }, { index: 0 }, { index: 0 }, { index: 0 }], makeRng(1));
  applyPicks(g, picks(), makeRng(1)); // player 1 takes index 0 = the marked card
  const got = g.picks[1].find((c) => c.iid === marked);
  assert.equal(got.bonus.health, -1);
  assert.equal(cardOf(got).health, Math.max(1, CARDS_BY_ID[got.id].health - 1));

  const d = createDraft(makeRng(4), CARDS, tamersWith('darkPact'));
  assert.equal(nextPackFor(d, 0), d.packs[3]);
});

test('after-draft perks: Forge, Heavy Lifter, Tide Pool', () => {
  const d = createDraft(makeRng(5), CARDS, plain);
  while (!d.done) applyPicks(d, picks(), makeRng(1));
  const common = d.picks[0].find((c) => rarity(c) === 'common');
  forge(d, 0, common.iid);
  assert.deepEqual(common.bonus, { attack: 1, health: 1 });
  heavyLifter(d, 1, makeRng(2));
  assert.equal(d.picks[1].length, 7);
  const old = d.picks[2][0];
  const got = tidePool(d, 2, old.iid, makeRng(3));
  assert.equal(rarity(got), rarity(old));
  assert.equal(d.picks[2].length, 6);
});

test('conditions: mana cap 12–30, Battlefield never repeats twice in a row', () => {
  const g = createGame(9);
  let last = null;
  for (let k = 0; k < 200; k++) {
    const c = rollConditions(g, `m${k}`);
    assert.ok(c.manaCap >= 12 && c.manaCap <= 30);
    assert.ok(BATTLEFIELDS.some((b) => b.id === c.battlefield));
    assert.notEqual(c.battlefield, last);
    last = c.battlefield;
  }
});

test('mana caps cluster in the middle (two dice): extremes are rare but possible', () => {
  const g = createGame(4);
  const seen = {};
  const n = 4000;
  for (let k = 0; k < n; k++) { const c = rollConditions(g, `c${k}`).manaCap; seen[c] = (seen[c] || 0) + 1; }
  const share = (lo, hi) => Object.entries(seen).filter(([c]) => c >= lo && c <= hi).reduce((t, [, v]) => t + v, 0) / n;
  assert.ok(seen[12] > 0 && seen[30] > 0, 'both ends can still be rolled');
  assert.ok(share(12, 15) < 0.12, `low caps are rare (${share(12, 15)})`);
  assert.ok(share(18, 24) > 0.5, `most caps are in the middle (${share(18, 24)})`);
});

test('bot lineups are always legal on every Battlefield', () => {
  for (let s = 1; s <= 30; s++) {
    const g = createGame(s, 'x', 0);
    botsPickTamers(g);
    startDraft(g);
    while (!g.draft.done) draftRound(g);
    for (const p of g.players) {
      for (const b of BATTLEFIELDS) {
        const opts = { tamer: p.tamer, manaCap: 12 + (s % 19), battlefield: b.id };
        const pool = g.draft.picks[p.id];
        const l = botLineup(pool, opts);
        if (!l.monsters.length) continue; // e.g. Hush Library with an all-magic pool
        const check = validateLineup(l, pool.map((inst) => ({ iid: inst.iid, card: cardOf(inst) })), { ...opts, spellElement: l.spellElement });
        assert.ok(check.ok, `${s} ${b.id}: ${check.error}`);
      }
    }
  }
});

test('a lineup finished when time runs out keeps the picks in order and is always legal', () => {
  let filled = 0;
  for (let s = 1; s <= 36; s++) {
    const g = createGame(s, 'x', 0);
    botsPickTamers(g);
    startDraft(g);
    while (!g.draft.done) draftRound(g);
    const tamer = TAMERS[s % TAMERS.length];
    const pool = g.draft.picks[0];
    const cards = pool.map((inst) => ({ iid: inst.iid, card: cardOf(inst) }));
    for (const b of BATTLEFIELDS) {
      const opts = { tamer, affinity: tamer.element, manaCap: 12 + (s % 19), battlefield: b.id, spellElement: null };
      for (const n of [0, 1, 2, 3]) {
        const trap = allowedSpells(tamer, null)[0];
        const mine = { monsters: (n ? pool.slice(-n) : []).map((x) => x.iid), spells: s % 2 ? [trap.id] : [], spellElement: null };
        if (n && !validateLineup(mine, cards, opts).ok) continue;       // the page doesn't send those
        const before = structuredClone(mine);
        const l = completeLineup(pool, opts, mine);
        assert.deepEqual(mine, before, 'the picks are not changed');
        assert.deepEqual(l.monsters.slice(0, mine.monsters.length), mine.monsters);
        assert.deepEqual(l.spells, mine.spells);
        if (l.monsters.length > mine.monsters.length) filled++;
        if (l.monsters.length) assert.ok(validateLineup(l, cards, opts).ok, `${s} ${b.id}: ${validateLineup(l, cards, opts).error}`);
      }
    }
  }
  assert.ok(filled > 100, `free slots get filled (${filled})`);
});

test('full bot games: champion, spoils, deterministic', () => {
  for (let s = 1; s <= 40; s++) {
    const g = playBotGame(s);
    assert.ok([0, 1, 2, 3].includes(g.bracket.champion));
    assert.equal(g.results.length, 3);
    assert.equal(g.spoils.length, 2);
    for (const w of g.bracket.semiWinners) assert.ok(g.draft.picks[w].some((c) => c.tags.includes('spoils')));
  }
  const a = playBotGame(77); const b = playBotGame(77);
  assert.equal(a.bracket.champion, b.bracket.champion);
  assert.deepEqual(a.results.map((r) => r.result.rounds), b.results.map((r) => r.result.rounds));
});

test('Tamer hands: 3 distinct Tamers each', () => {
  const g = createGame(5);
  for (const p of g.players) {
    assert.equal(new Set(p.dealt.map((t) => t.id)).size, 3);
    assert.ok(p.dealt.every((t) => TAMERS_BY_ID[t.id]));
  }
});

test('all 12 Tamers are dealt once, so the 4 players always have different ones', () => {
  const seen = {}; const N = 1200;
  for (let s = 1; s <= N; s++) {
    const g = createGame(s);
    assert.equal(new Set(g.players.flatMap((p) => p.dealt.map((t) => t.id))).size, 12, `seed ${s}: hands overlap`);
    g.players[0].tamer = g.players[0].dealt[0];
    botsPickTamers(g);
    for (const p of g.players) assert.ok(p.dealt.includes(p.tamer));
    const id = g.players[1].tamer.id;
    seen[id] = (seen[id] || 0) + 1;
    assert.equal(new Set(g.players.map((p) => p.tamer.id)).size, 4);
  }
  assert.equal(Object.keys(seen).length, 12);
  for (const [id, n] of Object.entries(seen)) assert.ok(n > N * 0.05 && n < N * 0.12, `${id}: ${n}`);
});
