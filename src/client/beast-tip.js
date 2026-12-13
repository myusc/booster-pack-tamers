// The beast's info card: the same look in battles (battle-view.js) and on the lineup page (lineup-tips.js).
import { ATTACK_ICONS, CARDS_BY_ID, ELEMENTS } from '../shared/data/cards.js';
import { ABILITIES } from '../shared/data/abilities.js';
import { cardAllowedOn, effectiveMana } from '../shared/engine.js';
import { cardOf } from '../shared/draft.js';
import { esc } from './battle-text.js';

// b: { name, beast, element, rarity, mana, abilities: [id], quote }.
// art, subs (lines under the name), stats and rows are ready-made HTML; note goes last.
export function beastCard(b, { art, subs = [], stats, rows = [], note = '' }) {
  const el = ELEMENTS[b.element];
  const abil = (b.abilities || []).map((a) => ABILITIES[a]).filter(Boolean);
  return `<div class="tip-tamer"><div class="tip-art beast">${art}</div><div>
      <b class="tip-name">${esc(b.name)}</b><div class="tip-sub">${esc(b.beast || '')}</div>
      <div class="tip-sub">${el?.icon || ''} ${el?.name || ''} · <span class="tip-rar r-${b.rarity}">${b.rarity}</span> · ${b.mana != null ? `${b.mana}💎` : ''}</div>
      ${subs.map((s) => `<div class="tip-sub">${s}</div>`).join('')}</div></div>
    <div class="tip-stats">${stats}</div>
    ${abil.length ? abil.map((a) => `<div class="tip-row"><b>${a.icon} ${esc(a.name)}</b> ${esc(a.text)}</div>`).join('') : '<div class="tip-note">No special abilities.</div>'}
    ${rows.join('')}
    ${b.quote ? `<div class="tip-quote">“${esc(b.quote)}”</div>` : ''}
    ${note ? `<div class="tip-note">${note}</div>` : ''}`;
}

// Is this a bad spot (0 = the front)? 'front': ranged can't attack there. 'wait': melee that has to move up first.
// The same rule as canAttackFrom() in engine.js.
export function spotTrouble(card, pos, battlefield) {
  const has = (a) => card.abilities.includes(a);
  if (card.type === 'ranged') return pos === 0 ? 'front' : null;
  if (card.type !== 'melee' || pos === 0 || battlefield === 'cave' || has('sneak') || (pos === 1 && has('reach'))) return null;
  return 'wait';
}

// Where it can attack from, in words.
export function reachText(card, battlefield) {
  if (card.type === 'magic') return '<b>Magic:</b> attacks from any spot.';
  if (card.type === 'ranged') return '<b>Ranged:</b> attacks from any spot except the front.';
  if (card.abilities.includes('sneak')) return '<b>Melee:</b> Sneak lets it attack from any spot.';
  if (battlefield === 'cave') return '<b>Melee:</b> attacks from any spot here, in the Cozy Cave.';
  return card.abilities.includes('reach') ? '<b>Melee:</b> attacks from spots 1 and 2.' : '<b>Melee:</b> attacks only from the front (spot 1).';
}

// Does this Tamer have a passive or signature move made for this kind of beast (melee, fire…)? An ability it already
// has doesn't count.
const madeFor = (effects, card) => (effects || []).some((e) => e.target === 'allies' && e.filter && !card.abilities.includes(e.grant)
  && Object.entries(e.filter).every(([k, v]) => card[k] === v));
export function tamerHelp(t, card) {
  if (!t) return '';
  if (madeFor(t.passives, card)) return `<b>💡 Good with ${esc(t.name)}:</b> ${esc(t.passiveText)}`;
  return madeFor(t.signature.effects, card) ? `<b>💡 Good with ${esc(t.name)}:</b> ${esc(t.signature.text)}` : '';
}

// A beast on the lineup page, or the pack page (tamer: yours, for a line about how well it fits). pos: its spot on the field, or -1 while it's still in the drawer.
export function lineupTip(inst, { affinity = null, battlefield, pos = -1, tamer = null, sprite }) {
  const card = cardOf(inst);
  const cost = effectiveMana(card, affinity);
  const stat = (icon, label, n) => `<span class="tip-stat">${icon} ${label} <b>${n}</b></span>`;
  const banned = cardAllowedOn(CARDS_BY_ID[inst.id], battlefield);
  const trouble = pos >= 0 ? spotTrouble(card, pos, battlefield) : null;
  const help = tamerHelp(tamer, card);
  const warn = banned ? `🚫 ${esc(banned)}`
    : trouble === 'front' ? '⚠️ It can’t attack from the front. Move it back.'
      : trouble ? `⏳ It can’t attack yet. It waits until it moves up to ${card.abilities.includes('reach') ? 'spot 2' : 'the front'}.` : '';
  return beastCard({ ...card, mana: cost }, {
    art: sprite(card.id, 'px-tip'),
    subs: cost < card.mana ? [`${ELEMENTS[card.element].name} costs you 1 less mana`] : [],
    stats: stat(ATTACK_ICONS[card.type], `${card.type[0].toUpperCase()}${card.type.slice(1)} attack`, card.attack)
      + stat('❤', 'Health', card.health) + stat('⚡', 'Speed', card.speed) + stat('🛡', 'Armor', card.armor),
    rows: [
      `<div class="tip-row">${reachText(card, battlefield)}</div>`,
      ...(warn ? [`<div class="tip-row tip-status">${warn}</div>`] : []),
      ...(help ? [`<div class="tip-advice">${help}</div>`] : []),
    ],
  });
}
