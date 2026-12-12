// Animated Battle Viewer (M4). Plays a battle log on a stage: lunges, projectiles, damage numbers,
// banners for rounds / signatures / traps, fainting into stars, and Pako commentary.
// M6: each event also plays a synthesized sound through opts.sfx / opts.chirp.
import { BATTLEFIELDS_BY_ID, SPELLS_BY_ID, allowedSpells } from '../shared/data/rules.js';
import { ATTACK_ICONS, ELEMENTS, CARDS_BY_ID } from '../shared/data/cards.js';
import { ABILITIES } from '../shared/data/abilities.js';
import { say } from './pako-lines.js';
import { turned } from '../shared/art/index.js';
import { backdropUrl } from './backdrops.js';
import { patchUrl } from './patches.js';
import { battleLine } from './battle-lines.js';
import { canFullscreen, isSideways } from './fullscreen.js';
import { TAMERS_BY_ID } from '../shared/data/tamers.js';
import { TRAP_FX, playTrapFx, playCastFx, preloadTrapFx, boxIn } from './trap-fx.js';

// The tall battle, on phones and computers alike. Only a very short window (a phone on its side, behind the
// "turn your phone" screen) is left out. The same query is in style.css ("Tall battle").
export const TALL_BATTLE = '(min-height: 501px), (orientation: portrait)';
// Wide enough to keep the battle log open beside the field (style.css "Battle on computers").
const LOG_BESIDE = '(min-width: 900px) and (min-height: 501px)';

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };

// Base duration (ms at 1×) for each event type. Events not listed play instantly.
const DURATION = {
  battlefield: 900, setBonus: 800, start: 500, signature: 1100, grant: 160, grantIgnored: 120, round: 650,
  trap: 1200, attack: 620, miss: 480, hurt: 420, heal: 380, poisoned: 280, stun: 340, stunned: 560,
  retaliate: 520, nap: 520, unique: 1000, survive: 700, faint: 720, sudden: 900,
};
const PROJECTILE = { ranged: '🏹', magic: '✨' };


