// Booster Pack Tamers client. Local mode: you vs 3 bots in this browser (M2).
// Online mode (M3): the server runs the game; this client renders its view and sends actions.
import { randomSeed } from '../shared/rng.js';
import { CARDS, CARDS_BY_ID, ELEMENTS, ELEMENT_ORDER, ATTACK_ICONS } from '../shared/data/cards.js';
import { ABILITIES } from '../shared/data/abilities.js';
import { BATTLEFIELDS_BY_ID, SET_BONUSES, SPELLS_BY_ID, allowedSpells, setBonusElement } from '../shared/data/rules.js';
import { effectiveMana, validateLineup, cardAllowedOn } from '../shared/engine.js';
import { cardOf, sortByRarity, nextPackFor, tinkerNow, pickpocketNow, darkPactNow } from '../shared/draft.js';
import { ONLINE_PLAY, TUNING, RARITY_RANK } from '../shared/tuning.js';
import {
  createGame, teamOf, botsPickTamers, startDraft, draftRound, poolOf, poolCards, playMatch, rivalOf, rollConditions,
  botLineupFor, lineupOptions, afterDraftPerk, botsAfterDraft, affinityOf, spoilsOffer, takeSpoils,
} from '../shared/game.js';
import { botSpoilsPick, completeLineup, mostCommonElement } from '../shared/bots.js';
import { ART, spriteImg, installPixelStyles } from './sprites.js';
import { backdropUrl } from './backdrops.js';
import { BattleViewer } from './battle-view.js';
import { describe, abilityBadge, lineSpot } from './battle-text.js';
import { posterCorners, confetti, resultCard, battleTitle } from './battle-result.js';
import { sayAt } from './pako-lines.js';
import { setupDrag } from './drag.js';
import { setupLineupTips } from './lineup-tips.js';
import { lineupTip, spotTrouble } from './beast-tip.js';
import { setupTamerTips, tamerTip } from './tamer-tips.js';
import { turned, portrait } from '../shared/art/index.js';
import { TAMER_STORIES, shortName } from './tamer-lines.js';
import { PAKO, BOSS_TEAM, BOSS_HINTS, BOSS_KEY, createBossGame, bossLineup } from '../shared/boss.js';
import { wonTamers, recordWin, bossBeaten, beatBoss } from './trophies.js';
import { connect } from './net.js';
import { TAMERS, TAMERS_BY_ID } from '../shared/data/tamers.js';
import { simulate } from '../shared/engine.js';
import { coach } from '../shared/coach.js';
import { encodeReplay } from '../shared/replay.js';
import { VERSION } from '../shared/version.js';
import { qrSvg } from '../shared/qr.js';
import { cardHtml as cardHtmlBase } from './card-html.js';
import { glint } from './glint.js';
import { installFullscreen } from './fullscreen.js';
import { sfx, speak, stopVoice, loadVoice, playMusic, stopMusic, setSoundPaused, installSound } from './audio/index.js';

let ME = 0;
// Online state: the connection, the seat session (for reconnects) and the latest server view.
const net = { conn: null, session: null, view: null, deadlineAt: null, status: 'offline' };
const online = () => !!net.view;
const send = (msg) => {
  if (net.status === 'away') showAway();
  else if (!net.conn?.send(msg)) toast('Not connected — retrying…');
};
const app = document.getElementById('app');

const state = {
  screen: 'title',
  game: null,
  ui: {},          // per-screen scratch state (draft perk mode, picks in progress…)
  lineup: null,    // { monsters: [iid], spells: [id], spellElement }
  lineupError: '',
  stage: 'semi',
  key: null,
  match: null,
  otherSemi: null,
  spoils: null,    // { offer, winnerId, loserId } waiting for my choice
  news: [],        // short lines shown on the next screen (spoils taken, perks used…)
  playback: null,
};

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const me = () => state.game.players[ME];
const player = (id) => state.game.players[id];
const pako = (text, action = '') => `<div class="pako">${action ? `<button class="face secret" data-action="${action}" aria-label="Pako">${spriteImg('pako', 'px-pako')}</button>` : `<span class="face">${spriteImg('pako', 'px-pako', 'Pako')}</span>`}<span class="bubble"><span class="who">Pako:</span> ${text}</span></div>`;

// Card markup lives in card-html.js (shared with the How to Play page); here it knows your affinity.
const cardHtml = (inst, opts = {}) => cardHtmlBase(inst, { ...opts, affinity: state.game ? affinityOf(me()) : null });

function nameTag(id) {
  const p = player(id);
  return `${esc(p.name)}${p.tamer ? ` <span class="muted">(${ART[p.tamer.id] || ''} ${esc(p.tamer.name)})</span>` : ''}`;
}

const newsHtml = () => (state.news.length ? `<div class="news">${state.news.map((n) => `<div>📣 ${n}</div>`).join('')}</div>` : '');

// ---------- Title, Tamer pick, bracket ----------

// The main menu is a Sparkle Cup poster too (same night sky, frames and gold title as bracketHtml).
// Element pairs, each with the male Tamer on the left and the female one on the right.
const MENU_CAST = ['sunny-shield', 'lulu-lute', 'pippy-pocket', 'fifi-feather', 'big-bo', 'bonnie-bonk',
  'kiko-cog', 'nami-splash', 'rory-roar', 'gogo-grr', 'kuro-kage', 'mimi-moon'].map((id) => TAMERS_BY_ID[id]);
let menuShown = false;                        // the portraits pop in once per visit
const freshWins = new Set();                  // just won with: these turn from grey to color once, on the next visit to the menu
let freshBoss = false;                        // just beat Pako: he pops in with the trophy once
let newWin = null;                            // the Tamer this game's cup was the first for

// A Tamer is grey on the menu until you win the Sparkle Cup with them. Saved as soon as the final starts,
// so closing the page during it loses nothing; the champion page is the first to mention it.
function noteWin() {
  const { bracket } = state.game;
  const id = me().tamer?.id;
  if (bracket.champion !== ME || !recordWin(id)) return;
  newWin = id; freshWins.add(id);
}
function renderTitle() {
  const name = localStorage.getItem('tamers.name') || '';
  const code = new URLSearchParams(location.search).get('room') || '';
  const half = MENU_CAST.length / 2;
  const won = wonTamers();
  const cast = (list, side) => `<div class="menu-cast ${side}">${list.map((t, i) => `<button class="menu-tamer el-${t.element}${won.has(t.id) ? ' won' : ''}${freshWins.has(t.id) ? ' fresh' : ''}" style="--n:${i}" data-action="meet-tamer" data-id="${t.id}" title="Meet ${t.name}" aria-label="Meet ${t.name} (${won.has(t.id) ? 'champion' : 'not won yet'})">
      <span class="cup-frame">${spriteImg(portrait(t.id), 'px-cup')}</span><span class="menu-name">${esc(t.name)}</span></button>`).join('')}</div>`;
  const hello = won.size === MENU_CAST.length ? `You won the Sparkle Cup with all ${won.size} Tamers! You’re amazing~! ✨ Tap one to say hi!`
    : `Welcome to the Sparkle Cup~! ✨ Win it with a Tamer to bring back their colors! <b>${won.size}&nbsp;of&nbsp;${MENU_CAST.length}</b> so far. Tap one to meet them!`;
  app.innerHTML = `<div class="panel poster center menu${menuShown ? '' : ' reveal'}${ONLINE_PLAY ? '' : ' solo'}">
    ${posterCorners}
    <div class="menu-head"><button class="secret${freshBoss ? ' fresh' : ''}" data-action="boss" aria-label="${bossBeaten() ? 'Pako with the trophy' : 'Trophy'}">${bossBeaten() ? spriteImg('pako-cup', 'px-trophy prize') : spriteImg('cup', 'px-trophy')}</button><h1 class="cup-title"><small>Booster Pack</small>Tamers</h1></div>
    ${cast(MENU_CAST.slice(0, half), 'left')}
    ${cast(MENU_CAST.slice(half), 'right')}
    <div class="home">
      ${pako(`<span class="hello">${hello}</span>${won.size ? ' <b class="dare">Tap me to challenge me!</b>' : ''}`, 'boss')}
      ${ONLINE_PLAY ? `<label>Your name <input id="name" maxlength="16" value="${esc(name)}" placeholder="Tamer"></label>` : ''}
      <div class="home-row">
        ${ONLINE_PLAY ? `<div class="home-box"><h3>Play with friends</h3>
          <button data-action="create">Create a room</button>
          <div class="join"><input id="code" maxlength="5" value="${esc(code)}" placeholder="CODE" aria-label="Room code"><button class="ghost" data-action="join">Join</button></div>
          <p class="small">Up to 4 players. Bots fill empty seats.</p>
        </div>` : ''}
        <div class="home-box"><h3>Practice</h3>
          <button data-action="new-game">Play vs 3 bots</button>
          <p class="small">${ONLINE_PLAY ? 'Runs in this browser only.' : 'Playing with friends is closed for now.'}</p>
        </div>
      </div>
      <div class="home-links">
        <a class="button ghost" href="howto.html">📖 How to play</a>
        <button class="ghost" data-action="share-game">📱 Share the game</button>
      </div>
    </div>
    <div class="menu-foot"><div class="home-update"><button class="ghost small update-btn" data-action="check-update">🔄 Check for updates</button>
      <p class="update-msg small" aria-live="polite"></p></div>
    <a class="foot-link" href="about.html">About &amp; privacy</a>
    <p class="version small">Version ${VERSION}</p></div>
  </div>`;
  menuShown = true; freshWins.clear(); freshBoss = false;
}

// The passive, signature and draft perk, one line each.
const tamerText = (t, perk = true) => [['💪', 'Passive', t.passiveText], ['🌟', t.signature.name, t.signature.text], ...(perk ? [['🎴', t.perk.name, t.perk.text]] : [])]
  .map(([icon, name, text]) => `<span class="pick-line"><b>${icon} ${esc(name)}</b>${esc(text)}</span>`).join('');
const tamerDiscount = (t) => `<em>${ELEMENTS[t.element].icon} ${ELEMENTS[t.element].name} cards −1 💎</em>`;

// Who is this Tamer? Opens from the portraits on the main menu. Grey until you've won with them, like there.
// turn: 'prev' or 'next' when one of the arrows brought us here, so the keyboard stays on it.
function meetTamer(id, turn) {
  const t = TAMERS_BY_ID[id];
  const won = wonTamers().has(id);
  const at = MENU_CAST.indexOf(t);
  const arrow = (way, step, sign) => {
    const to = MENU_CAST[(at + step + MENU_CAST.length) % MENU_CAST.length];
    return `<button class="ghost meet-turn" data-action="meet-tamer" data-id="${to.id}" data-turn="${way}" aria-label="Meet ${to.name}" title="${to.name}">${sign}</button>`;
  };
  openOverlay(`<div class="meet el-${t.element}${won ? ' won' : ''}">
    <div class="meet-head">${arrow('prev', -1, '‹')}<h2 class="cup-title">${esc(t.name)}</h2>${arrow('next', 1, '›')}</div>
    <div class="meet-who"><div class="cup-frame">${spriteImg(portrait(id), 'px-cup', t.name)}</div><i>“${esc(t.intro)}”</i></div>
    <div class="meet-text"><p class="meet-race">${esc(t.race)} ${tamerDiscount(t)}</p>
      <p class="meet-story">${esc(TAMER_STORIES[id])}</p>${tamerText(t)}</div>
    <p class="meet-goal">${won ? `🏆 You won the Sparkle Cup with ${esc(shortName(t))}!` : `🏆 Win the Sparkle Cup with ${esc(shortName(t))} to bring back their colors.`}</p>
  </div>`);
  if (turn) document.querySelector(`#overlay [data-turn="${turn}"]`).focus();
  speak(id, t.intro, { patient: true });
}

