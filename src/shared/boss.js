// The secret boss (SPEC "Secret boss"): Pako and all 6 legendaries on Sunny Meadow. You bring a Tamer you've won the
// Sparkle Cup with and any other beasts, without a mana limit. Solo, in the browser.
import { makeRng } from './rng.js';
import { CARDS } from './data/cards.js';

// Shaped like a Tamer, so battles, replays and result cards can show him. Six legendaries are enough: no passive or signature.
export const PAKO = {
  id: 'pako', name: 'Pako', race: 'Secret Boss', element: 'neutral', passives: [],
  passiveText: 'None. Six legendaries are plenty~',
  intro: 'You found me! Hehe~', win: 'I’m not just the announcer~!', lose: 'You beat ALL of them?! Amazing~!',
};

// Front to back.
export const BOSS_TEAM = ['snoozala', 'chimi-chan', 'kuma-don', 'wolfie-moon', 'phoenix-hime', 'kraken-chan'];
// A team that beats him about 9 times in 10, front to back (the developer menu shows it). The order matters a lot.
export const BOSS_BEATER = { tamer: 'kiko-cog', team: ['cerberus-pup', 'raiju', 'baku-dreameater', 'hydra-hatchling', 'basil-lisk', 'kitsune-wisp'] };
export const NO_MANA_LIMIT = 99;          // more than any six cards can cost
export const BOSS_KEY = 'boss';

// What Pako whispers after you lose, one after the other.
export const BOSS_HINTS = [
  'Stunned beasts can’t hit you. Basil-lisk and Baku Dreameater know how~',
  'Magic never misses, and it ignores armor~',
  'Raiju flies, snipes and zaps. I’m a little scared of Raiju~',
  'My Phoenix Hime gets back up once. Save some strength for her~',
  'Pick beasts that fit your Tamer. Kiko loves magic beasts~',
  'The front beast takes most hits. Who can take a hug from Snoozala?',
];

const instance = (id) => ({ iid: `boss-${id}`, id, bonus: { attack: 0, health: 0 }, tags: [] });

// The same shape as createGame() in game.js, for two players: you (0) and Pako (1).
export function createBossGame(seed, tamer, name = 'You') {
  return {
    seed, rng: makeRng(seed),
    players: [
      { id: 0, name, isBot: false, dealt: [], tamer, affinity: null },
      { id: 1, name: 'Pako', isBot: true, dealt: [], tamer: PAKO, affinity: null },
    ],
    bracket: null,
    draft: { picks: [CARDS.filter((c) => c.rarity !== 'legendary').map((c) => instance(c.id)), BOSS_TEAM.map(instance)] },
    conditions: { [BOSS_KEY]: { manaCap: NO_MANA_LIMIT, battlefield: 'sunny' } },
    lastBattlefield: null, results: [], spoils: [],
  };
}

export const bossLineup = () => ({ monsters: BOSS_TEAM.map((id) => instance(id).iid), spells: [], spellElement: null });
