'use strict';
// The in-system map generator on its own (js/system, on the toolbox, the catalogue, and the
// galaxy creator; no page): the same maps from the same seed, and the suns, worlds, settlements,
// and gates of the systems of seven kinds of galaxy. Their gate network is tests/unit/galaxy.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');
const CONFIGS = [
  { seed: 1 }, { seed: 42, stars: 1e4 }, { seed: 12345, stars: 1e12 }, { seed: 7, type: 'elliptical', age: 'ancient' },
  { seed: 8, type: 'irregular', age: 'young' }, { seed: 9, type: 'barred', civ: 'sparse', upkeep: 'crumbling' }, { seed: 10, type: 'lenticular', stars: 3e6, empires: 'common', lawless: 'high' }
];

test('generation is deterministic for the same settings', () => {
  const code = `(() => { genUniverse({ seed: 777, type: 'barred', stars: 5e9 }); return nearSystems(5, 80, U.start).map(s => s.id + s.name + s.owner + s.locs.length + s.status).join(); })()`;
  assert.equal(part('system').run(code), part('system', { seed: 99 }).run(code));
});

for (const cfg of CONFIGS) test(`galaxy ${JSON.stringify(cfg)}: systems`, () => {
  const g = part('system');
  const r = g.run(`(() => {
    genUniverse(${JSON.stringify(cfg)}); const out = { errs: [] }, e = m => out.errs.length < 30 && out.errs.push(m);
    const ids = region(U.start, 6, 500); out.n = ids.length;
    // every pinned civilisation's capital is its seat, and capitals are inhabited
    for (const E of U.pinned.filter(o => o.kind === 'empire')) {
      const h = E.cap; if (!h) { e('no capital for ' + E.id); continue; }
      const s = SYS(h);
      if (s.owner !== E.id || s.status !== 'core' || !s.capital) e(E.id + ' capital is not its seat: ' + s.owner + '/' + s.status);
      if (!SP[E.sp].nodock && !settlements(h).length) e(E.id + ' capital has no dockable settlement');
    }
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
