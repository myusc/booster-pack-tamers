// Shared Web Audio setup (M6): one AudioContext, master / sfx / music / voice buses, and the saved settings.
// The context is only created on the first user gesture (browser autoplay rules).
// Phones: a touch only counts as a gesture when the finger lifts (touchend / click), not on touchstart or
// pointerdown, so we listen for those too and keep resuming until the context is really running. iPhones
// also mute Web Audio with the ring/silent switch unless the page asks for media playback (audioSession).

const KEY = 'tamers.audio';
const DEFAULTS = { master: 0.8, sfx: 0.8, music: 0.5, voice: 0.9, muted: false };

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}

export const settings = load();
let ctx = null;
let buses = null;
let noise = null;
let ducked = false;                    // the music steps back while somebody talks
const readyHooks = [];

export const audio = () => ctx;
export const bus = (name) => buses?.[name];
export const noiseBuffer = () => noise;
export function onReady(fn) { if (ctx) fn(); else readyHooks.push(fn); }

// Volume sliders feel linear when the gain is squared.
const level = (v) => v * v;

function apply() {
  if (!buses) return;
  const t = ctx.currentTime;
  buses.master.gain.setTargetAtTime(settings.muted ? 0 : level(settings.master), t, 0.03);
  buses.sfx.gain.setTargetAtTime(level(settings.sfx), t, 0.03);
  buses.voice.gain.setTargetAtTime(level(settings.voice), t, 0.03);
  buses.music.gain.setTargetAtTime(level(settings.music) * (ducked ? 0.24 : 0.6), t, ducked ? 0.05 : 0.2);
}

export function setDuck(d) { if (d !== ducked) { ducked = d; apply(); } }

export function setSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(KEY, JSON.stringify(settings));
  apply();
}

// Play one silent sample: iOS only starts output once something plays inside a gesture.
function kick() {
  try {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    src.connect(ctx.destination); src.start(0);
  } catch { /* ignore */ }
}

export function unlock() {
  if (ctx) {
    if (ctx.state !== 'running' && !document.hidden) { ctx.resume().catch(() => {}); kick(); }  // suspended or 'interrupted' (iOS)
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older Safari */ }
  ctx = new AC();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  kick();
  const master = ctx.createGain();
  // A gentle limiter so stacked hits never clip.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.15;
  master.connect(comp).connect(ctx.destination);
  const sfx = ctx.createGain(); sfx.connect(master);
  const music = ctx.createGain(); music.connect(master);
  const voice = ctx.createGain(); voice.connect(master);
  buses = { master, sfx, music, voice };
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  apply();
  for (const fn of readyHooks.splice(0)) fn();
}

export function installAudioUnlock() {
  const go = () => unlock();
  for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown']) window.addEventListener(ev, go, { capture: true, passive: true });
  // Pause everything while the tab is hidden; resume when it comes back.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume().catch(() => {});  // if this isn't allowed, the next tap does it
  });
}
