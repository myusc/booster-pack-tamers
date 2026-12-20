# Booster Pack Tamers: guide for Claude

A cute anime-style, 4-player online booster-draft auto-battler. Pick a Tamer, draft 6 beasts, win a semifinal and a
final for the Sparkle Cup. Vanilla JavaScript (ES modules), HTML and CSS; **no build step, no packages, no game
engine**. One small Node server runs the online rooms.

- [SPEC.md](SPEC.md) is the full design, with how each part is built. It grew over time: the first half is the starting
  design, the appendices say what changed, and later text wins. **The live numbers are in `src/shared/data/*.js` and
  `src/shared/tuning.js`.**
- [README.md](README.md) is for players and for hosting.
- `git log` has one commit per release, with the version in the title.

**Keep this file, SPEC.md, How to Play and the About page true.** Update them in the same change as the code.

## Run and test

- Preview: `.claude/launch.json` has a server called `tamers` (port 5173, `tools/serve.js`). `npm start` does the same.
  Restart it after changing anything in `src/shared/` or `server/`.
- Tests: `node --test tests/`. All must pass before a commit.
- Balance: `node tools/balance-sim.js 10000`.
- Voices, after changing anything a Tamer says: `tools/make-voices.mjs` (how to is at its top). A test fails until every line has a
  recording.
- Icons, after changing Pako's sprite: `node tools/make-icons.js`.
- `index.html?sheet` shows every sprite.

Check anything visible in the browser at **360×640, 390×664, 390×780, 844×390 (sideways), 768×1024 and 1200×820**.
Phone pages should fit without scrolling. 390×664 matters: it's a phone with the browser's bars showing, and layouts
change at a height of 720. Afterwards, put the viewport back and clear the test data from local and session storage.

## Where things are

| Path | What |
|---|---|
| `src/shared/data/` | Tamers, 48 beasts, abilities, traps and battlefields |
| `src/shared/engine.js` | The battle: same inputs and seed, same result, in the browser, on the server and in replays |
| `src/shared/game.js`, `draft.js`, `bots.js`, `tuning.js` | Bracket, draft, bots, tunable numbers |
| `src/shared/coach.js` | "Why you lost" tips, found by replaying the battle with one change |
| `src/shared/boss.js` | The secret boss: Pako's team, and a team that beats him |
| `src/shared/replay.js` | Replay links. `ENGINE_VERSION` goes up when battle rules or numbers change, so old links say they're outdated |
| `src/shared/art/` | All sprites, as data drawn by code |
| `src/client/main.js` | All game screens (`renderTitle`, `renderDraft`…) and the `actions` behind `data-action` buttons |
| `src/client/battle-view.js`, `battle-scene.js`, `battle-result.js` | Playing a battle, its staged opening, the result card |
| `src/client/lineup-tips.js`, `beast-tip.js`, `tamer-tips.js` | Info cards: beasts (pack and lineup pages), Tamers (Sparkle Cup poster) |
| `src/client/audio/` | Sound and music made in code. `score.js` holds the 4 tracks: `lobby` ("Lobby Calm"), `battle`, `final`, `champion`. `voice.js` plays the recorded voices |
| `src/voices/`, `src/client/audio/voice-clips.js` | The Tamers' and Pako's recordings and where each line starts. Both made by `tools/make-voices.mjs` |
| `src/client/trophies.js` | Saved on the device: Tamers you've won the cup with, and whether Pako is beaten |
| `src/client/glint.js` | Plays the card sparkles in short bursts |
| `src/client/dev-menu.js` | Hidden developer menu |
| `server/` | Rooms over WebSockets, in memory |
| `pixel-art/` | Python scripts that draw the Tamers, beasts and backdrops |

**Hidden developer menu:** About page, hold **Debug** for 3 seconds. Music, battlefields, how to beat the secret boss,
unlock all Tamers, reset the game.

**Secret boss:** tap Pako or the trophy on the main menu. It needs at least one Tamer in color.

## Decisions to keep

These were chosen on purpose by the game's owner. Don't undo them without asking.

**Look**
- Cute Japanese anime style, magical beasts (werewolves, not skeletons). American spelling in game text.
- Every page uses the "Sparkle Cup poster" look: night sky, gold corners, glowing frames, gold titles.
- Original art, music and text only. A reference picture or song sets the mood; never copy it.
- Tamers are ordered by element. In each pair on the main menu, male on the left and female on the right.

