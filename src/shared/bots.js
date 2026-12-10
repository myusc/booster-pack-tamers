// Heuristic bots (SPEC section 16). Also powers the "Suggest" button for humans.
import { effectiveMana, cardAllowedOn } from './engine.js';
import { RARITY_RANK, TUNING } from './tuning.js';
import { CARDS_BY_ID } from './data/cards.js';
import { allowedSpells, setBonusElement } from './data/rules.js';
import { cardOf } from './draft.js';

const ABILITY_VALUE = {
  taunt: 1.5, reach: 1, heal: 2, thorns: 1, magicWard: 1, flying: 2, shield: 2.5, retaliate: 2, sneak: 2, snipe: 2,
  poison: 2, stun: 3, inspire: 3, piercing: 2, lastStand: 1.5,
  honeyBreak: 4, powerNap: 3, phoenixRebirth: 6, inkCloud: 4, fullMoon: 5, mixMatch: 3,
};

// Bots prefer Tamers in this order (all are viable; this only breaks ties).
const TAMER_TIER = ['nami-splash', 'bonnie-bonk', 'kiko-cog', 'rory-roar', 'mimi-moon', 'sunny-shield',
  'gogo-grr', 'fifi-feather', 'big-bo', 'kuro-kage', 'lulu-lute', 'pippy-pocket'];

export function botPickTamer(dealt, rng = null) {
  if (rng) return rng.pick(dealt); // variety: the balance sim wants every Tamer played
  return [...dealt].sort((a, b) => TAMER_TIER.indexOf(a.id) - TAMER_TIER.indexOf(b.id))[0];
}

export function cardScore(card, tamer, affinity = tamer?.element) {
  let score = card.attack * 2 + card.speed + card.armor * 1.2 + card.health / 2;
  for (const ab of card.abilities || []) score += ABILITY_VALUE[ab] || 1;
  score += RARITY_RANK[card.rarity] * 0.5;
  if (affinity && card.element === affinity) score += 2;
  for (const p of tamer?.passives || []) {
    if (p.target !== 'allies' || p.stat === 'health' || p.stat === 'armor' || p.stat === 'speed') continue;
    if ((!p.filter?.element || p.filter.element === card.element) && (!p.filter?.type || p.filter.type === card.type)) score += 1.5;
  }
  return score;
}
const instScore = (inst, tamer, affinity) => cardScore(cardOf(inst), tamer, affinity);

function bestIndex(list, tamer, exclude = -1) {
  let best = -1;
  list.forEach((inst, k) => {
    if (k === exclude) return;
    if (best < 0 || instScore(inst, tamer) > instScore(list[best], tamer)) best = k;
  });
  return best;
}

// Returns a choice object for applyPicks (see draft.js).
export function botDraftChoice(draft, i, tamer) {
  const pack = draft.packs[i];
  const index = bestIndex(pack, tamer);
  const choice = { index };
  if (draft.perkUsed[i] || !tamer) return choice;
  const perk = tamer.perk.id;
  const first = draft.pickNo === 0;
  if (perk === 'keenEye' && first && draft.bonus[i].length) {
    const b = bestIndex(draft.bonus[i], tamer);
    if (instScore(draft.bonus[i][b], tamer) > instScore(pack[index], tamer)) return { bonusIndex: b };
    return choice;
  }
  if (perk === 'encore' && first && pack.length > 1) choice.encoreIndex = bestIndex(pack, tamer, index);
  if (perk === 'tinker' && first) {
    let low = 0;
    pack.forEach((c, k) => { if (RARITY_RANK[CARDS_BY_ID[c.id].rarity] < RARITY_RANK[CARDS_BY_ID[pack[low].id].rarity]) low = k; });
    if (low !== index) choice.tinker = true;
  }
  if (perk === 'pickpocket' && draft.pickNo === 3 && draft.picks[i].length) {
    const mine = draft.picks[i];
    let worst = 0;
    mine.forEach((c, k) => { if (instScore(c, tamer) < instScore(mine[worst], tamer)) worst = k; });
    const alt = bestIndex(pack, tamer, index);
    if (alt >= 0 && instScore(pack[alt], tamer) - instScore(mine[worst], tamer) > 2) {
      choice.pickpocket = { give: mine[worst].iid, take: alt };
    }
  }
  if ((perk === 'intimidate' || perk === 'poisonedGift') && first && pack.length > 1) {
    const rest = pack.filter((_, k) => k !== index);
    const k = bestIndex(rest, null);
    if (perk === 'intimidate') choice.intimidate = k; else choice.gift = k;
  }
  return choice;
}

