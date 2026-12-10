// Animated Battle Viewer (M4). Plays a battle log on a stage: lunges, projectiles, damage numbers,
// banners for rounds / signatures / traps, fainting into stars, and Pako commentary.
// M6: each event also plays a synthesized sound through opts.sfx / opts.chirp.
import { BATTLEFIELDS_BY_ID } from '../shared/data/rules.js';
import { ATTACK_ICONS } from '../shared/data/cards.js';
import { ABILITIES } from '../shared/data/abilities.js';
import { say } from './pako-lines.js';
import { backdropUrl } from './backdrops.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };

// Base duration (ms at 1×) for each event type. Events not listed play instantly.
const DURATION = {
  battlefield: 900, setBonus: 800, start: 500, signature: 1100, grant: 160, grantIgnored: 120, round: 650,
  trap: 1200, attack: 620, miss: 480, hurt: 420, heal: 380, poisoned: 280, stun: 340, stunned: 560,
  retaliate: 520, nap: 520, unique: 1000, survive: 700, faint: 720, sudden: 900,
};
const PROJECTILE = { ranged: '🏹', magic: '✨' };
const ROTATE_KEY = 'tamers.rotateHintSeen';
function rotateHintSeen() { try { return localStorage.getItem(ROTATE_KEY) === '1'; } catch { return true; } }