// ---------- The secret boss (../shared/boss.js) ----------

// Behind Pako on the main menu, or the trophy: pick a Tamer you've won the cup with.
let bossTamer = null;
let bossLosses = 0;
function bossDoor(id = bossTamer) {
  const won = wonTamers();
  if (!won.size) { toast('Pako: Hehe, that tickles~! Win the Sparkle Cup first, then come back~'); return; }
  bossTamer = won.has(id) ? id : MENU_CAST.find((t) => won.has(t.id)).id;
  const t = TAMERS_BY_ID[bossTamer];
  const tile = (x) => `<button class="menu-tamer el-${x.element}${won.has(x.id) ? ' won' : ''}${x === t ? ' on' : ''}" data-action="boss-tamer" data-id="${x.id}" ${won.has(x.id) ? `aria-pressed="${x === t}"` : 'disabled'}
      title="${won.has(x.id) ? x.name : `Win the Sparkle Cup with ${x.name} first`}" aria-label="${x.name}${won.has(x.id) ? '' : ' (locked)'}"><span class="cup-frame">${spriteImg(portrait(x.id), 'px-cup')}${won.has(x.id) ? '' : '<i class="boss-lock">🔒</i>'}</span></button>`;
  openOverlay(`<div class="boss">
    <div class="boss-head el-neutral"><div class="cup-frame">${spriteImg(portrait(PAKO.id), 'px-cup', 'Pako with a crown')}</div>
      <div><h2 class="cup-title"><small>${bossBeaten() ? 'Again?!' : 'You found me!'}</small>Secret Boss</h2>
      <p>“I’ve got all 6 legendaries~! Bring any other beasts. No mana limit!”</p></div></div>
    <div class="boss-team">${BOSS_TEAM.map((c) => spriteImg(c, 'px-boss', CARDS_BY_ID[c].name)).join('')}</div>
    <h3>Who will challenge Pako?</h3>
    <div class="boss-cast">${MENU_CAST.map(tile).join('')}</div>
    <div class="boss-who el-${t.element}"><b>${esc(t.name)}</b>${tamerText(t, false)}</div>
    <button class="boss-go" data-action="boss-start">Challenge Pako! ⚔️</button>
  </div>`);
  document.querySelector(`#overlay [data-id="${bossTamer}"]`).focus({ preventScroll: true });
}

// ---------- Sharing by link and QR code ----------

// The address friends should open. On "localhost" (the host's own computer) phones can't reach that,
// so the server tells us the computer's Wi-Fi address instead (it only answers requests from this computer).
let shareBase = location.origin + location.pathname.replace(/[^/]*$/, '');
let shareNote = '';
const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
async function resolveShareBase() {
  if (!isLocalHost) return;
  try {
    const { urls } = await (await fetch('/lan')).json();
    if (urls?.length) shareBase = `${urls[0]}${location.pathname.replace(/[^/]*$/, '')}`;
    else shareNote = 'This computer isn’t on a network, so phones can’t reach it yet.';
  } catch {
    shareNote = 'Phones can’t open “localhost”. Use this computer’s Wi-Fi address instead.';
  }
  if (state.screen === 'room') render();
}
const inviteLink = (code) => `${shareBase}?room=${code}`;

function shareGame() {
  const url = shareBase;
  openOverlay(`<div class="share-card center">
    <h2 class="cup-title"><small>Booster Pack Tamers</small>Share the game</h2>
    <p class="muted">Scan with a phone camera to open the game.</p>
    <div class="qr-box">${qrSvg(url, { label: `QR code for ${url}` })}</div>
    <p class="small"><code class="share-url">${esc(url)}</code> <button class="small ghost" data-action="copy-text" data-text="${esc(url)}">Copy</button></p>
    ${shareNote ? `<p class="warn small">${esc(shareNote)}</p>` : ''}
    ${isLocalHost ? '<p class="muted small">Phones must be on the same Wi-Fi as this computer.</p>' : ''}
  </div>`);
}

function renderRoom() {
  const v = net.view;
  const meHost = v.host === v.you;
  const link = inviteLink(v.code);
  const glow = ['fire', 'water', 'wind', 'spooky'];   // each seat glows in its own colour
  const slots = Array.from({ length: TUNING.PLAYERS }, (_, k) => {
    const s = v.seats[k];
    if (!s) return '<div class="seat empty"><span class="seat-face">🤖</span><b>Empty seat</b><span>A bot will join</span></div>';
    const status = !s.connected ? '<span class="off">offline</span>' : k === v.host ? '<span>Host</span>' : s.ready ? '<span class="yes">✔ Ready</span>' : '<span>Not ready</span>';
    return `<div class="seat el-${glow[k % glow.length]}${k === v.you ? ' me' : ''}">${k === v.you ? '<span class="cup-you">YOU</span>' : ''}
      <span class="seat-face">${k === v.host ? '👑' : '🙂'}</span><b>${esc(s.name)}</b>${status}</div>`;
  }).join('');
  const others = v.seats.filter((s, k) => k !== v.host);
  const gone = others.filter((s) => !s.connected).map((s) => s.name);
  const allReady = others.every((s) => s.ready && s.connected);
  app.innerHTML = `<div class="panel poster poster-page room">${posterCorners}
    <h2 class="cup-title"><small>Sparkle Cup</small>Lobby</h2>
    ${pako('Gather your friends~! Share the code and press Start when everyone is ready.')}
    <div class="room-invite poster-box"><h3>Invite your friends</h3>
      <div class="qr-box small-qr">${qrSvg(link, { label: `QR code to join room ${v.code}` })}</div>
      <div class="room-how"><div class="room-code"><span>Room code</span> <b>${esc(v.code)}</b></div>
        <p>Scan to join on a phone, or send the invite link:</p>
        <p><code>${esc(link)}</code> <button class="small ghost" data-action="copy-link">Copy</button></p></div>
    </div>
    ${shareNote ? `<p class="warn small">${esc(shareNote)}</p>` : ''}
    <div class="seats">${slots}</div>
    <div class="actions">
      ${meHost
        ? `<button data-action="start-online" ${allReady ? '' : 'disabled'}>Start! (${v.seats.length} ${v.seats.length === 1 ? 'player' : 'players'} + ${TUNING.PLAYERS - v.seats.length} bots)</button>`
        : `<button data-action="ready">${v.seats[v.you].ready ? 'Not ready' : 'I’m ready!'}</button>`}
      <button class="ghost" data-action="leave">Leave</button>
      ${meHost && !allReady ? `<span class="muted small">${gone.length ? `${esc(gone.join(', '))} lost connection. Their seat is kept for a minute…` : 'Waiting for everyone to be ready…'}</span>` : ''}
    </div>
  </div>`;
}

const WAIT_TEXT = {
  TAMER_PICK: 'Everyone is choosing a Tamer…',
  BRACKET: 'Waiting for everyone to see the bracket…',
  DRAFT: 'Pick locked in! Waiting for the others to pick…',
  AFTER_DRAFT: 'Waiting for after-draft perks…',
  SEMI_LINEUP: 'Lineup locked in! Waiting for the others…',
  FINAL_LINEUP: 'The finalists are building their lineups…',
  SEMI_BATTLE: 'Waiting for the others to finish watching…',
  FINAL_BATTLE: 'Waiting for the others to finish watching…',
  SPOILS: 'The winners are choosing their Spoils…',
};

const WAIT_TITLE = { BRACKET: 'Get Ready!', AFTER_DRAFT: 'Almost There!', SEMI_LINEUP: 'Locked In!', FINAL_LINEUP: 'Get Ready!' };

function renderWaiting() {
  const v = net.view;
  const who = v.seats.map((s, k) => (v.pending[k] ? `${esc(s.name)}${s.connected || !s.human ? '' : ' (offline)'}` : null)).filter(Boolean);
  const g = state.game;
  const picks = g?.draft ? poolOf(g, ME) : [];
  if (v.phase === 'DRAFT' && g?.draft) {      // between picks: the same poster, so the page doesn't jump
    app.innerHTML = `<div class="panel poster draft">${posterCorners}
      ${draftHead('Pick locked in!')}
      ${pako(WAIT_TEXT.DRAFT)}
      <div class="draft-main"><p class="draft-wait">Waiting for<b>${who.join(', ') || '…'}</b></p>${newsHtml()}</div>
      ${draftTray(picks)}</div>`;
    return;
  }
  if (v.phase === 'TAMER_PICK') {
    const t = g?.players?.[ME]?.tamer;
    app.innerHTML = `<div class="panel poster pick waiting">${posterCorners}
      <h2 class="cup-title"><small>Tamer locked in!</small>Get Ready!</h2>
      ${pako(WAIT_TEXT.TAMER_PICK)}
      ${t ? `<div class="pick-mine el-${t.element}"><div class="cup-frame">${spriteImg(portrait(t.id), 'px-cup', t.name)}</div><b>${esc(t.name)}</b></div>` : ''}
      <p class="draft-wait">Waiting for<b>${who.join(', ') || '…'}</b></p></div>`;
    return;
  }
  // Everything else: who you're waiting for, the bracket so far, and your cards.
  app.innerHTML = `<div class="panel poster poster-page wait-page">${posterCorners}
    <h2 class="cup-title"><small>${esc(v.phaseLabel)}</small>${WAIT_TITLE[v.phase] || 'Hang On!'}</h2>
    ${pako(WAIT_TEXT[v.phase] || 'Just a moment~')}
    <p class="draft-wait">Waiting for<b>${who.join(', ') || '…'}</b></p>
    ${newsHtml()}
    ${g?.bracket ? bracketHtml() : ''}
    ${picks.length ? cardTray('My cards', sortByRarity(picks)) : ''}
  </div>`;
}

// Three big Tamer posters to choose from, in the same night-sky look as the bracket.
function renderTamerPick() {
  const won = wonTamers();
  const card = (t, i) => `<button class="pick-card el-${t.element}" data-action="pick-tamer" data-i="${i}" style="--n:${i}">
      <span class="cup-frame">${spriteImg(portrait(t.id), 'px-cup', t.name)}${won.has(t.id) ? `<i class="pick-won" role="img" aria-label="You won the cup with ${t.name}" title="You won the Sparkle Cup with ${t.name}">🏆</i>` : ''}</span>
      <span class="pick-who"><b>${esc(t.name)}</b><span>${esc(t.race)}</span>${tamerDiscount(t)}</span>
      <span class="pick-text">${tamerText(t)}</span>
      <i class="pick-quote">“${esc(t.intro)}”</i>
      <span class="pick-go">Pick ${esc(t.name.split(' ')[0])}</span></button>`;
  const key = me().dealt.map((t) => t.id).join();
  const reveal = pickShown !== key; pickShown = key;
  app.innerHTML = `<div class="panel poster pick${reveal ? ' reveal' : ''}">${posterCorners}
    <h2 class="cup-title"><small>Who will you be?</small>Pick a Tamer!</h2>
    ${pako('You were dealt 3 Tamers. Nobody else can get these~')}
    <div class="pick-cards">${me().dealt.map(card).join('')}</div>
  </div>`;
}
let pickShown = '';                           // the cards pop in once per deal

