'use strict';
// Galactic species, the generator's half: the 26 major species, the sectors galactic peoples are at
// home in, homeworlds (kept and lost), the reefs of the cloud-dwellers, and the civilisations
// founded round the start. Everything is read straight from the game's generator.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- the same peoples in every galaxy ----------
When('the generator lists the major species of galaxies {int}, {int}, and {int}', async function (a, b, c) {
  this.galaxies = await this.play(seeds => seeds.map(seed => {
    genUniverse(seed);
    return { seed, species: MAJOR.map(k => SP[k]), invented: Object.keys(SP).filter(k => SP[k].gen), n: MAJOR.length, galactic: GALACTIC, traits: MAJOR.map(k => SP[k].traits.map(t => !!TRAITS[t].etiq)) };
  }), [a, b, c]);
});
Then('each galaxy has the same {int} major species, and none of its own invention', function (n) {
  for (const g of this.galaxies) {
    assert.equal(g.n, n); assert.deepEqual(g.invented, [], `galaxy ${g.seed} invented species`);
    assert.deepEqual(g.species, this.galaxies[0].species, `galaxy ${g.seed} has other peoples than galaxy ${this.galaxies[0].seed}`);
  }
});
Then('each species has a proper name, a common name, a mass, a height, a body type, a home, and two traits', function () {
  for (const s of this.galaxies[0].species) {
    for (const f of ['proper', 'common', 'body']) assert.ok(typeof s[f] === 'string' && s[f].length > 1, `${s.id}: ${f}`);
    for (const f of ['mass', 'height']) assert.ok(s[f] > 0, `${s.id}: ${f}`);
    assert.ok(s.home.length > 0, `${s.id}: home`); assert.equal(s.traits.length, 2, `${s.id}: traits`);
  }
});
Then('no species has more than one etiquette among its traits', function () {
  this.galaxies[0].traits.forEach((t, i) => assert.ok(t.filter(Boolean).length <= 1, `${this.galaxies[0].species[i].id} has two etiquettes`));
});
Then(/^(\d+) of them are galactic: (.+)$/, function (n, names) {
  const g = this.galaxies[0], named = names.split(/, and |, /);
  assert.equal(g.galactic.length, +n); assert.equal(named.length, +n);
  assert.deepEqual(g.species.filter(s => s.galactic).map(s => s.proper), named.map(x => x.replace(/^Humans$/, 'Human')));
});

// ---------- where a galactic species lives ----------
When('the generator maps where {species} live in galaxy {int}', async function (sp, seed) {
  this.map = await this.play((sp, seed) => {
    genUniverse(seed); const q = RNG(11), by = Array.from({ length: SECTORS }, () => []);
    for (const p of sampleGalaxy(U.gal, 6000, q)) { const a = nearestNode(p.x, p.y, p.z, 2); if (a && !a.rogue && by[sectorOf(a)].length < 40) by[sectorOf(a)].push(a.id); }
    const sectors = by.map((ids, sec) => {
      const here = ids.map(id => SYS(id)), met = here.filter(s => s.peoples.some(p => p.sp === sp));
      const founded = here.filter(s => s.owner && ORG(s.owner).kind === 'empire' && ORG(s.owner).sp === sp).map(s => sectorOf(stub(ORG(s.owner).cap)));
      return { sec, sampled: ids.length, met: met.length, origins: [...new Set(met.flatMap(s => s.peoples.filter(p => p.sp === sp).map(p => p.origin)))], founded };
    });
    const caps = U.pinned.concat([...U.emp.values()].filter(Boolean)).filter(o => o.kind === 'empire' && o.sp === sp).map(o => sectorOf(stub(o.cap)));
    return { homes: U.homeSectors[sp], sectors, caps, all: GALACTIC.map(k => U.homeSectors[k]) };
  }, sp, seed);
});
Then('they are at home in {int} of the galaxy\'s {int} sectors', function (n, of) {
  assert.equal(this.map.homes.length, n); assert.equal(this.map.sectors.length, of);
});
Then('in each of those sectors they are found as natives, settlers, or migrants', function () {
  for (const sec of this.map.homes) {
    const s = this.map.sectors[sec]; assert.ok(s.sampled > 0, `sector ${sec} has no stars`);
    assert.ok(s.met > 0 && s.origins.every(o => ['natives', 'settlers', 'migrants', 'refugees', 'conquerors', 'subjugated', 'citizens'].includes(o)), `sector ${sec}: ${JSON.stringify(s)}`);
  }
});
Then('they have founded civilisations in more than one of those sectors', function () {
  const secs = new Set(this.map.sectors.flatMap(s => s.founded).concat(this.map.caps));
  assert.ok(secs.size > 1, `only in sectors ${[...secs]}`); for (const s of secs) assert.ok(this.map.homes.includes(s), `a civilisation in sector ${s}, which is not home`);
});
Then('in the other {int} sectors they are seldom met, and have founded no civilisation', function (n) {
  const other = this.map.sectors.filter(s => !this.map.homes.includes(s.sec) && s.sampled > 0), home = this.map.homes.map(i => this.map.sectors[i]);
  assert.equal(this.map.sectors.length - this.map.homes.length, n);
  const rate = a => a.reduce((t, s) => t + s.met, 0) / a.reduce((t, s) => t + s.sampled, 0);
  assert.ok(rate(other) < rate(home) / 4, `met in ${rate(other).toFixed(3)} of far systems against ${rate(home).toFixed(3)} at home`);
  assert.deepEqual(other.flatMap(s => s.founded), []); assert.deepEqual(this.map.caps.filter(s => !this.map.homes.includes(s)), []);
});
Then('every sector of the galaxy is home to at least {int} galactic species', function (n) {
  for (let sec = 0; sec < this.map.sectors.length; sec++) assert.ok(this.map.all.filter(h => h.includes(sec)).length >= n, `sector ${sec}`);
});

