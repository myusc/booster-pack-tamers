// Battle log text and ability badges, shared by the game (main.js) and the replay page (replay.js).
import { ABILITIES } from '../shared/data/abilities.js';
import { BATTLEFIELDS_BY_ID } from '../shared/data/rules.js';
import { ATTACK_ICONS } from '../shared/data/cards.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function abilityBadge(id, small = false) {
  const a = ABILITIES[id];
  if (!a) return '';
  return `<span class="ab tier-${a.tier} ${small ? 'small' : ''}" title="${esc(a.name)}: ${esc(a.text)}">${a.icon}</span>`;
}

export function describe(e, names) {
  const side = (s) => `<span class="muted">(${esc(names[s])})</span>`;
  const u = (name, uid) => `<b>${esc(name)}</b>${uid ? ` ${side(uid[0])}` : ''}`;
  const ab = (id) => (ABILITIES[id] ? `${ABILITIES[id].icon} ${ABILITIES[id].name}` : id);
  switch (e.type) {
    case 'battlefield': { const b = BATTLEFIELDS_BY_ID[e.battlefield]; return `<div class="sys">${b.icon} Battlefield: <b>${esc(b.name)}</b> — ${esc(b.text)}</div>`; }
    case 'setBonus': return `<div class="sys">✨ ${side(e.side)} <b>${esc(e.name)}</b>: ${esc(e.text)}</div>`;
    case 'start': return '<div class="round">— Battle start! —</div>';
    case 'signature': return `<div class="sig">🌟 ${esc(e.tamer)} ${side(e.side)} uses <b>${esc(e.name)}</b>!</div>`;
    case 'grant': return `<div class="small">↳ ${u(e.name, e.unit)} gains ${ab(e.ability)}${e.to ? ` until round ${e.to}` : ''}</div>`;
    case 'grantIgnored': return `<div class="small muted">↳ ${esc(e.name)} already has ${ab(e.ability)} — no stacking</div>`;
    case 'round': return `<div class="round">— Round ${e.round} —</div>`;
    case 'trap': return `<div class="trap">🪤 TRAP! ${side(e.side)} ${e.icon} <b>${esc(e.name)}</b> springs!</div>`;
    case 'attack': {
      if (e.reflected) return `<div>🪞 ${u(e.attackerName, e.attacker)}’s magic bounces back for ${e.amount} damage!</div>`;
      const verb = { melee: 'bonks', ranged: 'shoots', magic: 'zaps' }[e.kind];
      const parts = [e.armorDamage ? `${e.armorDamage} armor` : '', e.healthDamage || !e.armorDamage ? `${e.healthDamage} damage` : ''].filter(Boolean).join(' + ');
      return `<div>${ATTACK_ICONS[e.kind]} ${u(e.attackerName, e.attacker)} ${verb} ${u(e.targetName, e.target)} for ${parts}</div>`;
    }
    case 'miss': {
      const why = e.reason === 'Vanishing Veil' ? ' — the 🪄 Vanishing Veil hides its target!' : e.reason === 'dodge' ? ' — it flutters out of the way!' : '';
      return `<div class="miss">💨 ${u(e.attackerName, e.attacker)} misses ${esc(e.targetName)}${why}</div>`;
    }
    case 'hurt': {
      const icon = { poison: '☠️', thorns: '🌵', sudden: '⏰', magic: '✨' }[e.kind] || '💥';
      return `<div>${icon} ${u(e.name, e.unit)} takes ${e.amount} from ${esc(e.source)}</div>`;
    }
    case 'heal': return e.amount > 0 ? `<div class="heal">💗 ${u(e.name, e.unit)} heals ${e.amount} (${esc(e.source)})</div>` : '';
    case 'poisoned': return `<div>☠️ ${u(e.name, e.unit)} is poisoned!</div>`;
    case 'stun': return `<div>💫 ${u(e.name, e.unit)} is stunned!</div>`;
    case 'stunned': return `<div class="miss">💫 ${u(e.name, e.unit)} is stunned and skips a turn.</div>`;
    case 'retaliate': return `<div>↩️ ${u(e.attackerName, e.attacker)} hits back at ${esc(e.targetName)} for ${(e.armorDamage || 0) + (e.healthDamage || 0)}!</div>`;
    case 'nap': return `<div class="miss">💤 ${u(e.name, e.unit)} takes a Power Nap… zzZ</div>`;
    case 'unique': return `<div class="sig">${ABILITIES[e.ability]?.icon || '🌟'} ${u(e.name, e.unit)} ${esc(e.text)}</div>`;
    case 'survive': return `<div class="trap">🪶 ${u(e.name, e.unit)} rises from the ashes with 1 health!</div>`;
    case 'faint': return `<div class="faint">⭐ ${u(e.name, e.unit)} faints and puffs into stars!</div>`;
    case 'sudden': return '<div class="sudden">⏰ Sudden death! Everyone takes 1 damage.</div>';
    case 'end': return `<div class="round">🏁 Battle over after ${e.round} rounds${e.tiebreak ? ` (tiebreak: ${e.tiebreak})` : ''}.</div>`;
    default: return '';
  }
}
