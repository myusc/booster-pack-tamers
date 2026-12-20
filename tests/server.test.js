import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { startServer, cleanName } from '../server/index.js';
import { botLineupFor } from '../src/shared/game.js';
import { simulate } from '../src/shared/engine.js';
import { TAMERS_BY_ID } from '../src/shared/data/tamers.js';
import { TIMERS } from '../src/shared/tuning.js';

function fakeClock() {
  let t = 0; let id = 0;
  const timers = new Map();
  return {
    now: () => t,
    setTimeout: (fn, ms) => { timers.set(++id, { at: t + ms, fn }); return id; },
    clearTimeout: (k) => timers.delete(k),
    advance(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        timers.delete(next[0]);
        t = next[1].at;
        next[1].fn();
      }
      t = end;
    },
  };
}

const conn = () => ({ open: true, msgs: [] });
function makeRoom(humans = 2, seed = 11) {
  const clock = fakeClock();
  const room = new Room({ code: 'TEST', clock, seed, send: (c, m) => c?.msgs.push(m) });
  const seats = [];
  for (let k = 0; k < humans; k++) {
    const { seat } = room.addHuman(`P${k}`);
    seat.c = conn();
    room.attach(seat, seat.c);
    seats.push(seat);
  }
  return { room, clock, seats };
}
function start(room, seats) {
  for (const s of seats.slice(1)) room.handle(s, { type: 'ready', ready: true });
  assert.equal(room.handle(seats[0], { type: 'start' }), undefined);
}

function act(room, seat) {
  const i = room.seats.indexOf(seat);
  const v = room.viewFor(i);
  if (!v.pending[i]) return null;
  switch (v.phase) {
    case 'TAMER_PICK': return room.handle(seat, { type: 'pickTamer', index: 0 });
    case 'BRACKET': case 'SEMI_BATTLE': case 'FINAL_BATTLE': return room.handle(seat, { type: 'continue' });
    case 'DRAFT': return room.handle(seat, { type: 'draftPick', choice: { index: 0 } });
    case 'AFTER_DRAFT': return room.handle(seat, { type: 'afterPerk', decision: { done: true } });
    case 'SEMI_LINEUP': case 'FINAL_LINEUP':
      return room.handle(seat, { type: 'submitLineup', lineup: botLineupFor(room.game, i, room.game.conditions[room.matchKeyOf(i)]) });
    case 'SPOILS': return room.handle(seat, { type: 'takeSpoils', index: 0 });
    default: return null;
  }
}

test('lobby: host-only start, ready checks, full room, late joins, host handover', () => {
  const { room, seats } = makeRoom(2);
  assert.match(room.handle(seats[1], { type: 'start' }), /host/);
  assert.match(room.handle(seats[0], { type: 'start' }), /ready/);
  room.addHuman('C'); room.addHuman('D');
  assert.match(room.addHuman('E').error, /full/);
  assert.equal(room.addHuman.call(room, 'x').error, 'That room is full.');
  room.leave(seats[0], seats[0].c); // host leaves the lobby
  assert.equal(room.seats.length, 3);
  assert.equal(room.seats[room.host].name, 'P1');
  assert.equal(cleanName('  <b>Mochi</b>\u0007  '), 'bMochi/b');
  assert.equal(cleanName(''), 'Tamer');
  const { room: r2, seats: s2 } = makeRoom(1);
  start(r2, s2);
  assert.match(r2.addHuman('late').error, /started/);
});

test('lobby: a dropped connection keeps the seat for a while', () => {
  const { room, clock, seats: [host, guest] } = makeRoom(2);
  room.handle(guest, { type: 'ready', ready: true });

  // The guest drops: shown as offline, and the host can't start without them.
  room.detach(guest, guest.c);
  assert.equal(room.viewFor(0).seats[1].connected, false);
  assert.match(room.handle(host, { type: 'start' }), /P1/);
  clock.advance(TIMERS.LOBBY_SEAT - 1000);
  assert.equal(room.seatByToken(guest.token), guest);
  guest.c = conn(); room.attach(guest, guest.c);
  clock.advance(TIMERS.LOBBY_SEAT * 2);                 // back in time: the old timer does nothing
  assert.equal(room.seats.length, 2);
  assert.equal(guest.ready, true);

  // The host drops and comes back as the host.
  room.detach(host, host.c);
  clock.advance(5000);
  host.c = conn(); room.attach(host, host.c);
  assert.equal(room.seats[room.host], host);

  // The host doesn't come back: the seat is freed and the guest takes over.
  room.detach(host, host.c);
  clock.advance(TIMERS.LOBBY_SEAT + 1);
  assert.equal(room.seatByToken(host.token), null);
  assert.deepEqual(room.seats, [guest]);
  assert.equal(room.seats[room.host], guest);
  assert.equal(guest.c.msgs.at(-1).view.host, guest.c.msgs.at(-1).view.you);
  assert.equal(room.handle(guest, { type: 'start' }), undefined);
});

