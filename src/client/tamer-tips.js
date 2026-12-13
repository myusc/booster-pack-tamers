// The Tamer info card on the Sparkle Cup poster (bracketHtml in main.js): what they do, plus one line of advice.
// Yours says how to play them, everyone else's how to beat them.
// Mouse: point at a Tamer. Touch: tap, and tap again or elsewhere to close. Keyboard: Tab to one.
import { ELEMENTS } from '../shared/data/cards.js';
import { esc } from './battle-text.js';
import { placeTip } from './lineup-tips.js';

export const TAMER_TIPS = {
  'sunny-shield': { play: 'Every beast gets extra health, so fill all 6 places.', beat: 'After the first faint, the others hit harder up close. Keep some health for that moment.' },
  'lulu-lute': { play: 'Draft ranged beasts, with a sturdy beast in front to protect them.', beat: 'Win early: from round 3, the whole team gets faster.' },
  'fifi-feather': { play: 'Draft wind beasts and ranged beasts. The ranged ones hit the weakest enemy.', beat: 'Ranged beasts aim for your weakest. A beast with Taunt makes them hit it instead.' },
  'pippy-pocket': { play: 'Strong but slow beasts work well here, because enemies lose speed.', beat: 'Draft magic beasts: magic can’t be dodged, so Flying doesn’t help against it.' },
  'bonnie-bonk': { play: 'Draft melee beasts, and keep a tough one in front for round 3.', beat: 'Draft magic beasts: magic ignores armor.' },
  'big-bo': { play: 'Put your toughest beast in front. It gets the health and the armor.', beat: 'The front beast has lots of armor. Magic ignores it, and Sneak and Snipe can hit others.' },
  'kiko-cog': { play: 'Draft magic beasts: each one gets 4 extra health.', beat: 'Magic is weaker for the first 3 rounds. Bring strong melee and ranged beasts.' },
  'nami-splash': { play: 'Draft water beasts, and put one that can last in front: it heals your team.', beat: 'Your front beast gets slower, so don’t put your fastest one there.' },
  'rory-roar': { play: 'Draft fire beasts: each one gets extra attack and health.', beat: 'Your front beast starts poisoned. Pick one with lots of health.' },
  'gogo-grr': { play: 'Draft melee beasts. Sneak and Reach let more of them attack at once.', beat: 'Armor helps less in the first 3 rounds. Choose beasts with lots of health.' },
  'mimi-moon': { play: 'Every enemy starts weaker, so hit hard and early.', beat: 'Avoid beasts with very low health: each of yours starts with 1 less.' },
  'kuro-kage': { play: 'Draft strong melee beasts. In rounds 1–2, they attack from any spot.', beat: 'Melee beasts strike your last beast first. Don’t leave a weak one at the back.' },
};

export function tamerTip(t, { owner, mine, sprite }) {
  const el = ELEMENTS[t.element];
  const tip = TAMER_TIPS[t.id];
  return `<div class="tip-tamer"><div class="tip-art">${sprite(t.id, 'px-tip')}</div><div>
      <b class="tip-name">${esc(t.name)}</b><div class="tip-sub">${esc(t.race)} · ${el.icon} ${el.name}</div>
      <div class="tip-sub">${esc(owner)}${mine && owner !== 'You' ? ' (you)' : ''}</div></div></div>
    <div class="tip-row"><b>💪 Passive</b> ${esc(t.passiveText)}</div>
    <div class="tip-row"><b>🌟 ${esc(t.signature.name)}</b> ${esc(t.signature.text)}</div>
    <div class="tip-row"><b>🎴 ${esc(t.perk.name)}</b> ${esc(t.perk.text)}</div>
    <div class="tip-advice"><b>💡 ${mine ? 'How to play' : 'How to beat'}</b> ${esc(mine ? tip.play : tip.beat)}</div>`;
}

// html(id): the card for a player. Returns { refresh }, to call after a redraw.
export function setupTamerTips(html) {
  const tip = document.createElement('div');
  tip.className = 'tipcard lu-tip'; tip.id = 'tamer-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
  document.body.appendChild(tip);
  let cur = null;            // the poster card it belongs to
  let openedAt = 0;
  const target = (ev) => ev.target.closest?.('.cup-card[data-player]') || null;
  const hide = () => { cur?.removeAttribute('aria-describedby'); cur = null; tip.hidden = true; };
  const show = (el) => {
    const card = html(Number(el.dataset.player));
    if (!card) { hide(); return; }
    if (cur !== el) { hide(); openedAt = performance.now(); }
    cur = el; el.setAttribute('aria-describedby', tip.id);
    tip.innerHTML = card; tip.hidden = false;
    placeTip(tip, el.querySelector('.cup-frame'));
  };
  document.addEventListener('pointerover', (ev) => { if (ev.pointerType === 'mouse') { const el = target(ev); if (el) show(el); else if (cur && cur !== document.activeElement) hide(); } });
  document.addEventListener('click', (ev) => {
    const el = target(ev);
    if (!el) hide();
    else if (cur !== el) show(el);
    else if (ev.pointerType !== 'mouse' && performance.now() - openedAt > 500) hide();      // the tap's own focus may have just opened it
  });
  document.addEventListener('focusin', (ev) => { const el = target(ev); if (el) show(el); else hide(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && cur) { hide(); ev.stopImmediatePropagation(); } }, true);   // the card first, then the pop-up under it
  document.addEventListener('scroll', (ev) => { if (cur && ev.target.contains(cur)) hide(); }, true);
  addEventListener('resize', hide);
  return { refresh() { if (cur && !cur.isConnected) hide(); } };
}
