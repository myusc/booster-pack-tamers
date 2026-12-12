// Pako's lines. {name} is filled in by say().
export const PAKO_LINES = {
  winMe: ['You did it! Sugoi~! 🎉', 'Champion energy! ✨', 'Yatta! What a win!'],
  loseMe: ['Ganbatte next time… 💧', 'So close! Don’t give up~', 'Aww… they were strong!'],
  winOther: ['What a battle~! ✨', 'Hooray for {name}!'],
  legendaryPull: ['Kyaa~! A LEGENDARY in this pack! ✨', 'Is that… a legendary?! Sugoi!!'],
  draftPick: ['Ooh, good pick~', 'Pack time~! ✨', 'Hmm hmm, which one…?', 'Every card is cute, ne?'],
};

export function say(key, vars = {}) {
  const list = PAKO_LINES[key] || [''];
  const line = list[Math.floor(Math.random() * list.length)];
  return line.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// Same line for the same n — for screens that re-render often (no flicker).
export function sayAt(key, n, vars = {}) {
  const list = PAKO_LINES[key] || [''];
  return list[Math.abs(n) % list.length].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
