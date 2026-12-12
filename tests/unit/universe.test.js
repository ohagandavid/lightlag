'use strict';
// Galaxy generation: determinism, the 3D shape, the gate network, politics and system contents.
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
        if (!(l.ly > 0 && l.ly <= LINK_MAX + 1e-9)) e('bad link length ' + l.ly);
        if (stub(l.to).rogue && a.rogue) e('rogue-rogue link ' + id);
      }
      if (a.rogue && L.length > 6) e('rogue hub too big ' + id);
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
      if (!s.rogue && !STARCLASS[s.star.cls]) e('bad star ' + id);
      const gates = s.locs.filter(l => l.type === 'gate'), covered = gates.flatMap(l => l.links).sort().join();
      if (covered !== links(id).map(l => l.to).sort().join()) e('gates do not match links in ' + id);
      for (const l of gates) {
        const d = hyp(l.fixed.x, l.fixed.y);
        if (d < (s.rogue ? 1.5 : 2) * AU) e('gate too close to the star in ' + id + ': ' + Math.round(d));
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

test('galaxy size, shape and age shape the stars', () => {
  const g = load();
  const r = g.run(`(() => {
    const mix = cfg => { genUniverse(cfg); const q = RNG(4), c = {}; let feh = 0, n = 0;
      const pts = sampleGalaxy(U.gal, 1500, q), med = a => a.sort((x, y) => x - y)[a.length >> 1];
      const flat = med(pts.map(p => Math.abs(p.z))) / med(pts.map(p => Math.hypot(p.x, p.y)));
      for (const p of sampleGalaxy(U.gal, 400, q)) { const a = nearestNode(p.x, p.y, p.z, 2); if (!a || a.rogue) continue; const s = starOf(a); c[s.cls] = (c[s.cls] || 0) + 1; feh += fehOf(a); n++; }
      return { R: U.gal.R, z: flat, feh: feh / n, hot: ((c.O || 0) + (c.A || 0)) / n, dead: ((c.WD || 0) + (c.NS || 0) + (c.RG || 0)) / n }; };
    return { small: mix({ seed: 3, stars: 1e4 }), big: mix({ seed: 3, stars: 1e12 }), young: mix({ seed: 3, age: 'young', type: 'irregular' }), ancient: mix({ seed: 3, age: 'ancient' }), ell: mix({ seed: 3, type: 'elliptical' }), sp: mix({ seed: 3 }) };
  })()`);
  assert.ok(r.big.R > r.small.R * 100, 'a trillion-star galaxy should be far wider than a 10 thousand star one');
  assert.ok(r.ell.z > r.sp.z * 3, `ellipticals are 3D swarms, spirals thin discs (median |z| / median planar radius) (${r.ell.z.toFixed(3)} vs ${r.sp.z.toFixed(3)})`);
  assert.ok(r.young.feh < r.ancient.feh - 0.3, `young galaxies are metal-poor (${r.young.feh.toFixed(2)} vs ${r.ancient.feh.toFixed(2)})`);
  assert.ok(r.young.hot > r.ancient.hot * 3, 'young galaxies have more hot blue and white stars');
  assert.ok(r.ancient.dead > r.young.dead, 'ancient galaxies have more giants, white dwarfs and neutron stars');
});

test('politics: system governments outnumber empires; rogue and empty gates are rare', () => {
  const g = load();
  const r = g.run(`(() => {
    const out = {};
    for (const age of ['young', 'ancient']) {
      genUniverse({ seed: 21, age }); const q = RNG(5), k = { n: 0, inh: 0, emp: 0, gov: 0, multi: 0, rogue: 0, rogueDeg: 0, empty: 0, ally: 0, claimedEmpty: 0 };
      for (const p of sampleGalaxy(U.gal, 50, q)) { const a = nearestNode(p.x, p.y, p.z, 3); if (!a) continue; for (const id of region(a.id, 3, 40)) {
        const s = stub(id), P = politics(s); k.n++;
        if (s.rogue) { k.rogue++; if (links(id).length <= 2) k.rogueDeg++; }
        if (INHABITED.includes(P.status)) { k.inh++; if (ORG(P.owner).kind === 'empire') k.emp++; else k.gov++; if (P.govs.length > 1) k.multi++; if (P.ally) k.ally++; }
        else if (P.status === 'claimed' || P.status === 'abandoned') k.claimedEmpty++;
        if (['wild', 'primitive'].includes(P.status)) k.empty++;
      } }
      out[age] = k;
    }
    return out;
  })()`);
  for (const [age, k] of Object.entries(r)) {
    assert.ok(k.gov > k.emp * 2, `${age}: system governments should be more common than empire worlds (${k.gov} vs ${k.emp})`);
    assert.ok(k.emp > 0 && k.ally > 0, `${age}: empires and alliances should still exist`);
    assert.ok(k.rogue / k.n < 0.05, `${age}: gated rogue planets should be rare (${k.rogue}/${k.n})`);
    assert.ok(k.empty / k.n < 0.25, `${age}: unpopulated or primitive gate systems should be uncommon (${k.empty}/${k.n})`);
    assert.ok(k.claimedEmpty > 0, `${age}: some claimed systems should be uninhabited or abandoned`);
  }
  assert.ok(r.young.multi / r.young.inh > r.ancient.multi / r.ancient.inh * 1.5, 'several governments per system should be commoner among young civilisations');
});

test('peoples: native, migrant and conquering species; some worlds share dominance', () => {
  const g = load();
  const r = g.run(`(() => { genUniverse({ seed: 31 }); const o = {}; let multi = 0, codom = 0, n = 0;
    for (const s of nearSystems(8, 300, U.start)) { if (!s.peoples.length) continue; n++; if (s.peoples.length > 1) multi++; for (const p of s.peoples) o[p.origin] = (o[p.origin] || 0) + 1;
      for (const l of s.locs) if (l.pops && l.pops.length > 1 && l.pops[1].share >= 0.35) codom++; }
    return { o, multi, codom, n, species: Object.keys(SP).filter(k => SP[k].gen).length }; })()`);
  assert.ok(r.multi > r.n * 0.3, 'many systems should hold more than one species');
  for (const k of ['natives', 'migrants', 'settlers']) assert.ok(r.o[k] > 0, 'no peoples of origin ' + k);
  assert.ok((r.o.conquerors || 0) + (r.o.subjugated || 0) + (r.o.citizens || 0) > 0, 'no annexed or conquered natives anywhere');
  assert.ok(r.codom > 0, 'no worlds with two dominant species');
  assert.ok(r.species >= 18, 'the generator should add species of its own');
});

test('gate links decay without upkeep; crumbling upkeep is worse', () => {
  const g = load();
  const r = g.run(`(() => { const avg = up => { genUniverse({ seed: 41, upkeep: up }); let t = 0, n = 0, kept = null, lost = null;
      for (const id of region(U.start, 6, 300)) for (const l of links(id)) { const L = linkInfo(l.key); t += linkCond(l.key, 0); n++; if (L.m >= 0.9 && !kept) kept = l.key; if (L.m < 0.3 && !lost) lost = l.key; }
      return { avg: t / n, kept: kept && [linkCond(kept, 0), linkCond(kept, 300)], lost: lost && [linkCond(lost, 0), linkCond(lost, 300)] }; };
    return { kept: avg('kept'), crumbling: avg('crumbling') }; })()`);
  assert.ok(r.kept.avg > r.crumbling.avg + 0.05, `well-kept galaxy ${r.kept.avg.toFixed(2)} vs crumbling ${r.crumbling.avg.toFixed(2)}`);
  assert.equal(r.kept.kept[0], r.kept.kept[1], 'a maintained link should not decay');
  assert.ok(r.crumbling.lost[1] < r.crumbling.lost[0], 'an unmaintained link should decay');
});
