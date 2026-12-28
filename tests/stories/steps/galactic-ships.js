'use strict';
// Galactic species, ships and records: no ship has disappeared, a shipyard among the Sessari,
// the codex that tells species and civilisations apart, and a career saved before the peoples changed.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- ships ----------
When('the catalogue lists what the shipyards of each major species sell', async function () {
  this.yards = await this.play(() => {
    genUniverse(21); regOrg({ id: 'T:yard', kind: 'govt', name: 'Test yard', sp: 'free', law: 'N', moral: 'N', color: '#888', size: 'local', desc: '' });
    const sold = sp => hullsForSale({ sp, stype: 'station', owner: 'T:yard', sys: U.start }), out = { by: {}, flown: {}, every: new Set() };
    for (const sp of MAJOR.concat(['free'])) { const h = sold(sp); out.by[sp] = [...new Set(h.map(x => x.corp))].sort(); for (const x of h) out.every.add(x.id); }
    for (const sp of MAJOR.filter(k => k !== 'quiet')) { const ids = sold(sp).map(h => h.id); out.flown[sp] = []; for (const role of ['trader', 'patrol']) for (let i = 0; i < 40; i++) { const h = npcHull(sp, role); if (!ids.includes(h.id)) out.flown[sp].push(h.id); } }
    out.quiet = [npcHull('quiet', 'trader'), npcHull('quiet', 'patrol')].every(h => h === NPCH.quiet);
    out.hulls = HULLS.map(h => h.id).sort(); out.corps = Object.keys(CORPS).sort(); out.every = [...out.every].sort(); out.names = Object.fromEntries(Object.entries(CORPS).map(([k, c]) => [k, c.name]));
    return out;
  });
});
Then('each of the {int} sells the hulls of at least one builder', function (n) {
  assert.equal(Object.keys(this.yards.by).filter(k => k !== 'free').length, n); for (const [k, b] of Object.entries(this.yards.by)) assert.ok(b.length > 0, k);
});
const BUILDERS = { 'Kesh Brood-foundry': 'brood', 'Lattice Works': 'lattice', 'Lumen Drift Co.': 'lumen', 'Tide-choir Wrights': 'tide', 'Halvorsen Yards': 'halvorsen', 'Meridian Heavy Industries': 'meridian', 'Cartographers\' Guild': 'guild' };
Then('the Kesh sell Kesh Brood-foundry, the Vashti Lattice Works, the Oru Lumen Drift Co., and the Thalm Tide-choir Wrights', function () {
  assert.deepEqual([this.yards.by.kesh, this.yards.by.vashti, this.yards.by.oru, this.yards.by.thalm], [['brood'], ['lattice'], ['lumen'], ['tide']]);
});
Then('Humans sell Halvorsen Yards and Meridian Heavy Industries', function () { assert.deepEqual(this.yards.by.human, ['halvorsen', 'meridian']); });
Then('each of the other {int} sells Halvorsen Yards and the Cartographers\' Guild', function (n) {
  const rest = Object.keys(this.yards.by).filter(k => !['free', 'human', 'kesh', 'vashti', 'oru', 'thalm'].includes(k)); assert.equal(rest.length, n);
  for (const k of rest) assert.deepEqual(this.yards.by[k], ['guild', 'halvorsen'], k);
});
Then('every hull the game had before is still for sale somewhere, with no hull or builder added', function () {
  assert.deepEqual(this.yards.hulls, ['atlas', 'concord', 'corsair', 'drifter', 'ironside', 'kestrel', 'lancer', 'pathfinder', 'pelican', 'rambeak', 'sclerite', 'skiff', 'tidecaller', 'tug', 'worldship']);
  assert.deepEqual(this.yards.every, ['atlas', 'corsair', 'drifter', 'kestrel', 'lancer', 'pathfinder', 'pelican', 'rambeak', 'sclerite', 'skiff', 'tidecaller', 'tug']);
  assert.deepEqual(this.yards.corps, ['brood', 'guild', 'halvorsen', 'lattice', 'lumen', 'meridian', 'tide', 'wake']);
});
Then('each people\'s traders and patrols fly hulls its own shipyards sell, except the Quiet, who keep their own', function () {
  for (const [k, strays] of Object.entries(this.yards.flown)) assert.deepEqual(strays, [], `the ${k} fly hulls their yards do not sell`);
  assert.ok(this.yards.quiet, 'the Quiet fly their own hull');
});
Given('a Sessari port with a shipyard lies within twelve jumps', async function () {
  const found = await this.play(() => {
    for (const s of [SYS(G.sys)].concat(nearSystems(12, 3000))) for (const l of s.locs) if (l.settle && l.dock && l.yard && l.sp === 'sessari' && l.hazard <= pstats().env && rep(l.owner) > -30) { STORY.mem.place = l.id; return l.sname; }
    return null;
  });
  assert.ok(found, 'no Sessari shipyard within twelve jumps');
});
Then('the Wren Skiff and the Guild Pathfinder are for sale', async function () {
  // the yard lists every hull but the one she flies, which here is the Wren Skiff
  const r = await this.play(() => ({ sold: hullsForSale(locById(STORY.mem.place)).map(h => h.name), mine: HULL[G.p.hull].name }));
  const listed = this.yard.listed.map(h => h.name).concat(r.mine);
  for (const n of ['Wren Skiff', 'Guild Pathfinder']) assert.ok(r.sold.includes(n) && listed.includes(n), `${n} is not among ${listed}`);
});

