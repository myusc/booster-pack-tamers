// Replay share links (M7). The engine is deterministic, so a replay is just the battle's inputs:
// both Tamers, both lineups (card ids in order, with any Forge / Poisoned Gift bonus), the spells,
// the Battlefield, the mana cap, the seed and the engine version. No player names, no server storage.
// Format: replay.html#r=<base64url(JSON)>
import { CARDS_BY_ID } from './data/cards.js';
import { TAMERS_BY_ID } from './data/tamers.js';
import { BATTLEFIELDS_BY_ID, SPELLS_BY_ID } from './data/rules.js';
import { ENGINE_VERSION, simulate } from './engine.js';
import { PAKO } from './boss.js';

const STAGES = { semi: 's', final: 'f', boss: 'b' };
const STAGE_OF = { f: 'final', b: 'boss' };

// A card in a team (as the engine gets it) → its id, or [id, attackBonus, healthBonus].
function packCard(card) {
  const base = CARDS_BY_ID[card.id];
  const atk = base.attack > 0 ? card.attack - base.attack : 0;
  const hp = card.health - base.health;
  return atk || hp ? [card.id, atk, hp] : card.id;
}

function unpackCard(entry) {
  const [id, atk = 0, hp = 0] = Array.isArray(entry) ? entry : [entry];
  const base = CARDS_BY_ID[id];
  if (!base) throw new Error(`Unknown card: ${id}`);
  return {
    ...base,
    attack: base.attack > 0 ? Math.max(0, base.attack + Number(atk)) : base.attack,
    health: Math.max(1, base.health + Number(hp)),
  };
}

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

// teams: { A, B } as given to simulate(): { tamer (object) or tamerId, cards: [card objects], spells }.
export function encodeReplay({ teams, battlefield, manaCap, seed, stage }) {
  const side = (t) => ({ t: t.tamer?.id || t.tamerId, c: t.cards.map(packCard), s: t.spells || [] });
  const data = { v: ENGINE_VERSION, f: battlefield, m: manaCap, r: seed, g: STAGES[stage] || 's', A: side(teams.A), B: side(teams.B) };
  return toBase64Url(JSON.stringify(data));
}

// Returns { version, outdated, battlefield, manaCap, seed, stage, teams: { A, B } } or throws.
const RENAMED_SPELLS = { bananaPeel: 'smokePuff' };

export function decodeReplay(code) {
  let data;
  try { data = JSON.parse(fromBase64Url(String(code).trim())); } catch { throw new Error('This replay link is broken or cut off.'); }
  if (!data || typeof data !== 'object' || !data.A || !data.B) throw new Error('This replay link is broken or cut off.');
  const side = (s, label) => {
    const tamer = s.t === PAKO.id ? PAKO : TAMERS_BY_ID[s.t];
    if (!tamer) throw new Error(`Unknown Tamer in this replay: ${s.t}`);
    if (!Array.isArray(s.c) || s.c.length < 1 || s.c.length > 6) throw new Error('This replay has an invalid lineup.');
    // Renamed traps: old links still play (Banana Peel became Vanishing Veil, same effect).
    const spells = (s.s || []).map((id) => RENAMED_SPELLS[id] || id).filter((id) => SPELLS_BY_ID[id]);
    return { name: label, tamer, cards: s.c.map(unpackCard), spells };
  };
  return {
    version: Number(data.v) || 0,
    outdated: Number(data.v) !== ENGINE_VERSION || !BATTLEFIELDS_BY_ID[data.f],      // or its battlefield has left the game
    battlefield: BATTLEFIELDS_BY_ID[data.f] ? data.f : 'sunny',
    manaCap: Number(data.m) || 0,
    seed: Number(data.r) >>> 0,
    stage: STAGE_OF[data.g] || 'semi',
    teams: { A: side(data.A, 'Team A'), B: side(data.B, 'Team B') },
  };
}

// Re-runs the battle from a decoded replay.
export function runReplay(replay, { snapshots = true } = {}) {
  return simulate(replay.teams.A, replay.teams.B, { seed: replay.seed, battlefield: replay.battlefield, snapshots });
}
