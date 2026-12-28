'use strict';
// Galactic species, the civilisations: the 8 to 10 founded round the start of every galaxy, their
// sizes, founders, names and colours, and standing held with one civilisation at a time.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When('the generator founds the civilisations round the start of galaxies {int} and {int}', async function (a, b) {
  this.galaxies = await this.play(seeds => seeds.map(seed => Object.assign(STORY.around(seed), { seed })).concat([Object.assign(STORY.around(seeds[0]), { seed: seeds[0], again: true })]), [a, b]);
});
Then(/^neither galaxy has a (.+)$/, function (list) {
  const named = list.split(', ').map(x => x.replace(/^or /, '').replace(/^an? /, '').replace(/^polity called /, ''));
  assert.equal(named.length, 6);
  for (const g of this.galaxies.slice(0, 2)) for (const n of named) assert.ok(!g.names.some(x => x.toLowerCase() === n.toLowerCase()), `galaxy ${g.seed} has ${n}`);
});
Then('the civilisations of galaxy {int} have other names than those of galaxy {int}', function (a, b) {
  const [x, y] = [a, b].map(s => this.galaxies.find(g => g.seed === s && !g.again).civs.map(c => c.name));
  assert.ok(x.length > 0 && x.every(n => !y.includes(n)), `${x} / ${y}`);
});
Then('galaxy {int}, generated again, has the same civilisations as before', function (seed) {
  const [first, again] = [this.galaxies.find(g => g.seed === seed && !g.again), this.galaxies.find(g => g.again)];
  assert.deepEqual(again.civs, first.civs);
});

When('the generator founds the civilisations round the start of a(n) {shape} of {stars} stars from seed {int}', async function (shape, stars, seed) {
  this.civs = await this.play(cfg => STORY.around(cfg), { ...shape, stars, seed });
});
Then(/^(\d+) to (\d+) civilisations stand round the start, the captain's own among them$/, function (lo, hi) {
  const c = this.civs.civs; assert.ok(c.length >= +lo && c.length <= +hi, `${c.length} civilisations`); assert.equal(c.filter(x => x.own).length, 1);
});
Then('each has its capital within {int} light-years of the start', function (n) { for (const c of this.civs.civs) assert.ok(c.ly <= n, `${c.name}: ${c.ly.toFixed(1)} ly`); });
Then('the captain\'s own is sized for {int} systems', function (n) { assert.equal(this.civs.civs.find(c => c.own).n, n); });
Then('the others are sized for {int} to {int} systems, the largest for at least {int} and the smallest for at most {int}', function (lo, hi, big, small) {
  const n = this.civs.civs.filter(c => !c.own).map(c => c.n);
  assert.ok(n.every(x => x >= lo && x <= hi), n.join(', ')); assert.ok(Math.max(...n) >= big && Math.min(...n) <= small, n.join(', '));
});
Then('at least {int} different species founded them', function (n) { assert.ok(new Set(this.civs.civs.map(c => c.sp)).size >= n); });
Then('no two of them share a name or a colour', function () {
  const c = this.civs.civs; assert.equal(new Set(c.map(x => x.name)).size, c.length); assert.equal(new Set(c.map(x => x.color.toLowerCase())).size, c.length);
});

// ---------- standing is held with one civilisation ----------
Given('two civilisations founded by the same species lie within reach', async function () {
  const found = await this.play(() => {
    const all = new Map(); for (const id of region(U.start, 9, 1500)) SYS(id);
    for (const o of U.pinned.concat([...U.emp.values()].filter(Boolean))) if (o.kind === 'empire') all.set(o.id, o);
    const by = {}; for (const o of all.values()) (by[o.sp] = by[o.sp] || []).push(o.id);
    const sp = Object.keys(by).find(k => by[k].length > 1); if (!sp) return null;
    STORY.mem.civs = by[sp].slice(0, 2); return { sp, ids: STORY.mem.civs };
  });
  assert.ok(found, 'no species has founded two civilisations round the start');
});
When('{captain} destroys/destroy a trader of the first', async function (c) {
  this.stood = await this.play(() => {
    const [a, b] = STORY.mem.civs, before = [rep(a), rep(b)];
    kill(spawnNPC(a, 'trader', 'scatter'), P); return { first: rep(a) - before[0], second: rep(b) - before[1] };
  });
});
Then('the first civilisation thinks much less of her/him/them', function () { assert.ok(this.stood.first < -5, `standing changed by ${this.stood.first}`); });
Then('the second thinks no less of her/him/them than before', function () { assert.ok(this.stood.second >= 0, `standing changed by ${this.stood.second}`); });
