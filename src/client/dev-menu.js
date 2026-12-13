// Hidden developer menu: hold the Debug button on the About page for 3 seconds (about.js loads this file then).
// - Music: every track in score.js, plus the short win / lose / legendary tunes.
// - Battlefields: every backdrop, and each one full size with its two team patches, as in a battle.
// - Secret boss: how to find Pako, and a team that beats him, with pictures.
// - Unlock all Tamers: counts as a Sparkle Cup win with each, so they're in color and can challenge the secret boss.
// - Reset the game: locks every Tamer again and makes Pako unbeaten, after asking once.
// The lists come from the game's own data, so anything new shows up here by itself. Nothing is sent, and only three
// buttons change something saved on the device: Unmute (the sound setting, like the 🔊 panel), Unlock and Reset.
import { BATTLEFIELDS } from '../shared/data/rules.js';
import { TAMERS, TAMERS_BY_ID } from '../shared/data/tamers.js';
import { PAKO, BOSS_TEAM, BOSS_BEATER } from '../shared/boss.js';
import { portrait } from '../shared/art/index.js';
import { spriteImg } from './sprites.js';
import { cardHtml } from './card-html.js';
import { wonTamers, recordWin, bossBeaten, resetProgress } from './trophies.js';
import { backdropUrl } from './backdrops.js';
import { patchUrl } from './patches.js';
import { TRACKS } from './audio/score.js';
import { settings, setSetting } from './audio/engine.js';
import { musicPlaying } from './audio/music.js';
import { installSound, playMusic, stopMusic, sfx } from './audio/index.js';

const TRACK_INFO = {
  lobby: ['Lobby Calm', 'Menu, draft and lineup'],
  battle: ['Battle', 'Semifinals and replays'],
  final: ['Final', 'The last battle'],
  champion: ['Champion', 'Plays once, then Lobby Calm'],
};
const TUNES = [['victory', '🏆 Victory'], ['defeat', '💧 Defeat'], ['legendaryPull', '🌟 Legendary pull']];

let el = null;      // the overlay, made the first time
let view = 'home';  // home | music | fields | field | boss | reset
let at = 0;         // which battlefield is shown full size
let timer = null;
let opener = null;

const head = (title) => `${'<i class="cup-corner"></i>'.repeat(4)}<h2 class="cup-title" id="dev-title"><small>Developer</small>${title}</h2>`;
const foot = (back) => `<div class="actions center">${back ? '<button class="ghost" data-dev="home">‹ Back</button>' : ''}<button data-dev="close">Close</button></div>`;

const tamerRow = (t, text) => `<div class="dev-tamer el-${t.element}"><div class="cup-frame">${spriteImg(portrait(t.id), 'px-cup', t.name)}</div>
      <div><b>${t.name}</b>${text}</div></div>`;
// Numbered from the front of the line (1) to the back.
const teamCards = (ids) => `<ol class="dev-team">${ids.map((id, i) => `<li><b>${i + 1}${i === 0 ? ' · Front' : i === ids.length - 1 ? ' · Last' : ''}</b>${cardHtml({ id, bonus: { attack: 0, health: 0 } }, { mini: true })}</li>`).join('')}</ol>`;

