'use strict';
// Galactic species, the captain: a Human by default, any major species (or a random one) from
// Advanced World Generation, the Quiet's closed ports, and what a trait does to a meeting.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const SPECIES_ALL = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'kiriit', 'hyrrha', 'burrin', 'gorrum', 'sulaan', 'pirrik', 'chelth', 'tasseth', 'nereth', 'skeer', 'baruun', 'ilsaru', 'dvae', 'tirrim', 'lhum', 'ulvaar'];
const self = () => ({ sp: G.p.sp, proper: SP[G.p.sp].proper, common: SP[G.p.sp].common, home: U.homeCiv.sp, civ: U.homeCiv.cap, sys: G.sys });

// ---------- a new game ----------
Then(/^(?:she|he|they) (?:is|are) (\S+(?: \S+)?), (?:an? |one of the )(.+)$/, async function (proper, common) {
  const s = await this.play(self);
  assert.equal(s.proper, proper === 'Human' ? 'Human' : proper);
  assert.ok(s.common === common || s.common === common + 's', `${s.common} is not "${common}"`);
});
Then('{captain} is/are docked at the capital of a civilisation founded by {species}', async function (c, sp) {
  const s = await this.play(() => ({ open: UI.open, sys: G.sys, cap: U.homeCiv.cap, founder: U.homeCiv.sp }));
  assert.deepEqual({ open: s.open, here: s.sys, founder: s.founder }, { open: 'dock', here: s.cap, founder: sp });
});
Then('that civilisation thinks well of her/him/them from the start, with a standing of {int}', async function (n) {
  assert.equal(await this.play(() => rep(U.homeCiv.id)), n);
});
Then(/^every other civilisation round the start neither likes nor dislikes (?:her|him|them), but one whose people have Closed ports, which starts at −10$/, async function () {
  const r = await this.play(() => U.pinned.filter(o => o.kind === 'empire' && o !== U.homeCiv).map(o => ({ sp: o.sp, rep: rep(o.id), closed: !!SP[o.sp].nodock })));
  assert.ok(r.length >= 7); for (const o of r) assert.equal(o.rep, o.closed ? -10 : 0, o.sp);
});

