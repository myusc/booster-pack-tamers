// The card shown when a battle ends ("You win!"), used by the game (main.js) and the replay page (replay.js).
import { portrait } from '../shared/art/index.js';
import { BOSS_KEY } from '../shared/boss.js';
import { SPELLS_BY_ID } from '../shared/data/rules.js';
import { spriteImg } from './sprites.js';
import { esc } from './battle-text.js';

// Gold corners of every Sparkle Cup poster. They must be its first <i> children.
export const posterCorners = '<i class="cup-corner"></i><i class="cup-corner"></i><i class="cup-corner"></i><i class="cup-corner"></i>';

const CONFETTI = ['#ff7eb6', '#ffd84a', '#5ccfac', '#6cc4ff', '#a65cff', '#ff9a76'];
export const confetti = (count) => `<div class="confetti" aria-hidden="true">${Array.from({ length: count }, (_, k) =>
  `<i style="left:${(k * 37) % 100}%;background:${CONFETTI[k % CONFETTI.length]};animation-delay:${(k % 9) * 0.35}s;animation-duration:${2.6 + (k % 5) * 0.4}s"></i>`).join('')}</div>`;

const sparks = Array.from({ length: 12 }, (_, k) => `<i class="spark" style="--a:${k * 30}deg"></i>`).join('');

const stageName = (stage) => (stage === BOSS_KEY ? 'Secret Boss' : stage === 'final' ? 'Final' : 'Semifinal');

// The beast on the winning side that dealt the most damage with its attacks and counter-attacks, or null.
export function battleStar(result) {
  const dealt = {};
  for (const e of result.log) {
    if ((e.type !== 'attack' && e.type !== 'retaliate') || e.reflected || e.attacker[0] !== result.winner) continue;
    (dealt[e.attacker] ||= { uid: e.attacker, name: e.attackerName, damage: 0 }).damage += e.armorDamage + e.healthDamage;
  }
  const best = Object.values(dealt).reduce((a, b) => (a && a.damage >= b.damage ? a : b), null);
  if (!best?.damage) return null;
  const cardId = result.log.at(-1).units?.find((u) => u.uid === best.uid)?.cardId;
  return cardId ? { ...best, cardId } : null;
}

// The title beside a battle: the round, and who fights whom. left is the side that stands on the left.
export function battleTitle({ stage, names, tamers, left = 'A', replay = false }) {
  const who = (s, cls) => `<span class="vs-who ${cls}"><span class="cup-frame el-${tamers[s].element}">${spriteImg(portrait(tamers[s].id), 'px-cup', '')}</span>
      <span><b>${esc(names[s])}</b>${names[s] === tamers[s].name ? '' : `<small>${esc(tamers[s].name)}</small>`}</span></span>`;
  return `<h2 class="vs-head"><span class="cup-title">${stage === 'final' ? 'The Final' : stageName(stage)}${replay ? ' replay' : ''}</span>
    ${who(left, 'left')}<span class="vs-mid">VS</span>${who(left === 'A' ? 'B' : 'A', 'right')}</h2>`;
}

// How many of the winning side's beasts are still up.
export const beastsStanding = (result) => (result.log.at(-1).units || []).filter((u) => u.side === result.winner && u.alive).length;

// The first beast of a side to faint: { name, round }, or null.
export function firstToFall(result, side) {
  const e = result.log.find((x) => x.type === 'faint' && x.side === side);
  return e ? { name: e.name, round: e.round } : null;
}

