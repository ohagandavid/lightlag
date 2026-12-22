'use strict';
// Habitats, barracks and drones on capital ships: the outfitter's modules, residents' rent by
// civilisation, marines' pay and the mutinies they put down, and drones on harsh worlds.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Takes a hull as the cheat code would, with money to spend and food for the crew.
const takeHull = (world, hull) => world.play(hull => {
  runCheat(`hull ${hull}`); G.p.credits = Math.max(G.p.credits, 2000000); G.p.cargo.food = Math.max(G.p.cargo.food || 0, 100);
}, hull);
// Docks at a port with an outfitter and opens it: the human capital's cylinder, or the first
// outfitter run by a people (sp) near their home that the crew can walk into.
const atOutfitter = (world, sp = 'human') => world.play(sp => {
  let port = sp === 'human' ? STORY.cylinder() : null;
  for (const s of sp === 'human' ? [] : [SYS(G.sys)].concat(nearSystems(14, 1500), (U.homeworld[sp] ? [SYS(U.homeworld[sp].id)] : []))) { port = s.locs.find(l => l.settle && l.dock && l.outfit && l.sp === sp && rep(l.owner) > -30); if (port) break; }
  if (!port) throw new Error(`no ${sp} outfitter within reach`);
  G.p.credits = Math.max(G.p.credits, 2000000);
  // a port too harsh for the crew holds the ship to a tether unless drones do the walking
  if (port.hazard > pstats().env && !G.p.mods.includes('drones')) { G.p.mods.push('drones'); syncP(); }
  STORY.mem.provisioned = G.p.credits; // a long way to a far port: the larder is topped up on the road
  STORY.dockAt(port); STORY.click('tab', 'outfit');
}, sp);
const offers = world => world.play(() => Object.fromEntries([...document.querySelectorAll('#panel li[data-fac]')].map(li => [li.dataset.fac, { sells: !!li.querySelector('button[data-a="buyf"]:not([disabled])'), text: li.textContent }])));
const fit = (world, k, n) => world.play((k, n) => { for (let i = 0; i < n; i++) STORY.click('buyf', k); }, k, n);
const PEOPLE = { Human: 'human', Oru: 'oru', Kesh: 'kesh', Thalm: 'thalm', Vashti: 'vashti', Tasseth: 'tasseth', Ossrek: 'ossrek' };

// ---------- the outfitter ----------
When('{captain} docks/dock at an outfitter', async function (c) {
  await this.play(() => { G.p.credits = Math.max(G.p.credits, 2000000); });
  await atOutfitter(this); this.shop = await offers(this);
});
When('{captain} flies/fly a(n) {hull} and docks/dock at an outfitter', async function (c, hull) {
  await this.play(() => STORY.undock()); await takeHull(this, hull);
  await atOutfitter(this); this.shop = await offers(this);
});
Then('it offers Habitat, Barracks and Drone factory modules', function () {
  for (const k of ['habitat', 'barracks', 'drones']) assert.ok(this.shop[k] && this.shop[k].sells, `${k}: ${JSON.stringify(this.shop[k])}`);
});
Then('it offers no City module', function () {
  assert.ok(!Object.values(this.shop).some(f => /City/.test(f.text)), Object.keys(this.shop).join(', '));
});
Then('it offers none of the three', function () {
  for (const k of ['habitat', 'barracks', 'drones']) assert.ok(!this.shop[k], `${k} is offered`);
});

// ---------- bays ----------
When('{captain} docks/dock at an outfitter and fits/fit Habitat modules until her/his/their bays are full', async function (c) {
  await atOutfitter(this);
  await this.play(() => { while (STORY.button('buyf', 'habitat') && !STORY.button('buyf', 'habitat').disabled) STORY.click('buyf', 'habitat'); });
  this.shop = await offers(this);
});
Then('{captain} has/have six Habitat modules and {amount} residents aboard', async function (c, n) {
  const r = await this.play(() => ({ mods: G.p.mods.filter(m => m === 'habitat').length, people: residents().reduce((a, x) => a + x.n, 0) }));
  assert.deepEqual(r, { mods: 6, people: n });
});
Then('{captain} can fit no Barracks or Drone factory', function (c) {
  assert.equal(this.shop.barracks.sells, false); assert.equal(this.shop.drones.sells, false);
});

// ---------- rent ----------
When('{captain} fits/fit two Habitat modules at a(n) {word} port', async function (c, who) {
  assert.ok(PEOPLE[who], `no such people: ${who}`);
  await atOutfitter(this, PEOPLE[who]); await fit(this, 'habitat', 2);
  this.rent0 = await this.play(() => { STORY.undock(); return G.p.rentPaid || 0; });
});
Then('her/his/their residents have paid {amount} credits in rent', async function (n) {
  assert.equal(await this.play(() => G.p.rentPaid || 0) - (this.rent0 || 0), n);
});
Then('her/his/their residents have paid nothing in rent', async function () {
  const r = await this.play(() => ({ paid: G.p.rentPaid || 0, people: residents().map(x => `${x.n} ${x.sp}`) }));
  assert.equal(r.paid - this.rent0, 0); assert.equal(r.people.length, 2); assert.ok(r.people.every(x => x === r.people[0] && /^5000 /.test(x)), r.people.join(', '));
});
Then('her/his/their ship\'s record says {word} residents charge no rent', async function (who) {
  const t = await this.play(() => { UI.ship('ship'); const t = document.querySelector('#panel .aboard').textContent; UI.close(); return t; });
  assert.match(t, new RegExp(who + ' residents charge no rent'));
});

