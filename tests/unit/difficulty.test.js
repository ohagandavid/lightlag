'use strict';
// What Easy, Medium, and Hard change, with no page (js/port and the folders it builds on, which
// is the whole game but its drawing and its GUI): damage taken, raiders met, the insurance
// deductible, and what a market pays. The difficulty button in the menu, and the setting the
// browser remembers, are tests/unit/gui-difficulty.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

// A new career, docked at the capital.
function game() { const g = part('port'); g.run('beginCareer(21)'); return g; }

test('difficulty defaults to medium, and medium is the original balance', () => {
  const g = game();
  assert.equal(g.run('difficulty'), 'medium');
  assert.deepEqual(g.run('diff()'), { name: 'Medium', dmgTaken: 1, raiders: 1, deductible: 0.12, sellRatio: 0.9 });
  const r = g.run(`(() => { const l = PORT.loc, gd = goodsAt(l)[0];
    const sell = sellPrice(l, gd), orig = Math.max(1, Math.round(priceOf(l, gd) * 0.9));
    PORT.castOff(); F.ents = []; G.p.armor = null; G.p.shield = null; syncP(); P.shield = 0; const a0 = P.armor;
    damage(P, 10, { sm: 1, am: 1 }, null);
    return { sell, orig, lost: a0 - P.armor, cost: deathCost(), orig2: Math.round(HULL[G.p.hull].price * 0.12) }; })()`);
  assert.equal(r.sell, r.orig); assert.equal(r.lost, 10); assert.equal(r.cost, r.orig2);
});

test('only easy, medium, and hard are levels', () => {
  const g = part('port');
  assert.deepEqual(g.run('Object.keys(DIFFICULTY)'), ['easy', 'medium', 'hard']);
  for (const v of ['easy', 'medium', 'hard']) assert.equal(g.run(`validDiff(${JSON.stringify(v)})`), true, v);
  for (const v of ['', 'nightmare', 'constructor', 'toString', 'MEDIUM', null]) assert.equal(g.run(`validDiff(${JSON.stringify(v)})`), false, String(v));
});

test('easy and hard move each lever the right way', () => {
  const g = game();
  // the market's lever is read off the dearest good, where rounding to whole credits cannot hide it
  const at = lvl => g.run(`(() => { difficulty = '${lvl}'; const l = locById(G.p.lastDock), gd = goodsAt(l).reduce((a, b) => priceOf(l, b) > priceOf(l, a) ? b : a);
    PORT.castOff(); G.p.armor = null; G.p.shield = null; syncP(); P.shield = 0; const a0 = P.armor;
    damage(P, 10, { sm: 1, am: 1 }, null); const lost = a0 - P.armor;
    // raider presence on arrival, averaged over many entries into a pirate-heavy system nearby: the worst
    // one where even Hard leaves a raid short of certain (raider dens, at a chance of 1, are always raided)
    const s = nearSystems(8, 300).filter(x => x.pirate * DIFFICULTY.hard.raiders < 1).reduce((a, b) => b.pirate > a.pirate ? b : a); let raiders = 0;
    for (let i = 0; i < 300; i++) { enterSystem(s.id); raiders += F.ents.filter(e => e.fac === 'raider' && !e.bounty).length; }
    enterSystem(l.sys); arrive(l);
    return { lost, raiders, cost: deathCost(), sell: sellPrice(l, gd), buy: priceOf(l, gd), docked: G.mode === 'dock' && PORT.loc.id === l.id }; })()`);
  const e = at('easy'), m = at('medium'), h = at('hard');
  assert.ok(e.docked && m.docked && h.docked, 'back in the berth each time');
  assert.ok(e.lost < m.lost && m.lost < h.lost, `damage ${e.lost} ${m.lost} ${h.lost}`);
  assert.ok(e.raiders < m.raiders && m.raiders < h.raiders, `raiders ${e.raiders} ${m.raiders} ${h.raiders}`);
  assert.ok(e.cost < m.cost && m.cost < h.cost, `deductible ${e.cost} ${m.cost} ${h.cost}`);
  assert.ok(e.sell / e.buy > m.sell / m.buy && m.sell / m.buy > h.sell / h.buy, 'sell spread');
});
