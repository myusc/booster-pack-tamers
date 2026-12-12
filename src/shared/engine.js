// Battle engine v2: a deterministic pure function.
//   simulate(teamA, teamB, { seed, battlefield, snapshots }) -> { winner, rounds, log, damage, ... }
// A team is { name, tamer, cards: [card objects in lineup order], spells: [spellIds] }.
// Card objects are plain card data (see data/cards.js), already including any instance bonuses.
import { makeRng } from './rng.js';
import { TUNING, RARITY_RANK } from './tuning.js';
import { ABILITIES, SHARED_ABILITIES } from './data/abilities.js';
import { BATTLEFIELDS_BY_ID, SET_BONUSES, SPELLS_BY_ID, setBonusElement, allowedSpells } from './data/rules.js';

export const ENGINE_VERSION = 2;

// ---------- Lineup helpers (used by UI, bots and server) ----------

// Affinity: cards of the affinity element (normally the Tamer's) cost 1 less mana (minimum 1).
export function effectiveMana(card, affinity) {
  const el = typeof affinity === 'string' ? affinity : affinity?.element;
  if (el && card.element === el) return Math.max(1, card.mana - 1);
  return card.mana;
}

export function cardAllowedOn(card, battlefield) {
  if (battlefield === 'hush' && card.type === 'magic') return 'Hush Library: no magic monsters.';
  if (battlefield === 'treehouse' && card.mana > 4) return 'Treehouse: only cards of 4 mana or less.';
  return null;
}

// lineup: { monsters: [iid], spells: [spellId] }. pool: card instances ({ iid, card }).
// opts: { tamer, affinity, manaCap, battlefield, spellElement }
export function validateLineup(lineup, pool, opts) {
  const monsters = lineup.monsters || [];
  const spells = lineup.spells || [];
  const fail = (error, mana = 0) => ({ ok: false, error, mana });
  if (monsters.length < 1) return fail('Pick at least 1 monster.');
  if (monsters.length + spells.length > TUNING.MAX_LINEUP) return fail(`Only ${TUNING.MAX_LINEUP} slots (monsters + spells).`);
  let mana = 0;
  const seen = new Set();
  for (const iid of monsters) {
    if (seen.has(iid)) return fail('A card can only be used once.');
    seen.add(iid);
    const inst = pool.find((p) => p.iid === iid);
    if (!inst) return fail('You don’t own that card.');
    const why = cardAllowedOn(inst.card, opts.battlefield);
    if (why) return fail(`${inst.card.name}: ${why}`);
    mana += effectiveMana(inst.card, opts.affinity ?? opts.tamer);
  }
  const allowed = new Set(allowedSpells(opts.tamer, opts.spellElement).map((s) => s.id));
  const seenSpells = new Set();
  for (const id of spells) {
    if (!allowed.has(id)) return fail(`${SPELLS_BY_ID[id]?.name || id} isn’t in your spellbook.`);
    if (seenSpells.has(id)) return fail('Only 1 copy of each spell.');
    seenSpells.add(id);
    mana += SPELLS_BY_ID[id].mana;
  }
  if (mana > opts.manaCap) return fail(`Over the mana cap (${mana}/${opts.manaCap}).`, mana);
  return { ok: true, error: null, mana };
}

export function missChance(attacker, target) {
  if (attacker.type === 'magic') return 0;
  const gap = Math.max(0, target.speed - attacker.speed);
  return Math.min(TUNING.MAX_MISS, TUNING.BASE_MISS + TUNING.MISS_PER_SPEED * gap);
}

// ---------- Simulation ----------

