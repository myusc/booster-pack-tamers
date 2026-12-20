// Booster Pack Tamers server: serves the browser client and runs online rooms over WebSocket (/ws).
// Usage: node server/index.js [port]   (env: PORT, HOST, TIMER_SCALE — e.g. 0.2 for quick test games)
// Rooms live in memory, so run a single instance (see README.md → Deploying).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import crypto from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { acceptUpgrade } from './ws.js';
import { Room } from './room.js';
import { ONLINE_PLAY, TIMERS } from '../src/shared/tuning.js';

// Private IPv4 addresses of this computer (home Wi-Fi first), for "scan to join" on the same network.
export function lanAddresses() {
  const ips = Object.values(networkInterfaces()).flat()
    .filter((a) => a && (a.family === 'IPv4' || a.family === 4) && !a.internal)
    .map((a) => a.address)
    .filter((ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip));
  return ips.sort((a, b) => Number(!a.startsWith('192.168.')) - Number(!b.startsWith('192.168.')));
}

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};
// Only the game client is served — not the server code, tools, tests or docs.
const PUBLIC = ['index.html', 'replay.html', 'howto.html', 'about.html', 'manifest.webmanifest', `icons${sep}`, `src${sep}`];
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, to avoid mix-ups with 1 and 0

export function cleanName(name) {
  const s = String(name ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16);
  return s || 'Tamer';
}

