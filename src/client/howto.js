// How to Play page (howto.html): the rules in short, then every Tamer, beast card, Trap Spell,
// Battlefield and ability, all drawn from the same data the game uses so it never goes out of date.
import { CARDS, ELEMENTS, ELEMENT_ORDER, ATTACK_ICONS } from '../shared/data/cards.js';
import { BATTLEFIELDS, SET_BONUSES, SPELLS } from '../shared/data/rules.js';
import { ABILITIES } from '../shared/data/abilities.js';
import { TAMERS } from '../shared/data/tamers.js';
import { TUNING, RARITY_RANK } from '../shared/tuning.js';
import { VERSION } from '../shared/version.js';
import { spriteImg, gemsHtml, installPixelStyles } from './sprites.js';
import { abilityBadge, esc } from './battle-text.js';
import { cardHtml, tamerHtml } from './card-html.js';
import { installFullscreen } from './fullscreen.js';

installPixelStyles();
installFullscreen();
const app = document.getElementById('app');
const pct = (x) => `${Math.round(x * 100)}%`;
const byElement = (list) => ELEMENT_ORDER.map((el) => [el, list.filter((x) => x.element === el)]).filter(([, l]) => l.length);
const elName = (el) => `${ELEMENTS[el].icon} ${ELEMENTS[el].name}`;
const T = TUNING;
const plain = (id) => ({ id, bonus: { attack: 0, health: 0 }, tags: [] });   // a fresh card, no bonuses

const SECTIONS = [
  ['flow', '🗺️ A game'], ['battle', '⚔️ Battles'], ['elements', '🌈 Elements'], ['spells', '🪤 Trap Spells'],
  ['fields', '🏞️ Battlefields'], ['abilities', '✨ Abilities'], ['tamers', '🧑‍🎤 Tamers'], ['cards', '🐲 Beast cards'],
];

const steps = [
  ['🧑‍🎤', 'Pick your Tamer', `You’re dealt ${T.TAMERS_DEALT} Tamers and keep 1. Your Tamer gives your team a passive bonus, a signature move in battle, a one-time draft perk, and an element: cards of that element cost 1 less mana (affinity).`],
  ['🗺️', 'See the bracket', `${T.PLAYERS} players: two semifinals, then the final. You see your semifinal rival before the draft, so you can draft to beat them. Tap a Tamer (or point at them) for tips.`],
  ['🎁', 'Draft your team', `Everyone opens a pack of ${T.PACK.common} commons, ${T.PACK.rare} rares and ${T.PACK.epic} epic (${pct(T.LEGENDARY_UPGRADE)} chance it’s a legendary). Keep 1 card and pass the rest along. Point at a card (or hold a finger on it) to see what it can do. Repeat until you have ${T.PICKS_PER_PLAYER} cards.`],
  ['📋', 'Build a lineup', `Each match rolls a mana cap (${T.MANA_CAP_MIN}–${T.MANA_CAP_MAX} 💎, usually near the middle) and a Battlefield. Fill up to ${T.MAX_LINEUP} slots with monsters and hidden Trap Spells, within the cap. Order matters: slot 1 is the front. Point at a beast (or hold a finger on it) to see what it can do. Not sure? Suggest picks a team for you.`],
  ['⚔️', 'Watch the battle', 'Battles play out on their own. The 1× button changes the speed (1×, 2×, ½×), ⏸ pauses and ⏭ skips to the end. Pako calls out each move.'],
  ['🎁', 'Spoils of Victory', `The winner looks at ${T.SPOILS_OFFER} random cards from the loser’s team and keeps a copy of 1.`],
  ['🏆', 'The final', 'The two semifinal winners battle for the Sparkle Cup. You can re-order your lineup for the new mana cap and Battlefield. The first time you win with a Tamer, their portrait on the main menu gets its colors back. Can you win with all 12?'],
];

const battleRules = [
  ['⚡', 'Turn order', 'Faster monsters act first. Ties go to the higher rarity, then to luck.'],
  ['🔢', 'Attack order bar', 'The faces along the bottom of a battle show who acts when, from left to right, next to the round number. The glowing one is acting now and faded ones have had their turn. 💫 will lose its turn, ✕ has fainted. Pink is your team. Each round gets a new order.'],
  [ATTACK_ICONS.melee, 'Melee', 'Attacks only from the front (slot 1), unless it has Reach (slot 2) or Sneak.'],
  [ATTACK_ICONS.ranged, 'Ranged', `Can’t attack from the front slot. Steady aim: misses only ${pct(T.BASE_MISS)} of the time.`],
  [ATTACK_ICONS.magic, 'Magic', 'Always hits and ignores armor, going straight to health.'],
  ['🎯', 'Missing', `Melee misses ${pct(T.BASE_MISS)}, plus ${pct(T.MISS_PER_SPEED)} for each point of speed the target has over the attacker (at most ${pct(T.MAX_MISS)}).`],
  ['🛡', 'Armor', 'Soaks up melee and ranged damage before health does.'],
  ['💚', 'Health bar', 'Each section over a beast is 1 health. Dark green sections are protected by armor, which takes hits first. The number is its place in line, on a diamond in its rarity’s colour: grey, blue, purple or gold.'],
  ['⭐', 'Fainting', 'A monster at 0 health faints, and the monsters behind it step forward.'],
  ['⏳', 'Sudden death', `After round ${T.SUDDEN_DEATH_AFTER_ROUND}, every monster takes 1 damage each round.`],
  ['🏆', 'Winning', 'Knock out the whole other team. If both teams fall at once, the team that dealt more damage wins.'],
];

