// Sound effects synth (M6). Every sound is a small preset: oscillator or noise, envelope,
// pitch slide and filter. Cute "pon"/"pyon" blips, chimes and squeaky pops; no harsh noise.
import { audio, bus, noiseBuffer } from './engine.js';
import { noteToMidi, midiToHz, CHIRPS } from './score.js';

const hz = (n) => (typeof n === 'number' ? n : midiToHz(noteToMidi(n)));

// One voice. at = seconds from now.
function tone({ wave = 'square', f0, f1 = f0, dur = 0.1, vol = 0.2, at = 0, attack = 0.004, filter, q = 1, out = 'sfx', vibrato = 0 }) {
  const ctx = audio();
  if (!ctx) return;
  const t = ctx.currentTime + at;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let src;
  if (wave === 'noise') {
    src = ctx.createBufferSource();
    src.buffer = noiseBuffer();
    src.loop = true;
  } else {
    src = ctx.createOscillator();
    src.type = wave;
    src.frequency.setValueAtTime(hz(f0), t);
    if (f1 !== f0) src.frequency.exponentialRampToValueAtTime(hz(f1), t + dur * 0.9);
    if (vibrato) {
      const lfo = ctx.createOscillator(); const depth = ctx.createGain();
      lfo.frequency.value = 18; depth.gain.value = vibrato;
      lfo.connect(depth).connect(src.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.02);
    }
  }
  let node = src;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type || 'lowpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(filter.f0, t);
    if (filter.f1) f.frequency.exponentialRampToValueAtTime(filter.f1, t + dur);
    node = node.connect(f);
  }
  node.connect(g).connect(bus(out));
  src.start(t);
  src.stop(t + dur + 0.02);
}

// A run of short notes: seq(['C6','E6','G6'], 0.06, { wave: 'triangle' }).
function seq(notes, step, opts = {}, at = 0) {
  notes.forEach((n, k) => { if (n) tone({ dur: step * 1.6, ...opts, f0: n, at: at + k * step }); });
}