test('lobby: the host hand-over skips players who are offline', () => {
  const { room, seats: [host, b, c] } = makeRoom(3);
  room.detach(b, b.c);
  room.leave(host, host.c);
  assert.deepEqual(room.seats, [b, c]);
  assert.equal(room.seats[room.host], c);
});

test('lobby: a host who steps away alone keeps the seat, also when a friend joins first', () => {
  const { room, clock, seats: [host] } = makeRoom(1);
  let empty = 0; room.onEmpty = () => { empty++; };
  room.detach(host, host.c);
  assert.equal(empty, 1);                                // the server still closes the room later
  clock.advance(TIMERS.LOBBY_SEAT * 3);
  assert.equal(room.seatByToken(host.token), host);
  const { seat: friend } = room.addHuman('Friend');
  friend.c = conn(); room.attach(friend, friend.c);
  clock.advance(TIMERS.LOBBY_SEAT - 1000);               // the host gets a fresh minute from here
  assert.equal(room.seats[room.host], host);
  clock.advance(2000);
  assert.deepEqual(room.seats, [friend]);
  assert.equal(room.host, 0);
});

test('a full online game with 2 humans and 2 bots', () => {
  const { room, seats } = makeRoom(2);
  start(room, seats);
  assert.equal(room.seats.filter((s) => !s.human).length, 2);
  let guard = 0;
  while (room.phase !== 'DONE' && guard++ < 200) {
    for (const s of seats) {
      const err = act(room, s);
      assert.ok(!err, `${room.phase}: ${err}`);
    }
  }
  assert.equal(room.phase, 'DONE');
  assert.equal(room.game.results.length, 3);
  assert.ok([0, 1, 2, 3].includes(room.game.bracket.champion));
  assert.equal(room.game.spoils.length, 2);
  // Every human got state updates and news.
  assert.ok(seats[0].c.msgs.some((m) => m.type === 'state' && m.view.phase === 'DONE'));
  // Rematch goes back to the lobby with the humans only.
  assert.match(room.handle(seats[1], { type: 'rematch' }), /host/);
  room.handle(seats[0], { type: 'rematch' });
  assert.equal(room.phase, 'LOBBY');
  assert.equal(room.seats.length, 2);
});

test('timers: a human who never acts gets the default choices and the game still ends', () => {
  const { room, clock, seats } = makeRoom(1);
  start(room, seats);
  clock.advance(60 * 60 * 1000);
  assert.equal(room.phase, 'DONE');
  assert.equal(room.game.draft.picks[0].length >= 6, true);
});

test('online: 4 different Tamers, also when nobody picks in time', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { room, seats, clock } = makeRoom(4, seed);
    start(room, seats);
    if (seed % 2) act(room, seats[0]);          // one picks, or nobody does: the timer picks for the rest
    clock.advance(TIMERS.TAMER + 1000);
    const ids = room.game.players.map((p) => p.tamer?.id);
    assert.ok(ids.every(Boolean), `seed ${seed}`);
    assert.equal(new Set(ids).size, 4, `seed ${seed}: ${ids}`);
  }
});

test('battle records let the client replay the same battle', () => {
  const { room, clock, seats } = makeRoom(1);
  start(room, seats);
  clock.advance(60 * 60 * 1000);
  for (const r of room.viewFor(0).results) {
    const team = (t) => ({ name: t.name, tamer: TAMERS_BY_ID[t.tamerId], cards: t.cards, spells: t.spells });
    const res = simulate(team(r.teams.A), team(r.teams.B), { seed: r.seed, battlefield: r.cond.battlefield, snapshots: true });
    assert.equal(res.winner === 'A' ? r.a : r.b, r.winnerId);
    assert.equal(res.rounds, r.rounds);
  }
});

