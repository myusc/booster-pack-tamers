# Booster Pack Tamers — Game Design Spec

*A cute, anime-style 4-player online booster-draft auto-battler.*

**Core decisions**
- 4 players online, each in their own browser, joining a room with a code. A Node + WebSocket server runs the game.
- Each player chooses a **Tamer** (deal 3, keep 1).
- 4 packs of 6 cards, one per player: pick 1, pass left, until everyone has 6 cards.
- Auto-battles: a Tamer plus an ordered monster lineup under a mana cap, with melee, ranged and magic attacks, acting in speed order.
- Single-elimination knockout: 2 semifinals, then a final.

> Status: design draft. All numbers are starting values for the balance sim to tune.

1. **Overview**: pitch, 4 players, session length about 20–25 min. The game flow is Lobby → Tamer Pick → Bracket Reveal → Draft → Semifinals → Final → Results.
   - **Tone: cute, Japanese-anime (kawaii/chibi) style.**
     - Pitch line: *"Rip open packs, adopt adorable monsters, and battle your friends for the Sparkle Cup!"*
     - The tournament is the **Sparkle Cup**.
     - A mascot announcer, **Pako**, a round booster-pack creature with a tiny face, hosts every phase with short cheerful lines (e.g. "Pack time~! ✨", "Ganbatte!", "Sugoi, what a combo!").
     - Battles stay readable. Defeated monsters "faint" and puff into stars, never die gorily. "Death" becomes the **Spooky** element, and the UI text says *faint*, not *die*.
     - All characters are original. No existing anime, gacha or monster-collecting IP is copied: no lookalike creatures, names or catchphrases.