// The Sparkle Cup poster: a semifinal on each side, glowing lines into the final in the middle, the cup on top.
// Used on the bracket page, in the 🏆 overlay, while waiting and on the results page.
function bracketHtml({ reveal = false } = {}) {
  const b = state.game.bracket;
  // No spoilers: while a battle is still playing, hide that round's results.
  const watching = state.screen === 'battle' && viewer && !viewer.done ? state.match?.stage : null;
  const semiWinners = watching === 'semi' ? [null, null] : b.semiWinners;
  const champion = watching ? null : b.champion;
  const face = (id, cls) => { const t = player(id).tamer; return t ? spriteImg(portrait(t.id), cls, t.name) : ''; };
  const out = (id, i) => (semiWinners[i] != null && semiWinners[i] !== id) || (champion != null && champion !== id);

  const entrant = (id, i, k) => {
    const p = player(id); const t = p.tamer;
    const won = semiWinners[i] === id;
    return `<div class="cup-card el-${t?.element || 'neutral'}${id === ME ? ' me' : ''}${out(id, i) ? ' out' : ''}${won ? ' won' : ''}" style="--n:${i * 2 + k}"${t ? ` data-player="${id}" tabindex="0" role="button" aria-label="${esc(p.name)}, ${esc(t.name)}: tips"` : ''}>
      <div class="cup-frame">${face(id, 'px-cup') || '<span class="cup-q">?</span>'}${id === ME ? '<span class="cup-you">YOU</span>' : ''}${t ? '<span class="cup-tip" aria-hidden="true">💡</span>' : ''}</div>
      <div class="cup-name"><b>${esc(p.name)}</b><span>${t ? esc(t.name) : 'picking…'}</span>${t ? `<span class="cup-perk">🎴 ${esc(t.perk.name)}</span>` : ''}</div></div>`;
  };
  const facts = (key) => {
    const c = state.game.conditions[key];
    const r = watching === 'semi' || (watching === 'final' && key === 'final') ? null : state.game.results.find((x) => x.key === key);
    return `${c ? `<span>${BATTLEFIELDS_BY_ID[c.battlefield].icon} 💎${c.manaCap}</span>` : ''}${r ? `<span>${r.result?.rounds ?? r.rounds} rounds</span>` : ''}`;
  };
  const side = (i) => `<div class="cup-side s${i}">${entrant(b.semis[i][0], i, 0)}
      <div class="cup-vs"><b>VS</b><small>Semifinal ${i + 1}</small>${facts(`semi${i}`)}</div>${entrant(b.semis[i][1], i, 1)}</div>`;
  // The lines: a winner's path lights up gold.
  const lines = (i) => { const w = semiWinners[i];
    return `<div class="cup-lines s${i}" aria-hidden="true"><i class="arm up${w != null && w === b.semis[i][0] ? ' lit' : ''}"></i><i class="arm down${w != null && w === b.semis[i][1] ? ' lit' : ''}"></i><i class="stem${w != null ? ' lit' : ''}"></i></div>`; };
  const slot = (i) => { const w = semiWinners[i];
    return w == null ? `<div class="cup-slot"><span class="cup-q">?</span><b>Winner ${i + 1}</b></div>`
      : `<div class="cup-slot in el-${player(w).tamer.element}${champion != null && champion !== w ? ' out' : ''}">${face(w, 'px-slot')}<b>${esc(player(w).name)}</b></div>`; };
  const top = champion != null
    ? `<div class="cup-top won el-${player(champion).tamer.element}"><span class="cup-crown">👑</span><div class="cup-frame">${face(champion, 'px-cup')}</div><small>Champion</small><b>${esc(player(champion).name)}</b></div>`
    : `<div class="cup-top">${spriteImg('cup', 'px-trophy', 'Sparkle Cup')}<small>Champion</small><b>???</b></div>`;
  const foot = champion != null ? `${esc(player(champion).name)} wins the Sparkle Cup!`
    : semiWinners.every((w) => w != null) ? `The final: ${esc(player(semiWinners[0]).name)} vs ${esc(player(semiWinners[1]).name)}`
      : 'Only one Tamer takes the cup!';
  return `<div class="cup${reveal ? ' reveal' : ''}"><i class="cup-corner"></i><i class="cup-corner"></i><i class="cup-corner"></i><i class="cup-corner"></i>
    <h2 class="cup-title">${champion != null ? '<small>We have a champion!</small>Sparkle Cup' : '<small>Who wins the</small>Sparkle Cup?'}</h2>
    <div class="cup-tree">${side(0)}${lines(0)}<div class="cup-mid">${top}
      <div class="cup-final"><em>Final</em>${slot(0)}<span class="cup-x">VS</span>${slot(1)}</div><div class="cup-facts">${facts('final')}</div></div>${lines(1)}${side(1)}</div>
    <p class="cup-foot">${foot}</p></div>`;
}

let revealed = '';                            // the reveal plays once per bracket, not on every refresh (online)
function renderBracket() {
  const rival = player(rivalOf(state.game, ME));
  const key = JSON.stringify([state.game.bracket.semis, state.game.players.map((p) => [p.name, p.tamer?.id])]);
  const reveal = revealed !== key; revealed = key;
  app.innerHTML = `<div class="panel cup-page">
    ${pako(`Bracket reveal! Your semifinal rival is <b>${esc(rival.name)}</b> with ${esc(rival.tamer.name)}. Tap a Tamer for tips~`)}
    ${bracketHtml({ reveal })}
    ${newsHtml()}
    <div class="actions"><button data-action="start-draft">Open my pack!</button></div>
  </div>`;
  if (!online()) state.news = [];
}

// ---------- Draft ----------

const PERK_MODES = { encore: 'encore', intimidate: 'intimidate', poisonedGift: 'gift', pickpocket: 'pickpocket' };

function perkPanel() {
  const d = state.game.draft;
  const perk = me().tamer.perk;
  const used = d.perkUsed[ME];
  const ui = state.ui;
  let button = '';
  let hint = '';
  if (used) hint = '<span class="muted">Used ✔</span>';
  else if (perk.id === 'keenEye') hint = d.pickNo === 0 ? 'Bonus cards are shown below — click one to take it instead.' : '<span class="muted">Only on pick 1.</span>';
  else if (perk.id === 'tinker') button = '<button class="small" data-action="perk">🔧 Reroll the lowest-rarity card</button>';
  else if (perk.id === 'darkPact') button = '<button class="small" data-action="perk">👁️ Peek at the next pack</button>';
  else if (PERK_MODES[perk.id]) {
    button = `<button class="small ${ui.mode ? '' : 'ghost'}" data-action="perk">${ui.mode ? 'Cancel' : `Use ${esc(perk.name)}`}</button>`;
    if (ui.mode === 'encore') hint = ui.first == null ? 'Click your first card…' : 'Now click a second card to take too.';
    if (ui.mode === 'intimidate') hint = ui.first == null ? 'Click the card you want…' : 'Now click a card to burn from the pack you pass.';
    if (ui.mode === 'gift') hint = ui.first == null ? 'Click the card you want…' : 'Now click a card to mark with −1 health for the next player.';
    if (ui.mode === 'pickpocket') hint = ui.give == null ? 'Click one of <b>your</b> picks to give away…' : 'Now click a card in the pack to take.';
  } else hint = '<span class="muted">This perk works after the draft.</span>';
  return `<div class="perkbar poster-box"><h3>🎴 ${esc(perk.name)}</h3><span>${esc(perk.text)}</span>${hint ? `<span class="hint">${hint}</span>` : ''}${button}</div>`;
}

function elementTally(insts) {
  const counts = {};
  for (const inst of insts) counts[CARDS_BY_ID[inst.id].element] = (counts[CARDS_BY_ID[inst.id].element] || 0) + 1;
  return ELEMENT_ORDER.filter((el) => counts[el]).map((el) => `${ELEMENTS[el].icon}×${counts[el]}`).join(' ') || '—';
}

// The pack page is a Sparkle Cup poster too: you and your rival at the top, the pack in the middle, your picks below.
// You and your rival face to face, with a gold title between you (pack and lineup pages).
function posterHead(small, title, rivalId, below = '') {
  const face = (id, tag) => { const p = player(id); const t = p.tamer;
    return `<div class="cup-card el-${t?.element || 'neutral'}${id === ME ? ' me' : ''}"><div class="cup-frame">${t ? spriteImg(portrait(t.id), 'px-cup', t.name) : ''}<span class="cup-you">${tag}</span></div>
      <div class="cup-name"><b>${esc(p.name)}</b><span>${t ? esc(t === PAKO ? t.race : t.name) : ''}</span></div></div>`; };
  return `<div class="draft-head">${face(ME, 'YOU')}
    <div class="draft-title"><h2 class="cup-title"><small>${small}</small>${title}</h2>${below}</div>
    ${face(rivalId, 'RIVAL')}</div>`;
}
function draftHead(small) {
  const done = state.game.draft?.pickNo ?? 0;
  const pips = Array.from({ length: TUNING.PICKS_PER_PLAYER }, (_, i) => `<i class="${i < done ? 'done' : i === done ? 'now' : ''}"></i>`).join('');
  return posterHead(small, 'Pack Time!', rivalOf(state.game, ME), `<div class="draft-pips" aria-hidden="true">${pips}</div>`);
}
// A gold-framed row of small cards (pack, after-draft perk and waiting pages).
function cardTray(title, cards, { opts = () => ({}), empty = 0, cls = '' } = {}) {
  return `<div class="draft-tray poster-box ${cls}"><h3>${title}${cards.length ? ` · ${elementTally(cards)}` : ''}</h3>
    <div class="tray">${cards.map((inst) => cardHtml(inst, { mini: true, ...opts(inst) })).join('')}${'<span class="tray-slot">?</span>'.repeat(empty)}</div></div>`;
}
function draftTray(picks) {
  const ui = state.ui;
  return cardTray('My picks', picks, {
    empty: Math.max(0, TUNING.PICKS_PER_PLAYER - picks.length),
    opts: (inst) => ({ tip: `draft:${inst.iid}`, ...(ui.mode === 'pickpocket' ? { attrs: `data-action="my-pick" data-iid="${inst.iid}"`, cls: `pickable ${ui.give === inst.iid ? 'selected' : ''}` } : {}) }),
  });
}

function renderDraft() {
  const g = state.game;
  const d = g.draft;
  const pack = d.packs[ME];
  const picks = poolOf(g, ME);
  const ui = state.ui;
  const myEvents = d.events.filter((e) => e.player !== ME && ['intimidate', 'poisonedGift', 'pickpocket', 'tinker'].includes(e.perk));
  const bonus = !d.perkUsed[ME] && d.pickNo === 0 ? d.bonus[ME] : [];
  const packKey = `${d.pickNo}:${pack.map((c) => c.iid).join(',')}`;
  app.innerHTML = `<div class="panel poster draft">${posterCorners}
    ${draftHead(`Pick ${d.pickNo + 1} of ${TUNING.PICKS_PER_PLAYER}`)}
    ${pako(pack.some((c) => CARDS_BY_ID[c.id].rarity === 'legendary') ? sayAt('legendaryPull', d.pickNo)
      : d.pickNo === 0 ? 'Pick 1 card, then the pack goes to the player on your left~' : `${sayAt('draftPick', d.pickNo)} Here comes the next pack from the right!`)}
    ${perkPanel()}
    <div class="draft-main${bonus.length || ui.peek ? ' more' : ''}"><div class="pack ${packKey !== lastPackKey ? 'pack-in' : ''}">${pack.map((inst, i) => cardHtml(inst, {
      attrs: `data-action="draft-pick" data-i="${i}" style="--i:${i}"`, tip: `draft:${inst.iid}`,
      cls: `pickable ${ui.first === i ? 'selected' : ''}`,
    })).join('')}</div>
    ${bonus.length ? `<h3 class="draft-sub">👀 Keen Eye bonus cards</h3><div class="pack">${bonus.map((inst, i) => cardHtml(inst, { attrs: `data-action="bonus-pick" data-i="${i}"`, tip: `draft:${inst.iid}`, cls: 'pickable bonus' })).join('')}</div>` : ''}
    ${ui.peek ? `<h3 class="draft-sub">👁️ Dark Pact: coming to you next (before your neighbor picks)</h3><div class="pack peek">${ui.peek.map((inst) => cardHtml(inst, { tip: `draft:${inst.iid}` })).join('')}</div>` : ''}
    ${myEvents.length ? `<p class="draft-rumor small">Rumors: someone used ${[...new Set(myEvents.map((e) => esc(e.text.split(':')[0])))].join(', ')} this draft…</p>` : ''}</div>
    <p class="small lu-hint"><span class="by-touch">Tap to pick. <b>Hold for details.</b></span><span class="by-mouse">Click to pick. <b>Point at a card for details.</b></span></p>
    ${draftTray(picks)}
  </div>`;
  if (packKey !== lastPackKey) {
    lastPackKey = packKey;
    glint();
    sfx(d.pickNo === 0 ? 'packOpen' : 'flip');
    const legend = pack.find((c) => CARDS_BY_ID[c.id].rarity === 'legendary' && !celebrated.has(c.iid));
    if (legend) { celebrated.add(legend.iid); legendaryFanfare(CARDS_BY_ID[legend.id]); }
  }
}

