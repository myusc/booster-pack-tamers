// The full 48-card pool (SPEC section 4). Stats are starting values for the balance sim.
export const ELEMENTS = {
  neutral: { name: 'Neutral', icon: '⭐' },
  wind: { name: 'Wind', icon: '🌬️' },
  earth: { name: 'Earth', icon: '⛰️' },
  water: { name: 'Water', icon: '💧' },
  fire: { name: 'Fire', icon: '🔥' },
  spooky: { name: 'Spooky', icon: '👻' },
};
export const ELEMENT_ORDER = ['neutral', 'wind', 'earth', 'water', 'fire', 'spooky'];
export const ATTACK_ICONS = { melee: '⚔️', ranged: '🏹', magic: '✨' };

const c = (id, name, beast, element, rarity, mana, type, attack, speed, armor, health, abilities, quote) =>
  ({ id, name, beast, element, rarity, mana, type, attack, speed, armor, health, abilities, quote });

export const CARDS = [
  // Neutral
  c('jackalope-hop', 'Jackalope Hop', 'horned rabbit', 'neutral', 'common', 1, 'melee', 1, 3, 0, 3, [], 'Boing! Boing!'),
  c('tanuki-trickster', 'Tanuki Trickster', 'raccoon-dog', 'neutral', 'common', 2, 'magic', 1, 2, 0, 5, [], 'Is it a leaf? Is it me? Pon!'),
  c('wolpertinger', 'Wolpertinger', 'winged antlered squirrel', 'neutral', 'common', 3, 'ranged', 3, 3, 0, 5, [], 'Acorns at dawn!'),
  c('mimic-box', 'Mimic Box', 'treasure-chest critter', 'neutral', 'common', 3, 'melee', 2, 1, 2, 5, ['taunt'], 'Totally a normal chest. Open me~'),
  c('griffin-cub', 'Griffin Cub', 'griffin', 'neutral', 'rare', 4, 'melee', 2, 3, 0, 7, ['flying'], 'Half eagle, half kitty, all fluff.'),
  c('sphinx-kitty', 'Sphinx Kitty', 'sphinx', 'neutral', 'rare', 5, 'magic', 2, 2, 0, 6, ['magicWard'], 'Riddle me this… nya?'),
  c('manticore-pup', 'Manticore Pup', 'manticore', 'neutral', 'epic', 6, 'ranged', 4, 3, 0, 8, ['snipe', 'poison'], 'My tail is spicy. Careful~'),
  c('chimi-chan', 'Chimi-chan', 'chimera', 'neutral', 'legendary', 8, 'melee', 4, 3, 2, 13, ['reach', 'mixMatch'], 'Three heads, one big heart!'),
  // Wind
  c('pixie-pop', 'Pixie Pop', 'pixie dragonfly', 'wind', 'common', 1, 'magic', 1, 2, 0, 1, ['flying'], 'Bzzt! Sparkle dust!'),
  c('cloud-lamb', 'Cloud Lamb', 'cloud sheep', 'wind', 'common', 2, 'melee', 2, 3, 0, 4, [], 'Baa… so floaty.'),
  c('gale-swallow', 'Gale Swallow', 'wind swallow', 'wind', 'common', 3, 'ranged', 3, 3, 0, 5, [], 'Swoosh, swoosh!'),
  c('nimbus-puff', 'Nimbus Puff', 'fluffy cloud critter', 'wind', 'common', 4, 'melee', 1, 2, 0, 7, ['flying'], 'Hit me if you can~ puff!'),
  c('roc-chick', 'Roc Chick', 'baby roc', 'wind', 'rare', 4, 'ranged', 4, 2, 0, 6, ['snipe'], 'Small now. HUGE later.'),
  c('pegasus-pal', 'Pegasus Pal', 'pegasus', 'wind', 'rare', 5, 'melee', 3, 4, 0, 9, ['flying'], 'Neigh-ce to meet you!'),
  c('raiju', 'Raiju', 'thunder cat', 'wind', 'epic', 6, 'magic', 2, 4, 0, 8, ['flying', 'snipe'], 'Zap-a-nyan!'),
  c('snoozala', 'Snoozala', 'koala', 'wind', 'legendary', 7, 'melee', 3, 1, 2, 13, ['taunt', 'powerNap'], 'Five more minutes~'),
  // Earth
  c('rock-mole', 'Rock Mole', 'rock-eating mole', 'earth', 'common', 1, 'melee', 1, 1, 1, 3, [], 'Crunchy pebbles, yum.'),
  c('dillo-roller', 'Dillo Roller', 'spiky armadillo', 'earth', 'common', 2, 'melee', 1, 1, 2, 3, ['thorns'], 'Roll up! Ow, pointy!'),
  c('burrow-badger', 'Burrow Badger', 'badger', 'earth', 'common', 3, 'melee', 3, 2, 0, 4, ['reach'], 'Dig dig BONK.'),
  c('mossback-tortoise', 'Mossback Tortoise', 'island tortoise', 'earth', 'common', 4, 'melee', 1, 1, 2, 7, ['taunt'], 'Slow… and… steady…'),
  c('cockatrice-chick', 'Cockatrice Chick', 'cockatrice', 'earth', 'rare', 4, 'magic', 2, 1, 1, 4, ['thorns'], 'My feathers are rock hard!'),
  c('rhino-ram', 'Rhino Ram', 'crystal-horn rhino', 'earth', 'rare', 5, 'melee', 4, 2, 2, 8, ['piercing'], 'Shiny horn, coming through!'),
  c('basil-lisk', 'Basil-lisk', 'basilisk', 'earth', 'epic', 7, 'magic', 2, 2, 1, 7, ['stun', 'magicWard'], 'Don’t stare. You’ll freeze~'),
  c('kuma-don', 'Kuma-don', 'bear', 'earth', 'legendary', 8, 'melee', 4, 2, 2, 10, ['retaliate', 'honeyBreak'], 'Who ate my honey?!'),
  // Water
  c('bubble-axolotl', 'Bubble Axolotl', 'axolotl', 'water', 'common', 1, 'magic', 1, 2, 0, 2, ['heal'], 'Blub blub ♪'),
  c('kappa-kid', 'Kappa Kid', 'kappa', 'water', 'common', 2, 'melee', 2, 2, 1, 3, [], 'Got any cucumbers?'),
  c('shellcrab-guard', 'Shellcrab Guard', 'giant crab', 'water', 'common', 3, 'melee', 1, 1, 3, 4, ['taunt'], 'Snip snap, stand back!'),
  c('kelpie-kun', 'Kelpie-kun', 'kelpie (water horse)', 'water', 'common', 4, 'melee', 3, 3, 0, 5, ['reach'], 'Wanna ride? …No? Okay.'),
  c('selkie-seal', 'Selkie Seal', 'selkie', 'water', 'rare', 4, 'magic', 1, 2, 0, 6, ['heal'], 'Arf arf, all better!'),
  c('narwhal-lancer', 'Narwhal Lancer', 'narwhal', 'water', 'rare', 6, 'melee', 4, 2, 1, 9, ['sneak'], 'Charge, unicorn of the sea!'),
  c('hydra-hatchling', 'Hydra Hatchling', 'hydra', 'water', 'epic', 7, 'magic', 2, 2, 0, 9, ['heal', 'retaliate'], 'Cut one head, two say hi!'),
  c('kraken-chan', 'Kraken-chan', 'kraken', 'water', 'legendary', 9, 'ranged', 4, 2, 1, 10, ['taunt', 'inkCloud'], 'Hug time! All eight arms!'),
  // Fire
  c('ember-newt', 'Ember Newt', 'salamander', 'fire', 'common', 1, 'melee', 2, 2, 0, 3, [], 'Tiny but toasty!'),
  c('sala-mochi', 'Sala-mochi', 'round lava salamander', 'fire', 'common', 2, 'magic', 1, 1, 0, 4, [], 'Squishy… and spicy~'),
  c('puppy-hellhound', 'Puppy Hellhound', 'hellhound', 'fire', 'common', 3, 'melee', 3, 3, 0, 5, ['thorns'], 'Arf! (sizzle)'),
  c('flame-ferret', 'Flame Ferret', 'fire ferret', 'fire', 'common', 4, 'ranged', 4, 3, 0, 6, [], 'Zoom zoom, fwoosh!'),
  c('cinder-wyvern', 'Cinder Wyvern', 'wyvern', 'fire', 'rare', 5, 'ranged', 4, 3, 0, 7, ['poison'], 'Rawr means hello.'),
  c('kirin-spark', 'Kirin Spark', 'kirin', 'fire', 'rare', 6, 'magic', 2, 3, 0, 9, ['snipe'], 'Sparkle hooves, go!'),
  c('cerberus-pup', 'Cerberus Pup', 'three-headed hound', 'fire', 'epic', 7, 'melee', 4, 3, 1, 10, ['reach', 'piercing'], 'Woof! Woof! …Woof!'),
  c('phoenix-hime', 'Phoenix Hime', 'phoenix', 'fire', 'legendary', 9, 'magic', 3, 3, 0, 9, ['flying', 'phoenixRebirth'], 'I always come back, darling~'),
  // Spooky
  c('batty-bat', 'Batty Bat', 'vampire bat', 'spooky', 'common', 1, 'melee', 1, 4, 0, 2, [], 'Eek! I mean… boo!'),
  c('midnight-kitty', 'Midnight Kitty', 'black cat', 'spooky', 'common', 2, 'melee', 2, 3, 0, 4, [], 'Lucky for me, not for you.'),
  c('moonmoth', 'Moonmoth', 'will-o’-wisp moth', 'spooky', 'common', 3, 'magic', 2, 2, 0, 4, [], 'Follow the glow~'),
  c('gloom-toad', 'Gloom Toad', 'swamp toad', 'spooky', 'common', 4, 'melee', 2, 1, 1, 7, ['taunt'], 'Ribbit… of doom.'),
  c('nightmare-pony', 'Nightmare Pony', 'nightmare (shadow horse)', 'spooky', 'rare', 4, 'melee', 3, 3, 0, 5, ['sneak'], 'Sweet dreams? Nope!'),
  c('kitsune-wisp', 'Kitsune Wisp', 'nine-tailed fox', 'spooky', 'rare', 5, 'magic', 2, 2, 0, 6, ['poison'], 'Nine tails, nine tricks.'),
  c('baku-dreameater', 'Baku Dreameater', 'dream-eating tapir', 'spooky', 'epic', 6, 'magic', 2, 2, 0, 8, ['stun', 'magicWard'], 'Your nightmares are my snacks.'),
  c('wolfie-moon', 'Wolfie Moon', 'werewolf', 'spooky', 'legendary', 8, 'melee', 4, 3, 1, 10, ['retaliate', 'fullMoon'], 'Awoo~ is it full moon yet?'),
];

export const CARDS_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));
