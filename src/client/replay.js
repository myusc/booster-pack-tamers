// Replay page (M7): replay.html#r=<code>. Decodes the battle's inputs, re-runs the deterministic
// engine and plays the result in the same Battle Viewer the game uses. Nothing is sent to a server.
import { decodeReplay, runReplay } from '../shared/replay.js';
import { NO_MANA_LIMIT } from '../shared/boss.js';
import { BATTLEFIELDS_BY_ID } from '../shared/data/rules.js';
import { ART, spriteImg, installPixelStyles } from './sprites.js';
import { BattleViewer } from './battle-view.js';
import { resultCard, battleTitle } from './battle-result.js';
import { describe, abilityBadge, esc } from './battle-text.js';
import { sfx, speak, stopVoice, loadVoice, playMusic, stopMusic, setSoundPaused, installSound } from './audio/index.js';
import { installFullscreen } from './fullscreen.js';

const app = document.getElementById('app');
let viewer = null;
let replay = null;
let speed = 1;

function pako(text) {
  return `<div class="pako"><span class="face">${spriteImg('pako', 'px-pako', 'Pako')}</span><span class="bubble">Pako: ${text}</span></div>`;
}

function showError(message) {
  app.innerHTML = `<div class="panel center">
    ${pako(`Oh no… ${esc(message)}`)}
    <p class="muted">Ask your friend to copy the replay link again — the whole link, including the part after <code>#r=</code>.</p>
    <div class="actions"><a class="button" href="./">Play Booster Pack Tamers</a></div>
  </div>`;
}

function names(rep) {
  const a = rep.teams.A.tamer.name; const b = rep.teams.B.tamer.name;
  return a === b ? { A: `${a} (A)`, B: `${b} (B)` } : { A: a, B: b };
}

function start() {
  const result = runReplay(replay);
  const nm = names(replay);
  const field = BATTLEFIELDS_BY_ID[replay.battlefield];
  const record = {
    a: 0, b: 1, stage: replay.stage, cond: { battlefield: replay.battlefield, manaCap: replay.manaCap },
    lineups: { 0: { spells: replay.teams.A.spells }, 1: { spells: replay.teams.B.spells } },
    result, winnerId: result.winner === 'A' ? 0 : 1,
  };
  const tamer = (s) => replay.teams[s].tamer;
  app.innerHTML = `<div class="panel battle-panel">
    ${battleTitle({ stage: replay.stage, names: nm, tamers: { A: tamer('A'), B: tamer('B') }, replay: true })}
    <p class="muted small">${field.icon} ${esc(field.name)} — ${esc(field.text)} · 💎 ${replay.manaCap >= NO_MANA_LIMIT ? 'No mana limit' : `Mana cap ${replay.manaCap}`}</p>
    ${replay.outdated ? `<p class="warn">⚠️ This replay was saved with an older version of the battle rules (v${replay.version}), so it may play out differently than it did live.</p>` : ''}
    <div id="stage"></div>
    <div id="after"></div>
  </div>`;
  document.body.classList.add('in-battle');
  viewer?.destroy();
  for (const s of ['A', 'B']) loadVoice(tamer(s).id);
  viewer = new BattleViewer(document.getElementById('stage'), {
    record, names: nm, tamers: { A: tamer('A'), B: tamer('B') }, me: null,
    describe, art: ART, sprite: spriteImg, abilityBadge, sfx, speak, stopVoice,
    speed, onSpeed: (s) => { speed = s; }, onPause: setSoundPaused,
    onEnd: () => {
      const win = tamer(result.winner);
      stopMusic();
      sfx('victory');
      if (!viewer.saidWin) speak(win.id, win.win, { at: 1.5, patient: true });
      document.getElementById('after').innerHTML = resultCard({
        result, stage: replay.stage, names: nm, tamers: { A: tamer('A'), B: tamer('B') },
        actions: '<button data-action="again">▶ Watch again</button> <a class="button ghost" href="./">Play the game</a> <a class="button ghost" href="howto.html">📖 How to play</a>',
      });
    },
  });
  playMusic(replay.stage === 'semi' ? 'battle' : 'final');
  viewer.play();
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  sfx('click');
  const a = el.dataset.action;
  if (a === 'again') { start(); window.scrollTo(0, 0); }
  if (a === 'speed') viewer?.nextSpeed();
  if (a === 'skip') viewer?.skip();
});

installPixelStyles();
installSound();
installFullscreen();

function load() {
  const code = new URLSearchParams(location.hash.slice(1)).get('r');
  if (!code) { showError('this page needs a replay link.'); return; }
  try { replay = decodeReplay(code); } catch (err) { showError(err.message); return; }
  // The page plays right away; music and sounds join after the first tap (browser autoplay rules).
  start();
}
window.addEventListener('hashchange', load);
load();