let lastPackKey = '';
const celebrated = new Set();

// Full-screen rainbow burst when a legendary shows up in your pack.
function legendaryFanfare(card) {
  const el = document.getElementById('fanfare');
  if (!el) return;
  const sparkles = Array.from({ length: 14 }, (_, k) => `<i style="--a:${k * 26}deg;--d:${(k % 5) * 90}ms"></i>`).join('');
  el.innerHTML = `<div class="rays"></div><div class="fan-card">${sparkles}
    ${spriteImg(card.id, 'px-big', card.name)}
    <div class="fan-title">LEGENDARY!</div><div class="fan-name">${esc(card.name)}</div>
    <div class="muted small">${esc(card.quote)}</div></div>`;
  el.hidden = false;
  sfx('legendaryPull');
  el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  clearTimeout(legendaryFanfare.t);
  legendaryFanfare.t = setTimeout(() => { el.hidden = true; }, 2800);
}

function submitPick(choice) {
  sfx('pick');
  if (online()) { send({ type: 'draftPick', choice }); state.ui = {}; return; }
  draftRound(state.game, { [ME]: choice });
  state.ui = {};
  if (state.game.draft.done) finishDraft(); else render();
}

function finishDraft() {
  botsAfterDraft(state.game);
  for (const p of state.game.players) {
    if (p.isBot && ['heavyLifter', 'tidePool', 'forge', 'versatile'].includes(p.tamer.perk.id)) {
      state.news.push(`${esc(p.name)} used ${esc(p.tamer.perk.name)}.`);
    }
  }
  const perk = me().tamer.perk.id;
  if (['forge', 'heavyLifter', 'tidePool', 'versatile'].includes(perk) && !state.game.draft.perkUsed[ME]) {
    state.ui = {};
    state.screen = 'perk';
    render();
  } else goLineup('semi');
}

// ---------- After-draft perk ----------

function renderPerk() {
  const tamer = me().tamer; const perk = tamer.perk;
  const pool = sortByRarity(poolOf(state.game, ME));
  const done = state.game.draft.perkUsed[ME];
  const choose = (inst) => ({ attrs: `data-action="after-perk" data-iid="${inst.iid}"`, cls: 'pickable' });
  let text = esc(perk.text);
  let buttons = '';
  let opts;                                   // set when you choose one of your cards
  if (done) text = `<b class="perk-done">${state.ui.result || 'Done!'}</b>`;
  else if (perk.id === 'forge') {
    text = 'Pick a common to give it +1 attack and +1 health.';
    opts = (inst) => (CARDS_BY_ID[inst.id].rarity === 'common' ? choose(inst) : { cls: 'used' });
  } else if (perk.id === 'tidePool') {
    text = 'Pick a card to swap it for a random card of the same rarity.';
    opts = choose;
  } else if (perk.id === 'heavyLifter') {
    text = 'Grab a 7th card: a random common from the reserve.';
    buttons = '<button data-action="after-perk">💪 Lift!</button>';
  } else if (perk.id === 'versatile') {
    const best = mostCommonElement(pool);
    text = 'Choose which element gets your affinity (its cards cost 1 less mana).';
    buttons = ELEMENT_ORDER.map((el) => `<button class="${el === best ? '' : 'ghost'}" data-action="after-perk" data-el="${el}">${ELEMENTS[el].icon} ${ELEMENTS[el].name}</button>`).join('');
  }
  app.innerHTML = `<div class="panel poster poster-page perk-page">${posterCorners}
    <div class="page-head el-${tamer.element}"><div class="cup-frame">${spriteImg(portrait(tamer.id), 'px-cup', tamer.name)}</div>
      <h2 class="cup-title"><small>${esc(tamer.name)}’s perk</small>${esc(perk.name)}</h2></div>
    ${pako(`Draft done! Time for your ${esc(perk.name)}~`)}
    <div class="perk-box poster-box"><h3>${done ? '✔ Done' : '🎴 Your move'}</h3><p>${text}</p>${buttons ? `<div class="actions">${buttons}</div>` : ''}</div>
    ${cardTray(opts ? 'Pick a card' : 'My cards', pool, { opts, cls: 'big' })}
    <div class="actions">${done ? '<button data-action="to-lineup">Continue</button>' : '<button class="ghost" data-action="to-lineup">Skip</button>'}</div>
  </div>`;
}

// ---------- Lineup ----------

function opponentId() {
  const g = state.game;
  if (state.stage === BOSS_KEY) return 1;
  if (state.stage === 'semi') return rivalOf(g, ME);
  return g.bracket.semiWinners.find((id) => id !== ME);
}
const myCond = () => state.game.conditions[state.key];

// You pick your own team: nothing is chosen until you tap a beast (or Suggest).
function emptyLineup() {
  state.lineup = { monsters: [], spells: [], spellElement: null };
  state.lineupError = '';
  state.luSel = null;
  state.luTab = 'beasts';
  state.luSent = false;
}

// Online, just before the time runs out: send what you picked, with the free slots filled in.
// With nothing picked (or a lineup that isn't allowed) the server plays the suggested one.
function sendLateLineup() {
  if (state.screen !== 'lineup' || state.luSent || !net.deadlineAt || net.deadlineAt - Date.now() > 2500) return;
  state.luSent = true;
  const L = state.lineup;
  if (!L.monsters.length && !L.spells.length) return;
  const opts = lineupOptions(state.game, ME, myCond(), L.spellElement);
  const lineup = completeLineup(poolOf(state.game, ME), opts, L);
  if (validateLineup(lineup, poolCards(state.game, ME), opts).ok) send({ type: 'submitLineup', lineup });
}

function goLineup(stage) {
  const g = state.game;
  state.stage = stage;
  state.key = stage === 'semi' ? `semi${g.bracket.semis.findIndex((p) => p.includes(ME))}` : 'final';
  rollConditions(g, state.key, [ME, opponentId()]);
  emptyLineup();
  state.screen = 'lineup';
  render();
}

function lineupCheck() {
  const g = state.game;
  return validateLineup(state.lineup, poolCards(g, ME), lineupOptions(g, ME, myCond(), state.lineup.spellElement));
}

function trapIcons(tamer) {
  if (tamer.element === 'neutral') {
    return `${allowedSpells(tamer, null).map((s) => `<span title="${esc(s.name)}: ${esc(s.text)}">${s.icon}</span>`).join(' ')} + one other element’s pair`;
  }
  return allowedSpells(tamer).map((s) => `<span title="${esc(s.name)}: ${esc(s.text)}">${s.icon}</span>`).join(' ');
}

