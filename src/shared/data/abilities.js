// Ability glossary (SPEC section 4). Tier sets the badge color: common/rare/epic/legendary.
export const ABILITIES = {
  taunt: { name: 'Taunt', icon: '📢', tier: 'common', text: 'Enemies must target this monster if they can.' },
  reach: { name: 'Reach', icon: '🔱', tier: 'common', text: 'Melee monster can attack from position 2.' },
  heal: { name: 'Heal', icon: '💗', tier: 'common', text: 'After its turn, heals the most-hurt ally 1.' },
  thorns: { name: 'Thorns', icon: '🌵', tier: 'common', text: 'Melee attackers take 1 damage back.' },
  magicWard: { name: 'Magic Ward', icon: '🔮', tier: 'rare', text: 'Magic damage taken −1 (minimum 1).' },
  flying: { name: 'Flying', icon: '🪽', tier: 'rare', text: '25% chance to dodge melee and ranged attacks.' },
  shield: { name: 'Shield', icon: '🛡️', tier: 'rare', text: 'Melee and ranged damage taken is halved (round down, minimum 1).' },
  retaliate: { name: 'Retaliate', icon: '↩️', tier: 'rare', text: '50% chance to hit back when hit by melee.' },
  sneak: { name: 'Sneak', icon: '👣', tier: 'rare', text: 'Melee from any position; attacks the enemy’s last monster.' },
  snipe: { name: 'Snipe', icon: '🎯', tier: 'rare', text: 'Ranged or magic; attacks the enemy with the lowest health.' },
  poison: { name: 'Poison', icon: '☠️', tier: 'rare', text: 'A hit target takes 1 damage at the start of each round (does not stack).' },
  stun: { name: 'Stun', icon: '💫', tier: 'epic', text: '50% chance the target skips its next turn.' },
  inspire: { name: 'Inspire', icon: '📣', tier: 'epic', text: 'All other allies +1 melee attack (does not stack).' },
  piercing: { name: 'Piercing', icon: '➶', tier: 'epic', text: 'Damage left over after breaking armor carries into health.' },
  lastStand: { name: 'Last Stand', icon: '🔥', tier: 'epic', text: '+50% to all stats when it is the last ally standing.' },
  // Legendary uniques — never granted by Tamers, spells or Battlefields.
  honeyBreak: { name: 'Honey Break', icon: '🍯', tier: 'legendary', unique: true, text: 'The first time it drops below half health, heals 5 and gains +2 attack.' },
  powerNap: { name: 'Power Nap', icon: '💤', tier: 'legendary', unique: true, text: 'On odd rounds it sleeps: no attack, heals 3, and takes 1 less damage from hits.' },
  phoenixRebirth: { name: 'Phoenix Rebirth', icon: '🪶', tier: 'legendary', unique: true, text: 'Revives once at half health.' },
  inkCloud: { name: 'Ink Cloud', icon: '🦑', tier: 'legendary', unique: true, text: 'Battle start: all enemies −1 speed and +10% miss chance.' },
  fullMoon: { name: 'Full Moon', icon: '🌕', tier: 'legendary', unique: true, text: 'Start of round 3: +3 attack and +2 speed.' },
  mixMatch: { name: 'Mix & Match', icon: '🧩', tier: 'legendary', unique: true, text: 'Battle start: copies one ability from each ally beside it.' },
};

export const SHARED_ABILITIES = Object.keys(ABILITIES).filter((id) => !ABILITIES[id].unique);
