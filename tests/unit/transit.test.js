'use strict';
// A gate transit from end to end, with no page (js/flight and the folders it builds on):
// finishTransit() completes a jump at once and records what happened on the way. That the
// GUI pauses on that record at the far gate, or does not, is tests/unit/gui-gatepause.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

test('finishTransit completes the jump at once, and records the summary', () => {
  const g = part('flight');
  const r = g.run(`(() => { firstDay(newGame(424242)); const s1 = G.sys, d0 = G.day, gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1); jump(gate);
    const under = !!F.transit; finishTransit();
    return { s1, d0, day: G.day, to: gate.links[0], under, sum: F.lastTransit, done: !F.transit && G.sys === gate.links[0] && G.sys !== s1 }; })()`);
  assert.equal(r.under, true, 'the jump began a transit');
  assert.equal(r.done, true, 'finishTransit completes the jump at once');
  assert.equal(r.sum.from, r.s1); assert.equal(r.sum.to, r.to);
  for (const k of ['days', 'day', 'paid', 'eaten', 'food']) assert.ok(Number.isFinite(r.sum[k]), k);
  assert.ok(r.sum.days > 0 && Math.abs(r.day - r.d0 - r.sum.days) < 1e-9, `the calendar moved on by the ${r.sum.days} days in the gate`);
  assert.equal(r.sum.day, r.day, 'the summary gives the day of arrival');
  assert.ok(Array.isArray(r.sum.news));
});