const VIEWS = {
  home: () => `${head('Menu')}<div class="dev-menu">
      <button class="ghost" data-dev="music">🎵 Music</button>
      <button class="ghost" data-dev="fields">🏞️ Battlefields</button>
      <button class="ghost" data-dev="boss">🤫 Secret boss</button>
      ${TAMERS.every((t) => wonTamers().has(t.id)) ? '<button class="ghost" data-dev="unlock" disabled>✅ All Tamers unlocked</button>' : '<button class="ghost" data-dev="unlock">🔓 Unlock all Tamers</button>'}
      ${wonTamers().size || bossBeaten() ? '<button class="ghost" data-dev="reset">🔒 Reset the game</button>' : '<button class="ghost" data-dev="reset" disabled>🔒 Everything is locked</button>'}</div>${foot(false)}`,
  reset: () => `${head('Reset the game?')}
    <p class="dev-ask">🔒 All 12 Tamers lock again${bossBeaten() ? ', and Pako gives the trophy back' : ''}. You can’t undo this.</p>
    <p class="dev-ask">Your name, sound and battle speed stay.</p>
    <div class="actions center"><button class="ghost" data-dev="home">Keep my progress</button><button data-dev="reset-now">🔒 Reset</button></div>`,
  music: () => `${head('Music')}
    ${settings.muted ? '<p class="dev-muted">🔇 Sound is muted. <button class="small" data-dev="unmute">Unmute</button></p>' : ''}
    <div class="dev-tracks">${Object.keys(TRACKS).map((id) => `<button class="ghost" data-track="${id}" aria-pressed="false"><i>▶</i>
      <span><b>${TRACK_INFO[id]?.[0] || id}</b><small>${TRACK_INFO[id]?.[1] || ''} · ${TRACKS[id].bpm} bpm</small></span></button>`).join('')}</div>
    <h3>Short tunes</h3>
    <div class="dev-tunes">${TUNES.map(([id, name]) => `<button class="ghost small" data-tune="${id}">${name}</button>`).join('')}</div>${foot(true)}`,
  fields: () => `${head('Battlefields')}
    <div class="dev-fields">${BATTLEFIELDS.map((f, i) => `<button data-field="${i}"><img src="${backdropUrl(f.id)}" alt="" width="240" height="120"><span>${f.icon} ${f.name}</span></button>`).join('')}</div>${foot(true)}`,
  boss: () => {
    const t = TAMERS_BY_ID[BOSS_BEATER.tamer];
    return `${head('Secret Boss')}
    <h3>🔎 How to find him</h3>
    <ol class="dev-steps"><li>Win the Sparkle Cup with any Tamer. For this team, win it with <b>${t.name}</b>, or tap “Unlock all Tamers” in this menu.</li>
      <li>On the main menu, tap <b>Pako</b> or the <b>gold trophy</b>.</li>
      <li>Pick your Tamer and tap <b>Challenge Pako!</b></li></ol>
    <h3>👑 Who you fight</h3>
    ${tamerRow(PAKO, '<p>All 6 legendaries, always on Sunny Meadow. No passive, no signature, no traps.</p>')}
    ${teamCards(BOSS_TEAM)}
    <h3>🏆 How to beat him</h3>
    ${tamerRow(t, `<p><b>Passive:</b> ${t.passiveText}</p><p><b>🌟 ${t.signature.name}:</b> ${t.signature.text}</p>`)}
    ${teamCards(BOSS_BEATER.team)}
    <ul class="dev-steps"><li><b>Keep this order.</b> It wins about 9 times in 10. With the same beasts back to front, you almost always lose.</li>
      <li><b>Why it works:</b> five of the six use magic, so ${t.name} gives each of them extra health. Baku Dreameater and Basil-lisk can stun his legendaries, and Cerberus Pup takes the hits in front.</li>
      <li><b>No traps:</b> each one would take a beast’s place.</li></ul>${foot(true)}`;
  },
  field: () => {
    const f = BATTLEFIELDS[at];
    return `<div class="dev-stage bf-${f.id}" style="--bd: url(${backdropUrl(f.id)}); --patch: url(${patchUrl(f.id)})"><i></i><i></i></div>
      <div class="dev-bar"><button class="ghost" data-step="-1" aria-label="Previous">‹</button>
        <p><b id="dev-title">${f.icon} ${f.name}</b><small>${f.text}</small><small>${at + 1} of ${BATTLEFIELDS.length}</small></p>
        <button class="ghost" data-step="1" aria-label="Next">›</button><button data-dev="fields" aria-label="All battlefields">✕</button></div>`;
  },
};

// Marks the track that is really playing (the champion fanfare hands over to the lobby track by itself).
function markTrack() {
  const now = musicPlaying();
  el.querySelectorAll('[data-track]').forEach((b) => {
    const on = b.dataset.track === now;
    if (b.classList.contains('on') === on) return;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.querySelector('i').textContent = on ? '■' : '▶';
  });
}

function show(next) {
  if (view === 'music' && next !== 'music') stopMusic();
  view = next;
  clearInterval(timer);
  el.classList.toggle('full', view === 'field');
  const card = el.firstElementChild;
  card.className = view === 'field' ? 'dev-full' : 'overlay-card dev-card';
  card.innerHTML = VIEWS[view]();
  card.scrollTop = 0;
  if (view === 'music') { markTrack(); timer = setInterval(markTrack, 200); }
  card.querySelector('button')?.focus({ preventScroll: true });
}

function close() {
  stopMusic();
  clearInterval(timer);
  el.hidden = true;
  document.documentElement.classList.remove('dev-open');
  opener?.focus({ preventScroll: true });
}

function step(n) { at = (at + n + BATTLEFIELDS.length) % BATTLEFIELDS.length; show('field'); }

function onClick(ev) {
  const b = ev.target.closest('button');
  if (!b) { if (ev.target === el) close(); return; }
  const { dev, track, tune, field, step: by } = b.dataset;
  if (dev === 'close') close();
  else if (dev === 'unmute') { setSetting('muted', false); show('music'); }
  else if (dev === 'unlock') { TAMERS.forEach((t) => recordWin(t.id)); show('home'); }
  else if (dev === 'reset-now') { resetProgress(); show('home'); }
  else if (dev) show(dev);
  else if (track) {
    const playing = musicPlaying() === track;
    stopMusic();                       // so the same track can start again from the top
    if (!playing) playMusic(track);
    markTrack();
  } else if (tune) { stopMusic(); sfx(tune); markTrack(); }
  else if (field) { at = Number(field); show('field'); }
  else if (by) { step(Number(by)); el.querySelector(`[data-step="${by}"]`).focus({ preventScroll: true }); }
}

function onKey(ev) {
  if (el.hidden) return;
  if (ev.key === 'Escape') {
    if (view === 'home') close(); else show(view === 'field' ? 'fields' : 'home');
  } else if (view === 'field' && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) step(ev.key === 'ArrowLeft' ? -1 : 1);
}

export function openDevMenu(from) {
  opener = from;
  if (!el) {
    installSound();
    el = document.createElement('div');
    el.className = 'overlay dev';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'dev-title');
    el.innerHTML = '<div></div>';
    document.body.append(el);
    el.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
  }
  el.hidden = false;
  document.documentElement.classList.add('dev-open');
  show('home');
}
