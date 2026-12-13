// Tamers you've won the Sparkle Cup with, saved on the device.
import test from 'node:test';
import assert from 'node:assert/strict';

let data = {}; let blocked = false;
globalThis.localStorage = {
  getItem: (k) => { if (blocked) throw new Error('blocked'); return data[k] ?? null; },
  setItem: (k, v) => { if (blocked) throw new Error('blocked'); data[k] = String(v); },
  removeItem: (k) => { if (blocked) throw new Error('blocked'); delete data[k]; },
};
const { wonTamers, recordWin, bossBeaten, beatBoss, resetProgress } = await import('../src/client/trophies.js');
const KEY = 'tamers.champions';

test('a win is saved once per Tamer', () => {
  data = {};
  assert.equal(wonTamers().size, 0);
  assert.equal(recordWin('lulu-lute'), true);
  assert.equal(recordWin('lulu-lute'), false);
  assert.equal(recordWin('big-bo'), true);
  assert.deepEqual(JSON.parse(data[KEY]), ['lulu-lute', 'big-bo']);
});

test('unknown Tamers and broken data count as nothing', () => {
  data = {};
  for (const id of ['nobody', undefined, 'toString']) assert.equal(recordWin(id), false);
  for (const bad of ['{oops', '"lulu-lute"', '5', 'null', '{"a":1}']) { data[KEY] = bad; assert.equal(wonTamers().size, 0, bad); }
  data[KEY] = '["nobody", 3, null, "kiko-cog", "kiko-cog", "__proto__"]';
  assert.deepEqual([...wonTamers()], ['kiko-cog']);
});

test('with storage blocked, a win is remembered until the page closes', () => {
  data = {}; blocked = true;
  assert.equal(recordWin('mimi-moon'), true);
  assert.equal(recordWin('mimi-moon'), false);
  assert.ok(wonTamers().has('mimi-moon'));
  blocked = false;
  recordWin('rory-roar');
  assert.deepEqual(JSON.parse(data[KEY]).sort(), ['mimi-moon', 'rory-roar']);
});

test('beating Pako is saved once, and remembered when storage is blocked', () => {
  data = {}; blocked = false;
  assert.equal(bossBeaten(), false);
  data['tamers.boss'] = 'nonsense';
  assert.equal(bossBeaten(), false);
  assert.equal(beatBoss(), true);
  assert.equal(beatBoss(), false);
  assert.ok(bossBeaten());
  data = {}; blocked = true;
  assert.equal(beatBoss(), true);
  assert.ok(bossBeaten());
  blocked = false;
});

test('a reset locks everything again and leaves the settings alone', () => {
  data = { 'tamers.name': 'Rin', 'tamers.speed': '2' }; blocked = false;
  recordWin('kiko-cog'); beatBoss();
  resetProgress();
  assert.equal(wonTamers().size, 0);
  assert.equal(bossBeaten(), false);
  assert.deepEqual(data, { 'tamers.name': 'Rin', 'tamers.speed': '2' });
  blocked = true;
  recordWin('kiko-cog'); beatBoss();      // remembered only in memory
  resetProgress();
  assert.equal(wonTamers().size, 0);
  assert.equal(bossBeaten(), false);
  blocked = false;
  assert.equal(recordWin('kiko-cog'), true);
});
