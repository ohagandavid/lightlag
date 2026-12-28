'use strict';
// The Encyclopedia Galactica read without a page: the game's part js/encyclopedia, loaded alone
// (as a unit test loads it), asked for every entry of a new captain's galaxy.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const harness = require('../../harness');

When('the Encyclopedia Galactica of galaxy {int} is read without a page', function (seed) {
  const game = harness.part('encyclopedia'); game.run(`beginCareer(${seed})`);
  this.read = game.play(() => {
    const entries = [], rows = [];
    for (const [f, shelves] of Object.entries(CATALOG)) for (const [s, es] of Object.entries(shelves)) for (const id of Object.keys(es)) rows.push(`${f}.${s}:${id}`);
    const groups = { rows, species: Object.keys(SP).map(k => 'species:' + k), traits: Object.keys(TRAITS).map(k => 'trait:' + k), economies: Object.keys(ECON).map(k => 'econ:' + k) };
    for (const [id] of bfs(G.sys, 2, 200)) { G.visited[id] = G.day; groups.rows.length; }
    const refs = Object.values(groups).flat().concat(ENC.kinds().flatMap(k => ENC.list(k.id)), [...bfs(G.sys, 2, 200).keys()].map(id => 'system:' + id));
    for (const ref of refs) {
      const e = ENC.get(ref), links = e ? e.fields.flatMap(f => f.parts.filter(p => typeof p !== 'string').map(p => p.ref)) : [];
      entries.push({ ref, got: e && { ref: e.ref, kind: e.kind, title: e.title, gist: e.gist }, links, bad: links.filter(l => !ENC.get(l)), self: links.includes(ref) });
    }
    return { groups, entries, kinds: ENC.kinds().map(k => k.id), missiles: ['light', 'medium', 'heavy'].map(k => ENC.get('items.missiles:' + k).title) };
  });
});
Then('every row of the catalogue has exactly one entry', function () {
  const byRef = new Map(this.read.entries.map(e => [e.ref, e]));
  for (const ref of this.read.groups.rows) { const e = byRef.get(ref); assert.ok(e && e.got && e.got.ref === ref, `${ref} has no entry`); }
  assert.ok(this.read.groups.rows.length > 100);
});
Then('so has each of the 30 species, the 34 traits, and the 8 economies', function () {
  const byRef = new Map(this.read.entries.map(e => [e.ref, e])), g = this.read.groups;
  assert.deepEqual([g.species.length, g.traits.length, g.economies.length], [30, 34, 8]);
  for (const ref of [...g.species, ...g.traits, ...g.economies]) assert.ok(byRef.get(ref).got, `${ref} has no entry`);
});
Then('every entry has a title, a kind, and a gist of one line, at most 100 characters long', function () {
  for (const e of this.read.entries) {
    assert.ok(e.got, `${e.ref} has no entry`); assert.ok(e.got.title && this.read.kinds.includes(e.got.kind), e.ref);
    assert.ok(e.got.gist && !/[\r\n]/.test(e.got.gist) && e.got.gist.length <= 100, `${e.ref}: ${e.got.gist}`);
  }
});
Then('no two of those entries share a kind and a title', function () {
  const seen = new Map(), refs = new Set([...this.read.groups.rows, ...this.read.groups.species, ...this.read.groups.traits, ...this.read.groups.economies]);
  for (const e of this.read.entries.filter(e => refs.has(e.ref))) {
    const key = `${e.got.kind}|${e.got.title}`; assert.ok(!seen.has(key) || seen.get(key) === e.ref, `${e.ref} and ${seen.get(key)} are both "${key}"`); seen.set(key, e.ref);
  }
});
Then('the missiles are titled {string}, {string}, and {string}', function (a, b, c) { assert.deepEqual(this.read.missiles, [a, b, c]); });
Then('every link in every entry opens an entry', function () {
  for (const e of this.read.entries) assert.deepEqual(e.bad, [], `${e.ref} links to nothing`);
  assert.ok(this.read.entries.reduce((n, e) => n + e.links.length, 0) > 500);
});
Then('no entry links to itself', function () { for (const e of this.read.entries) assert.ok(!e.self, `${e.ref} links to itself`); });
