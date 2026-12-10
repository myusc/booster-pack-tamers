// Balance sim (SPEC 12a): plays many all-bot games and checks the balance targets.
// Usage: node tools/balance-sim.js [games=3000] [startSeed=1]
import { playBotGame } from '../src/shared/game.js';
import { CARDS_BY_ID } from '../src/shared/data/cards.js';
import { setBonusElement } from '../src/shared/data/rules.js';
import { cardOf } from '../src/shared/draft.js';

const games = Number(process.argv[2] || 3000);
const start = Number(process.argv[3] || 1);

const tamer = {}; const element = {}; const card = {};
let matches = 0; let rounds = 0; let sudden = 0; let coin = 0;
let legendMatches = 0; let legendWins = 0;
let lineups = 0; let withSpell = 0; let spellsSet = 0; let fizzled = 0;
const field = {};
const bump = (m, k, won) => { m[k] ??= { played: 0, won: 0 }; m[k].played++; if (won) m[k].won++; };

const t0 = Date.now();
for (let s = start; s < start + games; s++) {
  const g = playBotGame(s);
  for (const r of g.results) {
    matches++;
    rounds += r.result.rounds;
    if (r.result.rounds > 20) sudden++;
    if (r.result.tiebreak === 'coin') coin++;
    bump(field, r.cond.battlefield, false);
    const legend = {}; const sets = {};
    for (const id of [r.a, r.b]) {
      const won = id === r.winnerId;
      const p = g.players[id];
      if (p.tamer.id !== g.players[id === r.a ? r.b : r.a].tamer.id) bump(tamer, p.tamer.id, won); // skip mirrors
      const l = r.lineups[id];
      const pool = g.draft.picks[id];
      const cards = l.monsters.map((iid) => cardOf(pool.find((x) => x.iid === iid)));
      sets[id] = setBonusElement(cards, r.cond.battlefield === 'rainbow' ? 2 : 3);
      for (const c of cards) bump(card, c.id, won);
      legend[id] = cards.some((c) => c.rarity === 'legendary');
      lineups++;
      if (l.spells.length) withSpell++;
      spellsSet += l.spells.length;
    }
    if (sets[r.a] && sets[r.b] && sets[r.a] !== sets[r.b]) {
      bump(element, sets[r.a], r.winnerId === r.a);
      bump(element, sets[r.b], r.winnerId === r.b);
    }
    fizzled += r.result.fizzled.length;
    if (legend[r.a] !== legend[r.b]) {
      legendMatches++;
      if (legend[r.winnerId]) legendWins++;
    }
  }
}

const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '–') + '%';
const check = (ok) => (ok ? '✅' : '❌');
const rate = (m) => m.won / m.played;

console.log(`\n${games} games, ${matches} matches in ${Date.now() - t0} ms\n`);
console.log('Tamer win rates (target 45–55%, mirrors excluded):');
for (const [k, v] of Object.entries(tamer).sort((a, b) => rate(b[1]) - rate(a[1]))) {
  console.log(`  ${check(rate(v) >= 0.45 && rate(v) <= 0.55)} ${k.padEnd(14)} ${pct(v.won, v.played).padStart(6)}  (${v.played})`);
}
console.log('\nSet-bonus element win rates, set vs. set (target 47–53%):');
for (const [k, v] of Object.entries(element).sort((a, b) => rate(b[1]) - rate(a[1]))) {
  console.log(`  ${check(rate(v) >= 0.47 && rate(v) <= 0.53)} ${k.padEnd(8)} ${pct(v.won, v.played).padStart(6)}  (${v.played})`);
}
console.log('\nCard win rate by attack type (target 45–55%):');
for (const t of ['melee', 'ranged', 'magic']) {
  const v = Object.entries(card).filter(([id]) => CARDS_BY_ID[id].type === t).reduce((a, [, x]) => ({ played: a.played + x.played, won: a.won + x.won }), { played: 0, won: 0 });
  console.log(`  ${check(rate(v) >= 0.45 && rate(v) <= 0.55)} ${t.padEnd(7)} ${pct(v.won, v.played)} (${v.played} card-battles)`);
}
const avg = rounds / matches;
console.log(`\n${check(avg >= 5 && avg <= 10)} Average battle length: ${avg.toFixed(1)} rounds (target 5–10)`);
console.log(`${check(sudden / matches < 0.05)} Sudden death: ${pct(sudden, matches)} (target < 5%)`);
console.log(`${check(coin / matches < 0.01)} Coin-flip tiebreaks: ${pct(coin, matches)} (target < 1%)`);
console.log(`${check(legendWins / legendMatches <= 0.6)} Legendary holder win rate: ${pct(legendWins, legendMatches)} over ${legendMatches} matches (target ≤ 60%)`);
console.log(`${check(withSpell / lineups >= 0.3 && withSpell / lineups <= 0.6)} Lineups with a spell: ${pct(withSpell, lineups)} (target 30–60%)`);
console.log(`${check(fizzled / Math.max(1, spellsSet) < 0.35)} Spell fizzle rate: ${pct(fizzled, spellsSet)} (target < 35%)`);

const cardRates = Object.entries(card).filter(([, v]) => v.played >= 50).sort((a, b) => rate(b[1]) - rate(a[1]));
console.log('\nTop 5 cards by win rate:');
for (const [k, v] of cardRates.slice(0, 5)) console.log(`  ${CARDS_BY_ID[k].name.padEnd(18)} ${pct(v.won, v.played)} (${v.played})`);
console.log('Bottom 5 cards by win rate:');
for (const [k, v] of cardRates.slice(-5)) console.log(`  ${CARDS_BY_ID[k].name.padEnd(18)} ${pct(v.won, v.played)} (${v.played})`);