function renderLineup() {
  const g = state.game;
  const cond = myCond();
  const field = BATTLEFIELDS_BY_ID[cond.battlefield];
  const pool = sortByRarity(poolOf(g, ME));
  const byIid = Object.fromEntries(poolOf(g, ME).map((inst) => [inst.iid, inst]));
  const tamer = me().tamer;
  const L = state.lineup;
  const check = L.monsters.length ? lineupCheck() : { ok: false, error: '', mana: 0 };
  const mana = L.monsters.reduce((s, iid) => s + effectiveMana(cardOf(byIid[iid]), affinityOf(me())), 0)
    + L.spells.reduce((s, id) => s + SPELLS_BY_ID[id].mana, 0);
  const opp = player(opponentId());
  for (const p of [me(), opp]) if (p.tamer) loadVoice(p.tamer.id);   // so they can talk when the battle opens
  const cards = L.monsters.map((iid) => cardOf(byIid[iid]));
  const setEl = setBonusElement(cards, cond.battlefield === 'rainbow' ? 2 : 3);
  const slotsUsed = L.monsters.length + L.spells.length;
  const free = Math.max(0, TUNING.MAX_LINEUP - slotsUsed);
  const over = mana > cond.manaCap;
  const tab = state.luTab || 'beasts';
  const boss = state.stage === BOSS_KEY;
  if (state.luSel != null && state.luSel >= L.monsters.length) state.luSel = null;

  // ---- The field preview: your team in its battle formation, facing the side your rival will stand on.
  // You always fight on the left, with slot 1 (the front) at the top, nearest the rival.
  // --dx / --dy: the battle's triangle (lineSpot): 1 at the top, then 3 and 2, then 4, 5 and 6.
  const at = (i) => { const { row, col } = lineSpot(i); return { x: 0.5 + col / 2, y: row / 2 }; };
  const spot = (i) => `--dx:${at(i).x};--dy:${at(i).y};--z:${10 + lineSpot(i).row}`;
  // The trail through the slots, from the last beast up to the front one: its dots run towards the front.
  const last = L.monsters.length - 1;
  const path = (from, to) => Array.from({ length: Math.max(0, from - to + 1) }, (_, k) => at(from - k)).map((p) => `${p.x * 100},${p.y * 100}`).join(' ');
  const trail = `<svg class="lu-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline class="rest" points="${path(slotsUsed >= TUNING.MAX_LINEUP ? Math.max(last, 0) : TUNING.MAX_LINEUP - 1, Math.max(last, 0))}"/>
      <polyline class="edge" points="${path(last, 0)}"/><polyline class="dots" points="${path(last, 0)}"/></svg>`;
  const units = L.monsters.map((iid, pos) => {
    const card = cardOf(byIid[iid]);
    const trouble = spotTrouble(card, pos, cond.battlefield);     // the info card says what's wrong
    const note = trouble === 'front' ? '<span class="lu-note bad">⚠️</span>' : trouble ? '<span class="lu-note">⏳</span>' : '';
    const sel = state.luSel === pos;
    const tools = sel ? `<span class="lu-tools">
        <button class="small" data-action="move" data-pos="${pos}" data-dir="-1" ${pos === 0 ? 'disabled' : ''} aria-label="Move forward" title="Towards the front">▲${pos || ''}</button>
        <button class="small" data-action="move" data-pos="${pos}" data-dir="1" ${pos === L.monsters.length - 1 ? 'disabled' : ''} aria-label="Move back" title="Towards the back">▼${pos < last ? pos + 2 : ''}</button>
        <button class="small" data-action="remove" data-pos="${pos}" aria-label="Remove">✕</button></span>` : '';
    return `<div class="lu-unit el-${card.element} ${at(pos).x > 0.3 ? 'tools-l' : ''} ${sel ? 'sel' : ''}" style="${spot(pos)}" data-drag="slot" data-pos="${pos}" data-action="lu-select"
        data-tip="slot:${iid}">
      <span class="lu-pos ${pos === 0 ? 'first' : pos === last ? 'last' : ''}">${pos + 1}${pos === 0 ? ' Front' : pos === last ? ' Last' : ''}</span>${note}
      <span class="lu-art">${spriteImg(turned(card.id), 'px-mini', card.name)}</span>
      <span class="lu-name">${esc(card.name)}</span>
      <span class="lu-stats">${ATTACK_ICONS[card.type]}${card.attack} ❤${card.health} <i>${effectiveMana(card, affinityOf(me()))}💎</i></span>
      ${tools}</div>`;
  }).join('');
  const empties = Array.from({ length: Math.max(0, TUNING.MAX_LINEUP - L.monsters.length) }, (_, k) => {
    const i = L.monsters.length + k;
    const open = k < free;
    // Your traps take the last slots. Tapping one opens the Traps tab, where its text is.
    if (!open) {
      const sp = SPELLS_BY_ID[L.spells[k - free]];
      return `<div class="lu-unit lu-trapcard el-${sp.element}" style="${spot(i)}" data-action="lu-tab" data-tab="traps" title="${esc(sp.name)}: ${esc(sp.text)}">
        <span class="lu-pos" aria-hidden="true">🪤</span><span class="lu-icon">${sp.icon}</span><span class="lu-name">${esc(sp.name)}</span><span class="lu-stats">${sp.mana}💎</span>
        <button class="small ghost" data-action="toggle-spell" data-id="${sp.id}" aria-label="Remove ${esc(sp.name)}">✕</button></div>`;
    }
    // The next free spot is a full "+" box; later ones are small numbered dots.
    const label = k === 0 ? `<span class="lu-pos ${i ? '' : 'first'}">${i ? i + 1 : '1 Front'}</span>${i ? '+' : '+ Tap a beast'}` : i + 1;
    return `<div class="lu-empty ${k === 0 ? 'next' : 'dot'}" data-open style="${spot(i)}">${label}</div>`;
  }).join('');
  const bonus = setEl ? `<span class="lu-bonus on" title="${esc(SET_BONUSES[setEl].text)}">✨ ${esc(SET_BONUSES[setEl].name)}</span>`
    : `<span class="lu-bonus">Set bonus: ${cond.battlefield === 'rainbow' ? 2 : 3}+ of one element</span>`;

  // ---- The drawer: your beasts, your trap spells, and what you know about the rival.
  // The boss fight offers every beast but the legendaries, so it can show one element at a time.
  const elChip = (el, label, name) => `<button class="small ${(state.luEl || '') === el ? '' : 'ghost'}" data-action="lu-el" data-el="${el}" aria-pressed="${(state.luEl || '') === el}" aria-label="${name}" title="${name}">${label}</button>`;
  const filter = boss ? `<div class="lu-els">${elChip('', 'All', 'All beasts')}${ELEMENT_ORDER.map((e) => elChip(e, ELEMENTS[e].icon, ELEMENTS[e].name)).join('')}</div>` : '';
  const shown = boss && state.luEl ? pool.filter((inst) => CARDS_BY_ID[inst.id].element === state.luEl) : pool;
  const beastsTab = `${filter}<div class="cards tiles lu-pool" data-dropzone="pool">${shown.map((inst) => {
    const banned = cardAllowedOn(CARDS_BY_ID[inst.id], cond.battlefield);
    const used = L.monsters.includes(inst.iid);
    return cardHtml(inst, {
      mini: true,
      tip: `pool:${inst.iid}`,
      attrs: used || banned ? '' : `data-action="add" data-drag="pool" data-iid="${inst.iid}"`,
      cls: banned ? 'used banned' : used ? 'used' : 'pickable',
      note: banned ? `🚫 ${esc(banned.split(':')[0])}` : used ? '✔ in lineup' : '',
    });
  }).join('')}</div>
    <p class="small lu-hint"><span class="by-touch">Tap to add. <b>Hold for details.</b></span><span class="by-mouse">Click to add. <b>Point at a beast for details.</b></span> <span class="more">Tap one on the field to move or remove it.</span></p>`;
  const book = allowedSpells(tamer, L.spellElement);
  const elementPicker = tamer.element === 'neutral'
    ? `<div class="small lu-elpick">Spell element (Neutral Tamer): ${ELEMENT_ORDER.filter((e) => e !== 'neutral').map((e) => `<button class="small ${L.spellElement === e ? '' : 'ghost'}" data-action="spell-el" data-el="${e}">${ELEMENTS[e].icon}</button>`).join(' ')}</div>`
    : '';
  const trapsTab = `<p class="muted small">Hidden from your rival. Each trap uses a slot and its mana.</p>${elementPicker}
    <div class="spells">${book.map((sp) => `<div class="spellcard el-${sp.element} ${L.spells.includes(sp.id) ? 'on' : ''}" data-action="toggle-spell" data-id="${sp.id}">
      <span class="sp-icon">${sp.icon}</span><div><div class="sp-head"><b>${esc(sp.name)}</b><span>${sp.mana}💎</span></div><div class="small">${esc(sp.text)}</div></div></div>`).join('')}</div>`;
  const stolen = state.game.spoils.find((x) => x.winnerId === opp.id);
  const rivalTab = `<div class="lu-rival">
      <div class="lu-rival-head el-${opp.tamer.element}"><div class="cup-frame">${spriteImg(portrait(opp.tamer.id), 'px-cup', opp.tamer.name)}</div><div><b>${esc(opp.name)}</b>
        <div class="small">${esc(opp.tamer.name)} · ${esc(opp.tamer.race)}</div></div></div>
      <div><b>Passive:</b> ${esc(opp.tamer.passiveText)}</div>
      ${boss ? `<div><b>His team, front to back.</b> No traps!</div><ol class="lu-bossteam">${BOSS_TEAM.map((id) => CARDS_BY_ID[id]).map((c) => `<li>${spriteImg(c.id, 'px-boss', '')}<div><b>${esc(c.name)}</b> ${ATTACK_ICONS[c.type]}${c.attack} ⚡${c.speed} 🛡${c.armor} ❤${c.health}
          ${c.abilities.map((a) => `<div class="small"><b>${esc(ABILITIES[a].name)}:</b> ${esc(ABILITIES[a].text)}</div>`).join('')}</div></li>`).join('')}</ol>`
    : `<div><b>🌟 ${esc(opp.tamer.signature.name)}:</b> ${esc(opp.tamer.signature.text)}</div>
      <div><b>Possible traps:</b> ${trapIcons(opp.tamer)}</div>`}
      ${stolen ? `<div><b>Their Spoils card:</b> ${ART[stolen.cardId]} ${esc(CARDS_BY_ID[stolen.cardId].name)}</div>` : ''}
    </div>`;
  const tabBtn = (id, label) => `<button class="lu-tab ${tab === id ? 'on' : ''}" data-action="lu-tab" data-tab="${id}" role="tab" aria-selected="${tab === id}">${label}</button>`;

  app.innerHTML = `<div class="panel poster lineup-page">${posterCorners}
    ${posterHead(boss ? 'Secret Boss' : state.stage === 'final' ? 'The Final' : `Semifinal ${Number(state.key.slice(4)) + 1}`, 'Line Up!', opp.id)}
    <div class="lu-brief">${pako(boss ? 'Take your time, I’m not scared~! Peek at my team in the Rival tab.' : field.pako + (state.stage === 'final' ? ' It’s the FINAL~!' : ''))}
      <div class="lu-cond poster-box"><h3>${field.icon} ${esc(field.name)}</h3><span>${esc(field.text)}</span><b class="cap">💎 ${boss ? 'No mana limit' : `Mana cap ${cond.manaCap}`}</b></div></div>
    ${newsHtml()}
    <div class="lu-body">
      <section class="lu-fieldwrap">
        <div class="lu-field bf-${field.id}" style="--bd: url(${backdropUrl(field.id)})">
          <div class="lu-front">${esc(opp.name)} ▲</div>
          <div class="lu-line" data-dropzone="lineup">${trail}${units}${empties}</div>
          <div class="lu-foot">${bonus}</div>
        </div>
        <p class="lu-how"><b>1 Front</b> takes most hits. When it faints, the rest move up.</p>
      </section>
      <section class="lu-drawer">
        <div class="lu-tabs" role="tablist">${tabBtn('beasts', `🐲 Beasts <i>${pool.length}</i>`)}${tabBtn('traps', `🪤 Traps <i>${L.spells.length}</i>`)}${tabBtn('rival', '👀 Rival')}</div>
        <div class="lu-pane">${tab === 'traps' ? trapsTab : tab === 'rival' ? rivalTab : beastsTab}</div>
      </section>
    </div>
    <div class="error lu-error">${esc(state.lineupError || (L.monsters.length && !check.ok ? check.error : ''))}</div>
  </div>
  <div class="lu-bar ${over ? 'over' : ''}">
    <div class="lu-meter" ${boss ? 'hidden' : ''}><div style="width:${Math.min(100, (mana / cond.manaCap) * 100)}%"></div></div>
    <span class="lu-mana" title="Mana used / cap · slots used">💎 <b>${mana}</b>/${boss ? '∞' : cond.manaCap} · 🎴 ${slotsUsed}/${TUNING.MAX_LINEUP}</span>
    <button class="small ghost" data-action="clear">Clear</button>
    ${boss ? '<button class="small ghost" data-action="home">Home</button>' : '<button class="small ghost" data-action="suggest">Suggest</button>'}
    <button class="small" data-action="fight" ${L.monsters.length && check.ok ? '' : 'disabled'}>Fight! ⚔️</button>
  </div>`;
  if (!online()) state.news = [];
}

// ---------- Battle playback ----------

let viewer = null;

function startPlayback(record) {
  stopPlayback();
  if (record.stage === 'final') noteWin(); else newWin = null;
  if (record.stage === BOSS_KEY && record.winnerId === ME && beatBoss()) freshBoss = true;
  state.match = record;
  state.screen = 'battle';
  render();
}

function stopPlayback() { stopVoice(); viewer?.destroy(); viewer = null; stopCoach(); }

// The "why you lost" tip is worked out in small pieces while the battle plays, so playback stays smooth.
let coaching = null;   // { work, timer, tip }
function stopCoach() { clearTimeout(coaching?.timer); coaching = null; }
function startCoach(r) {
  stopCoach();
  if (r.loserId !== ME) return;
  const teams = teamsOf(r);
  const work = coach({ teams, side: r.a === ME ? 'A' : 'B', pool: poolCards(state.game, ME).map((x) => x.card), affinity: affinityOf(me()), cond: r.cond, seed: r.seed });
  const job = coaching = { work, timer: 0, tip: null };
  const piece = () => { if (!workOn(job, 4)) job.timer = setTimeout(piece, 30); };
  job.timer = setTimeout(piece, 500);
}
// Works for about ms milliseconds. True once the tip is ready.
function workOn(job, ms) {
  const until = performance.now() + ms;
  while (!job.tip && performance.now() < until) { const step = job.work.next(); if (step.done) job.tip = step.value; }
  return !!job.tip;
}
function finishCoach() {
  if (!coaching) return null;
  clearTimeout(coaching.timer);
  workOn(coaching, 1000);   // after a quick Skip; a very slow phone goes without a tip
  return coaching.tip;
}

function renderBattle() {
  const r = state.match;
  const names = { A: player(r.a).name, B: player(r.b).name };
  const tamers = { A: player(r.a).tamer, B: player(r.b).tamer };
  app.innerHTML = `<div class="panel battle-panel">
    ${battleTitle({ stage: r.stage, names, tamers, left: r.b === ME ? 'B' : 'A' })}
    <div id="stage"></div>
    <div id="after"></div>
  </div>`;
  viewer?.destroy();
  for (const t of Object.values(tamers)) loadVoice(t.id);
  viewer = new BattleViewer(document.getElementById('stage'), {
    record: r,
    names, tamers,
    me: r.a === ME ? 'A' : r.b === ME ? 'B' : null,
    describe, art: ART, sprite: spriteImg, abilityBadge, sfx, speak, stopVoice,
    speed: state.battleSpeed || 1,
    onSpeed: (s) => { state.battleSpeed = s; },
    onPause: setSoundPaused,
    onEnd: showBattleResult,
  });
  viewer.play();
  startCoach(r);
}

