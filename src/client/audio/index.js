// Audio entry point (M6): re-exports the synth pieces and builds the 🔊 sound settings panel.
import { settings, setSetting, installAudioUnlock, unlock } from './engine.js';
import { sfx } from './sfx.js';
import { playMusic, stopMusic, setMusicPaused } from './music.js';
import { speak, stopVoice, loadVoice, setVoicePaused } from './voice.js';

export { sfx, playMusic, stopMusic, speak, stopVoice, loadVoice };

// The battle's pause button holds the music and whoever is talking.
export function setSoundPaused(p) { setMusicPaused(p); setVoicePaused(p); }

const testVoice = (at) => speak('lulu-lute', 'Encore! Encore!', { at, patient: true });

const SLIDERS = [['master', 'Master'], ['music', 'Music'], ['sfx', 'Sound effects'], ['voice', 'Voices']];

function icon() { return settings.muted || settings.master === 0 ? '🔇' : '🔊'; }

export function installSound() {
  installAudioUnlock();
  const btn = document.getElementById('sound-btn');
  const panel = document.getElementById('sound-panel');
  if (!btn || !panel) return;
  const draw = () => {
    btn.textContent = icon();
    btn.title = settings.muted ? 'Sound is muted' : 'Sound settings';
    panel.innerHTML = `${'<i class="cup-corner"></i>'.repeat(4)}<h3 class="cup-title">Sound</h3>
      <label class="mute-row"><input type="checkbox" data-sound="muted" ${settings.muted ? 'checked' : ''}> Mute everything</label>
      ${SLIDERS.map(([k, label]) => `<label class="slider-row"><span>${label}</span>
        <input type="range" min="0" max="100" step="5" value="${Math.round(settings[k] * 100)}" data-sound="${k}" ${settings.muted ? 'disabled' : ''}>
        <output>${Math.round(settings[k] * 100)}</output></label>`).join('')}
      <div class="actions"><button class="small ghost" data-sound-test>🎵 Test</button><button class="small" data-sound-close>Done</button></div>`;
  };
  draw();
  btn.addEventListener('click', () => { unlock(); panel.hidden = !panel.hidden; if (!panel.hidden) draw(); });
  panel.addEventListener('input', (ev) => {
    const k = ev.target.dataset.sound;
    if (!k) return;
    if (k === 'muted') { setSetting('muted', ev.target.checked); draw(); return; }
    setSetting(k, Number(ev.target.value) / 100);
    ev.target.nextElementSibling.textContent = ev.target.value;
    btn.textContent = icon();
  });
  // Preview the sfx level when a slider is let go.
  panel.addEventListener('change', (ev) => { if (ev.target.dataset.sound === 'sfx' || ev.target.dataset.sound === 'master') sfx('pick'); if (ev.target.dataset.sound === 'voice') testVoice(0); });
  panel.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-sound-close]')) panel.hidden = true;
    if (ev.target.closest('[data-sound-test]')) { sfx('heal'); testVoice(0.35); }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') panel.hidden = true;
    // M toggles mute (not while typing a name or room code).
    if ((ev.key === 'm' || ev.key === 'M') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) {
      setSetting('muted', !settings.muted); draw();
    }
  });
  document.addEventListener('click', (ev) => {
    if (!panel.hidden && !panel.contains(ev.target) && ev.target !== btn) panel.hidden = true;
  });
}
