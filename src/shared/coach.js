// The coach behind the "why you lost" tip. It fights a lost battle again many times, each time with one
// change to the loser's lineup, and reports the change that would really have helped.
import { simulate, effectiveMana, cardAllowedOn } from './engine.js';
import { SPELLS_BY_ID } from './data/rules.js';
import { TUNING } from './tuning.js';
import { makeRng } from './rng.js';

const SURE = 200;       // battles behind every number the player reads
const QUICK = 24;       // battles for a first look at each change
const FINALISTS = 4;    // the best changes get a second look over new battles, so luck isn't sold as advice
const WORTH_IT = 0.12;  // a change has to win this much more often
export const EVEN = 0.45;

// Every lineup that is one step away: a beast in another spot, an unused card in a beast's place, or one added.
function changes(cards, { pool, affinity, cond, spells }) {
  const out = [];
  const spellMana = spells.reduce((sum, id) => sum + SPELLS_BY_ID[id].mana, 0);
  const fits = (list) => list.reduce((sum, c) => sum + effectiveMana(c, affinity), spellMana) <= cond.manaCap;
  cards.forEach((card, from) => {
    for (let to = 0; to < cards.length; to++) {
      if (to === from || to === from + 1) continue;   // one step back is the next beast's step forward
      const next = cards.filter((c) => c !== card);
      next.splice(to, 0, card);
      out.push({ kind: 'move', card, to, cards: next });
    }
  });
  const used = new Set(cards.map((c) => c.iid));
  for (const card of pool) {
    if (used.has(card.iid) || cardAllowedOn(card, cond.battlefield)) continue;
    const free = cards.length + spells.length < TUNING.MAX_LINEUP;
    for (let to = 0; free && to <= cards.length; to++) {
      const next = [...cards.slice(0, to), card, ...cards.slice(to)];
      if (fits(next)) out.push({ kind: 'add', card, to, cards: next });
    }
    cards.forEach((other, to) => {
      const next = cards.map((c) => (c === other ? card : c));
      if (other.id !== card.id && fits(next)) out.push({ kind: 'swap', card, other, to, cards: next });
    });
  }
  return out;
}

// teams: { A, B } as given to simulate(); side: the one that lost. pool: all of that player's cards.
// Returns { kind: 'move' | 'swap' | 'add' | 'unlucky' | 'tough', before, after, card, other, to, last, toughest }:
// before and after are win chances (0 to 1). A generator, so the page can do the work in small pieces.
export function* coach({ teams, side, pool, affinity, cond, seed }) {
  const mine = teams[side];
  const spells = mine.spells || [];
  const rng = makeRng(seed ^ 0x5eed);
  const seeds = (n) => Array.from({ length: n }, rng.seed);
  function* chance(cards, list) {
    let wins = 0;
    const both = { ...teams, [side]: { ...mine, cards } };
    for (const [k, s] of list.entries()) {
      if (simulate(both.A, both.B, { seed: s, battlefield: cond.battlefield, snapshots: false }).winner === side) wins++;
      if (k % 4 === 3) yield;
    }
    return wins / list.length;
  }
  const before = yield* chance(mine.cards, seeds(SURE));
  const options = changes(mine.cards, { pool, affinity, cond, spells });
  const quick = seeds(QUICK);
  for (const o of options) o.after = yield* chance(o.cards, quick);
  const best = options.sort((a, b) => b.after - a.after).slice(0, FINALISTS);
  const sure = seeds(SURE);
  for (const o of best) o.after = yield* chance(o.cards, sure);
  best.sort((a, b) => b.after - a.after);
  const top = best[0];
  if (!top || top.after - before < WORTH_IT) return { kind: before >= EVEN ? 'unlucky' : 'tough', before };
  const body = (c) => c.health + c.armor;
  return { ...top, before, last: top.to === top.cards.length - 1, toughest: top.cards.every((c) => c === top.card || body(c) < body(top.card)) };
}

// Runs the coach to the end in one go.
export function lossTip(input) {
  const work = coach(input);
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}
