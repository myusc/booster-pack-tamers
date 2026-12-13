// What the Tamers say in the battle cut-ins. {r} is the rival's short name.
// open: said by whoever speaks first · reply: the answer · trap: when their trap card springs.
// The winner says their `win` line from data/tamers.js.
export const TAMER_LINES = {
  'sunny-shield': {
    open: ['{r}! It’s time to battle!', 'Best team wins, {r}. No holding back!'],
    reply: ['Bring it on, {r}! My shield is ready!', 'I was hoping you’d say that, {r}!'],
    trap: ['You set off my trap card!', 'Never rush a knight with a plan!'],
  },
  'lulu-lute': {
    open: ['{r}, this battle needs a theme song!', 'Ready, {r}? One, two, three, four!'],
    reply: ['Ooh, {r}, I’ll write a song about this!', 'Then try to keep up with my rhythm, {r}!'],
    trap: ['Surprise solo! That’s my trap!', 'You walked right into the chorus!'],
  },
  'fifi-feather': {
    open: ['The wind is with me today, {r}!', '{r}! My arrows have been waiting!'],
    reply: ['You’ll have to catch me first, {r}!', 'Careful, {r}. I never miss!'],
    trap: ['You flew into my snare!', 'Never land before you look!'],
  },
  'pippy-pocket': {
    open: ['Hi {r}! Watch your pockets!', 'Let’s play, {r}! I already cheated. Kidding!'],
    reply: ['Hehe, {r}, I know a trick for that!', 'Big words, {r}! Check your shoelaces!'],
    trap: ['Gotcha! That one’s my favorite!', 'Hehe, you stepped on it!'],
  },
  'bonnie-bonk': {
    open: ['{r}! My hammer’s warm. Let’s go!', 'Time to test your team, {r}!'],
    reply: ['Ha! I’ve hammered harder things, {r}!', 'Solid talk, {r}. Is your team solid too?'],
    trap: ['Forged that trap myself!', 'Clank! You hit my trap!'],
  },
  'big-bo': {
    open: ['{r}. We battle now.', 'Bo is ready. Is {r} ready?'],
    reply: ['Bo will not move, {r}.', 'Good. Bo likes you, {r}. Still, Bo wins.'],
    trap: ['Bo put trap there. Bo is clever.', 'Oops. You found Bo’s trap.'],
  },
  'kiko-cog': {
    open: ['{r}, please stand on the big red X!', 'Testing, testing! Ready, {r}?'],
    reply: ['My gizmos say I win, {r}!', 'I already did the math, {r}!'],
    trap: ['Ta-da! My trap works!', 'Click, whirr, gotcha!'],
  },
  'nami-splash': {
    open: ['The tide is rising, {r}!', 'Hope you can swim, {r}!'],
    reply: ['I’ll wash those words away, {r}!', 'Make a splash, {r}. I’ll make a wave!'],
    trap: ['Splash! That was my trap!', 'You’re in deep water now!'],
  },
  'rory-roar': {
    open: ['RAWR! Let’s battle, {r}!', '{r}! Feel the heat!'],
    reply: ['My fire’s bigger than yours, {r}!', 'Hah! You’re on, {r}!'],
    trap: ['Hot hot hot! That’s my trap!', 'You poked the dragon!'],
  },
  'gogo-grr': {
    open: ['{r}! Gogo wants a good fight!', 'Grr! Show me your best, {r}!'],
    reply: ['Grr! Gogo’s team is stronger, {r}!', 'Finally, a real battle! Come on, {r}!'],
    trap: ['Gogo set trap! Gogo so smart!', 'Grr-haha! Got you!'],
  },
  'mimi-moon': {
    open: ['Um… {r}? I won’t lose today.', 'The moon told me you’d come, {r}.'],
    reply: ['I… I’ll do my best too, {r}!', 'P-please don’t cry when I win, {r}.'],
    trap: ['S-sorry! That was my trap…', 'The moon saw you coming…'],
  },
  'kuro-kage': {
    open: ['{r}. Your shadow looks nervous.', 'This ends quickly, {r}.'],
    reply: ['Hmph. I’ll show you, {r}.', 'Loud as always, {r}.'],
    trap: ['You never saw my trap.', 'Right where I wanted you.'],
  },
  // The secret boss. He plays no traps, so he never says those.
  pako: {
    open: ['Surprise, {r}! I’ve got ALL the legendaries~!', 'Ready, {r}? I opened the best packs~!'],
    reply: ['Hehe, {r}! I’ve got ALL the legendaries~!', 'Cute team, {r}! Mine’s shinier~!'],
    trap: ['Surprise~!', 'Hehe~!'],
  },
};

