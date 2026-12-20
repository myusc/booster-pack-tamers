# ✨ Booster Pack Tamers

A cute 4-player booster-draft auto-battler for the browser. Rip packs, draft chibi monsters, set Trap Spells, and battle your friends for the Sparkle Cup.

- **Play with friends**: one person creates a room and shares the 5-letter code. Empty seats are filled by bots. **Switched off for now:** set `ONLINE_PLAY` to `true` in `src/shared/tuning.js` to bring it back.
- **Practice**: play against 3 bots, entirely in your browser.
- **Share by QR code**: *📱 Share the game* on the main menu, and a *Scan to join* code in every room. When you run it at home, the code points phones to your computer's Wi-Fi address.
- **How to play**: `howto.html` explains the rules and lists every Tamer, beast card, Trap Spell, Battlefield and ability.
- **About & privacy**: `about.html` says what the game saves on your device, what the server keeps, and what it never collects. Update it whenever that changes.
- **Home-screen app**: on a phone, *Add to Home Screen* gives the game its own Pako icon, and it opens full screen with no browser bars. On Android, the ⛶ button in the top bar also goes full screen in the browser. Installing it as an app on Android needs HTTPS (hosted online).
- **Share replays**: every battle has a 🔗 *Share replay* link that anyone can watch. No account is needed and nothing is stored on a server.
- **Pixel-art battles**: hand-made pixel sprites for every beast, Tamer and battlefield backdrop. Battles open with the two Tamers facing off in talking close-ups, then their cards drop onto the field, beasts climb out of them and trap cards lie in wait until they spring.
- **Magic Trap Spells**: 12 fantasy traps (Vanishing Veil, Phoenix Feather, Meteor Spell…). When one springs, its Tamer calls it out, and the spell bursts from its card and flies to the target.
- **Tips while you draft**: point at a card (or hold a finger on it) to see what it does and whether it suits your Tamer, and tap a Tamer on the Sparkle Cup bracket to learn how to play or beat them.
- **Hover cards**: point at (or tap) a beast, a Tamer or a trap card in battle to see everything about it: live stats with changes since the battle began, abilities, status, perks, and which traps your rival might be hiding.
- **Same battle everywhere**: computers show the same tall, diagonal battle as phones, with the battle log beside it.
- **Made for phones**: played upright, the game fits one screen with no scrolling. Battles are a diagonal face-off: your team at the bottom left, the rival's at the top right, with the beasts in each move stepping forward. Battles are portrait only: held sideways, the game pauses and asks you to turn the phone upright. Sound starts on your first tap, and every Tamer has their own voice.

The full design is in [SPEC.md](SPEC.md). [CLAUDE.md](CLAUDE.md) is the guide for working on the game: where things are, decisions to keep, and how to test and release.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer. There are no packages to install.

```powershell
npm start
```

Open http://localhost:5173. Friends on the same Wi-Fi can join at `http://<your-computer's-IP>:5173`.

```powershell
npm test
```

```powershell
node tools/balance-sim.js 10000
```

Settings come from environment variables: `PORT` (default 5173), `HOST` (default: all interfaces) and `TIMER_SCALE` (e.g. `0.2` for fast test games).

## Deploying

The game is one small Node process with no dependencies, so any host that runs Node and supports **WebSockets** works. Examples include Render, Railway, Fly.io, or a VPS behind Caddy or nginx.

- **Run exactly one instance.** Rooms live in that process's memory, so don't scale to several instances, and turn off autoscaling.
- Start command: `npm start`. The host's `PORT` variable is respected.
- Health check: `GET /healthz` returns `{"ok":true,"rooms":N}`.
- Serve over **HTTPS**. The client switches to `wss://` automatically.
- WebSocket path: `/ws`. If you use a reverse proxy, it must forward `Upgrade` and `Connection` headers on that path.
- Redeploying ends games in progress, since rooms are in memory. The server shuts down cleanly on `SIGTERM`.

A `Dockerfile` is included (Node 22 Alpine, port 8080, runs as a non-root user):

```powershell
docker build -t booster-pack-tamers .
```

```powershell
docker run -p 8080:8080 booster-pack-tamers
```

Only `index.html`, `replay.html`, `howto.html`, `about.html`, `manifest.webmanifest`, `icons/` and `src/` are served. Regenerate the app icons after changing Pako's sprite with `node tools/make-icons.js`. Server code, tests, tools and docs are never exposed.

## Credits

The trap spell effects use [pixelfx](https://github.com/patch-gg/pixelfx) (MIT licence), copied into `src/client/pixelfx/` with its licence.
