// One online room: 4 seats, the authoritative game state, phase timers, bots and reconnects.
// Phases: LOBBY → TAMER_PICK → BRACKET → DRAFT (×6) → AFTER_DRAFT → SEMI_LINEUP → SEMI_BATTLE
//         → SPOILS → FINAL_LINEUP → FINAL_BATTLE → DONE.
// Each phase has a set of seats we are waiting on ("pending"). Bots and bot-controlled seats act
// as soon as a phase starts; humans act by message; when the timer runs out, the rest get defaults.
import crypto from 'node:crypto';
import { makeRng, randomSeed } from '../src/shared/rng.js';
import { TUNING, TIMERS, RARITY_RANK } from '../src/shared/tuning.js';
import { CARDS_BY_ID, ELEMENT_ORDER } from '../src/shared/data/cards.js';
import { SPELLS_BY_ID } from '../src/shared/data/rules.js';
import { applyPicks, tinkerNow, pickpocketNow, darkPactNow } from '../src/shared/draft.js';
import { validateLineup } from '../src/shared/engine.js';
import {
  createGame, startDraft, poolOf, poolCards, playMatch, rollConditions, lineupOptions, botLineupFor,
  afterDraftPerk, spoilsOffer, takeSpoils, teamOf, botPick, BOT_NAMES,
} from '../src/shared/game.js';
import { botDraftChoice, botSpoilsPick } from '../src/shared/bots.js';

export const realClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (t) => clearTimeout(t),
};

const AFTER_DRAFT_PERKS = ['forge', 'heavyLifter', 'tidePool', 'versatile'];
const PHASE_LABEL = {
  LOBBY: 'Lobby', TAMER_PICK: 'Tamer pick', BRACKET: 'Bracket reveal', DRAFT: 'Draft', AFTER_DRAFT: 'After-draft perks',
  SEMI_LINEUP: 'Semifinal lineups', SEMI_BATTLE: 'Semifinals', SPOILS: 'Spoils of Victory',
  FINAL_LINEUP: 'Final lineups', FINAL_BATTLE: 'Final', DONE: 'Champion!',
};
export { PHASE_LABEL };


const isInt = (n) => Number.isInteger(n) && n >= 0 && n < 100;
const cardName = (inst) => CARDS_BY_ID[inst.id].name;
function bestRarityIndex(list) {
  let best = 0;
  list.forEach((c, k) => { if (RARITY_RANK[CARDS_BY_ID[c.id].rarity] > RARITY_RANK[CARDS_BY_ID[list[best].id].rarity]) best = k; });
  return best;
}

export class Room {
  constructor({ code, clock = realClock, timerScale = 1, seed = randomSeed(), send = () => {}, onEmpty = () => {} }) {
    this.code = code;
    this.clock = clock;
    this.timerScale = timerScale;
    this.seed = seed;
    this.send = send;           // (conn, message) — the server owns the sockets
    this.onEmpty = onEmpty;
    this.seats = [];            // { name, token, human, connected, botControl, ready, conn, takeover }
    this.host = 0;
    this.phase = 'LOBBY';
    this.phaseSince = clock.now();
    this.pending = new Set();
    this.deadline = null;
    this.timer = null;
    this.game = null;
    this.games = 0;
  }

  // ---------- seats ----------

  addHuman(name) {
    if (this.phase !== 'LOBBY') return { error: 'That game has already started.' };
    if (this.seats.length >= TUNING.PLAYERS) return { error: 'That room is full.' };
    let unique = name;
    for (let n = 2; this.seats.some((s) => s.name === unique); n++) unique = `${name} ${n}`;
    const seat = { name: unique, token: crypto.randomBytes(16).toString('hex'), human: true, connected: false, botControl: false, ready: false, conn: null, takeover: null };
    this.seats.push(seat);
    return { seat };
  }

  seatByToken(token) {
    return typeof token === 'string' ? this.seats.find((s) => s.human && s.token === token) || null : null;
  }