// ---------- the codex ----------
Given('{captain} has/have met every civilisation round the start', function (c) {
  return this.play(() => { for (const o of U.pinned) G.codex[o.id] = G.codex[o.sp] = 1; });
});
const codexText = world => world.play(() => ({ text: STORY.panelText(), met: Object.keys(G.codex).filter(k => MAJOR.includes(k)) }));
Then('each species {captain} has met is described by its proper name, its common name, its body, its mass, its height, its home, and its two traits', async function (c) {
  const r = await codexText(this); assert.ok(r.met.length >= 5, r.met.join());
  const spec = await this.play(met => met.map(k => ({ k, proper: SP[k].proper, common: SP[k].common, body: SP[k].body, traits: SP[k].traits.map(t => TRAITS[t].name) })), r.met);
  for (const s of spec) {
    for (const f of [s.proper, s.common, s.body, ...s.traits]) assert.ok(r.text.includes(f), `${s.k}: "${f}" missing from the codex`);
  }
  for (const w of ['Mass', 'height', 'Home:', 'Traits:']) assert.ok(r.text.includes(w), w);
});
Then('a galactic species is marked as galactic, with its homeworld named, or given as lost', async function () {
  const r = await this.play(() => ({ text: STORY.panelText(), g: GALACTIC.filter(k => G.codex[k]).map(k => ({ k, lost: !!U.homeworld[k].lost, name: sysName(stub(U.homeworld[k].id)) })) }));
  assert.ok(r.g.length > 0, 'no galactic species met'); assert.ok(r.text.includes('galactic'));
  for (const h of r.g) assert.ok(r.text.includes(h.lost ? 'Homeworld: lost' : `Homeworld: ${h.name}`), h.k);
});
Then('each civilisation is listed apart, with the species that founded it and her standing with it', async function () {
  const r = await this.play(() => ({ text: STORY.panelText(), civs: U.pinned.filter(o => o.kind === 'empire').map(o => ({ name: o.name, by: SP[o.sp].name })) }));
  assert.ok(r.text.includes('Civilisations') && r.text.includes('Standing:'));
  for (const c of r.civs) assert.ok(r.text.toLowerCase().includes(c.name.toLowerCase()) && r.text.includes(`founded by ${c.by}`), c.name);
});
Then('no standing is given for a species', async function () {
  const h = await this.play(() => [...document.querySelectorAll('#panel .codex')].map(ul => ({ title: ul.previousElementSibling && ul.previousElementSibling.textContent, standing: [...ul.querySelectorAll('li')].filter(li => /Standing:/.test(li.textContent)).length })));
  const sp = h.find(x => /Species/.test(x.title)); assert.ok(sp && sp.standing === 0, JSON.stringify(h));
});

// ---------- a career from before ----------
Given('a career saved in this browser by the game as it was before this change', async function () {
  this.old = await this.play(() => {
    STORY.newCareer(9); STORY.undock();
    const g = JSON.parse(JSON.stringify(G)); g.v = 2; delete g.gen.species; delete g.species; const text = JSON.stringify(g);
    localStorage.removeItem('lightlag.save.v3'); localStorage.setItem('lightlag.save.v2', text); UI.intro();
    return { text, exported: btoa(unescape(encodeURIComponent(text))) };
  });
});
When('{captain} opens the title screen', function (c) { return this.play(() => UI.intro()); });
Then('{captain} is/are not offered Continue', async function (c) { assert.equal(await this.play(() => !!document.querySelector('#panel [data-a="continue"]')), false); });
When('{captain} starts/start a new game, casts/cast off, and docks/dock again', async function (c) {
  this.newText = await this.play(() => { STORY.click('start'); STORY.readPapers(); STORY.undock(); STORY.dockAt(PORT.loc || locById(G.p.lastDock)); return localStorage.getItem('lightlag.save.v3'); });
});
Then('the old career is still in the browser, untouched, beside the new one', async function () {
  const r = await this.play(() => ({ old: localStorage.getItem('lightlag.save.v2'), now: localStorage.getItem('lightlag.save.v3') }));
  assert.equal(r.old, this.old.text); assert.ok(r.now && r.now !== r.old);
});
When('{captain} imports/import the old career\'s exported text from the menu', async function (c) {
  this.kept = await this.play(text => {
    STORY.undock(); const kept = JSON.stringify(G); STORY.press('Escape'); STORY.click('import'); STORY.type('textarea', text); STORY.click('doimport');
    return { kept, toasts: [...document.querySelectorAll('.toast, #toasts *')].map(e => e.textContent) };
  }, this.old.exported);
});
Then('her/his/their new career is as it was', async function () { assert.equal(await this.play(() => JSON.stringify(G)), this.kept.kept); });