test('hidden information never reaches other players', () => {
  const { room, seats } = makeRoom(2);
  start(room, seats);
  // Tamer pick: others' choices and hands are hidden.
  act(room, seats[1]);
  let v = room.viewFor(0);
  assert.equal(v.players[1].tamerId, null);
  assert.equal(v.players[1].picked, true);
  assert.equal(v.players[1].dealt, undefined);
  while (room.phase !== 'DRAFT') { act(room, seats[0]); act(room, seats[1]); }
  // Draft: only my own pack and picks.
  act(room, seats[0]); act(room, seats[1]);
  v = room.viewFor(0);
  const text = JSON.stringify(v);
  for (const k of [1, 2, 3]) {
    for (const c of room.game.draft.packs[k]) assert.ok(!text.includes(`"${c.iid}"`), 'another pack leaked');
    for (const c of room.game.draft.picks[k]) assert.ok(!text.includes(`"${c.iid}"`), 'another pool leaked');
  }
  // Lineups: a submitted lineup is not in anyone else's view before the battle.
  while (room.phase !== 'SEMI_LINEUP') { act(room, seats[0]); act(room, seats[1]); }
  act(room, seats[1]);
  const theirs = room.lineups[1].monsters;
  assert.ok(theirs.every((iid) => !JSON.stringify(room.viewFor(0)).includes(`"${iid}"`)));
  // Spoils offers only ever go to the winner who is choosing (bots choose instantly).
  let guard = 0;
  while (room.phase !== 'DONE' && guard++ < 50) {
    for (const k of [0, 1]) {
      const view = room.viewFor(k);
      assert.equal(!!view.spoilsOffer, room.phase === 'SPOILS' && room.pending.has(k));
    }
    act(room, seats[0]); act(room, seats[1]);
  }
  assert.equal(room.phase, 'DONE');
});

test('reconnect: a bot takes over after 30s, and the player gets the seat back', () => {
  const { room, clock, seats } = makeRoom(2);
  start(room, seats);
  while (room.phase !== 'DRAFT') { act(room, seats[0]); act(room, seats[1]); }
  room.detach(seats[1], seats[1].c);
  act(room, seats[0]);
  assert.equal(room.game.draft.pickNo, 0, 'waits for the disconnected player');
  clock.advance(TIMERS.BOT_TAKEOVER - 1);
  assert.equal(room.seats[1].botControl, false);
  clock.advance(1);
  assert.equal(room.seats[1].botControl, true);
  assert.equal(room.game.draft.pickNo, 1, 'the bot picked for them');
  act(room, seats[0]); // bot-controlled seat picks at once
  assert.equal(room.game.draft.pickNo, 2);
  const again = room.seatByToken(seats[1].token);
  assert.equal(again, seats[1]);
  const c2 = conn();
  room.attach(again, c2);
  assert.equal(again.botControl, false);
  assert.equal(c2.msgs.at(-1).view.you, 1);
  assert.ok(c2.msgs.at(-1).view.draft.myPicks.length === 2);
});

test('bad messages are rejected and change nothing', () => {
  const { room, seats } = makeRoom(1);
  start(room, seats);
  assert.ok(room.handle(seats[0], { type: 'pickTamer', index: 7 }));
  assert.ok(room.handle(seats[0], { type: 'pickTamer', index: '0' }));
  act(room, seats[0]); act(room, seats[0]); // tamer, bracket
  const before = JSON.stringify(room.game.draft.packs);
  assert.ok(room.handle(seats[0], { type: 'draftPick', choice: { index: 9 } }));
  assert.ok(room.handle(seats[0], { type: 'draftPick', choice: { index: -1 } }));
  assert.ok(room.handle(seats[0], { type: 'draftPick', choice: { index: 0, encoreIndex: 0 } }));
  assert.ok(room.handle(seats[0], { type: 'draftPick', choice: null }));
  const perk = room.game.players[0].tamer.perk.id;
  if (perk !== 'tinker') assert.ok(room.handle(seats[0], { type: 'perkNow', perk: 'tinker' }));
  assert.equal(JSON.stringify(room.game.draft.packs), before);
  assert.ok(room.handle(seats[0], { type: 'takeSpoils', index: 0 }));
  assert.ok(room.handle(seats[0], { type: 'nonsense' }));
  while (room.phase !== 'SEMI_LINEUP') act(room, seats[0]);
  const err = room.handle(seats[0], { type: 'submitLineup', lineup: { monsters: [room.game.draft.picks[1][0].iid], spells: [] } });
  assert.match(err, /own/);
  assert.match(room.handle(seats[0], { type: 'submitLineup', lineup: { monsters: [], spells: ['__proto__'] } }), /spell|monster/i);
  assert.equal(room.pending.has(0), true);
});