// ---------- marines ----------
Given('{captain} flies/fly a(n) {capital} with a Barracks module fitted at a Human port', async function (c, hull) {
  await takeHull(this, hull); await atOutfitter(this); await fit(this, 'barracks', 1);
  await this.play(() => STORY.undock());
});
Then('{captain} has/have paid {int} credits to her/his/their marines', async function (c, n) {
  const paid = await this.play(() => G.p.marinePaid || 0);
  assert.equal(paid, n);
});
When('her/his/their crew\'s morale falls below 10 for three days', function () {
  return this.play(() => { for (let i = 0; i < 3; i++) { G.p.morale = 5; STORY.days(1); } STORY.frames(30); });
});
Then('the marines put down the mutiny', async function () {
  const r = await this.play(() => ({ dead: F.dead, mutiny: F.mutiny, log: G.log.slice(0, 5).map(e => e.text).join(' | ') }));
  assert.equal(r.dead, false); assert.equal(r.mutiny, false); assert.match(r.log, /marines held the bridge/);
});
Then('{captain} still flies/fly her/his/their {capital}', async function (c, hull) {
  assert.equal(await this.play(() => G.p.hull), hull);
});
Then('the marines quit', async function () {
  const r = await this.play(() => ({ marines: marines(), log: G.log.slice(0, 5).map(e => e.text).join(' | ') }));
  assert.equal(r.marines, 0); assert.match(r.log, /marines have quit/);
});
Then('the Barracks stands empty', async function () {
  const t = await this.play(() => { UI.ship('ship'); const t = document.querySelector('#panel .aboard').textContent; UI.close(); return t; });
  assert.match(t, /Barracks: empty/);
});

// ---------- drones ----------
Given('{captain} flies/fly a(n) {capital} with a Drone factory', async function (c, hull) {
  await takeHull(this, hull);
  await this.play(() => { G.p.mods.push('drones'); G.p.drones = dronesAboard(); syncP(); });
});
When('{captain} lands/land on a world whose hazard exceeds her/his/their environment tolerance', async function (c) {
  const found = await this.play(() => {
    for (const s of nearSystems(8, 300)) for (const l of s.locs) if (l.type === 'planet' && !l.settle && !l.primitive && l.hazard > pstats().env && l.hazard <= 4) { STORY.mem.place = l.id; STORY.dockAt(l); return l.id; }
    return null;
  });
  assert.ok(found, 'no harsh world within eight jumps');
  this.hold0 = await this.play(() => ({ cargo: Object.assign({}, G.p.cargo), hands: G.p.hands, crew: G.p.crew.length, morale: G.p.morale }));
});
Then('{captain} can send the drones down', async function (c) {
  const r = await this.play(() => ({ open: UI.open, party: !!STORY.button('expedition'), drones: !!STORY.button('droneexpo') }));
  assert.deepEqual(r, { open: 'land', party: false, drones: true });
});
When('{captain} sends/send the drones down', function (c) { return this.play(() => STORY.click('droneexpo', STORY.mem.place)); });
Then('they bring back what they found and no crew member is hurt', async function () {
  const r = await this.play(() => ({ cargo: Object.assign({}, G.p.cargo), hands: G.p.hands, crew: G.p.crew.length, morale: G.p.morale, report: document.querySelector('#expo').textContent }));
  const before = Object.values(this.hold0.cargo).reduce((a, b) => a + b, 0), after = Object.values(r.cargo).reduce((a, b) => a + b, 0);
  assert.ok(after > before - 1, r.report); assert.match(r.report, /Recovered/);
  assert.equal(r.hands, this.hold0.hands); assert.equal(r.crew, this.hold0.crew); assert.ok(r.morale >= this.hold0.morale - 1e-9, `morale ${r.morale}`);
});
When('{captain} docks/dock at a station whose interior exceeds her/his/their environment tolerance', async function (c) {
  const found = await this.play(() => {
    for (const s of nearSystems(8, 300)) for (const l of s.locs) if (l.settle && l.dock && l.hazard > pstats().env) { STORY.dockAt(l); return l.id; }
    return null;
  });
  assert.ok(found, 'no harsh station within eight jumps');
});
Then('{captain} trades/trade at full prices, with no cargo tether, because the drones carry the cargo', async function (c) {
  const r = await this.play(() => ({ open: UI.open, tether: PORT.tether, drones: PORT.drones, tabs: STORY.tabs(), notes: STORY.panelText() }));
  assert.equal(r.open, 'dock'); assert.equal(r.tether, false); assert.equal(r.drones, true);
  assert.ok(r.tabs.includes('market'), JSON.stringify(r.tabs));
  assert.match(r.notes, /drones go in for them/); assert.doesNotMatch(r.notes, /cargo tether/);
});

// ---------- the screen ----------
When('{captain} looks over the modules at an outfitter', async function (c) {
  await atOutfitter(this);
  await this.play(() => { const li = document.querySelector('#panel li[data-fac="habitat"]'); if (li && li.scrollIntoView) li.scrollIntoView(); });
});
