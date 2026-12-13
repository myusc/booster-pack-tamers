import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate, effectiveMana, validateLineup, missChance } from '../src/shared/engine.js';
import { CARDS_BY_ID } from '../src/shared/data/cards.js';
import { TAMERS_BY_ID } from '../src/shared/data/tamers.js';
import { ABILITIES } from '../src/shared/data/abilities.js';

let n = 0;
const card = (over) => ({ id: `t${n}`, iid: `i${n++}`, name: over.name || 'X', element: 'neutral', rarity: 'common', mana: 1, type: 'melee', attack: 1, speed: 1, armor: 0, health: 5, abilities: [], ...over });
const team = (cards, tamer = null, spells = []) => ({ name: 't', tamer, cards, spells });
const ev = (res, type) => res.log.filter((e) => e.type === type);
const attacksBy = (res, name) => ev(res, 'attack').filter((e) => e.attackerName === name);
const dummy = (over = {}) => card({ name: 'Dummy', attack: 0, health: 99, ...over });
const seeds = (count, fn) => { for (let s = 1; s <= count; s++) fn(s); };

// ---------- core rules (from M1) ----------

test('same seed gives the same battle; different seeds can differ', () => {
  const a = team(['kelpie-kun', 'selkie-seal', 'flame-ferret'].map((id) => CARDS_BY_ID[id]));
  const b = team(['narwhal-lancer', 'kirin-spark', 'cinder-wyvern'].map((id) => CARDS_BY_ID[id]));
  assert.deepEqual(simulate(a, b, { seed: 42 }).log, simulate(a, b, { seed: 42 }).log);
  const outcomes = new Set();
  seeds(60, (s) => outcomes.add(JSON.stringify(simulate(a, b, { seed: s, snapshots: false }).log)));
  assert.ok(outcomes.size > 1);
});

test('melee only from the front; ranged not from the front; magic anywhere', () => {
  const res = simulate(
    team([card({ name: 'Front', type: 'ranged', attack: 3 }), card({ name: 'Back', type: 'melee', attack: 5 }), card({ name: 'Mage', type: 'magic', attack: 1 })]),
    team([dummy()]), { seed: 1 });
  assert.equal(attacksBy(res, 'Front').length, 0);
  assert.equal(attacksBy(res, 'Back').length, 0);
  assert.ok(attacksBy(res, 'Mage').length > 0);
});

test('magic never misses and ignores armor; armor absorbs physical hits and leftover is lost', () => {
  const m = simulate(team([card({ name: 'Mage', type: 'magic', attack: 2 })]), team([dummy({ armor: 5, health: 10, speed: 9 })]), { seed: 3 });
  assert.equal(ev(m, 'miss').length, 0);
  assert.equal(attacksBy(m, 'Mage')[0].healthDamage, 2);
  const p = simulate(team([card({ name: 'Hitter', attack: 5, speed: 9 })]), team([dummy({ armor: 2, health: 10, speed: 9 })]), { seed: 4 });
  const first = attacksBy(p, 'Hitter')[0];
  assert.deepEqual([first.armorDamage, first.healthDamage], [2, 0]);
});

test('miss chance grows with speed gap and caps at 50%', () => {
  assert.equal(missChance({ type: 'melee', speed: 3 }, { speed: 3 }), 0.1);
  assert.ok(Math.abs(missChance({ type: 'melee', speed: 1 }, { speed: 3 }) - 0.3) < 1e-9);
  assert.equal(missChance({ type: 'ranged', speed: 1 }, { speed: 9 }), 0.5);
  assert.equal(missChance({ type: 'magic', speed: 1 }, { speed: 9 }), 0);
});

test('sudden death ends stalled battles; simultaneous wipe uses a seeded coin flip', () => {
  const res = simulate(team([card({ type: 'ranged', attack: 3, health: 3 })]), team([card({ type: 'ranged', attack: 3, health: 5 })]), { seed: 5 });
  assert.ok(ev(res, 'sudden').length > 0);
  assert.equal(res.winner, 'B');
  const t = () => team([card({ type: 'ranged', attack: 3, health: 1 })]);
  const r = simulate(t(), t(), { seed: 9 });
  assert.equal(r.tiebreak, 'coin');
  assert.equal(simulate(t(), t(), { seed: 9 }).winner, r.winner);
});