export function startServer({ port = 5173, host, timerScale = 1, online = ONLINE_PLAY, log = console.log } = {}) {
  const rooms = new Map();

  function newCode() {
    for (;;) {
      const code = Array.from(crypto.randomBytes(5), (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join('');
      if (!rooms.has(code)) return code;
    }
  }

  const send = (conn, msg) => { if (conn?.open) conn.send(JSON.stringify(msg)); };

  function makeRoom() {
    const code = newCode();
    const room = new Room({
      code, timerScale, send,
      onEmpty: (r) => {
        clearTimeout(r.cleanup);
        r.cleanup = setTimeout(() => {
          if (!r.seats.some((s) => s.human && s.connected)) { rooms.delete(r.code); log(`room ${r.code} closed`); }
        }, TIMERS.EMPTY_ROOM * timerScale);
        r.cleanup.unref(); // an empty room never keeps a stopped server running
      },
    });
    rooms.set(code, room);
    return room;
  }

  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (urlPath === '/healthz') { // for hosting platforms' health checks
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ok: true, rooms: rooms.size }));
        return;
      }
      if (urlPath === '/lan') { // the Wi-Fi address for QR codes; only told to the computer running the server
        // Behind a proxy every request looks local, so a forwarded request never gets an answer.
        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && !req.headers['x-forwarded-for'];
        const urls = local ? lanAddresses().map((ip) => `http://${ip}:${server.address().port}`) : [];
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify({ urls }));
        return;
      }
      const rel = normalize(urlPath === '/' ? '/index.html' : urlPath).replace(/^([/\\])+/, '');
      const file = join(root, rel);
      if (!file.startsWith(root + sep) || !PUBLIC.some((p) => rel === p || rel.startsWith(p))) { res.writeHead(404).end('Not found'); return; }
      const body = await readFile(file);
      res.writeHead(200, {
        'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
        // The voices are the biggest files, and their address changes when they do (?v=…).
        'Cache-Control': extname(file) === '.mp3' ? 'public, max-age=604800' : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      });
      res.end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });

  server.on('upgrade', (req, socket) => {
    if (new URL(req.url, 'http://x').pathname !== '/ws') { socket.destroy(); return; }
    const conn = acceptUpgrade(req, socket);
    if (!conn) return;
    if (!online) { // "fatal" also stops copies of the game that were opened earlier from trying again
      send(conn, { type: 'error', message: 'Playing with friends is closed for now. Try practice!', fatal: true });
      conn.close();
      return;
    }
    conn.room = null;
    conn.seat = null;
    conn.lastActive = Date.now(); // when the player last did something; a browser answers pings by itself
    const reply = (msg) => send(conn, msg);
    const isIdle = () => (conn.room ? conn.room.isIdle(conn.lastActive)
      : Date.now() - conn.lastActive >= TIMERS.IDLE_NO_ROOM * timerScale);
    let tokens = 20; // simple rate limit: 20 messages, refilling 10 per second
    const everySecond = setInterval(() => {
      tokens = Math.min(20, tokens + 10);
      if (isIdle()) { reply({ type: 'idle' }); conn.close(); } // the game shows "You were away" and doesn't reconnect by itself
    }, 1000);
    const join = (room, seat) => {
      if (conn.room && conn.seat && (conn.room !== room || conn.seat !== seat)) conn.room.leave(conn.seat, conn);
      conn.room = room; conn.seat = seat;
      reply({ type: 'joined', code: room.code, token: seat.token });
      room.attach(seat, conn);
    };

    conn.on('message', (raw) => {
      if (--tokens < 0) { reply({ type: 'error', message: 'Slow down a little~' }); return; }
      let msg;
      try { msg = JSON.parse(raw); } catch { reply({ type: 'error', message: 'Bad message.' }); return; }
      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
      conn.lastActive = Date.now();
      if (msg.type === 'active') return; // a tap that changes nothing in the room
      if (msg.type === 'create') {
        const room = makeRoom();
        const { seat } = room.addHuman(cleanName(msg.name));
        log(`room ${room.code} created`);
        join(room, seat);
        return;
      }
      if (msg.type === 'join' || msg.type === 'resume') {
        const room = rooms.get(String(msg.code || '').toUpperCase().trim());
        if (!room) { reply({ type: 'error', message: msg.type === 'resume' ? 'That room has closed.' : 'No room with that code.', fatal: msg.type === 'resume' }); return; }
        if (msg.type === 'resume') {
          const seat = room.seatByToken(msg.token);
          if (!seat) { reply({ type: 'error', message: 'Your seat in that room is gone.', fatal: true }); return; }
          // Hosts may cut long connections, and the game reconnects by itself. That must not look like a tap.
          if (msg.idleMs > 0) conn.lastActive -= Math.min(Number(msg.idleMs), 3600000);
          join(room, seat);
          return;
        }
        const { seat, error } = room.addHuman(cleanName(msg.name));
        if (error) { reply({ type: 'error', message: error }); return; }
        for (const s of room.seats) if (s.conn) s.conn.lastActive = Date.now(); // a friend arrived: worth staying for
        join(room, seat);
        return;
      }
      if (msg.type === 'leave') {
        if (conn.room) conn.room.leave(conn.seat, conn);
        conn.room = null; conn.seat = null;
        return;
      }
      if (!conn.room) { reply({ type: 'error', message: 'Join a room first.' }); return; }
      try {
        const err = conn.room.handle(conn.seat, msg);
        if (err) reply({ type: 'error', message: err });
      } catch (e) {
        log(`room ${conn.room.code}: ${e.stack || e}`);
        reply({ type: 'error', message: 'Something went wrong on the server.' });
      }
    });

    // Heartbeat: ping every 15s; drop connections that stay silent for 40s.
    const beat = setInterval(() => {
      if (Date.now() - conn.lastSeen > 40000) conn.finish();
      else conn.ping();
    }, 15000);

    conn.on('close', () => {
      clearInterval(everySecond);
      clearInterval(beat);
      if (conn.room) conn.room.detach(conn.seat, conn);
    });
  });

  return new Promise((resolveStart) => {
    server.listen(port, host, () => {
      const actual = server.address().port;
      log(`Booster Pack Tamers running at http://localhost:${actual}`);
      resolveStart({ server, rooms, port: actual, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) });
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const started = startServer({
    port: Number(process.argv[2] || process.env.PORT || 5173),
    host: process.env.HOST || undefined,
    timerScale: Number(process.env.TIMER_SCALE || 1),
  });
  // Hosting platforms stop the app with SIGTERM when redeploying: close cleanly.
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, async () => { console.log(`${sig}: shutting down`); await (await started).close(); process.exit(0); });
  }
}