**Battle screen**
- Upright only, on computers too. Your team is at the bottom left, the rival's at the top right.
- Each team stands in a triangle: spot 1 in front, then 2–3, then 4–6. They may overlap. From top layer to bottom: your
  4–6, your 2–3, your 1, the rival's 1, their 2–3, their 4–6.
- **Nothing pops up in the middle of the battlefield.** Pako announces rounds, pauses and big moments in the message box.
- Tamer cut-ins come from the top for the rival and from the bottom for you. No Tamers standing on the field.
- Under each beast: its spot number, a health bar in sections, and a rarity diamond. No attack numbers.
- One speed button (½×, 1×, 2×) beside the mana. The whole attack order runs along the bottom.

**Rules and content**
- Playing with friends is switched off for now, with `ONLINE_PLAY` in `src/shared/tuning.js`. Keep the online code and its
  tests working: it comes back once the game has a host with one always-on server.
- The same ability never stacks. Tamers use the same abilities and stats as beasts.
- The 4 Tamers in a game are always different.
- Lineups start empty; the player chooses, and Suggest is there to help.
- Battlefields are Sunny Meadow (no rule), Dry Desert (`heatwave`), Cozy Cave (`cave`), Hailstorm, Rainbow Beach
  (`rainbow`) and River Rocks (`hush`, no magic). The ids are older than the names.
- A Tamer's portrait on the main menu is grey until you win the cup with them.
- The boss is always on Sunny Meadow, with all 6 legendaries, any non-legendary beasts for you, and no mana limit.

**Voices**
- Each character's voice was picked by ear by the game's owner. The cast is in `tools/make-voices.mjs`; don't change it without asking.
- Made with Kokoro on this computer, not Gemini: Google's terms don't fit a game children may play.
- Lines don't say the rival's name, except between old friends (`TAMER_PAIRS`), so every line can be recorded.

**Removed on request, don't bring back:** emotes and the sticker bar, the Shield ability (now Armor), the battlefields
Idol Stage, Misty Morning, Onsen Valley, Sticky Swamp, Village Festival, Treehouse and Picnic Party, the original Lobby
music and "Lobby 2", landscape battles, round numbers in the middle of the field.

**Never wanted:** ranked play, more than 4 players.

## Good to know when changing code

- Some files have Windows line endings in the working copy. Keep whatever a file has.
- Card instances look like `{ iid, id, bonus: { attack, health }, tags }`. `cardOf(inst)` gives the final card and needs
  `bonus`.
- The server sends no battle animation: each browser plays the battle from the same inputs and seed.
- Info cards: tap opens a Tamer's. On beasts, a quick tap picks, so **holding** opens the card on touch screens.
- Decorative animations that never stop drain phones. Use short bursts (`glint.js`) or `steps()`, not smooth endless
  movement. To compare, run Chrome at phone size and read processor time (`SystemInfo.getProcessInfo`), once with the
  animation and once without.
- Respect `prefers-reduced-motion` in every new animation.
- Nothing is loaded from other companies, and there is no tracking. The About page promises this. Change the page, and
  its date, whenever the game stores, sends or logs something new.

## Releases

1. Update the version in **both** `src/shared/version.js` and `package.json` (a test compares them).
2. Run the tests.
3. Check the diff for personal information: names, email addresses, folder paths with a user name, home network
   addresses. The credit line on the About page is fine.
4. Commit as `What changed (vX.Y.Z)`, and push to `main`.

Commit and push **only when the owner asks**. `pixel-art/beasts/samples/` and `pixel-art/tamers/samples/` are practice
drawings: leave them out.

## Ideas not built

Offered earlier, and not decided. Ask before starting one.
- Scouting and spare cards: see 3 of your rival's cards, draft 8 and bring up to 6. The favorite for more depth.
- Difficulty levels for bots, a 3rd-place match, best-of-3 finals.
- Redraw the simpler beasts in Pako's more detailed style (samples exist for a few).
- Hosting the game online, so friends don't need the same Wi-Fi.
- Trying everything on a real phone: most checks used phone-sized browser windows.