// ---------- abilities ----------

test('Taunt pulls attacks; Sneak hits the last enemy; Snipe hits the lowest health', () => {
  const foes = () => [dummy({ name: 'F1' }), dummy({ name: 'Taunter', abilities: ['taunt'] }), dummy({ name: 'Last', health: 50 })];
  const t = simulate(team([card({ name: 'Hit', attack: 1, speed: 5 })]), team(foes()), { seed: 1 });
  assert.ok(attacksBy(t, 'Hit').every((e) => e.targetName === 'Taunter'));
  const s = simulate(team([card({ name: 'Sneaky', abilities: ['sneak'], speed: 9 }), card({ name: 'Tank', attack: 0, health: 99 })]),
    team([dummy({ name: 'F1' }), dummy({ name: 'Last' })]), { seed: 2 });
  assert.ok(attacksBy(s, 'Sneaky').every((e) => e.targetName === 'Last'));
  const p = simulate(team([dummy({ name: 'Tank' }), card({ name: 'Sniper', type: 'magic', attack: 1, abilities: ['snipe'] })]),
    team([dummy({ name: 'Big', health: 50 }), dummy({ name: 'Small', health: 10 })]), { seed: 3 });
  assert.equal(attacksBy(p, 'Sniper')[0].targetName, 'Small');
});

test('Reach attacks from position 2', () => {
  const res = simulate(team([dummy({ name: 'Tank' }), card({ name: 'Spear', abilities: ['reach'] })]), team([dummy()]), { seed: 1 });
  assert.ok(attacksBy(res, 'Spear').length > 0);
});

test('Magic Ward reduces magic by 1', () => {
  const w = simulate(team([card({ name: 'Mage', type: 'magic', attack: 3 })]), team([dummy({ abilities: ['magicWard'] })]), { seed: 1 });
  assert.equal(attacksBy(w, 'Mage')[0].healthDamage, 2);
});

test('Thorns hurts melee attackers; Poison ticks each round; Heal heals the most hurt ally', () => {
  const th = simulate(team([card({ name: 'Hitter', attack: 1, health: 20, speed: 9 })]), team([dummy({ abilities: ['thorns'], speed: 1 })]), { seed: 1 });
  assert.ok(ev(th, 'hurt').some((e) => e.kind === 'thorns' && e.name === 'Hitter'));
  const po = simulate(team([card({ name: 'Mage', type: 'magic', attack: 1, abilities: ['poison'] })]), team([dummy()]), { seed: 1 });
  assert.ok(ev(po, 'poisoned').length === 1);
  assert.ok(ev(po, 'hurt').some((e) => e.kind === 'poison'));
  const he = simulate(team([dummy({ name: 'Hurt', health: 10 }), card({ name: 'Medic', type: 'magic', attack: 0, abilities: ['heal'] })]),
    team([card({ name: 'Foe', type: 'magic', attack: 3 })]), { seed: 1 });
  assert.ok(ev(he, 'heal').some((e) => e.source === 'Medic'));
});

test('Stun and Retaliate trigger about half the time', () => {
  let stuns = 0; let rets = 0;
  seeds(80, (s) => {
    const a = simulate(team([card({ name: 'Stunner', type: 'magic', attack: 1, abilities: ['stun'], speed: 9 })]), team([card({ name: 'Foe', type: 'magic', attack: 1, health: 30 })]), { seed: s, snapshots: false });
    if (ev(a, 'stun').length) stuns++;
    const b = simulate(team([card({ name: 'Hitter', attack: 1, health: 30, speed: 9 })]), team([card({ name: 'Ret', attack: 1, health: 30, abilities: ['retaliate'], speed: 1 })]), { seed: s, snapshots: false });
    if (ev(b, 'retaliate').length) rets++;
  });
  assert.ok(stuns > 40 && rets > 40);
});

