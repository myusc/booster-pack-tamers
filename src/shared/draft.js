// Booster draft (SPEC section 5) with card instances and Tamer draft perks.
// Each player opens 1 pack of 6 (3 common, 2 rare, 1 epic — 10% legendary), picks 1,
// passes left, until everyone has 6. Cards not in any pack form the reserve.
import { TUNING, RARITY_RANK } from './tuning.js';
import { CARDS_BY_ID } from './data/cards.js';
import { TAMERS_BY_ID } from './data/tamers.js';

let nextIid = 1;
export function makeInstance(id, bonus = {}) {
  return { iid: `c${nextIid++}`, id, bonus: { attack: 0, health: 0, ...bonus }, tags: [] };
}
export function resetInstanceIds(n = 1) { nextIid = n; }

// Card data for an instance, with Forge / Poisoned Gift bonuses applied.
export function cardOf(inst) {
  const base = CARDS_BY_ID[inst.id];
  return {
    ...base,
    iid: inst.iid,
    attack: base.attack > 0 ? Math.max(0, base.attack + inst.bonus.attack) : base.attack,
    health: Math.max(1, base.health + inst.bonus.health),
    tags: inst.tags,
  };
}

function takeFrom(reserve, rarity, rng) {
  const list = reserve[rarity];
  if (!list.length) return null;
  return list.splice(rng.int(list.length), 1)[0];
}

// tamers[i] is player i's Tamer (needed for Hoard and Keen Eye).
export function createDraft(rng, pool, tamers = []) {
  const n = TUNING.PLAYERS;
  const reserve = { common: [], rare: [], epic: [], legendary: [] };
  for (const card of rng.shuffle(pool)) reserve[card.rarity].push(card.id);

  const draw = (rarity) => {
    const id = takeFrom(reserve, rarity, rng) ?? rng.pick(pool.filter((c) => c.rarity === rarity)).id;
    return makeInstance(id);
  };
  const packs = [];
  for (let i = 0; i < n; i++) {
    const pack = [];
    for (let k = 0; k < TUNING.PACK.common; k++) pack.push(draw('common'));
    for (let k = 0; k < TUNING.PACK.rare; k++) pack.push(draw('rare'));
    pack.push(draw(rng.next() < TUNING.LEGENDARY_UPGRADE ? 'legendary' : 'epic'));
    packs.push(pack);
  }

  const draft = {
    packs, picks: Array.from({ length: n }, () => []), pickNo: 0, done: false, reserve,
    perkUsed: Array.from({ length: n }, () => false),
    marks: new Set(),            // Poisoned Gift
    bonus: Array.from({ length: n }, () => []), // Keen Eye bonus cards on pick 1
    events: [],                  // public-ish log of perk uses
    tamers: tamers.map((t) => t?.id),
  };

  tamers.forEach((t, i) => {
    if (!t) return;
    if (t.perk.id === 'hoard') {
      const pack = draft.packs[i];
      const idx = pack.findIndex((c) => CARDS_BY_ID[c.id].rarity === 'common');
      const rareId = takeFrom(reserve, 'rare', rng);
      if (idx >= 0 && rareId) {
        reserve.common.push(pack[idx].id);
        pack[idx] = makeInstance(rareId);
        draft.perkUsed[i] = true;
        draft.events.push({ player: i, perk: 'hoard', text: 'Hoard: a common in the opened pack became a rare.' });
      }
    }
    if (t.perk.id === 'keenEye') {
      for (let k = 0; k < 2; k++) {
        const rarity = rng.pick(['common', 'common', 'rare']);
        const id = takeFrom(reserve, rarity, rng) ?? takeFrom(reserve, 'common', rng);
        if (id) draft.bonus[i].push(makeInstance(id));
      }
    }
  });
  return draft;
}

// The pack that will reach player i next (Dark Pact preview).
export function nextPackFor(draft, i) {
  const n = draft.packs.length;
  return draft.packs[(i - 1 + n) % n];
}