test('idle: only the lobby and the results page have a limit, and a new phase starts it again', () => {
  const { room, clock, seats } = makeRoom(1);
  clock.advance(TIMERS.IDLE_LOBBY - 1);
  assert.equal(room.isIdle(0), false);
  clock.advance(1);
  assert.equal(room.isIdle(0), true);
  assert.equal(room.isIdle(clock.now() - 1000), false);  // someone who just tapped stays
  start(room, seats);
  while (room.phase !== 'DONE') { assert.equal(room.isIdle(0), false); clock.advance(1000); }
  assert.equal(room.isIdle(0), false);                   // the final's watching time doesn't count
  clock.advance(TIMERS.IDLE_DONE);
  assert.equal(room.isIdle(0), true);
  room.handle(seats[0], { type: 'rematch' });
  assert.equal(room.phase, 'LOBBY');
  assert.equal(room.isIdle(0), false);
});

test('idle over WebSocket: the server hangs up, taps keep you in, and reconnecting by itself is no tap', async () => {
  const scale = 0.01;                                    // lobby limit 3s, no room 0.6s; checked every second
  const srv = await startServer({ port: 0, online: true, timerScale: scale, log: () => {} });
  const open = (first) => new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:${srv.port}/ws`);
    const c = { ws, msgs: [], t: Date.now() };
    c.closed = new Promise((r) => { ws.onclose = () => r(Date.now() - c.t); });
    ws.onmessage = (e) => { const m = JSON.parse(e.data); c.msgs.push(m); if (m.type === 'joined' || m.type === 'error') resolve(c); };
    ws.onopen = () => ws.send(JSON.stringify(first));
  });
  const idle = (c) => c.msgs.at(-1).type === 'idle';
  try {
    const [quiet, tapper, lost] = await Promise.all([open({ type: 'create', name: 'Ann' }), open({ type: 'create', name: 'Ben' }), open({ type: 'join', code: 'NOPEX', name: 'Cat' })]);
    const taps = setInterval(() => tapper.ws.send('{"type":"active"}'), 500);
    assert.ok(await lost.closed < 2900);                 // not in a room: much sooner
    assert.ok(idle(lost));
    assert.ok(await quiet.closed >= 2900);
    assert.ok(idle(quiet));
    const { code, token } = quiet.msgs.find((m) => m.type === 'joined');
    const auto = await open({ type: 'resume', code, token, idleMs: 5000 });
    assert.ok(await auto.closed < 2500);                 // still away: hung up at the next check
    assert.ok(idle(auto));
    const back = await open({ type: 'resume', code, token, idleMs: 0 }); // pressed Reconnect: the seat is still there
    assert.equal(back.msgs[0].type, 'joined');
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(back.ws.readyState, WebSocket.OPEN);
    assert.equal(tapper.ws.readyState, WebSocket.OPEN);
    clearInterval(taps);
  } finally { await srv.close(); }
});

test('with online play off, the server turns players away at once and still serves the game', async () => {
  const srv = await startServer({ port: 0, online: false, log: () => {} });
  try {
    const msgs = [];
    await new Promise((resolve) => {
      const ws = new WebSocket(`ws://localhost:${srv.port}/ws`);
      ws.onopen = () => ws.send(JSON.stringify({ type: 'create', name: 'Ann' }));
      ws.onmessage = (e) => msgs.push(JSON.parse(e.data));
      ws.onclose = resolve;
    });
    assert.equal(msgs.length, 1);
    assert.equal(msgs[0].type, 'error');
    assert.equal(msgs[0].fatal, true);
    assert.equal(srv.rooms.size, 0);
    assert.equal((await fetch(`http://localhost:${srv.port}/`)).status, 200);
  } finally { await srv.close(); }
});

