// Animated Battle Viewer (M4). Plays a battle log on a stage: lunges, projectiles, damage numbers,
// fainting into stars, Pako announcing each move in the message box,
// and the attack order bar along the bottom.
// M6: each event also plays a synthesized sound through opts.sfx, and the Tamers talk through opts.speak.
import { BATTLEFIELDS_BY_ID, SPELLS_BY_ID, allowedSpells } from '../shared/data/rules.js';
import { ATTACK_ICONS, ELEMENTS, CARDS_BY_ID } from '../shared/data/cards.js';
import { ABILITIES } from '../shared/data/abilities.js';
import { say } from './pako-lines.js';
import { headTop, turned, portrait } from '../shared/art/index.js';
import { backdropUrl } from './backdrops.js';
import { patchUrl } from './patches.js';
import { battleLine } from './battle-lines.js';
import { canFullscreen, isSideways } from './fullscreen.js';
import { NO_MANA_LIMIT } from '../shared/boss.js';
import { TAMERS_BY_ID } from '../shared/data/tamers.js';
import { TRAP_FX, playTrapFx, preloadTrapFx, boxIn } from './trap-fx.js';
import { signatureCall } from './tamer-lines.js';
import { BattleScene } from './battle-scene.js';
import { barSections, lineRows, lineSpot, turnStates } from './battle-text.js';
import { beastCard } from './beast-tip.js';

// The tall battle, on phones and computers alike. Only a very short window (a phone on its side, behind the
// "turn your phone" screen) is left out. The same query is in style.css ("Tall battle").
export const TALL_BATTLE = '(min-height: 501px), (orientation: portrait)';
// Wide enough to keep the battle log open beside the field (style.css "Battle on computers").
const LOG_BESIDE = '(min-width: 900px) and (min-height: 501px)';

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Base duration (ms at 1×) for each event type. Events not listed play instantly (traps and signatures keep their own time: battle-scene.js).
const DURATION = {
  battlefield: 900, setBonus: 800, start: 500, signature: 0, grant: 160, grantIgnored: 120, round: 900,
  trap: 0, attack: 620, miss: 480, hurt: 420, heal: 380, poisoned: 280, stun: 340, stunned: 560,
  retaliate: 520, nap: 520, unique: 1000, survive: 700, faint: 720, sudden: 900,
};
const PROJECTILE = { ranged: '🏹', magic: '✨' };
const SPEEDS = [1, 2, 0.5];                                  // the speed button steps through these
const PAUSED = { text: 'Paused!', sub: 'Tap ▶ when you’re ready~!' };
const BIG_NEWS = new Set(['round', 'signature', 'unique', 'trap']);   // Pako hops higher for these


