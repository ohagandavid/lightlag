'use strict';
// The galaxy creator on its own (js/galaxy, on the toolbox and the catalogue; no page): the same
// galaxy from the same seed, and the gate network of seven kinds of galaxy. The systems inside
// are tests/unit/system.test.js; what whole galaxies look like (stars, politics, peoples,
// upkeep) is told as stories in tests/stories/the-shape-of-the-galaxy.feature.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');
const CONFIGS = [
  { seed: 1 }, { seed: 42, stars: 1e4 }, { seed: 12345, stars: 1e12 }, { seed: 7, type: 'elliptical', age: 'ancient' },
  { seed: 8, type: 'irregular', age: 'young' }, { seed: 9, type: 'barred', civ: 'sparse', upkeep: 'crumbling' }, { seed: 10, type: 'lenticular', stars: 3e6, empires: 'common', lawless: 'high' }
];

test('the same settings make the same galaxy: its start, its species, its civilisations, and its gates', () => {
  const code = `(() => { genUniverse({ seed: 777, type: 'barred', stars: 5e9 });
    return { start: U.start, stars: U.gal.N, species: U.species, homeworld: U.homeworld, homeSectors: U.homeSectors, empires: U.pinned.map(e => e.id + e.name + e.cap + e.reach),
      gates: region(U.start, 4, 800).map(id => id + links(id).map(l => l.to + l.key + l.days + l.ly).join()) }; })()`;
  const a = part('galaxy').run(code), b = part('galaxy', { seed: 99 }).run(code);
  assert.ok(a.empires.length >= 8 && a.gates.length > 20, `${a.empires.length} empires, ${a.gates.length} gated systems`);
  assert.deepEqual(a, b);
});

test('different settings give different galaxies', () => {
  const g = part('galaxy');
  const a = g.run(`(() => { genUniverse({ seed: 5 }); return U.start + U.gal.R; })()`), b = g.run(`(() => { genUniverse({ seed: 5, type: 'elliptical' }); return U.start + U.gal.R; })()`);
  assert.notEqual(a, b);
});

for (const cfg of CONFIGS) test(`galaxy ${JSON.stringify(cfg)}: gate network`, () => {
  const g = part('galaxy');
  const r = g.run(`(() => {
    genUniverse(${JSON.stringify(cfg)}); const out = { errs: [] }, e = m => out.errs.length < 30 && out.errs.push(m);
    const ids = region(U.start, 6, 500); out.n = ids.length;
    // gate links are symmetric, bounded and never self-links; rogue planets stay small
    for (const id of ids) {
      const a = stub(id), L = links(id);
      for (const l of L) {
        if (l.to === id) e('self link ' + id);
        if (!links(l.to).some(x => x.to === id)) e('asymmetric link ' + id + ' > ' + l.to);
        if (!(l.ly > 0 && l.ly <= (l.extra ? DEEP_GAP + 26 : LINK_MAX + 2 * SHARE[3] * a.sp) + 1e-9)) e('bad link length ' + l.ly); // the deep cylinder's gates reach farther; shared gates add the way to their systems
        if (stub(l.to).rogue && a.rogue) e('rogue-rogue link ' + id);
      }
      if (a.rogue && gateLinks(a).length > 6) e('rogue hub too big ' + id);
      // every gate pairs with exactly one far gate, which pairs back with it
      for (const x of gateLinks(stub(hubOf(a)))) if (gateLinks(stub(x.to)).filter(y => y.to === hubOf(a)).length !== 1) e('gate pair not one-to-one ' + id);
    }
    // every major species has a homeworld, every pinned civilisation a capital, and her own holds the start
    for (const sp of MAJOR) if (!U.homeworld[sp] || !U.homeworld[sp].id) e('no homeworld for ' + sp);
    for (const E of U.pinned.filter(o => o.kind === 'empire')) if (!E.cap) e('no capital for ' + E.id);
    if (ORG(U.homeCiv.id || U.homeCiv).cap !== U.start) e('her own civilisation does not hold the start');
    // lightlag: zero on the diagonal, symmetric, finite
    for (const b of ids.slice(0, 40)) { const x = lag(U.start, b), y = lag(b, U.start); if (!isFinite(x) || x !== y) e('lag ' + x + ' vs ' + y); }
    if (lag(U.start, U.start) !== 0) e('nonzero self lag');
    return out;
  })()`);
  assert.deepEqual(r.errs, []);
  assert.ok(r.n >= 25, `only ${r.n} systems within 6 jumps of the start`);
});