// The battle whose winner said their line, and when it could be heard: the champion page doesn't repeat it.
let winHeard = null;
function showBattleResult() {
  const r = state.match;
  const after = document.getElementById('after');
  if (!after) return;
  const me = r.a === ME ? 'A' : r.b === ME ? 'B' : null;
  stopMusic();
  sfx(me && r.winnerId !== ME ? 'defeat' : 'victory');
  const champ = player(r.winnerId).tamer;
  if (!viewer?.saidWin) speak(champ.id, champ.win, { at: 1.5, patient: true });
  winHeard = { match: r, from: viewer?.saidWin ? 0 : performance.now() + 2000 };   // 1.5 s wait, then the line has begun
  const o = r.stage === 'semi' && state.otherSemi;
  const boss = r.stage === BOSS_KEY;
  const lost = r.winnerId !== ME;
  const extra = !boss ? (o ? `<p>Other semifinal: <b>${esc(player(o.winnerId).name)}</b> beat ${esc(player(o.winnerId === o.a ? o.b : o.a).name)}</p>` : '')
    : lost ? `<p>🤫 <b>Pako whispers:</b> ${esc(BOSS_HINTS[bossLosses++ % BOSS_HINTS.length])}</p>` : `<p>${freshBoss ? '🏆 Pako is holding your trophy on the main menu!' : 'You beat the secret boss again!'}</p>`;
  const next = !boss ? '<button data-action="after-battle">Continue</button>' : lost ? '<button data-action="boss-retry">Try again</button> <button class="ghost" data-action="home">Home</button>' : '<button data-action="home">Continue</button>';
  after.innerHTML = resultCard({
    result: r.result, stage: r.stage, me, tip: finishCoach(),
    names: { A: player(r.a).name, B: player(r.b).name },
    tamers: { A: player(r.a).tamer, B: player(r.b).tamer },
    extra,
    actions: `${next} <button class="ghost" data-action="share-replay" data-key="${r.key}">🔗 Share replay</button>`,
  });
}

// ---------- Spoils and results ----------

let lastSpoils = null;
function renderSpoils() {
  const sp = state.spoils;
  if (lastSpoils !== sp.offer) { lastSpoils = sp.offer; sfx('spoils'); }
  const loser = player(sp.loserId);
  app.innerHTML = `<div class="panel poster poster-page spoils-page">${posterCorners}
    <div class="page-head el-${loser.tamer.element}"><div class="cup-card out"><div class="cup-frame">${spriteImg(portrait(loser.tamer.id), 'px-cup', loser.tamer.name)}</div></div>
      <h2 class="cup-title"><small>You beat ${esc(loser.name)}</small>Spoils of Victory!</h2></div>
    ${pako(`Pick 1 card from ${esc(loser.name)}’s team~! You keep a copy!`)}
    <div class="pack">${sp.offer.map((inst, i) => cardHtml(inst, { attrs: `data-action="take-spoils" data-i="${i}"`, cls: 'pickable' })).join('')}</div>
  </div>`;
}

let lastChampion = null;
function renderResults() {
  const g = state.game;
  const champ = player(g.bracket.champion);
  noteWin();                                  // in case the final was missed (a dropped connection)
  if (lastChampion !== g) {
    lastChampion = g;
    const heard = state.match?.stage === 'final' && winHeard?.match === state.match && performance.now() >= winHeard.from;
    if (!heard) speak(champ.tamer.id, champ.tamer.win, { at: 0.6, patient: true });
  }
  app.innerHTML = `<div class="panel poster poster-page champion">${posterCorners}${confetti(36)}
    <div class="champ-art"><div class="crown">👑</div><div class="cup-frame">${spriteImg(portrait(champ.tamer.id), 'px-cup', champ.tamer.name)}</div></div>
    <h1 class="cup-title"><small>${champ.id === ME ? 'You are the' : `${esc(champ.name)} is the`}</small>Champion!</h1>
    <p class="champ-line">${esc(champ.tamer.name)}: “${esc(champ.tamer.win)}”${champ.id === ME && newWin === champ.tamer.id
      ? `<span class="champ-new">🎨 ${esc(champ.tamer.name)} is back in color! <b>${wonTamers().size}&nbsp;of&nbsp;${MENU_CAST.length}</b></span>` : ''}</p>
    ${bracketHtml()}
    <div class="replays"><span class="muted">🎬 Share a replay:</span>
      ${[...g.results].sort((x, y) => x.key.localeCompare(y.key)).map((r) => `<button class="small ghost" data-action="share-replay" data-key="${r.key}">${r.stage === 'final' ? '🏆 Final' : `Semifinal ${Number(r.key.slice(4)) + 1}`}</button>`).join(' ')}</div>
    ${online() ? '' : `<p class="muted seed">Game seed: ${g.seed}</p>`}
    <div class="actions">${online()
      ? `${net.view.host === ME ? '<button data-action="rematch">Rematch (back to the lobby)</button>' : '<span class="muted">The host can start a rematch.</span>'} <button class="ghost" data-action="leave">Leave room</button>`
      : '<button data-action="new-game">Play again</button> <button class="ghost" data-action="home">Home</button>'}</div>
  </div>`;
}

const screens = {
  title: renderTitle, tamerPick: renderTamerPick, bracket: renderBracket, draft: renderDraft, perk: renderPerk,
  lineup: renderLineup, battle: renderBattle, spoils: renderSpoils, results: renderResults,
  room: renderRoom, waiting: renderWaiting,
};
function render() {
  document.body.classList.toggle('in-battle', state.screen === 'battle');
  document.body.dataset.screen = state.screen;   // phone layouts are per screen (style.css, "Phone frame")
  screens[state.screen](); updateChrome(); lineupTips.refresh(); tamerTips.refresh(); playMusic(musicFor());
}

// Which track fits the screen: the battle music for battles (a faster one for the final),
// the fanfare on the champion screen, and the calm lobby theme everywhere else.
function musicFor() {
  if (state.screen === 'battle') return viewer?.done ? null : state.match?.stage === 'semi' ? 'battle' : 'final';
  if (state.screen === 'results') return 'champion';
  return 'lobby';
}
function go(screen) { state.screen = screen; render(); window.scrollTo(0, 0); }

// ---------- Actions ----------

function botSpoils(record) {
  const g = state.game;
  const offer = spoilsOffer(g, record.loserId);
  const copy = takeSpoils(g, record.winnerId, record.loserId, offer, botSpoilsPick(offer, player(record.winnerId).tamer));
  return copy;
}

function playFinalBots() {
  const g = state.game;
  const [fa, fb] = g.bracket.semiWinners;
  const record = playMatch(g, fa, fb, {}, 'final', 'final');
  g.bracket.champion = record.winnerId;
  state.otherSemi = null;
  startPlayback(record);
}

const actions = {
  'new-game'() {
    closeOverlay();
    stopPlayback();
    leaveOnline();
    ME = 0;
    state.game = createGame(randomSeed());
    state.ui = {};
    state.news = [];
    state.otherSemi = null;
    go('tamerPick');
  },
  'pick-tamer'(el) {
    const picked = me().dealt[Number(el.dataset.i)];
    speak(picked.id, picked.intro, { patient: true });
    if (online()) { send({ type: 'pickTamer', index: Number(el.dataset.i) }); return; }
    const g = state.game;
    me().tamer = me().dealt[Number(el.dataset.i)];
    botsPickTamers(g);
    startDraft(g);
    for (const e of g.draft.events) if (e.perk === 'hoard') state.news.push(e.player === ME ? 'Your Hoard upgraded a common in your pack!' : `${esc(player(e.player).name)}’s Hoard upgraded a common in their pack!`);
    go('bracket');
  },
  'start-draft'() {
    if (online()) { send({ type: 'continue' }); return; }
    state.ui = {}; go('draft');
  },
  perk() {
    const d = state.game.draft;
    const perk = me().tamer.perk.id;
    if (d.perkUsed[ME]) return;
    if (online() && (perk === 'tinker' || perk === 'darkPact')) { send({ type: 'perkNow', perk }); return; }
    if (perk === 'tinker') { tinkerNow(d, ME, state.game.rng); render(); return; }
    if (perk === 'darkPact') { state.ui.peek = [...darkPactNow(d, ME)]; render(); return; }
    state.ui = state.ui.mode ? {} : { mode: PERK_MODES[perk] };
    render();
  },
  'draft-pick'(el) {
    const i = Number(el.dataset.i);
    const ui = state.ui;
    if (ui.mode === 'pickpocket') {
      if (ui.give == null) return;
      if (online()) { send({ type: 'perkNow', perk: 'pickpocket', give: ui.give, take: i }); state.ui = { peek: ui.peek }; return; }
      pickpocketNow(state.game.draft, ME, ui.give, i);
      state.ui = { peek: ui.peek };
      render();
      return;
    }
    if (!ui.mode) { submitPick({ index: i }); return; }
    if (ui.first == null) { ui.first = i; render(); return; }
    if (i === ui.first) { ui.first = null; render(); return; }
    if (ui.mode === 'encore') { submitPick({ index: ui.first, encoreIndex: i }); return; }
    const k = i > ui.first ? i - 1 : i; // index in the pack after my pick is removed
    submitPick({ index: ui.first, [ui.mode]: k });
  },
  'bonus-pick'(el) { submitPick({ bonusIndex: Number(el.dataset.i) }); },
  'my-pick'(el) { state.ui.give = el.dataset.iid; render(); },
  'after-perk'(el) {
    const perk = me().tamer.perk.id;
    if (online()) {
      const decision = { forge: { forge: el.dataset.iid }, tidePool: { tidePool: el.dataset.iid }, heavyLifter: { lift: true }, versatile: { affinity: el.dataset.el } }[perk];
      send({ type: 'afterPerk', decision });
      return;
    }
    let result = '';
    if (perk === 'forge') {
      afterDraftPerk(state.game, ME, { forge: el.dataset.iid });
      const c = poolOf(state.game, ME).find((x) => x.iid === el.dataset.iid);
      result = `🔨 ${esc(CARDS_BY_ID[c.id].name)} got +1 attack and +1 health!`;
    } else if (perk === 'tidePool') {
      const old = CARDS_BY_ID[poolOf(state.game, ME).find((x) => x.iid === el.dataset.iid).id];
      const { gained } = afterDraftPerk(state.game, ME, { tidePool: el.dataset.iid });
      result = `🌊 ${esc(old.name)} washed away… ${esc(CARDS_BY_ID[gained.id].name)} washed in!`;
    } else if (perk === 'heavyLifter') {
      const { gained } = afterDraftPerk(state.game, ME, {});
      result = `💪 You lifted ${esc(CARDS_BY_ID[gained.id].name)} from the reserve!`;
    } else if (perk === 'versatile') {
      afterDraftPerk(state.game, ME, { affinity: el.dataset.el });
      result = `${ELEMENTS[el.dataset.el].icon} ${ELEMENTS[el.dataset.el].name} cards now cost 1 less mana.`;
    }
    state.ui.result = result;
    render();
  },
  'to-lineup'() {
    if (online()) { send({ type: 'afterPerk', decision: { done: true } }); return; }
    goLineup('semi');
  },
  add(el) {
    const L = state.lineup;
    if (L.monsters.length + L.spells.length >= TUNING.MAX_LINEUP) { state.lineupError = `At most ${TUNING.MAX_LINEUP} slots.`; render(); return; }
    L.monsters.push(el.dataset.iid); state.lineupError = ''; render();
  },
  remove(el) { state.lineup.monsters.splice(Number(el.dataset.pos), 1); state.luSel = null; state.lineupError = ''; render(); },
  // Lineup field: tap a beast to show its move / remove tools (tap again to hide them).
  'lu-select'(el) { const pos = Number(el.dataset.pos); state.luSel = state.luSel === pos ? null : pos; render(); },
  'lu-tab'(el) { state.luTab = el.dataset.tab; render(); },
  move(el) {
    const m = state.lineup.monsters;
    const pos = Number(el.dataset.pos); const to = pos + Number(el.dataset.dir);
    [m[pos], m[to]] = [m[to], m[pos]];
    if (state.luSel === pos) state.luSel = to;   // the tools follow the beast
    render();
  },
  'toggle-spell'(el) {
    const L = state.lineup;
    const id = el.dataset.id;
    if (L.spells.includes(id)) L.spells = L.spells.filter((s) => s !== id);
    else if (L.monsters.length + L.spells.length >= TUNING.MAX_LINEUP) { state.lineupError = 'No free slot for a spell.'; render(); return; }
    else L.spells.push(id);
    state.lineupError = '';
    render();
  },
  'spell-el'(el) {
    const L = state.lineup;
    L.spellElement = el.dataset.el;
    const ok = new Set(allowedSpells(me().tamer, L.spellElement).map((s) => s.id));
    L.spells = L.spells.filter((s) => ok.has(s));
    render();
  },
  clear() { state.lineup.monsters = []; state.lineup.spells = []; state.lineupError = ''; render(); },
  suggest() {
    const s = botLineupFor(state.game, ME, myCond());
    state.lineup = { monsters: s.monsters, spells: s.spells, spellElement: s.spellElement };
    state.lineupError = '';
    render();
  },
  fight() {
    const g = state.game;
    const check = lineupCheck();
    if (!check.ok) { state.lineupError = check.error; render(); return; }
    const lineup = { ...state.lineup, monsters: [...state.lineup.monsters], spells: [...state.lineup.spells] };
    if (online()) { send({ type: 'submitLineup', lineup }); return; }
    if (state.stage === BOSS_KEY) {
      g.results = [];
      startPlayback(playMatch(g, ME, 1, { [ME]: lineup, 1: bossLineup() }, BOSS_KEY, BOSS_KEY));
      return;
    }
    if (state.stage === 'semi') {
      const mine = g.bracket.semis.findIndex((pair) => pair.includes(ME));
      const [a, b] = g.bracket.semis[mine];
      const record = playMatch(g, a, b, { [ME]: lineup }, 'semi', state.key);
      g.bracket.semiWinners[mine] = record.winnerId;
      const [oa, ob] = g.bracket.semis[1 - mine];
      state.otherSemi = playMatch(g, oa, ob, {}, 'semi', `semi${1 - mine}`);
      g.bracket.semiWinners[1 - mine] = state.otherSemi.winnerId;
      const o = botSpoils(state.otherSemi);
      state.news.push(`${esc(player(state.otherSemi.winnerId).name)} took ${ART[o.id]} ${esc(CARDS_BY_ID[o.id].name)} as Spoils from ${esc(player(state.otherSemi.loserId).name)}.`);
      if (record.winnerId === ME) {
        state.spoils = { offer: spoilsOffer(g, record.loserId), winnerId: ME, loserId: record.loserId };
      } else {
        const c = botSpoils(record);
        state.news.push(`${esc(player(record.winnerId).name)} took a copy of your ${ART[c.id]} ${esc(CARDS_BY_ID[c.id].name)} as Spoils.`);
        state.spoils = null;
      }
      startPlayback(record);
    } else {
      const [fa, fb] = g.bracket.semiWinners;
      const record = playMatch(g, fa, fb, { [ME]: lineup }, 'final', 'final');
      g.bracket.champion = record.winnerId;
      startPlayback(record);
    }
  },
  speed() { viewer?.nextSpeed(); },
  skip() { viewer?.skip(); },
  'after-battle'() {
    stopPlayback();
    if (online()) { send({ type: 'continue' }); return; }
    const g = state.game;
    const r = state.match;
    if (r.stage === 'final') { go('results'); return; }
    if (state.spoils) { go('spoils'); return; }
    // Knocked out: watch the bot final.
    state.news = [];
    playFinalBots();
  },
  'take-spoils'(el) {
    if (online()) { send({ type: 'takeSpoils', index: Number(el.dataset.i) }); return; }
    const sp = state.spoils;
    const c = takeSpoils(state.game, ME, sp.loserId, sp.offer, Number(el.dataset.i));
    state.news.unshift(`You took a copy of ${ART[c.id]} ${esc(CARDS_BY_ID[c.id].name)}!`);
    state.spoils = null;
    goLineup('final');
  },
};