export class BattleViewer {
  constructor(container, opts) {
    this.c = container;
    this.o = opts; // { record, names, tamers, me, describe, art, abilityBadge, sfx, speak, stopVoice, speed, onSpeed, onEnd }
    this.snd = (name) => this.o.sfx?.(name);
    this.log = opts.record.result.log;
    this.idx = 0;
    this.speed = opts.speed || 1;
    this.token = 0;
    this.els = {};
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.build();
    // The pause button is handled here (fullscreen.js handles ⛶), so the game and the replay page share them.
    this.c.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-action]')?.dataset.action;
      if (a === 'pause') this.setPaused(!this.paused);
      // A tap on the field hurries a cut-in or the opening along.
      else if (!a && ev.target.closest('.stage')) this.scene.hurry();
    });
    // Space pauses and resumes too (not while typing).
    this.onKey = (ev) => {
      if (ev.code !== 'Space' || this.done || ev.target.closest?.('input, textarea, button, select')) return;
      ev.preventDefault();
      this.setPaused(!this.paused);
    };
    document.addEventListener('keydown', this.onKey);
    // Phone held sideways (the "turn your phone upright" screen covers the game): pause, and carry on once it's upright.
    this.onSideways = (ev) => {
      if (this.done) return;
      if (ev.detail && !this.paused) { this.turnPaused = true; this.setPaused(true); }
      else if (!ev.detail && this.turnPaused) { this.turnPaused = false; this.setPaused(false); }
    };
    if (isSideways()) this.onSideways({ detail: true });
    window.addEventListener('tamers:sideways', this.onSideways);
  }

  isLeft(s) { return s === this.left; }
  pos(s) { return this.isLeft(s) ? 'on-left' : 'on-right'; }

  // ---------- DOM ----------

  build() {
    const r = this.o.record;
    this.left = this.o.me || 'A';                         // you always stand on the left (A when watching)
    this.vq = window.matchMedia?.(TALL_BATTLE);
    this.tall = !!this.vq?.matches;
    this.onVq = () => { this.tall = !!this.vq.matches; this.placeTags(); if (this.lastUnits) this.formation(this.lastUnits); };
    this.vq?.addEventListener?.('change', this.onVq);
    const field = BATTLEFIELDS_BY_ID[r.cond.battlefield];
    // Full Tamer data (lines, element) even if the caller passed a trimmed object.
    this.tamer = (s) => { const t = this.o.tamers[s]; return t ? { ...TAMERS_BY_ID[t.id], ...t } : null; };
    const side = (s) => {
      const tamer = this.tamer(s);
      const me = this.o.me === s;
      const you = me ? ' <span class="you">you</span>' : '';
      // Name tag (hover card: the Tamer). Tall battle: face and short name, both tags on one line over the message box
      // (placeTags). Wide battle: at the back of each team, with the player, "you", the Tamer's name and trap icons.
      const onField = tamer ? `<div class="ptag" data-ptag="${s}" data-tip="tamer:${s}" tabindex="0" aria-label="${esc(this.o.names[s])}, ${esc(tamer.name)}">
          ${this.o.sprite(portrait(tamer.id), 'px-face')}<b class="short">${me ? 'You' : esc(this.o.names[s])}</b><b class="full">${esc(this.o.names[s])}</b>${you}${tamer.name === this.o.names[s] ? '' : `<small>${esc(tamer.name)}</small>`}<span class="btraps" data-traps="${s}"></span></div>` : '';
      const head = tamer ? '' : `<div class="bside-head"><b>${esc(this.o.names[s])}</b>${you}<span class="btraps" data-traps="${s}"></span></div>`;
      return `<div class="bside ${this.pos(s)} ${me ? 'mine' : ''} ${tamer ? 'has-tamer' : ''}"><div class="patch"></div>${head}
        <div class="bline" data-line="${s}">${onField}</div>
      </div>`;
    };
    const fs = canFullscreen() ? '<button class="small ghost fs-btn" data-action="fullscreen" aria-label="Full screen">⛶</button>' : '';
    this.c.innerHTML = `<div class="stage bf-${field.id} has-backdrop" style="--bd: url(${backdropUrl(field.id)}); --patch: url(${patchUrl(field.id)})">
      <div class="stage-top">
        <span class="chip">${field.icon} ${esc(field.name)}</span>
        <span class="chip round-chip" data-round>Ready…</span>
        <span class="chip">💎 ${r.cond.manaCap >= NO_MANA_LIMIT ? '∞' : r.cond.manaCap}</span>
        <span class="speed">
          <button class="small ghost speed-btn" data-action="speed"></button>
          <button class="small ghost pause-btn" data-action="pause" aria-label="Pause" title="Pause (Space)">⏸</button>
          <button class="small ghost" data-action="skip" aria-label="Skip to the end" title="Skip to the end">⏭</button>${fs}
        </span>
      </div>
      <div class="arena">${side(this.left)}<div class="vs-mark">VS</div>${side(this.left === 'A' ? 'B' : 'A')}</div>
      <div class="duo" data-duo></div>
      <div class="bmsg" data-msg aria-hidden="true"><span class="announcer">${this.o.sprite('pako-rest', 'px-pako f-rest')}${this.o.sprite('pako', 'px-pako f-talk')}</span><div class="btext"></div></div>
      <div class="order-bar" data-order><div class="round-badge" hidden><small>Round</small><b></b></div><div class="order-faces" role="img"></div></div>
      <div class="banner" data-banner></div>
    </div>
    <details class="log-wrap" ${window.matchMedia?.(LOG_BESIDE).matches ? 'open' : ''}><summary>📜 Battle log</summary><div class="log" data-log></div></details>`;
    this.q = (sel) => this.c.querySelector(sel);
    this.placeTags();
    const first = this.log[0].units;
    for (const u of first) {
      const el = document.createElement('div');
      el.className = `bunit el-${u.element} rarity-${u.rarity}`;
      el.dataset.uid = u.uid;
      el.dataset.card = u.cardId;
      el.dataset.tip = `beast:${u.uid}`;
      el.style.setProperty('--head', headTop(u.cardId));
      el.innerHTML = `<div class="bstatus"></div>
        <div class="bhud"><span class="bpos"></span><div class="bhp" role="img"></div></div>
        <div class="bsprite">${this.o.sprite(turned(u.cardId), 'px-battle')}</div>
        <div class="bname">${esc(u.name)}</div>`;
      this.q(`[data-line="${u.side}"]`).appendChild(el);
      this.els[u.uid] = el;
      (this.sideOf ||= {})[u.uid] = u.side;
    }
    this.traps = { A: this.o.record.lineups[r.a]?.spells?.length || 0, B: this.o.record.lineups[r.b]?.spells?.length || 0 };
    this.lineupOf = { A: this.o.record.lineups[r.a] || {}, B: this.o.record.lineups[r.b] || {} };
    this.installTips();
    if (!this.reduced) preloadTrapFx([...(this.o.record.lineups[r.a]?.spells || []), ...(this.o.record.lineups[r.b]?.spells || [])]);
    this.sprung = { A: new Set(), B: new Set() };         // which of each side's trap cards have sprung (by lineup order)
    this.scene = new BattleScene(this);
    this.drawTraps();
    const arena = this.q('.arena');                       // straight to their places, no slide-in from the edge
    arena.classList.add('placing');
    this.applyUnits(first);
    void arena.offsetWidth;
    arena.classList.remove('placing');
    this.sizeWatch?.disconnect();                         // the window was resized or the phone turned: line up again
    this.sizeWatch = window.ResizeObserver && new ResizeObserver(() => { if (this.lastUnits) this.formation(this.lastUnits); });
    this.sizeWatch?.observe(arena);
    this.setSpeed(this.speed);
  }

  placeTags() {
    for (const s of [this.left, this.left === 'A' ? 'B' : 'A']) {
      const tag = this.q(`[data-ptag="${s}"]`);
      if (tag) this.q(this.tall ? '[data-duo]' : `[data-line="${s}"]`).appendChild(tag);
    }
  }

  // ---------- attack order bar ----------

  // Follows the events that set the round, its order and whose turn it is. Called for every event, skipped ones too.
  trackTurns(e) {
    if (e.type === 'round') {
      this.q('[data-round]').textContent = `Round ${e.round}`;
      const b = this.q('.round-badge');
      b.hidden = false;
      b.querySelector('b').textContent = e.round;
      b.classList.remove('new'); void b.offsetWidth; b.classList.add('new');
      this.turnAt = this.order?.length ?? -1;             // everyone has had their turn; the new order comes after round-start traps and poison
    } else if (e.type === 'order') {
      this.order = e.order;
      this.turnAt = -1;
      const f = this.q('.order-faces');
      f.innerHTML = e.order.map((uid) => `<i class="oface ${this.isLeft(uid[0]) ? 'mine' : 'theirs'}" data-tip="beast:${uid}"><span>${this.o.sprite(turned(this.els[uid].dataset.card), 'px-order')}</span></i>`).join('');
      f.setAttribute('aria-label', `Attack order in round ${e.round}: ${e.order.map((uid) => this.now[uid].name).join(', ')}`);
    } else if (e.type === 'turn') {
      this.turnAt = this.order.indexOf(e.unit);
      this.turnSkips = !!this.now[e.unit]?.stunned;
    } else if (e.type === 'end') {
      this.turnAt = this.order?.length ?? -1;
      this.q('[data-order]').classList.add('over');
    }
  }

  drawOrder(units) {
    if (!this.order) return;
    const faces = this.q('.order-faces').children;
    turnStates(this.order, units, this.turnAt, this.turnSkips).forEach((t, i) => {
      const cls = `oface ${this.isLeft(t.uid[0]) ? 'mine' : 'theirs'} o-${t.state}${t.dazed ? ' dazed' : ''}`;
      if (faces[i].className !== cls) faces[i].className = cls;
    });
  }

  drawTraps() {
    for (const s of ['A', 'B']) {
      const ids = this.lineupOf[s].spells || [];
      this.q(`[data-traps="${s}"]`).innerHTML = ids.length ? `🪤 ${ids.map((id, i) => (this.sprung[s].has(i)
        ? `<span class="trapcard up" data-tip="spell:${id}" tabindex="0">${SPELLS_BY_ID[id]?.icon || '?'}</span>`
        : `<span class="trapcard" data-tip="hidden:${s}:${i}" tabindex="0">?</span>`)).join('')}` : '';
    }
  }

  // The trap card this event is about: its number in the lineup, now marked as sprung.
  spring(e) {
    const i = (this.lineupOf[e.side].spells || []).findIndex((id, k) => id === e.spell && !this.sprung[e.side].has(k));
    if (i >= 0) this.sprung[e.side].add(i);
    this.drawTraps();
    return i;
  }

  applyUnits(units) {
    // Places in line right now: 1 is the front, and everyone behind a fainted beast moves up.
    const place = {};
    for (const s of ['A', 'B']) units.filter((u) => u.side === s && u.alive).forEach((u, i) => { place[u.uid] = i + 1; });
    for (const u of units) {
      const el = this.els[u.uid];
      if (!el) continue;
      (this.now ||= {})[u.uid] = u;                     // latest stats, for the hover card
      (this.start ||= {})[u.uid] ??= u;                 // stats at the start of the battle
      const bar = el.querySelector('.bhp');
      const label = `${Math.max(0, u.health)} of ${u.maxHealth} health${u.armor > 0 ? `, ${u.armor} armor` : ''}`;
      if (bar.getAttribute('aria-label') !== label) {
        bar.setAttribute('aria-label', label);
        bar.innerHTML = barSections(u).map((c) => `<i class="${c}"></i>`).join('');
      }
      const n = place[u.uid];
      el.classList.toggle('front', n === 1);
      if (n) el.querySelector('.bpos').textContent = n;
      el.querySelector('.bstatus').innerHTML = `${(u.abilities || []).map((a) => this.o.abilityBadge(a, true)).join('')}${u.poisoned ? '<span class="bst" title="Poisoned">☠️</span>' : ''}${u.stunned ? '<span class="bst" title="Stunned">💫</span>' : ''}`;
      if (u.alive && el.classList.contains('gone')) el.classList.remove('gone', 'fainting'); // Phoenix Rebirth
      if (!u.alive && !el.classList.contains('fainting')) el.classList.add('gone');
    }
    this.drawOrder(units);
    this.formation(units);
  }

  // Staggered zigzag like a battle line: slot 0 (the front) stands nearest the middle, each next slot
  // one step further back, alternating between a low and a high row. Fainted units keep their spot.
  formation(units) {
    this.lastUnits = units;
    if (this.tall) { this.tallFormation(units); return; }
    for (const s of ['A', 'B']) {
      const alive = units.filter((u) => u.side === s && u.alive);
      const n = Math.max(alive.length, 1);
      const room = this.o.tamers[s] ? 62 : 78;           // keep the back of the half free for the Tamer
      const step = Math.min(17, room / n);
      const stones = [];
      alive.forEach((u, i) => {
        const el = this.els[u.uid];
        if (!el) return;
        const fromMiddle = 14 + i * step;                 // % of the side's width
        const x = this.isLeft(s) ? 100 - fromMiddle : fromMiddle;
        const low = i % 2 === 0;
        el.dataset.slot = i;
        el.style.setProperty('--x', `${x}%`);
        el.style.setProperty('--y', low ? '40%' : '0%');
        el.style.setProperty('--z', low ? 3 : 2);
        stones.push({ x: `${x}%`, y: low ? '40%' : '0%' });
      });
      this.stones(s, stones);
    }
  }

  // River Rocks: a flat stone in the water under every place. `places` are those of the beasts (--x, --y).
  stones(s, places) {
    if (!this.q('.stage.bf-hush')) return;
    const line = this.q(`[data-line="${s}"]`); const sprite = line?.querySelector('.bsprite');
    if (!sprite) return;
    const old = [...line.querySelectorAll('.stone')];
    old.slice(places.length).forEach((el) => el.remove());
    places.forEach(({ x, y }, i) => {
      const el = old[i] || line.appendChild(Object.assign(document.createElement('i'), { className: 'stone' }));
      el.style.cssText = `--x: ${x}; --y: ${y}; --feet: ${sprite.offsetTop + sprite.offsetHeight}px; --size: ${sprite.offsetHeight}px`;
    });
  }

  // Tall battle: two triangles, point to point (lineSpot, as on the lineup page). Your team stands at the bottom,
  // a bit bigger and left of the middle; the rival's at the top, a bit smaller and right of it, so the two front
  // beasts can stand side by side, yours on the left. A trap card takes the place after the beasts and stays there.
  tallFormation(units) {
    const H = this.q('[data-line="A"]')?.clientHeight || 0;
    const TAG = 23;                                         // a strip for the Tamers' faces behind your team
    const TOP = 4;                                          // a little air over the rival's
    const team = ['A', 'B'].map((s) => ({
      s, near: this.isLeft(s), rows: lineRows(this.scene.count(s)),      // beasts and traps at the start: the places never shift
      h: this.c.querySelector(`[data-line="${s}"] .bunit`)?.offsetHeight || 100,
      size: this.c.querySelector(`[data-line="${s}"] .bsprite`)?.offsetHeight || 60,
    })).map((t) => ({ ...t, pitch: Math.max(t.size + 9, t.size * (t.near ? 1.09 : 1.15)) }));       // the rows stand close: a health bar reaches the feet of the beast in front
    const [mine, rival] = [team.find((t) => t.near), team.find((t) => !t.near)];
    // Both front beasts stand face to face, yours a little lower, with the rows behind them. What's left is split over top and bottom.
    const apart = mine.size * 0.26;
    const behind = (t) => (t.rows - 1) * t.pitch;
    const spare = H - TAG - TOP - behind(rival) - apart - behind(mine) - mine.h;
    const front = TOP + Math.max(0, spare) * 0.6 + behind(rival);
    for (const { s, near, rows, h, pitch } of team) {
      const step = near ? 24 : 20.4;                        // between two places in a row (% of the width)
      const middle = near ? 38 : 62;
      const first = near ? front + apart : front;           // y of the first row
      const spot = (i) => {
        const { row, col } = lineSpot(i);
        return { row, x: middle + (near ? col : -col) * step, y: first + (near ? row : -row) * pitch };
      };
      this.scene.layout(s, spot);
      const beasts = this.scene.count(s) - this.traps[s];
      this.stones(s, Array.from({ length: this.scene.count(s) }, (_, i) => {
        const { x, y } = spot(i);
        return { x: `${x}%`, y: `${Math.round(!near && i >= beasts ? y - h * 0.11 : y)}px` };      // the rival's trap cards lie a little higher
      }));
      units.filter((u) => u.side === s && u.alive).forEach((u, i) => {
        const el = this.els[u.uid];
        if (!el) return;
        const { x, y, row } = spot(i);
        el.dataset.slot = i;
        el.style.setProperty('--x', `${x}%`);
        el.style.setProperty('--y', `${Math.round(y)}px`);
        el.style.setProperty('--z', near ? 10 + row : 4 - row);        // nearer the bottom of the screen is drawn on top: your back row over your front, over the rival's front, over their back row
      });
      // The patch of ground under the team.
      const ground = this.q(`[data-line="${s}"]`)?.parentElement.querySelector('.patch');
      const deep = Math.max(1, rows - 1) * pitch;
      const top = near ? first + h * 0.62 : first - deep + h * 0.3;
      ground?.style.setProperty('--pt', `${Math.round(top)}px`);
      ground?.style.setProperty('--ph', `${Math.round(deep + h * (near ? 0.55 : 0.8))}px`);
    }
  }

  // ---------- spotlight and text line (tall battle) ----------

  // The beasts in the current move step towards each other (unless they are neighbours) and grow a little while the others dim.
  spotlight(...els) {
    this.c.querySelectorAll('.bunit.spot').forEach((x) => { if (!els.includes(x)) x.classList.remove('spot'); });
    const on = this.tall ? els.filter(Boolean) : [];
    this.q('.arena').classList.toggle('spotting', on.length > 0);
    on.forEach((x, i) => {
      const other = on[1 - i];
      if (other && !x.classList.contains('spot')) {
        const a = this.center(x); const b = this.center(other);
        // Neighbours have no room to step closer: they move apart a little, so neither covers the other as they grow.
        const dy = Math.abs(b.y - a.y) / x.offsetHeight;
        const [beside, nextRow] = [dy < 0.6, dy >= 0.6 && dy < 1.35];
        x.style.setProperty('--sx', `${Math.round(beside ? Math.sign(a.x - b.x) * x.offsetWidth * 0.14 : (b.x - a.x) * 0.12)}px`);
        x.style.setProperty('--sy', `${Math.round(beside ? 0 : nextRow ? Math.sign(a.y - b.y) * x.offsetHeight * 0.14 : (b.y - a.y) * 0.12)}px`);
      } else if (!other) { x.style.setProperty('--sx', '0px'); x.style.setProperty('--sy', '0px'); }
      x.classList.add('spot');
    });
  }

  spotFor(e) {
    if (['attack', 'miss', 'retaliate'].includes(e.type)) this.spotlight(this.els[e.attacker], this.els[e.target]);
    else if (['nap', 'stunned', 'unique', 'survive'].includes(e.type)) this.spotlight(this.els[e.unit]);
    else if (!['hurt', 'heal', 'poisoned', 'stun', 'grant', 'grantIgnored', 'faint'].includes(e.type)) this.spotlight();
  }

  // "Griffin Cub used Swoop!" under the field, coloured by team. Pako reads it out, with a hop (higher for big news);
  // he keeps still for a Tamer's own words.
  say(line, big = false) {
    if (!line) return;
    this.lastLine = line;
    if (!this.paused) this.showLine(line, big);             // while paused it waits its turn (setPaused)
  }

  showLine(line, big = false, hop = true) {
    const m = this.q('[data-msg]');
    m.className = `bmsg ${line.side ? (this.isLeft(line.side) ? 'left' : 'right') : ''}`;
    m.querySelector('.btext').innerHTML = `<b>${esc(line.text)}</b>${line.sub ? `<span${line.wrap ? ' class="wrap"' : ''}>${esc(line.sub)}</span>` : ''}`;
    const p = this.q('.announcer');
    p.className = 'announcer';
    if (!hop || line.text.startsWith('“')) return;
    void p.offsetWidth;
    p.style.setProperty('--hop', `${Math.round((big ? 660 : 440) / this.speed)}ms`);
    p.classList.add('talk', ...(big ? ['big'] : []));
  }

  // ---------- playback ----------

  setSpeed(s) {
    this.speed = s;
    this.o.onSpeed?.(s);
    const b = this.q('.speed-btn');
    b.textContent = `${s === 0.5 ? '½' : s}×`;
    b.classList.toggle('on', s !== 1);
    b.setAttribute('aria-label', `${s === 0.5 ? 'Half speed' : `Speed ${s}×`}, tap to change`);
    b.title = 'Change the speed';
  }

  nextSpeed() { this.setSpeed(SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length]); }

  ms(type) { return (DURATION[type] || 0) / this.speed; }

  // Pausing stops the clock between moves; a move already playing finishes, and idle animations freeze.
  setPaused(p) {
    if (this.done) p = false;
    const changed = p !== !!this.paused;
    if (changed) this.o.onPause?.(p);   // e.g. pause the music too
    this.paused = p;
    // Pako announces it, and the line from before comes back afterwards.
    if (changed) this.showLine(p ? PAUSED : this.lastLine || { text: '' }, false, p);
    this.q('.stage')?.classList.toggle('paused', p);
    const b = this.q('.pause-btn');
    if (b) { b.textContent = p ? '▶' : '⏸'; b.setAttribute('aria-label', p ? 'Resume' : 'Pause'); b.classList.toggle('on', p); }
  }

  // Resolves true after ms of un-paused time, or false if playback was skipped or replaced.
  sleep(ms) {
    const tok = this.token;
    return new Promise((res) => {
      let left = ms;
      let last = performance.now();
      const tick = () => {
        if (tok !== this.token) { res(false); return; }
        const now = performance.now();
        if (!this.paused) left -= now - last;
        last = now;
        if (left <= 0) res(true);
        else setTimeout(tick, Math.min(left, 60));
      };
      setTimeout(tick, Math.min(ms, 60));
    });
  }

  waitWhilePaused() {
    const tok = this.token;
    return new Promise((res) => {
      const check = () => { if (tok !== this.token) res(false); else if (this.paused) setTimeout(check, 80); else res(true); };
      check();
    });
  }

  async play() {
    const tok = ++this.token;
    if (!(await this.scene.open())) return;
    while (this.idx < this.log.length) {
      if (tok !== this.token) return;
      if (this.paused && !(await this.waitWhilePaused())) return;
      const e = this.log[this.idx++];
      const t0 = performance.now();
      this.appendLog(e);
      await this.animate(e);
      if (tok !== this.token) return;
      if (e.units) this.applyUnits(e.units);
      const rest = this.ms(e.type) - (performance.now() - t0); // each event takes its full duration
      if (rest > 0 && !(await this.sleep(rest))) return;
    }
    if (!(await this.scene.winner())) return;
    this.finish();
  }

  skip() {
    if (this.done) return;
    this.setPaused(false);
    this.o.stopVoice?.();
    this.token++;
    let last = null;
    while (this.idx < this.log.length) {
      const e = this.log[this.idx++];
      this.appendLog(e);
      this.trackTurns(e);
      if (e.type === 'trap') this.spring(e);
      if (e.units) last = e.units;
    }
    this.c.querySelectorAll('.fx, .float, .cutin, .trapfx').forEach((x) => x.remove());
    for (const el of Object.values(this.els)) el.classList.remove('fainting');
    this.scene.settle();
    if (last) this.applyUnits(last);
    this.finish();
  }

  finish() {
    if (this.done) return;
    this.setPaused(false);
    this.done = true;
    const pb = this.q('.pause-btn');
    if (pb) pb.disabled = true;
    const end = this.log[this.log.length - 1];
    const r = this.o.record;
    const winnerSide = r.winnerId === r.a ? 'A' : 'B';
    this.q('[data-round]').textContent = `🏁 ${end.round} rounds`;
    this.spotlight();
    this.c.querySelector(`.bside.${this.pos(winnerSide)}`).classList.add('winner');
    this.q(`[data-ptag="${winnerSide}"]`)?.classList.add('winner');
    const line = this.o.me ? say(this.o.me === winnerSide ? 'winMe' : 'loseMe') : say('winOther', { name: this.o.names[winnerSide] });
    this.say({ text: this.o.me === winnerSide ? 'You win! 🎉' : `${this.o.names[winnerSide]} wins! 🎉`, sub: line, side: winnerSide }, true);
    this.o.onEnd?.();
  }

  destroy() { if (!this.done) this.o.stopVoice?.(); this.hideTip?.(); this.sizeWatch?.disconnect(); this.token++; this.done = true; document.removeEventListener('keydown', this.onKey); window.removeEventListener('tamers:sideways', this.onSideways); this.vq?.removeEventListener?.('change', this.onVq); }

  appendLog(e) {
    const line = this.o.describe(e, this.o.names);
    if (!line) return;
    const log = this.q('[data-log]');
    log.insertAdjacentHTML('beforeend', line);
    if (!log.contains(this.tipFor?.())) log.scrollTop = log.scrollHeight;        // hold still while a tip in the log is being read
  }

  // ---------- effects ----------

  async animate(e) {
    this.trackTurns(e);
    if (e.type === 'order' || e.type === 'turn') return;
    const d = this.ms(e.type);
    const el = (uid) => this.els[uid];
    this.spotFor(e);
    this.say(battleLine(e, this.o.names, (uid) => this.els[uid]?.dataset.card), BIG_NEWS.has(e.type));
    switch (e.type) {
      case 'battlefield': this.banner(`${BATTLEFIELDS_BY_ID[e.battlefield].icon} ${esc(BATTLEFIELDS_BY_ID[e.battlefield].name)}`, d, 'field'); break;
      case 'setBonus': this.snd('heal'); this.banner(`✨ ${esc(this.o.names[e.side])}: ${esc(e.name)}!`, d, `side-${e.side}`); break;
      case 'round':
        this.snd('round');                                  // Pako calls it in the message box
        break;
      case 'signature':
        this.snd('signature');
        if (this.reduced || !this.tamer(e.side)) {
          if (this.tamer(e.side)) this.o.speak?.(this.tamer(e.side).id, signatureCall(e.name), { at: 0.25 });
          this.banner(`🌟 ${esc(e.tamer)}<br><small>${esc(e.name)}!</small>`, 1100 / this.speed, `sig side-${e.side}`);
          await this.sleep(1100 / this.speed);
        } else await this.scene.talk(e.side, signatureCall(e.name), { title: '🌟 Signature move', ms: 1250 });
        break;
      case 'trap':
        await this.scene.trap(e);
        break;
      case 'attack': {
        const from = el(e.attacker); const to = el(e.target);
        if (e.reflected) {
          this.snd('zap');
          this.projectile(to, from, '🪞', d * 0.5);
          await this.sleep(d * 0.5);
          this.snd('hit');
          this.hit(from, [`-${e.amount}`, 'dmg']);
          break;
        }
        if (e.kind === 'melee') this.lunge(from, to, d * 0.6);
        else { this.projectile(from, to, PROJECTILE[e.kind], d * 0.55); this.snd(e.kind === 'magic' ? 'zap' : 'shot'); }
        await this.sleep(d * 0.5);
        this.snd(e.armorDamage && !e.healthDamage ? 'clank' : 'hit');
        const parts = [];
        if (e.armorDamage) parts.push([`🛡-${e.armorDamage}`, 'armor']);
        if (e.healthDamage || !e.armorDamage) parts.push([`-${e.healthDamage}`, 'dmg']);
        this.hit(to, ...parts);
        break;
      }
      case 'miss': {
        const from = el(e.attacker); const to = el(e.target);
        if (e.kind === 'melee' || !PROJECTILE[e.kind]) this.lunge(from, to, d * 0.6);
        else this.projectile(from, to, PROJECTILE[e.kind], d * 0.55, true);
        await this.sleep(d * 0.4);
        this.dodge(to);
        this.snd('whoosh');
        this.float(to, e.reason === 'Vanishing Veil' ? '🪄 MISS' : 'MISS', 'miss');
        break;
      }
      case 'retaliate': {
        const from = el(e.attacker); const to = el(e.target);
        this.lunge(from, to, d * 0.6);
        await this.sleep(d * 0.5);
        this.snd('hit');
        this.hit(to, [`↩️-${(e.armorDamage || 0) + (e.healthDamage || 0)}`, 'dmg']);
        break;
      }
      case 'hurt': {
        const icon = { poison: '☠️', thorns: '🌵', sudden: '⏰', magic: '✨' }[e.kind] || '💥';
        this.snd(e.kind === 'poison' ? 'poison' : 'hit');
        this.hit(el(e.unit), [`${icon}-${e.amount}`, 'dmg']);
        break;
      }
      case 'heal': if (e.amount > 0) { this.snd('heal'); this.float(el(e.unit), `+${e.amount}`, 'heal'); } break;
      case 'poisoned': this.snd('poison'); this.float(el(e.unit), '☠️', 'status'); break;
      case 'stun': this.snd('stun'); this.float(el(e.unit), '💫', 'status'); break;
      case 'stunned': this.snd('stun'); this.float(el(e.unit), '💫 zzz', 'status'); this.wobble(el(e.unit)); break;
      case 'nap': this.snd('nap'); this.float(el(e.unit), '💤', 'status'); break;
      case 'grant': this.float(el(e.unit), ABILITIES[e.ability]?.icon || '✨', 'grant'); break;
      case 'unique':
        this.snd('legend');
        this.glow(el(e.unit));
        this.float(el(e.unit), ABILITIES[e.ability]?.icon || '🌟', 'grant');
        this.banner(`${ABILITIES[e.ability]?.icon || '🌟'} ${esc(e.name)}<br><small>${esc(e.text)}</small>`, d, 'legend');
        break;
      case 'survive': this.snd('heal'); this.float(el(e.unit), '🪶 1!', 'heal'); break;
      case 'faint':
        this.snd('faint');
        this.faint(el(e.unit), d);
        await this.sleep(d * 0.65);
        break;
      case 'sudden':
        this.snd('trap');
        this.banner('⏰ Sudden death!', d, 'trap');
        break;
      default: break;
    }
  }

  // A unit's center in the stage's own coordinates. Offsets (not screen rects) stay right when the
  // whole battle is drawn rotated on an upright phone.
  center(el) {
    const stage = this.c.querySelector('.stage');
    let x = el.offsetWidth / 2; let y = el.offsetHeight / 2;
    for (let n = el; n && n !== stage; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { x, y };
  }

  lunge(from, to, ms) {
    if (!from || !to || this.reduced) return;
    const a = this.center(from); const b = this.center(to);
    const dx = (b.x - a.x) * 0.3; const dy = (b.y - a.y) * 0.3;
    from.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(1.08)`, offset: 0.45 }, { transform: 'none' }],
      { duration: ms, easing: 'ease-in-out' });
  }

  projectile(from, to, icon, ms, miss = false) {
    if (!from || !to) return;
    const stage = this.c.querySelector('.stage');
    const a = this.center(from); const b = this.center(to);
    const fx = document.createElement('div');
    fx.className = 'fx';
    fx.textContent = icon;
    fx.style.left = `${a.x}px`; fx.style.top = `${a.y}px`;
    stage.appendChild(fx);
    if (this.reduced) { setTimeout(() => fx.remove(), ms); return; }
    const end = miss ? { x: b.x + (b.x - a.x) * 0.15, y: b.y - 30 } : b;
    const flip = b.x < a.x ? ' scaleX(-1)' : '';
    fx.animate([{ transform: `translate(-50%, -50%)${flip}`, opacity: 1 },
      { transform: `translate(calc(-50% + ${end.x - a.x}px), calc(-50% + ${end.y - a.y}px))${flip}`, opacity: miss ? 0 : 1 }],
    { duration: ms, easing: 'ease-in' }).onfinish = () => fx.remove();
  }

  hit(el, ...parts) {
    if (!el) return;
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    if (!this.reduced) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 220 });
    parts.forEach(([text, cls], k) => setTimeout(() => this.float(el, text, cls), k * 120));
  }

  dodge(el) {
    if (!el || this.reduced) return;
    el.animate([{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  }

  wobble(el) {
    if (!el || this.reduced) return;
    el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], { duration: 400 });
  }

  glow(el) { if (el) { el.classList.remove('glow'); void el.offsetWidth; el.classList.add('glow'); } }

  float(el, text, cls) {
    if (!el) return;
    const f = document.createElement('span');
    f.className = `float ${cls}`;
    f.textContent = text;
    el.appendChild(f);
    el.classList.add('has-float');            // lift this monster above its neighbours while the number shows
    const dur = Math.max(800, 1300 / this.speed);
    const done = () => { f.remove(); if (!el.querySelector('.float')) el.classList.remove('has-float'); };
    if (this.reduced) { setTimeout(done, dur); return; }
    // Pop in big, settle, then drift up and fade.
    f.animate([
      { transform: 'translate(-50%, 6px) scale(.4)', opacity: 0 },
      { transform: 'translate(-50%, -6px) scale(1.35)', opacity: 1, offset: 0.12 },
      { transform: 'translate(-50%, -10px) scale(1)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%, -16px) scale(1)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%, -40px) scale(.95)', opacity: 0 },
    ], { duration: dur, easing: 'ease-out' }).onfinish = done;
  }

  // A pixel star flying out from a fainting monster.
  starBurst(el, k) {
    const s = document.createElement('span');
    s.className = 'pxstar';
    el.appendChild(s);
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2;
    const dist = 26 + (k % 2) * 10;
    const dur = Math.max(500, 900 / this.speed);
    s.animate([{ transform: 'translate(-50%, -50%) scale(.4) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist}px)) scale(1.2) rotate(180deg)`, opacity: 0 }],
    { duration: dur, easing: 'ease-out' }).onfinish = () => s.remove();
  }

  faint(el, ms) {
    if (!el) return;
    el.classList.add('fainting');
    for (let k = 0; k < 6; k++) this.starBurst(el, k);
    setTimeout(() => { if (el.classList.contains('fainting')) { el.classList.remove('fainting'); el.classList.add('gone'); } }, ms);
  }

  // ---------- Tamers on the field ----------

  // ---------- Hover cards: trap icons and field Tamers ----------
  // Mouse: hover. Touch: tap to open, tap again (or elsewhere) to close. Keyboard: focus.
  // The card lives inside the stage, so it turns with the battle in the rotated phone view.
  installTips() {
    const tip = document.createElement('div');
    tip.className = 'tipcard'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
    this.q('.stage').appendChild(tip);
    let cur = null; let shownAt = 0;
    this.tipFor = () => cur;
    const show = (el) => {
      const html = this.tipHtml(el.dataset.tip);
      if (!html) return;
      if (cur !== el) shownAt = performance.now();
      cur = el; tip.innerHTML = html; tip.hidden = false;
      const wrap = el.closest('.log-wrap');
      (wrap || this.q('.stage')).appendChild(tip);
      if (wrap) {                                                  // a name in the battle log: under its line, or above it near the bottom
        const w = wrap.getBoundingClientRect(); const t = el.getClientRects()[0];
        const below = t.bottom + 6 + tip.offsetHeight < Math.min(innerHeight, Math.max(w.bottom, innerHeight - 60));
        tip.style.left = `${Math.max(4, Math.min(w.width - tip.offsetWidth - 4, t.left - w.left))}px`;
        tip.style.top = `${(below ? t.bottom + 6 : t.top - 6 - tip.offsetHeight) - w.top}px`;
        return;
      }
      const stage = this.q('.stage'); const b = boxIn(el, stage);
      const w = tip.offsetWidth, h = tip.offsetHeight, W = stage.clientWidth, H = stage.clientHeight;
      const clampX = (v) => Math.max(4, Math.min(W - w - 4, v)), clampY = (v) => Math.max(4, Math.min(H - h - 4, v));
      let x = clampX(b.x + b.w / 2 - w / 2), y;
      if (b.y - h - 6 >= 4) y = b.y - h - 6;                      // above
      else if (b.y + b.h + 6 + h <= H - 4) y = b.y + b.h + 6;     // below
      else {                                                       // beside, towards the middle of the field
        y = clampY(b.y + b.h / 2 - h / 2);
        x = b.x + b.w / 2 < W / 2 ? clampX(b.x + b.w + 8) : clampX(b.x - w - 8);
      }
      tip.style.left = `${x}px`; tip.style.top = `${y}px`;
    };
    this.hideTip = () => { cur = null; tip.hidden = true; };
    const target = (ev) => ev.target.closest?.('[data-tip]');
    this.c.addEventListener('pointerover', (ev) => { if (ev.pointerType === 'mouse' && target(ev)) show(target(ev)); });
    this.c.addEventListener('pointerout', (ev) => { if (ev.pointerType === 'mouse' && target(ev) && !target(ev).contains(ev.relatedTarget)) this.hideTip(); });
    this.c.addEventListener('click', (ev) => {
      const t = target(ev);
      if (t && ev.pointerType !== 'mouse') { if (cur !== t) show(t); else if (performance.now() - shownAt > 500) this.hideTip(); }      // the tap's own focus may have just opened it
      else if (!t && !ev.target.closest('.tipcard')) this.hideTip();
    });
    this.q('[data-log]').addEventListener('scroll', () => { if (cur?.closest('.log')) this.hideTip(); });
    this.c.addEventListener('focusin', (ev) => { if (target(ev)) show(target(ev)); });
    this.c.addEventListener('focusout', (ev) => { if (target(ev)) this.hideTip(); });
  }

  tipHtml(key = '') {
    const [kind, s, i] = key.split(':');
    const spellRow = (sp) => `<div class="tip-spell"><span class="tip-icon">${sp.icon}</span><div><b>${esc(sp.name)}</b> <span class="tip-mana">${sp.mana}💎</span>
      <span class="tip-el">${ELEMENTS[sp.element]?.icon || ''} ${ELEMENTS[sp.element]?.name || ''}</span><div>${esc(sp.text)}</div></div></div>`;
    if (kind === 'spell') {
      const sp = SPELLS_BY_ID[s];
      return sp && `<div class="tip-head">🪤 Trap Spell</div>${spellRow(sp)}`;
    }
    if (kind === 'ability') {
      const a = ABILITIES[s];
      return a && `<div class="tip-spell"><span class="tip-icon">${a.icon}</span><div><b>${esc(a.name)}</b> <span class="tip-el">${a.unique ? 'Legendary ability' : 'Ability'}</span><div>${esc(a.text)}</div></div></div>`;
    }
    if (kind === 'sig') {
      const t = TAMERS_BY_ID[s];
      return t && `<div class="tip-spell"><span class="tip-icon">🌟</span><div><b>${esc(t.signature.name)}</b> <span class="tip-el">${esc(t.name)}’s signature move</span><div>${esc(t.signature.text)}</div></div></div>`;
    }
    if (kind === 'hidden') {
      // Your own hidden traps you know; the opponent's could be any trap their Tamer may use.
      if (this.o.me === s) {
        const sp = SPELLS_BY_ID[(this.lineupOf[s].spells || [])[+i]];
        if (sp) return `<div class="tip-head">🪤 Your hidden trap</div>${spellRow(sp)}<div class="tip-note">Your opponent can't see this one yet.</div>`;
      }
      const t = this.tamer(s);
      const pool = t ? allowedSpells(t, this.lineupOf[s].spellElement || null) : [];
      return `<div class="tip-head">🪤 Hidden trap</div><div class="tip-note">It springs when its moment comes. ${t ? `${esc(t.name)} can use:` : ''}</div>
        ${pool.map((sp) => `<div class="tip-mini">${sp.icon} <b>${esc(sp.name)}</b> <span class="tip-mana">${sp.mana}💎</span> ${esc(sp.text)}</div>`).join('')}
        ${t?.element === 'neutral' && !this.lineupOf[s].spellElement ? '<div class="tip-note">…plus one other element’s pair.</div>' : ''}`;
    }
    if (kind === 'beast') {
      const u = this.now?.[s]; const u0 = this.start?.[s] || u; const card = CARDS_BY_ID[u?.cardId];
      if (!u) return '';
      const stat = (icon, label, now, was, extra = '') => {
        const d = now - was;
        return `<span class="tip-stat" title="${label}">${icon} <b>${now}</b>${extra}${d ? ` <i class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</i>` : ''}</span>`;
      };
      const owner = this.sideOf[s];
      const status = [u.alive === false ? '💤 Fainted' : '', u.poisoned ? '☠️ Poisoned: loses health each round' : '', u.stunned ? '💫 Stunned: skips its next turn' : ''].filter(Boolean);
      return beastCard({ name: u.name, beast: card?.beast, element: u.element || card?.element, rarity: u.rarity || card?.rarity || '', mana: card?.mana, abilities: u.abilities, quote: card?.quote }, {
        art: this.o.sprite(u.cardId, 'px-tip'),
        subs: [`${esc(this.o.names[owner] || '')}${this.o.me === owner ? ' (you)' : ''}`],
        stats: `${stat(ATTACK_ICONS[u.type] || '⚔️', `${u.type} attack`, u.attack, u0.attack, ` <small>${esc(u.type || '')}</small>`)}
          ${stat('❤', 'health', Math.max(0, u.health), Math.max(0, u0.health), `<small>/${u.maxHealth}</small>`)}
          ${stat('⚡', 'speed', u.speed, u0.speed)}${stat('🛡', 'armor', u.armor || 0, u0.armor || 0)}`,
        rows: status.map((t) => `<div class="tip-row tip-status">${esc(t)}</div>`),
        note: ['attack', 'health', 'speed', 'armor'].some((k) => (u[k] || 0) !== (u0[k] || 0)) ? '+/− shows the change since the battle began.' : '',
      });
    }
    if (kind === 'tamer') {
      const t = this.tamer(s);
      if (!t) return '';
      const el = ELEMENTS[t.element];
      return `<div class="tip-tamer"><div class="tip-art">${this.o.sprite(t.id, 'px-tip')}</div><div>
          <b class="tip-name">${esc(t.name)}</b><div class="tip-sub">${esc(t.race || '')} · ${el?.icon || ''} ${el?.name || ''}</div>
          <div class="tip-sub">${esc(this.o.names[s])}${this.o.me === s ? ' (you)' : ''}</div></div></div>
        ${t.passiveText ? `<div class="tip-row"><b>Passive</b> ${esc(t.passiveText)}</div>` : ''}
        ${t.signature ? `<div class="tip-row"><b>🌟 ${esc(t.signature.name)}</b> ${esc(t.signature.text)}</div>` : ''}
        ${t.perk ? `<div class="tip-row"><b>Perk: ${esc(t.perk.name)}</b> ${esc(t.perk.text)}</div>` : ''}
        ${t.intro ? `<div class="tip-quote">“${esc(t.intro)}”</div>` : ''}`;
    }
    return '';
  }

  // The trap's pixel effect (trap-fx.js), on the beast it's about or over a team. Runs alongside the battle.
  // `card` = the open trap card it flies out of (battle-scene.js); without one, the Tamer casts it.
  trapFx(e, card = null) {
    const cfg = TRAP_FX[e.spell];
    if (!cfg || this.reduced) return;
    const layer = this.q('.stage');
    const other = e.side === 'A' ? 'B' : 'A';
    const alive = (s) => [...this.c.querySelectorAll(`[data-line="${s}"] .bunit:not(.gone):not(.fainting)`)];
    const front = (s) => alive(s).sort((a, b) => (a.dataset.slot ?? 9) - (b.dataset.slot ?? 9))[0];
    const onBeast = (el) => {
      const img = el?.querySelector('.bsprite img');
      return img && { spriteEl: img, spriteId: turned(el.dataset.card), mirrored: this.isLeft(this.sideOf[el.dataset.uid]) };
    };
    let place = null; let side = e.side;
    if (cfg.at === 'unit') place = onBeast(this.sideOf[e.unit] === e.side ? this.els[e.unit] : front(e.side));
    else if (cfg.at === 'attacker') { place = onBeast(this.sideOf[e.unit] === other ? this.els[e.unit] : front(other)); side = other; }
    if (!place) {
      const s = cfg.at === 'enemies' ? other : e.side;
      const line = this.q(`[data-line="${s}"]`);
      const team = alive(s).map((el) => el.querySelector('.bsprite img')).filter(Boolean);
      const any = team[0] || this.c.querySelector('.bsprite img');
      if (!line || !any) return;
      if (this.tall && team.length) {
        // Over the middle of the team as it stands (the half is tall, so the line's centre may be empty).
        const boxes = team.map((img) => boxIn(img, layer));
        const cx = boxes.reduce((t, b) => t + b.x + b.w / 2, 0) / boxes.length;
        const cy = boxes.reduce((t, b) => t + b.y + b.h * 0.8, 0) / boxes.length;
        place = { x: cx, y: cy, scale: any.offsetWidth / 32 };
      } else {
        const lb = boxIn(line, layer);
        place = { x: lb.x + lb.w / 2, y: lb.y + lb.h * 0.66, scale: any.offsetWidth / 32 };
      }
    }
    const hold = place.spriteEl?.closest('.bunit');
    const rate = () => (this.paused ? 0 : this.speed);
    const land = () => {
      hold?.classList.add('fx-hold');
      playTrapFx(layer, e.spell, place, this.isLeft(side) ? 'A' : 'B', rate).finally(() => hold?.classList.remove('fx-hold'));
    };
    // The spell flies from its card (or, with no card on the field, from its owner's name tag) to its target,
    // and the effect lands there.
    const fire = (from) => {
      if (this.token !== token || this.done) return;
      const at = cfg.at === 'enemies' ? other : e.side;
      const team = alive(at);                              // tall battle: both lines fill the field, so aim at the team itself
      const to = hold || (this.tall && team[Math.floor(team.length / 2)]) || this.q(`[data-line="${at}"]`);
      const fly = Math.max(220, 420 / this.speed);
      this.projectile(from, to, e.icon, fly);
      setTimeout(() => { if (this.token === token && !this.done) land(); }, fly * 0.85);
    };
    const token = this.token;
    const from = card || this.q(`[data-ptag="${e.side}"]`);
    if (from) fire(from); else land();
  }

  // Only for the old wide battle, which has no message box: in the tall one Pako says it and nothing covers the field.
  banner(html, ms, cls = '') {
    if (this.tall) return;
    const b = this.q('[data-banner]');
    b.className = `banner show ${cls}`;
    b.innerHTML = html;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { b.className = 'banner'; }, Math.max(350, ms * 0.9));
  }
}
