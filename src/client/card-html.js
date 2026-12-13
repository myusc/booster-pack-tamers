// Card and Tamer markup shared by the game and the How to Play page.
import { ELEMENTS, ATTACK_ICONS } from '../shared/data/cards.js';
import { effectiveMana } from '../shared/engine.js';
import { cardOf } from '../shared/draft.js';
import { spriteImg, gemsHtml } from './sprites.js';
import { abilityBadge, esc } from './battle-text.js';
import './glint.js';

// inst: a card instance (or { card }); affinity: the element that costs 1 less, if any.
// tip: the key of its info card (lineup-tips.js), which replaces the browser's own hints.
export function cardHtml(inst, { mini = false, attrs = '', cls = '', note = '', affinity = null, tip = '' } = {}) {
  const card = cardOf(inst);
  const cost = effectiveMana(card, affinity);
  const mana = cost !== card.mana ? `<s>${card.mana}</s>${cost}` : cost;
  const tags = (inst.tags || []).map((t) => ({ poisonedGift: '🧪', spoils: '🎁', forged: '🔨' }[t] || '')).join('');
  return `<div class="card el-${card.element} rarity-${card.rarity} ${mini ? 'mini' : ''} ${cls}" ${attrs}
      ${tip ? `data-tip="${tip}"` : `title="${esc(card.name)} (${esc(card.beast)}) — ${card.rarity} ${card.type}"`}>
    <div class="top"><span class="mana">${mana}</span><span class="cname">${esc(card.name)}</span><span>${ELEMENTS[card.element].icon}</span></div>
    <div class="art">${spriteImg(card.id, mini ? 'px-mini' : 'px-card', card.name)}${tags ? `<span class="tags">${tags}</span>` : ''}</div>
    <div class="abs">${card.abilities.map((a) => abilityBadge(a, false, !tip)).join('')}</div>
    <div class="stats"><span>${ATTACK_ICONS[card.type]}${card.attack}</span><span>⚡${card.speed}</span><span>🛡${card.armor}</span><span>❤${card.health}</span></div>
    <div class="foot"><span>${card.type}</span><span class="gems">${gemsHtml(card.rarity)}</span></div>
    ${note ? `<div class="note">${note}</div>` : ''}
    <div class="quote">“${esc(card.quote)}”</div>
  </div>`;
}

export function tamerHtml(t, attrs = '', cls = '') {
  return `<div class="tamer el-${t.element} ${cls}" ${attrs}>
    <div class="art">${spriteImg(t.id, 'px-tamer', t.name)}</div>
    <div class="tname">${esc(t.name)}</div>
    <div class="race">${esc(t.race)} · ${ELEMENTS[t.element].icon} ${ELEMENTS[t.element].name}</div>
    <div class="line"><b>Passive:</b> ${esc(t.passiveText)}</div>
    <div class="line"><b>🌟 ${esc(t.signature.name)}:</b> ${esc(t.signature.text)}</div>
    <div class="line"><b>🎴 ${esc(t.perk.name)}:</b> ${esc(t.perk.text)}</div>
    <div class="muted small">Affinity: ${ELEMENTS[t.element].name} cards cost 1 less mana</div>
    <div class="muted small"><i>“${esc(t.intro)}”</i></div>
  </div>`;
}
