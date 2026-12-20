// Every balance number lives here so tuning never touches engine code.
export const TUNING = {
  MANA_CAP_MIN: 12,
  MANA_CAP_MAX: 30,           // rolled like two dice: middle caps (around 21) are most likely
  MAX_LINEUP: 6,              // slots shared by monsters and Trap Spells
  PICKS_PER_PLAYER: 6,
  PLAYERS: 4,
  PACK: { common: 3, rare: 2, epic: 1 },
  LEGENDARY_UPGRADE: 0.10,    // chance the epic slot becomes a legendary
  TAMERS_DEALT: 3,
  SUNNY_MEADOW_WEIGHT: 0.25,  // the other Battlefields share the rest
  SPOILS_OFFER: 3,
  BASE_MISS: 0.10,
  MISS_PER_SPEED: 0.10,
  RANGED_STEADY_AIM: true,   // ranged attacks ignore the speed-gap miss penalty
  MAX_MISS: 0.50,
  FLYING_DODGE: 0.25,
  INK_CLOUD_MISS: 0.10,
  STUN_CHANCE: 0.5,
  RETALIATE_CHANCE: 0.5,
  HEAL_AMOUNT: 1,
  SUDDEN_DEATH_AFTER_ROUND: 20,
  HARD_ROUND_LIMIT: 100,
};

// Playing with friends. While this is false the main menu offers only practice, room links lead to practice, and
// the server turns connections away. To bring it back: true here, and take out the "switched off" notes in
// about.html and README.md.
export const ONLINE_PLAY = false;

// Online play timers (milliseconds). The server can scale them (TIMER_SCALE) for tests.
export const TIMERS = {
  TAMER: 20000,
  BRACKET: 15000,
  PICK_BASE: 30000, PICK_STEP: 3000, PICK_MIN: 12000, // 30s, shrinking 3s per pick, never below 12s
  AFTER_DRAFT: 20000,
  LINEUP: 90000,        // the lineup starts empty, so there's more to do
  BATTLE_WATCH: 180000, // everyone presses Continue after watching; this is the backstop
  SPOILS: 20000,
  BOT_TAKEOVER: 30000,  // a disconnected player's seat is played by a bot after this
  LOBBY_SEAT: 60000,    // a dropped connection in the lobby keeps its seat this long
  EMPTY_ROOM: 600000,   // a room with nobody connected is closed after this
  // Hosts charge for every open connection, so the server hangs up on players who do nothing for this long.
  // During a game the timers above already keep things moving.
  IDLE_LOBBY: 300000,
  IDLE_DONE: 120000,    // the results page after the final
  IDLE_NO_ROOM: 60000,  // connected, but not in a room (a mistyped code)
};

export const RARITY_RANK = { common: 0, rare: 1, epic: 2, legendary: 3 };
