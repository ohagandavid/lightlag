'use strict';
// Galaxy generation invariants: determinism, and the gate network and system contents of seven
// kinds of galaxy. What whole galaxies look like (stars, politics, peoples, upkeep) is told as
// stories in tests/stories/the-shape-of-the-galaxy.feature.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');
const CONFIGS = [
  { seed: 1 }, { seed: 42, stars: 1e4 }, { seed: 12345, stars: 1e12 }, { seed: 7, type: 'elliptical', age: 'ancient' },
  { seed: 8, type: 'irregular', age: 'young' }, { seed: 9, type: 'barred', civ: 'sparse', upkeep: 'crumbling' }, { seed: 10, type: 'lenticular', stars: 3e6, empires: 'common', lawless: 'high' }
];

test('generation is deterministic for the same settings', () => {
  const code = `(() => { genUniverse({ seed: 777, type: 'barred', stars: 5e9 }); return nearSystems(5, 80, U.start).map(s => s.id + s.name + s.owner + s.locs.length + s.status).join(); })()`;
  assert.equal(load().run(code), load({ seed: 99 }).run(code));
});

test('different settings give different galaxies', () => {
  const g = load();
  const a = g.run(`(() => { genUniverse({ seed: 5 }); return U.start + U.gal.R; })()`), b = g.run(`(() => { genUniverse({ seed: 5, type: 'elliptical' }); return U.start + U.gal.R; })()`);
  assert.notEqual(a, b);
});

for (const cfg of CONFIGS) test(`galaxy ${JSON.stringify(cfg)}: network and systems`, () => {
  const g = load();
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
    // the hand-written empires all exist, the humans hold the start, capitals are inhabited
    for (const sp of EMPIRES) {
      const h = U.homes[sp]; if (!h) { e('no home for ' + sp); continue; }
      const s = SYS(h);
      if (s.owner !== sp || s.status !== 'core' || !s.capital) e(sp + ' home is not its capital: ' + s.owner + '/' + s.status);
      if (sp !== 'quiet' && !settlements(h).length) e(sp + ' capital has no dockable settlement');
    }
    if (U.homes.human !== U.start) e('humans do not start at home');
    // lightlag: zero on the diagonal, symmetric, finite
    for (const b of ids.slice(0, 40)) { const x = lag(U.start, b), y = lag(b, U.start); if (!isFinite(x) || x !== y) e('lag ' + x + ' vs ' + y); }
    if (lag(U.start, U.start) !== 0) e('nonzero self lag');
    // system contents
    const locIds = new Set();
    for (const id of ids.slice(0, 160)) {
      const s = SYS(id);
      if (!s.name || !STATUSN[s.status]) e('bad system ' + id);
      if (!s.rogue && !s.deep && !STARCLASS[s.star.cls]) e('bad star ' + id);
      const gates = s.locs.filter(l => l.type === 'gate'), covered = [...new Set(gates.flatMap(l => l.links))].sort().join();
      if (covered !== links(id).filter(l => !l.crawl).map(l => l.to).sort().join()) e('gates do not match links in ' + id);
      for (const l of gates) {
        const d = hyp(l.fixed.x, l.fixed.y);
        if (d < (s.rogue || s.deep ? 1.5 : 2) * AU) e('gate too close to the star in ' + id + ': ' + Math.round(d));
        if (d < 15.9 * AU) for (const p of s.locs) if (p.type === 'planet' && p.orbit && p.orbit.p < 0 && Math.abs(p.orbit.r - d) < 0.5 * AU) e('gate inside an orbit band in ' + id);
        if (l.radius !== GATECLS[l.cls].size) e('gate size wrong ' + id);
      }
      for (const l of s.locs) {
        if (locIds.has(l.id)) e('duplicate loc id ' + l.id); locIds.add(l.id);
        if (!locName(l) || /undefined|NaN/.test(locName(l))) e('bad name ' + l.id + ' ' + locName(l));
        if (l.settle && (!ECON[l.econ] || !SP[l.sp] || ORG(l.owner).name === 'Unknown')) e('bad settlement ' + l.id + ' ' + l.owner + '/' + l.sp);
        if (l.type === 'planet' && !PK[l.kind]) e('bad planet kind ' + l.id);
        for (const d of [0, 13.7, 400]) { const p = locPos(l, d); if (!isFinite(p.x) || !isFinite(p.y)) e('bad position ' + l.id); }
      }
      if (s.peoples.length) { const t = s.peoples.reduce((a, p) => a + p.share, 0); if (Math.abs(t - 1) > 1e-6 || s.peoples.some(p => !SP[p.sp] || !ORIGIN[p.origin])) e('bad peoples ' + id); }
      if (INHABITED.includes(s.status) && !s.peoples.length) e('inhabited but nobody lives in ' + id);
      for (const o of s.govs.concat(s.orgs)) { const O = ORG(o); if (!LAW[O.law] || !MORAL[O.moral] || !ORGSIZE[O.size] || /undefined/.test(O.name)) e('bad org ' + o + ' ' + JSON.stringify(O)); }
    }
    return out;
  })()`);
  assert.deepEqual(r.errs, []);
  assert.ok(r.n >= 25, `only ${r.n} systems within 6 jumps of the start`);
});