export const SFX = {
  click: () => tone({ wave: 'square', f0: 880, f1: 1320, dur: 0.05, vol: 0.06 }),
  flip: () => {
    tone({ wave: 'noise', dur: 0.05, vol: 0.05, filter: { type: 'bandpass', f0: 3200 }, q: 2 });
    tone({ wave: 'triangle', f0: 1100, f1: 1700, dur: 0.06, vol: 0.08 });
  },
  packOpen: () => {
    tone({ wave: 'noise', dur: 0.28, vol: 0.12, filter: { type: 'bandpass', f0: 700, f1: 5000 }, q: 3 }); // riiip
    seq(['C6', 'E6', 'G6', 'C7', 'E7'], 0.055, { wave: 'triangle', vol: 0.13 }, 0.18);
  },
  pick: () => { // "pyon!"
    tone({ wave: 'square', f0: 520, f1: 1500, dur: 0.11, vol: 0.09 });
    tone({ wave: 'triangle', f0: 'C6', dur: 0.12, vol: 0.1, at: 0.06 });
  },
  tick: () => tone({ wave: 'triangle', f0: 1760, dur: 0.035, vol: 0.12 }),
  hit: () => { // squeaky pop
    tone({ wave: 'square', f0: 420, f1: 140, dur: 0.09, vol: 0.13, filter: { f0: 2400 } });
    tone({ wave: 'noise', dur: 0.05, vol: 0.06, filter: { f0: 1800 } });
  },
  shot: () => {
    tone({ wave: 'noise', dur: 0.08, vol: 0.05, filter: { type: 'highpass', f0: 2500 } });
    tone({ wave: 'triangle', f0: 1300, f1: 500, dur: 0.13, vol: 0.12 });
  },
  zap: () => {
    tone({ wave: 'square', f0: 700, f1: 2200, dur: 0.14, vol: 0.06, vibrato: 60, filter: { f0: 3500 } });
    seq(['E6', 'B6'], 0.04, { wave: 'triangle', vol: 0.07 }, 0.08);
  },
  whoosh: () => tone({ wave: 'noise', dur: 0.22, vol: 0.08, filter: { type: 'bandpass', f0: 500, f1: 2200 }, q: 4 }),
  clank: () => {
    tone({ wave: 'square', f0: 1900, dur: 0.07, vol: 0.05, filter: { type: 'highpass', f0: 1200 } });
    tone({ wave: 'square', f0: 2530, dur: 0.06, vol: 0.04, filter: { type: 'highpass', f0: 1200 } });
    tone({ wave: 'triangle', f0: 950, dur: 0.1, vol: 0.08 });
  },
  heal: () => seq(['E6', 'G#6', 'B6', 'E7'], 0.05, { wave: 'triangle', vol: 0.1 }),
  poison: () => { tone({ wave: 'sine', f0: 320, f1: 160, dur: 0.12, vol: 0.13 }); tone({ wave: 'sine', f0: 260, f1: 130, dur: 0.12, vol: 0.1, at: 0.1 }); },
  stun: () => { tone({ wave: 'triangle', f0: 900, f1: 600, dur: 0.12, vol: 0.1 }); tone({ wave: 'triangle', f0: 1000, f1: 700, dur: 0.12, vol: 0.1, at: 0.12 }); },
  nap: () => seq(['G5', 'E5', 'C5'], 0.16, { wave: 'sine', vol: 0.08 }),
  faint: () => { // spin down, then puff into stars
    tone({ wave: 'triangle', f0: 880, f1: 220, dur: 0.32, vol: 0.12 });
    seq(['C7', 'G7', 'E7'], 0.05, { wave: 'triangle', vol: 0.06 }, 0.26);
  },
  round: () => seq(['G5', 'C6'], 0.07, { wave: 'triangle', vol: 0.08 }),
  cardLand: () => { // a card slaps down on the grass
    tone({ wave: 'noise', dur: 0.05, vol: 0.09, filter: { type: 'bandpass', f0: 900 } });
    tone({ wave: 'triangle', f0: 300, f1: 150, dur: 0.07, vol: 0.1 });
  },
  summon: () => { // a beast climbs out of its card
    tone({ wave: 'triangle', f0: 420, f1: 1250, dur: 0.3, vol: 0.06 });
    tone({ wave: 'square', f0: 1680, dur: 0.06, vol: 0.03, at: 0.28, filter: { f0: 4000 } });
  },
  trapSet: () => { tone({ wave: 'square', f0: 700, dur: 0.04, vol: 0.05, filter: { f0: 2400 } }); tone({ wave: 'square', f0: 470, dur: 0.07, vol: 0.06, at: 0.07, filter: { f0: 2000 } }); },
  trap: () => {
    seq(['G4', 'C5'], 0.08, { wave: 'square', vol: 0.09, filter: { f0: 3000 } });
    tone({ wave: 'noise', dur: 0.16, vol: 0.07, filter: { type: 'bandpass', f0: 1500 }, at: 0.14 });
    tone({ wave: 'square', f0: 'C6', dur: 0.18, vol: 0.08, at: 0.16, filter: { f0: 3000 } });
  },
  signature: () => seq(['C5', 'E5', 'G5', 'C6', 'E6'], 0.045, { wave: 'square', vol: 0.07, filter: { f0: 4000 } }),
  legend: () => {
    seq(['C6', 'E6', 'G6', 'C7', 'E7', 'G7'], 0.06, { wave: 'triangle', vol: 0.12 });
    seq(['C5', 'G5', 'C6'], 0.12, { wave: 'square', vol: 0.05, filter: { f0: 3000 } }, 0.05);
  },
  legendaryPull: () => {
    tone({ wave: 'noise', dur: 0.5, vol: 0.06, filter: { type: 'highpass', f0: 4000 } });
    seq(['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7'], 0.07, { wave: 'square', vol: 0.07, filter: { f0: 4000 } });
    seq(['C7', 'G6', 'E7', 'C7', 'G7'], 0.09, { wave: 'triangle', vol: 0.09 }, 0.5);
  },
  spoils: () => { // treasure chest
    tone({ wave: 'noise', dur: 0.3, vol: 0.05, filter: { type: 'highpass', f0: 5000 } });
    seq(['G5', 'B5', 'D6', 'G6', 'B6'], 0.07, { wave: 'triangle', vol: 0.12 });
  },
  victory: () => {
    seq(['C5', 'E5', 'G5', 'C6', null, 'G5', 'C6'], 0.1, { wave: 'square', vol: 0.09, filter: { f0: 3500 } });
    tone({ wave: 'square', f0: 'E6', dur: 0.6, vol: 0.08, at: 0.7, filter: { f0: 3500 } });
    seq(['C3', 'G3', 'C4'], 0.25, { wave: 'triangle', vol: 0.15 }, 0.05);
  },
  defeat: () => { // cute "wah wah"
    seq(['G4', 'F#4', 'F4'], 0.22, { wave: 'triangle', vol: 0.13 });
    tone({ wave: 'triangle', f0: 'E4', f1: 'D4', dur: 0.7, vol: 0.13, at: 0.66, vibrato: 6 });
  },
};

export function sfx(name) {
  if (!audio() || audio().state !== 'running') return;
  SFX[name]?.();
}

// A Tamer's 3-note voice chirp.
export function chirp(tamerId, at = 0) {
  const c = CHIRPS[tamerId];
  if (!c || !audio() || audio().state !== 'running') return;
  const soft = c.wave === 'sawtooth' || c.wave === 'square';
  seq(c.notes, c.step, { wave: c.wave, vol: soft ? 0.07 : 0.12, filter: soft ? { f0: 2600 } : undefined, attack: 0.008 }, at);
}