// ---------- homeworlds ----------
When('the generator looks for the {species} homeworld in galaxies {int} to {int}', async function (sp, a, b) {
  this.worlds = await this.play((sp, a, b) => {
    const out = [];
    for (let seed = a; seed <= b; seed++) {
      genUniverse({ seed, stars: 1e4 }); const h = U.homeworld[sp], s = SYS(h.id), again = JSON.stringify(U.homeworld);
      genUniverse({ seed, stars: 1e4 });
      out.push({ seed, lost: !!h.lost, status: s.status, ruins: s.locs.some(l => l.ruin), lived: s.locs.some(l => l.settle && (l.pops || []).some(p => p.sp === sp)), same: again === JSON.stringify(U.homeworld) });
    }
    return out;
  }, sp, a, b);
});
Then('{species} still live on it in at least {int} of those galaxies', function (sp, n) {
  const kept = this.worlds.filter(w => !w.lost); assert.ok(kept.length >= n, `${kept.length} kept`);
  for (const w of kept) assert.ok(w.lived && w.status !== 'abandoned', `galaxy ${w.seed}`);
});
Then('they have lost it in at least {int} others, where it is an abandoned world with ruins', function (n) {
  const lost = this.worlds.filter(w => w.lost); assert.ok(lost.length >= n, `${lost.length} lost`);
  for (const w of lost) assert.ok(w.status === 'abandoned' && w.ruins, `galaxy ${w.seed}: ${w.status}`);
});
Then('the same galaxy gives the same answer every time', function () { assert.ok(this.worlds.every(w => w.same)); });

When('the generator looks for the homeworld of each major species that is not galactic in galaxy {int}', async function (seed) {
  this.homes = await this.play(seed => {
    genUniverse(seed); const s0 = stub(U.start), caps = new Map();
    for (const id of region(U.start, 9, 1500)) SYS(id);
    for (const o of U.pinned.concat([...U.emp.values()].filter(Boolean))) if (o.kind === 'empire') caps.set(o.id, o);
    return MAJOR.filter(k => !SP[k].galactic).map(k => {
      const h = U.homeworld[k], s = SYS(h.id);
      return { sp: k, id: h.id, lost: !!h.lost, kinds: s.locs.filter(l => l.type === 'planet' && SP[k].home.includes(l.kind)).length,
        natives: s.locs.filter(l => l.settle && (l.pops || []).some(p => p.sp === k && p.origin === 'natives')).length, ly: dist3(stub(h.id), s0),
        far: [...caps.values()].filter(o => o.sp === k).map(o => dist3(stub(o.cap), stub(h.id))) };
    });
  }, seed);
});
Then('each of the {int} has exactly one, a world of a kind it is at home on', function (n) {
  assert.equal(this.homes.length, n); assert.equal(new Set(this.homes.map(h => h.id)).size, n);
  for (const h of this.homes) assert.ok(!h.lost && h.kinds >= 1, `${h.sp}`);
});
Then('its own people are the natives there', function () { for (const h of this.homes) assert.ok(h.natives >= 1, `no ${h.sp} natives`); });
Then('every civilisation it has founded has its capital within {int} light-years of that homeworld', function (n) {
  for (const h of this.homes) for (const d of h.far) assert.ok(d <= n, `${h.sp}: ${d.toFixed(1)} ly`);
});
Then('{int} of those homeworlds lie {int} to {int} light-years from the start', function (n, lo, hi) {
  const near = this.homes.filter(h => h.ly >= lo && h.ly <= hi); assert.ok(near.length >= n, `${near.length} homeworlds in range`);
});

When('the generator looks at the settlements of the Sulaan and the Oru in galaxy {int}', async function (seed) {
  this.reefs = await this.play(seed => {
    genUniverse(seed); const seen = [], look = id => { for (const l of SYS(id).locs) if (l.settle && (l.sp === 'sulaan' || l.sp === 'oru')) seen.push({ sp: l.sp, stype: l.stype, kind: l.kind }); };
    look(U.homeworld.sulaan.id); look(U.homeworld.oru.id); for (const id of region(U.start, 8, 1500)) look(id); return seen;
  }, seed);
});
Then('every settlement of their own is a reef in a gas giant or an ice giant', function () {
  for (const sp of ['sulaan', 'oru']) assert.ok(this.reefs.some(r => r.sp === sp), `no ${sp} settlement`);
  for (const r of this.reefs) assert.ok(r.stype === 'reef' && ['gas', 'icegiant'].includes(r.kind), JSON.stringify(r));
});
