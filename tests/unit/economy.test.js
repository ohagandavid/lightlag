'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

function docked(seed = 3) { const g = load(); g.run(`startNew(${seed})`); return g; }

test('buying raises price, selling lowers it, and no same-station arbitrage', () => {
  const g = docked();
  const r = g.run(`(() => { const l = UI.loc, out = [];
    for (const k of goodsAt(l)) {
      const b0 = priceOf(l, k); market(l).s[k] -= 30; const b1 = priceOf(l, k); market(l).s[k] += 60; const b2 = priceOf(l, k); market(l).s[k] -= 30;
      if (!(b1 >= b0 && b2 <= b0)) out.push(k + ' price not monotonic ' + [b0, b1, b2]);
      if (sellPrice(l, k) >= priceOf(l, k) && priceOf(l, k) > 2) out.push(k + ' sell >= buy');
      if (!(priceOf(l, k) > 0)) out.push(k + ' non-positive price');
    } return out; })()`);
  assert.deepEqual(r, []);
});

test('market buy/sell keeps credits and cargo consistent', () => {
  const g = docked();
  const r = g.run(`(() => { G.p.cargo = {}; const c0 = G.p.credits; ACT.buy('food:5'); const c1 = G.p.credits, q = G.p.cargo.food; ACT.sell('food:999');
    return { spent: c0 - c1, q, after: G.p.cargo.food || 0, back: G.p.credits - c1 }; })()`);
  assert.equal(r.q, 5); assert.equal(r.after, 0); assert.ok(r.spent > 0); assert.ok(r.back > 0 && r.back < r.spent);
});

test('cannot overfill the hold or overspend', () => {
  const g = docked();
  const r = g.run(`(() => { ACT.buy('textile:999'); const used = cargoUsed(), cap = pstats().cargo; G.p.credits = 10; ACT.buy('elec:5');
    return { used, cap, credits: G.p.credits, elec: G.p.cargo.elec || 0 }; })()`);
  assert.ok(r.used <= r.cap); assert.equal(r.elec, 0); assert.ok(r.credits >= 0);
});

test('stock recovers toward equilibrium over time', () => {
  const g = docked();
  const r = g.run(`(() => { const l = UI.loc, m = market(l); m.s.food = 1; const p0 = priceOf(l, 'food'); G.day += 60; const p1 = priceOf(l, 'food'); return [p0, p1, m.s.food, eqStock(l, 'food')]; })()`);
  assert.ok(r[1] < r[0], `price should fall as stock recovers: ${r}`);
  assert.ok(Math.abs(r[2] - r[3]) < r[3] * 0.1);
});

test('events move prices only while active, only in their system', () => {
  const g = docked();
  const r = g.run(`(() => { const l = UI.loc, other = nearSystems(4, 100).find(s => s.id !== l.sys && settlements(s.id).length);
    const ol = settlements(other.id)[0], b = priceOf(l, 'meds'), ob = priceOf(ol, 'meds');
    G.events.push({ id: 'tx', type: 'plague', sys: l.sys, t: G.day, dur: 10, goods: { meds: 2.6 }, text: 't' });
    const during = priceOf(l, 'meds'), od = priceOf(ol, 'meds'); G.day += 11; market(l).t = G.day; const after = priceOf(l, 'meds');
    return { b, during, after, ob, od }; })()`);
  assert.ok(r.during > r.b * 2); assert.equal(r.od, r.ob); assert.ok(r.after < r.during);
});

test('upgrades, weapons, facilities and hull purchases apply', () => {
  const g = docked();
  const r = g.run(`(() => { G.p.credits = 1e6; const s0 = pstats();
    ACT.upg('armor'); ACT.upg('engine'); ACT.pod(); ACT.quart(); ACT.buyf('env1'); ACT.buyw('driver');
    const s1 = pstats(), w1 = G.p.weapons.length, env1 = s1.env;
    ACT.buyship('pelican'); const s2 = pstats();
    return { a: [s0.maxArmor, s1.maxArmor], acc: [s0.acc, s1.acc], cargo: [s0.cargo, s1.cargo], berths: [s0.berths, s1.berths], env: [s0.env, env1], w1, hull: G.p.hull, mods: G.p.mods.slice(), s2cargo: s2.cargo, wAfter: G.p.weapons.length }; })()`);
  assert.ok(r.a[1] > r.a[0]); assert.ok(r.acc[1] > r.acc[0]); assert.equal(r.cargo[1], r.cargo[0] + 10); assert.equal(r.berths[1], r.berths[0] + 2);
  assert.equal(r.env[1], r.env[0] + 1);
  assert.equal(r.w1, 1, 'skiff has one hardpoint, so the driver should not fit');
  assert.equal(r.hull, 'pelican'); assert.equal(r.s2cargo, 80); assert.deepEqual(r.mods, ['env1']);
});

test('power efficiency drops when systems outdraw the reactor', () => {
  const g = docked();
  const r = g.run(`(() => { const base = powerInfo().eff; G.p.lv.shield = 5; G.p.lv.engine = 5; G.p.mods = ['lab','xlat','galley','medbay','env1','tractor']; const over = powerInfo().eff; G.p.lv.reactor = 5; return [base, over, powerInfo().eff]; })()`);
  assert.equal(r[0], 1); assert.ok(r[1] < 1); assert.ok(r[2] > r[1]);
});