// ---------- Advanced World Generation ----------
Then('the captain\'s species is set to {species}', async function (sp) {
  assert.deepEqual(await this.play(() => ({ on: [...document.querySelectorAll('#panel [data-v^="species:"].on')].map(b => b.dataset.v) })), { on: ['species:' + sp] });
});
Then('{captain} is/are offered each of the {int} major species, and Random', async function (c, n) {
  const v = await this.play(() => [...document.querySelectorAll('#panel [data-v^="species:"]')].map(b => b.dataset.v.slice(8)));
  assert.equal(v.length, n + 1); assert.deepEqual(v.filter(x => x !== 'random').sort(), SPECIES_ALL.slice().sort()); assert.ok(v.includes('random'));
});
When('{captain} chooses/choose a {species} captain', function (c, sp) { return this.play(sp => STORY.click('wgset', 'species:' + sp), sp); });
When('{captain} chooses/choose a captain of a random species', function (c) { return this.play(() => STORY.click('wgset', 'species:random')); });
Then('{captain} is/are shown the {species}: their common name, their body, their home, and their two traits', async function (c, sp) {
  const r = await this.play(sp => ({ t: document.querySelector('#wgsp').textContent, s: SP[sp], traits: SP[sp].traits.map(t => TRAITS[t].name) }), sp);
  assert.ok(r.t.includes(r.s.common) && r.t.includes(r.s.body.replace(/\.$/, '')) && r.t.includes('Home:'), r.t);
  for (const t of r.traits) assert.ok(r.t.includes(t), `${t} missing from "${r.t}"`);
});
Then('the capital belongs to a civilisation founded by {species}', async function (sp) {
  const r = await this.play(() => ({ sp: U.homeCiv.sp, owner: SYS(G.sys).owner, id: U.homeCiv.id }));
  assert.deepEqual({ sp: r.sp, owner: r.owner }, { sp, owner: r.id });
});
Then('the capital belongs to a civilisation founded by the {species}, in the system of the {species} homeworld', async function (sp, sp2) {
  const r = await this.play(() => ({ sp: U.homeCiv.sp, owner: SYS(G.sys).owner, id: U.homeCiv.id, home: U.homeworld[U.homeCiv.sp].id, sys: G.sys }));
  assert.deepEqual({ sp: r.sp, owner: r.owner, home: r.home }, { sp, owner: r.id, home: r.sys }); assert.equal(sp, sp2);
});
Then('{captain} is/are not held to a cargo tether there, though a {species} port is too harsh for a Human captain\'s crew', async function (c, sp) {
  const r = await this.play(() => ({ tether: PORT.tether, sp: PORT.loc.sp, env: pstats().env, harsh: SYS(G.sys).locs.filter(l => l.settle && l.sp === G.p.sp && l.hazard > pstats().env).length }));
  assert.equal(r.sp, sp); assert.ok(r.harsh > 0, `no port of her people is too harsh for a shirt-sleeve crew (env ${r.env})`); assert.equal(r.tether, false);
});
Then('{captain} is/are one of the {int} major species, docked at the capital of a civilisation her/his/their own species founded', async function (c, n) {
  const r = await this.play(() => ({ sp: G.p.sp, founder: U.homeCiv.sp, open: UI.open, at: G.sys === U.homeCiv.cap }));
  assert.ok(SPECIES_ALL.includes(r.sp)); assert.deepEqual({ f: r.founder, o: r.open, a: r.at }, { f: r.sp, o: 'dock', a: true }); this.first = r.sp;
});
// A second captain, from the title screen of the same page.
const another = (world, species, seed) => world.play((species, seed) => {
  UI.intro(); STORY.click('worldgen'); STORY.click('wgset', 'species:' + species); STORY.type('#wgseed', seed); STORY.click('wgstart'); STORY.readPapers();
  return { sp: G.p.sp, civ: U.homeCiv.cap };
}, species, seed);
When('another captain does the same with the seed {string}', async function (seed) { this.second = await another(this, 'random', seed); });
Then('both captains are of the same species', function () { assert.equal(this.second.sp, this.first); });

// ---------- the Quiet ----------
When('{captain} casts/cast off and asks/ask the capital for a berth', async function (c) {
  this.quietPort = await this.play(() => { const l = PORT.loc; STORY.undock(); STORY.visit(l.sys); STORY.dockAt(l); return { id: l.id, seed: G.seed, gen: G.gen }; });
});
When('a Human captain begins in the same galaxy and asks that port for a berth', async function () {
  this.refused = await this.play(() => {
    UI.intro(); STORY.click('worldgen'); STORY.click('wgset', 'species:human'); STORY.type('#wgseed', 'hush'); STORY.click('wgstart'); STORY.readPapers();
    const l = SYS(U.homeworld.quiet.id).locs.find(x => x.settle && x.sp === 'quiet'); STORY.undock(); STORY.parkBeside(l); STORY.press('KeyF');
    return { open: UI.open, last: STORY.lastMsg(), human: G.p.sp };
  });
});
Then(/^the port refuses (?:her|him|them), as the Quiet let nobody dock$/, function () {
  assert.equal(this.refused.human, 'human'); assert.notEqual(this.refused.open, 'dock'); assert.match(this.refused.last, /do not receive visitors/);
});

// ---------- what a trait does ----------
Then('the {species} ship takes no offence', async function (sp) {
  const e = await this.play(() => { const e = STORY.mem.ship; return { fac: e.fac, hostile: !!e.hostP, warned: !!e.warned }; });
  assert.deepEqual(e, { fac: sp, hostile: false, warned: false });
});
