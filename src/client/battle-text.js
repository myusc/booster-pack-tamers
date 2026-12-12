// Battle log text and ability badges, shared by the game (main.js) and the replay page (replay.js).
import { ABILITIES } from '../shared/data/abilities.js';
import { BATTLEFIELDS_BY_ID, SPELLS } from '../shared/data/rules.js';
import { TAMERS } from '../shared/data/tamers.js';
import { ATTACK_ICONS } from '../shared/data/cards.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// title: the browser's own hint. Leave it out where a hover card already explains the ability.
export function abilityBadge(id, small = false, title = true) {
  const a = ABILITIES[id];
  if (!a) return '';
  return `<span class="ab tier-${a.tier} ${small ? 'small' : ''}"${title ? ` title="${esc(a.name)}: ${esc(a.text)}"` : ''}>${a.icon}</span>`;
}

// What a name in the log stands for, as a hover card key (battle-view tipHtml): trap, signature move or ability.
const TERMS = new Map([
  ...Object.entries(ABILITIES).map(([id, a]) => [a.name, `ability:${id}`]),
  ...TAMERS.map((t) => [t.signature.name, `sig:${t.id}`]),
  ...SPELLS.map((sp) => [sp.name, `spell:${sp.id}`]),
]);
export const termKey = (name) => TERMS.get(name) || null;
const tipped = (html, key) => (key ? `<span class="term" data-tip="${key}" tabindex="0">${html}</span>` : html);
// A damage or healing source: "Meteor Spell", "Poison", "Rhino Ram’s Thorns".
const sourceTip = (source) => {
  const cut = source.lastIndexOf('’s ') + 1 && !termKey(source) ? source.lastIndexOf('’s ') + 3 : 0;
  return esc(source.slice(0, cut)) + tipped(esc(source.slice(cut)), termKey(source.slice(cut)));
};

export function describe(e, names) {
  const side = (s) => `<span class="muted">(${esc(names[s])})</span>`;
  const u = (name, uid) => `<b>${esc(name)}</b>${uid ? ` ${side(uid[0])}` : ''}`;
  const ab = (id) => (ABILITIES[id] ? tipped(`${ABILITIES[id].icon} ${ABILITIES[id].name}`, `ability:${id}`) : id);
  switch (e.type) {
    case 'battlefield': { const b = BATTLEFIELDS_BY_ID[e.battlefield]; return `<div class="sys">${b.icon} Battlefield: <b>${esc(b.name)}</b> — ${esc(b.text)}</div>`; }
    case 'setBonus': return `<div class="sys">✨ ${side(e.side)} <b>${esc(e.name)}</b>: ${esc(e.text)}</div>`;
    case 'start': return '<div class="round">— Battle start! —</div>';
    case 'signature': return `<div class="sig">🌟 ${esc(e.tamer)} ${side(e.side)} uses ${tipped(`<b>${esc(e.name)}</b>`, termKey(e.name))}!</div>`;
    case 'grant': return `<div class="small">↳ ${u(e.name, e.unit)} gains ${ab(e.ability)}${Number.isFinite(e.to) ? ` until round ${e.to}` : ''}</div>`;
    case 'grantIgnored': return `<div class="small muted">↳ ${esc(e.name)} already has ${ab(e.ability)} — no stacking</div>`;
    case 'round': return `<div class="round">— Round ${e.round} —</div>`;
    case 'trap': return `<div class="trap">🪤 TRAP! ${side(e.side)} ${tipped(`${e.icon} <b>${esc(e.name)}</b>`, `spell:${e.spell}`)} springs!</div>`;
    case 'attack': {
      if (e.reflected) return `<div>🪞 ${u(e.attackerName, e.attacker)}’s magic ${tipped('bounces back', 'spell:mirrorMimic')} for ${e.amount} damage!</div>`;
      const verb = { melee: 'bonks', ranged: 'shoots', magic: 'zaps' }[e.kind];
      const parts = [e.armorDamage ? `${e.armorDamage} armor` : '', e.healthDamage || !e.armorDamage ? `${e.healthDamage} damage` : ''].filter(Boolean).join(' + ');
      return `<div>${ATTACK_ICONS[e.kind]} ${u(e.attackerName, e.attacker)} ${verb} ${u(e.targetName, e.target)} for ${parts}</div>`;
    }
    case 'miss': {
      const why = e.reason === 'Vanishing Veil' ? ` — the ${tipped('🪄 Vanishing Veil', 'spell:smokePuff')} hides its target!` : e.reason === 'dodge' ? ` — it ${tipped('flutters out of the way', 'ability:flying')}!` : '';
      return `<div class="miss">💨 ${u(e.attackerName, e.attacker)} misses ${esc(e.targetName)}${why}</div>`;
    }
    case 'hurt': {
      const icon = { poison: '☠️', thorns: '🌵', sudden: '⏰', magic: '✨' }[e.kind] || '💥';
      return `<div>${icon} ${u(e.name, e.unit)} takes ${e.amount} from ${sourceTip(e.source)}</div>`;
    }
    case 'heal': return e.amount > 0 ? `<div class="heal">💗 ${u(e.name, e.unit)} heals ${e.amount} (${sourceTip(e.source)})</div>` : '';
    case 'poisoned': return `<div>☠️ ${u(e.name, e.unit)} is ${tipped('poisoned', 'ability:poison')}!</div>`;
    case 'stun': return `<div>💫 ${u(e.name, e.unit)} is ${tipped('stunned', 'ability:stun')}!</div>`;
    case 'stunned': return `<div class="miss">💫 ${u(e.name, e.unit)} is ${tipped('stunned', 'ability:stun')} and skips a turn.</div>`;
    case 'retaliate': return `<div>↩️ ${u(e.attackerName, e.attacker)} ${tipped('hits back', 'ability:retaliate')} at ${esc(e.targetName)} for ${(e.armorDamage || 0) + (e.healthDamage || 0)}!</div>`;
    case 'nap': return `<div class="miss">💤 ${u(e.name, e.unit)} takes a ${tipped('Power Nap', 'ability:powerNap')}… zzZ</div>`;
    case 'unique': return `<div class="sig">${ABILITIES[e.ability]?.icon || '🌟'} ${u(e.name, e.unit)} ${tipped(esc(e.text), ABILITIES[e.ability] && `ability:${e.ability}`)}</div>`;
    case 'survive': return `<div class="trap">🪶 ${u(e.name, e.unit)} rises from the ashes with 1 health!</div>`;
    case 'faint': return `<div class="faint">⭐ ${u(e.name, e.unit)} faints and puffs into stars!</div>`;
    case 'sudden': return '<div class="sudden">⏰ Sudden death! Everyone takes 1 damage.</div>';
    case 'end': return `<div class="round">🏁 Battle over after ${e.round} rounds${e.tiebreak ? ` (tiebreak: ${e.tiebreak})` : ''}.</div>`;
    default: return '';
  }
}

