// The staged moments of a battle, around the plain playback in battle-view.js:
//   open()   the Tamers face off in cut-ins, their cards drop onto the field, beasts climb out of them, traps get set
//   talk()   a Tamer's talking cut-in (signature moves)
//   trap()   "you set off my trap!", the card flips over, its effect flies out, the card vanishes
//   winner() the winner's last word
// Art: pixel-art/tamers/portraits.py (close-ups), pixel-art/cards/build.py (cards), pixelfx/fx/cards (effects).
// A tap hurries any of it along (hurry()); speed and pause apply throughout.
import { spriteImg, spriteUrl } from './sprites.js';
import { portrait, hasPortrait, fieldCard } from '../shared/art/index.js';
import { SPELLS_BY_ID } from '../shared/data/rules.js';
import { ELEMENTS } from '../shared/data/cards.js';
import { TUNING } from '../shared/tuning.js';
import { playCardFx, preloadCardFx, boxIn } from './trap-fx.js';
import { faceOff, trapLine } from './tamer-lines.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/**
 * Runs `tick(t)` (t = ms of battle time so far) every frame until `ms` has passed. `rate()` is the battle speed
 * (0 while paused) and `alive()` turns false when the scene is cut short. Resolves true if it ran to the end.
 */
export function timeline(ms, tick, rate = () => 1, alive = () => true) {
  return new Promise((resolve) => {
    let t = 0; let last = performance.now();
    // Next frame, or a timer when the tab is in the background (no frames there), so the battle never gets stuck.
    const next = (fn) => {
      let done = false;
      const once = () => { if (!done) { done = true; clearTimeout(timer); fn(performance.now()); } };
      const timer = setTimeout(once, 250);
      requestAnimationFrame(once);
    };
    const step = (now) => {
      if (!alive()) { resolve(false); return; }
      t = Math.min(ms, t + Math.max(0, Math.min(1000, now - last)) * rate());
      last = now;
      tick(t);
      if (t >= ms) resolve(true); else next(step);
    };
    next(step);
  });
}

const ease = { out: (k) => 1 - (1 - k) ** 3, in: (k) => k ** 3 };

const IN = 220; const OUT = 200;         // ms a cut-in takes to arrive and to leave

/**
 * A Tamer's close-up slides in from their side, says `line` (typed out while the mouth moves), and slides out.
 * opts: { tamer, name, line, title, left, ms, voice }. voice: how long the recording takes (0 = none), and the mouth moves as long. Resolves when it has left (or the scene was cut short).
 */
export async function talkCutIn(stage, { tamer, name, line, title = '', left, ms = 1500, voice = 0 }, rate, alive) {
  stage.querySelectorAll('.cutin').forEach((x) => x.remove());
  const c = document.createElement('div');
  c.className = `cutin talk ${left ? 'on-left' : 'on-right'} el-${tamer.element}`;
  const art = hasPortrait(tamer.id)
    ? ['rest', 'talk', 'blink'].map((f) => spriteImg(portrait(tamer.id, f), `px-close f-${f}`)).join('')
    : spriteImg(tamer.id, 'px-close small f-rest');
  c.innerHTML = `<div class="cutin-band"><div class="close-up">${art}</div>
    <div class="cutin-text">${title ? `<em>${esc(title)}</em>` : ''}<b><span class="said"></span><span class="unsaid">${esc(line)}</span></b><small>${esc(tamer.name)}${name && name !== tamer.name ? ` · ${esc(name)}` : ''}</small></div></div>`;
  stage.appendChild(c);
  const said = c.querySelector('.said'); const unsaid = c.querySelector('.unsaid'); const face = c.querySelector('.close-up');
  const chars = [...line];
  const talkMs = voice || Math.min(ms - IN - OUT - 300, chars.length * 34);
  // Yours rises from the bottom edge, the rival's drops from the top; CSS sets where it stops (over its own team).
  const dir = left ? 1 : -1;
  const far = () => (left ? stage.clientHeight - c.offsetTop : c.offsetTop) + c.offsetHeight / 2 + 34;   // 34: hair above the band
  const done = await timeline(ms, (t) => {
    const away = t < IN ? 1 - ease.out(t / IN) : t > ms - OUT ? ease.in((t - ms + OUT) / OUT) : 0;      // 1 = out of sight
    c.style.transform = `translateY(calc(-50% + ${(dir * away * far()).toFixed(1)}px))`;
    c.style.setProperty('--dim', (1 - away).toFixed(2));
    const k = Math.max(0, Math.min(1, (t - IN) / talkMs));
    const n = Math.ceil(chars.length * k);
    if (said.textContent.length !== n) { said.textContent = chars.slice(0, n).join(''); unsaid.textContent = chars.slice(n).join(''); }
    const talking = k > 0 && k < 1;
    face.dataset.f = talking ? (Math.floor(t / 85) % 2 ? 'rest' : 'talk') : k >= 1 && t - IN - talkMs > 160 && t - IN - talkMs < 290 ? 'blink' : 'rest';
  }, rate, alive);
  c.remove();
  return done;
}