test('Inspire buffs other melee allies; Piercing carries through armor', () => {
  const i = simulate(team([card({ name: 'Front', attack: 2, speed: 9 }), card({ name: 'Leader', type: 'magic', attack: 0, abilities: ['inspire'] })]), team([dummy({ speed: 1 })]), { seed: 1 });
  assert.equal(attacksBy(i, 'Front')[0].amount, 3);
  const p = simulate(team([card({ name: 'Pierce', attack: 5, speed: 9, abilities: ['piercing'] })]), team([dummy({ armor: 2, speed: 1 })]), { seed: 1 });
  assert.deepEqual([attacksBy(p, 'Pierce')[0].armorDamage, attacksBy(p, 'Pierce')[0].healthDamage], [2, 3]);
});

test('Phoenix Rebirth, Honey Break, Full Moon', () => {
  const ph = simulate(team([card({ name: 'Phoenix', health: 4, attack: 0, abilities: ['phoenixRebirth'] })]), team([card({ type: 'magic', attack: 4 })]), { seed: 1 });
  assert.equal(ev(ph, 'unique').filter((e) => e.ability === 'phoenixRebirth').length, 1);
  const hb = simulate(team([card({ name: 'Bear', health: 10, attack: 1, abilities: ['honeyBreak'] })]), team([card({ type: 'magic', attack: 6 })]), { seed: 1 });
  assert.ok(ev(hb, 'unique').some((e) => e.ability === 'honeyBreak'));
  const fm = simulate(team([card({ name: 'Wolf', health: 99, attack: 1, abilities: ['fullMoon'] })]), team([dummy()]), { seed: 1 });
  assert.ok(attacksBy(fm, 'Wolf').some((e) => e.round >= 3 && e.amount === 4));
});

test('Power Nap sleeps on odd rounds; Mix & Match copies neighbors; Ink Cloud slows enemies', () => {
  const pn = simulate(team([card({ name: 'Koala', health: 99, attack: 1, abilities: ['powerNap'] })]), team([dummy()]), { seed: 1 });
  assert.ok(attacksBy(pn, 'Koala').every((e) => e.round % 2 === 0));
  assert.ok(ev(pn, 'nap').length > 0);
  const mm = simulate(team([card({ name: 'L', abilities: ['taunt'] }), card({ name: 'Chimi', abilities: ['mixMatch'] }), card({ name: 'R', abilities: ['thorns'] })]), team([dummy()]), { seed: 1 });
  assert.deepEqual(ev(mm, 'grant').filter((e) => e.name === 'Chimi').map((e) => e.ability).sort(), ['taunt', 'thorns']);
  const ic = simulate(team([card({ name: 'Kraken', abilities: ['inkCloud'] })]), team([dummy({ speed: 3 })]), { seed: 1 });
  const begin = ic.log.find((e) => e.type === 'start');
  assert.equal(begin.units.find((u) => u.side === 'B').speed, 2);
});

test('No stacking: granting an ability a monster already has is ignored', () => {
  const pippy = TAMERS_BY_ID['pippy-pocket']; // Lucky Dodge: all allies Flying in rounds 1–2
  const res = simulate(team([card({ name: 'Flyer', abilities: ['flying'] }), card({ name: 'Walker' })], pippy), team([dummy()]), { seed: 1 });
  assert.deepEqual(ev(res, 'grantIgnored').map((e) => e.name), ['Flyer']);
  assert.ok(ev(res, 'grant').some((e) => e.name === 'Walker' && e.ability === 'flying' && e.to === 2));
});

// ---------- Tamers ----------

test('Tamer passives, signatures and affinity', () => {
  const rory = TAMERS_BY_ID['rory-roar'];
  const res = simulate(team([CARDS_BY_ID['ember-newt'], CARDS_BY_ID['kappa-kid']], rory), team([dummy()]), { seed: 1 });
  const start = res.log.find((e) => e.type === 'start').units;
  assert.equal(start.find((u) => u.uid === 'A0').attack, 3); // fire +1
  assert.equal(start.find((u) => u.uid === 'A1').attack, 2);
  assert.ok(ev(res, 'signature').some((e) => e.name === 'Dragon Breath'));
  assert.ok(ev(res, 'hurt').some((e) => e.kind === 'poison' && e.name === 'Dummy'));
  assert.equal(effectiveMana(CARDS_BY_ID['kirin-spark'], rory), 5);
  assert.equal(effectiveMana(CARDS_BY_ID['ember-newt'], rory), 1);
  assert.equal(effectiveMana(CARDS_BY_ID['kirin-spark'], 'water'), 6);
});