// The secret boss
Object.assign(actions, {
  boss() { bossDoor(); },
  'boss-tamer'(el) { bossDoor(el.dataset.id); speak(bossTamer, TAMERS_BY_ID[bossTamer].intro, { patient: true }); },
  'boss-start'() {
    if (!wonTamers().has(bossTamer)) return;
    closeOverlay(); stopPlayback(); leaveOnline();
    ME = 0;
    Object.assign(state, { game: createBossGame(randomSeed(), TAMERS_BY_ID[bossTamer]), ui: {}, news: [], otherSemi: null, spoils: null, stage: BOSS_KEY, key: BOSS_KEY, luEl: null });
    emptyLineup();
    speak(PAKO.id, PAKO.intro, { patient: true });
    go('lineup');
  },
  // The same team again, to change a thing or two.
  'boss-retry'() { stopPlayback(); state.luSel = null; go('lineup'); },
  'lu-el'(el) { state.luEl = el.dataset.el || null; render(); },
});

// ---------- Replay share links (M7) ----------

// Both teams of a battle as simulate() takes them. Online records carry them; practice looks them up.
function teamsOf(r) {
  const team = (t) => ({ name: t.name, tamer: TAMERS_BY_ID[t.tamerId], cards: t.cards, spells: t.spells });
  return r.teams ? { A: team(r.teams.A), B: team(r.teams.B) } : { A: teamOf(state.game, r.a, r.lineups[r.a]), B: teamOf(state.game, r.b, r.lineups[r.b]) };
}

// The battle's inputs, packed into a link that replay.html re-runs. No player names are included.
function replayLink(r) {
  const code = encodeReplay({ teams: teamsOf(r), battlefield: r.cond.battlefield, manaCap: r.cond.manaCap, seed: r.seed, stage: r.stage });
  return `${new URL('replay.html', location.href).href.split('#')[0].split('?')[0]}#r=${code}`;
}

async function shareReplay(r) {
  const url = replayLink(r);
  const title = `Booster Pack Tamers — ${{ final: 'Final', boss: 'Secret Boss' }[r.stage] || 'Semifinal'} replay`;
  const touch = matchMedia('(pointer: coarse)').matches;
  try {
    if (touch && navigator.share) { await navigator.share({ title, url }); return; }
    await navigator.clipboard.writeText(url);
    toast('Replay link copied! Paste it anywhere to share~ 🔗');
  } catch (err) {
    if (err?.name === 'AbortError') return; // closed the share sheet
    openOverlay(`<h2 class="cup-title center">Replay link</h2><p class="small muted">Copy this link to share the battle:</p>
      <input class="replay-link" readonly value="${esc(url)}" onclick="this.select()">`);
  }
}

Object.assign(actions, {
  'share-replay'(el) {
    const r = state.game?.results.find((x) => x.key === el.dataset.key) || state.match;
    if (r) shareReplay(r);
  },
});

// ---------- Online mode ----------

const nameInput = () => (document.getElementById('name')?.value || '').trim().slice(0, 16) || 'Tamer';

Object.assign(actions, {
  home() { stopPlayback(); leaveOnline(); go('title'); },
  // Phones and the home-screen app keep a page open for days: ask the server which version it has now.
  async 'check-update'(el) {
    const msg = document.querySelector('.update-msg');
    const say = (html) => { if (msg) msg.innerHTML = html; };
    say('Checking…');
    try {
      const res = await fetch(`src/shared/version.js?t=${Date.now()}`, { cache: 'no-store' });
      const latest = (await res.text()).match(/VERSION = '([^']+)'/)?.[1];
      if (!res.ok || !latest) throw new Error('no version');
      if (latest === VERSION) say(`✔ You have the latest version (${esc(VERSION)}). <button class="small ghost" data-action="apply-update">Reload anyway</button>`);
      else say(`✨ Version ${esc(latest)} is ready! <button class="small" data-action="apply-update">Update now</button>`);
    } catch {
      say('Couldn’t reach the game server. Check your connection and try again.');
    }
  },
  'apply-update'() { location.reload(); },
  create() {
    localStorage.setItem('tamers.name', nameInput());
    goOnline({ type: 'create', name: nameInput() });
  },
  join() {
    const code = (document.getElementById('code')?.value || '').trim().toUpperCase();
    if (!/^[A-Z]{5}$/.test(code)) { toast('Room codes are 5 letters.'); return; }
    localStorage.setItem('tamers.name', nameInput());
    goOnline({ type: 'join', code, name: nameInput() });
  },
  ready() { send({ type: 'ready', ready: !net.view.seats[ME].ready }); },
  'start-online'() { send({ type: 'start' }); },
  rematch() { send({ type: 'rematch' }); },
  reconnect() { closeOverlay(); goOnline(null); },
  leave() { net.conn?.send({ type: 'leave' }); leaveOnline(); history.replaceState(null, '', location.pathname); go('title'); },
  'copy-link'() {
    const link = inviteLink(net.view.code);
    navigator.clipboard?.writeText(link).then(() => toast('Link copied!'), () => toast(link));
  },
  'copy-text'(el) {
    navigator.clipboard?.writeText(el.dataset.text).then(() => toast('Link copied!'), () => toast(el.dataset.text));
  },
  'share-game'() { shareGame(); },
});

// Opened a friend's room link while playing with friends is off: offer practice instead.
function roomsClosed() {
  history.replaceState(null, '', location.pathname);
  openOverlay(`<h2 class="cup-title center">Rooms are closed</h2>
    ${pako('Playing with friends is closed for now. Come practice with my bots instead~!')}
    <div class="actions"><button data-action="new-game">Play vs 3 bots</button></div>`);
  document.querySelector('#overlay [data-action="new-game"]').focus({ preventScroll: true });
}

function goOnline(firstMessage) {
  if (net.conn) { net.session = null; net.conn.send(firstMessage); return; }
  lastActive = Date.now();
  let pending = firstMessage;
  net.conn = connect({
    onStatus: (st) => { net.status = st; updateTopbar(); },
    onOpen: () => {
      if (pending) { net.conn.send(pending); pending = null; } else if (net.session) net.conn.send({ type: 'resume', ...net.session, idleMs: Date.now() - lastActive });
    },
    onMessage,
  });
}

// The server hangs up on players who do nothing for a while (TIMERS.IDLE_…). Taps in the lobby and on the
// results page are often not messages, so tell it now and then that someone is here.
let lastActive = Date.now();
let toldActive = 0;
function noteActive() {
  lastActive = Date.now();
  if (!['LOBBY', 'DONE'].includes(net.view?.phase) || lastActive - toldActive < 15000) return;
  if (net.conn?.send({ type: 'active' })) toldActive = lastActive;
}
for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove']) document.addEventListener(type, noteActive, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) noteActive(); });

// Hung up for being away. The page stays as it was, and the seat's token is kept for coming back.
function goAway() {
  if (!net.view) { leaveOnline(); return; }
  net.conn?.close();
  net.conn = null;
  net.status = 'away';
  updateTopbar();
  showAway();
}
function showAway() {
  openOverlay(`<h2 class="cup-title center">You were away</h2>
    ${pako('It was so quiet that I took a nap~ Tap Reconnect to go back to your room.')}
    <div class="actions"><button data-action="reconnect">Reconnect</button></div>`);
  document.querySelector('#overlay [data-action="reconnect"]').focus({ preventScroll: true });
}