/**
 * Which card lies on which place (0 = the front): beasts first in line order, then the traps.
 * units: the beasts of one side, in order · spells: that side's trap ids.
 */
export function cardPlan(units, spells) {
  return [...units.map((u) => ({ kind: 'beast', uid: u.uid, element: u.element })), ...spells.map((id, i) => ({ kind: 'trap', i }))]
    .slice(0, TUNING.MAX_LINEUP).map((c, place) => ({ ...c, place }));
}

// Light for each element: dark to bright, for the summon and trap effects.
const GLOW = {
  neutral: ['#2a1a4a', '#5c4496', '#9a7ee0', '#c9b2ff', '#ece2ff', '#ffffff'],
  wind: ['#0c3a30', '#1e7a62', '#3cc49a', '#7cf0c8', '#d2fff0', '#ffffff'],
  earth: ['#3a2410', '#7a5020', '#c8872e', '#f0bc62', '#ffe9bc', '#ffffff'],
  water: ['#0a2a5a', '#145aa8', '#2e9cf0', '#78ccff', '#d2f2ff', '#ffffff'],
  fire: ['#4a1010', '#a82c14', '#ff6a2a', '#ffae4a', '#ffe8a8', '#ffffff'],
  spooky: ['#1e0c3a', '#4c2490', '#8a4ae8', '#c08cff', '#ead4ff', '#ffffff'],
};

const DROP = { gap: 115, fall: 340, bounce: 150 };
const RISE = { gap: 110, up: 820, fade: 220 };
const FLIP = 55;                                             // ms per flip frame

export class BattleScene {
  constructor(viewer) {
    this.v = viewer;
    this.hurried = 0;
    const units = viewer.log[0].units;
    this.plan = {};
    this.traps = { A: [], B: [] };                            // the trap cards on the field, by lineup order
    for (const s of ['A', 'B']) this.plan[s] = cardPlan(units.filter((u) => u.side === s), viewer.lineupOf[s].spells || []);
    if (!viewer.reduced) {
      preloadCardFx();
      viewer.q('.arena').classList.add('unborn');             // nobody on the field until the cards have opened
      this.opening = true;
    } else this.setTraps();
  }

  count(s) { return this.plan[s].length; }
  rate = () => (this.v.paused ? 0 : this.v.speed);

  // True while nobody has skipped the battle or tapped to hurry since this was called.
  fresh() {
    const token = this.v.token; const h = this.hurried;
    return () => token === this.v.token && h === this.hurried;
  }

  hurry() { if (this.busy && !this.v.paused) this.hurried++; }

  // Run one staged moment; a tap during it cuts it short. Resolves false only if the battle was skipped or replaced.
  async stage(run) {
    const token = this.v.token;
    this.busy = true;
    await run();
    if (token !== this.v.token) return false;
    this.busy = false;
    return true;
  }