test('every Tamer signature fires at least once in a long battle', () => {
  for (const t of Object.values(TAMERS_BY_ID)) {
    const res = simulate(team([card({ name: 'A', health: 3, attack: 1 }), card({ name: 'B', type: 'ranged', health: 40 })], t),
      team([card({ type: 'magic', attack: 3, health: 60 })]), { seed: 1 });
    assert.ok(ev(res, 'signature').length >= 1, t.name);
  }
});

test('passives: Fifi speeds everyone up and helps wind attack, Pippy slows enemies, Sunny and Big Bo add health', () => {
  const units = (id, cards) => simulate(team(cards, TAMERS_BY_ID[id]), team([dummy({ speed: 3 })]), { seed: 1 }).log.find((e) => e.type === 'start').units;
  const two = [card({ name: 'W', element: 'wind', attack: 2, speed: 2, health: 5 }), card({ name: 'E', element: 'earth', attack: 2, speed: 2, health: 5 })];
  const look = (id) => units(id, two).filter((u) => u.side === 'A').map((u) => [u.attack, u.speed, u.health]);
  assert.deepEqual(look('fifi-feather'), [[3, 3, 5], [2, 3, 5]]);
  assert.deepEqual(look('pippy-pocket'), [[2, 2, 5], [2, 2, 5]]);
  assert.equal(units('pippy-pocket', two).find((u) => u.side === 'B').speed, 2);
  assert.deepEqual(look('sunny-shield'), [[2, 2, 6], [2, 2, 6]]);
  assert.deepEqual(look('big-bo'), [[2, 2, 7], [2, 2, 5]]);
});

test('passives: Gogo helps melee, Rory fire and Kiko magic beasts; Battle Hymn starts in round 3', () => {
  const three = [card({ name: 'M', attack: 2 }), card({ name: 'F', type: 'magic', element: 'fire', attack: 2 }), card({ name: 'R', type: 'ranged', attack: 2 })];
  const look = (id) => simulate(team(three, TAMERS_BY_ID[id]), team([dummy()]), { seed: 1 }).log.find((e) => e.type === 'start').units.filter((u) => u.side === 'A').map((u) => [u.attack, u.health]);
  assert.deepEqual(look('gogo-grr'), [[3, 6], [2, 5], [2, 5]]);
  assert.deepEqual(look('rory-roar'), [[2, 5], [3, 6], [2, 5]]);
  assert.deepEqual(look('kiko-cog'), [[2, 5], [2, 9], [2, 5]]);
  const hymn = simulate(team([dummy()], TAMERS_BY_ID['lulu-lute']), team([dummy()]), { seed: 1 });
  assert.deepEqual(ev(hymn, 'signature').map((e) => e.round), [3]);
});

test('Stand Firm: the front ally starts with 6 more armor', () => {
  const res = simulate(team([dummy({ name: 'Front', armor: 1 }), dummy({ name: 'Back' })], TAMERS_BY_ID['big-bo']), team([card({ name: 'Foe', attack: 2 })]), { seed: 1 });
  const first = res.log.find((e) => e.type === 'round').units ?? res.log.find((e) => e.units && e.round === 1).units;
  assert.deepEqual(first.filter((u) => u.side === 'A').map((u) => u.armor), [7, 0]);
});

test('every ability in the glossary is on a beast or given by a Tamer', () => {
  const given = new Set(Object.values(TAMERS_BY_ID).flatMap((t) => [...t.passives, ...t.signature.effects].map((e) => e.grant)));
  const onBeasts = new Set(Object.values(CARDS_BY_ID).flatMap((c) => c.abilities));
  for (const id of onBeasts) assert.ok(ABILITIES[id], id);
  for (const id of Object.keys(ABILITIES)) assert.ok(onBeasts.has(id) || given.has(id), id);
});