// The attack order bar: how each beast in this round's order looks. `at` is the place of the beast acting now
// (-1 before the first turn, order.length after the last) and `skips` is true while it loses that turn to a stun.
// States: fainted | now | done | stunned (it will lose its turn) | wait.
export function turnStates(order, units, at = -1, skips = false) {
  const byId = new Map(units.map((u) => [u.uid, u]));
  return order.map((uid, i) => {
    const u = byId.get(uid);
    if (!u || !u.alive) return { uid, state: 'fainted', dazed: false };
    const state = i === at ? 'now' : i < at ? 'done' : u.stunned ? 'stunned' : 'wait';
    return { uid, state, dazed: state === 'stunned' || (state === 'now' && skips) };
  });
}

// The bar over a beast: one section per point of max health. Armor takes hits first, so it darkens the
// filled sections from the right, where the bar empties.
export function barSections({ health, maxHealth, armor = 0 }) {
  const full = Math.max(0, Math.min(health, maxHealth));
  const light = Math.max(0, full - Math.max(0, armor));
  return Array.from({ length: maxHealth }, (_, k) => (k < light ? 'light' : k < full ? 'dark' : 'empty'));
}

// Where place i (0 = the front) stands, in battles and on the lineup page: a triangle with 1 in the first row,
// 3 and 2 in the second and 4, 5, 6 in the third. The order zigzags, so the next place is always a short step away.
// row: 0 (nearest the rival) to 2. col: places to the right of the middle (to the left for the rival's team).
const TRIANGLE = [[0, 0], [1, 0.5], [1, -0.5], [2, -1], [2, 0], [2, 1]];
export const lineSpot = (i) => ({ row: TRIANGLE[i][0], col: TRIANGLE[i][1] });
export const lineRows = (n) => (n < 2 ? 1 : n < 4 ? 2 : 3);      // how many rows n beasts and traps take
