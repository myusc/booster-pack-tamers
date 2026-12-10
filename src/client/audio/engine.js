// Shared Web Audio setup (M6): one AudioContext, master / sfx / music buses, and the saved settings.
// The context is only created on the first user gesture (browser autoplay rules).

const KEY = 'tamers.audio';
const DEFAULTS = { master: 0.8, sfx: 0.8, music: 0.5, muted: false };

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}

export const settings = load();
let ctx = null;
let buses = null;
let noise = null;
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
  buses.music.gain.setTargetAtTime(level(settings.music) * 0.6, t, 0.03);
}

export function setSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(KEY, JSON.stringify(settings));
  apply();
}

export function unlock() {
  if (ctx) {
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const master = ctx.createGain();
  // A gentle limiter so stacked hits never clip.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.15;
  master.connect(comp).connect(ctx.destination);
  const sfx = ctx.createGain(); sfx.connect(master);
  const music = ctx.createGain(); music.connect(master);
  buses = { master, sfx, music };
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  apply();
  for (const fn of readyHooks.splice(0)) fn();
}

export function installAudioUnlock() {
  const go = () => unlock();
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, go, { capture: true, passive: true });
  // Pause everything while the tab is hidden; resume when it comes back.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });
}
