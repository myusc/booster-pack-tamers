// The Tamers' and Pako's voices: recordings made with tools/make-voices.mjs, one MP3 per character in src/voices/.
// voice-clips.js says where each line starts and how long it is. A voice that isn't there yet, or can't play, never
// holds the game up: the character's 3-note chirp plays instead.
import { audio, bus, onReady, settings, setDuck } from './engine.js';
import { chirp } from './sfx.js';
import { CLIPS, VOICE_SET } from './voice-clips.js';

const KEEP = 4;                        // decoded voices take memory, so only the last few stay
const PATIENCE = 1500;                 // ms a tap on a Tamer waits for the download before it chirps
const loading = new Map();             // id -> Promise of the decoded sound, or null when it failed
const failed = new Map();              // id -> when, so a missing file isn't asked for again and again
const ready = new Map();               // id -> AudioBuffer, the most recently used last
let now = null;                        // what is being said: { src, buffer, from, until, startedAt }
let paused = null;                     // the same, held by the pause button
let asked = 0;                         // counts requests, so a slow download never talks over something newer

const on = () => !settings.muted && settings.master > 0 && settings.voice > 0;
const context = () => new Promise((res) => onReady(() => res(audio())));

/** Get a character's voice ready. Does nothing while voices are off. */
export function loadVoice(id) {
  if (!CLIPS[id] || !on()) return Promise.resolve(null);
  if (ready.has(id)) return Promise.resolve(ready.get(id));
  if (performance.now() - failed.get(id) < 30000) return Promise.resolve(null);
  if (!loading.has(id)) {
    loading.set(id, (async () => {
      try {
        const res = await fetch(new URL(`../../voices/${id}.mp3?v=${VOICE_SET}`, import.meta.url));
        if (!res.ok) throw new Error(`voice ${id}: ${res.status}`);
        const bytes = await res.arrayBuffer();
        const ctx = await context();   // there is none before the first tap
        const buffer = await new Promise((ok, no) => ctx.decodeAudioData(bytes, ok, no));
        ready.set(id, buffer);
        for (const old of ready.keys()) { if (ready.size <= KEEP) break; ready.delete(old); }
        return buffer;
      } catch { failed.set(id, performance.now()); return null; } finally { loading.delete(id); }
    })());
  }
  return loading.get(id);
}

function start(buffer, from, until, delay = 0) {
  const ctx = audio();
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buffer;
  src.connect(gain).connect(bus('voice'));
  const startedAt = ctx.currentTime + delay;
  src.start(startedAt, from, until - from);
  const mine = { src, gain, buffer, from, until, startedAt };
  now = mine;
  setDuck(true);
  src.onended = () => { if (now === mine) { now = null; setDuck(false); } };
}

function halt() {
  if (!now) return;
  const { src, gain } = now; const t = audio().currentTime;
  now = null;
  gain.gain.setTargetAtTime(0, t, 0.015);     // a quick fade, so it doesn't click
  try { src.stop(t + 0.08); } catch { /* already over */ }
  setDuck(false);
}

export function stopVoice() { asked++; paused = null; halt(); }

/** The battle's pause button: stop in the middle of a word, and carry on from there. */
export function setVoicePaused(p) {
  if (p && now) {
    const said = Math.max(0, audio().currentTime - now.startedAt);
    paused = { ...now, from: now.from + said, delay: Math.max(0, now.startedAt - audio().currentTime) };
    halt();
  } else if (!p && paused) {
    const { buffer, from, until, delay } = paused;
    paused = null;
    if (from < until) start(buffer, from, until, delay);
  }
}

/**
 * `id` says `line`, after `at` seconds. Returns how many seconds the line takes, or 0 when the chirp plays instead.
 * patient: the voice may still be downloading, so wait a moment for it (then the answer is always 0).
 */
export function speak(id, line, { at = 0, patient = false } = {}) {
  stopVoice();
  const ctx = audio();
  const clip = CLIPS[id]?.[line];
  if (!clip || !on() || (ctx && ctx.state !== 'running' && !patient)) { chirp(id, at); return 0; }
  const buffer = ready.get(id);
  if (buffer && ctx) {
    ready.delete(id); ready.set(id, buffer);
    start(buffer, clip[0], clip[0] + clip[1] + 0.12, at);   // 0.12: MP3 shifts the sound a little. Silence follows each line.
    return clip[1];
  }
  const loaded = loadVoice(id);
  if (!patient) { chirp(id, at); return 0; }
  const mine = asked; const since = performance.now();
  Promise.race([loaded, new Promise((r) => setTimeout(r, PATIENCE))]).then((b) => {
    if (mine !== asked) return;
    if (b && on()) speak(id, line, { at: Math.max(0, at - (performance.now() - since) / 1000) });
    else chirp(id);
  });
  return 0;
}
