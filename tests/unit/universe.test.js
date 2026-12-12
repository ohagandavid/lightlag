'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');
const SEEDS = [1, 42, 12345, 424242, 987654321];

test('generation is deterministic for a seed', () => {
  const a = load().run('genUniverse(777).sys.map(s => s.name + s.owner + s.locs.length).join()');
  const b = load({ seed: 99 }).run('genUniverse(777).sys.map(s => s.name + s.owner + s.locs.length).join()');
  assert.equal(a, b);
});

for (const seed of SEEDS) test(`universe ${seed}: structure`, () => {
  const g = load();
  const r = g.run(`(() => {
    const u = genUniverse(${seed}), out = { errs: [] }, e = m => out.errs.push(m);
    // connected gate network
    const seen = new Set([0]), q = [0];
    while (q.length) for (const x of u.adj[q.shift()]) if (!seen.has(x.to)) { seen.add(x.to); q.push(x.to); }
    if (seen.size !== u.sys.length) e('gate network not connected: ' + seen.size + '/' + u.sys.length);
    // lightlag matrix symmetric, finite, zero diagonal
    for (let i = 0; i < u.sys.length; i++) for (let j = 0; j < u.sys.length; j++) {
      if (!isFinite(u.dd[i][j])) e('infinite lag ' + i + '>' + j);
      if (u.dd[i][j] !== u.dd[j][i]) e('asymmetric lag ' + i + ',' + j);
    }
    // every empire has exactly one capital at its home
    for (const sp of EMPIRES) {
      const caps = u.sys.filter(s => s.capital && s.owner === sp);
      if (caps.length !== 1) e(sp + ' capitals: ' + caps.length);
      if (sp !== 'human' && sp !== 'quiet' && !caps[0]?.locs.some(l => l.stype === 'concourse' && l.hazard === 0)) e(sp + ' capital lacks a shirt-sleeve concourse');
    }
    // human capital must offer a dockable, breathable starting station
    const home = u.sys[u.homes.human];
    if (!home.locs.some(l => l.settle && l.dock && l.hazard === 0 && l.yard)) e('human capital lacks a starter station with a shipyard');
    out.unclaimed = u.sys.filter(s => !s.owner).length / u.sys.length;
    // ids, gates, names
    const ids = new Set();
    for (const s of u.sys) {
      const gates = s.locs.filter(l => l.type === 'gate');
      if (gates.length !== u.adj[s.id].length) e(s.name + ' gate count mismatch');
      for (const l of s.locs) {
        if (ids.has(l.id)) e('duplicate loc id ' + l.id); ids.add(l.id);
        if (!locName(l)) e('unnamed loc ' + l.id);
        if (l.settle && !ECON[l.econ]) e('bad econ ' + l.id);
        if (l.settle && !SP[l.owner]) e('bad owner ' + l.id);
        if (l.type === 'planet' && !PK[l.kind]) e('bad planet kind ' + l.id);
        const p = l.fixed || { x: 0, y: 0 };
        if (!isFinite(p.x) || !isFinite(p.y)) e('bad position ' + l.id);
        if (l.orbit && l.orbit.p < 0 && l.orbit.r > GATE_R - 300 && l.type !== 'carrier') e('orbit beyond gates ' + l.id);
      }
    }
    return out;
  })()`);
  assert.deepEqual(r.errs, []);
  assert.ok(r.unclaimed >= 0.25, `only ${(r.unclaimed * 100).toFixed(0)}% unclaimed: should be more stars than minds`);
});

test('every location type renders a valid position over time', () => {
  const g = load();
  const bad = g.run(`(() => { newGame(5); const bad = [];
    for (const s of U.sys) for (const l of s.locs) for (const d of [0, 13.7, 400]) { const p = locPos(l, d); if (!isFinite(p.x) || !isFinite(p.y)) bad.push(l.id); }
    return bad; })()`);
  assert.deepEqual(bad, []);
});
