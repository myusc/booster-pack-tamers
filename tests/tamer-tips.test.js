// The Tamer info cards on the Sparkle Cup poster.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TAMERS } from '../src/shared/data/tamers.js';
import { esc } from '../src/client/battle-text.js';
import { TAMER_TIPS, tamerTip } from '../src/client/tamer-tips.js';

const sprite = (id) => `<img alt="${id}">`;

test('every Tamer has advice for playing them and for beating them', () => {
  assert.deepEqual(Object.keys(TAMER_TIPS).sort(), TAMERS.map((t) => t.id).sort());
  for (const t of TAMERS) {
    const mine = tamerTip(t, { owner: 'Rin', mine: true, sprite });
    const theirs = tamerTip(t, { owner: '<b>', mine: false, sprite });
    for (const s of [t.name, t.passiveText, t.signature.name, t.signature.text, t.perk.name, t.perk.text]) assert.ok(mine.includes(esc(s)) && theirs.includes(esc(s)), `${t.id}: ${s}`);
    assert.ok(mine.includes('Rin (you)') && mine.includes('How to play') && mine.includes(esc(TAMER_TIPS[t.id].play)));
    assert.ok(!tamerTip(t, { owner: 'You', mine: true, sprite }).includes('(you)'));
    assert.ok(theirs.includes('&lt;b&gt;') && theirs.includes('How to beat') && theirs.includes(esc(TAMER_TIPS[t.id].beat)));
    assert.ok(!/undefined|null|NaN/.test(mine + theirs), t.id);
  }
});