// Fullscreen helps phones (no address bar). Android can also lock to landscape there; iPhones can't, so the
// button is only offered where fullscreen exists, and a failed lock is ignored.
async function toggleFullscreen() {
  if (document.fullscreenElement) { await document.exitFullscreen?.().catch(() => {}); return; }
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape').catch(() => {});
  } catch { /* not allowed here */ }
}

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
    // M7: the rotate hint and the fullscreen button are handled here, so the game and the replay page share them.
    this.c.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-action]')?.dataset.action;
      if (a === 'dismiss-rotate') {
        try { localStorage.setItem(ROTATE_KEY, '1'); } catch { /* private mode */ }
        this.q('.rotate-hint')?.remove();
      }
      if (a === 'fullscreen') toggleFullscreen();
      if (a === 'pause') this.setPaused(!this.paused);
    });
    // Space pauses and resumes too (not while typing).
    this.onKey = (ev) => {
      if (ev.code !== 'Space' || this.done || ev.target.closest?.('input, textarea, button, select')) return;
      ev.preventDefault();
      this.setPaused(!this.paused);
    };
    document.addEventListener('keydown', this.onKey);
  }

  // ---------- DOM ----------

  build() {
    const r = this.o.record;
    const field = BATTLEFIELDS_BY_ID[r.cond.battlefield];
    const side = (s) => {
      const tamer = this.o.tamers[s];
      const me = this.o.me === s;
      return `<div class="bside side-${s} ${me ? 'mine' : ''}">
        <div class="bside-head"><span class="btamer">${tamer ? this.o.sprite(tamer.id, 'px-inline') : ''}</span>
          <b>${esc(this.o.names[s])}</b>${me ? ' <span class="you">you</span>' : ''}
          <span class="btraps" data-traps="${s}"></span><span class="bemote" data-emote-side="${s}"></span></div>
        <div class="bline" data-line="${s}"></div>
      </div>`;
    };
    const hint = rotateHintSeen() ? '' : `<div class="rotate-hint">🔄 Turn your phone sideways for a bigger battle
      <button class="small ghost" data-action="dismiss-rotate" aria-label="Hide this tip">✕</button></div>`;
    const fs = document.fullscreenEnabled ? '<button class="small ghost fs-btn" data-action="fullscreen" aria-label="Full screen">⛶</button>' : '';
    this.c.innerHTML = `${hint}<div class="stage bf-${field.id} has-backdrop" style="--bd: url(${backdropUrl(field.id)})">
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
      <div class="arena">${side('A')}<div class="vs-mark">VS</div>${side('B')}</div>
      <div class="banner" data-banner></div>
      <div class="pako-stage" data-pako><span class="face">${this.o.sprite('pako', 'px-pako')}</span><span class="bubble"></span></div>
    </div>
    <details class="log-wrap"><summary>📜 Battle log</summary><div class="log" data-log></div></details>`;
    this.q = (sel) => this.c.querySelector(sel);
    const first = this.log[0].units;
    for (const u of first) {
      const el = document.createElement('div');
      el.className = `bunit el-${u.element} rarity-${u.rarity}`;
      el.dataset.uid = u.uid;
      el.innerHTML = `<div class="bstatus"></div>
        <div class="bhud"><span class="batk"></span><div class="bhp"><div></div></div></div>
        <div class="bsprite">${this.o.sprite(u.cardId, 'px-battle')}</div>
        <div class="bname">${esc(u.name)}</div>
        <div class="bstats"></div>`;
      this.q(`[data-line="${u.side}"]`).appendChild(el);
      this.els[u.uid] = el;
    }
    this.traps = { A: this.o.record.lineups[r.a]?.spells?.length || 0, B: this.o.record.lineups[r.b]?.spells?.length || 0 };
    this.fired = { A: [], B: [] };
    this.drawTraps();
    this.applyUnits(first);
    this.setSpeed(this.speed);
  }

  drawTraps() {
    for (const s of ['A', 'B']) {
      const hidden = Math.max(0, this.traps[s] - this.fired[s].length);
      this.q(`[data-traps="${s}"]`).innerHTML = this.traps[s]
        ? `🪤 ${this.fired[s].map((i) => `<span class="trapcard up">${i}</span>`).join('')}${'<span class="trapcard">?</span>'.repeat(hidden)}` : '';
    }
  }

  applyUnits(units) {
    for (const u of units) {
      const el = this.els[u.uid];
      if (!el) continue;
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
    for (const s of ['A', 'B']) {
      const alive = units.filter((u) => u.side === s && u.alive);
      const n = Math.max(alive.length, 1);
      const step = Math.min(17, 78 / n);
      alive.forEach((u, i) => {
        const el = this.els[u.uid];
        if (!el) return;
        const fromMiddle = 14 + i * step;                 // % of the side's width
        const x = s === 'A' ? 100 - fromMiddle : fromMiddle;
        const low = i % 2 === 0;
        el.style.setProperty('--x', `${x}%`);
        el.style.setProperty('--y', low ? '40%' : '0%');
        el.style.setProperty('--z', low ? 3 : 2);
      });
    }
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
      if (e.type === 'trap') this.fired[e.side].push(e.icon);
      if (e.units) last = e.units;
    }
    this.c.querySelectorAll('.fx, .float').forEach((x) => x.remove());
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
    this.c.querySelector(`.side-${winnerSide}`).classList.add('winner');
    const line = this.o.me ? say(this.o.me === winnerSide ? 'winMe' : 'loseMe') : say('winOther', { name: this.o.names[winnerSide] });
    this.pako(line, 0);
    this.o.onEnd?.();
  }

  destroy() { this.token++; this.done = true; document.removeEventListener('keydown', this.onKey); }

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
    switch (e.type) {
      case 'battlefield': this.banner(`${BATTLEFIELDS_BY_ID[e.battlefield].icon} ${esc(BATTLEFIELDS_BY_ID[e.battlefield].name)}`, d, 'field'); break;
      case 'setBonus': this.snd('heal'); this.banner(`✨ ${esc(this.o.names[e.side])}: ${esc(e.name)}!`, d, `side-${e.side}`); break;
      case 'round':
        this.q('[data-round]').textContent = `Round ${e.round}`;
        this.banner(`Round ${e.round}`, d, 'round');
        this.snd('round');
        break;
      case 'signature':
        this.banner(`🌟 ${esc(e.tamer)}<br><small>${esc(e.name)}!</small>`, d, `sig side-${e.side}`);
        this.snd('signature');
        if (this.o.tamers[e.side]) this.o.chirp?.(this.o.tamers[e.side].id, 0.25);
        if (Math.random() < 0.6) this.pako(say('signature', { tamer: e.tamer, move: e.name }));
        break;
      case 'trap':
        this.fired[e.side].push(e.icon);
        this.drawTraps();
        this.snd('trap');
        this.banner(`🪤 TRAP!<br><small>${e.icon} ${esc(e.name)}</small>`, d, `trap side-${e.side}`);
        this.pako(say('trap', { spell: e.name }));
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
        this.float(to, e.reason === 'Banana Peel' ? '🍌 MISS' : 'MISS', 'miss');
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
      case 'survive': this.snd('heal'); this.float(el(e.unit), '🍀 1!', 'heal'); this.pako(say('survive', { card: e.name })); break;
      case 'faint':
        this.snd('faint');
        this.faint(el(e.unit), d);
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

  center(el) {
    const r = el.getBoundingClientRect();
    const s = this.c.querySelector('.stage').getBoundingClientRect();
    return { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top };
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
