// Battlefields, element set bonuses and the Trap Spellbook (SPEC 6a–6c).

export const BATTLEFIELDS = [
  { id: 'sunny', name: 'Sunny Meadow', icon: '☀️', text: 'No modifier: a nice day for a fight.', pako: 'What a sunny day for a fight~!' },
  { id: 'hush', name: 'Hush Library', icon: '📚', text: 'Shh! Magic monsters can’t be in the lineup.', pako: 'Shhh! No magic in the library~' },
  { id: 'hailstorm', name: 'Hailstorm', icon: '🧊', text: 'Everyone wears a helmet: all monsters +2 armor.', pako: 'Brrr, Hailstorm! Bundle up~' },
  { id: 'cave', name: 'Cozy Cave', icon: '🕳️', text: 'It’s cramped: melee monsters attack from any position.', pako: 'So cramped! Everyone can bonk!' },
  { id: 'treehouse', name: 'Treehouse', icon: '🌳', text: 'Only little ones fit: cards of 4 mana or less.', pako: 'Little ones only in the treehouse!' },
  { id: 'festival', name: 'Village Festival', icon: '🏮', text: 'The hometown crowd cheers: commons get +1 to every stat.', pako: 'Festival time! Commons, go go~!' },
  { id: 'picnic', name: 'Picnic Party', icon: '🧺', text: 'Field 6 monsters → +1 attack to all of them.', pako: 'Bring all your friends to the picnic!' },
  { id: 'swamp', name: 'Sticky Swamp', icon: '🐌', text: 'Turn order is reversed: the slowest acts first.', pako: 'Sticky… slowpokes go first!' },
  { id: 'heatwave', name: 'Heatwave', icon: '🔥', text: 'Everyone’s wilting: all monsters −2 health (minimum 1).', pako: 'So hot… everyone’s melting~' },
  { id: 'onsen', name: 'Onsen Valley', icon: '♨️', text: 'Every monster heals 1 at the end of each round.', pako: 'Ahh, the hot springs! So relaxing~' },
  { id: 'rainbow', name: 'Rainbow Sky', icon: '🌈', text: 'Element set bonuses need only 2 of an element.', pako: 'A rainbow! Sets need only 2!' },
  { id: 'misty', name: 'Misty Morning', icon: '🌫️', text: 'Melee and ranged attacks get +20% miss chance.', pako: 'Can’t see a thing in this mist!' },
  { id: 'idol', name: 'Idol Stage', icon: '🎤', text: 'In the spotlight: each Tamer’s signature fires twice.', pako: 'Spotlight on! Signatures fire twice~!' },
];
export const BATTLEFIELDS_BY_ID = Object.fromEntries(BATTLEFIELDS.map((b) => [b.id, b]));

export const SET_BONUSES = {
  neutral: { name: 'Neutral Trio', text: '+1 health to all allies', effects: [{ target: 'allies', stat: 'health', delta: 1 }] },
  wind: { name: 'Wind Trio', text: 'All allies +1 speed', effects: [{ target: 'allies', stat: 'speed', delta: 1 }] },
  earth: { name: 'Earth Trio', text: 'Melee allies +1 armor; the front ally +2 more', effects: [{ target: 'allies', filter: { type: 'melee' }, stat: 'armor', delta: 1 }, { target: 'front', stat: 'armor', delta: 2 }] },
  water: { name: 'Water Trio', text: 'The front ally heals 1 at the end of each round', effects: [], frontHeal: 1 },
  fire: { name: 'Fire Trio', text: 'Melee allies +1 attack', effects: [{ target: 'allies', filter: { type: 'melee' }, stat: 'attack', delta: 1 }] },
  spooky: { name: 'Spooky Trio', text: 'The enemy in front gets −2 attack', effects: [{ target: 'enemyFront', stat: 'attack', delta: -2 }] },
};

// Picks the active set bonus element for a list of cards (or null).
// Most cards wins; ties go to the element that appears first in the lineup.
export function setBonusElement(cards, threshold = 3) {
  const counts = {};
  for (const card of cards) counts[card.element] = (counts[card.element] || 0) + 1;
  let best = null;
  for (const card of cards) {
    const n = counts[card.element];
    if (n >= threshold && (!best || n > counts[best])) best = card.element;
  }
  return best;
}