// ---------- Battlefields and set bonuses ----------

test('Battlefields: Hailstorm armor, Dry Desert health, Cozy Cave', () => {
  const start = (res) => res.log.find((e) => e.type === 'start').units;
  assert.equal(start(simulate(team([card({})]), team([dummy()]), { battlefield: 'hailstorm' }))[0].armor, 2);
  assert.equal(start(simulate(team([card({ health: 5 })]), team([dummy()]), { battlefield: 'heatwave' }))[0].health, 3);
  const cave = simulate(team([dummy({ name: 'Tank' }), card({ name: 'Back', attack: 2 })]), team([dummy()]), { seed: 1, battlefield: 'cave' });
  assert.ok(attacksBy(cave, 'Back').length > 0);
});

test('Element set bonus: 3 of an element (2 on Rainbow Beach)', () => {
  const earth = (n) => Array.from({ length: n }, () => card({ element: 'earth' }));
  const res = simulate(team(earth(3)), team([dummy()]), { seed: 1 });
  assert.equal(ev(res, 'setBonus')[0].element, 'earth');
  const units = res.log.find((e) => e.type === 'start').units;
  assert.deepEqual(units.filter((u) => u.side === 'A').map((u) => u.armor), [3, 1, 1]); // melee +1, front +2 more
  assert.equal(ev(simulate(team(earth(2)), team([dummy()]), { seed: 1 }), 'setBonus').length, 0);
  assert.equal(ev(simulate(team(earth(2)), team([dummy()]), { seed: 1, battlefield: 'rainbow' }), 'setBonus').length, 1);
});

// ---------- Trap Spells ----------

test('Traps: Vanishing Veil, Phoenix Feather, Meteor Spell, Arcane Mirror, Witch’s Hex, fizzle', () => {
  const bp = simulate(team([card({ name: 'Hit', speed: 9 })]), team([dummy()], null, ['smokePuff']), { seed: 1 });
  assert.equal(ev(bp, 'miss')[0].reason, 'Vanishing Veil');
  const lc = simulate(team([card({ type: 'magic', attack: 9, speed: 9 })]), team([dummy({ name: 'Lucky', health: 5 })], null, ['luckyCharm']), { seed: 1 });
  assert.equal(ev(lc, 'survive')[0].name, 'Lucky');
  const fw = simulate(team([card({ type: 'magic', attack: 9, speed: 9 })], null, ['fireworks']),
    team([dummy({ name: 'F1', health: 2 }), dummy({ name: 'F2', health: 10 })]), { seed: 1 });
  assert.ok(ev(fw, 'hurt').some((e) => e.name === 'F2' && e.amount === 2));
  const mi = simulate(team([card({ name: 'Mage', type: 'magic', attack: 3, health: 10, speed: 9 })]), team([dummy()], null, ['mirrorMimic']), { seed: 1 });
  assert.ok(ev(mi, 'attack')[0].reflected);
  const cd = simulate(team([card({ name: 'Legend', rarity: 'legendary', attack: 4, speed: 9 })]), team([dummy()], null, ['curseDoll']), { seed: 1 });
  assert.equal(attacksBy(cd, 'Legend')[0].amount, 2);
  const fz = simulate(team([card({ type: 'magic', attack: 9 })]), team([dummy({ health: 1 })], null, ['bubbleNet']), { seed: 1 });
  assert.deepEqual(fz.fizzled, [{ side: 'B', spell: 'bubbleNet' }]);
});

test('Traps: melee triggers (Golem’s Grasp, Mermaid’s Lullaby, Ember Sigil) hit the attacker', () => {
  const res = simulate(team([card({ name: 'Bonker', attack: 1, speed: 9, armor: 3, health: 30 })]),
    team([dummy({ speed: 1 })], null, ['pitfall', 'hotCoals']), { seed: 1 });
  assert.deepEqual(res.trapsFired.B.sort(), ['hotCoals', 'pitfall']);
  const after = res.log.find((e) => e.type === 'attack').units.find((u) => u.name === 'Bonker');
  assert.equal(after.armor, 1);
  assert.ok(after.poisoned);
});