export class BattleViewer {
  constructor(container, opts) {
    this.c = container;
    this.o = opts; // { record, names, tamers, me, describe, art, abilityBadge, sfx, chirp, speed, onSpeed, onEnd }
    this.snd = (name) => this.o.sfx?.(name);
    this.log = opts.record.result.log;
    this.idx = 0;
    this.speed = opts.speed || 1;
    this.token = 0;
    this.els = {};
    this.flags = {};
    this.reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.build();
    // The pause button is handled here (fullscreen.js handles ⛶), so the game and the replay page share them.
    this.c.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-action]')?.dataset.action;
      if (a === 'pause') this.setPaused(!this.paused);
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
    this.onVq = () => { this.tall = !!this.vq.matches; if (this.lastUnits) this.formation(this.lastUnits); };
    this.vq?.addEventListener?.('change', this.onVq);
    const field = BATTLEFIELDS_BY_ID[r.cond.battlefield];
    // Full Tamer data (lines, element) even if the caller passed a trimmed object.
    this.tamer = (s) => { const t = this.o.tamers[s]; return t ? { ...TAMERS_BY_ID[t.id], ...t } : null; };
    const side = (s) => {
      const tamer = this.tamer(s);
      const me = this.o.me === s;
      // The Tamer stands at the back of their team's half and reacts to the battle.
      const you = me ? ' <span class="you">you</span>' : '';
      // Name tag under the Tamer: player, "you", Tamer name, and the hidden / sprung trap cards.
      const onField = tamer ? `<div class="ftamer ${this.pos(s)} el-${tamer.element}" data-ftamer="${s}" data-tip="tamer:${s}" tabindex="0" aria-label="${esc(tamer.name)}">
          <span class="fsay" data-fsay="${s}"></span><span class="bemote" data-emote-side="${s}"></span>
          <div class="ftamer-body">${this.o.sprite(turned(tamer.id), 'px-ftamer')}</div><div class="ftamer-shadow"></div>
          <div class="ftamer-tag"><span class="tag-name"><b>${esc(this.o.names[s])}</b>${you}</span>
            <span class="tag-tamer">${esc(tamer.name)}</span><span class="btraps" data-traps="${s}"></span></div></div>` : '';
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
        <span class="chip">💎 ${r.cond.manaCap}</span>
        <span class="speed">
          <button class="small ghost pause-btn" data-action="pause" aria-label="Pause" title="Pause (Space)">⏸</button>
          <button class="small ghost" data-action="speed" data-speed="0.5" aria-label="Half speed">½×</button>
          <button class="small ghost" data-action="speed" data-speed="1">1×</button>
          <button class="small ghost" data-action="speed" data-speed="2">2×</button>
          <button class="small ghost" data-action="skip">Skip ⏭</button>${fs}
        </span>
      </div>
      <div class="arena">${side(this.left)}<div class="vs-mark">VS</div>${side(this.left === 'A' ? 'B' : 'A')}</div>
      <div class="bmsg" data-msg aria-hidden="true"></div>
      <div class="banner" data-banner></div>
      <div class="pako-stage" data-pako><span class="face">${this.o.sprite('pako', 'px-pako')}</span><span class="bubble"></span></div>
    </div>
    <details class="log-wrap" ${window.matchMedia?.(LOG_BESIDE).matches ? 'open' : ''}><summary>📜 Battle log</summary><div class="log" data-log></div></details>`;
    this.q = (sel) => this.c.querySelector(sel);
    const first = this.log[0].units;
    for (const u of first) {
      const el = document.createElement('div');
      el.className = `bunit el-${u.element} rarity-${u.rarity}`;
      el.dataset.uid = u.uid;
      el.dataset.card = u.cardId;
      el.dataset.tip = `beast:${u.uid}`;
      el.innerHTML = `<div class="bstatus"></div>
        <div class="bhud"><span class="batk"></span><div class="bhp"><div></div></div></div>
        <div class="bsprite">${this.o.sprite(turned(u.cardId), 'px-battle')}</div>
        <div class="bname">${esc(u.name)}</div>
        <div class="bstats"></div>`;
      this.q(`[data-line="${u.side}"]`).appendChild(el);
      this.els[u.uid] = el;
      (this.sideOf ||= {})[u.uid] = u.side;
    }
    this.traps = { A: this.o.record.lineups[r.a]?.spells?.length || 0, B: this.o.record.lineups[r.b]?.spells?.length || 0 };
    this.lineupOf = { A: this.o.record.lineups[r.a] || {}, B: this.o.record.lineups[r.b] || {} };
    this.installTips();
    if (!this.reduced) preloadTrapFx([...(this.o.record.lineups[r.a]?.spells || []), ...(this.o.record.lineups[r.b]?.spells || [])]);
    this.fired = { A: [], B: [] };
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

  drawTraps() {
    for (const s of ['A', 'B']) {
      const hidden = Math.max(0, this.traps[s] - this.fired[s].length);
      this.q(`[data-traps="${s}"]`).innerHTML = this.traps[s]
        ? `🪤 ${this.fired[s].map((id) => `<span class="trapcard up" data-tip="spell:${id}" tabindex="0">${SPELLS_BY_ID[id]?.icon || '?'}</span>`).join('')}${
          Array.from({ length: hidden }, (_, i) => `<span class="trapcard" data-tip="hidden:${s}:${i}" tabindex="0">?</span>`).join('')}` : '';
    }
  }

  applyUnits(units) {
    for (const u of units) {
      const el = this.els[u.uid];
      if (!el) continue;
      (this.now ||= {})[u.uid] = u;                     // latest stats, for the hover card
      (this.start ||= {})[u.uid] ??= u;                 // stats at the start of the battle
      const pct = Math.max(0, Math.min(100, (u.health / u.maxHealth) * 100));
      const bar = el.querySelector('.bhp > div');
      bar.style.width = `${pct}%`;
      bar.className = pct <= 30 ? 'low' : pct <= 60 ? 'mid' : '';
      el.querySelector('.batk').textContent = `${ATTACK_ICONS[u.type]}${u.attack}`;
      el.querySelector('.bstats').innerHTML = `<span>❤${Math.max(0, u.health)}</span><span>⚡${u.speed}</span>${u.armor ? `<span>🛡${u.armor}</span>` : ''}`;
      el.querySelector('.bstatus').innerHTML = `${(u.abilities || []).map((a) => this.o.abilityBadge(a, true)).join('')}${u.poisoned ? '<span title="Poisoned">☠️</span>' : ''}${u.stunned ? '<span title="Stunned">💫</span>' : ''}`;
      if (u.alive && el.classList.contains('gone')) el.classList.remove('gone', 'fainting'); // Phoenix Rebirth
      if (!u.alive && !el.classList.contains('fainting')) el.classList.add('gone');
    }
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
      });
    }
  }

  // Tall battle: a diagonal face-off. Your team stands at the bottom left, a bit bigger; the
  // rival's at the top right, a bit smaller. Each team has two staggered rows: slots 1, 3, 5 in the row nearest the
  // rival and 2, 4, 6 in the one behind, every pair one step further back. The Tamer keeps the outer corner.
  tallFormation(units) {
    for (const s of ['A', 'B']) {
      const line = this.q(`[data-line="${s}"]`);
      const near = this.isLeft(s);
      const H = line?.clientHeight || 0;
      const alive = units.filter((u) => u.side === s && u.alive);
      const cols = Math.max(3, Math.ceil(alive.length / 2));
      const unitH = (side) => this.c.querySelector(`[data-line="${side}"] .bunit`)?.offsetHeight || 100;
      const h = unitH(s);
      const spare = Math.max(0, H - 2 * unitH('A') - 2 * unitH('B') - 60);
      const gap = h + Math.min(26, spare / 6);              // between the two rows
      const tilt = 6;                                       // each step back is a touch further from the rival
      const step = Math.min(near ? 21.5 : 18, (near ? 43 : 36) / (cols - 1));   // % of the width
      const lift = (cols - 1) * tilt;
      const front = near ? H - h - 6 - lift - gap : 4 + lift + gap;             // y of the row nearest the rival
      alive.forEach((u, i) => {
        const el = this.els[u.uid];
        if (!el) return;
        const c = Math.floor(i / 2); const back = i % 2;
        const x = near ? (back ? 80 : 62) - c * step : (back ? 26 : 40) + c * step;
        const y = front + (near ? 1 : -1) * (back * gap + c * tilt);
        el.dataset.slot = i;
        el.style.setProperty('--x', `${x}%`);
        el.style.setProperty('--y', `${Math.round(y)}px`);
        el.style.setProperty('--z', (near ? 10 : 2) + (near ? back : 1 - back));
      });
      // The patch of ground under the team.
      const ground = line?.parentElement.querySelector('.patch');
      const top = near ? front + h * 0.42 : 4 + h * 0.3;
      ground?.style.setProperty('--pt', `${Math.round(top)}px`);
      ground?.style.setProperty('--ph', `${Math.round(gap + lift + h * 0.72)}px`);
    }
  }

  // ---------- spotlight and text line (tall battle) ----------

  // The beasts in the current move step towards each other and grow a little while the others dim.
  spotlight(...els) {
    this.c.querySelectorAll('.bunit.spot').forEach((x) => { if (!els.includes(x)) x.classList.remove('spot'); });
    const on = this.tall ? els.filter(Boolean) : [];
    this.q('.arena').classList.toggle('spotting', on.length > 0);
    on.forEach((x, i) => {
      const other = on[1 - i];
      if (other && !x.classList.contains('spot')) {
        const a = this.center(x); const b = this.center(other);
        x.style.setProperty('--sx', `${Math.round((b.x - a.x) * 0.12)}px`);
        x.style.setProperty('--sy', `${Math.round((b.y - a.y) * 0.12)}px`);
      } else if (!other) { x.style.setProperty('--sx', '0px'); x.style.setProperty('--sy', '0px'); }
      x.classList.add('spot');
    });
  }

  spotFor(e) {
    if (['attack', 'miss', 'retaliate'].includes(e.type)) this.spotlight(this.els[e.attacker], this.els[e.target]);
    else if (['nap', 'stunned', 'unique', 'survive'].includes(e.type)) this.spotlight(this.els[e.unit]);
    else if (!['hurt', 'heal', 'poisoned', 'stun', 'grant', 'grantIgnored', 'faint'].includes(e.type)) this.spotlight();
  }

  // "Griffin Cub used Swoop!" under the field, coloured by team.
  say(line) {
    if (!line) return;
    const m = this.q('[data-msg]');
    m.className = `bmsg ${line.side ? (this.isLeft(line.side) ? 'left' : 'right') : ''}`;
    m.innerHTML = `<b>${esc(line.text)}</b>${line.sub ? `<span>${esc(line.sub)}</span>` : ''}`;
  }

  // ---------- playback ----------

  setSpeed(s) {
    this.speed = s;
    this.o.onSpeed?.(s);
    this.c.querySelectorAll('[data-action="speed"]').forEach((b) => b.classList.toggle('on', Number(b.dataset.speed) === s));
  }

  ms(type) { return (DURATION[type] || 0) / this.speed; }

  // Pausing stops the clock between moves; a move already playing finishes, and idle animations freeze.
  setPaused(p) {
    if (this.done) p = false;
    if (p !== !!this.paused) this.o.onPause?.(p);   // e.g. pause the music too
    this.paused = p;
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
    this.pako(this.startLine(), 1800);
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
    this.finish();
  }

  skip() {
    if (this.done) return;
    this.setPaused(false);
    this.token++;
    let last = null;
    while (this.idx < this.log.length) {
      const e = this.log[this.idx++];
      this.appendLog(e);
      if (e.type === 'trap') this.fired[e.side].push(e.spell);
      if (e.units) last = e.units;
    }
    this.c.querySelectorAll('.fx, .float, .cutin, .trapfx').forEach((x) => x.remove());
    for (const el of Object.values(this.els)) el.classList.remove('fainting');
    if (last) this.applyUnits(last);
    this.drawTraps();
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
    this.say({ text: this.o.me === winnerSide ? 'You win! 🎉' : `${this.o.names[winnerSide]} wins! 🎉`, sub: '', side: winnerSide });
    this.c.querySelector(`.bside.${this.pos(winnerSide)}`).classList.add('winner');
    for (const s of ['A', 'B']) {
      const won = s === winnerSide;
      this.q(`[data-ftamer="${s}"]`)?.classList.add(won ? 'win' : 'lose');
      const t = this.tamer(s);
      if (t) this.tamerSay(s, won ? t.win : t.lose, 0);
    }
    const line = this.o.me ? say(this.o.me === winnerSide ? 'winMe' : 'loseMe') : say('winOther', { name: this.o.names[winnerSide] });
    this.pako(line, 0);
    this.o.onEnd?.();
  }

  destroy() { this.hideTip?.(); this.sizeWatch?.disconnect(); this.token++; this.done = true; document.removeEventListener('keydown', this.onKey); window.removeEventListener('tamers:sideways', this.onSideways); this.vq?.removeEventListener?.('change', this.onVq); }

  appendLog(e) {
    const line = this.o.describe(e, this.o.names);
    if (!line) return;
    const log = this.q('[data-log]');
    log.insertAdjacentHTML('beforeend', line);
    log.scrollTop = log.scrollHeight;
  }

  // ---------- effects ----------

  async animate(e) {
    const d = this.ms(e.type);
    const el = (uid) => this.els[uid];
    this.spotFor(e);
    this.say(battleLine(e, this.o.names, (uid) => this.els[uid]?.dataset.card));
    switch (e.type) {
      case 'battlefield': this.banner(`${BATTLEFIELDS_BY_ID[e.battlefield].icon} ${esc(BATTLEFIELDS_BY_ID[e.battlefield].name)}`, d, 'field'); break;
      case 'setBonus': this.snd('heal'); this.banner(`✨ ${esc(this.o.names[e.side])}: ${esc(e.name)}!`, d, `side-${e.side}`); break;
      case 'round':
        this.q('[data-round]').textContent = `Round ${e.round}`;
        this.banner(`Round ${e.round}`, d, 'round');
        this.snd('round');
        break;
      case 'signature':
        if (this.reduced || !this.tamer(e.side)) this.banner(`🌟 ${esc(e.tamer)}<br><small>${esc(e.name)}!</small>`, d, `sig side-${e.side}`);
        else this.cutIn(e.side, e.name, d);
        this.tamerHop(e.side, true);
        this.snd('signature');
        if (this.o.tamers[e.side]) this.o.chirp?.(this.o.tamers[e.side].id, 0.25);
        if (Math.random() < 0.6) this.pako(say('signature', { tamer: e.tamer, move: e.name }));
        break;
      case 'trap':
        this.fired[e.side].push(e.spell);
        this.drawTraps();
        this.snd('trap');
        this.banner(`🪤 TRAP!<br><small>${e.icon} ${esc(e.name)}</small>`, d, `trap side-${e.side}`);
        this.pako(say('trap', { spell: e.name }));
        this.trapFx(e);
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
        if ((e.healthDamage || 0) >= 4) this.tamerHop(this.sideOf[e.attacker]);
        if ((e.healthDamage || 0) >= 5 && !this.flags.bigHit) { this.flags.bigHit = true; this.pako(say('bigHit')); }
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
        if (!this.flags.legend) { this.flags.legend = true; this.pako(say('legendary', { card: e.name })); }
        break;
      case 'survive': this.snd('heal'); this.float(el(e.unit), '🪶 1!', 'heal'); this.pako(say('survive', { card: e.name })); break;
      case 'faint':
        this.snd('faint');
        this.faint(el(e.unit), d);
        this.tamerFlinch(this.sideOf[e.unit]);
        this.tamerHop(this.sideOf[e.unit] === 'A' ? 'B' : 'A');
        if (!this.flags.faint) { this.flags.faint = true; this.pako(say('firstFaint', { card: e.name })); }
        await this.sleep(d * 0.65);
        break;
      case 'sudden':
        this.snd('trap');
        this.banner('⏰ Sudden death!', d, 'trap');
        if (!this.flags.sudden) { this.flags.sudden = true; this.pako(say('sudden')); }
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
    let cur = null;
    const show = (el) => {
      const html = this.tipHtml(el.dataset.tip);
      if (!html) return;
      cur = el; tip.innerHTML = html; tip.hidden = false;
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
      if (t && ev.pointerType !== 'mouse') { if (cur === t) this.hideTip(); else show(t); }
      else if (!t && !ev.target.closest('.tipcard')) this.hideTip();
    });
    this.c.addEventListener('focusin', (ev) => { if (target(ev)) show(target(ev)); });
    this.c.addEventListener('focusout', (ev) => { if (target(ev)) this.hideTip(); });
  }

  tipHtml(key = '') {
    const [kind, s, i] = key.split(':');
    const spellRow = (sp) => `<div class="tip-spell"><span class="tip-icon">${sp.icon}</span><div><b>${esc(sp.name)}</b> <span class="tip-mana">${sp.mana}💎</span>
      <span class="tip-el">${ELEMENTS[sp.element]?.icon || ''} ${ELEMENTS[sp.element]?.name || ''}</span><div>${esc(sp.text)}</div></div></div>`;
    if (kind === 'spell') {
      const sp = SPELLS_BY_ID[s];
      return sp && `<div class="tip-head">🪤 Trap sprung!</div>${spellRow(sp)}`;
    }
    if (kind === 'hidden') {
      // Your own hidden traps you know; the opponent's could be any trap their Tamer may use.
      if (this.o.me === s) {
        const left = [...(this.lineupOf[s].spells || [])];
        for (const id of this.fired[s]) left.splice(left.indexOf(id), 1);
        const sp = SPELLS_BY_ID[left[+i]];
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
      const el = ELEMENTS[u.element || card?.element];
      const rarity = u.rarity || card?.rarity || '';
      const stat = (icon, label, now, was, extra = '') => {
        const d = now - was;
        return `<span class="tip-stat" title="${label}">${icon} <b>${now}</b>${extra}${d ? ` <i class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</i>` : ''}</span>`;
      };
      const abil = (u.abilities || []).map((a) => ABILITIES[a]).filter(Boolean);
      const owner = this.sideOf[s];
      const status = [u.alive === false ? '💤 Fainted' : '', u.poisoned ? '☠️ Poisoned: loses health each round' : '', u.stunned ? '💫 Stunned: skips its next turn' : ''].filter(Boolean);
      return `<div class="tip-tamer"><div class="tip-art beast">${this.o.sprite(u.cardId, 'px-tip')}</div><div>
          <b class="tip-name">${esc(u.name)}</b><div class="tip-sub">${esc(card?.beast || '')}</div>
          <div class="tip-sub">${el?.icon || ''} ${el?.name || ''} · <span class="tip-rar r-${rarity}">${rarity}</span> · ${card ? `${card.mana}💎` : ''}</div>
          <div class="tip-sub">${esc(this.o.names[owner] || '')}${this.o.me === owner ? ' (you)' : ''}</div></div></div>
        <div class="tip-stats">${stat(ATTACK_ICONS[u.type] || '⚔️', `${u.type} attack`, u.attack, u0.attack, ` <small>${esc(u.type || '')}</small>`)}
          ${stat('❤', 'health', Math.max(0, u.health), Math.max(0, u0.health), `<small>/${u.maxHealth}</small>`)}
          ${stat('⚡', 'speed', u.speed, u0.speed)}${stat('🛡', 'armor', u.armor || 0, u0.armor || 0)}</div>
        ${abil.length ? abil.map((a) => `<div class="tip-row"><b>${a.icon} ${esc(a.name)}</b> ${esc(a.text)}</div>`).join('') : '<div class="tip-note">No special abilities.</div>'}
        ${status.map((t) => `<div class="tip-row tip-status">${esc(t)}</div>`).join('')}
        ${card?.quote ? `<div class="tip-quote">“${esc(card.quote)}”</div>` : ''}
        ${['attack', 'health', 'speed', 'armor'].some((k) => (u[k] || 0) !== (u0[k] || 0)) ? '<div class="tip-note">+/− shows the change since the battle began.</div>' : ''}`;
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
  trapFx(e) {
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
    // The Tamer casts it: wind-up pose and a burst of magic in the trap's colours, then the spell flies to
    // its target and the effect lands there. No Tamer on the field (or no sprite): the effect just plays.
    const caster = this.q(`[data-ftamer="${e.side}"]`); const t = this.tamer(e.side);
    const body = caster?.querySelector('.ftamer-body'); const img = body?.querySelector('img');
    if (!caster || !t || !img) { land(); return; }
    const token = this.token;
    this.tamerCast(e.side, TRAP_FX[e.spell].opts.palette);
    playCastFx(layer, e.spell, { spriteEl: img, spriteId: turned(t.id), mirrored: this.isLeft(e.side) }, this.isLeft(e.side) ? 'A' : 'B', rate, () => {
      if (this.token !== token || this.done) return;
      const at = cfg.at === 'enemies' ? other : e.side;
      const team = alive(at);                              // tall battle: both lines fill the field, so aim at the team itself
      const to = hold || (this.tall && team[Math.floor(team.length / 2)]) || this.q(`[data-line="${at}"]`);
      const fly = Math.max(220, 420 / this.speed);
      this.projectile(body, to, e.icon, fly);
      setTimeout(() => { if (this.token === token && !this.done) land(); }, fly * 0.85);
    });
  }

  // Wind-up for a trap: the Tamer rears back, then thrusts towards the field, glowing in the spell's colour.
  tamerCast(side, pal) {
    const f = this.q(`[data-ftamer="${side}"]`); const b = f?.querySelector('.ftamer-body');
    if (!b || this.reduced || this.done) return;
    const dir = this.isLeft(side) ? 1 : -1;
    f.style.setProperty('--cast', pal?.[5] || '#ffcf5a');
    f.classList.add('casting');
    const ms = Math.max(420, 900 / this.speed);
    const keys = [`translate(${-4 * dir}px, 2px) rotate(${-8 * dir}deg) scale(.96, 1.04)`, `translate(${7 * dir}px, -6px) rotate(${10 * dir}deg) scale(1.06, .96)`,
      `translate(${4 * dir}px, -3px) rotate(${5 * dir}deg)`];
    b.animate([
      { transform: 'none', easing: 'ease-out' },
      { transform: keys[0], offset: 0.25, easing: 'cubic-bezier(.2,1.6,.4,1)' },
      { transform: keys[1], offset: 0.45, easing: 'ease-in-out' },
      { transform: keys[2], offset: 0.75, easing: 'ease-in' },
      { transform: 'none' }], { duration: ms });
    setTimeout(() => f.classList.remove('casting'), ms);
  }

  tamerHop(side, big = false) {
    const b = this.q(`[data-ftamer="${side}"] .ftamer-body`);
    if (!b || this.reduced || this.done) return;
    const h = big ? 16 : 9;
    b.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${h}px) scaleY(1.06)`, offset: 0.4 }, { transform: 'translateY(0) scaleY(.94)', offset: 0.8 }, { transform: 'none' }],
      { duration: Math.max(260, 460 / this.speed), easing: 'ease-out' });
  }

  tamerFlinch(side) {
    const t = this.q(`[data-ftamer="${side}"]`);
    if (!t || this.done) return;
    const drop = document.createElement('span');
    drop.className = 'sweat';
    drop.textContent = '💦';
    t.appendChild(drop);
    const dur = Math.max(600, 1000 / this.speed);
    setTimeout(() => drop.remove(), dur);
    if (this.reduced) return;
    t.querySelector('.ftamer-body').animate([{ transform: 'none' }, { transform: 'translateX(-3px) rotate(-6deg)' }, { transform: 'translateX(3px) rotate(4deg)' }, { transform: 'none' }], { duration: 360 });
    drop.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(10px)', opacity: 0 }], { duration: dur, easing: 'ease-in' });
  }

  tamerSay(side, text, ms = 1800) {
    const b = this.q(`[data-fsay="${side}"]`);
    if (!b || !text) return;
    b.textContent = text;
    b.classList.add('show');
    clearTimeout(this.sayTimers?.[side]);
    (this.sayTimers ||= {})[side] = ms ? setTimeout(() => b.classList.remove('show'), Math.max(1000, ms / this.speed)) : null;
  }

  // Anime-style cut-in when a Tamer's signature fires: a band slides in from their side with the
  // Tamer big, the move's name and their catchphrase, then slides out the other way.
  cutIn(side, move, ms) {
    const t = this.tamer(side);
    const stage = this.q('.stage');
    stage.querySelector('.cutin')?.remove();
    const c = document.createElement('div');
    c.className = `cutin ${this.pos(side)} el-${t.element}`;
    c.innerHTML = `<div class="cutin-band"><div class="cutin-art">${this.o.sprite(turned(t.id), 'px-cutin')}</div>
      <div class="cutin-text"><b>🌟 ${esc(move)}!</b><small>${esc(t.name)} · ${esc(this.o.names[side])}</small><i>“${esc(t.intro || '')}”</i></div></div>`;
    stage.appendChild(c);
    const dir = this.isLeft(side) ? -1 : 1;
    // Easing per segment: whoosh in, drift slowly while it holds, whoosh out.
    c.animate([
      { transform: `translate(${dir * 110}%, -50%)`, easing: 'cubic-bezier(.2,.8,.3,1)' },
      { transform: 'translate(0, -50%)', offset: 0.16 },
      { transform: `translate(${-dir * 2}%, -50%)`, offset: 0.82, easing: 'cubic-bezier(.6,0,.8,.2)' },
      { transform: `translate(${-dir * 110}%, -50%)` },
    ], { duration: Math.max(700, ms) }).onfinish = () => c.remove();
    c.querySelector('.cutin-art').animate([{ transform: `translateX(${dir * 30}px)` }, { transform: 'none', offset: 0.25 }, { transform: 'none' }], { duration: Math.max(700, ms) });
  }

  banner(html, ms, cls = '') {
    const b = this.q('[data-banner]');
    b.className = `banner show ${cls}`;
    b.innerHTML = html;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { b.className = 'banner'; }, Math.max(350, ms * 0.9));
  }

  pako(text, ms = 2200) {
    const p = this.q('[data-pako]');
    p.querySelector('.bubble').textContent = text;
    p.classList.add('show');
    clearTimeout(this.pakoTimer);
    if (ms) this.pakoTimer = setTimeout(() => p.classList.remove('show'), Math.max(1200, ms / this.speed));
  }

  // Pako comments on the rival's best card, now that the battle reveals it.
  startLine() {
    const me = this.o.me;
    if (!me) return say('battleStart');
    const other = me === 'A' ? 'B' : 'A';
    const theirs = this.log[0].units.filter((u) => u.side === other)
      .sort((x, y) => RARITY_RANK[y.rarity] - RARITY_RANK[x.rarity])[0];
    return theirs && RARITY_RANK[theirs.rarity] >= 1
      ? say('rivalReveal', { name: this.o.names[other], card: theirs.name })
      : say('battleStart');
  }

  // A sticker that pops over one side of the stage (emotes from players in this match).
  sticker(side, icon) {
    const el = this.q(`[data-emote-side="${side}"]`);
    if (!el) return;
    el.textContent = icon;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
}
