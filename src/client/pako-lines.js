// Pako's lines. {name}, {card}, {tamer}, {move}, {spell} are filled in by say().
export const PAKO_LINES = {
  battleStart: ['Ganbatte, everyone~! ✨', 'Here we go~! Fight fight fight!', 'Ready… set… BONK!', 'Kyaa, I’m so nervous~!'],
  rivalReveal: ['So {name} brought {card}… kowai~!', 'Look out! {name} has {card}!', '{card} on {name}’s team?! Sugoi~'],
  signature: ['{tamer} uses {move}! So cool~!', 'Signature move! {move}!', 'Waaah, {move}! Sugoi!'],
  trap: ['TRAP CARD! Sneaky sneaky~ 🪤', 'Nobody saw {spell} coming!', 'Ehehe, a trap! {spell}!'],
  firstFaint: ['Puff! Into the stars~ ⭐', 'Oh no, {card} fainted!', 'Take a nap, {card}~'],
  bigHit: ['OUCH! That was a big one! 💥', 'Wow, what a hit!', 'Sugoi, what a combo!'],
  legendary: ['A LEGENDARY moment! ✨✨', 'Kyaa~! {card} is amazing!', 'Legendary power!!'],
  survive: ['Lucky! {card} hangs on!', 'Phew~ so close!'],
  sudden: ['Hurry hurry! Sudden death! ⏰', 'Too long! Everyone gets bonked!'],
  winMe: ['You did it! Sugoi~! 🎉', 'Champion energy! ✨', 'Yatta! What a win!'],
  loseMe: ['Ganbatte next time… 💧', 'So close! Don’t give up~', 'Aww… they were strong!'],
  winOther: ['{name} wins! What a battle~!', 'Hooray for {name}! 🎉'],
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