// Tamers who go way back. Each has something to say first, and an answer.
export const TAMER_PAIRS = [
  { 'sunny-shield': { open: 'Kuro! Come out of the shadows and battle!', reply: 'You’re smiling, Kuro. I saw that!' },
    'kuro-kage': { open: 'Still smiling, Sunny? Let’s fix that.', reply: 'Hmph. Still too bright, Sunny.' } },
  { 'nami-splash': { open: 'Rory! Time to cool you down again!', reply: 'Last time you turned into steam, Rory!' },
    'rory-roar': { open: 'Nami! This time my fire won’t go out!', reply: 'RAWR! I brought a towel this time!' } },
  { 'lulu-lute': { open: 'Mimi! Will you sing with me after this?', reply: 'Aww, Mimi! I’ll play you a lullaby!' },
    'mimi-moon': { open: 'L-Lulu… your songs are nice. But I’ll win.', reply: 'M-maybe one song… if I win.' } },
  { 'bonnie-bonk': { open: 'Bo! Still can’t be budged? Let’s see!', reply: 'Ha! My hammer loves a challenge, Bo!' },
    'big-bo': { open: 'Bonnie. Hammer tickles. Try again.', reply: 'Bo stood still last time. Bo stands still now.' } },
  { 'fifi-feather': { open: 'Pippy! Give back my lucky feather!', reply: 'I counted my arrows, Pippy. One is missing!' },
    'pippy-pocket': { open: 'Looking for this feather, Fifi? Hehe!', reply: 'Finders keepers, Fifi! Win it back!' } },
  { 'kiko-cog': { open: 'Gogo, please don’t smash this one!', reply: 'It’s bonk-proof now, Gogo. I checked twice!' },
    'gogo-grr': { open: 'Kiko! Gogo came to bonk your gizmos!', reply: 'Gogo only smashed it a little!' } },
  { 'sunny-shield': { open: 'Gogo! Captain against Warchief, let’s go!', reply: 'A fair fight, Gogo. Just how I like it!' },
    'gogo-grr': { open: 'Captain Sunny! Gogo wants a rematch!', reply: 'Grr! Warchief beats Captain!' } },
  { 'bonnie-bonk': { open: 'Kiko! Hammer against gizmo, round nine!', reply: 'Springs? I’ll stick to solid steel, Kiko!' },
    'kiko-cog': { open: 'Bonnie! I added springs to everything!', reply: 'I borrowed your best hammer, Bonnie. Thanks!' } },
];

// Who they are, for the pop-up on the main menu (main.js meetTamer). They fit the pairs above.
export const TAMER_STORIES = {
  'sunny-shield': 'Captain of the knights, and the first to cheer for everyone, rivals too. He’s sure he saw Kuro smile once, and he wants to see it again.',
  'lulu-lute': 'A bard with a song for every battle, even the lost ones. She’s saving her softest lullaby for Mimi.',
  'fifi-feather': 'She guards the windy woods and never misses a shot. She counts her arrows every night, because Pippy keeps “borrowing” them.',
  'pippy-pocket': 'If your pockets feel lighter, Pippy just walked by. He gives everything back, except Fifi’s lucky feather.',
  'bonnie-bonk': 'She forges all her own gear and tests it by hitting it. One day, her hammer will budge Big Bo.',
  'big-bo': 'A gentle giant with moss on his shoulders. Nobody has ever moved him, though Bonnie’s hammer does tickle.',
  'kiko-cog': 'An inventor who adds springs to everything. Half of his gizmos work, and Gogo has bonked the other half.',
  'nami-splash': 'She calls the tide with her staff and loves a big splash. Her favorite target is Rory, who always ends up steaming.',
  'rory-roar': 'His roar is really just a loud hello. Ever since Nami put out his fire, he never travels without a towel.',
  'gogo-grr': 'The loudest, proudest chief around. She bonks first, says sorry later, and always wants a rematch with Captain Sunny.',
  'mimi-moon': 'Shy by day, brave by moonlight. She says sorry to everyone she beats, and hums Lulu’s songs when she’s alone.',
  'kuro-kage': 'Quiet, quick and easy to miss. He says smiling is for knights like Sunny, and hopes nobody saw him do it.',
};

const SHORT = { 'big-bo': 'Bo' };
export const shortName = (tamer) => SHORT[tamer.id] || tamer.name.split(' ')[0];

const pick = (list, seed) => list[Math.abs(Math.trunc(seed)) % list.length];

/** [first speaker's line, the answer] for two Tamers. The same battle seed always gives the same lines. */
export function faceOff(first, second, seed = 0) {
  const pair = TAMER_PAIRS.find((p) => p[first.id] && p[second.id]);
  if (first.id === second.id) return [`Hey! You look just like me!`, `There’s only room for one ${shortName(second)}!`];
  if (pair) return [pair[first.id].open, pair[second.id].reply];
  return [pick(TAMER_LINES[first.id].open, seed).replaceAll('{r}', shortName(second)),
    pick(TAMER_LINES[second.id].reply, seed >> 3).replaceAll('{r}', shortName(first))];
}

/** What `tamer` says when their n-th trap springs. */
export const trapLine = (tamer, seed = 0, n = 0) => pick(TAMER_LINES[tamer.id].trap, (seed >> 5) + n);