// "Why you lost" in words, from coach() in ../shared/coach.js. fell: firstToFall() of your side.
export function tipHtml(tip, fell = null) {
  const b = (text) => `<b>${esc(text)}</b>`;
  const often = (p) => (p < 0.05 ? 'almost never' : p >= 0.95 ? 'almost always' : p >= 0.45 && p < 0.55 ? 'half the time' : `${Math.round(p * 10)} in 10`);
  const wins = (p) => (p < 0.05 || p >= 0.95 ? `${often(p)} wins` : `wins about ${often(p)}`);
  if (tip.kind === 'unlucky') return `Just unlucky! This lineup ${wins(tip.before)}.`;
  if (tip.kind === 'tough') return `A tough match-up: this lineup ${wins(tip.before)}.${fell ? ` Your ${b(fell.name)} fell first, in round ${fell.round}.` : ''}`;
  const spot = tip.to === 0 ? 'in front' : tip.last ? 'at the back' : `in spot ${tip.to + 1}`;
  const what = tip.kind === 'swap' ? `Try ${b(tip.card.name)} instead of ${b(tip.other.name)}.` : `${tip.kind === 'add' ? 'Add' : 'Try'} ${b(tip.card.name)} ${spot}.`;
  return `${what} That ${wins(tip.after)}, up from ${often(tip.before)}.${tip.kind === 'move' && tip.to === 0 && tip.toughest ? ' The front takes most hits.' : ''}`;
}

// mood: 'win' | 'lose' | 'watch'. names and tamers are by side (A, B); me is the side you played, or null.
// tip: the coach's advice, only after you lost. extra (the other semifinal) and actions (the buttons) are HTML.
export function resultCard({ result, stage, names, tamers, me = null, tip = null, extra = '', actions }) {
  const w = result.winner; const loser = w === 'A' ? 'B' : 'A';
  const mood = !me ? 'watch' : me === w ? 'win' : 'lose';
  const t = tamers[w];
  const round = stageName(stage);
  const up = beastsStanding(result);
  const title = mood === 'win' ? [round, 'You win!'] : mood === 'lose' ? [up <= 1 ? 'So close!' : 'Good try!', 'You lost…'] : [stage === BOSS_KEY ? round : `${esc(names[w])} takes the ${round}`, 'Victory!'];
  const star = battleStar(result);
  const how = result.tiebreak === 'damage' ? '⚖️ Both teams fell, most damage wins' : result.tiebreak ? '🪙 Both teams fell, a coin toss decides' : `💖 ${up} ${up === 1 ? 'beast' : 'beasts'} standing`;
  const fizz = result.fizzled.map((f) => `${SPELLS_BY_ID[f.spell].icon} ${esc(SPELLS_BY_ID[f.spell].name)} (${esc(names[f.side])})`);
  const face = (s) => `<div class="cup-frame">${spriteImg(portrait(tamers[s].id), 'px-cup', tamers[s].name)}</div>`;
  return `<div class="result-card ${mood}" role="status">${posterCorners}${mood === 'win' ? confetti(26) : ''}
    <div class="res-art">${mood === 'lose' ? '' : '<div class="res-rays" aria-hidden="true"></div>'}<div class="crown">👑</div>${face(w)}${mood === 'win' ? sparks : ''}
      ${mood === 'lose' ? `<div class="res-me">${face(loser)}</div>` : ''}</div>
    <h2 class="cup-title"><small>${title[0]}</small>${title[1]}</h2>
    <p class="res-line"><b>${esc(t.name)}</b> “${esc(t.win)}”</p>
    <div class="res-facts">${star ? `<div class="res-star poster-box">${spriteImg(star.cardId, 'px-star', star.name)}<div><span>⭐ Star of the battle</span><b>${esc(star.name)}</b></div><strong>${star.damage}<small>damage</small></strong></div>` : ''}
      <p>🏁 ${result.rounds} ${result.rounds === 1 ? 'round' : 'rounds'} · ${how}</p></div>
    ${tip && mood === 'lose' ? `<p class="res-tip poster-box"><span aria-hidden="true">💡</span><span>${tipHtml(tip, firstToFall(result, me))}</span></p>` : ''}
    ${fizz.length || extra ? `<div class="res-more">${fizz.length ? `<p>Fizzled traps: ${fizz.join(', ')}</p>` : ''}${extra}</div>` : ''}
    <div class="actions">${actions}</div>
  </div>`;
}