// trigger: enemyAttack | enemyMelee | enemyMagic | allyHit | allyWouldFaint | allyBelowHalf |
//          firstAllyFaint | firstEnemyFaint | roundStart | enemyLegendaryActs
export const SPELLS = [
  { id: 'smokePuff', name: 'Vanishing Veil', icon: '🪄', element: 'neutral', mana: 1, trigger: 'enemyAttack', special: 'forceMiss', text: 'The first enemy attack → misses.' },
  { id: 'luckyCharm', name: 'Phoenix Feather', icon: '🪶', element: 'neutral', mana: 2, trigger: 'allyWouldFaint', special: 'survive', text: 'The first ally that would faint → survives with 1 health.' },
  { id: 'gustTrap', name: 'Sylph Wings', icon: '🧚', element: 'wind', mana: 1, trigger: 'allyHit', effects: [{ target: 'allies', grant: 'flying', to: 'round' }], text: 'The first time an ally is hit → all allies gain Flying for that round.' },
  { id: 'tailwind', name: 'Rune of Haste', icon: '🌀', element: 'wind', mana: 2, trigger: 'roundStart', round: 2, effects: [{ target: 'allies', stat: 'speed', delta: 1 }], text: 'Start of round 2 → all allies +1 speed for the rest of the battle.' },
  { id: 'pitfall', name: 'Golem\'s Grasp', icon: '🗿', element: 'earth', mana: 2, trigger: 'enemyMelee', effects: [{ target: 'attacker', stat: 'armor', delta: -2 }, { target: 'attacker', stat: 'speed', delta: -2 }], text: 'The first enemy melee attack → that attacker −2 armor and −2 speed.' },
  { id: 'rockWall', name: 'Stoneskin Ward', icon: '🛡️', element: 'earth', mana: 2, trigger: 'allyBelowHalf', effects: [{ target: 'unit', stat: 'armor', delta: 3 }], text: 'An ally drops below half health → it gets +3 armor.' },
  { id: 'bubbleNet', name: 'Mermaid\'s Lullaby', icon: '🧜', element: 'water', mana: 2, trigger: 'enemyMelee', effects: [{ target: 'attacker', stat: 'speed', delta: -3 }], text: 'The first enemy melee attack → that attacker gets −3 speed for the battle.' },
  { id: 'healingRain', name: 'Fairy Fountain', icon: '⛲', element: 'water', mana: 3, trigger: 'firstAllyFaint', effects: [{ target: 'allies', heal: 3 }], text: 'The first ally faints → all other allies heal 3.' },
  { id: 'hotCoals', name: 'Ember Sigil', icon: '🕯️', element: 'fire', mana: 1, trigger: 'enemyMelee', effects: [{ target: 'attacker', poison: true }], text: 'The first enemy melee attack → that attacker gets Burn (Poison).' },
  { id: 'fireworks', name: 'Meteor Spell', icon: '☄️', element: 'fire', mana: 3, trigger: 'firstEnemyFaint', effects: [{ target: 'enemies', magicDamage: 2 }], text: 'The first enemy faints → 2 magic damage to all enemies.' },
  { id: 'mirrorMimic', name: 'Arcane Mirror', icon: '🪞', element: 'spooky', mana: 3, trigger: 'enemyMagic', special: 'reflect', text: 'The first enemy magic attack → bounces back at the attacker.' },
  { id: 'curseDoll', name: 'Witch\'s Hex', icon: '🧿', element: 'spooky', mana: 2, trigger: 'enemyLegendaryActs', effects: [{ target: 'attacker', stat: 'attack', delta: -2 }], text: 'An enemy legendary acts for the first time → it gets −2 attack for the battle.' },
];
export const SPELLS_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s]));

// Spells a player may use: their Tamer's element pair + the Neutral pair.
// Neutral Tamers choose another element's pair (spellElement) each lineup phase.
export function allowedSpells(tamer, spellElement = null) {
  const extra = tamer.element === 'neutral' ? spellElement : tamer.element;
  return SPELLS.filter((s) => s.element === 'neutral' || (extra && s.element === extra));
}
