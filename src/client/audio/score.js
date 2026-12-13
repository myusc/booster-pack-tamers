// Pure music data (M6): note parsing, the 4 chiptune tracks and the 12 Tamer voice chirps.
// No Web Audio here, so the tests can check it in Node.
//
// Track notation: one token per 16th-note step, 16 steps per bar.
//   C5, F#4, Bb5 … a note (octave 4 = middle C)
//   -             hold the previous note one more step
//   .             rest
// Drum tokens: k kick, s snare, h hat, o open hat, . rest.
// echo: true brings the lead back quietly three steps later.

const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToMidi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return null;
  return 12 * (Number(m[3]) + 1) + SEMITONE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const STEPS_PER_BAR = 16;

const CHORDS = {
  C: ['C', 'E', 'G'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'],
  Dm: ['D', 'F', 'A'], Bb: ['Bb', 'D', 'F'], A: ['A', 'C#', 'E'], Em: ['E', 'G', 'B'],
};

// Bass line under a chord progression: long notes with a little octave hop, or (drive) an octave bounce in 8ths.
function bass(chords, style = 'soft') {
  return chords.map((c) => {
    const r = CHORDS[c][0];
    const lo = `${r}2`; const hi = `${r}3`;
    const bar = style === 'drive'
      ? [lo, '.', lo, '.', hi, '.', lo, '.', lo, '.', lo, '.', hi, '.', hi, '.']
      : [lo, '-', '-', '-', '-', '-', '.', '.', hi, '-', '.', '.', lo, '-', '.', '.'];
    return bar.join(' ');
  }).join(' | ');
}

// Arpeggio channel: chord tones rippling up in 16ths, the classic chip "sparkle".
function arp(chords, octave = 4, every = 1) {
  return chords.map((c) => {
    const [a, b, d] = CHORDS[c];
    const up = [`${a}${octave}`, `${b}${octave + (SEMITONE[b[0]] < SEMITONE[a[0]] ? 1 : 0)}`, `${d}${octave + (SEMITONE[d[0]] < SEMITONE[a[0]] ? 1 : 0)}`, `${a}${octave + 1}`];
    return Array.from({ length: STEPS_PER_BAR }, (_, k) => (k % every === 0 ? up[(k / every) % 4] : '.')).join(' ');
  }).join(' | ');
}

const repeat = (bar, n) => Array(n).fill(bar).join(' | ');

export const TRACKS = {
  // Lobby Calm: every screen outside the battles. Light and sparkly, with a half-time beat so it stays relaxed at this
  // speed: 8 bars with hardly any drums, then 8 with one snare per bar. The last bar's small fill leads back to the start.
  lobby: {
    bpm: 170, loop: true, echo: true,
    lead: `E5 - G5 - C6 - - - B5 - A5 - G5 - - - | F5 - - - D5 - F5 - Bb5 - - - A5 - F5 - |
           A5 - - - C6 - A5 - F5 - - - G5 - A5 - | G5 - - - - - - - E5 - - - . . . . |
           E5 - G5 - C6 - - - E6 - D6 - C6 - - - | D6 - - - Bb5 - F5 - Bb5 - - - C6 - D6 - |
           C6 - - - A5 - C6 - F6 - - - E6 - C6 - | D6 - - - - - - - G5 - A5 - B5 - D6 - |
           E6 - - - C6 - A5 - B5 - C6 - E5 - - - | A5 - - - C6 - F6 - E6 - C6 - A5 - - - |
           G5 - C6 - E6 - - - D6 - C6 - G5 - - - | D6 - - - B5 - D6 - G5 - - - . . . . |
           F5 - A5 - D6 - - - C6 - A5 - F5 - - - | A5 - C6 - F6 - - - E6 - D6 - C6 - - - |
           D6 - - - F6 - D6 - Bb5 - - - C6 - D6 - | B5 - - - D6 - - - G5 - - - . . . .`,
    bass: bass(['C', 'Bb', 'F', 'C', 'C', 'Bb', 'F', 'G', 'Am', 'F', 'C', 'G', 'Dm', 'F', 'Bb', 'G']),
    arp: arp(['C', 'Bb', 'F', 'C', 'C', 'Bb', 'F', 'G', 'Am', 'F', 'C', 'G', 'Dm', 'F', 'Bb', 'G'], 5, 2),
    drums: [repeat('h . . . h . . . h . . . h . h .', 4), repeat('k . h . h . h . k . h . h . h h', 3), 'k . h . h . h . k . h . h h o .',
      repeat('k . h . h . h . s . h . h . h .', 7), 'k . h . h . h . s . h . h h o .'].join(' | '),
  },
  // Battle loop: faster and punchier (vi–IV–I–V), still sunny.
  battle: {
    bpm: 150, loop: true,
    lead: `A5 - - C6 B5 - A5 - E5 - - - A5 - B5 - | C6 - - D6 C6 - A5 - F5 - - - A5 - C6 - |
           E6 - - D6 C6 - G5 - E5 - G5 - C6 - E6 - | D6 - - - B5 - G5 - D6 - E6 - D6 - B5 - |
           A5 C6 E6 C6 A5 C6 E6 A6 G6 - E6 - C6 - B5 - | A5 - C6 - F6 - E6 - D6 - C6 - A5 - - - |
           G5 - C6 - E6 - G6 - E6 - C6 - G5 - E6 - | D6 - - - D6 - E6 - F6 - - - G6 - - -`,
    bass: bass(['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'], 'drive'),
    arp: arp(['Am', 'F', 'C', 'G', 'Am', 'F', 'C', 'G'], 4, 1),
    drums: repeat('k . h . s . h k k . h . s . h h', 8),
  },
  // The final: "shounen showdown" (i–VI–VII–V in D minor), fastest, still upbeat.
  final: {
    bpm: 168, loop: true,
    lead: `D6 - - - A5 - D6 - F6 - E6 - D6 - C6 - | D6 - - - Bb5 - F5 - Bb5 - C6 - D6 - F6 - |
           E6 - - - C6 - G5 - C6 - D6 - E6 - G6 - | A6 - - - G6 - F6 - E6 - - - C#6 - - - |
           F6 - E6 - D6 - A5 - D6 - E6 - F6 - A6 - | G6 - F6 - D6 - Bb5 - D6 - F6 - Bb6 - A6 - |
           G6 - E6 - C6 - G5 - C6 - E6 - G6 - Bb6 - | A6 - - - - - - - E6 - F6 - G6 - A6 -`,
    bass: bass(['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'C', 'A'], 'drive'),
    arp: arp(['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'C', 'A'], 4, 1),
    drums: repeat('k h s h k k s h k h s h k k s s', 8),
  },
  // Champion fanfare: plays once, then the lobby theme comes back.
  champion: {
    bpm: 132, loop: false, then: 'lobby',
    lead: `G5 . G5 . G5 . C6 - - - - - G5 - C6 - | A5 - - - C6 - - - F6 - - - E6 - D6 - |
           D6 - - - B5 - D6 - G6 - - - F6 - D6 - | C6 - - - - - - - - - - - . . . .`,
    bass: 'C3 . C3 . C3 . C3 - - - - - G2 - C3 - | F2 - - - F3 - - - F2 - - - F3 - - - | G2 - - - G3 - - - G2 - - - G3 - - - | C3 - - - - - - - - - - - . . . .',
    arp: arp(['C', 'F', 'G', 'C'], 5, 1),
    drums: 'k . . . k . . . k . s . k . s s | k . h . s . h . k . h . s . h . | k . h . s . h . k . s s s s s s | k . . . o . . . . . . . . . . .',
  },
};

export const CHANNELS = ['lead', 'bass', 'arp', 'drums'];

// Turns a track into note events per channel: { step, midi | drum, len } (len in steps).
// Rests break a hold: "C5 - . -" holds C5 for two steps only.
export function parseTrack(track) {
  const out = {};
  for (const ch of CHANNELS) {
    const text = track[ch];
    const tokens = text.replace(/\|/g, ' ').trim().split(/\s+/);
    const events = [];
    let cur = null;
    tokens.forEach((t, step) => {
      if (t === '-') { if (cur) cur.len++; return; }
      cur = null;
      if (t === '.') return;
      cur = ch === 'drums' ? { step, drum: t, len: 1 } : { step, midi: noteToMidi(t), len: 1 };
      events.push(cur);
    });
    out[ch] = { steps: tokens.length, events, tokens };
  }
  return out;
}

// Tamer voice chirps: 3 notes in place of voice acting. wave + speed fit each personality.
export const CHIRPS = {
  'sunny-shield': { notes: ['G5', 'C6', 'E6'], wave: 'square', step: 0.09 },   // bright "hup-hup-hah!"
  'lulu-lute':    { notes: ['E6', 'G6', 'B6'], wave: 'triangle', step: 0.11 }, // a little lute flourish
  'fifi-feather': { notes: ['A6', 'E6', 'A6'], wave: 'triangle', step: 0.07 }, // birdlike tweet
  'pippy-pocket': { notes: ['C6', 'E6', 'C7'], wave: 'square', step: 0.06 },   // giggly and quick
  'bonnie-bonk':  { notes: ['C5', 'C5', 'G5'], wave: 'square', step: 0.08 },   // bonk bonk BONK
  'big-bo':       { notes: ['C4', 'G4', 'E4'], wave: 'triangle', step: 0.14 }, // slow gentle giant
  'kiko-cog':     { notes: ['D6', 'F#6', 'A6'], wave: 'square', step: 0.05 },  // gizmo beeps
  'nami-splash':  { notes: ['B5', 'G5', 'D6'], wave: 'sine', step: 0.1 },      // bubbly
  'rory-roar':    { notes: ['G4', 'D5', 'G5'], wave: 'sawtooth', step: 0.1 },  // little roar
  'gogo-grr':     { notes: ['E4', 'E4', 'B4'], wave: 'sawtooth', step: 0.09 }, // "grr-grr-RAH"
  'mimi-moon':    { notes: ['E5', 'D#5', 'B5'], wave: 'triangle', step: 0.13 },// shy and spooky
  'kuro-kage':    { notes: ['A5', 'E5', 'C6'], wave: 'square', step: 0.07 },   // quick ninja
  pako:           { notes: ['C6', 'G6', 'E6', 'C7'], wave: 'square', step: 0.07 }, // the secret boss giggles
};