function leaveOnline() {
  net.conn?.close();
  net.status = 'offline';
  net.conn = null; net.view = null; net.session = null; net.deadlineAt = null;
  sessionStorage.removeItem('tamers.session');
  state.news = [];
  updateTopbar();
}

function onMessage(m) {
  if (m.type === 'joined') {
    net.session = { code: m.code, token: m.token };
    sessionStorage.setItem('tamers.session', JSON.stringify(net.session));
    history.replaceState(null, '', `${location.pathname}?room=${m.code}`);
  } else if (m.type === 'state') {
    onView(m.view);
  } else if (m.type === 'news') {
    state.news = [...state.news, esc(m.text)].slice(-6);
    if (state.screen === 'perk') state.ui.result = esc(m.text);
  } else if (m.type === 'peek') {
    state.ui.peek = m.pack;
    if (state.screen === 'draft') render();
  } else if (m.type === 'idle') {
    goAway();
  } else if (m.type === 'error') {
    toast(m.message);
    if (m.fatal) { leaveOnline(); go('title'); }
  }
}

// Turns the server's view into the same game shape the local screens use.
function gameFromView(v) {
  const players = v.players.map((p) => ({
    id: p.id, name: p.name, isBot: !v.seats[p.id]?.human,
    tamer: p.tamerId ? TAMERS_BY_ID[p.tamerId] : null, affinity: p.affinity,
    dealt: (p.dealt || []).map((id) => TAMERS_BY_ID[id]),
  }));
  const d = v.draft;
  const mine = (x) => players.map((_, k) => (k === v.you ? x : []));
  const prev = state.game?.results || [];
  return {
    seed: null, players, bracket: v.bracket,
    draft: d && { pickNo: d.pickNo, done: d.done, perkUsed: d.perkUsed, events: d.events, packs: mine(d.myPack), picks: mine(d.myPicks), bonus: mine(d.myBonus) },
    conditions: v.conditions || {}, spoils: v.spoils || [],
    results: (v.results || []).map((r, k) => (prev[k]?.key === r.key && prev[k]?.seed === r.seed ? prev[k] : replayRecord(r))),
  };
}

// Battles are replayed locally from their inputs: the engine is deterministic, so it's the same battle.
function replayRecord(r) {
  const teams = teamsOf(r);
  const result = simulate(teams.A, teams.B, { seed: r.seed, battlefield: r.cond.battlefield, snapshots: true });
  if ((result.winner === 'A' ? r.a : r.b) !== r.winnerId) console.warn('Replay differs from the server result:', r.key);
  return { ...r, result, lineups: { [r.a]: { spells: r.spells[r.a] }, [r.b]: { spells: r.spells[r.b] } } };
}

function onlineScreen(v) {
  const mine = v.pending?.[v.you];
  const map = {
    LOBBY: 'room', DONE: 'results', TAMER_PICK: 'tamerPick', BRACKET: 'bracket', DRAFT: 'draft', AFTER_DRAFT: 'perk',
    SEMI_LINEUP: 'lineup', FINAL_LINEUP: 'lineup', SEMI_BATTLE: 'battle', FINAL_BATTLE: 'battle', SPOILS: 'spoils',
  };
  if (v.phase === 'LOBBY' || v.phase === 'DONE') return map[v.phase];
  return mine ? map[v.phase] : 'waiting';
}

function onView(v) {
  const prev = net.view;
  net.view = v;
  ME = v.you;
  net.deadlineAt = v.remainingMs != null ? Date.now() + v.remainingMs : null;
  state.game = v.players ? gameFromView(v) : null;
  const want = onlineScreen(v);
  const newStep = !prev || prev.phase !== v.phase || prev.draft?.pickNo !== v.draft?.pickNo;
  if (want !== state.screen || newStep) enterOnline(want, v);
  else if (want !== 'battle') render(); // never restart a battle that is playing
  updateTopbar();
}

function enterOnline(screen, v) {
  if (screen !== 'battle') stopPlayback();
  const g = state.game;
  if (screen === 'draft' || screen === 'perk') state.ui = {};
  if (screen === 'lineup') {
    state.stage = v.phase === 'FINAL_LINEUP' ? 'final' : 'semi';
    state.key = state.stage === 'final' ? 'final' : `semi${g.bracket.semis.findIndex((p) => p.includes(ME))}`;
    emptyLineup();
  }
  if (screen === 'battle') {
    const semis = g.results.filter((r) => r.stage === 'semi');
    const record = v.phase === 'FINAL_BATTLE'
      ? g.results.find((r) => r.stage === 'final')
      : semis.find((r) => r.a === ME || r.b === ME);
    state.otherSemi = v.phase === 'FINAL_BATTLE' ? null : semis.find((r) => r !== record) || null;
    startPlayback(record);
    window.scrollTo(0, 0);
    return;
  }
  if (screen === 'spoils') {
    const r = g.results.find((x) => x.stage === 'semi' && x.winnerId === ME);
    state.spoils = { offer: v.spoilsOffer, loserId: r.loserId, winnerId: ME };
  }
  go(screen);
}

// ---------- Top bar: room code, timer, connection ----------

const topbar = document.getElementById('status');
let lastTick = null;
function updateTopbar() {
  if (!topbar) return;
  if (!net.view && !net.conn) { topbar.innerHTML = ''; return; }
  sendLateLineup();
  const left = net.deadlineAt ? Math.max(0, Math.ceil((net.deadlineAt - Date.now()) / 1000)) : null;
  if (left != null && left > 0 && left <= 5 && left !== lastTick && net.view?.pending?.[net.view.you]) sfx('tick');
  lastTick = left;
  const dot = { online: '🟢', connecting: '🟡', offline: '🔴', away: '💤' }[net.status] || '';
  topbar.innerHTML = `${net.view ? `<span>Room <b>${esc(net.view.code)}</b></span>` : ''}
    ${left != null ? `<span class="timer ${left <= 5 ? 'low' : ''}">⏳ ${left}s</span>` : ''}
    <span title="${net.status}">${dot}</span>`;
}
setInterval(updateTopbar, 250);

let toastTimer = null;
function toast(text) {
  const el = document.getElementById('toast');
  if (!el) { console.warn(text); return; }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---------- The bracket overlay ----------

function updateChrome() {
  const bb = document.getElementById('bracket-btn');
  if (bb) bb.hidden = !(state.game?.bracket && state.screen !== 'title' && state.game.players.every((p) => p.tamer));
}

// The keyboard moves into the pop-up, and back to what opened it when it closes.
let overlayFrom = null;
function openOverlay(html) {
  const o = document.getElementById('overlay');
  if (o.hidden) overlayFrom = document.activeElement;
  o.innerHTML = `<div class="overlay-card" role="dialog" aria-modal="true">${html.startsWith('<div class="cup') ? '' : posterCorners}${html}<div class="actions"><button data-action="close-overlay">Close</button></div></div>`;
  o.hidden = false;
  o.querySelector('[data-action="close-overlay"]').focus({ preventScroll: true });
}
function closeOverlay() {
  const o = document.getElementById('overlay');
  if (!o || o.hidden) return;
  o.hidden = true;
  if (overlayFrom?.isConnected) overlayFrom.focus({ preventScroll: true });
  overlayFrom = null;
}

Object.assign(actions, {
  'meet-tamer'(el) { meetTamer(el.dataset.id, el.dataset.turn); },
  bracket() {
    if (!state.game?.bracket) return;
    openOverlay(bracketHtml());
  },
  'close-overlay': closeOverlay,
});

setupDrag(app, {
  enabled: () => state.screen === 'lineup',
  onDrop({ kind, iid, pos, zone, index }) {
    const L = state.lineup;
    state.lineupError = '';
    state.luSel = null;
    if (zone === 'lineup') {
      if (kind === 'pool') {
        if (L.monsters.includes(iid)) return;
        if (L.monsters.length + L.spells.length >= TUNING.MAX_LINEUP) { state.lineupError = `At most ${TUNING.MAX_LINEUP} slots.`; render(); return; }
        L.monsters.splice(index, 0, iid);
      } else {
        const [moved] = L.monsters.splice(pos, 1);
        L.monsters.splice(index, 0, moved);                 // takes the place it was dropped on
      }
    } else if (zone === 'pool' && kind === 'slot') {
      L.monsters.splice(pos, 1);
    }
    render();
  },
});

// Info cards for the beasts: "draft:<iid>" on the pack page, "pool:<iid>" in the lineup page's drawer, "slot:<iid>" on its field.
const lineupTips = setupLineupTips(app, {
  enabled: () => ['lineup', 'draft'].includes(state.screen),
  html(key) {
    const [where, iid] = key.split(':');
    if (where === 'draft') {
      const d = state.game.draft;
      const card = [...(d?.packs[ME] || []), ...(d?.bonus?.[ME] || []), ...(state.ui.peek || []), ...poolOf(state.game, ME)].find((x) => x.iid === iid);
      return card ? lineupTip(card, { affinity: affinityOf(me()), tamer: me().tamer, sprite: spriteImg }) : '';
    }
    const inst = poolOf(state.game, ME).find((x) => x.iid === iid);
    return inst ? lineupTip(inst, {
      affinity: affinityOf(me()), battlefield: myCond().battlefield, sprite: spriteImg,
      pos: where === 'slot' ? state.lineup.monsters.indexOf(iid) : -1,
    }) : '';
  },
});

// Info cards for the Tamers on the Sparkle Cup poster, wherever it shows.
const tamerTips = setupTamerTips((id) => {
  const p = state.game && player(id);
  return p?.tamer ? tamerTip(p.tamer, { owner: p.name, mine: id === ME, sprite: (t, cls) => spriteImg(portrait(t), cls) }) : '';
});

document.getElementById('overlay')?.addEventListener('click', (ev) => { if (ev.target.id === 'overlay') closeOverlay(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeOverlay(); });

// These actions make their own sound (pick, a voice…).
const QUIET_ACTIONS = new Set(['draft-pick', 'bonus-pick', 'pick-tamer', 'meet-tamer', 'boss-tamer', 'take-spoils', 'after-perk']);

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  if (!QUIET_ACTIONS.has(el.dataset.action)) sfx('click');
  try {
    actions[el.dataset.action]?.(el);
  } catch (err) {
    console.error(err);
    toast(`Oops: ${err.message}`);
  }
});

// Back after a reload or a dropped connection? Resume the seat.
const saved = sessionStorage.getItem('tamers.session');
if (!ONLINE_PLAY) sessionStorage.removeItem('tamers.session');
else if (saved) {
  try { net.session = JSON.parse(saved); goOnline(null); } catch { sessionStorage.removeItem('tamers.session'); }
}
installPixelStyles();
installSound();
installFullscreen();
resolveShareBase();
document.getElementById('fanfare')?.addEventListener('click', (ev) => { ev.currentTarget.hidden = true; });
if (new URLSearchParams(location.search).has('sheet')) renderSheet();
else render();
if (!ONLINE_PLAY && new URLSearchParams(location.search).has('room')) roomsClosed();

// Sprite sheet for art review: index.html?sheet
function renderSheet() {
  const group = (title, ids, cls) => `<h3>${title}</h3><div class="sheet">${ids.map((id) => `<figure>${spriteImg(id, cls)}<figcaption>${id}</figcaption></figure>`).join('')}</div>`;
  const byEl = Object.keys(ELEMENTS).map((el) => group(ELEMENTS[el].name, CARDS.filter((c) => c.element === el).map((c) => c.id), 'px-card'));
  app.innerHTML = `<div class="panel">${byEl.join('')}${group('Tamers', TAMERS.map((t) => t.id), 'px-tamer')}${group('Icons', ['pako', 'star', 'sparkle', 'gem-common', 'gem-rare', 'gem-epic', 'gem-legendary'], 'px-icon')}</div>`;
}

// Exposed for quick debugging in the console.
window.__tamers = { state, net, RARITY_RANK, nextPackFor };