  attach(seat, conn) {
    if (seat.conn && seat.conn !== conn) this.send(seat.conn, { type: 'error', message: 'You joined from another tab.' });
    seat.conn = conn;
    seat.connected = true;
    if (seat.takeover) { this.clock.clearTimeout(seat.takeover); seat.takeover = null; }
    seat.botControl = false;
    // Someone is here again, so seats that were kept in an empty lobby now have a limited time to come back.
    if (this.phase === 'LOBBY') for (const s of this.seats) if (!s.connected && !s.takeover) this.holdSeat(s);
    this.broadcast();
  }

  // The player pressed Leave: in the lobby the seat is free at once.
  leave(seat, conn) {
    if (seat.conn !== conn) return;
    if (this.phase === 'LOBBY') this.removeSeat(seat);
    this.detach(seat, conn);
  }

  // The connection dropped (a reload, a phone switching apps): the seat is kept for a while.
  detach(seat, conn) {
    if (seat.conn !== conn) return;
    seat.conn = null;
    seat.connected = false;
    if (this.phase === 'LOBBY') {
      if (this.seats.includes(seat)) this.holdSeat(seat);
    } else if (this.phase !== 'DONE') {
      seat.takeover = this.clock.setTimeout(() => this.takeOver(seat), TIMERS.BOT_TAKEOVER * this.timerScale);
    }
    if (!this.seats.some((s) => s.human && s.connected)) this.onEmpty(this);
    this.broadcast();
  }

  // Frees a lobby seat if its player isn't back in time. While nobody is connected no one is waiting for
  // the seat, so it stays until the empty room closes.
  holdSeat(seat) {
    seat.takeover = this.clock.setTimeout(() => {
      seat.takeover = null;
      if (seat.connected || this.phase !== 'LOBBY' || !this.seats.some((s) => s.connected)) return;
      this.removeSeat(seat);
      this.broadcast();
    }, TIMERS.LOBBY_SEAT * this.timerScale);
  }

  removeSeat(seat) {
    const i = this.seats.indexOf(seat);
    if (i < 0) return;
    this.seats.splice(i, 1);
    if (this.host === i) this.host = Math.max(0, this.seats.findIndex((s) => s.connected));
    else if (i < this.host) this.host--;
  }

  takeOver(seat) {
    seat.takeover = null;
    if (seat.connected) return;
    seat.botControl = true;
    const i = this.seats.indexOf(seat);
    if (this.pending.has(i)) {
      this.H().bot(i);
      this.pending.delete(i);
      this.checkAdvance();
    }
    this.broadcast();
  }

  // Has a player who last did something at `lastActive` been away too long? Only where nothing else moves the
  // room along: the lobby and the results page. Time spent in the phase before this one doesn't count.
  isIdle(lastActive) {
    const limit = { LOBBY: TIMERS.IDLE_LOBBY, DONE: TIMERS.IDLE_DONE }[this.phase];
    return !!limit && this.clock.now() - Math.max(lastActive, this.phaseSince) >= limit * this.timerScale;
  }

  isAuto(i) { const s = this.seats[i]; return !s.human || s.botControl; }

  // ---------- phases ----------

  H() { return this.handlers[this.phase]; }

  setPhase(phase) {
    this.phase = phase;
    this.phaseSince = this.clock.now();
    if (this.timer) { this.clock.clearTimeout(this.timer); this.timer = null; }
    const h = this.H();
    this.pending = new Set(h.enter ? h.enter() : []);
    const ms = typeof h.ms === 'function' ? h.ms() : h.ms;
    this.deadline = ms ? this.clock.now() + ms * this.timerScale : null;
    if (ms) this.timer = this.clock.setTimeout(() => this.onTimeout(), ms * this.timerScale);
    for (const i of [...this.pending]) {
      if (this.isAuto(i)) { h.bot(i); this.pending.delete(i); }
    }
  }

  checkAdvance() {
    let guard = 0;
    while (this.pending.size === 0 && this.H().next && guard++ < 50) this.setPhase(this.H().next());
  }

  onTimeout() {
    this.timer = null;
    const h = this.H();
    for (const i of [...this.pending]) (h.timeout || h.bot)(i);
    this.pending.clear();
    this.checkAdvance();
    this.broadcast();
  }

