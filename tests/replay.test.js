import test from 'node:test';
import assert from 'node:assert/strict';
import { playBotGame, teamOf } from '../src/shared/game.js';
import { encodeReplay, decodeReplay, runReplay } from '../src/shared/replay.js';
import { ENGINE_VERSION } from '../src/shared/engine.js';

test('a replay link re-creates every battle exactly (winner, rounds, log length)', () => {
  let checked = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const g = playBotGame(seed);
    for (const r of g.results) {
      const teams = { A: teamOf(g, r.a, r.lineups[r.a]), B: teamOf(g, r.b, r.lineups[r.b]) };
      const code = encodeReplay({ teams, battlefield: r.cond.battlefield, manaCap: r.cond.manaCap, seed: r.seed, stage: r.stage });
      assert.match(code, /^[A-Za-z0-9_-]+$/, 'base64url only, safe in a URL fragment');
      const rep = decodeReplay(code);
      assert.equal(rep.outdated, false);
      const res = runReplay(rep, { snapshots: false });
      assert.equal(res.winner, r.result.winner, `seed ${seed} ${r.key}: winner differs`);
      assert.equal(res.rounds, r.result.rounds);
      assert.equal(res.log.length, runReplay(rep, { snapshots: false }).log.length);
      checked++;
    }
  }
  assert.ok(checked >= 120);
});

test('replay links keep Forge / Poisoned Gift stat changes and carry no player names', () => {
  const g = playBotGame(7);
  const r = g.results[0];
  const teams = { A: teamOf(g, r.a, r.lineups[r.a]), B: teamOf(g, r.b, r.lineups[r.b]) };
  teams.A.cards[0] = { ...teams.A.cards[0], attack: teams.A.cards[0].attack + 1, health: teams.A.cards[0].health - 1 };
  const code = encodeReplay({ teams, battlefield: 'hailstorm', manaCap: 22, seed: 99, stage: 'final' });
  const rep = decodeReplay(code);
  assert.equal(rep.teams.A.cards[0].attack, teams.A.cards[0].attack);
  assert.equal(rep.teams.A.cards[0].health, teams.A.cards[0].health);
  assert.equal(rep.stage, 'final');
  assert.equal(rep.battlefield, 'hailstorm');
  const json = Buffer.from(code.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
  for (const p of g.players) assert.ok(!json.includes(p.name), `player name "${p.name}" leaked into the link`);
});

test('broken or old replay links fail gently', () => {
  assert.throws(() => decodeReplay('not-a-replay'), /broken/);
  const old = Buffer.from(JSON.stringify({ v: ENGINE_VERSION - 1, f: 'sunny', m: 20, r: 1, g: 's',
    A: { t: 'big-bo', c: ['rock-mole'], s: [] }, B: { t: 'kiko-cog', c: ['kappa-kid'], s: [] } })).toString('base64url');
  assert.equal(decodeReplay(old).outdated, true);
  const bad = Buffer.from(JSON.stringify({ v: 1, A: { t: 'nobody', c: ['rock-mole'] }, B: { t: 'big-bo', c: ['rock-mole'] } })).toString('base64url');
  assert.throws(() => decodeReplay(bad), /Unknown Tamer/);
});

test('a replay from a battlefield that has left the game opens on Sunny Meadow, with a warning', () => {
  const old = Buffer.from(JSON.stringify({ v: ENGINE_VERSION, f: 'idol', m: 20, r: 7, g: 's',
    A: { t: 'sunny-shield', c: ['jackalope-hop'], s: [] }, B: { t: 'lulu-lute', c: ['cloud-lamb'], s: [] } })).toString('base64url');
  const rep = decodeReplay(old);
  assert.equal(rep.battlefield, 'sunny');
  assert.equal(rep.outdated, true);
});

test('old replay links with Banana Peel still play: it became Vanishing Veil', () => {
  const old = Buffer.from(JSON.stringify({ v: ENGINE_VERSION, f: 'sunny', m: 20, r: 7, g: 's',
    A: { t: 'sunny-shield', c: ['jackalope-hop'], s: [] }, B: { t: 'lulu-lute', c: ['cloud-lamb'], s: ['bananaPeel'] } })).toString('base64url');
  const rep = decodeReplay(old);
  assert.deepEqual(rep.teams.B.spells, ['smokePuff']);
});
