'use strict';
// Market pricing invariants, checked for every good at a station, with no page. Prices are
// js/society's, but a market keeps its stocks in a career's books, and those are opened by
// newGame() in js/flight, so that is the part loaded. Trading as a captain does it is told as
// stories in tests/stories/markets.feature and outfitting.feature.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

test('buying raises price, selling lowers it, and no same-station arbitrage', () => {
  const g = part('flight');
  const r = g.run(`(() => { const l = newGame(3), out = []; // the station a career starts at
    for (const k of goodsAt(l)) {
      const b0 = priceOf(l, k); market(l).s[k] -= 30; const b1 = priceOf(l, k); market(l).s[k] += 60; const b2 = priceOf(l, k); market(l).s[k] -= 30;
      if (!(b1 >= b0 && b2 <= b0)) out.push(k + ' price not monotonic ' + [b0, b1, b2]);
      if (sellPrice(l, k) >= priceOf(l, k) && priceOf(l, k) > 2) out.push(k + ' sell >= buy');
      if (!(priceOf(l, k) > 0)) out.push(k + ' non-positive price');
    } return { out, goods: goodsAt(l).length, station: l.stype }; })()`);
  assert.ok(r.goods >= 8, `only ${r.goods} goods at the ${r.station}`);
  assert.deepEqual(r.out, []);
});
