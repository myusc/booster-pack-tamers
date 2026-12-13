// Chiptune step sequencer (M6). Plays the note-pattern tracks from score.js on 4 chip channels:
// lead (25% pulse), bass (triangle), arpeggio (12.5% pulse, quiet) and noise drums. A track can add an
// echo of its lead.
// A look-ahead scheduler queues notes ~120 ms ahead on the audio clock, so timing stays tight.
import { audio, bus, noiseBuffer, onReady } from './engine.js';
import { TRACKS, parseTrack, midiToHz, STEPS_PER_BAR } from './score.js';

const LOOKAHEAD = 0.12;
const TICK_MS = 25;
const parsed = Object.fromEntries(Object.entries(TRACKS).map(([id, t]) => [id, parseTrack(t)]));
const waves = {};

function pulse(ctx, duty) {
  const key = `p${duty}`;
  if (waves[key]) return waves[key];
  const n = 32;
  const real = new Float32Array(n); const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  waves[key] = ctx.createPeriodicWave(real, imag);
  return waves[key];
}

let current = null; // { id, out, step, nextTime, timer }
let wanted = null;

function voice(ctx, out, t, dur, { wave, freq, vol, release = 0.04, slide }) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const o = ctx.createOscillator();
  if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave);
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + Math.min(dur, 0.12));
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}

function drum(ctx, out, t, kind) {
  if (kind === 'k') { voice(ctx, out, t, 0.14, { wave: 'sine', freq: 150, slide: 45, vol: 0.5 }); return; }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const spec = { s: ['bandpass', 1800, 0.12, 0.18], h: ['highpass', 7000, 0.035, 0.07], o: ['highpass', 6000, 0.22, 0.07] }[kind];
  if (!spec) return;
  const [type, freq, dur, vol] = spec;
  f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

function scheduleStep(ctx, song, track, step, t, stepDur) {
  const out = current.out;
  for (const e of track.lead.events) if (e.step === step) voice(ctx, out, t, e.len * stepDur * 0.95, { wave: pulse(ctx, 0.25), freq: midiToHz(e.midi), vol: 0.16 });
  if (song.echo) for (const e of track.lead.events) if (e.step === step) voice(ctx, out, t + 3 * stepDur, Math.min(e.len, 3) * stepDur * 0.9, { wave: pulse(ctx, 0.125), freq: midiToHz(e.midi), vol: 0.035 });
  for (const e of track.bass.events) if (e.step === step) voice(ctx, out, t, e.len * stepDur * 0.9, { wave: 'triangle', freq: midiToHz(e.midi), vol: 0.32 });
  for (const e of track.arp.events) if (e.step === step) voice(ctx, out, t, Math.min(e.len, 1) * stepDur * 0.8, { wave: pulse(ctx, 0.125), freq: midiToHz(e.midi), vol: 0.05, release: 0.02 });
  for (const e of track.drums.events) if (e.step === step) drum(ctx, out, t, e.drum);
}

function tick() {
  const ctx = audio();
  if (!ctx || !current) return;
  const song = TRACKS[current.id];
  const track = parsed[current.id];
  const stepDur = 60 / song.bpm / 4;
  const total = track.lead.steps;
  while (current.nextTime < ctx.currentTime + LOOKAHEAD) {
    if (current.step >= total) {
      if (song.loop) current.step = 0;
      else {
        // A one-shot track (the champion fanfare): let the last note ring, then move on to `then`.
        const done = current;
        clearInterval(done.timer);
        setTimeout(() => {
          if (current !== done) return;
          done.out.disconnect();
          current = null;
          if (song.then && wanted === done.id) start(song.then);
        }, Math.max(0, (done.nextTime - ctx.currentTime) * 1000 + 400));
        return;
      }
    }
    // Swing-free 16ths; skip scheduling if we fell far behind (tab was hidden).
    if (current.nextTime < ctx.currentTime - 0.2) current.nextTime = ctx.currentTime + 0.02;
    scheduleStep(ctx, song, track, current.step, current.nextTime, stepDur);
    current.step++;
    current.nextTime += stepDur;
  }
}

function fadeOut(c) {
  const ctx = audio();
  if (!c || !ctx) return;
  clearInterval(c.timer);
  c.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
  setTimeout(() => c.out.disconnect(), 900);
}

function start(id) {
  const ctx = audio();
  if (!ctx || !TRACKS[id]) return;
  paused = false;                      // a new track always plays
  fadeOut(current);
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(bus('music'));
  current = { id, out, step: 0, nextTime: ctx.currentTime + 0.08, timer: null };
  current.timer = setInterval(tick, TICK_MS);
  tick();
}

// Ask for a track; a no-op when it's already playing. null stops the music.
export function playMusic(id) {
  if (wanted === id) return;
  wanted = id;
  if (id && current?.id === id) return;
  if (!audio()) return; // starts on the first click (see onReady below)
  if (!id) { fadeOut(current); current = null; return; }
  start(id);
}

export function stopMusic() { playMusic(null); }

// Pause and resume the current track in place (used by the battle's pause button).
// Notes already queued are silenced by a quick fade; resuming continues from the same step.
let paused = false;
export function setMusicPaused(p) {
  const ctx = audio();
  if (!ctx || !current || p === paused) return;
  paused = p;
  if (p) {
    clearInterval(current.timer);
    current.timer = null;
    current.out.gain.cancelScheduledValues(ctx.currentTime);
    current.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
  } else {
    current.out.gain.cancelScheduledValues(ctx.currentTime);
    current.out.gain.setTargetAtTime(1, ctx.currentTime + 0.05, 0.02);
    current.nextTime = ctx.currentTime + 0.12;
    current.timer = setInterval(tick, TICK_MS);
  }
}
export const musicPaused = () => paused;
export const musicPlaying = () => current?.id || null;
export const BAR_SECONDS = (id) => (60 / TRACKS[id].bpm / 4) * STEPS_PER_BAR;

onReady(() => { if (wanted) start(wanted); });
