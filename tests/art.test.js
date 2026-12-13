import test from 'node:test';
import assert from 'node:assert/strict';
import { headTop, rasterize, turned, SPRITE_IDS, ICONS } from '../src/shared/art/index.js';
import { CARDS } from '../src/shared/data/cards.js';
import { TAMERS } from '../src/shared/data/tamers.js';
import { MOVES } from '../src/client/battle-lines.js';
import { shadeMap, outlineMap } from '../src/shared/art/pixel.js';

test('every card and Tamer has a sprite (48 + 12)', () => {
  for (const c of CARDS) assert.ok(rasterize(c.id), `missing sprite for ${c.id}`);
  for (const t of TAMERS) assert.ok(rasterize(t.id), `missing sprite for ${t.id}`);
  assert.equal(SPRITE_IDS.length, 60);
});

test('sprites use only palette keys they define, fill a fair share, and stay mostly symmetric-safe', () => {
  for (const id of [...SPRITE_IDS, ...Object.keys(ICONS)]) {
    const s = rasterize(id);
    assert.equal(s.grid.length, s.h);
    let filled = 0;
    for (const row of s.grid) for (const k of row) {
      if (k == null) continue;
      filled++;
      assert.ok(s.pal[k], `${id}: key "${k}" has no colour`);
    }
    if (s.kind !== 'icon') assert.ok(filled > s.w * s.h * 0.25, `${id} looks too empty (${filled} px)`);
    shadeMap(s.grid); outlineMap(s.grid);
  }
});

test('only legendary monsters carry sparkle stars', () => {
  const plus = (g, x, y) => g[y]?.[x] === 'p' && g[y - 1]?.[x] === 'p' && g[y + 1]?.[x] === 'p' && g[y][x - 1] === 'p' && g[y][x + 1] === 'p';
  for (const c of CARDS) {
    const g = rasterize(c.id).grid;
    const has = g.some((row, y) => row.some((_, x) => plus(g, x, y)));
    assert.equal(has, c.rarity === 'legendary', `${c.id} (${c.rarity}) ${has ? 'has' : 'lacks'} sparkles`);
  }
});

test('every beast also has turned art for battles, the same size as its front art', () => {
  for (const { id } of CARDS) {
    const front = rasterize(id); const s = rasterize(turned(id));
    assert.ok(s, `missing turned art for ${id}`);
    assert.deepEqual([s.w, s.h, s.kind], [front.w, front.h, front.kind], id);
    assert.equal(s.grid.length, s.h, id);
    let filled = 0;
    for (const row of s.grid) {
      assert.equal(row.length, s.w, id);
      for (const k of row) if (k != null) { filled++; assert.ok(s.pal[k], `${id}: key "${k}" has no colour`); }
    }
    assert.ok(filled > s.w * s.h * 0.2, `${id} looks too empty (${filled} px)`);
    assert.notDeepEqual(s.grid, front.grid, `${id} is the front view`);
  }
  assert.equal(rasterize(turned('pako')), null);
});

test('health bars know where each beast\'s head starts', () => {
  for (const { id } of CARDS) {
    const { grid } = rasterize(turned(id)); const top = headTop(id) * 32;
    assert.ok(Number.isInteger(top) && top >= 0 && top < 16, `${id}: ${top}`);
    const body = (row) => row.filter((k) => k != null && k !== 'p' && k !== 'z').length;
    assert.ok(body(grid[top]) >= 2, id);
    for (const row of grid.slice(0, top)) assert.ok(body(row) < 2, `${id} reaches higher than its health bar`);
  }
});

test('every beast has a named attack for the battle text line', () => {
  for (const c of CARDS) assert.ok(MOVES[c.id], `no attack name for ${c.id}`);
  assert.equal(new Set(Object.values(MOVES)).size, CARDS.length, 'attack names repeat');
});