2. **Lobby**: create a room and get a 5-letter code, 4 seats, ready-up, and the host starts. The host can also fill empty seats with bots (see section 16).
3. **Tamer selection: deal 3, keep 1.** The leader characters are called **Tamers**: "Pick your Tamer!". Do not call them heroes or summoners.
   - There are **12 Tamers, exactly 2 per element**: Neutral has Human and Half-Elf, Wind has Elf and Halfling, Earth has Dwarf and Goliath, Water has Gnome and Triton, Fire has Dragonborn and Half-Orc, and Spooky has Tiefling and Dark Elf.
   - All 12 Tamers are shuffled once and dealt out, 3 to each of the 4 players; each keeps 1. Everyone picks at the same time, so there is no seat order.
   - Because the hands come from one deck, the 4 Tamers in a bracket are always different and there are no mirror matches. (Hands used to be dealt independently; old replay links can still hold a mirror match.)
   - Players have 20s to pick, and a timeout picks at random. Each player's pick is revealed to everyone when the draft starts.
   - Tamers are chibi anime characters with a cute nickname and a personality quirk. For example:
     - *Bonnie Bonk*, the Dwarf Forgepriest, is tiny and fiery, and is never seen without her hammer.
     - *Kiko Cog*, the Gnome Tinkerer, has goggles on and blows protective gizmo bubbles.
     - *Mimi Moon*, the Tiefling Hexblade, is a shy gothic girl with little horns.
     - Each Tamer has a 3-line intro and win and lose quotes.
   - **Naming rule**: every Tamer name is 2 short words, up to 2 syllables each, alliterative or rhyming where possible, and easy to say in English and Japanese (e.g. *Nami* = wave, *Kuro Kage* = black shadow).
   - Each Tamer has an original name, an element, and four kinds of effect:
     - **Passive**: always active.
     - **Signature**: one visible moment per battle, with its own animation and sound.
     - **Draft perk**: changes how the player drafts.
     - **Affinity**: cards of the Tamer's element cost 1 less mana, minimum 1.
   - All numbers are starting values for tuning.
  - **Tamers share the card vocabulary.** A Tamer's passive and signature are built only from the 15 shared abilities and the 4 stat modifiers (attack, speed, armor, health ±N). Tamers apply them differently from cards, as an effect:

    `{ target, effect, when }`

    - `target`: all allies, the front ally, the back ally, allies of an element, allies of an attack type, all enemies, or the enemy in position 1.
    - `effect`: a stat modifier, or *grant ability X*.
    - `when`: the whole battle, rounds A–B, or a trigger (battle start, round N, first ally faints).
    - Legendary unique abilities are never used by Tamers.
    - A granted ability uses its glossary rules and shows as an ability icon with a small Tamer-crest corner, so players learn one set of icons.
    - This keeps the engine data-driven: there is no Tamer-specific code, only effect entries.
    - **No stacking of identical abilities.** A monster's abilities form a *set*, so granting one it already has does nothing. For example, Mimi Moon's Thorns on a monster with native Thorns still deals 1 damage back, not 2, and triggers once. The same applies to a Battlefield or another source granting a duplicate. The Tamer-crest icon is not added, and the battle log records `grantIgnored`.
      - When a timed grant expires (e.g. Flying after round 1), a native copy of that ability stays.
      - Stat modifiers are different: +N/−N values from different sources do add up, still subject to the 50% miss cap and minimum-1 health.

   | Tamer (race and class) | Element | Passive | Signature (once per battle) | Draft perk |
   |---|---|---|---|---|
   | **Sunny Shield** (Human Knight-Captain) | Neutral | +1 health to all | *Rally*: when the first ally faints, all allies gain **Inspire** | *Versatile*: after the draft, choose which element gets affinity |
   | **Lulu Lute** (Half-Elf Bard) | Neutral | Ranged allies +1 attack | *Battle Hymn*: from round 3, all allies +1 speed | *Encore*: once, take 2 cards from one pack (it refills with a random common) |
   | **Fifi Feather** (Elf Wildwarden) | Wind | All allies +1 speed; wind allies +1 attack | *Volley*: ranged allies gain **Snipe** for the whole battle | *Keen Eye*: on pick 1, also see 2 bonus cards from a reserve and may take one |
   | **Pippy Pocket** (Halfling Trickster) | Wind | Enemies −1 speed | *Lucky Dodge*: in rounds 1–2, all allies gain **Flying** | *Pickpocket*: once, swap a card you hold with one in the pack in front of you |
   | **Bonnie Bonk** (Dwarf Forgepriest) | Earth | Melee allies +1 armor | *Rune Wall*: at the start of round 3, the front ally gets +4 armor | *Forge*: after the draft, give one common +1 attack and +1 health |
   | **Big Bo** (Goliath Stoneguard) | Earth | +2 health to the front ally | *Stand Firm*: at battle start, the front ally gets +6 armor | *Heavy Lifter*: after the draft, gain a 7th card, a random common from the reserve |
   | **Kiko Cog** (Gnome Tinkerer) | Water | Magic allies +4 health | *Gizmo Bubble*: in rounds 1–3, all allies gain **Magic Ward** | *Tinker*: once, reroll the lowest-rarity card in the pack in front of you |
   | **Nami Splash** (Triton Tidecaller) | Water | Water allies +2 health; the front ally gains **Heal** | *Tidal Surge*: at battle start, the enemy in front gets −2 speed for the battle | *Tide Pool*: after the draft, swap 1 of your cards for a random reserve card of the same rarity |
   | **Rory Roar** (Dragonborn Flamecaller) | Fire | Fire allies +1 attack and +1 health | *Dragon Breath*: at battle start, the enemy in front is hit with **Poison** (shown as "Burn") | *Hoard*: your opened pack upgrades 1 common to rare |
   | **Gogo Grr** (Half-Orc Warchief) | Fire | Melee allies +1 attack and +1 health | *Savage Blow*: in rounds 1–3, melee allies gain **Piercing** | *Intimidate*: once, burn a card in the pack you pass (it's replaced by a random common) |
   | **Mimi Moon** (Tiefling Hexblade) | Spooky | Enemies −1 health | *Hellish Rebuke*: when the first ally faints, the enemy in front is **Stunned** | *Dark Pact*: once, preview the next pack coming to you before it arrives |
   | **Kuro Kage** (Dark Elf Shadowblade) | Spooky | Enemies −1 armor | *Shadow Step*: in rounds 1–2, melee allies gain **Sneak** | *Poisoned Gift*: once, mark a card in the pack you pass; whoever takes it gets −1 health on that card |

   Implementation notes:
   - Every once-per-draft perk is shown as a button in the Draft UI.
   - Draft perks are resolved by the server.
   - Signature moves appear as their own events in the battle log, so replays show them.

   The race names are generic fantasy terms. The game uses no "D&D" branding and no publisher-specific names or monsters (e.g. no beholders or mind flayers).
4. **Cards and packs**:
   - Card stats: name, element, rarity, mana, attack type (melee/ranged/magic/none), attack, speed, armor, health, and 0–2 abilities.
   - Each pack has 6 cards: 3 common, 2 rare, 1 epic (a 10% chance to upgrade to legendary).
   - The launch pool is 48 cards, 8 per element (4 common, 2 rare, 1 epic, 1 legendary), across 6 elements (fire, water, earth, wind, spooky, neutral).
   - **Rarity tiers.** Higher rarity means more power per mana and more interesting abilities, not just bigger numbers.

     | | Common | Rare | Epic | Legendary |
     |---|---|---|---|---|
     | In pool | 24 (4 per element) | 12 (2 per element) | 6 (1 per element) | 6 (1 per element) |
     | Per pack | 3 | 2 | 1 (90%) | replaces the epic 10% of the time |
     | Mana range | 1–4 | 3–6 | 5–8 | 7–10 |
     | Abilities | 0–1 simple (Taunt, Reach, Heal) | 1, often a fun twist | 2, or 1 strong build-around | 1 **unique** ability no other card has, plus up to 1 shared ability (e.g. Phoenix Hime revives once at half health) |
     | Stat budget | mana × 2 + 4 | mana × 2 + 5 | mana × 2 + 6 | mana × 2 + 7 |
     | Frame | 1 grey gem | 2 blue gems | 3 purple gems | gold rainbow frame + shine sweep + special pack-open fanfare |

     - Stat budget = attack + speed + armor + health. Each ability costs 1–3 points of that budget, and the balance sim (M1) tunes the exact numbers.
     - **Why commons still matter** (a design goal: a smart common pick can beat a greedy epic pick):
       - *Low mana caps*: caps of 12–15 often can't fit an epic or legendary, so cheap commons fill the lineup. They come up in about 1 match in 10 (it was 1 in 5 before the cap was rolled like two dice).
       - *Filling all 6 slots*: more bodies means more hits soaked before the backline is reached.
       - *Set bonuses* need 3 of one element, and commons are the most common way to get there.
       - *Cheap front-line Taunt cards* protect expensive monsters.
       - *Tamer perks*: Bonnie Bonk's Forge upgrades a common, and Big Bo's Heavy Lifter adds a common.
     - Rarity also breaks speed ties and decides timeout auto-picks.
     - On average a draft holds only about 0.4 legendaries, so pulling one is a hype moment and Pako reacts to it.
   - The cards also form a reserve pool, used by the Keen Eye, Heavy Lifter and Tide Pool perks.
   - **Element identities**:
     - Neutral: flexible.
     - Wind (replaces Life): speed, Flying and dodge.
     - Earth: armor and Taunt tanks.
     - Water: healing and sustain. Water now holds the game's healing identity.
     - Fire: raw damage and Poison ("Burn").
     - Spooky: debuffs, Stun and Sneak.
     - **Rule**: each card, Tamer and spell uses its own element's abilities. Neutral may use any. At most one exception per element is allowed, and only when the myth demands it:
       - Phoenix Hime has Flying (Fire).
       - Basil-lisk has Stun, a petrifying gaze (Earth).
       - Snoozala is slow and has Taunt, the "calm in the storm" (Wind).
   - **Theme: chibi magical beasts.** Every card is a magical beast from public-domain myth and folklore, drawn as a round, big-eyed chibi pixel sprite.
     - The pool has no undead skeletons and no humanoids like goblins or ogres. Spooky means night creatures (werewolves, bats, nightmares), not undead.
     - Each card has a one-line cute flavor quote.
   - **Full card list (48).** All stats are starting values that the balance sim tunes.
     - Columns: rarity (C/R/E/L), mana, attack type (⚔ melee, 🏹 ranged, ✨ magic) with attack value, then speed / armor / health.
     - Stat budget = mana × 2 + 4, plus a rarity bonus (C +0, R +1, E +2, L +3).
     - Ability costs:
       - 1 point: Taunt, Reach, Heal, Thorns, Magic Ward.
       - 2 points: Flying, Retaliate, Sneak, Snipe, Poison, Piercing.
       - 3 points: Stun, Inspire, legendary uniques.

     | # | Card | Beast | R | Mana | Atk | Spd/Arm/HP | Abilities |
     |---|---|---|---|---|---|---|---|
     | | **Neutral** | | | | | | |
     | 1 | Jackalope Hop | horned rabbit | C | 1 | ⚔1 | 3/0/2 | – |
     | 2 | Tanuki Trickster | shapeshifting raccoon-dog | C | 2 | ✨1 | 2/0/5 | – |
     | 3 | Wolpertinger | winged antlered squirrel | C | 3 | 🏹2 | 3/0/5 | – |
     | 4 | Mimic Box | treasure-chest critter | C | 3 | ⚔2 | 1/2/4 | Taunt |
     | 5 | Griffin Cub | griffin | R | 4 | ⚔2 | 3/0/6 | Flying |
     | 6 | Sphinx Kitty | sphinx | R | 5 | ✨2 | 2/0/10 | Magic Ward |
     | 7 | Manticore Pup | manticore | E | 6 | 🏹3 | 3/0/8 | Snipe, Poison |
     | 8 | **Chimi-chan** | chimera | L | 8 | ⚔3 | 3/2/12 | Reach, *Mix & Match* |
     | | **Wind** | | | | | | |
     | 9 | Pixie Pop | pixie dragonfly | C | 1 | ✨1 | 2/0/1 | Flying |
     | 10 | Cloud Lamb | cloud sheep | C | 2 | ⚔2 | 3/0/3 | – |
     | 11 | Gale Swallow | wind swallow | C | 3 | 🏹2 | 3/0/5 | – |
     | 12 | Nimbus Puff | fluffy cloud critter | C | 4 | ⚔1 | 2/0/7 | Flying |
     | 13 | Roc Chick | baby roc | R | 4 | 🏹3 | 2/0/6 | Snipe |
     | 14 | Pegasus Pal | pegasus | R | 5 | ⚔3 | 4/0/6 | Flying |
     | 15 | Raiju | thunder cat | E | 6 | ✨3 | 4/0/7 | Flying, Snipe |
     | 16 | **Snoozala** | koala (naps in a breezy treetop) | L | 7 | ⚔2 | 1/2/12 | Taunt, *Power Nap* |
     | | **Earth** | | | | | | |
     | 17 | Rock Mole | rock-eating mole | C | 1 | ⚔1 | 1/1/3 | – |
     | 18 | Dillo Roller | spiky armadillo | C | 2 | ⚔1 | 1/2/3 | Thorns |
     | 19 | Burrow Badger | badger | C | 3 | ⚔3 | 2/0/4 | Reach |
     | 20 | Mossback Tortoise | island tortoise | C | 4 | ⚔1 | 1/2/7 | Taunt |
     | 21 | Cockatrice Chick | cockatrice ("stone feathers") | R | 4 | ✨2 | 1/1/4 | Thorns |
     | 22 | Rhino Ram | crystal-horn rhino | R | 5 | ⚔3 | 2/2/6 | Piercing |
     | 23 | Basil-lisk | basilisk | E | 7 | ✨3 | 2/1/10 | Stun, Magic Ward |
     | 24 | **Kuma-don** | bear | L | 8 | ⚔4 | 2/2/10 | Retaliate, *Honey Break* |
     | | **Water** | | | | | | |
     | 25 | Bubble Axolotl | axolotl (regrows) | C | 1 | ✨1 | 2/0/2 | Heal |
     | 26 | Kappa Kid | kappa | C | 2 | ⚔2 | 2/1/3 | – |
     | 27 | Shellcrab Guard | giant crab | C | 3 | ⚔1 | 1/3/4 | Taunt |
     | 28 | Kelpie-kun | kelpie (water horse) | C | 4 | ⚔3 | 3/0/5 | Reach |
     | 29 | Selkie Seal | selkie | R | 4 | ✨2 | 2/0/8 | Heal |
     | 30 | Narwhal Lancer | narwhal | R | 6 | ⚔4 | 2/1/9 | Sneak |
     | 31 | Hydra Hatchling | hydra | E | 7 | ✨2 | 2/0/13 | Heal, Retaliate |
     | 32 | **Kraken-chan** | kraken | L | 9 | 🏹4 | 2/1/10 | Taunt, *Ink Cloud* |
     | | **Fire** | | | | | | |
     | 33 | Ember Newt | salamander | C | 1 | ⚔2 | 2/0/2 | – |
     | 34 | Sala-mochi | round lava salamander | C | 2 | ✨2 | 1/0/5 | – |
     | 35 | Puppy Hellhound | hellhound | C | 3 | ⚔3 | 3/0/3 | Thorns |
     | 36 | Flame Ferret | fire ferret | C | 4 | 🏹3 | 3/0/6 | – |
     | 37 | Cinder Wyvern | wyvern (Burn breath) | R | 5 | 🏹3 | 3/0/7 | Poison |
     | 38 | Kirin Spark | kirin | R | 6 | ✨3 | 3/0/9 | Snipe |
     | 39 | Cerberus Pup | three-headed hound | E | 7 | ⚔3 | 3/1/8 | Reach, Piercing |
     | 40 | **Phoenix Hime** | phoenix | L | 9 | ✨3 | 4/0/13 | Flying, *Phoenix Rebirth* |
     | | **Spooky** | | | | | | |
     | 41 | Batty Bat | vampire bat | C | 1 | ⚔1 | 4/0/1 | – |
     | 42 | Midnight Kitty | black cat | C | 2 | ⚔2 | 3/0/3 | – |
     | 43 | Moonmoth | will-o'-wisp moth | C | 3 | ✨2 | 2/0/6 | – |
     | 44 | Gloom Toad | swamp toad | C | 4 | ⚔2 | 1/1/7 | Taunt |
     | 45 | Nightmare Pony | nightmare (shadow horse) | R | 4 | ⚔3 | 3/0/5 | Sneak |
     | 46 | Kitsune Wisp | nine-tailed fox (cursed foxfire) | R | 5 | ✨3 | 3/0/7 | Poison |
     | 47 | Baku Dreameater | baku (dream-eating tapir) | E | 6 | ✨2 | 2/0/10 | Stun, Magic Ward |
     | 48 | **Wolfie Moon** | werewolf | L | 8 | ⚔4 | 3/1/10 | Retaliate, *Full Moon* |

     - Kuma-don: "Who ate my honey?!". Snoozala: "Five more minutes~".
     - The 6 legendaries: Chimi-chan, Snoozala, Kuma-don, Kraken-chan, Phoenix Hime, Wolfie Moon.
     - "Chimera-chu" is renamed "Chimi-chan" so it doesn't echo an existing monster-collecting franchise.
   - No publisher-specific monsters.
   - **Ability glossary** (15 shared abilities, plus one unique ability per legendary):

     | Ability | Effect | Usually on |
     |---|---|---|
     | Taunt | Enemies must target this monster if they can | Common, Rare |
     | Reach | Melee monster can attack from position 2 | Common |
     | Heal | After its turn, heals the most-hurt ally 2 | Common, Rare |
     | Flying | 25% chance to dodge melee and ranged attacks | Rare |
     | Magic Ward | Magic damage taken −1 | Rare |
     | Thorns | Melee attackers take 1 damage back | Common, Rare |
     | Retaliate | 50% chance to hit back when hit by melee | Rare, Epic |
     | Sneak | Melee from any position; attacks the enemy's *last* monster | Rare, Epic |
     | Snipe | Ranged or magic; attacks the enemy with the lowest health | Rare, Epic |
     | Poison | A hit target takes 1 damage at the start of each round (does not stack) | Rare, Epic |
     | Stun | 50% chance the target skips its next turn | Epic |
     | Inspire | All other allies +1 melee attack | No beast: only Sunny Shield's Rally |
     | Piercing | Damage left over after breaking armor carries into health | Epic |

     - Shield and Last Stand were removed in v0.20.0: plain armor replaced Shield (Cockatrice Chick, Big Bo), and Cerberus Pup, the only beast with Last Stand, now has Reach and Piercing.
     - Reach on Chimi-chan lets it fight from spot 2, where Mix & Match copies from both sides. Bots always put it in front, so the sim barely moves (48.8% → 48.9%).

     - The 6 legendary unique abilities:
       - *Honey Break* (Kuma-don): the first time it drops below half health, it heals 5 and gains +2 attack for the rest of the battle ("HONEY RAGE!").
       - *Power Nap* (Snoozala): on odd rounds it sleeps (no attack), heals 3, and takes 1 less damage from every hit (zzZ bubbles).
       - *Phoenix Rebirth* (Phoenix Hime): revives once at half health.
       - *Ink Cloud* (Kraken-chan): all enemies −1 speed and +10% miss chance.
       - *Full Moon* (Wolfie Moon): at the start of round 3 it transforms, gaining +3 attack and +2 speed for the rest of the battle.
       - *Mix & Match* (Chimi-chan): at battle start, copies one ability from each ally beside it.
     - Rule clarification: without Piercing, a hit that breaks armor stops there, and the extra damage is lost.
     - **Ability icons.** Each ability has a 12×12 pixel icon in a round badge colored by tier: grey for common-tier abilities, blue for rare, purple for epic, and gold with sparkle for legendary uniques.
       - Desktop: hovering an icon shows a tooltip with the name and one-line effect. Mobile: long-press shows it.
       - Tapping the card opens a full "card zoom" with all the text and the flavor quote.
       - Icons: Taunt 📢 (megaphone), Reach 🔱 (spear), Heal 💗 (heart plus), Flying 🪽 (wing), Magic Ward 🔮 (bubble), Thorns 🌵 (cactus), Retaliate ↩️ (curved fist), Sneak 👣 (tiptoe feet), Snipe 🎯 (target), Poison ☠️ (purple drip), Stun 💫 (dizzy stars), Inspire 📣 (flag), Piercing ➶ (arrow through ring).
       - Each legendary unique has its own icon: honey pot, zzZ, feather, ink drop, full moon, puzzle piece.
       - The pixel icons are drawn in M5. Until then, M1–M4 use the emoji above as placeholders.
     - **Card layout (portrait, 2:3)**:
       - Top row: mana cost in a crystal at the top left, the name, and the element badge at the top right.
       - Center: the sprite on a pastel element background.
       - Ability icon badges overlap the bottom edge of the art, up to 2 per card (3 for Chimi-chan).
       - Stat bar: ⚔/🏹/✨ attack (the icon shows the attack type), ⚡ speed, 🛡 armor, ❤ health.
       - Rarity gems sit on the bottom edge, and the flavor quote appears only in card zoom.
       - During battle, buffs and debuffs show as small up and down arrows next to the changed stat, and Poison and Stun icons float above the sprite.
5. **Draft**: the standard rotation is pick 1, pass left, 6 picks, with timers of 30s per pick, shrinking toward the end. Players see their picks so far. A timeout auto-picks the highest-rarity card. Picks stay hidden from other players until battles start.
6. **Pre-match lineup**: each match reveals a random **mana cap** (12–30, rolled like two dice added together, so caps near 21 are most common and 12 or 30 are rare) and one **Battlefield** (weather or location rule, see 6a). Each player privately orders up to 6 of their cards within the cap and has 60s to submit. Both lineups reveal at the same time.
6a. **Battlefields (battle rules as weather and locations).** Each game rolls one **Battlefield**, a cute place or weather with one rule. It is shown with the mana cap before the lineup phase, and the Battle Viewer's background and music layer change to match it. *Sunny Meadow* has a 25% chance; the rest share the remaining 75% equally. The same Battlefield is never rolled twice in a row.

   | Battlefield | Type | Effect |
   |---|---|---|
   | ☀️ Sunny Meadow | Weather | No modifier: a nice day for a fight |
   | 🪨 River Rocks | Location | Shh, the river is asleep! Magic monsters can't be in the lineup |
   | 🧊 Hailstorm | Weather | Everyone wears a helmet: all monsters +2 armor |
   | 🕳️ Cozy Cave | Location | It's cramped: melee monsters attack from any position |
   | 🌵 Dry Desert | Location | Everyone's thirsty: all monsters −2 health (minimum 1) |
   | 🌈 Rainbow Beach | Location | Element set bonuses need only 2 of an element |

   There are 6. Treehouse, Village Festival, Sticky Swamp, Onsen Valley, Misty Morning, Idol Stage and Picnic Party were removed in v0.20.0, with their rules and pictures. Old replay links from them still open, on Sunny Meadow, with the "may play out differently" warning.

   Each Battlefield gets its own pixel background (M5) and a short Pako intro line, e.g. "Brrr, Hailstorm! Bundle up~".

6b. **Element synergy (set bonus)**: when a lineup has 3 or more monsters of one element, that element's bonus applies to the whole team for the battle. Only one set bonus can be active, so 6 monsters cannot unlock two. There is no element advantage wheel.

   | Element | Set bonus (3+) |
   |---|---|
   | Neutral | +1 health to all |
   | Wind | All allies +1 speed |
   | Earth | +1 armor to all |
   | Water | Every ally heals 1 at the end of each round |
   | Fire | +1 melee attack in rounds 1–2 |
   | Spooky | All enemies −1 attack |

   - The Lineup Builder shows a live "✨ Water Trio active!" badge.
   - The battle log records an event when a set bonus activates.
   - The bot lineup heuristic counts the set bonus.
   - The draft UI shows an element tally (e.g. "💧×2 🔥×1") so players can draft toward a set.
6c. **Trap Spells (pre-programmed instants)**:
   - **Slots and mana.** A lineup has 6 slots. Any slot not filled by a monster can hold a Trap Spell, paid from the mana left under the cap. So a player can field 6 monsters, or 5 monsters + 1 spell, or 4 + 2, and so on. This creates a real trade-off between more bodies and more surprises.
   - **Source: a shared Spellbook, restricted by Tamer.** There are 12 spells, 2 per element. Spells are not drafted, so the 48-card draft stays the same.
     - Each player may use only the 2 spells of their Tamer's element plus the 2 Neutral spells: 4 options.
     - Neutral Tamers (Sunny Shield, Lulu Lute) instead pick one other element's spell pair at each lineup phase, so they also get 4 options and stay flexible.
     - Spells get no affinity discount.
     - A lineup can hold at most 1 copy of each spell.
     - Opponents know your Tamer, so they can narrow down your possible traps. This is meant to support reading and bluffing, and the Lineup Builder's opponent panel shows "Possible traps: 🧜 ⛲ 🪄 🪶".
   - **Pre-programmed.** Each spell is a `{ trigger, target, effect }` entry in the same effect system Tamers use. It fires once when its trigger happens, then it is spent. If the trigger never happens, the spell *fizzles* and its mana is wasted, so choosing a trap is a read on what the opponent will do.
   - **Hidden.** The opponent sees only how many face-down spells are set, shown as "?" cards. When one springs, a big "TRAP!" reveal plays, with a Pako line and a sound.
   - **Triggers**: battle start; start of round N; the first enemy melee, ranged or magic attack; the first time an ally is hit; the first ally faints; the first enemy faints; an ally drops below half health; an enemy legendary acts for the first time.
   - **Spellbook**:

     | Spell | Element | Mana | Trigger → effect |
     |---|---|---|---|
     | 🪄 Vanishing Veil | Neutral | 1 | The first enemy attack → misses (was Banana Peel; old replay links map to it) |
     | 🪶 Phoenix Feather | Neutral | 2 | The first ally that would faint → survives with 1 health |
     | 🧚 Sylph Wings | Wind | 1 | The first time an ally is hit → all allies gain **Flying** for that round |
     | 🌀 Rune of Haste | Wind | 2 | Start of round 2 → all allies +1 speed for the rest of the battle |
     | 🗿 Golem's Grasp | Earth | 2 | The first enemy melee attack → that attacker −2 armor and −2 speed |
     | 🛡️ Stoneskin Ward | Earth | 2 | An ally drops below half health → it gets +3 armor |
     | 🧜 Mermaid's Lullaby | Water | 2 | The first enemy melee attack → that attacker gets −3 speed for the battle |
     | ⛲ Fairy Fountain | Water | 3 | The first ally faints → all other allies heal 3 |
     | 🕯️ Ember Sigil | Fire | 1 | The first enemy melee attack → that attacker gets **Poison** ("Burn") |
     | ☄️ Meteor Spell | Fire | 3 | The first enemy faints → 2 magic damage to all enemies |
     | 🪞 Arcane Mirror | Spooky | 3 | The first enemy magic attack → bounces back at the attacker |
     | 🧿 Witch's Hex | Spooky | 2 | An enemy legendary acts for the first time → it gets −2 attack for the battle |

   - Spells also follow the no-stacking rule: a granted ability a monster already has does nothing.
   - Bots pick spells by heuristic: a counter for the opponent's most common attack type, using leftover mana.
   - Replay data includes spells. Balance targets: 30–60% of lineups use at least 1 spell, and the fizzle rate is below 35%.

7. **Battle engine rules**:
   - Turn order is by speed, with ties broken by rarity and then by seeded random.
   - Melee attacks only from position 1, unless the card has Reach (position 2) or Sneak/Snipe.
   - Ranged attacks cannot come from position 1. Magic ignores armor and hits HP.
   - Hit chance: magic always hits. Melee and ranged miss 10% plus 10% per point the target out-speeds the attacker, capped at 50%.
   - Armor absorbs damage first. Dead monsters are removed and the line shifts forward.
   - After round 20, sudden death deals 1 damage per round to every monster.
   - Winning is wiping out the opposing team. If both teams faint on the same tick, the team that dealt more total damage wins. If that is also tied, a seeded coin flip decides.
   - **Timing rules**:
     - Targets such as "front ally" and "position 1" are resolved when an effect fires, not when it is set.
     - Simultaneous triggers resolve in this order: Battlefield, then Tamer, then the Trap Spells of the player who acts next, then the opponent's spells. Within each group, lineup order decides.
     - "First" triggers count once per battle.
   - The engine is a **deterministic pure function** `simulate(teamA, teamB, rules, seed) → battleLog`.
8. **Tournament**:
   - The bracket is random-seeded and **revealed before the draft starts**, right after Tamer picks. The Draft UI always shows "Your semifinal rival: <name> (<Tamer>)". This invites counter-drafting and hate-drafting, and Pako comments on rival picks once they are revealed in battle.
   - Both semifinals play at the same time.
   - Eliminated players spectate. There is an optional 3rd-place match.
   - Teams carry over, but players may re-order their lineup and reselect cards for each match's new mana cap.
   - Matches are best-of-1 by default, with a host option for Bo3 in the final.
   - **Spoils of Victory**: after each match (not each game of a Bo3), the winner sees 3 random cards from the loser's team, keeps 1, and has 20s to choose (timeout takes the highest rarity). The card is copied, so the loser keeps their 6 cards for the 3rd-place match. Both finalists win exactly one semifinal, so each enters the final with 7 cards. Lineups stay capped at 6 slots plus the mana cap. Each finalist's stolen card is revealed to the other before the final's lineup phase.
9. **UI and screens** (kawaii look):
   - Pastel palette per element and rounded "bubbly" panels.
   - Sparkles when a pack opens, with a shine sweep on rare and better cards.
   - Pako's speech bubbles as the narrator.
   - (Removed in v0.15) Emote stickers players can send: 4 cute reactions (cheer, cry, shock, heart), rate-limited.
   - A confetti-and-crown Champion screen.
   Screens: Lobby, Tamer Pick, Draft (pack fan, pick timer, my-pool strip), Lineup Builder (drag to order, mana meter), Battle Viewer (replays the battle log with animations, ½×/1×/2× speeds and skip), Bracket view, and a Results/Champion screen. Also covers mobile-friendly layout and accessibility notes.
10. **Technical architecture**:
    - Server: Node + `ws`. The server holds authoritative room state and runs the phase state machine `LOBBY → TAMER_PICK → BRACKET_REVEAL → DRAFT → MATCH(n){LINEUP → BATTLE → SPOILS} → DONE`.
    - Client: vanilla JS/HTML/CSS.
    - The engine and card data live in `src/shared/` and are used by both the server (to resolve battles) and the client (to replay them).
    - The spec lists the message protocol (`join`, `pickTamer`, `draftPick`, `submitLineup`, `state`, `battleResult`, …).
    - Reconnects use a seat token, and a disconnected player is auto-picked.
    - Anti-cheat: hidden info (other players' packs and lineups) is never sent to clients early.
11. **Data models**: JSON shapes for Card, Tamer, Room, DraftState, Match, BattleLog event.
12. **Balancing and tuning knobs**: rarity odds, timers, mana cap range, and the Battlefield list.
12a. **Balance: risks to watch and targets.** This is a paper design, so it is not proven balanced until simulated. Known risks, each with its built-in counter:
    - *Magic too strong* (always hits, ignores armor). Counters: Magic Ward, River Rocks. Starting fix: magic monsters get about 1 less attack per mana than melee.
    - *Legendary swing*: there is about a 34% chance a draft contains one, and the player who opens it takes it. Counters: mana cost 7–10 means low caps often block it, and Spoils can steal it. Watch: win rate of the player holding the legendary should stay ≤ 60%.
    - *Stacking speed debuffs*: Halfling Lucky + Ink Cloud can make enemies miss constantly. Cap: total miss chance never exceeds 50%.
    - *Stall tanks* (Snoozala + Heal + Water Trio). Counter: sudden death after round 20. Watch: fewer than 5% of battles reach sudden death.
    - *Uneven draft perks*: Heavy Lifter's 7th card and Encore look strong, and Dark Pact looks weak. Tune using the Tamer win rates.
    - *Spoils snowball*: not a problem, because both finalists gain exactly 1 card.
    **Targets**, measured by `tools/balance-sim` (10k bot-vs-bot full drafts plus 10k random lineups):

    | Metric | Target |
    |---|---|
    | Tamer win rate | 45–55% each |
    | Element win rate (set-bonus lineups) | 47–53% |
    | Melee / ranged / magic share of winning lineups | each 25–40% |
    | Average battle length | 5–10 rounds |
    | Battles reaching sudden death | < 5% |
    | Win rate of the player holding a legendary | ≤ 60% |
    | Battles decided by the coin-flip tiebreak | < 1% |

    All numbers live in one `src/shared/tuning.js` file, so a balance patch never touches engine code.
13. **Milestones: every milestone ends in a playable build.** Each one adds to the last, and each has a *Play test* that a person runs in the browser.
    - **M1 Tiny Tamers, first playable**:
      - One page: you against 3 bots, all in the browser (no server yet).
      - 4 Tamers (passives only), 12 cards in 2 elements, and the pick-and-pass draft with 4 packs × 6 cards.
      - A fixed mana cap of 20, a simple lineup list, and the core `simulate()` with melee, ranged and magic but no abilities yet.
      - A text battle log and a semifinals-plus-final bracket.
      - Unit tests cover the engine and determinism.
      *Play test*: a full game, from draft to champion, in about 5 minutes.
    - **M2 Full content**:
      - All 12 Tamers with signatures and draft perks, all 48 cards with abilities, and rarity and pack odds.
      - Random mana caps, Battlefields, element set bonuses, the bracket reveal and Spoils.
      - A CLI balance sim (10k battles; every Tamer's win rate within 45–55%).
      *Play test*: the complete rules against bots, still with plain UI.
    - **M3 Play with friends**:
      - Node + `ws` server: rooms and codes, hidden info, timers, bots filling empty seats, reconnect and bot takeover.
      - The M2 browser game becomes the client.
      *Play test*: 4 real devices finish a game, and one disconnects mid-draft and recovers.
    - **M4 Watchable battles**: animated Battle Viewer at 1×/2×/skip, a drag-and-drop Lineup Builder, bracket screen, Pako text lines and emote stickers, using placeholder sprites.
      *Play test*: a friends game where the battles are fun to watch.
    - **M5 Kawaii art**: the 60 chibi pixel sprites, element frames, sparkles, the faint-into-stars effect and the legendary-pull fanfare visuals.
      *Play test*: a full game that looks finished.
    - **M6 Sound on**: the SFX synth, the 4 music tracks, Tamer voice chirps and volume settings.
      *Play test*: a full game with sound, checked with sound on and muted.
    - **M7 Share + launch**: replay share links and `replay.html`, a tuning pass from playtest and sim data, mobile layout and deployment.
      *Play test*: a game on phones, then open a shared replay link on another device.
14. **Art direction: cute chibi pixel art (anime-inspired).**
    - Big heads, oversized sparkly eyes, and blush marks.
    - Soft pastel palettes with one saturated accent color per element.
    - Effects: little ✨/♥/💢 icons pop on hit, heal and buff.
    - A fainted monster spins into stars instead of fading.
    - Each creature and Tamer has a 32×32 sprite (Tamers 48×48), stored as data: one shared palette per element (about 8 colors) plus a grid of rows of palette indices in `src/shared/art/`.
    - Sprites are drawn on canvas at integer scale with `image-rendering: pixelated`.
    - Cards get a pixel-art frame colored by element, with gems marking rarity.
    - Battle animations: a 2-frame idle bob, an attack lunge, a hit flash, and a death fade.
    - Style rules: limited palettes, 1px dark outline, light from the top left. These keep all 60 sprites (48 cards + 12 Tamers) consistent.
    - Optional: a small sprite-editor page in `tools/` for tweaking sprites.
15. **Audio: synthesized in code.** (Since v0.24.0 the Tamers' voices are recordings, see "Voices".)
    - All sound is made at runtime with the Web Audio API.
    - **Bubbly J-pop chiptune style**: bright major keys, quick arpeggios, bell and marimba-like triangle tones.
    - SFX are cute "pon"/"pyon" blips, sparkle chimes and squeaky hit pops, with no harsh noise.
    - Each Tamer has a short synthesized 3-note "voice chirp". It now plays only when a recorded voice can't.
    - **SFX**: a small synth in `src/client/audio/sfx.js`. Each sound is a preset of oscillator (square/triangle/saw/noise), envelope, pitch slide and filter.
      Sounds: card flip, pack open, draft pick, timer tick, melee hit, ranged shot, magic zap, miss whoosh, armor clank, heal chime, death, victory and defeat jingles, spoils reveal.
    - **Music**: a step sequencer in `src/client/audio/music.js` that plays note-pattern data on 3–4 chip channels (lead, bass, arpeggio, noise drums).
      Tracks: lobby/draft theme, battle loop, final-match variant (faster, more dramatic "shounen showdown" energy, still upbeat), champion fanfare.
    - Settings: master, SFX and music volume sliders and a mute toggle, saved to localStorage. Audio starts on the first user gesture to satisfy browser autoplay rules.
16. **Bots (in scope)**:
    - The host can fill any empty seat with a bot. Bots also take over a disconnected player's seat after 30s and hand it back if the player reconnects.
    - Bots run on the server and use simple heuristics:
      - Tamer: picks one of its 3 dealt Tamers at random (it used to take the best from a fixed tier list, so the same few kept turning up), and uses its draft perk on the first pick where it helps.
      - Draft: score each card by rarity + stat total + fit with the Tamer's element.
      - Lineup: tank or Taunt card in front, ranged and magic cards behind, filled greedily under the mana cap and respecting the Battlefield.
      - Spoils: take the highest-scoring card.
    - There are 2 difficulty levels: Easy adds noise to the scores, Normal does not.
17. **Match replay share link (in scope)**:
    - The engine is deterministic, so a replay needs only its inputs: both lineups (card ids and order), both Tamer ids, the mana cap, the Battlefield and the seed, plus the engine version.
    - These are packed into compact JSON, base64url-encoded, and put in the URL fragment: `/replay.html#r=<data>`. No server storage and no player names, only card and Tamer ids.
    - The battle-result and bracket screens get a "Share replay" button that copies the link.
    - `replay.html` re-runs `simulate()` and plays the log in the Battle Viewer.
    - Older engine versions show a warning that the replay may differ.
18. **Out of scope**: ranked play, matchmaking, larger pods (the game is fixed at 4 players), accounts, persistent collections.

## Appendix: list ordering
Every Tamer list, card list and sprite list is grouped by element in a fixed order: Neutral, Wind, Earth, Water, Fire, Spooky. Same-element Tamers always appear next to each other.

## Appendix: M2 rule clarifications and balance pass
The tables above are the **starting design**. After the M2 balance pass, the live numbers are in `src/shared/data/*.js` and `src/shared/tuning.js`, which are the source of truth. `node tools/balance-sim.js 10000` reproduces the results below.

**Rule clarifications**
- **Encore**: take 2 cards from one pack; the pack is refilled with a reserve common, so you end with 7 cards. You don't skip a pick, because skipping broke the card counts.
- **Intimidate**: the burned card is replaced by a random reserve common, so the next player still gets a full pack.
- **Keen Eye**: unused bonus cards go back to the reserve. Because of the extra card, one pack has a leftover card at the end, which is discarded.
- **Inspire**: +1 melee attack to *other* allies. It does not stack.
- **Magic Ward and Power Nap** both have a minimum of 1 damage.
- **Tinker, Pickpocket and Dark Pact** resolve right away, before you pick, so you see the result.
- **Simultaneous damage**: poison ticks and sudden death hit everyone before the game checks whether a team has been wiped out, so the tiebreak applies.
- **Unplayable Battlefields are rerolled**: if a Battlefield would leave a player with no legal monster (e.g. River Rocks against an all-magic pool), it is rolled again.
- **Ranged "steady aim"**: ranged attacks use only the base 10% miss chance and ignore the speed gap (`TUNING.RANGED_STEADY_AIM`).

**Balance changes**
- **Heal** now heals 1 (was 2).
- **Set bonuses**:
  - Earth: melee allies +1 armor, and the front ally +2 more.
  - Water: the front ally heals 1 each round.
  - Fire: melee allies +1 attack for the whole battle.
  - Spooky: the enemy in front gets −2 attack.
- **Tamer passives**:
  - Kiko Cog: magic allies +3 health.
  - Gogo Grr: melee allies +1 attack and +2 health.
  - Bonnie Bonk: melee allies +1 armor.
  - Big Bo: the front ally +1 health.
  - Fifi Feather: allies +1 speed and +1 health.
  - Pippy Pocket: enemies −1 speed, and wind allies +1 health.
  - Nami Splash: water allies +2 health, and the front ally gains Heal.
- **Tamer signatures**:
  - Dragon Breath: Burn hits the enemy in front only.
  - Hellish Rebuke: Stuns the enemy in front.
  - Savage Blow: Piercing in rounds 1–3.
  - Lucky Dodge: Flying in rounds 1–2.
  - Volley: Snipe for the whole battle.
  - Tidal Surge: −2 speed for the whole battle.
  - Shadow Step: Sneak in rounds 1–2.
- **Cards**:
  - Most magic cards lost 1 attack or 1–3 health.
  - Most ranged cards gained +1 attack.
  - Several melee cards gained health: the weakest commons, Pegasus Pal, Rhino Ram, Cerberus Pup, Chimi-chan and Snoozala.

**Results (10,000 bot games)**
- Every Tamer is within 45–55% (spread 45.6–54.8%).
- Every set-bonus element is within 47–53%, measured in set-vs-set matches.
- Average battle length is 6.1 rounds, and 0.4% of battles reach sudden death.
- The coin-flip tiebreak decides 0.0% of battles.
- The player holding a legendary wins about 56% of matches.
- 41% of lineups use a spell, and 8% of spells fizzle.
- **Open:** lineups containing a magic card win about 56%, against melee about 48% and ranged about 55%. The attack-type metric replaces the old "share of winning lineups" target.

## Appendix: M3 implementation notes (online play)
- **Switched off for now** (`ONLINE_PLAY = false` in `src/shared/tuning.js`), because the host cut every connection after 5 minutes and the room was lost. Everything below still works when it's on.
  - The main menu shows only Practice, without the name box. A room link opens "Rooms are closed", with a button to practice.
  - The server answers every WebSocket with a fatal error and closes it, so copies of the game opened earlier stop trying.
- **Server**: `npm start` runs `server/index.js`. It serves the client and runs rooms over WebSocket at `/ws`.
  - The WebSocket layer (`server/ws.js`) is a small implementation on Node built-ins instead of the `ws` package, so the project keeps zero dependencies.
  - Only `index.html` and `src/` are served over HTTP. Server code, tools and docs are not.
- **Rooms** (`server/room.js`):
  - Codes are 5 letters with no I or O.
  - There are 4 seats, and the first player is the host.
  - The host presses Start once everyone else is ready, and empty seats become bots.
  - Phases: `LOBBY → TAMER_PICK → BRACKET → DRAFT ×6 → AFTER_DRAFT → SEMI_LINEUP → SEMI_BATTLE → SPOILS → FINAL_LINEUP → FINAL_BATTLE → DONE`.
  - The host can start a rematch, which goes back to the lobby with the same players.
- **Timers** live in `TIMERS` in `tuning.js`:
  - Tamer pick: 20s.
  - Bracket reveal: 15s.
  - Draft picks: 30s, shrinking by 3s each pick, never below 12s.
  - After-draft perk: 20s.
  - Lineup: 90s (it starts empty).
  - Spoils: 20s.
  - Watching a battle: 120s backstop.
  - When time runs out, the defaults are a random Tamer, the highest-rarity card, the bot lineup (your own picks come first, see "Lineup page"), and the highest-rarity Spoils card.
  - `TIMER_SCALE` speeds the timers up for testing.
- **Hidden information**: each player gets their own view.
  - Never sent: other players' packs, pools, dealt Tamers, lineups before the battle, Spoils offers, and Dark Pact peeks.
  - Tamer picks are revealed when the bracket appears.
  - Battles send only their inputs: both teams, the Battlefield and the seed. Each client replays the battle with the same deterministic engine.
- **Reconnect**:
  - A seat token kept in `sessionStorage` lets a reloaded or dropped tab resume its seat.
  - **In the lobby** a dropped seat is kept for 60s (`LOBBY_SEAT`) and shows as offline. The host can't start until that player is back or the seat is freed. A host who comes back in time is still the host; otherwise the next connected player becomes host. Pressing Leave frees the seat at once.
  - If everyone in the lobby is gone, the seats stay until the empty room closes (10 minutes). When someone connects, each missing player gets a fresh 60s.
  - **In a game**, timers keep running while a player is gone.
  - After 30s a bot plays the seat, and it hands the seat back on reconnect.
- **Safety**:
  - Names are cleaned and capped at 16 characters, and the client escapes all text.
  - Messages over 64 KB are refused, and each connection is rate-limited.
  - Draft choices are dry-run on a copy of the draft before they are accepted.
  - A heartbeat drops dead sockets.
- **Idle players**: hosts such as Vercel charge for memory as long as any connection is open, so the server hangs up on players who do nothing.
  - The limits are 5 minutes in the lobby, 2 minutes on the results page, and 1 minute without a room (`TIMERS.IDLE_…`). There is none during a game, because the phase timers keep it moving.
  - Any message counts as activity. In the lobby and on the results page the client also sends `active`, at most every 15s, when you tap, type, scroll or come back to the tab. A friend joining restarts everyone's time.
  - The server sends `idle` and closes. The client doesn't reconnect by itself: it shows "You were away" with a Reconnect button. The seat follows the normal reconnect rules above.
  - Some hosts cut every connection after a few minutes, and the client then reconnects by itself. Its `resume` says how long the player has been away (`idleMs`), so this doesn't restart the limit.
- **Not yet done**:
  - A 3rd-place match (optional in section 8).
  - Bo3 finals.
  - Emote stickers (M4).
  - The bot "Easy" difficulty.

---

## Appendix: M4 implementation notes (watchable battles)

**Battle Viewer** (`src/client/battle-view.js`). The viewer replays the engine's snapshot log on a stage. Online, clients replay battles locally from the public inputs, so the server sends no animation data.
- The stage background is tinted per Battlefield: `.stage.bf-<id>`, using CSS gradients until the M5 art. Side A is on the left and side B on the right, with both front monsters facing the middle. On narrow screens the sides stack and both fronts sit on the left.
- Each event has a base duration at 1×, defined in `DURATION`; 2× halves it. **Skip** jumps to the final snapshot and fills in the rest of the log.
- Effects:
  - melee lunge, 🏹 and ✨ projectiles, hit flash and shake;
  - floating damage numbers, with armor damage shown separately as 🛡-N;
  - MISS (🪄 MISS for Vanishing Veil), heal, poison and stun floats, and a 🪞 bounce for Arcane Mirror;
  - fainting spins into ⭐ and the line closes up;
  - banners for the Battlefield, set bonuses, signatures, **TRAP!**, legendary uniques and sudden death.
- Face-down trap cards flip up when they fire. The text log stays available in a collapsible "📜 Battle log".
- `prefers-reduced-motion` turns off lunges and spins; damage numbers and banners stay.
- If a state update arrives during playback, the viewer keeps playing (it is not rebuilt).

**Pako lines** (`src/client/pako-lines.js`). Pako has lines for these moments:
- the end of a battle: you win, you lose, or someone else wins (second line of the message box);
- a draft pick, and a legendary in the current draft pack.
During the battle he only announces what happens (see "Pako the announcer").
Draft-screen lines are chosen by pick number, so the line doesn't flicker when the screen re-renders.

**Lineup Builder drag and drop** (`src/client/drag.js`) uses pointer events, so mouse, pen and touch all work:
- dragging a pool card into the lineup inserts it at the marked position;
- dragging a row moves it;
- dragging a row back onto the cards removes it.
A press without movement still counts as a tap, and the ▲▼✕ buttons remain.

**Bracket**:
- A 🏆 Bracket button in the top bar opens an overlay at any point after Tamer pick. It shows each match's Battlefield and mana cap, the result and round count, the champion, and all 4 Tamers.
- **No spoilers**: while a battle is still playing, that round's results are hidden.

**Emote stickers**: removed in v0.15, at the user's request. There is no sticker bar on any screen, the bots don't send any, and the server no longer accepts `emote` messages.


**Still not done:** M5 pixel sprites (emoji placeholders stay), sound (M6), the 3rd-place match, Bo3 finals, and Easy bots.

---

## Appendix: M5 implementation notes (kawaii art)

**Sprites are drawn in code, not stored as images.** All 60 chibi sprites (48 card monsters at 32×32, 12 Tamers at 48×48) plus Pako and the UI icons are short shape recipes:
- The recipes live in `src/shared/art/monsters.js`, `tamers.js` and `index.js`.
- Each recipe is a palette plus ellipses, polygons, lines and stamped patterns.
- `src/shared/art/pixel.js` rasterizes each recipe into the spec's "grid of palette indices". The grid is pure data and is tested in Node.
- Shared parts live in `kit.js`: the eye and mouth patterns, blush, and the lion mane.

Using recipes instead of hand-typed grids keeps all 60 sprites consistent and easy to tweak.

**Style rules are applied automatically** by `src/client/sprites.js` when it renders a sprite:
- **1px outline**: each sprite gets a selective outline, a darkened version of the color it borders.
- **Light from the top left**: each region of one color is shaded by its position, with a light rim on the top-left and shade on the bottom-right.
- **Flat keys**: eyes, blush, mouths and glow pixels are drawn without shading.

Sprites are rendered once to a canvas, cached as data URLs, and displayed at integer scales with `image-rendering: pixelated`:

| Where | Scale |
|---|---|
| Card art | 3× |
| Mini cards and battle | 2× |
| Inline in text | 1× |
| Tamer cards | 2× (48 px → 96 px) |
| Fanfare and Champion screen | 4× |

**Art review page**: open `index.html?sheet` to see every sprite grouped by element. This page replaces the optional sprite editor in the spec.

**Visuals added**:
- **Card frames**: pixel 9-slice frames in the element's color, generated at runtime as `border-image`. Legendaries get a gold frame with a glow.
- **Rarity gems**: pixel gems (1 grey, 2 blue, 3 purple, 3 gold).
- **Rarity effects**: rare and better cards get twinkling pixel sparkles. Epic and legendary cards get a shine sweep, and legendaries also get a rainbow art panel.
- **New packs**: cards deal in when a new pack arrives (only on a new pack, not on every re-render).
- **Legendary fanfare**: when a legendary appears in your pack, rainbow rays spin behind a 4× sprite with a "LEGENDARY!" title, a pixel-sparkle burst and the card's quote. It closes after 2.8s or on a click, and plays once per legendary.
- **Battle**: units idle with a 2-frame bob (1 sprite pixel, offset so the line doesn't bob in sync). Fainting monsters spin away and burst into 6 pixel stars.
- **Pako**: Pako is now a pixel booster-pack mascot everywhere the 📦 emoji was.
- **Champion screen**: the champion's portrait in a gold frame, with a bobbing crown and pixel confetti.
- **Reduced motion**: `prefers-reduced-motion` turns off the bob, deal-in, sparkles, sweeps and confetti.
- **Phones**: cards use border-box sizing, so two cards fit per row on a 375px-wide screen. Battle sprites drop to 1× there.

**Still placeholders**: ability badges and element icons are emoji (pixel versions can come with M7 polish). Sound is M6.

## Appendix: M6 implementation notes (sound on)

- **Files**: `src/client/audio/`
  - `engine.js`: one AudioContext, master / sfx / music / voice buses with a soft limiter, and the saved settings.
  - `sfx.js`: the effect presets and Tamer chirps.
  - `music.js`: the step sequencer.
  - `score.js`: pure data (tracks, chirps, note parsing), tested in Node.
  - `index.js`: re-exports everything and builds the sound panel.
- **Autoplay**: the AudioContext is created on the first pointer, touch or key press. Music asked for before then starts as soon as audio unlocks. Audio is suspended while the tab is hidden.
- **Music**: 4 chip channels: lead (25% pulse), bass (triangle), arpeggio (12.5% pulse) and noise drums. A look-ahead scheduler queues notes 120 ms ahead on the audio clock.
  - Track notation: one token per 16th step. A note (`C5`, `F#4`, `Bb5`), `-` holds the note, `.` rests. Drums use `k s h o`.
  - Tracks:
    - `lobby` ("Lobby Calm"): 170 bpm in half-time, C major with a Bb, 16 light bars (23 s) with a soft `echo` on the lead. Plays on every non-battle screen.
    - `battle`: 150 bpm.
    - `final`: 168 bpm, D minor "showdown".
    - `champion`: a one-shot fanfare that hands over to `lobby`.
  - Switching tracks crossfades in about 0.3 s. Music stops at the end of a battle so the victory or defeat jingle is heard clearly.
- **Sound effects**:
  - UI: a click blip on buttons. Actions with their own sound skip it.
  - Draft: pack open (pick 1), card deal on later picks, a pick "pyon", the legendary-pull fanfare.
  - Online: a timer tick in the last 5 s when it's your move.
  - Spoils: a treasure chime.
  - Battle, one sound per log event:
    - melee hit, ranged shot, magic zap, an armor clank when only armor is hit;
    - miss whoosh, heal chime, poison bubble, stun boing, nap lullaby;
    - round chime, signature arpeggio, then the Tamer calls the move's name;
    - a TRAP! sting, a legendary sparkle, faint into stars, the sudden-death sting.
  - Skip plays no sounds.
- **Tamer chirps**: 3 notes, with a wave and speed fitted to each Tamer. They play in place of a voice that isn't loaded, at 2× speed, and when the Voices slider is at 0.
- **Voices** (v0.24.0): see the appendix "Voices".
- **Settings**: the 🔊 topbar button opens master, music, sound-effects and voices sliders (squared for a natural volume curve), a mute checkbox and a test button. The `M` key toggles mute. Settings are saved in `localStorage` under `tamers.audio`.
- **Tests**: `tests/audio.test.js` checks that:
  - every track channel has whole bars and the same length;
  - every note is valid;
  - holds and rests parse correctly;
  - the final is faster than the battle music;
  - all 12 Tamers have a chirp.

- **Battle formation** (changed during M6, at the user's request): the two teams face each other across the field instead of standing in two rows of boxes.
  - (Replaced: every screen now uses the diagonal tall battle, see "Portrait mode".) Each team stood in a staggered zigzag. Slot 1 (the front) is nearest the middle, and each next slot steps further back, alternating between a low and a high row.
  - Each monster stands on a ground shadow. An attack badge and HP bar float over its head, with its name and health, speed and armor below.
  - When a monster faints, the rest walk forward into the open slots. The viewer moves them with `--x` / `--y` CSS variables and a transition.
  - Phones keep the same face-off at a smaller size.
- **Battlefield backdrops** (`src/client/backdrops.js`): each of the 6 Battlefields has its own pixel-art scene.
  - Each scene combines a stepped and dithered sky, hills or rooms, and props: trees, bookshelves, crystals, lanterns, a torii gate, a hot spring, a rainbow, spotlights and more.
  - The ground uses perspective stripes.
  - Scenes are seeded, so each one always looks the same. They are cached as data URLs and shown behind the stage with `background-size: cover` and pixelated scaling.
- **Ground shadows**: every monster stands on a dark oval with a ring in its team's colour: pink for your team (on the left in replays), purple for the rival's. The ring keeps its colour the whole battle, also while the other beasts dim for an attack. It pulses with the idle bob and fades out when the monster faints.

## Appendix: M7 implementation notes (share + launch)

**Replay share links**
- `src/shared/replay.js`: `encodeReplay` / `decodeReplay` / `runReplay`. It is pure and tested in Node.
- The link is `replay.html#r=<base64url(JSON)>`, about 450 characters. The JSON holds:
  - the engine version and the stage;
  - the Battlefield, mana cap and seed;
  - for each side: the Tamer id, card ids in lineup order, and spells.
- Cards changed by Forge or Poisoned Gift are stored as `[id, attackBonus, healthBonus]`.
- Links contain no player names. Sides are labeled by their Tamers, with "(A)" and "(B)" added for mirror matches.
- Because the data is in the URL fragment, the server never sees it.
- 🔗 **Share replay** buttons:
  - after each battle;
  - on the champion screen, one per match (Semifinal 1, Semifinal 2, Final), for both local and online games.
- Sharing uses the phone's share sheet on touch devices, or copies to the clipboard. If neither works, the link is shown in a box to copy by hand.
- `replay.html` re-runs `simulate()` and plays the result in the same Battle Viewer, with sound and music. It has a "Watch again" button and a link to the game.
  - A broken link shows a friendly error.
  - A link saved with a different engine version shows a warning that the battle may play out differently.
- The battle log text (`describe`, `abilityBadge`) moved to `src/client/battle-text.js` so the game and the replay page share it.
- Tests (`tests/replay.test.js`):
  - 40 bot games (120+ battles) replay from their links with the same winner and round count;
  - stat bonuses survive the round trip;
  - no player name leaks into a link;
  - broken, outdated and unknown-Tamer links are handled.

**Tuning pass**
- No balance changes shipped. At 10,000 games, every target passes except one: magic cards win 56.2% of card-battles against a 45–55% target. Ranged is at 54.7%.
- Things tried and reverted, all measured with `tools/balance-sim.js 10000`:
  1. −1 health on the 9 strongest magic and ranged cards: magic dropped only to 55.8%, and Gogo Grr rose to 55.4%.
  2. "Armor softens magic" (−1 magic damage to armored targets): magic fell to 53.9%, but Bonnie Bonk (56.9%), Kiko Cog (43.0%), Rory Roar (44.9%), Earth sets (54.1%) and ranged (55.9%) all broke.
  3. The same rule for heavy armor only (3+ or 4+): it mostly buffed Bonnie Bonk, and magic stayed near 56%.
  4. +1 health on the 5 weakest melee cards with −1 on 4 magic cards: three new failures, and magic stayed at 55.9%.
- Conclusion: the bots rebuild their lineups around whatever is strong, so card-level nudges move the imbalance instead of removing it. Magic's edge comes from always hitting and ignoring armor. Fixing it needs a rule-level decision (for example a small magic miss chance) together with real play-test data, so it stays an open item.

**Phones**
- A floating "💎 mana · slots · Suggest · Fight!" bar on the lineup screen, so you don't have to scroll past every card to start a battle.
- A compact topbar (no wrapping logo, a smaller Bracket button, the milestone tag hidden).
- Checked at 375 px wide: title, Tamer pick, bracket, draft, lineup, battle, results and replay screens have no sideways overflow.

**Orientation**
- No orientation is forced. iPhones ignore orientation locks in the browser, and the draft, lineup and results screens are tall lists that suit an upright phone.
- ~~A phone held sideways gets a wide full-screen battle.~~ Phone battles are upright only since v0.12 (see "Portrait mode" below).
- ~~Upright phones get landscape battles automatically (the battle panel drawn turned 90°).~~ Replaced by the **tall battle** (see "Portrait mode" below).
- Unit positions for lunges and projectiles are measured with layout offsets inside the stage, not screen rectangles, so the animations still aim correctly when the battle is rotated.
- Touch devices that support fullscreen (Android) get a ⛶ button: fullscreen, plus an orientation lock where the browser allows it (portrait since "Portrait mode" below).
- The hint and the fullscreen button live in the Battle Viewer, so the game and `replay.html` share them. `viewport-fit=cover` with safe-area padding keeps controls clear of phone notches.
- Checked at 812×375 and 667×375 (sideways; every unit is on screen with no scrolling) and at 375×812 (upright). Desktop is unchanged.

**Deployment**
- The server reads `PORT` and `HOST`.
- `GET /healthz` returns `{"ok":true,"rooms":N}`.
- It shuts down cleanly on `SIGTERM` and `SIGINT`.
- Static files get `no-cache` (revalidate) plus `nosniff` and `no-referrer` headers.
- `replay.html` is public; everything else outside `index.html` and `src/` returns 404.
- `Dockerfile` (Node 22 Alpine, port 8080, non-root user, health check) and `.dockerignore`.
- `README.md` covers running and deploying. Key constraint: run **a single instance**, because rooms live in memory, and the host must support WebSockets on `/ws`.
- `package.json` is version 0.7.0, with `engines.node >= 20`.
- Nothing has been deployed: choosing a host and account is up to the owner.

## Appendix: v0.8.0 — version number, QR sharing, How to Play

**Version number**
- `src/shared/version.js` exports `VERSION`, shown at the bottom of the main menu and the How to Play page.
- `tests/version.test.js` checks it matches `package.json` (now 0.8.0).

**QR codes**
- `src/shared/qr.js` is a dependency-free QR encoder: byte mode (UTF-8), error correction L or M, versions 1–40, automatic mask choice. `qrSvg(text)` returns a crisp SVG with the 4-module quiet zone.
- `tests/qr.test.js` checks:
  - Reed–Solomon output against the standard's "HELLO WORLD" 1-M worked example;
  - format and version bits, alignment positions and capacities against the standard's tables;
  - with a separately written reader, that QR codes of versions 2–15 at both levels decode back to the original text, with every Reed–Solomon syndrome zero.
- Main menu: **📱 Share the game** opens a dialog with a QR code and the link, with a Copy button.
- Room lobby: a **Scan to join** QR code of the invite link (`?room=CODE`, which pre-fills the code).
- On `localhost`, the client asks the server for the computer's Wi-Fi address (`GET /lan`), so the QR code works on phones on the same network.
  - `/lan` only answers requests from the computer itself that were not forwarded by a proxy; everyone else gets an empty list.
  - Online, the page's own address is used.

**How to Play** (`howto.html`, `src/client/howto.js`)
- Sections: how a game goes, battle rules, elements and set bonuses, Trap Spells, Battlefields, abilities, all 12 Tamers, and all 48 beast cards. The card list can be filtered by element.
- Everything is drawn from the game's own data files and `TUNING`, so the page stays correct when numbers change.
- Card and Tamer markup moved to `src/client/card-html.js`, shared by the game and this page.
- Linked from the main menu and the end of a replay. The server serves it publicly, and the Dockerfile copies it.

**About & Privacy** (`about.html`, `src/client/about.js`)
- What the game is, privacy in short, what is saved on the device, what the server keeps and logs, what shared links hold, who made it ("Made by Ken (from San Diego)"), credits and copyright.
- The text is plain HTML, readable without JavaScript. It must stay true: change it, and its date, in the same commit as any change to what the game stores, sends or logs.
- Linked from the bottom of the main menu and the end of How to Play.

**Hidden developer menu** (`src/client/dev-menu.js`)
- Hold the small Debug button at the bottom of the About page for 3 seconds (it fills up meanwhile). Letting go early does nothing. The menu's code only loads then.
- **Music:** play or stop every track in `TRACKS`, plus the victory, defeat and legendary-pull tunes.
- **Battlefields:** all backdrops. Tap one to see it full size with its two team patches, and step through them with ‹ › or the arrow keys.
- **Secret boss:** how to find Pako, his team, and a team that beats him about 9 times in 10 (`BOSS_BEATER` in boss.js), with pictures of every card and both Tamers.
- **Unlock all Tamers:** counts as a Sparkle Cup win with each of them on this device: their portraits are in color, and they can challenge the secret boss. It doesn't beat the boss.
- **Reset the game:** asks once, then locks every Tamer again and makes the secret boss unbeaten, as in a brand-new game. The name, sound and battle speed stay. Grey when there is nothing to reset.
- The lists come from the game's data, so new tracks, battlefields and Tamers appear by themselves. It is hidden, not secret: there is no password, and it can't change the rules or an online game.

## Appendix: phone power use

Measured in Chrome at phone size, as a share of one processor core on a desktop computer (only good for comparing screens):

| Screen | Before | After |
|---|---|---|
| Main menu, with music | 16% | 7% |
| Draft, with music | 33% | 12% |
| Battle, with music | 30–37% | 29–33% (not changed) |

- Card shine and sparkles play in short bursts (`glint.js`): once when a pack opens, then about every 8 seconds. Before, they never stopped.
- The trophy floats in small steps, like Pako's bobbing, so the screen is redrawn a few times a second and not 60.
- Sound stops when the tab is hidden. Nothing keeps the phone's screen awake.

## Appendix: home-screen app, full screen, Tamer pick layout

**Home-screen app**
- `manifest.webmanifest`: name "Booster Pack Tamers" (short name "Tamers"), `display: fullscreen` with a `standalone` fallback, Pako icons, and the night-purple theme color (`#130c33`, the same on every page).
- Every page has the Apple tags (`apple-mobile-web-app-capable`, `black-translucent` status bar, `apple-touch-icon`), so *Add to Home Screen* on an iPhone opens the game full screen.
- In app mode the top bar pads for the status bar (`env(safe-area-inset-top)`).
- Android installs the app only over HTTPS. On a home Wi-Fi address it's a shortcut, and the ⛶ button covers full screen.
- No service worker yet, so offline play isn't available. That keeps updates simple: every launch loads the latest code.

**Icons**
- `tools/make-icons.js` renders Pako from the same sprite recipe (`colorGrid()` in `src/shared/art/index.js`, also used by the browser's canvas sprites) onto a soft pink tile.
- It writes PNGs itself (zlib + CRC32): 192, 512, maskable 512 and the 180 Apple icon, in `icons/`.

**Full screen** (`src/client/fullscreen.js`)
- Any `data-action="fullscreen"` button toggles the Fullscreen API: the ⛶ in the top bar of every page, and the one in battle controls.
- It shows only on touch screens where the browser supports full screen (Android). iPhones can't, so there the button is removed.
- It never shows inside the installed app, which is already full screen.
- It no longer locks to landscape: battles turn themselves on upright phones, and menus stay upright.

**Tamer pick**
- The same poster as the bracket (`renderTamerPick` in main.js, `.pick` in style.css): night sky, glowing border and a gold "Pick a Tamer!" title.
- The 3 dealt Tamers are posters glowing in their element's colour: a close-up portrait, name, race, which cards cost 1 less mana, then the passive, signature and draft perk. The whole poster is the button. They pop in once per deal; not with reduced motion.
- Computers, tablets and sideways phones show them side by side; upright phones stack them with the portrait on the left. Their catchphrase and the "Pick" label are dropped on phones. Phones never scroll.
- Online, after you pick, the poster shows your Tamer, "Get Ready!" and who is still choosing.

**Colours: the Sparkle Cup night everywhere** (`:root` in style.css)
- Every page, pop-up, the battle's surroundings, the replay page and How to Play share one dark palette: night-purple page, darker boxes, white text, lilac for quieter text, gold for titles and what matters.
- **Things that stay light** get the old light palette back in one rule: beast and Tamer cards, the battle's name tags and health bars, cut-ins and QR codes (dark on white so phones can scan them).
- Buttons and badges with white text use `--btn`, a deeper pink than `--pink`, so they can be read. All normal text has a contrast of at least 4.5 to 1.
- **Pop-ups** (sound, share, replay link, bracket) are night-sky cards with a gold title and gold corners (`posterCorners`). The bracket keeps only its own border. Short messages have a gold edge.
- **How to Play:** gold title and headings, dark boxes, a dark menu that stays at the top, and the chosen element filter in gold.

**Main menu: the same poster** (`renderTitle` in main.js, `.menu` in style.css)
- The whole panel is the night sky with the glowing border, the pixel trophy and a gold "Booster Pack Tamers" title.
- All 12 Tamers show in element pairs (male on the left, female on the right) as close-ups in frames glowing in their element's colour: six on each side on computers, a row above and a row below the menu on tablets and upright phones, two rows on the left on sideways phones. They pop in once per visit; not with reduced motion.
- **Grey until you win:** a Tamer's portrait is grey, with a soft glow on the frame, until you win the Sparkle Cup with them. Online and practice wins both count. Pako says so and counts them ("3 of 12"). A newly won portrait turns to color once, with a gold flash.
  - `src/client/trophies.js` saves the Tamer ids on the device (`tamers.champions` in localStorage); there is no account, so another device starts over. `noteWin()` in main.js saves the win when the final starts, so leaving early loses nothing, and the champion page is the first to mention it.
  - The Tamer pick shows a 🏆 on the portraits you've won with; they stay in color there.
- **Meet a Tamer** (`meetTamer` in main.js, `.meet` in style.css): every portrait is a button that opens a pop-up with the Tamer's portrait (grey until you win with them), race, a short story (`TAMER_STORIES` in tamer-lines.js), catchphrase, passive, signature and draft perk. ‹ and › go round all 12 in the menu's order, and their voice plays. Pop-ups close with the button, a click outside or Escape, and give the keyboard focus back.
- **Secret boss** (`src/shared/boss.js`, `bossDoor` in main.js, `.boss` in style.css): on the main menu, Pako and the gold trophy are hidden buttons (the trophy was there first for small screens; Pako now shows on every size). With no Sparkle Cup won yet, Pako only says to come back. Once you've won with any Tamer, his greeting ends with "Tap me to challenge me!". Otherwise a pop-up lets you pick any Tamer you've won the cup with.
  - Pako plays all 6 legendaries, front to back: Snoozala, Chimi-chan, Kuma-don, Wolfie Moon, Phoenix Hime, Kraken-chan. He has no passive, signature or traps. Always Sunny Meadow.
  - You pick from the 42 other beasts (one of each) and your Tamer's usual traps, without a mana limit. Draft perks do nothing. The Beasts tab gets an element filter, the Rival tab shows his team, and there is no Suggest button.
  - Losing gives the usual coach tip plus a whisper from Pako (`BOSS_HINTS`), and **Try again** keeps your team. Winning is saved on the device (`tamers.boss`) and changes the menu trophy into Pako holding the cup (`pako-cup` in `art/pako.js`). It doesn't color a portrait.
  - Solo, in the browser only. Replays can be shared: stage `boss` (`b` in the link).
  - Difficulty (bot battles, the best team a search found for each Tamer): 46-97% without traps, less with them, because a trap takes a beast's place. The Suggest team wins 0%, random rares and epics about 1%.
- "Play with friends" and "Practice" are gold-framed boxes like the Final box. It fits phones without scrolling; on short phones (under 720px upright, or held sideways) Pako stands beside the name box and only says his dare (see Secret boss).

**Lobby, after-draft perk, Spoils, champion and waiting pages: the same poster** (`.poster-page` in style.css)
- Every poster page shares the class `poster` (night sky, glowing border, gold title, dark buttons). These five also share `poster-page`: one column, or two on sideways phones. The bracket inside them has no border or title of its own.
- **Lobby** (`renderRoom`): a gold-framed box with the QR code (always dark on white, so phones can scan it), the room code in big gold letters and the invite link. Four glowing seats show 👑 Host, ✔ Ready, Not ready or offline; empty seats are dashed with a 🤖.
- **After-draft perk** (`renderPerk`): your Tamer's portrait beside the perk's name, what to do in a gold-framed box, and your cards in a tray. With Forge and Tide Pool you pick the card in that tray.
- **Spoils** (`renderSpoils`): the beaten rival's portrait in grey, and their 3 cards. Cards you can take glow gold when you point at them.
- **Champion** (`renderResults`): the winner's portrait in a gold frame with a bobbing crown, "Champion!", their victory line, the bracket, replay buttons and Play again or Rematch. Computers and sideways phones show the bracket beside it.
- **Waiting, online** (`renderWaiting`): a title for the phase, who is still busy, news, the bracket so far and your cards. Phones drop the cards when there is news or the screen is short.
- Phones never scroll on these pages.

**Pack page: the same poster** (`renderDraft` in main.js, `.draft` in style.css)
- You and your semifinal rival face each other at the top in glowing frames, with the gold "Pack Time!" title, "Pick N of 6" and one diamond per pick between them.
- The perk and "My picks" are gold-framed boxes. My picks always shows 6 slots; empty ones are a dashed "?".
- **Card tips:** point at a card, or hold a finger on it, for the lineup page's info card (stats, abilities, where it attacks from), plus "Good with …" when your Tamer's passive or signature move is made for that kind of beast. Pack, bonus, peek and picked cards all have one. A quick tap still picks.
- Cards glow in their element's colour, or their rarity's from rare up. On phones all 6 cards fit at once, 3 wide, without scrolling (Keen Eye bonus cards and the Dark Pact peek can still scroll).
- Online, waiting for the others between picks keeps the same page.

**Bracket: the Sparkle Cup poster** (`bracketHtml` in main.js, `.cup` in style.css)
- A night-sky tournament poster: a semifinal on each side (two glowing close-up portraits with name, Tamer, 🎴 perk and VS), lines that join and run to the Final box in the middle, and the pixel trophy on top (`cup` icon in `art/index.js`).
- It follows the game: winners get a gold frame and their line lights up gold, losers turn grey, finalists fill the Final box, and the champion's portrait with a crown replaces the trophy. Battlefield, mana cap and rounds show under each match. No spoilers while a battle plays.
- On the bracket page the portraits fly in from their sides, once per bracket; not with reduced motion.
- The same poster is used in the 🏆 overlay, while waiting online and on the results page (without headline and perks there).
- **Tamer tips** (`tamer-tips.js`): point at a Tamer on the poster, tap them (they have a 💡) or Tab to them for a card with their passive, signature move, perk and one line of advice: how to play your own Tamer, how to beat anyone else's. Works everywhere the poster shows.
- `--pw` (portrait width) scales it: 132px on computers, up to 96px on upright phones, where it fills the frame. Sideways phones put names beside the portraits and drop the headline.
- On narrow phones the top bar's 🏆 button shows only the icon.

**Tamer art (redrawn with pixel-art-studio)**
- The 12 Tamers are hand-shaded 48×48 pixel maps. The source of truth is `pixel-art/tamers/build.py`, which draws them with hue-shifted ramps, top-left cel shading and a selective outline.
- Running `python pixel-art/tamers/build.py` regenerates `src/shared/art/tamers.js` (a palette plus 48 rows per Tamer) and the PNGs in `pixel-art/tamers/out/`.
- The game draws these "baked" sprites exactly as stored (`rasterize`/`colorGrid` skip the auto outline and lighting). Monsters and icons still use the recipe system.

**Beast art (repainted with pixel-art-studio)**
- The 48 beasts keep their card designs: the shapes still come from the recipes in `src/shared/art/monsters.js`. `pixel-art/beasts/build.py` repaints them in the Tamer style:
  - hue-shifted 5-step ramps;
  - top-left cel shading, a shadow band plus one soft highlight per form, with no edge banding or pillow shading;
  - a selective outline, lighter on the lit side;
  - per-beast colour fixes (`TOUCH`).
- Running `python pixel-art/beasts/build.py` regenerates `src/shared/art/beasts.js`, drawn exactly as stored like the Tamers. To change a beast's shape, edit its recipe and rerun.
- Legendary sparkles keep the key `p`.

**Battlefield backdrops (redrawn with pixel-art-studio)**
- There are 6 scenes, each 480×240 with its own painter, run by `pixel-art/backdrops/build.py` and saved as PNGs in `src/client/art/backdrops/`. Before, the browser drew them at runtime.
- **Sunny Meadow** is 480×240 and has its own painter, `pixel-art/backdrops/meadow.py`: a snowy peak, big clouds, a winding path and banks of wildflowers. Its horizon is lower, so battles show it at `auto 118%` (the others at 135%). Its team patches are see-through clearings with flowers around them, open at the far side so nothing floats in front of the mountains (`CLEARINGS` in `patches.js`).
- **Cozy Cave** is made the same way, by `pixel-art/backdrops/sandcave.py`: three sunny openings onto a red-rock valley, glowing layered sandstone round them, and a floor of dented sand. It also shows at `auto 118%`. Its team patches are see-through clearings of smoothed sand with a ring of pebbles.
- **Rainbow Beach** (it used to be Rainbow Sky) is made the same way, by `pixel-art/backdrops/rainbow.py`: a rainbow under rain clouds and its image in the wet shore, with a pale beach and trees at the left. It also shows at `auto 118%`. Its team patches are see-through shallows with foam and seashells around them.
- **Dry Desert** (id `heatwave`: it used to be Heatwave, with the same rule) is made the same way, by `pixel-art/backdrops/desert.py`: saguaros, pale bushes and hazy folded mountains in low sun, with long shadows over the sand. It also shows at `auto 118%`. Its team patches are see-through clearings of pale sand with dry grass and pebbles around them.
- **River Rocks** (id `hush`: it used to be the Hush Library, with the same rule) is made the same way, by `pixel-art/backdrops/river.py`: a dark autumn wood behind white mist, still teal water with boulders at both sides, and the golden streak of a birch mirrored in the river. It also shows at `auto 118%`.
- **Hailstorm** is made the same way, by `pixel-art/backdrops/snowfield.py`: a low sun with rays just over a snowy valley, frosted trees at both sides, soft drifts with sunlit crests and blue shade, and round hailstones. It also shows at `auto 118%`. Its team patches are see-through clearings of thin ice with crystals around them.
- `src/client/backdrops.js` now only maps a battlefield id to its PNG URL. The URL is absolute because it goes inside a CSS custom property.
- Each scene has 3 depth layers: far, which is paler and bluer, then mid, then ground. Forms are shaded from the top-left with hue-shifted ramps.
- The ground under the beasts stays calm and mid-toned, so the units read clearly.
- Rerun the script to change a scene. It's seeded, so the output is the same every time.

**Tamers in battle**
- The Tamers no longer stand on the field: they speak in cut-ins (see "The battle scene"). The space went to bigger beasts and more centred teams.
- **Name tags** (`.ptag`): both sit on one line (`.duo`) on the top edge of the message box, yours on the left ("You") and the rival's on the right, each with the Tamer's round face. They open the Tamer's hover card, which has both names. The winner's tag turns gold with a 🏆. In the old wide battle each tag is behind its team, with the player, a "you" badge, the Tamer's name and the 🪤 trap icons (`placeTags()` moves them when the window changes).
- **Signature cut-in** (now a talking close-up, see "The battle scene"): when a signature fires, a band in the Tamer's element colour slides in from their side, holds, then slides out. It shows the Tamer at 112px, the move name and their `intro` catchphrase. It respects speed and Skip. With reduced motion, the old banner shows instead.
- Replays get all of this too (same `BattleViewer`).

**~~Landscape only on phones in full screen~~** (replaced by portrait only, see "Portrait mode" below)
- A normal browser tab still works upright, with battles turned by CSS as before.

**Trap spell effects**
- Each trap plays its own pixel effect when it springs, drawn live with pixelfx (vendored in `src/client/pixelfx`, MIT), recoloured to its element. Config is `TRAP_FX` in `src/client/trap-fx.js`:

| Trap | Effect | Where |
|---|---|---|
| 🪄 Vanishing Veil | lavender poof | over the owner's team |
| 🪶 Phoenix Feather | ring of fire rising up the beast | the ally that survives |
| 🧚 Sylph Wings | burst of wind-green feathers | over the owner's team |
| 🌀 Rune of Haste | turning rune circle | under the owner's team |
| 🗿 Golem's Grasp | stone arms burst from a pit and clutch | the attacker |
| 🛡️ Stoneskin Ward | earthen shield bubble | the ally below half health |
| 🧜 Mermaid's Lullaby | sleepy Zs | the attacker |
| ⛲ Fairy Fountain | healing ring and sparkles | the owner's team |
| 🕯️ Ember Sigil | fiery sigil traced in the air, then flares | the attacker |
| ☄️ Meteor Spell | meteor crashes in | the enemy team |
| 🪞 Arcane Mirror | arcane shield facing the enemy | the front ally |
| 🧿 Witch's Hex | skull curse floods the body violet | the enemy legendary |

- Effects that wrap a body use the beast's own sprite as the pixelfx "actor", drawn at the beast's exact pixel size and position (layout coordinates, so any battle layout works).
- Trap events now carry `unit` (the beast that set it off or is protected).
- Effects follow battle speed and pause. Long ones are sped up to about 2 seconds. Skip clears them, and reduced motion turns them off.
- Look-at sheet: `node pixel-art/trap-fx/preview.mjs 2`.
- **Traps fly from their card** on the field to the target, then the effect lands there. With no card on the field (old wide battle, reduced motion) they fly from the owner's name tag. Skip cancels one in flight.

**Hover cards in battle**
- **Battle log:** trap, signature move and ability names are underlined with dots; point at or tap one to see what it does. Keys (`ability:`, `sig:`, `spell:`) come from `battle-text.js`. The log stops scrolling while its tip is open.
- Point at (or tap, or focus) a trap card or a name tag to get a card:
  - **Sprung trap:** its name, mana, element and effect.
  - **Your own hidden trap:** which trap it is.
  - **Opponent's hidden trap:** every trap their Tamer may use, and nothing more.
  - **Tamer:** name, race, element, player, passive, signature, perk and catchphrase.
  - **Beast:** sprite, name, kind of beast, element, rarity, mana and owner; live attack (with type), health/max, speed and armor, each with its +/− change since the battle began; every ability it has now with its rule text (including ones granted mid-battle); Poisoned / Stunned / Fainted; and its quote.
- The card lives inside the stage. It opens above the target, below if there's no room, otherwise beside it.

**Phone frame (no scrolling)**
- On phones (sideways: landscape and at most 500px tall; upright: portrait and at most 560px wide) the game is one screen-sized frame. The page itself never scrolls: `body` is `100dvh` with `overflow: hidden`, and the top bar is slim.
- `render()` sets `body[data-screen]`, and each screen lays itself out for the frame in CSS ("Phone frame" in style.css). Desktop is unchanged.
- Sideways layouts:
  - **Home:** two columns.
  - **Tamer pick:** three compact posters side by side.
  - **Bracket:** the poster fills the frame (see "Bracket: the Sparkle Cup poster").
  - **Draft:** you, your rival, the perk and your picks on the left; the pack as a 3-wide grid on the right (see "Pack page").
  - **Perk:** the card list shows once, as tiles.
  - **Lineup:** the field on the left; the battlefield's rule and the drawer on the right (see "Lineup page"). The Suggest / Fight bar is pinned at the bottom of the frame.
  - **Battle:** edge to edge as before.
  - **Champion:** the winner on the left, the bracket on the right.
- Upright, the same screens stack. The semifinals stack too, the lineup comes first on the lineup screen.
- Only lists that can't fit scroll, inside their own box: the lineup columns, and the battle log under the field.
- ~~Lineup on phones: each slot one slim line~~ Replaced by the field-preview lineup page (see "Lineup page" below).
- **Check for updates** (main menu, on touch screens and the home-screen app): fetches `src/shared/version.js` uncached and compares it with the running `VERSION`. If it's newer, *Update now* reloads (the server sends `Cache-Control: no-cache`, so a reload gets the new files). Bump `VERSION` and package.json with each release so phones can tell.

**Portrait mode (tall battle)**
- Phones play upright. The manifest asks for `orientation: portrait`; the ⛶ button and the installed Android app lock portrait (`screen.orientation.lock('portrait')`).
- **Battles are portrait only on phones**, in a browser tab too. Held sideways, the phone shows a "Turn your phone upright" screen (`.rotate-guard`) and the battle pauses (`tamers:sideways` event). It carries on by itself once the phone is upright, unless you had paused it. In full screen or the home-screen app, the same screen covers the menus too (iPhones can't lock orientation).
- **Tall battle** on every screen, phones and computers alike (`TALL_BATTLE` in battle-view.js, the same media query in style.css). Only windows 500px tall or less that are wider than tall keep the old wide layout:
  - **Diagonal face-off:** your team stands at the bottom left and a bit bigger, the rival's at the top right and a bit smaller. The backdrop is zoomed in so both teams stand on its ground.
  - `tallFormation()` gives each team a triangle, point to point (`lineSpot()` in battle-text.js, shared with the lineup page): 1 in the first row (nearest the rival), 3 and 2 in the second, 4, 5 and 6 in the third. The order zigzags, so when a beast faints everyone takes one short step along the line. Your triangle is at the bottom left and the rival's, mirrored, at the top right. The two front beasts stand side by side in the middle row, yours on the left. The rows stand close together, placed from the front beasts outwards: the health bars of one row reach the feet of the row in front. Beasts share their layers, with the team rings lowest, then the beasts (from the top: your 4, 5, 6, your 2, 3, your 1, the rival's 1, their 2, 3, their 4, 5, 6), then every health bar on top. A smaller team still has its front beast face to face with the rival's. Beast sizes (`--sp-near`, `--sp-far` in style.css) follow the height, so the five rows always fit; short windows get slimmer health bars too. Each Tamer keeps their outer corner.
  - **Place in line:** every beast wears its current number (`.bpos`) on a diamond in its rarity's colour: grey, blue, purple or gold. The front one's diamond is bigger with a white edge. The numbers move up when a beast faints.
  - **Health bar** (`barSections()` in battle-text.js), joined to the diamond: one section per point of max health. Damage empties sections from the right. Armor darkens as many filled sections, from the right, because it takes hits first; if it is more than the health left, all of them are dark. The bar stays green. It sits right above its own beast's head (`headTop()` in src/shared/art/index.js, `--head` in style.css), so bars in a row are not all at the same height. Poison and stun show in small circles above it. Attack, speed and exact numbers are on the hover card only.
  - **Ground patches** (`src/client/patches.js`): a pixel-art oval under each team, themed per Battlefield (ice in the hailstorm, pebbles in the cave…). On River Rocks there is no oval: every place in the line has its own flat stone in the water (`stones()` in battle-view.js). The stones stay where they are when the beasts move up.
  - **Spotlight:** the beasts in the current move step towards each other and grow, while the others dim (`spotlight()`). Neighbours move apart a little instead, so neither covers the other's health bar. With reduced motion they only dim.
  - **Message box** (`.bmsg`, worded by `src/client/battle-lines.js`) under the field: "Griffin Cub used Swoop!" and the result, with a pink border for your team and purple for the rival's. Every beast's attack has a name, for flavour only. Other events reuse the battle log's wording.
  - **Pako the announcer** stands at the left in the message box. He hops and opens his mouth for each new line, and jumps higher for new rounds, signature moves, legendary powers, traps and the win (`say()`). He calls every round with a short cheer ("Round 2!" "Keep it up!"); he also says when the battle is paused, and the line from before comes back on resume. Nothing pops up over the middle of the field: battlefields, set bonuses, legendary powers and sudden death are lines in the box too (`banner()` is only for the old wide battle). Otherwise he says nothing of his own until his cheer at the end, and he keeps still with reduced motion. The old wide battle has no message box, so no Pako.
  - **Attack order bar** (`.order-bar`) at the very bottom: a gold badge with the round, then every beast of the round in the order they act, pink edges for your team and purple for the rival's. The one acting is bigger with a gold glow, those that have acted fade, 💫 marks one that will lose its turn and ✕ one that fainted. Faces keep their places for the whole round and open the beast's card. It follows two engine events, `order` (each round, after round-start traps and poison) and `turn`; neither uses random numbers or shows in the log. `turnStates()` in battle-text.js decides how each face looks.
  - **Controls** take one row: battlefield, mana, speed, pause, skip, full screen. One button steps the speed from 1× to 2× to ½× (`nextSpeed()`) and lights up when it isn't 1×. The round chip shows only in the old wide battle.
  - Team-wide trap effects land over the middle of the team as it stands. "Front beast" lookups use each beast's slot, not its screen position.
  - Sprites are sized from the stage (`cqw` / `cqh`), and a `ResizeObserver` lines the teams up again when the window changes size.
- **Computers and tablets** show the same tall field in a frame as tall as the window (`--sh`, `--sw` in style.css, "Battle on computers"):
  - 900px and wider: the title, the result and the battle log (open from the start) sit in a column beside the field. Nothing covers the field and the page doesn't scroll.
  - Narrower: the field is centred, the result pops up over it, and the log is below.
  - Beast names, speed and abilities are on the hover card, as on phones.
- **You are always on the left**, on phones and computers, whichever side of the bracket pair you are (`isLeft()`; side A is on the left when you only watch). The CSS uses `.on-left` / `.on-right`.
- Menus, draft and lineup already had upright layouts (see "Phone frame").
- Checked at 390×780 and 360×640 as side A, side B and in replays, with 6 against 6, traps and the result card.

**The result card** (`resultCard()` in `src/client/battle-result.js`, used by the game and the replay page)
- A night-sky poster with the winner's portrait in a gold frame, a crown, a big title, the winner's line, rounds fought and beasts still standing. Fizzled traps and the other semifinal's result show when there are any.
- **You win:** gold title, turning rays and confetti. **You lose:** a blue title, "So close!" (the rival has at most 1 beast left) or "Good try!", your own portrait small and grey, no rays or confetti. **Watching and replays:** "X takes the Final / Victory!" with rays.
- **Star of the battle:** the winning side's beast that dealt the most damage with attacks and counter-attacks, after armor and shields. Spells, poison and reflected hits don't count. Left out if nobody dealt any.
- If both teams fell, it says what decided the battle instead of the beasts standing.
- It covers the field below 900px wide and sits beside it above that. From 900px wide "You win!" takes one line. On wide screens up to 780px tall the card replaces the title row, so the battle log keeps some room.
- On a win, one soft gold flash and a ring of sparkles from the portrait, under a second. With reduced motion nothing moves and neither shows.

**Why you lost** (`src/shared/coach.js`, worded by `tipHtml()` in `battle-result.js`)
- After a loss, the card shows one 💡 tip. The coach fights the battle again with new seeds: 200 times with your lineup, 24 times with each possible change, then 200 new battles for the best 4 changes.
- A change is one beast moved to another spot, one unused card in a beast's place, or one added to a free slot. It must fit the mana cap and the battlefield, and win at least 12 more battles in 100.
- It says one of: "Try X in front", "Try X instead of Y" or "Add X", each with how often that wins and how often your lineup did; "Just unlucky!" if your lineup wins 45% or more; or "A tough match-up" with your first beast to fall.
- The same battle always gives the same tip. There is none after a win, while watching others, or in shared replays. It uses only your own cards and the rival lineup the battle has already shown.
- The work runs in 4 ms pieces while the battle plays and is finished when it ends. If a slow phone needs over a second more, there is no tip.
- On wide screens up to 900px tall, a card with a tip also takes the title row's place.

**Around the battle**
- The panel beside the field is a night-sky poster. `battleTitle()` in `battle-result.js` draws its title row: "Semifinal" or "The Final" in gold, and both Tamers' portraits and names with VS between them.
- The log, the chips, the buttons, the message box, the attack order bar and the hover cards are dark. Your side is pink, the rival's purple. The field, beasts and cut-ins keep their own colours.

**The battle scene (staged battles)**: `src/client/battle-scene.js`, around the plain playback in `battle-view.js`. Rules, results and replays are unchanged.
- **Face-off:** your Tamer (side A when watching) opens in a talking cut-in, the rival answers. Lines are in `src/client/tamer-lines.js`: 2 openers, 2 replies and 2 trap lines per Tamer (without the rival's name since v0.24.0, because every line is recorded), 8 pairs with their own exchange, and one for two of the same Tamer. They are picked from the battle's seed.
- **Where cut-ins appear:** the rival's drops in from the top edge and stops over their team (30% down); yours rises from the bottom edge and stops over your team (71% down). They leave the way they came, and the field dims meanwhile. This holds for the face-off, signatures, traps and the winner.
- **Cards drop:** up to 6 cards per team fall face down onto places 1–6, beasts first, then traps (pink backs for yours, violet for the rival's). Beast cards light up in their element's colour and the beast rises out of the card, head first. Trap cards turn over into the dark trap card and stay put.
- The opening takes about 6 s at 1×. **A tap on the field** skips it, or hurries any later cut-in along. Skip goes straight to the result. Pause and the speed (½×, 1×, 2×) apply to everything, also in a background tab.
- **Fixed places:** the formation is set by the number of cards at the start, so beasts still move up but never onto a trap card.
- **A trap springs:** the owner's cut-in, the card flips open in its element's colour, the spell flies out of it to its target, and the card vanishes. Traps that never fire stay on the field. Hidden trap cards look alike and have the same hover card as before (yours is named, the rival's lists what it could be).
- **Signature moves** use the same cut-in. **The winner** says their `win` line in one before the result card.
- **Reduced motion:** no cut-ins, drops or rising; the lines show in the message box. Very short windows (old wide battle) get the cut-ins but no cards.
- Art: `pixel-art/tamers/portraits.py` (12 front-facing close-ups, 72×64, frames rest / talk / blink), `pixel-art/cards/build.py` (cards, 32×24). Effects: `src/client/pixelfx/fx/cards/` (land, summon, trap-set, trap-open, vanish).
- `TIMERS.BATTLE_WATCH` is 180 s (was 120 s), because battles got longer.

**Turned art (three-quarter view)** — used in battles, replays and the lineup field
- All 48 beasts have a second drawing, turned towards their rival. Cards, the draft, Tamer pick, hover cards, bracket and results keep the front view.
- Beasts: shapes in `pixel-art/beasts/turned.mjs`, painted by `pixel-art/beasts/build_turned.py` into `src/shared/art/beasts-turned.js`.
- Tamers: `pixel-art/tamers/turned.py` writes `src/shared/art/tamers-turned.js`. Not loaded by the game any more, since the Tamers left the field.
- Each script also makes `sheet-turned.png`, with the front view above and the turned view below.
- `rasterize(turned(id))` returns the turned sprite. They are stored facing left, and CSS mirrors the team on the left. Trap effects that trace a sprite get the same `mirrored` flag.

**Lineup page (field preview)** — phones and computers
- Look: the Sparkle Cup poster (night sky, glowing border). You and your rival face each other at the top with a gold "Line Up!" title (`posterHead`, shared with the pack page), and the battlefield's rule and mana cap sit in a gold-framed box.
- Beasts on the field are dark tiles glowing in their element's colour. A gold trail shows the order, and the front slot has a gold badge.
- On phones the Beasts tab shows small tiles (art beside name and stats), so six fit without scrolling. On tablets the drawer sits under the field with six cards in a row. Sideways phones drop the title row.
- **You pick your own team:** the lineup starts with no beasts, no traps and (for Neutral Tamers) no trap element, in the semifinal and the final. Suggest fills it in with the bot's lineup.
- **When time runs out online:** about 2.5s before the end, the client keeps your beasts in your order and your traps, fills the free slots with the best beasts that still fit the mana (`completeLineup` in `bots.js`) and sends it. If you picked nothing, or the lineup isn't allowed (for example, over the mana cap), the server plays the bot lineup.
- **Beast info cards** (`lineup-tips.js`, `beast-tip.js`), on every beast in the drawer (used and banned ones too) and on the field:
  - Mouse: point at it. Touch: hold a finger on it for 0.4s; the card stays until you tap elsewhere. A hold doesn't count as a tap, and dragging or scrolling closes the card.
  - It shows the picture, name, animal, element, rarity, your mana cost, the four stats with their names, what each ability does, where it can attack from, and a warning for ⚠️, ⏳ or a 🚫 ban. It shares its look with the battle's hover card.
- **Field preview:** your team stands on the battlefield's backdrop in its battle formation, facing right. Slot 1 (the front) is at the top, nearest the rival ("<rival> ▲").
  - The slots make the battle's triangle: 1 at the top, then 3 and 2, then 4, 5 and 6. On a low field (short phones and windows) the beasts are low and wide, with the picture beside the text.
  - **Order trail:** a dotted line joins the slots from last to first (`.lu-trail`), and its dots run towards the front (still with reduced motion). Free slots get a faint line. Slot 1 is labelled "1 Front" and the last beast "Last". A line under the field explains it: "1 Front takes most hits. When it faints, the rest move up."
  - Each beast shows its slot number, sprite, name, attack, health and mana. ⚠️ marks ranged in front and ⏳ marks melee that waits.
  - Free slots: the next one is a "+" box ("+ Tap a beast" when the lineup is empty). Later ones are numbered dots.
  - Your traps take the last slots as cards the size of a beast's: the trap's own icon, its name and mana, a 🪤 badge and a ✕ to remove it. Tapping one opens the Traps tab.
  - The set bonus (or the hint for it) sits at the bottom of the field. Chosen traps show as chips under it, each with ✕.
- **Tap a beast** on the field to show its tools beside it: ▲ towards the front and ▼ towards the back (each with the slot number it goes to), and ✕ remove. Tap again to hide them.
- **Dragging** uses the nearest slot: drop a beast on another to take its place (the others shift), on a free slot to add it at the end, or on the drawer to remove it.
- **Drawer tabs:**
  - **🐾 Beasts:** your cards; tap or drag to add. Cards in the lineup are marked "✔ in lineup", and banned ones are marked 🚫.
  - **🪤 Traps:** your Tamer's spell book, plus the element picker for Neutral Tamers. Dark cards in the trap's element colour with a big icon; picked ones have a gold edge.
  - **👀 Rival:** their Tamer, passive, signature, possible traps and Spoils card.
- **Bar:** a thin mana meter, plus 💎 mana/cap · 🎴 slots, Clear, Suggest and Fight!. On phones it's pinned at the bottom of the frame.
- **Layouts:**
  - Computers: field and drawer side by side, with the bar under them.
  - Upright phones: field on top, drawer below (it scrolls). Short phones (720px tall or less) get a smaller field and beasts.
  - Sideways phones: field and drawer side by side.
- The tab and the selected beast are kept in `state.luTab` and `state.luSel`.
- Checked at 390×780, 360×640, 740×360 and 1200×820. Also checked: tap tools, move, remove, add, traps, the rival tab, drag-to-reorder and Fight.

## Appendix: Voices (v0.24.0)

The 12 Tamers and Pako speak their lines. The recordings were made ahead of time on a computer with Kokoro, an open-source voice program (Apache 2.0). Players download only the MP3s.

- **Files:** `src/voices/<id>.mp3`, one per character (24 kHz mono, 48 kbit/s). `src/client/audio/voice-clips.js` lists where each line starts and how long it is. `VOICE_SET` in it changes with the recordings and is part of the address, so browsers may keep the files for a week.
- **Making them:** `tools/make-voices.mjs` holds the cast (voice or mix of voices, pitch, speed), how odd words are read ("RAWR", "Kuro", a shy "h-hello"), and writes both the MP3s and the list. After changing a line in `tamer-lines.js`, or an `intro`, `win` or signature name, run it again: `tests/voice.test.js` fails until you do.
- **Playing them:** `speak(id, line)` in `src/client/audio/voice.js`. The music steps back while somebody talks. If the voice isn't loaded, can't play, or the Voices slider is at 0, the 3-note chirp plays. The game never waits for a voice; only a tap on a Tamer gives the download up to 1.5 s.
- **Loading:** the Tamer you tap or pick, and on the lineup page and in battle both Tamers. The last 4 stay decoded. Nothing is fetched while the sound is muted.
- **When they speak:** their catchphrase when you meet or pick them, the face-off, the name of their signature move, a sprung trap, the winner's line (on the result card only if you skipped it in the battle). The champion page says it only if you left the final before hearing it, so it's never said twice.
- **Timing:** a cut-in stays until the line is over, and the mouth moves that long. The voice itself never speeds up or slows down. At 2× speed the cut-ins chirp, so fast battles stay fast. Pause holds the voice in mid-word; a tap on the field or Skip cuts it off.
- **Reduced motion:** the face-off and signature names are spoken, with the lines in the message box or banner.
