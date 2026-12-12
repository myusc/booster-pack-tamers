// Game flow shared by the browser client, the tests and the balance sim.
// Flow: Tamer pick -> bracket reveal -> draft (+perks) -> after-draft perks ->
//       semifinals (each: conditions -> lineups -> battle -> spoils) -> final -> champion.
import { makeRng } from './rng.js';
import { TUNING } from './tuning.js';
import { CARDS, CARDS_BY_ID } from './data/cards.js';
import { TAMERS } from './data/tamers.js';
import { BATTLEFIELDS } from './data/rules.js';
import { createDraft, applyPicks, cardOf, makeInstance, forge, heavyLifter, tidePool } from './draft.js';
import { simulate, validateLineup, cardAllowedOn } from './engine.js';
import { botPickTamer, botDraftChoice, botLineup, botSpoilsPick, botAfterDraft } from './bots.js';

export const BOT_NAMES = ['Bot Mochi', 'Bot Taiyaki', 'Bot Dango'];

export function createGame(seed, humanName = 'You', humans = 1) {
  const rng = makeRng(seed);
  const names = [humanName, ...BOT_NAMES];
  // All hands come from one shuffled deck (4 players x 3 = all 12 Tamers), so no two players can share a Tamer.
  const deck = rng.shuffle(TAMERS); const hand = TUNING.TAMERS_DEALT;
  const players = names.map((name, i) => ({
    id: i, name, isBot: i >= humans,
    dealt: deck.slice(i * hand, (i + 1) * hand),
    tamer: null, affinity: null,
  }));
  const order = rng.shuffle([0, 1, 2, 3]);
  return {
    seed, rng, players,
    bracket: { semis: [[order[0], order[1]], [order[2], order[3]]], semiWinners: [null, null], champion: null },
    draft: null,
    conditions: {},     // matchKey -> { manaCap, battlefield }
    lastBattlefield: null,
    results: [],
    spoils: [],
  };
}

export const affinityOf = (p) => p.affinity || p.tamer?.element;

export function rivalOf(game, playerId) {
  for (const [a, b] of game.bracket.semis) {
    if (a === playerId) return b;
    if (b === playerId) return a;
  }
  return null;
}

export function botPick(game, p) { p.tamer = botPickTamer(p.dealt, game.rng); }
export function botsPickTamers(game) {
  for (const p of game.players) if (p.isBot && !p.tamer) botPick(game, p);
}

export function startDraft(game) {
  game.draft = createDraft(game.rng, CARDS, game.players.map((p) => p.tamer));
}

// humanChoices: { [playerId]: choice } (see draft.applyPicks). Bots fill in the rest.
export function draftRound(game, humanChoices = {}) {
  const choices = game.players.map((p) =>
    (p.id in humanChoices ? humanChoices[p.id] : botDraftChoice(game.draft, p.id, p.tamer)));
  applyPicks(game.draft, choices, game.rng);
}

export const poolOf = (game, playerId) => game.draft.picks[playerId];
export const poolCards = (game, playerId) => poolOf(game, playerId).map((inst) => ({ iid: inst.iid, card: cardOf(inst), inst }));

// After-draft perks. decision: { forge?: iid, tidePool?: iid, affinity?: element }.
export function afterDraftPerk(game, playerId, decision = null) {
  const p = game.players[playerId];
  const d = decision || botAfterDraft(poolOf(game, playerId), p.tamer);
  const perk = p.tamer.perk.id;
  if (perk === 'heavyLifter') return { gained: heavyLifter(game.draft, playerId, game.rng) };
  if (perk === 'forge' && d.forge) { forge(game.draft, playerId, d.forge); return { forged: d.forge }; }
  if (perk === 'tidePool' && d.tidePool) return { gained: tidePool(game.draft, playerId, d.tidePool, game.rng) };
  if (perk === 'versatile' && d.affinity) { p.affinity = d.affinity; game.draft.perkUsed[playerId] = true; return { affinity: d.affinity }; }
  return {};
}

export function botsAfterDraft(game) {
  for (const p of game.players) if (p.isBot) afterDraftPerk(game, p.id);
}