export function simulate(teamA, teamB, { seed = 1, battlefield = 'sunny', snapshots = true } = {}) {
  const rng = makeRng(seed);
  const field = BATTLEFIELDS_BY_ID[battlefield] ? battlefield : 'sunny';
  const other = (s) => (s === 'A' ? 'B' : 'A');
  const inputs = { A: teamA, B: teamB };
  const units = { A: build(teamA, 'A'), B: build(teamB, 'B') };
  const all = () => [...units.A, ...units.B];
  const alive = (s) => units[s].filter((u) => u.alive);
  const log = [];
  const damage = { A: 0, B: 0 };
  const missBonus = { A: 0, B: 0 };      // extra miss chance on attacks made BY a side
  const endHeal = { A: 0, B: 0 };        // end-of-round healing for every ally
  const frontHeal = { A: 0, B: 0 };      // end-of-round healing for the front ally (Water Trio)
  const firsts = { A: {}, B: {} };
  const traps = {
    A: (teamA.spells || []).map((id) => ({ id, spell: SPELLS_BY_ID[id], armed: true })),
    B: (teamB.spells || []).map((id) => ({ id, spell: SPELLS_BY_ID[id], armed: true })),
  };
  let round = 0;
  let winner = null;
  let tiebreak = null;
  let deferEnd = false; // simultaneous damage (poison ticks, sudden death) resolves before checking the end

  function build(team, side) {
    return team.cards.map((card, i) => ({
      uid: `${side}${i}`, side, cardId: card.id, iid: card.iid, name: card.name, element: card.element,
      rarity: card.rarity, type: card.type, legendary: card.rarity === 'legendary',
      baseAttack: card.attack, baseSpeed: card.speed, armor: card.armor, health: card.health, maxHealth: card.health,
      alive: true, native: new Set(card.abilities || []), grants: [], mods: [],
      poisoned: false, stunned: false, flags: {},
    }));
  }

  // ----- ability and stat queries -----
  const has = (u, ab) => u.native.has(ab) || u.grants.some((g) => g.ability === ab && g.to >= round);
  const abilityList = (u) => [...new Set([...u.native, ...u.grants.filter((g) => g.to >= round).map((g) => g.ability)])];

  function stat(u, s) {
    const base = s === 'attack' ? u.baseAttack : u.baseSpeed;
    if (s === 'attack' && base <= 0) return 0;
    let v = base;
    for (const m of u.mods) if (m.stat === s && m.from <= round && round <= m.to) v += m.delta;
    if (s === 'attack' && u.type === 'melee' && alive(u.side).some((o) => o !== u && has(o, 'inspire'))) v += 1;
    if (u.flags.lastStand) v = Math.ceil(v * 1.5);
    return s === 'attack' ? Math.max(0, v) : Math.max(1, v);
  }

  const snap = (u) => ({
    uid: u.uid, name: u.name, cardId: u.cardId, side: u.side, type: u.type, element: u.element, rarity: u.rarity,
    attack: stat(u, 'attack'), speed: stat(u, 'speed'), armor: u.armor, health: u.health, maxHealth: u.maxHealth,
    alive: u.alive, poisoned: u.poisoned, stunned: u.stunned, abilities: abilityList(u),
  });

  function emit(event) {
    if (snapshots) event.units = all().map(snap);
    log.push(event);
  }

  // ----- effects (shared by Tamers, set bonuses, spells, Battlefields) -----
  function resolveTargets(side, eff, ctx = {}) {
    let list;
    switch (eff.target) {
      case 'allies': list = alive(side); break;
      case 'enemies': list = alive(other(side)); break;
      case 'front': list = alive(side).slice(0, 1); break;
      case 'back': list = alive(side).slice(-1); break;
      case 'enemyFront': list = alive(other(side)).slice(0, 1); break;
      case 'attacker': list = ctx.attacker?.alive ? [ctx.attacker] : []; break;
      case 'unit': list = ctx.unit?.alive ? [ctx.unit] : []; break;
      default: list = [];
    }
    const f = eff.filter || {};
    list = list.filter((u) => (!f.element || u.element === f.element) && (!f.type || u.type === f.type));
    return eff.count ? list.slice(0, eff.count) : list;
  }

  function grant(u, ability, to, source, quiet = false) {
    if (has(u, ability)) {
      if (!quiet) emit({ type: 'grantIgnored', round, source, unit: u.uid, name: u.name, ability });
      return;
    }
    u.grants.push({ ability, to });
    if (!quiet) emit({ type: 'grant', round, source, unit: u.uid, name: u.name, ability, to });
  }

  function applyEffects(side, effects, source, ctx = {}, quiet = false) {
    for (const eff of effects) {
      const to = eff.to === 'round' ? round : (eff.to ?? Infinity);
      for (const u of resolveTargets(side, eff, ctx)) {
        if (eff.grant) grant(u, eff.grant, to, source, quiet);
        if (eff.stat === 'attack' || eff.stat === 'speed') {
          if (eff.stat === 'attack' && u.baseAttack <= 0) continue;
          u.mods.push({ stat: eff.stat, delta: eff.delta, from: eff.from ?? round, to });
        }
        if (eff.stat === 'health') {
          u.maxHealth = Math.max(1, u.maxHealth + eff.delta);
          u.health = Math.max(1, Math.min(u.maxHealth, u.health + eff.delta));
        }
        if (eff.stat === 'armor') u.armor = Math.max(0, u.armor + eff.delta);
        if (eff.poison && !u.poisoned) u.poisoned = true;
        if (eff.stun) u.stunned = true;
        if (eff.heal) healUnit(u, eff.heal, source, true);
        if (eff.magicDamage) hurt(u, magicAmount(u, eff.magicDamage), { source, kind: 'magic', bySide: side });
      }
    }
    if (!quiet) emit({ type: 'effect', round, side, source });
  }

  function healUnit(u, amount, source, quiet = false) {
    if (!u.alive || u.health >= u.maxHealth) return 0;
    const before = u.health;
    u.health = Math.min(u.maxHealth, u.health + amount);
    if (!quiet) emit({ type: 'heal', round, source, unit: u.uid, name: u.name, amount: u.health - before });
    return u.health - before;
  }

  // ----- traps -----
  // Fires every armed trap of `side` with this trigger. Returns the specials that fired.
  function fireTraps(side, trigger, ctx = {}) {
    const fired = [];
    for (const t of traps[side]) {
      if (!t.armed || t.spell.trigger !== trigger) continue;
      if (trigger === 'roundStart' && t.spell.round !== round) continue;
      t.armed = false;
      emit({ type: 'trap', round, side, spell: t.id, name: t.spell.name, icon: t.spell.icon, unit: (ctx.unit ?? ctx.attacker)?.uid });
      if (t.spell.special) fired.push(t.spell.special);
      if (t.spell.effects) applyEffects(side, t.spell.effects, t.spell.name, ctx, true);
      if (snapshots) emit({ type: 'effect', round, side, source: t.spell.name });
    }
    return fired;
  }

  // ----- Tamer signatures -----
  function fireSignature(side, trigger) {
    const t = inputs[side].tamer;
    const sig = t?.signature;
    if (!sig || sig.trigger !== trigger) return;
    if (trigger === 'roundStart' && sig.round !== round) return;
    const times = field === 'idol' ? 2 : 1;
    for (let i = 0; i < times; i++) {
      emit({ type: 'signature', round, side, tamer: t.name, name: sig.name });
      applyEffects(side, sig.effects, sig.name, {}, false);
    }
  }

  // ----- damage, fainting -----
  function magicAmount(target, amount) {
    let a = amount;
    if (has(target, 'magicWard')) a = Math.max(1, a - 1);
    if (napping(target)) a = Math.max(1, a - 1);
    return a;
  }
  const napping = (u) => has(u, 'powerNap') && round % 2 === 1;

  // Deals damage straight to health (poison, thorns, sudden death, magic effects).
  function hurt(u, amount, { source, kind = 'raw', bySide = null } = {}) {
    if (!u.alive || amount <= 0) return;
    u.health -= amount;
    if (bySide) damage[bySide] += amount;
    emit({ type: 'hurt', round, source, kind, unit: u.uid, name: u.name, amount, health: u.health });
    afterDamage(u);
  }

  function afterDamage(u) {
    if (u.health <= 0) { onZero(u); return; }
    if (!u.flags.belowHalf && u.health < u.maxHealth / 2) {
      u.flags.belowHalf = true;
      if (has(u, 'honeyBreak')) {
        healUnit(u, 5, 'Honey Break', true);
        u.mods.push({ stat: 'attack', delta: 2, from: round, to: Infinity });
        emit({ type: 'unique', round, unit: u.uid, name: u.name, ability: 'honeyBreak', text: 'HONEY RAGE! Heals 5 and gets +2 attack!' });
      }
      fireTraps(u.side, 'allyBelowHalf', { unit: u });
    }
  }

  function onZero(u) {
    if (!u.alive || u.health > 0) return;
    if (fireTraps(u.side, 'allyWouldFaint', { unit: u }).includes('survive')) {
      u.health = 1;
      emit({ type: 'survive', round, unit: u.uid, name: u.name });
      return;
    }
    if (has(u, 'phoenixRebirth') && !u.flags.reborn) {
      u.flags.reborn = true;
      u.poisoned = false;
      u.health = Math.ceil(u.maxHealth / 2);
      emit({ type: 'unique', round, unit: u.uid, name: u.name, ability: 'phoenixRebirth', text: 'rises from the ashes!' });
      return;
    }
    u.alive = false;
    emit({ type: 'faint', round, unit: u.uid, name: u.name, side: u.side });
    if (!firsts[u.side].faint) {
      firsts[u.side].faint = true;
      fireSignature(u.side, 'firstAllyFaint');
      fireTraps(u.side, 'firstAllyFaint', { unit: u });
      fireTraps(other(u.side), 'firstEnemyFaint', { unit: u });
    }
    const left = alive(u.side);
    if (left.length === 1 && has(left[0], 'lastStand') && !left[0].flags.lastStand) {
      const ls = left[0];
      ls.flags.lastStand = true;
      ls.armor = Math.ceil(ls.armor * 1.5);
      ls.maxHealth = Math.ceil(ls.maxHealth * 1.5);
      ls.health = Math.ceil(ls.health * 1.5);
      emit({ type: 'unique', round, unit: ls.uid, name: ls.name, ability: 'lastStand', text: 'makes a Last Stand! +50% to all stats!' });
    }
    checkEnd();
  }

  function checkEnd() {
    if (winner) return true;
    if (deferEnd) return false;
    const aDown = alive('A').length === 0;
    const bDown = alive('B').length === 0;
    if (!aDown && !bDown) return false;
    if (aDown && bDown) {
      if (damage.A !== damage.B) { winner = damage.A > damage.B ? 'A' : 'B'; tiebreak = 'damage'; }
      else { winner = rng.next() < 0.5 ? 'A' : 'B'; tiebreak = 'coin'; }
    } else winner = aDown ? 'B' : 'A';
    return true;
  }

  // Physical (melee/ranged) hit on `target`. Returns { armorDamage, healthDamage }.
  function physicalHit(target, amount, piercing) {
    let a = amount;
    if (has(target, 'shield')) a = Math.max(1, Math.floor(a / 2));
    if (napping(target)) a = Math.max(1, a - 1);
    let armorDamage = 0;
    let healthDamage = 0;
    if (target.armor > 0) {
      armorDamage = Math.min(a, target.armor);
      target.armor -= armorDamage;
      if (piercing) healthDamage = a - armorDamage;
    } else healthDamage = a;
    target.health -= healthDamage;
    return { armorDamage, healthDamage };
  }

  // ----- one monster's turn -----
  function canAttackFrom(u, pos) {
    if (u.type === 'magic') return true;
    if (u.type === 'ranged') return pos > 0;
    return pos === 0 || (pos === 1 && has(u, 'reach')) || has(u, 'sneak') || field === 'cave';
  }

  function pickTarget(u) {
    const enemies = alive(other(u.side));
    const taunt = enemies.find((e) => has(e, 'taunt'));
    if (taunt) return taunt;
    if (u.type === 'melee' && has(u, 'sneak')) return enemies[enemies.length - 1];
    if (u.type !== 'melee' && has(u, 'snipe')) {
      return enemies.reduce((best, e) => (e.health < best.health ? e : best), enemies[0]);
    }
    return enemies[0];
  }

  function takeTurn(u) {
    if (u.stunned) { u.stunned = false; emit({ type: 'stunned', round, unit: u.uid, name: u.name }); return; }
    if (u.legendary && !u.flags.acted) {
      u.flags.acted = true;
      fireTraps(other(u.side), 'enemyLegendaryActs', { attacker: u });
      if (!u.alive) return;
    }
    if (napping(u)) {
      healUnit(u, 3, 'Power Nap', true);
      emit({ type: 'nap', round, unit: u.uid, name: u.name });
      return;
    }
    const pos = alive(u.side).indexOf(u);
    if (stat(u, 'attack') > 0 && canAttackFrom(u, pos)) attack(u);
    if (!winner && u.alive && has(u, 'heal')) {
      const hurtAllies = alive(u.side).filter((a) => a.health < a.maxHealth);
      if (hurtAllies.length) {
        const target = hurtAllies.reduce((b, a) => (a.maxHealth - a.health > b.maxHealth - b.health ? a : b));
        healUnit(target, TUNING.HEAL_AMOUNT, u.name);
      }
    }
  }

  function attack(u) {
    const def = other(u.side);
    const target = pickTarget(u);
    if (!target) return;
    const kind = u.type;
    const base = { round, kind, attacker: u.uid, attackerName: u.name, target: target.uid, targetName: target.name };

    if (fireTraps(def, 'enemyAttack', { attacker: u }).includes('forceMiss')) {
      emit({ ...base, type: 'miss', reason: 'Vanishing Veil' });
      return;
    }
    if (kind === 'melee') { fireTraps(def, 'enemyMelee', { attacker: u }); if (!u.alive || winner) return; }
    const reflect = kind === 'magic' && fireTraps(def, 'enemyMagic', { attacker: u }).includes('reflect');

    if (kind !== 'magic') {
      let chance = missChance({ type: kind, speed: stat(u, 'speed') }, { speed: stat(target, 'speed') });
      if (kind === 'ranged' && TUNING.RANGED_STEADY_AIM) chance = TUNING.BASE_MISS;
      if (has(target, 'flying')) chance += TUNING.FLYING_DODGE;
      if (field === 'misty') chance += TUNING.MISTY_MISS;
      chance = Math.min(TUNING.MAX_MISS, chance + missBonus[u.side]);
      if (rng.next() < chance) { emit({ ...base, type: 'miss', reason: has(target, 'flying') ? 'dodge' : null }); return; }
    }

    const amount = stat(u, 'attack');
    if (reflect) {
      const dmg = magicAmount(u, amount);
      u.health -= dmg;
      damage[def] += dmg;
      emit({ ...base, type: 'attack', reflected: true, armorDamage: 0, healthDamage: dmg, amount: dmg });
      afterDamage(u);
      return;
    }

    let res;
    if (kind === 'magic') {
      const dmg = magicAmount(target, amount);
      target.health -= dmg;
      res = { armorDamage: 0, healthDamage: dmg };
    } else res = physicalHit(target, amount, has(u, 'piercing'));
    damage[u.side] += res.armorDamage + res.healthDamage;
    emit({ ...base, type: 'attack', amount, ...res });
    fireTraps(def, 'allyHit', { unit: target });
    afterDamage(target);
    if (winner) return;

    if (target.alive && has(u, 'poison') && !target.poisoned) {
      target.poisoned = true;
      emit({ type: 'poisoned', round, unit: target.uid, name: target.name, by: u.name });
    }
    if (target.alive && has(u, 'stun') && rng.next() < TUNING.STUN_CHANCE) {
      target.stunned = true;
      emit({ type: 'stun', round, unit: target.uid, name: target.name, by: u.name });
    }
    if (kind === 'melee' && u.alive) {
      if (has(target, 'thorns')) hurt(u, 1, { source: `${target.name}’s Thorns`, kind: 'thorns', bySide: def });
      if (!winner && u.alive && target.alive && has(target, 'retaliate') && stat(target, 'attack') > 0
          && rng.next() < TUNING.RETALIATE_CHANCE) {
        const r = physicalHit(u, stat(target, 'attack'), false);
        damage[def] += r.armorDamage + r.healthDamage;
        emit({ type: 'retaliate', round, attacker: target.uid, attackerName: target.name, target: u.uid, targetName: u.name, ...r });
        afterDamage(u);
      }
    }
  }

  // ---------- Battle start (order: Battlefield → set bonus → Tamer → legendaries → signatures) ----------
  emit({ type: 'begin', battlefield: field, tamers: { A: teamA.tamer?.name, B: teamB.tamer?.name } });

  const fieldEffects = {
    hailstorm: [{ target: 'allies', stat: 'armor', delta: 2 }],
    heatwave: [{ target: 'allies', stat: 'health', delta: -2 }],
  };
  for (const s of ['A', 'B']) {
    if (fieldEffects[field]) applyEffects(s, fieldEffects[field], BATTLEFIELDS_BY_ID[field].name, {}, true);
    if (field === 'festival') {
      for (const u of units[s].filter((x) => x.rarity === 'common')) {
        if (u.baseAttack > 0) u.mods.push({ stat: 'attack', delta: 1, from: 0, to: Infinity });
        u.mods.push({ stat: 'speed', delta: 1, from: 0, to: Infinity });
        u.armor += 1; u.health += 1; u.maxHealth += 1;
      }
    }
    if (field === 'picnic' && units[s].length === TUNING.MAX_LINEUP) {
      applyEffects(s, [{ target: 'allies', stat: 'attack', delta: 1 }], 'Picnic Party', {}, true);
    }
  }
  if (field !== 'sunny') emit({ type: 'battlefield', battlefield: field, name: BATTLEFIELDS_BY_ID[field].name });

  for (const s of ['A', 'B']) {
    const el = setBonusElement(inputs[s].cards, field === 'rainbow' ? 2 : 3);
    if (!el) continue;
    const bonus = SET_BONUSES[el];
    applyEffects(s, bonus.effects, bonus.name, {}, true);
    endHeal[s] += bonus.endOfRoundHeal || 0;
    frontHeal[s] += bonus.frontHeal || 0;
    emit({ type: 'setBonus', side: s, element: el, name: bonus.name, text: bonus.text });
  }

  for (const s of ['A', 'B']) {
    const t = inputs[s].tamer;
    if (!t) continue;
    applyEffects(s, (t.passives || []).filter((p) => !p.aura), `${t.name}’s passive`, {}, true);
  }

  for (const u of all()) {
    if (u.native.has('mixMatch')) {
      const mates = units[u.side];
      const i = mates.indexOf(u);
      for (const n of [mates[i - 1], mates[i + 1]]) {
        const ab = n && [...n.native].find((a) => SHARED_ABILITIES.includes(a) && !has(u, a));
        if (ab) grant(u, ab, Infinity, 'Mix & Match');
      }
    }
    if (u.native.has('inkCloud')) {
      applyEffects(u.side, [{ target: 'enemies', stat: 'speed', delta: -1 }], 'Ink Cloud', {}, true);
      missBonus[other(u.side)] += TUNING.INK_CLOUD_MISS;
      emit({ type: 'unique', round, unit: u.uid, name: u.name, ability: 'inkCloud', text: 'sprays an Ink Cloud! Enemies −1 speed and miss more.' });
    }
  }
  emit({ type: 'start' });
  for (const s of ['A', 'B']) fireSignature(s, 'start');

  // ---------- Rounds ----------
  while (!checkEnd() && round < TUNING.HARD_ROUND_LIMIT) {
    round++;
    emit({ type: 'round', round });

    for (const s of ['A', 'B']) {
      for (const p of inputs[s].tamer?.passives || []) if (p.aura) applyEffects(s, [{ ...p, to: 'round' }], 'aura', {}, true);
      fireSignature(s, 'roundStart');
      fireTraps(s, 'roundStart');
    }
    if (round === 3) {
      for (const u of all().filter((x) => x.alive && has(x, 'fullMoon'))) {
        u.mods.push({ stat: 'attack', delta: 3, from: 3, to: Infinity }, { stat: 'speed', delta: 2, from: 3, to: Infinity });
        emit({ type: 'unique', round, unit: u.uid, name: u.name, ability: 'fullMoon', text: 'transforms under the Full Moon! +3 attack, +2 speed!' });
      }
    }
    deferEnd = true;
    for (const u of all().filter((x) => x.alive && x.poisoned)) hurt(u, 1, { source: 'Poison', kind: 'poison' });
    deferEnd = false;
    if (checkEnd()) break;

    const dir = field === 'swamp' ? -1 : 1;
    const order = all().filter((u) => u.alive)
      .map((u) => ({ u, tie: rng.next() }))
      .sort((x, y) => dir * (stat(y.u, 'speed') - stat(x.u, 'speed'))
        || (RARITY_RANK[y.u.rarity] - RARITY_RANK[x.u.rarity]) || (x.tie - y.tie))
      .map((x) => x.u);
    emit({ type: 'order', round, order: order.map((u) => u.uid) });      // for the attack order bar; the log text skips both

    for (const u of order) {
      if (winner) break;
      if (!u.alive) continue;
      emit({ type: 'turn', round, unit: u.uid });
      takeTurn(u);
    }
    if (winner) break;

    for (const s of ['A', 'B']) {
      const amount = (field === 'onsen' ? 1 : 0) + endHeal[s];
      if (amount) for (const u of alive(s)) healUnit(u, amount, field === 'onsen' ? 'Onsen Valley' : 'set bonus', true);
      if (frontHeal[s] && alive(s)[0]) healUnit(alive(s)[0], frontHeal[s], 'Water Trio', true);
    }
    if (round > TUNING.SUDDEN_DEATH_AFTER_ROUND) {
      emit({ type: 'sudden', round });
      deferEnd = true;
      for (const u of all().filter((x) => x.alive)) hurt(u, 1, { source: 'Sudden death', kind: 'sudden' });
      deferEnd = false;
      checkEnd();
    }
  }

  if (!winner) { winner = damage.A >= damage.B ? 'A' : 'B'; tiebreak = 'limit'; }
  const fizzled = [];
  for (const s of ['A', 'B']) for (const t of traps[s]) if (t.armed) fizzled.push({ side: s, spell: t.id });
  emit({ type: 'end', round, winner, tiebreak, damage: { ...damage }, fizzled });
  const trapsFired = { A: traps.A.filter((t) => !t.armed).map((t) => t.id), B: traps.B.filter((t) => !t.armed).map((t) => t.id) };
  return { winner, rounds: round, tiebreak, log, damage, fizzled, trapsFired, engineVersion: ENGINE_VERSION };
}

export { ABILITIES };