  get handlers() {
    const g = this.game;
    const players = () => g.players.map((p) => p.id);
    const humansActing = () => this.seats.map((s, i) => i).filter((i) => this.seats[i].human);
    return {
      LOBBY: {},
      TAMER_PICK: {
        ms: TIMERS.TAMER,
        enter: players,
        bot: (i) => { botPick(g, g.players[i]); },
        timeout: (i) => { g.players[i].tamer = g.rng.pick(g.players[i].dealt); },
        next: () => {
          startDraft(g);
          for (const e of g.draft.events) if (e.perk === 'hoard') this.news(`${g.players[e.player].name}’s Hoard upgraded a common in their pack!`);
          return 'BRACKET';
        },
      },
      BRACKET: {
        ms: TIMERS.BRACKET,
        enter: humansActing,
        bot: () => {},
        next: () => 'DRAFT',
      },
      DRAFT: {
        ms: () => Math.max(TIMERS.PICK_MIN, TIMERS.PICK_BASE - TIMERS.PICK_STEP * g.draft.pickNo),
        enter: () => { this.choices = {}; this.peeked = new Set(); this.eventCount = g.draft.events.length; return players(); },
        bot: (i) => { this.choices[i] = botDraftChoice(g.draft, i, g.players[i].tamer); },
        timeout: (i) => { this.choices[i] = { index: bestRarityIndex(g.draft.packs[i]) }; }, // highest rarity, per SPEC
        next: () => {
          const before = g.draft.events.length;
          applyPicks(g.draft, players().map((i) => this.choices[i]), g.rng);
          for (const e of g.draft.events.slice(before)) {
            if (['intimidate', 'poisonedGift', 'encore', 'keenEye'].includes(e.perk)) this.news(`${g.players[e.player].name} used ${e.text.split(':')[0]}!`);
          }
          return g.draft.done ? 'AFTER_DRAFT' : 'DRAFT';
        },
      },
      AFTER_DRAFT: {
        ms: TIMERS.AFTER_DRAFT,
        enter: () => players().filter((i) => AFTER_DRAFT_PERKS.includes(g.players[i].tamer.perk.id) && !g.draft.perkUsed[i]),
        bot: (i) => {
          const r = afterDraftPerk(g, i);
          if (r.gained || r.forged || r.affinity) this.news(`${g.players[i].name} used ${g.players[i].tamer.perk.name}.`);
        },
        timeout: (i) => { if (!g.draft.perkUsed[i]) this.H().bot(i); },
        next: () => {
          g.bracket.semis.forEach((pair, k) => rollConditions(g, `semi${k}`, pair));
          return 'SEMI_LINEUP';
        },
      },
      SEMI_LINEUP: {
        ms: TIMERS.LINEUP,
        enter: () => { this.lineups = {}; return players(); },
        bot: (i) => { this.lineups[i] = botLineupFor(g, i, g.conditions[this.matchKeyOf(i)]); },
        next: () => {
          g.bracket.semis.forEach(([a, b], k) => {
            const r = playMatch(g, a, b, { [a]: this.lineups[a], [b]: this.lineups[b] }, 'semi', `semi${k}`, { snapshots: false });
            g.bracket.semiWinners[k] = r.winnerId;
            this.publish(r);
          });
          return 'SEMI_BATTLE';
        },
      },
      SEMI_BATTLE: {
        ms: TIMERS.BATTLE_WATCH,
        enter: humansActing,
        bot: () => {},
        next: () => {
          this.offers = {};
          for (const r of g.results.filter((x) => x.stage === 'semi')) {
            this.offers[r.winnerId] = { offer: spoilsOffer(g, r.loserId), loserId: r.loserId };
          }
          return 'SPOILS';
        },
      },
      SPOILS: {
        ms: TIMERS.SPOILS,
        enter: () => g.bracket.semiWinners.slice(),
        bot: (i) => this.applySpoils(i, botSpoilsPick(this.offers[i].offer, g.players[i].tamer)),
        timeout: (i) => this.applySpoils(i, bestRarityIndex(this.offers[i].offer)),
        next: () => { rollConditions(g, 'final', g.bracket.semiWinners); return 'FINAL_LINEUP'; },
      },
      FINAL_LINEUP: {
        ms: TIMERS.LINEUP,
        enter: () => { this.lineups = {}; return g.bracket.semiWinners.slice(); },
        bot: (i) => { this.lineups[i] = botLineupFor(g, i, g.conditions.final); },
        next: () => {
          const [a, b] = g.bracket.semiWinners;
          const r = playMatch(g, a, b, { [a]: this.lineups[a], [b]: this.lineups[b] }, 'final', 'final', { snapshots: false });
          g.bracket.champion = r.winnerId;
          this.publish(r);
          return 'FINAL_BATTLE';
        },
      },
      FINAL_BATTLE: {
        ms: TIMERS.BATTLE_WATCH,
        enter: humansActing,
        bot: () => {},
        next: () => 'DONE',
      },
      DONE: {},
    };
  }