function lowestRarityIndex(pack) {
  let best = 0;
  pack.forEach((c, k) => { if (RARITY_RANK[CARDS_BY_ID[c.id].rarity] < RARITY_RANK[CARDS_BY_ID[pack[best].id].rarity]) best = k; });
  return best;
}

// choices[i] = { index, bonusIndex?, encoreIndex?, pickpocket?: { give: iid, take: packIndex },
//                tinker?: true, intimidate?: packIndex, gift?: packIndex, darkPact?: true }
// Indexes for intimidate/gift refer to the pack *after* this player's pick.
function checkPerk(draft, i, perk) {
  if (draft.perkUsed[i]) throw new Error(`Player ${i} already used their perk`);
  if (draft.tamers[i] && TAMERS_BY_ID[draft.tamers[i]]?.perk.id !== perk) throw new Error(`Player ${i} can't use ${perk}`);
  draft.perkUsed[i] = true;
}

// Before-pick perks. The UI calls these right away so the player sees the result before picking;
// bots pass them as flags in their applyPicks choice.
export function tinkerNow(draft, i, rng) {
  checkPerk(draft, i, 'tinker');
  const pack = draft.packs[i];
  const k = lowestRarityIndex(pack);
  const rarity = CARDS_BY_ID[pack[k].id].rarity;
  const id = takeFrom(draft.reserve, rarity, rng);
  if (id) { draft.reserve[rarity].push(pack[k].id); pack[k] = makeInstance(id); }
  draft.events.push({ player: i, perk: 'tinker', text: 'Tinker: rerolled a card.' });
  return k;
}

export function pickpocketNow(draft, i, give, take) {
  const pack = draft.packs[i];
  const mine = draft.picks[i].findIndex((c) => c.iid === give);
  if (mine < 0 || !pack[take]) throw new Error('Bad Pickpocket swap');
  checkPerk(draft, i, 'pickpocket');
  [draft.picks[i][mine], pack[take]] = [pack[take], draft.picks[i][mine]];
  draft.events.push({ player: i, perk: 'pickpocket', text: 'Pickpocket: swapped a card.' });
}

export function darkPactNow(draft, i) {
  checkPerk(draft, i, 'darkPact');
  draft.events.push({ player: i, perk: 'darkPact', text: 'Dark Pact: peeked at the next pack.' });
  return nextPackFor(draft, i);
}