  get seed() {
    const r = this.v.o.record;
    let h = (r.seed >>> 0) || 7;
    for (const u of this.v.log[0].units) for (const ch of u.cardId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h >>> 1;
  }

  // ---------- cards ----------

  addCard(s, c, kind) {
    const el = document.createElement('div');
    el.className = 'fcard';
    el.innerHTML = `<img class="px" alt="" draggable="false" src="${spriteUrl(fieldCard(kind))}">`;
    el.face = (k, turn = 0) => { const url = spriteUrl(fieldCard(k, turn)); const img = el.firstChild; if (img.getAttribute('src') !== url) img.src = url; };
    this.v.q(`[data-line="${s}"]`).appendChild(el);
    this.place(s, el, c.place);
    return el;
  }

  // Called by the viewer's formation: `spot(i)` gives the place of beast i. Your cards lie at the beasts' feet; the rival's a little higher, clear of the health bars in the row below.
  layout(s, spot) {
    this.spots = { ...this.spots, [s]: spot };
    for (const el of this.v.c.querySelectorAll(`[data-line="${s}"] .fcard`)) this.place(s, el, el.place);
  }

  place(s, el, place) {
    el.place = place;
    const spot = this.spots?.[s]; if (!spot) return;
    const sprite = this.v.q(`[data-line="${s}"] .bunit .bsprite`);
    const { x, y } = spot(place);
    el.style.left = `${x}%`;
    el.style.top = `${Math.round(y + (sprite ? sprite.offsetTop + sprite.offsetHeight * (this.v.isLeft(s) ? 0.84 : 0.4) : 60))}px`;
  }

  // The set trap cards. They can be looked at like the old trap icons: yours are told, the rival's stay a secret.
  setTraps() {
    for (const s of ['A', 'B']) for (const c of this.plan[s]) {
      if (c.kind !== 'trap' || this.traps[s][c.i] || this.v.sprung[s].has(c.i)) continue;
      const el = this.addCard(s, c, 'trap');
      el.classList.add('set');
      el.dataset.tip = `hidden:${s}:${c.i}`; el.tabIndex = 0;
      el.setAttribute('aria-label', `${this.v.o.names[s]}'s hidden trap card`);
      this.traps[s][c.i] = el;
    }
  }

  spotOf(el) {
    const b = boxIn(el, this.v.q('.stage'));
    return { x: b.x, y: b.y, scale: el.offsetWidth / 32 };     // .fcard is centred with margins, see style.css
  }

  fx(name, el, pal) {
    const stage = this.v.q('.stage'); const b = this.spotOf(el);
    return playCardFx(stage, name, { x: b.x + el.offsetWidth / 2, y: b.y + el.offsetHeight / 2, scale: b.scale }, pal, this.rate);
  }

  // Everything where the battle starts (or goes on): no loose cards, every beast out, traps set.
  settle() {
    const v = this.v;
    this.opening = false; this.busy = false;
    v.c.querySelectorAll('.cutin, .fcard:not(.set), .trapfx').forEach((x) => x.remove());
    for (const el of Object.values(v.els)) { el.classList.remove('out'); this.reveal(el, 1); }
    v.q('.arena').classList.remove('unborn');
    for (const s of ['A', 'B']) for (const i of v.sprung[s]) this.traps[s][i]?.remove();
    this.setTraps();
  }

  // ---------- the opening ----------

  async open() {
    const v = this.v;
    if (!this.opening && !(v.reduced && !this.greeted)) return true;
    this.greeted = true;
    const me = v.left; const you = me === 'A' ? 'B' : 'A';
    const a = v.tamer(me); const b = v.tamer(you);
    const lines = a && b ? faceOff(a, b, this.seed) : null;
    if (v.reduced) {
      for (const [s, line] of lines ? [[me, lines[0]], [you, lines[1]]] : []) {
        v.say({ text: `“${line}”`, sub: v.tamer(s).name, side: s });
        const said = this.say(v.tamer(s), line);
        if (!(await v.sleep(Math.max(1400 / v.speed, said * 1000 + 250)))) return false;
      }
      return true;
    }
    const ok = await this.stage(async () => {
      const fresh = this.fresh();
      v.say({ text: `${v.o.names[me]} vs ${v.o.names[you]}`, sub: 'Tap the field to skip the opening.' });
      if (lines) {
        await this.cut(me, lines[0], {}, fresh);
        if (fresh()) await this.cut(you, lines[1], {}, fresh);
      }
      if (fresh() && v.tall) await this.deal(fresh);
    });
    if (ok) this.settle();
    return ok;
  }

  // Both teams' cards fall, then open up.
  async deal(fresh) {
    const v = this.v; const H = v.q('.stage').clientHeight;
    const cards = [];
    for (const s of ['A', 'B']) for (const c of this.plan[s]) {
      const el = this.addCard(s, c, v.isLeft(s) ? 'mine' : 'rival');
      el.style.setProperty('--k', 0);
      cards.push({ ...c, s, el, img: el.firstChild, back: v.isLeft(s) ? 'mine' : 'rival', at: c.place * DROP.gap + (v.isLeft(s) ? 0 : DROP.gap / 2), up: -H * 0.75 });
    }
    const last = Math.max(0, ...cards.map((c) => c.at));
    const TUMBLE = [0, 0, 1, 2, 1, 0, 1, 2, 1, 0, 0];
    await timeline(last + DROP.fall + DROP.bounce + 160, (t) => {
      for (const c of cards) {
        const k = (t - c.at) / DROP.fall;
        c.img.style.visibility = k <= 0 ? 'hidden' : 'visible';
        c.el.style.setProperty('--k', Math.max(0, Math.min(1, k)));
        if (k <= 0) continue;
        c.el.style.zIndex = k < 1 ? 23 : '';                   // a falling card passes in front of those on the ground
        if (k < 1) {
          c.img.style.translate = `0 ${c.up * (1 - k * k)}px`;
          c.el.face(c.back, TUMBLE[Math.floor(k * TUMBLE.length)]);
          continue;
        }
        if (!c.down) { c.down = true; c.el.face(c.back); v.snd('cardLand'); this.fx('land', c.el); }
        const b = Math.min(1, (t - c.at - DROP.fall) / DROP.bounce);
        c.img.style.translate = `0 ${-Math.sin(Math.PI * b) * 7}px`;
      }
    }, this.rate, fresh);
    if (!fresh()) return;

    const start = (c) => c.place * RISE.gap + (v.isLeft(c.s) ? 0 : RISE.gap / 2);
    await timeline(Math.max(0, ...cards.map(start)) + RISE.up + RISE.fade + 80, (t) => {
      for (const c of cards) {
        const u = t - start(c);
        if (u < 0) continue;
        if (c.kind === 'trap') {                               // turns over once and comes up in the trap colours
          if (!c.go) { c.go = true; v.snd('trapSet'); this.fx('trap-set', c.el); }
          const f = Math.floor(u / FLIP);
          c.el.face(f < 3 ? c.back : 'trap', [0, 1, 2, 2, 1, 0][Math.min(5, f)]);
          c.img.style.translate = `0 ${-Math.sin(Math.PI * Math.min(1, u / (FLIP * 5))) * 9}px`;
          continue;
        }
        const unit = v.els[c.uid];
        if (!c.go) { c.go = true; unit.classList.add('out'); v.snd('summon'); this.fx('summon', c.el, GLOW[c.element] || GLOW.neutral); }
        this.reveal(unit, Math.min(1, u / RISE.up));
        c.el.style.opacity = u < RISE.up ? 1 : Math.max(0, 1 - (u - RISE.up) / RISE.fade);
      }
    }, this.rate, fresh);
  }

  // The beast is `k` of the way out of its card: head first, cut off at the card, glowing until it's all there.
  reveal(unit, k) {
    const sprite = unit.querySelector('.bsprite'); const img = sprite.querySelector('img');
    if (k >= 1) { sprite.style.clipPath = ''; img.style.translate = ''; img.style.filter = ''; img.style.animation = ''; return; }
    const step = 32;                                           // whole pixels of the sprite
    const e = k < 0.12 ? 0 : 1 - (1 - (k - 0.12) / 0.88) ** 1.7;
    sprite.style.clipPath = 'inset(-80% -40% 5% -40%)';
    img.style.animation = 'none';
    img.style.translate = `0 ${((step - Math.round(e * step)) / step) * 100}%`;
    img.style.filter = `brightness(${(1 + 1.3 * (1 - k)).toFixed(2)})`;
  }

  // ---------- cut-ins ----------

  async cut(s, line, opts, fresh) {
    const v = this.v; const tamer = v.tamer(s);
    if (!tamer) return;
    const said = this.say(tamer, line, IN / 1000 / v.speed);
    if (!opts.quiet) v.snd('whoosh');
    // The scene's clock runs at the battle's speed, the voice never does.
    const voice = said * 1000 * v.speed;
    const ms = Math.max(opts.ms || Math.max(1450, 950 + line.length * 26), voice && IN + voice + 260 + OUT);
    const whole = await talkCutIn(v.q('.stage'), { ...opts, tamer, name: v.o.names[s], line, left: v.isLeft(s), ms, voice }, this.rate, fresh);
    if (said) v.o.stopVoice?.();                               // cut short by a tap
    return whole && said > 0;
  }

  // Out loud, and how many seconds it takes. At double speed there's no time for a whole line, so it's a chirp.
  say(tamer, line, at = 0) {
    const v = this.v;
    return v.o.speak?.(tamer.id, v.speed > 1 ? null : line, { at }) || 0;
  }

  talk(s, line, opts = {}) { return this.stage(async () => { this.saidAll = await this.cut(s, line, { quiet: true, ...opts }, this.fresh()); }); }

  async winner() {
    const v = this.v; const r = v.o.record;
    const s = r.winnerId === r.a ? 'A' : 'B';
    const t = v.tamer(s);
    if (v.reduced || !t) return true;
    v.spotlight();
    v.say({ text: v.o.me === s ? 'You win! 🎉' : `${v.o.names[s]} wins! 🎉`, side: s }, true);
    if (!(await v.sleep(350 / v.speed))) return false;
    const ok = await this.talk(s, t.win, { title: '🏆 Winner!', ms: 2100, quiet: false });
    v.saidWin = ok && this.saidAll;                            // so the result card doesn't say it again
    return ok;
  }

  // ---------- a trap springs ----------

  async trap(e) {
    const v = this.v; const token = v.token;
    const n = v.sprung[e.side].size;
    const i = v.spring(e);
    const card = this.traps[e.side][i]; const tamer = v.tamer(e.side);
    v.snd('trap');
    if (v.reduced || !tamer) {
      card?.remove();
      v.banner(`🪤 TRAP!<br><small>${e.icon} ${esc(e.name)}</small>`, 1200 / v.speed, `trap side-${e.side}`);
      v.trapFx(e);
      await v.sleep(1200 / v.speed);
      return;
    }
    if (!(await this.talk(e.side, trapLine(tamer, this.seed, n), { title: `🪤 Trap: ${e.icon} ${e.name}`, ms: 1650 }))) return;
    if (!card || !v.tall) { v.trapFx(e); await v.sleep(1400 / v.speed); return; }

    const el = SPELLS_BY_ID[e.spell]?.element; const open = `open-${ELEMENTS[el] ? el : 'neutral'}`;
    delete card.dataset.tip; card.removeAttribute('tabindex'); v.hideTip?.();
    card.classList.add('sprung');
    await this.stage(async () => {
      const fresh = this.fresh();
      const img = card.firstChild;
      await timeline(FLIP * 6, (t) => {                         // up, over, and open
        const f = Math.min(5, Math.floor(t / FLIP));
        card.face(f < 3 ? 'trap' : open, [0, 1, 2, 2, 1, 0][f]);
        img.style.translate = `0 ${-Math.sin(Math.PI * Math.min(1, t / (FLIP * 6))) * 16}px`;
      }, this.rate, fresh);
    });
    if (token !== v.token) return;
    card.face(open); card.firstChild.style.translate = '';
    const icon = document.createElement('span');
    icon.className = 'ficon'; icon.textContent = e.icon;
    card.appendChild(icon);
    this.fx('trap-open', card, GLOW[el] || GLOW.neutral);
    v.snd('zap');
    if (!(await v.sleep(260 / v.speed))) return;
    v.trapFx(e, card);                                         // the spell flies out of the card to its target
    if (!(await v.sleep(520 / v.speed))) return;
    this.fx('vanish', card, GLOW[el] || GLOW.neutral);
    if (!(await v.sleep(60 / v.speed))) return;
    card.remove();
    await v.sleep(750 / v.speed);
  }
}