  matchKeyOf(i) {
    if (this.phase === 'FINAL_LINEUP') return 'final';
    return `semi${this.game.bracket.semis.findIndex((p) => p.includes(i))}`;
  }

  // Battle records go to every player once played (lineups are revealed by the battle itself).
  // Clients re-run the deterministic engine from these inputs to replay the battle.
  publish(r) {
    const g = this.game;
    const team = (id) => {
      const t = teamOf(g, id, r.lineups[id]);
      return { name: t.name, tamerId: t.tamer.id, cards: t.cards, spells: t.spells };
    };
    r.public = {
      stage: r.stage, key: r.key, a: r.a, b: r.b, cond: r.cond, seed: r.seed, winnerId: r.winnerId, loserId: r.loserId,
      rounds: r.result.rounds, spells: { [r.a]: r.lineups[r.a].spells, [r.b]: r.lineups[r.b].spells },
      teams: { A: team(r.a), B: team(r.b) },
    };
  }

  applySpoils(i, index) {
    const o = this.offers[i];
    const copy = takeSpoils(this.game, i, o.loserId, o.offer, index);
    this.news(`${this.game.players[i].name} took a copy of ${cardName(copy)} from ${this.game.players[o.loserId].name} as Spoils!`);
  }

  // ---------- messages ----------

  // Returns an error string for the sender, or nothing.
  handle(seat, msg) {
    const i = this.seats.indexOf(seat);
    if (i < 0) return 'You are not in this room.';
    const err = this.dispatch(i, msg);
    this.broadcast();
    return err;
  }