export function mostCommonElement(pool, skipNeutral = true) {
  const counts = {};
  for (const inst of pool) {
    const el = CARDS_BY_ID[inst.id].element;
    if (skipNeutral && el === 'neutral') continue;
    counts[el] = (counts[el] || 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'fire';
}

// Spell priorities for bots (a simple read: generically useful first).
const SPELL_PRIORITY = ['luckyCharm', 'healingRain', 'fireworks', 'rockWall', 'bubbleNet', 'pitfall', 'hotCoals',
  'tailwind', 'gustTrap', 'curseDoll', 'mirrorMimic', 'bananaPeel'];

// opts: { tamer, affinity, manaCap, battlefield, spellElement }
// Returns { monsters: [iid], spells: [id], spellElement }.
export function botLineup(pool, opts) {
  const { tamer, manaCap, battlefield } = opts;
  const affinity = opts.affinity || tamer?.element;
  const spellElement = opts.spellElement || (tamer?.element === 'neutral' ? mostCommonElement(pool) : null);
  const eligible = pool.filter((inst) => !cardAllowedOn(CARDS_BY_ID[inst.id], battlefield));
  const threshold = battlefield === 'rainbow' ? 2 : 3;
  const setEl = setBonusElement(eligible.map(cardOf), threshold);
  const value = (inst) => {
    const card = cardOf(inst);
    return (cardScore(card, tamer, affinity) + (card.element === setEl ? 2.5 : 0)) / Math.pow(effectiveMana(card, affinity), 0.6);
  };
  const sorted = [...eligible].sort((a, b) => value(b) - value(a));
  const chosen = [];
  let mana = 0;
  for (const inst of sorted) {
    const cost = effectiveMana(CARDS_BY_ID[inst.id], affinity);
    if (chosen.length < TUNING.MAX_LINEUP && mana + cost <= manaCap) { chosen.push(inst); mana += cost; }
  }
  const spells = [];
  const book = allowedSpells(tamer, spellElement);
  for (const id of SPELL_PRIORITY) {
    const s = book.find((x) => x.id === id);
    if (!s || chosen.length + spells.length >= TUNING.MAX_LINEUP) continue;
    if (mana + s.mana <= manaCap) { spells.push(s.id); mana += s.mana; }
  }
  return { monsters: orderLineup(chosen), spells, spellElement };
}

// Front: sturdiest melee (Taunt/Shield/armor), then Reach melee, other melee, magic, ranged; Sneak melee last.
export function orderLineup(insts) {
  const cards = insts.map((inst) => ({ inst, card: cardOf(inst) }));
  const has = (c, ab) => c.card.abilities.includes(ab);
  const tank = (c) => c.card.health + c.card.armor * 2 + (has(c, 'taunt') ? 4 : 0) + (has(c, 'shield') ? 4 : 0);
  const melee = cards.filter((c) => c.card.type === 'melee' && !has(c, 'sneak')).sort((a, b) => tank(b) - tank(a));
  if (melee.length > 1) {
    const r = melee.findIndex((c, k) => k > 0 && has(c, 'reach'));
    if (r > 1) melee.splice(1, 0, melee.splice(r, 1)[0]);
  }
  const magic = cards.filter((c) => c.card.type === 'magic').sort((a, b) => tank(b) - tank(a));
  const ranged = cards.filter((c) => c.card.type === 'ranged').sort((a, b) => b.card.attack - a.card.attack);
  const sneak = cards.filter((c) => c.card.type === 'melee' && has(c, 'sneak'));
  return [...melee, ...magic, ...ranged, ...sneak].map((c) => c.inst.iid);
}

export function botSpoilsPick(offer, tamer) {
  return bestIndex(offer, tamer);
}

// After-draft perk decisions. Returns { forge?: iid, tidePool?: iid, affinity?: element }.
export function botAfterDraft(pool, tamer) {
  const perk = tamer.perk.id;
  if (perk === 'forge') {
    const commons = pool.filter((c) => CARDS_BY_ID[c.id].rarity === 'common');
    if (commons.length) return { forge: commons[bestIndex(commons, tamer)].iid };
  }
  if (perk === 'tidePool' && pool.length) {
    let worst = 0;
    pool.forEach((c, k) => { if (instScore(c, tamer) < instScore(pool[worst], tamer)) worst = k; });
    return { tidePool: pool[worst].iid };
  }
  if (perk === 'versatile') return { affinity: mostCommonElement(pool) };
  return {};
}
