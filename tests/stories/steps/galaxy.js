'use strict';
// Whole galaxies: statistics over the generator's output, read straight from the game.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- stars ----------
When('the generator builds six galaxies from seed {int} and samples their stars', async function (seed) {
  this.mix = await this.play(seed => {
    const mix = cfg => {
      genUniverse(Object.assign({ seed }, cfg)); const q = RNG(4), c = {}; let feh = 0, n = 0;
      const pts = sampleGalaxy(U.gal, 1500, q), med = a => a.sort((x, y) => x - y)[a.length >> 1];
      const flat = med(pts.map(p => Math.abs(p.z))) / med(pts.map(p => Math.hypot(p.x, p.y)));
      for (const p of sampleGalaxy(U.gal, 400, q)) {
        const a = nearestNode(p.x, p.y, p.z, 2); if (!a || a.rogue) continue;
        const s = starOf(a); c[s.cls] = (c[s.cls] || 0) + 1; feh += fehOf(a); n++;
      }
      return { R: U.gal.R, z: flat, feh: feh / n, hot: ((c.O || 0) + (c.A || 0)) / n, dead: ((c.WD || 0) + (c.NS || 0) + (c.RG || 0)) / n };
    };
    return {
      small: mix({ stars: 1e4 }), big: mix({ stars: 1e12 }), young: mix({ age: 'young', type: 'irregular' }),
      ancient: mix({ age: 'ancient' }), elliptical: mix({ type: 'elliptical' }), spiral: mix({})
    };
  }, seed);
});
Then('a galaxy of a trillion stars is more than {int} times as wide as one of 10 thousand', function (k) {
  const m = this.mix; assert.ok(m.big.R > m.small.R * k, `radius ${m.big.R} vs ${m.small.R}`);
});
Then('an elliptical galaxy is a swarm more than three times as thick as a spiral\'s disc', function () {
  const m = this.mix; // median |z| over median distance from the axis
  assert.ok(m.elliptical.z > m.spiral.z * 3, `${m.elliptical.z.toFixed(3)} vs ${m.spiral.z.toFixed(3)}`);
});
Then('a young irregular galaxy is poorer in metals than an ancient spiral, by more than {float}', function (d) {
  const m = this.mix; assert.ok(m.young.feh < m.ancient.feh - d, `[Fe/H] ${m.young.feh.toFixed(2)} vs ${m.ancient.feh.toFixed(2)}`);
});
Then('it has more than three times the share of hot blue and white stars', function () {
  const m = this.mix; assert.ok(m.young.hot > m.ancient.hot * 3, `${m.young.hot.toFixed(3)} vs ${m.ancient.hot.toFixed(3)}`);
});
Then('the ancient spiral has more giants, white dwarfs and neutron stars', function () {
  const m = this.mix; assert.ok(m.ancient.dead > m.young.dead, `${m.ancient.dead.toFixed(3)} vs ${m.young.dead.toFixed(3)}`);
});

// ---------- politics ----------
// Samples the gate systems around 50 random points of a galaxy and counts who governs them.
const survey = (seed, age) => {
  genUniverse({ seed, age }); const q = RNG(5), k = { n: 0, inh: 0, emp: 0, gov: 0, multi: 0, rogue: 0, empty: 0, ally: 0, claimedEmpty: 0 };
  for (const p of sampleGalaxy(U.gal, 50, q)) {
    const a = nearestNode(p.x, p.y, p.z, 3); if (!a) continue;
    for (const id of region(a.id, 3, 40)) {
      const s = stub(id), P = politics(s); k.n++;
      if (s.rogue) k.rogue++;
      if (INHABITED.includes(P.status)) { k.inh++; if (ORG(P.owner).kind === 'empire') k.emp++; else k.gov++; if (P.govs.length > 1) k.multi++; if (P.ally) k.ally++; }
      else if (P.status === 'claimed' || P.status === 'abandoned') k.claimedEmpty++;
      if (['wild', 'primitive'].includes(P.status)) k.empty++;
    }
  }
  return k;
};
When('the generator surveys the gate systems of a(n) {word} galaxy from seed {int}', async function (age, seed) {
  this.politics = await this.play(survey, seed, age);
});
When('the generator surveys the gate systems of a young and an ancient galaxy from seed {int}', async function (seed) {
  this.young = await this.play(survey, seed, 'young');
  this.ancient = await this.play(survey, seed, 'ancient');
});
Then('system governments hold more than twice as many worlds as empires do', function () {
  const k = this.politics; assert.ok(k.gov > k.emp * 2, `${k.gov} worlds under system governments, ${k.emp} under empires`);
});
Then('empires and alliances still exist', function () {
  const k = this.politics; assert.ok(k.emp > 0, 'no empire worlds'); assert.ok(k.ally > 0, 'no alliances');
});
Then('fewer than {int}% of gated systems are rogue planets', function (pc) {
  const k = this.politics; assert.ok(k.rogue / k.n < pc / 100, `${k.rogue} of ${k.n}`);
});
Then('fewer than {int}% of gate systems are wild or primitive', function (pc) {
  const k = this.politics; assert.ok(k.empty / k.n < pc / 100, `${k.empty} of ${k.n}`);
});
Then('some claimed systems are empty or abandoned', function () { assert.ok(this.politics.claimedEmpty > 0); });
Then('systems with several governments are more than half as common again in the young galaxy', function () {
  const y = this.young.multi / this.young.inh, a = this.ancient.multi / this.ancient.inh;
  assert.ok(y > a * 1.5, `young ${(y * 100).toFixed(1)}%, ancient ${(a * 100).toFixed(1)}%`);
});

