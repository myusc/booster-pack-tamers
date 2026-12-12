// The text line under the phone battle: what just happened, in one short line and a smaller second one.
import { describe } from './battle-text.js';

// Each beast's attack has a name, just for flavour.
export const MOVES = {
  'jackalope-hop': 'Antler Hop', 'tanuki-trickster': 'Leaf Prank', wolpertinger: 'Feather Fling', 'mimic-box': 'Surprise Lid',
  'griffin-cub': 'Swoop', 'sphinx-kitty': 'Tricky Riddle', 'manticore-pup': 'Tail Dart', 'chimi-chan': 'Triple Trouble',
  'pixie-pop': 'Glitter Pop', 'cloud-lamb': 'Fluffy Bump', 'gale-swallow': 'Breeze Feather', 'nimbus-puff': 'Puff Bounce',
  'roc-chick': 'Pebble Drop', 'pegasus-pal': 'Sky Gallop', raiju: 'Static Zap', snoozala: 'Sleepy Flop',
  'rock-mole': 'Dig Dash', 'dillo-roller': 'Roly-Poly', 'burrow-badger': 'Claw Scoop', 'mossback-tortoise': 'Mossy Nudge',
  'cockatrice-chick': 'Stony Stare', 'rhino-ram': 'Horn Rush', 'basil-lisk': 'Royal Glare', 'kuma-don': 'Honey Slam',
  'bubble-axolotl': 'Bubble Burst', 'kappa-kid': 'Splashy Sumo', 'shellcrab-guard': 'Snippy Snap', 'kelpie-kun': 'River Trot',
  'selkie-seal': 'Tide Song', 'narwhal-lancer': 'Lance Splash', 'hydra-hatchling': 'Triple Squirt', 'kraken-chan': 'Tentacle Hug',
  'ember-newt': 'Toasty Tail', 'sala-mochi': 'Hot Mochi', 'puppy-hellhound': 'Warm Chomp', 'flame-ferret': 'Spark Toss',
  'cinder-wyvern': 'Cinder Spit', 'kirin-spark': 'Lucky Spark', 'cerberus-pup': 'Three-Way Nip', 'phoenix-hime': 'Sunrise Song',
  'batty-bat': 'Flappy Nibble', 'midnight-kitty': 'Midnight Pounce', moonmoth: 'Moon Dust', 'gloom-toad': 'Gloomy Belly Flop',
  'nightmare-pony': 'Spooky Stampede', 'kitsune-wisp': 'Foxfire', 'baku-dreameater': 'Dream Sip', 'wolfie-moon': 'Moonlit Howl',
};

const QUIET = new Set(['grant', 'grantIgnored', 'units']);

// The log's wording without the owner's name in brackets (the line is coloured by team instead).
function plain(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  d.querySelectorAll('span.muted').forEach((x) => x.remove());
  return d.textContent.replace(/—/g, ' ').replace(/\s+/g, ' ').trim();
}

/** { text, sub, side } for an event, or null to keep the current line. `cardOf(uid)` gives the card id. */
export function battleLine(e, names, cardOf) {
  if (QUIET.has(e.type)) return null;
  if (e.type === 'attack' || e.type === 'miss') {
    const move = MOVES[cardOf(e.attacker)];
    const text = move ? `${e.attackerName} used ${move}!` : `${e.attackerName} attacks!`;
    const hurt = [e.armorDamage ? `${e.armorDamage} armor` : '', e.healthDamage || !e.armorDamage ? `${e.healthDamage} damage` : ''].filter(Boolean).join(' + ');
    const sub = e.type === 'miss' ? `It missed ${e.targetName}.`
      : e.reflected ? `It bounced back for ${e.amount} damage!` : `${e.targetName} takes ${hurt}.`;
    return { text, sub, side: e.attacker[0] };
  }
  const text = plain(describe(e, names));
  return text ? { text, sub: '', side: e.side || (e.unit || e.attacker || '')[0] || '' } : null;
}