function statLegend() {
  return `<div class="legend">
    <span>${ATTACK_ICONS.melee} ${ATTACK_ICONS.ranged} ${ATTACK_ICONS.magic} attack (melee, ranged, magic)</span>
    <span>⚡ speed</span><span>🛡 armor</span><span>❤ health</span><span>💎 mana cost (top left)</span>
    <span>${['common', 'rare', 'epic', 'legendary'].map((r) => `<span class="gems">${gemsHtml(r)}</span> ${r}`).join(' · ')}</span>
  </div>`;
}

function render() {
  const sortedCards = [...CARDS].sort((a, b) => a.mana - b.mana || RARITY_RANK[a.rarity] - RARITY_RANK[b.rarity]);
  app.innerHTML = `<div class="panel howto">${'<i class="cup-corner"></i>'.repeat(4)}
    <h1 class="cup-title"><small>Booster Pack Tamers</small>How to play</h1>
    <div class="pako"><span class="face">${spriteImg('pako', 'px-pako', 'Pako')}</span>
      <span class="bubble">Pako: Welcome, new Tamer~! Here’s everything you need to win the Sparkle Cup ✨</span></div>
    <nav class="toc">${SECTIONS.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</nav>

    <section id="flow"><h2>🗺️ How a game goes</h2>
      <p>${T.PLAYERS} players (bots fill empty seats) draft little teams of monsters and battle in a knockout bracket. A game takes about 20 minutes.</p>
      <ol class="steps">${steps.map(([icon, title, text]) => `<li><span class="step-icon">${icon}</span><div><b>${title}</b><br>${text}</div></li>`).join('')}</ol>
    </section>

    <section id="battle"><h2>⚔️ Battle rules</h2>
      <div class="rule-grid">${battleRules.map(([icon, title, text]) => `<div class="rule"><span class="step-icon">${icon}</span><div><b>${title}</b><br>${text}</div></div>`).join('')}</div>
      <h3>Reading a card</h3>
      <div class="row card-explain">${cardHtml(plain('griffin-cub'))}${statLegend()}</div>
    </section>

    <section id="elements"><h2>🌈 Elements and set bonuses</h2>
      <p>There are 6 elements. Cards of your Tamer’s element cost 1 less mana. Field <b>3 or more monsters of one element</b> and your whole team gets that element’s set bonus:</p>
      <ul class="plain">${ELEMENT_ORDER.map((el) => `<li><b>${elName(el)} — ${esc(SET_BONUSES[el].name)}:</b> ${esc(SET_BONUSES[el].text)}</li>`).join('')}</ul>
    </section>

    <section id="spells"><h2>🪤 Trap Spells</h2>
      <p>Traps are hidden from your opponent until they spring. Each one costs mana and a lineup slot, and fires once per battle. You can use Neutral traps and traps of your Tamer’s element.</p>
      ${byElement(SPELLS).map(([el, list]) => `<h3>${elName(el)}</h3><ul class="plain">${list.map((s) => `<li>${s.icon} <b>${esc(s.name)}</b> <span class="muted">(${s.mana}💎)</span> — ${esc(s.text)}</li>`).join('')}</ul>`).join('')}
    </section>

    <section id="fields"><h2>🏞️ Battlefields</h2>
      <p>Each match is fought on one Battlefield, which bends the rules. Sunny Meadow (no change) comes up most often.</p>
      <ul class="plain">${BATTLEFIELDS.map((b) => `<li>${b.icon} <b>${esc(b.name)}</b> — ${esc(b.text)}</li>`).join('')}</ul>
    </section>

    <section id="abilities"><h2>✨ Abilities</h2>
      <ul class="plain abilities">${Object.values(ABILITIES).map((a, i) => `<li>${abilityBadge(Object.keys(ABILITIES)[i])} <b>${esc(a.name)}</b>${a.unique ? ' <span class="muted small">(legendary only)</span>' : ''} — ${esc(a.text)}</li>`).join('')}</ul>
    </section>

    <section id="tamers"><h2>🧑‍🎤 Tamers (${TAMERS.length})</h2>
      <p><b>Passive</b> works for the whole battle. <b>🌟 Signature</b> is a special move that fires in battle. <b>🎴 Perk</b> is a one-time trick during the draft.</p>
      ${byElement(TAMERS).map(([el, list]) => `<h3>${elName(el)}</h3><div class="row">${list.map((t) => tamerHtml(t)).join('')}</div>`).join('')}
    </section>

    <section id="cards"><h2>🐲 Beast cards (${CARDS.length})</h2>
      <div class="filters" role="group" aria-label="Show cards of">
        <button class="small on" data-filter="all">All</button>
        ${ELEMENT_ORDER.map((el) => `<button class="small ghost" data-filter="${el}">${elName(el)}</button>`).join('')}
      </div>
      ${byElement(sortedCards).map(([el, list]) => `<div class="card-group" data-group="${el}"><h3>${elName(el)}</h3><div class="cards">${list.map((c) => cardHtml(plain(c.id))).join('')}</div></div>`).join('')}
    </section>

    <p class="version muted small center">Booster Pack Tamers · version ${VERSION}</p>
    <div class="actions center"><a class="button" href="./">▶ Play now</a> <a class="button ghost" href="about.html">About &amp; privacy</a></div>
  </div>`;
}

document.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-filter]');
  if (!btn) return;
  const f = btn.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach((b) => { b.classList.toggle('on', b === btn); b.classList.toggle('ghost', b !== btn); });
  document.querySelectorAll('.card-group').forEach((g) => { g.hidden = f !== 'all' && g.dataset.group !== f; });
});

render();
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