// ---------- peoples ----------
When('the generator looks at the peoples within eight jumps of the start of galaxy {int}', async function (seed) {
  this.peoples = await this.play(seed => {
    genUniverse({ seed }); const o = {}; let multi = 0, codom = 0, n = 0;
    for (const s of nearSystems(8, 300, U.start)) {
      if (!s.peoples.length) continue; n++; if (s.peoples.length > 1) multi++;
      for (const p of s.peoples) o[p.origin] = (o[p.origin] || 0) + 1;
      for (const l of s.locs) if (l.pops && l.pops.length > 1 && l.pops[1].share >= 0.35) codom++;
    }
    return { o, multi, codom, n, species: new Set(nearSystems(8, 300, U.start).flatMap(s => s.peoples.map(p => p.sp)).filter(k => MAJOR.includes(k))).size };
  }, seed);
});
Then('more than {int}% of the inhabited systems hold more than one species', function (pc) {
  const r = this.peoples; assert.ok(r.multi > r.n * pc / 100, `${r.multi} of ${r.n}`);
});
Then('there are natives, migrants and settlers', function () {
  for (const k of ['natives', 'migrants', 'settlers']) assert.ok(this.peoples.o[k] > 0, `no ${k}`);
});
Then('some natives have been annexed or conquered', function () {
  const o = this.peoples.o; assert.ok((o.conquerors || 0) + (o.subjugated || 0) + (o.citizens || 0) > 0);
});
Then('on some worlds two species share dominance', function () { assert.ok(this.peoples.codom > 0); });
Then('at least {int} of the {int} major species live within eight jumps of the start', function (n, all) {
  assert.ok(this.peoples.species >= n, `${this.peoples.species} of ${all} species`);
});

// ---------- upkeep ----------
When('the generator builds galaxy {int} twice, once with well-kept gates and once with crumbling ones', async function (seed) {
  this.upkeep = await this.play(seed => {
    const avg = up => {
      genUniverse({ seed, upkeep: up }); let t = 0, n = 0, kept = null, lost = null;
      for (const id of region(U.start, 6, 300)) for (const l of links(id)) {
        const L = linkInfo(l.key); t += linkCond(l.key, 0); n++;
        if (L.m >= 0.9 && !kept) kept = l.key; if (L.m < 0.3 && !lost) lost = l.key;
      }
      return { avg: t / n, kept: kept && [linkCond(kept, 0), linkCond(kept, 300)], lost: lost && [linkCond(lost, 0), linkCond(lost, 300)] };
    };
    return { kept: avg('kept'), crumbling: avg('crumbling') };
  }, seed);
});
Then('the links of the well-kept galaxy are in better shape, by more than {float}', function (d) {
  const u = this.upkeep; assert.ok(u.kept.avg > u.crumbling.avg + d, `${u.kept.avg.toFixed(2)} vs ${u.crumbling.avg.toFixed(2)}`);
});
Then('a maintained link does not decay in 300 days', function () {
  const k = this.upkeep.kept.kept; assert.ok(k, 'no maintained link'); assert.equal(k[1], k[0]);
});
Then('an unmaintained link in the crumbling galaxy does', function () {
  const l = this.upkeep.crumbling.lost; assert.ok(l, 'no unmaintained link'); assert.ok(l[1] < l[0], `${l[0]} -> ${l[1]}`);
});