  dispatch(i, msg) {
    const seat = this.seats[i];
    const g = this.game;
    const waiting = this.pending.has(i);
    const done = () => { this.pending.delete(i); this.checkAdvance(); };
    switch (msg.type) {
      case 'ready':
        if (this.phase !== 'LOBBY') return 'Not in the lobby.';
        seat.ready = !!msg.ready;
        return;
      case 'start': {
        if (this.phase !== 'LOBBY') return 'Already started.';
        if (i !== this.host) return 'Only the host can start.';
        const notReady = this.seats.filter((s, k) => k !== this.host && s.human && !(s.ready && s.connected));
        if (notReady.length) return `Waiting for ${notReady.map((s) => s.name).join(', ')} to be ready.`;
        this.startGame();
        return;
      }
      case 'rematch':
        if (this.phase !== 'DONE') return 'The game isn’t over yet.';
        if (i !== this.host) return 'Only the host can start a rematch.';
        this.toLobby();
        return;
      case 'continue':
        if (!['BRACKET', 'SEMI_BATTLE', 'FINAL_BATTLE'].includes(this.phase) || !waiting) return;
        done();
        return;
      case 'pickTamer': {
        if (this.phase !== 'TAMER_PICK' || !waiting) return 'Not your turn to pick a Tamer.';
        const t = g.players[i].dealt[msg.index];
        if (!isInt(msg.index) || !t) return 'Pick one of your 3 Tamers.';
        g.players[i].tamer = t;
        done();
        return;
      }
      case 'draftPick': {
        if (this.phase !== 'DRAFT' || !waiting) return 'Not your turn to pick.';
        const choice = this.cleanChoice(i, msg.choice);
        if (typeof choice === 'string') return choice;
        this.choices[i] = choice;
        done();
        return;
      }
      case 'perkNow': {
        if (this.phase !== 'DRAFT' || !waiting) return 'You can only use that before picking.';
        try {
          if (msg.perk === 'tinker') tinkerNow(g.draft, i, g.rng);
          else if (msg.perk === 'darkPact') this.send(seat.conn, { type: 'peek', pack: darkPactNow(g.draft, i), pickNo: g.draft.pickNo });
          else if (msg.perk === 'pickpocket') {
            if (typeof msg.give !== 'string' || !isInt(msg.take)) return 'Bad Pickpocket swap.';
            pickpocketNow(g.draft, i, msg.give, msg.take);
          } else return 'Unknown perk.';
        } catch (e) { return e.message; }
        return;
      }
      case 'afterPerk': {
        if (this.phase !== 'AFTER_DRAFT' || !waiting) return 'No after-draft perk to use now.';
        const d = msg.decision || {};
        if (d.done || g.draft.perkUsed[i]) { done(); return; }
        const perk = g.players[i].tamer.perk.id;
        const pool = poolOf(g, i);
        try {
          if (perk === 'forge') {
            const inst = pool.find((x) => x.iid === d.forge);
            if (!inst) return 'Pick one of your commons.';
            afterDraftPerk(g, i, { forge: d.forge });
            this.news(`🔨 ${cardName(inst)} got +1 attack and +1 health!`, i);
          } else if (perk === 'tidePool') {
            const inst = pool.find((x) => x.iid === d.tidePool);
            if (!inst) return 'Pick one of your cards.';
            const { gained } = afterDraftPerk(g, i, { tidePool: d.tidePool });
            this.news(`🌊 ${cardName(inst)} washed away… ${gained ? cardName(gained) : 'nothing'} washed in!`, i);
          } else if (perk === 'heavyLifter') {
            const { gained } = afterDraftPerk(g, i, {});
            this.news(`💪 You lifted ${gained ? cardName(gained) : 'nothing (the reserve is empty)'}!`, i);
          } else if (perk === 'versatile') {
            if (!ELEMENT_ORDER.includes(d.affinity)) return 'Pick an element.';
            afterDraftPerk(g, i, { affinity: d.affinity });
            this.news(`Your affinity is now ${d.affinity}: those cards cost 1 less mana.`, i);
          } else return 'Your perk has no after-draft step.';
        } catch (e) { return e.message; }
        return; // stays pending until the player presses Continue ({ done: true })
      }
      case 'submitLineup': {
        if (!['SEMI_LINEUP', 'FINAL_LINEUP'].includes(this.phase) || !waiting) return 'No lineup needed from you now.';
        const l = msg.lineup || {};
        if (!Array.isArray(l.monsters) || !Array.isArray(l.spells ?? []) || l.monsters.length > TUNING.MAX_LINEUP) return 'Bad lineup.';
        const lineup = {
          monsters: l.monsters.map(String),
          spells: (l.spells || []).map(String).filter((s) => SPELLS_BY_ID[s]),
          spellElement: ELEMENT_ORDER.includes(l.spellElement) ? l.spellElement : null,
        };
        if (lineup.spells.length !== (l.spells || []).length) return 'Unknown spell.';
        const cond = g.conditions[this.matchKeyOf(i)];
        const check = validateLineup(lineup, poolCards(g, i), lineupOptions(g, i, cond, lineup.spellElement));
        if (!check.ok) return check.error;
        this.lineups[i] = lineup;
        done();
        return;
      }
      case 'takeSpoils': {
        if (this.phase !== 'SPOILS' || !waiting) return 'No Spoils to take now.';
        if (!isInt(msg.index) || !this.offers[i].offer[msg.index]) return 'Pick one of the 3 cards.';
        this.applySpoils(i, msg.index);
        done();
        return;
      }
      default:
        return 'Unknown message.';
    }
  }

