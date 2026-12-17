'use strict';
// Market pricing invariants, checked for every good at a station. Trading as a captain does it
// is told as stories in tests/stories/markets.feature and outfitting.feature.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

function docked(seed = 3) { const g = load(); g.run(`startNew(${seed})`); return g; }

test('buying raises price, selling lowers it, and no same-station arbitrage', () => {
  const g = docked();
  const r = g.run(`(() => { const l = PORT.loc, out = [];
    for (const k of goodsAt(l)) {
      const b0 = priceOf(l, k); market(l).s[k] -= 30; const b1 = priceOf(l, k); market(l).s[k] += 60; const b2 = priceOf(l, k); market(l).s[k] -= 30;
      if (!(b1 >= b0 && b2 <= b0)) out.push(k + ' price not monotonic ' + [b0, b1, b2]);
      if (sellPrice(l, k) >= priceOf(l, k) && priceOf(l, k) > 2) out.push(k + ' sell >= buy');
      if (!(priceOf(l, k) > 0)) out.push(k + ' non-positive price');
    } return out; })()`);
  assert.deepEqual(r, []);
});