test('over WebSocket: a reloaded tab resumes its lobby seat, Leave gives it up', async () => {
  const srv = await startServer({ port: 0, online: true, log: () => {} });
  // Opens a connection, sends one message, and waits for the first reply of one of these types.
  const ask = (msg, types) => new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${srv.port}/ws`);
    const t = setTimeout(() => reject(new Error('timeout')), 5000);
    ws.onopen = () => ws.send(JSON.stringify(msg));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (types.includes(m.type)) { clearTimeout(t); resolve({ ws, m }); } };
  });
  const shut = (ws) => new Promise((resolve) => { ws.onclose = resolve; ws.close(); });
  try {
    const a = await ask({ type: 'create', name: 'Ann' }, ['joined']);
    const session = { code: a.m.code, token: a.m.token };
    await shut(a.ws);
    const b = await ask({ type: 'resume', ...session }, ['state', 'error']);
    assert.equal(b.m.type, 'state');
    assert.equal(b.m.view.seats[b.m.view.you].name, 'Ann');
    assert.equal(b.m.view.host, b.m.view.you);
    b.ws.send(JSON.stringify({ type: 'leave' }));
    await shut(b.ws);
    const c = await ask({ type: 'resume', ...session }, ['state', 'error']);
    assert.equal(c.m.type, 'error');
    assert.equal(c.m.fatal, true);
    await shut(c.ws);
  } finally { await srv.close(); }
});

test('end to end over WebSocket: create, join, start, and timers finish the game', async () => {
  const srv = await startServer({ port: 0, online: true, timerScale: 0.002, log: () => {} });
  const url = `ws://localhost:${srv.port}/ws`;
  const client = () => new Promise((resolve) => {
    const ws = new WebSocket(url);
    const c = { ws, msgs: [], waiters: [] };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      c.msgs.push(m);
      c.waiters = c.waiters.filter((w) => !w(m));
    };
    c.send = (m) => ws.send(JSON.stringify(m));
    c.until = (pred, ms = 5000) => new Promise((res, rej) => {
      const hit = c.msgs.find(pred);
      if (hit) { res(hit); return; }
      const t = setTimeout(() => rej(new Error('timeout waiting for message')), ms);
      c.waiters.push((m) => { if (pred(m)) { clearTimeout(t); res(m); return true; } return false; });
    });
    ws.onopen = () => resolve(c);
  });
  try {
    const a = await client();
    a.send({ type: 'create', name: 'Ann' });
    const { code } = await a.until((m) => m.type === 'joined');
    const b = await client();
    b.send({ type: 'join', code: code.toLowerCase(), name: 'Ben' });
    await b.until((m) => m.type === 'joined');
    b.send({ type: 'ready', ready: true });
    await a.until((m) => m.type === 'state' && m.view.seats[1]?.ready);
    a.send({ type: 'start' });
    const done = await b.until((m) => m.type === 'state' && m.view.phase === 'DONE', 15000);
    assert.equal(done.view.results.length, 3);
    // HTTP: the client is served, server code is not.
    assert.equal((await fetch(`http://localhost:${srv.port}/`)).status, 200);
    assert.equal((await fetch(`http://localhost:${srv.port}/src/shared/engine.js`)).status, 200);
    assert.equal((await fetch(`http://localhost:${srv.port}/server/room.js`)).status, 404);
    const voice = await fetch(`http://localhost:${srv.port}/src/voices/pako.mp3?v=1`);
    assert.equal(voice.status, 200);
    assert.equal(voice.headers.get('content-type'), 'audio/mpeg');
    assert.match(voice.headers.get('cache-control'), /max-age/);
    assert.equal((await fetch(`http://localhost:${srv.port}/replay.html`)).status, 200);
    assert.equal((await fetch(`http://localhost:${srv.port}/SPEC.md`)).status, 404);
    assert.equal((await fetch(`http://localhost:${srv.port}/howto.html`)).status, 200);
    assert.equal((await fetch(`http://localhost:${srv.port}/about.html`)).status, 200);
    const mf = await fetch(`http://localhost:${srv.port}/manifest.webmanifest`);
    assert.match(mf.headers.get('content-type'), /manifest\+json/);
    assert.equal((await mf.json()).display, 'fullscreen');
    assert.equal((await fetch(`http://localhost:${srv.port}/icons/apple-touch-icon.png`)).headers.get('content-type'), 'image/png');
    const lan = await (await fetch(`http://localhost:${srv.port}/lan`)).json();
    assert.ok(Array.isArray(lan.urls));
    const proxied = await (await fetch(`http://localhost:${srv.port}/lan`, { headers: { 'X-Forwarded-For': '1.2.3.4' } })).json();
    assert.deepEqual(proxied.urls, []);
    assert.deepEqual(await (await fetch(`http://localhost:${srv.port}/healthz`)).json(), { ok: true, rooms: 1 });
    assert.equal((await fetch(`http://localhost:${srv.port}/..%2fpackage.json`)).status, 404);
    // A bad resume token is refused.
    const c = await client();
    c.send({ type: 'resume', code, token: 'nope' });
    assert.match((await c.until((m) => m.type === 'error')).message, /seat/);
    for (const x of [a, b, c]) x.ws.close();
  } finally {
    await srv.close();
  }
});