  // Validates a draft choice by trying it on a copy of the draft, so a bad choice can never
  // break the real draft when the round resolves.
  cleanChoice(i, raw) {
    if (!raw || typeof raw !== 'object') return 'Bad pick.';
    const c = {};
    for (const k of ['index', 'bonusIndex', 'encoreIndex', 'intimidate', 'gift']) {
      if (raw[k] == null) continue;
      if (!isInt(raw[k])) return 'Bad pick.';
      c[k] = raw[k];
    }
    if (c.index == null && c.bonusIndex == null) return 'Pick a card.';
    try {
      const copy = structuredClone(this.game.draft);
      const choices = this.game.players.map((p, k) => (k === i ? c : { index: 0 }));
      copy.perkUsed = copy.perkUsed.map((u, k) => (k === i ? u : true)); // others' perks don't matter here
      applyPicks(copy, choices, makeRng(1));
    } catch (e) { return e.message; }
    return c;
  }

  // ---------- game lifecycle ----------

  startGame() {
    while (this.seats.length < TUNING.PLAYERS) {
      const name = BOT_NAMES.find((n) => !this.seats.some((s) => s.name === n)) || `Bot ${this.seats.length}`;
      this.seats.push({ name, token: null, human: false, connected: true, botControl: false, ready: true, conn: null, takeover: null });
    }
    const g = createGame(this.seed + this.games++, 'x', 0);
    g.players.forEach((p, k) => { p.name = this.seats[k].name; p.isBot = !this.seats[k].human; });
    this.game = g;
    this.setPhase('TAMER_PICK');
    this.checkAdvance();
  }

  toLobby() {
    if (this.timer) this.clock.clearTimeout(this.timer);
    this.seats = this.seats.filter((s) => s.human && s.connected);
    this.seats.forEach((s) => { s.ready = false; s.botControl = false; });
    this.host = 0;
    this.game = null;
    this.phase = 'LOBBY';
    this.phaseSince = this.clock.now();
    this.pending = new Set();
    this.deadline = null;
  }

  // ---------- output ----------

  news(text, to = null) {
    const targets = to == null ? this.seats : [this.seats[to]];
    for (const s of targets) if (s.conn) this.send(s.conn, { type: 'news', text });
  }

  broadcast() {
    this.seats.forEach((s, i) => { if (s.conn) this.send(s.conn, { type: 'state', view: this.viewFor(i) }); });
  }

  // What seat i is allowed to see. Other players' packs, picks, dealt Tamers, lineups and
  // spoils offers are never included; battle inputs are shared once the battle is played.
  viewFor(i) {
    const g = this.game;
    const v = {
      code: this.code,
      you: i,
      host: this.host,
      phase: this.phase,
      phaseLabel: PHASE_LABEL[this.phase],
      remainingMs: this.deadline ? Math.max(0, this.deadline - this.clock.now()) : null,
      seats: this.seats.map((s) => ({ name: s.name, human: s.human, connected: s.connected, botControl: s.botControl, ready: s.ready })),
      pending: this.seats.map((_, k) => this.pending.has(k)),
    };
    if (!g) return v;
    const reveal = this.phase !== 'TAMER_PICK';
    v.players = g.players.map((p, k) => ({
      id: k, name: p.name,
      tamerId: (reveal || k === i) && p.tamer ? p.tamer.id : null,
      picked: !!p.tamer,
      affinity: p.affinity || null,
      ...(k === i ? { dealt: p.dealt.map((t) => t.id) } : {}),
    }));
    v.bracket = g.bracket;
    if (g.draft) {
      const d = g.draft;
      v.draft = {
        pickNo: d.pickNo, done: d.done, perkUsed: d.perkUsed,
        myPack: d.packs[i], myPicks: d.picks[i], myBonus: d.bonus[i] || [],
        pickCounts: d.picks.map((p) => p.length),
        events: d.events.map((e) => ({ player: e.player, perk: e.perk, text: e.text })),
      };
    }
    v.conditions = g.conditions;
    v.spoils = g.spoils;
    v.results = g.results.map((r) => r.public);
    if (this.phase === 'SPOILS' && this.pending.has(i)) v.spoilsOffer = this.offers[i].offer;
    return v;
  }
}