export function applyPicks(draft, choices, rng) {
  const n = draft.packs.length;
  if (draft.done) throw new Error('Draft is over');
  if (choices.length !== n) throw new Error('Need one choice per player');
  const useOnce = (i, perk) => checkPerk(draft, i, perk);

  // 1. Before picking: Tinker, Pickpocket, Dark Pact.
  choices.forEach((ch, i) => {
    if (ch.tinker) tinkerNow(draft, i, rng);
    if (ch.pickpocket) pickpocketNow(draft, i, ch.pickpocket.give, ch.pickpocket.take);
    if (ch.darkPact) darkPactNow(draft, i);
  });

  // 2. Picks.
  const after = draft.packs.map((pack, i) => {
    const ch = choices[i];
    let taken;
    let rest = pack;
    if (ch.bonusIndex != null) {
      if (draft.pickNo !== 0 || !draft.bonus[i][ch.bonusIndex]) throw new Error('Bad Keen Eye pick');
      useOnce(i, 'keenEye');
      taken = [draft.bonus[i].splice(ch.bonusIndex, 1)[0]];
      draft.events.push({ player: i, perk: 'keenEye', text: 'Keen Eye: took a bonus card.' });
    } else {
      const idx = ch.index;
      if (!Number.isInteger(idx) || idx < 0 || idx >= pack.length) throw new Error(`Bad pick for player ${i}`);
      taken = [pack[idx]];
      if (ch.encoreIndex != null) {
        if (ch.encoreIndex === idx || !pack[ch.encoreIndex]) throw new Error('Bad Encore pick');
        useOnce(i, 'encore');
        taken.push(pack[ch.encoreIndex]);
        draft.events.push({ player: i, perk: 'encore', text: 'Encore: took 2 cards.' });
      }
      rest = pack.filter((c) => !taken.includes(c));
      if (ch.encoreIndex != null) {
        const id = takeFrom(draft.reserve, 'common', rng);
        if (id) rest.push(makeInstance(id));
      }
    }
    for (const c of taken) {
      if (draft.marks.has(c.iid)) {
        draft.marks.delete(c.iid);
        c.bonus.health -= 1;
        c.tags.push('poisonedGift');
      }
      draft.picks[i].push(c);
    }
    return rest;
  });

  // 3. After picking: Intimidate (burn + replace) and Poisoned Gift (mark) on the pack being passed.
  choices.forEach((ch, i) => {
    const pack = after[i];
    if (ch.intimidate != null && pack[ch.intimidate]) {
      useOnce(i, 'intimidate');
      const id = takeFrom(draft.reserve, 'common', rng);
      pack.splice(ch.intimidate, 1, ...(id ? [makeInstance(id)] : []));
      draft.events.push({ player: i, perk: 'intimidate', text: 'Intimidate: burned a card.' });
    }
    if (ch.gift != null && pack[ch.gift]) {
      useOnce(i, 'poisonedGift');
      draft.marks.add(pack[ch.gift].iid);
      draft.events.push({ player: i, perk: 'poisonedGift', text: 'Poisoned Gift: marked a card.' });
    }
  });

  // Keen Eye bonus cards not taken go back to the reserve after pick 1.
  if (draft.pickNo === 0) {
    draft.bonus.forEach((list, i) => {
      for (const c of list) draft.reserve[CARDS_BY_ID[c.id].rarity].push(c.id);
      draft.bonus[i] = [];
    });
  }

  draft.packs = after.map((_, i) => after[(i - 1 + n) % n]); // pass left
  draft.pickNo++;
  draft.done = draft.pickNo >= TUNING.PICKS_PER_PLAYER;
  if (draft.done) draft.packs = draft.packs.map(() => []); // leftovers are discarded
  return draft;
}

// ----- After-draft perks -----
export function forge(draft, i, iid) {
  const c = draft.picks[i].find((x) => x.iid === iid);
  if (!c || CARDS_BY_ID[c.id].rarity !== 'common') throw new Error('Forge needs one of your commons');
  if (draft.perkUsed[i]) throw new Error('Perk already used');
  draft.perkUsed[i] = true;
  c.bonus.attack += 1;
  c.bonus.health += 1;
  c.tags.push('forged');
}

export function heavyLifter(draft, i, rng) {
  if (draft.perkUsed[i]) return null;
  draft.perkUsed[i] = true;
  const id = takeFrom(draft.reserve, 'common', rng);
  if (!id) return null;
  const inst = makeInstance(id);
  draft.picks[i].push(inst);
  return inst;
}

export function tidePool(draft, i, iid, rng) {
  if (draft.perkUsed[i]) throw new Error('Perk already used');
  const k = draft.picks[i].findIndex((x) => x.iid === iid);
  if (k < 0) throw new Error('Tide Pool needs one of your cards');
  const rarity = CARDS_BY_ID[draft.picks[i][k].id].rarity;
  const id = takeFrom(draft.reserve, rarity, rng);
  draft.perkUsed[i] = true;
  if (!id) return null;
  draft.reserve[rarity].push(draft.picks[i][k].id);
  draft.picks[i][k] = makeInstance(id);
  return draft.picks[i][k];
}

export function sortByRarity(insts) {
  return [...insts].sort((a, b) => {
    const ca = CARDS_BY_ID[a.id]; const cb = CARDS_BY_ID[b.id];
    return (RARITY_RANK[cb.rarity] - RARITY_RANK[ca.rarity]) || (ca.mana - cb.mana);
  });
}