// Each match rolls its own mana cap and Battlefield. A Battlefield is rerolled if it repeats the
// previous one, or if it would leave either player without a single legal monster.
export function rollConditions(game, key, playerIds = []) {
  if (game.conditions[key]) return game.conditions[key];
  const { rng } = game;
  // The mana cap is rolled like two dice added together: caps near the middle are common,
  // and the very low and very high ones are rare surprises.
  const span = TUNING.MANA_CAP_MAX - TUNING.MANA_CAP_MIN;
  const manaCap = TUNING.MANA_CAP_MIN + rng.int(Math.floor(span / 2) + 1) + rng.int(Math.ceil(span / 2) + 1);
  const playable = (b) => playerIds.every((id) => poolOf(game, id).some((inst) => !cardAllowedOn(CARDS_BY_ID[inst.id], b)));
  let battlefield;
  do {
    battlefield = rng.next() < TUNING.SUNNY_MEADOW_WEIGHT ? 'sunny' : rng.pick(BATTLEFIELDS.filter((b) => b.id !== 'sunny')).id;
  } while (battlefield === game.lastBattlefield || !playable(battlefield));
  game.lastBattlefield = battlefield;
  game.conditions[key] = { manaCap, battlefield };
  return game.conditions[key];
}

export function lineupOptions(game, playerId, cond, spellElement = null) {
  const p = game.players[playerId];
  return { tamer: p.tamer, affinity: affinityOf(p), manaCap: cond.manaCap, battlefield: cond.battlefield, spellElement };
}

export function botLineupFor(game, playerId, cond) {
  return botLineup(poolOf(game, playerId), lineupOptions(game, playerId, cond));
}

export function teamOf(game, playerId, lineup) {
  const p = game.players[playerId];
  const pool = poolOf(game, playerId);
  return {
    name: p.name, tamer: p.tamer,
    cards: lineup.monsters.map((iid) => cardOf(pool.find((x) => x.iid === iid))),
    spells: lineup.spells || [],
  };
}

// lineups: { [playerId]: lineup }. Missing lineups are filled by the bot heuristic.
export function playMatch(game, a, b, lineups, stage, key, { snapshots = true } = {}) {
  const cond = rollConditions(game, key, [a, b]);
  const la = lineups[a] || botLineupFor(game, a, cond);
  const lb = lineups[b] || botLineupFor(game, b, cond);
  for (const [id, l] of [[a, la], [b, lb]]) {
    const check = validateLineup(l, poolCards(game, id), lineupOptions(game, id, cond, l.spellElement));
    if (!check.ok) throw new Error(`Illegal lineup for ${game.players[id].name}: ${check.error}`);
  }
  const seed = game.rng.seed();
  const result = simulate(teamOf(game, a, la), teamOf(game, b, lb), { seed, battlefield: cond.battlefield, snapshots });
  const winnerId = result.winner === 'A' ? a : b;
  const record = { stage, key, a, b, cond, lineups: { [a]: la, [b]: lb }, seed, result, winnerId, loserId: winnerId === a ? b : a };
  game.results.push(record);
  return record;
}

// Spoils of Victory: the winner sees 3 random cards from the loser's pool and keeps a copy of 1.
export function spoilsOffer(game, loserId) {
  return game.rng.shuffle(poolOf(game, loserId)).slice(0, TUNING.SPOILS_OFFER);
}

export function takeSpoils(game, winnerId, loserId, offer, index) {
  const src = offer[index];
  const copy = makeInstance(src.id, { ...src.bonus });
  copy.tags = [...src.tags, 'spoils'];
  poolOf(game, winnerId).push(copy);
  game.spoils.push({ winnerId, loserId, cardId: src.id, iid: copy.iid });
  return copy;
}

// Fully automatic game (all bots) — used by tests and tools/balance-sim.js.
export function playBotGame(seed, { snapshots = false } = {}) {
  const game = createGame(seed, 'Bot Ume', 0);
  botsPickTamers(game);
  startDraft(game);
  while (!game.draft.done) draftRound(game);
  botsAfterDraft(game);
  game.bracket.semis.forEach(([a, b], i) => {
    const r = playMatch(game, a, b, {}, 'semi', `semi${i}`, { snapshots });
    game.bracket.semiWinners[i] = r.winnerId;
    const offer = spoilsOffer(game, r.loserId);
    takeSpoils(game, r.winnerId, r.loserId, offer, botSpoilsPick(offer, game.players[r.winnerId].tamer));
  });
  const [fa, fb] = game.bracket.semiWinners;
  game.bracket.champion = playMatch(game, fa, fb, {}, 'final', 'final', { snapshots }).winnerId;
  return game;
}

export { CARDS_BY_ID };