// ---------- lineup validation ----------

test('validateLineup: ownership, slots, mana, Battlefield limits, spellbook', () => {
  const kiko = TAMERS_BY_ID['kiko-cog'];
  const pool = ['narwhal-lancer', 'kirin-spark', 'selkie-seal', 'kappa-kid', 'raiju', 'basil-lisk']
    .map((id, k) => ({ iid: `p${k}`, card: CARDS_BY_ID[id] }));
  const opts = { tamer: kiko, manaCap: 20, battlefield: 'sunny' };
  assert.equal(validateLineup({ monsters: ['p0', 'p1'] }, pool, opts).ok, true);
  assert.equal(validateLineup({ monsters: ['zz'] }, pool, opts).ok, false);
  assert.equal(validateLineup({ monsters: [] }, pool, opts).ok, false);
  assert.equal(validateLineup({ monsters: ['p0', 'p1', 'p2', 'p3', 'p4'] }, pool, opts).mana, 21); // narwhal 5 + kirin 6 + selkie 3 + kappa 1 + raiju 6 (water affinity)
  assert.equal(validateLineup({ monsters: ['p1'] }, pool, { ...opts, battlefield: 'hush' }).ok, false);
  assert.equal(validateLineup({ monsters: ['p3'], spells: ['bubbleNet', 'smokePuff'] }, pool, opts).ok, true);
  assert.equal(validateLineup({ monsters: ['p3'], spells: ['fireworks'] }, pool, opts).ok, false);
  assert.equal(validateLineup({ monsters: ['p0', 'p1', 'p2', 'p3', 'p4'], spells: ['smokePuff', 'luckyCharm'] }, pool, { ...opts, manaCap: 40 }).ok, false);
  const sunny = TAMERS_BY_ID['sunny-shield'];
  assert.equal(validateLineup({ monsters: ['p3'], spells: ['fireworks'] }, pool, { ...opts, tamer: sunny, spellElement: 'fire' }).ok, true);
});

// ---------- attack order (the bar under the battle) ----------

test('each round announces its order once, and the beasts act exactly in that order', () => {
  const all = Object.values(CARDS_BY_ID); const tamers = Object.values(TAMERS_BY_ID);
  const fields = ['sunny', 'heatwave', 'cave', 'rainbow', 'hailstorm'];
  const seen = new Set();
  seeds(120, (s) => {
    const pick = (k) => Array.from({ length: 6 }, (_, i) => all[(s * 7 + i * 11 + k * 5) % all.length]);
    const battlefield = fields[s % fields.length];
    const res = simulate(team(pick(0), tamers[s % 12]), team(pick(1), tamers[(s * 5 + 1) % 12]), { seed: s, battlefield });
    let order = null; let at = -1; let round = 0; let units = res.log[0].units;
    for (const e of res.log) {
      seen.add(e.type === 'unique' ? e.ability : e.type);
      if (e.type === 'round') { assert.equal(e.round, round + 1); round = e.round; order = null; }
      if (e.type === 'order') {
        assert.equal(order, null); assert.equal(e.round, round);
        order = e.order; at = -1;
        const now = new Map(e.units.map((u) => [u.uid, u]));
        assert.deepEqual([...order].sort(), e.units.filter((u) => u.alive).map((u) => u.uid).sort());
        const speeds = order.map((uid) => now.get(uid).speed);
        speeds.slice(1).forEach((v, i) => assert.ok(v <= speeds[i]));
      }
      if (e.type === 'turn') {
        const i = order.indexOf(e.unit);
        assert.ok(i > at);
        for (const uid of order.slice(at + 1, i)) assert.equal(units.find((u) => u.uid === uid).alive, false);   // only the fainted are passed over
        at = i;
      }
      if (['attack', 'miss'].includes(e.type)) assert.equal(e.attacker, order[at]);
      if (['nap', 'stunned'].includes(e.type)) assert.equal(e.unit, order[at]);
      units = e.units || units;
    }
  });
  for (const t of ['faint', 'stunned', 'nap', 'phoenixRebirth', 'miss']) assert.ok(seen.has(t), t);
});
