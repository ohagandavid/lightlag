'use strict';
// Into the giants: taking station over a gas giant or an ice giant, the drones that dive into its
// clouds, and everything that still works as it did around one (cloud-reefs, moons, natives).
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Finds the nearest giant that passes a test (named, so it can run in the page) and remembers it
// as the place the captain is heading for.
const findGiant = (what, jumps) => async function () {
  const found = await this.play((what, jumps) => {
    const tests = {
      gas: l => l.kind === 'gas' && !l.settle && !l.primitive,
      ice: l => l.kind === 'icegiant' && !l.settle && !l.primitive,
      natives: l => !!l.primitive,
      reef: l => l.settle && l.dock
    };
    for (const s of nearSystems(jumps, 4000)) for (const l of s.locs) if (groundless(l) && tests[what](l)) { STORY.mem.place = l.id; return locName(l); }
    return null;
  }, what, jumps);
  assert.ok(found, `no such giant within ${jumps} jumps`);
};
Given('a gas giant with nobody living there lies within {count} jumps', function (n) { return findGiant('gas', n).call(this); });
Given('an ice giant with nobody living there lies within {count} jumps', function (n) { return findGiant('ice', n).call(this); });
Given('a giant with pre-spaceflight natives in its clouds lies within {count} jumps', function (n) { return findGiant('natives', n).call(this); });
Given('a giant with a settlement in its clouds lies within {count} jumps', function (n) { return findGiant('reef', n).call(this); });
Given('her/his/their environment tolerance is {int}, a match for the giant\'s hazard', async function (n) {
  assert.deepEqual(await this.play(() => ({ env: pstats().env, gas: PK.gas.hz, ice: PK.icegiant.hz })), { env: n, gas: n, ice: n });
});

// What the captain has before a dive, to compare with afterwards.
const before = world => world.play(() => ({ cargo: Object.assign({}, G.p.cargo), hands: G.p.hands, crew: G.p.crew.length, morale: G.p.morale, day: G.day, data: G.p.data || 0, drones: G.p.drones }));
const station = async world => { await world.play(() => { STORY.dockAt(locById(STORY.mem.place)); }); world.hold0 = await before(world); };
const panel = world => world.play(() => ({ open: UI.open, mode: G.mode, text: STORY.panelText(), title: document.querySelector('#panel h2').textContent, kind: document.querySelector('#panel header p').textContent, leave: STORY.button('leave').textContent.trim(), party: !!STORY.button('expedition'), drones: !!STORY.button('droneexpo'), still: P.vx === 0 && P.vy === 0, name: locById(STORY.mem.place).name }));

// ---------- taking station ----------
When('{captain} flies/fly to the giant', function (c) {
  return this.play(() => {
    const l = locById(STORY.mem.place);
    for (let i = 0; i < 600; i++) { STORY.parkBeside(l); if (STORY.reaches(l)) return; STORY.frames(120); }
    throw new Error(`could not come within reach of ${l.name}`);
  });
});
Then('the prompt under her/his/their ship offers to orbit the giant with F', async function () {
  const r = await this.play(() => ({ prompt: hudPrompt(), name: locById(STORY.mem.place).name }));
  assert.equal(r.prompt, `[F] Orbit ${r.name}`);
});
When('{captain} takes/take station over the giant', function (c) { return station(this); });
Then('her/his/their ship holds station above the cloud tops', async function () {
  const r = await panel(this);
  assert.deepEqual({ open: r.open, mode: r.mode, still: r.still, title: r.title }, { open: 'land', mode: 'dock', still: true, title: r.name });
  assert.match(r.kind, /^(Gas|Ice) giant · .* system · uninhabited$/); assert.match(r.text, /the ship holds station above the cloud tops/);
});
Then('{captain} is/are told there is no surface to land on, and that only a capital ship\'s drones can go down', async function (c) {
  const r = await panel(this);
  assert.match(r.text, /There is no surface to land on/); assert.match(r.text, /No landing party can go down, in any suit or hull/);
  assert.match(r.text, /Only drones can dive into the clouds\. A Drone factory, fitted to a capital ship at an outfitter, builds and keeps them/);
});
Then('{captain} is/are offered no drones to send', async function (c) {
  const r = await panel(this);
  assert.equal(r.open, 'land'); assert.equal(r.drones, false, 'there is a "Send the drones down" button');
});
Then('the way out reads {string}, where a world with ground reads {string}', async function (here, ground) {
  const r = await panel(this);
  assert.ok(r.leave.startsWith(here), `over the giant: "${r.leave}"`);
  // any world of the same system that a ship can set down on
  const other = await this.play(() => {
    const s = STORY.here(), l = s.locs.find(l => l.type === 'planet' && !l.settle && !groundless(l));
    if (!l) throw new Error(`${s.name} has no world with ground`);
    STORY.dockAt(l); return { leave: STORY.button('leave').textContent.trim(), name: l.name };
  });
  assert.ok(other.leave.startsWith(ground), `on ${other.name}: "${other.leave}"`);
});

// ---------- the dive ----------
Then('the drones bring back {good} and then {good}, {int} to {int} crates of each', async function (first, second, lo, hi) {
  const r = await this.play(() => ({ cargo: Object.assign({}, G.p.cargo), report: [...document.querySelectorAll('#expo p')].map(p => p.textContent), names: Object.fromEntries(GOODS.map(g => [g.id, g.name.toLowerCase()])) }));
  const got = [first, second].map(g => (r.cargo[g] || 0) - (this.hold0.cargo[g] || 0));
  for (const q of got) assert.ok(q >= lo && q <= hi, `brought back ${got.join(' and ')} crates: ${r.report.join(' | ')}`);
  const finds = r.report.filter(t => /^Recovered /.test(t));
  assert.deepEqual(finds, [`Recovered ${got[0]} ${r.names[first]}.`, `Recovered ${got[1]} ${r.names[second]}.`]);
});
Then('no crew member is hurt and morale holds', async function () {
  const r = await before(this), b = this.hold0;
  assert.deepEqual({ hands: r.hands, crew: r.crew }, { hands: b.hands, crew: b.crew }); assert.ok(r.morale >= b.morale - 1e-9, `morale fell from ${b.morale} to ${r.morale}`);
});
Then('half a day has passed', async function () {
  const r = await before(this);
  assert.ok(Math.abs(r.day - this.hold0.day - 0.5) < 1e-9, `${r.day - this.hold0.day} days passed`);
});
Then('the giant counts as surveyed, for {int} credits of data', async function (n) {
  const r = await this.play(() => ({ surveyed: G.surveyed[STORY.mem.place] != null, data: G.p.data || 0, report: STORY.panelText() }));
  assert.equal(r.surveyed, true); assert.equal(r.data - this.hold0.data, n); assert.ok(r.report.includes(`Atmospheric survey data +${n} cr.`), r.report);
});
// The one roll that decides whether a drone is lost (R.f) is fixed for the dive: just under the
// odds a drone is lost, just over it comes back. Every other roll falls as it would.
const SIDES = { under: 0.499, over: 0.501 };
When('{captain} sends/send the drones down and the dice fall just {word} one in two', async function (c, side) {
  assert.ok(SIDES[side], `"just ${side}" is neither under nor over`);
  this.dive = await this.play(roll => {
    const f = R.f, d0 = G.p.drones; R.f = () => roll;
    try { STORY.click('droneexpo', STORY.mem.place); } finally { R.f = f; }
    return { before: d0, after: G.p.drones, report: document.querySelector('#expo').textContent };
  }, SIDES[side]);
});
Then('one of her/his/their four drones is lost in the depths', function () {
  assert.deepEqual({ before: this.dive.before, after: this.dive.after }, { before: 4, after: 3 });
  assert.match(this.dive.report, /One drone went silent in the depths\. The crew, safe aboard, watched its feed cut out\./);
});
Then('all four of her/his/their drones come back', function () {
  assert.deepEqual({ before: this.dive.before, after: this.dive.after }, { before: 4, after: 4 });
  assert.doesNotMatch(this.dive.report, /went silent/); assert.match(this.dive.report, /Recovered/);
});
// Esc leaves the cloud tops for open space, as it leaves a world's surface.
const breakOrbit = () => { STORY.press('Escape'); if (G.mode !== 'fly' || UI.open) throw new Error(`Esc did not break orbit (${UI.open || G.mode})`); };
When('{captain} breaks/break orbit and a day passes', function (c) {
  return this.play(`() => { (${breakOrbit})(); STORY.days(1); }`);
});
Then('the drone factory has built a replacement', async function () {
  assert.deepEqual(await this.play(() => ({ drones: dronesAboard(), of: droneCap() })), { drones: 4, of: 4 });
});

// ---------- the same giant again ----------
When('{captain} breaks/break orbit and takes/take station over the giant again', async function (c) {
  await this.play(`() => { (${breakOrbit})(); }`); await station(this);
});
When('{captain} breaks/break orbit, {int} days pass, and {captain} takes/take station over the giant again', async function (c, n, c2) {
  await this.play(`n => { (${breakOrbit})(); STORY.days(n); }`, n); await station(this);
});
Then('{captain} is/are told her/his/their drones picked these clouds over recently', async function (c) {
  assert.match((await panel(this)).text, /Your drones already picked these clouds over recently\./);
});

// ---------- natives, cloud-reefs and moons ----------
Then('{captain} is/are told that non-interference holds here, and that drones would be seen', async function (c) {
  const r = await panel(this);
  assert.match(r.kind, /pre-spaceflight natives$/);
  assert.match(r.text, /civilisation of .+ lives in the clouds below\. Every spacefaring power observes non-interference here; drones would be seen\./);
});
Then('{captain} is/are docked at the settlement, not holding station over the giant', async function (c) {
  const r = await this.play(() => ({ open: UI.open, at: PORT.loc && PORT.loc.id, place: STORY.mem.place }));
  assert.deepEqual({ open: r.open, at: r.at }, { open: 'dock', at: r.place });
});
When('{captain} flies/fly to a moon of the giant and presses/press F', async function (c) {
  this.moon = await this.play(() => {
    const g = locById(STORY.mem.place), s = SYS(g.sys), gi = s.locs.indexOf(g);
    const m = s.locs.find(l => l.moon && l.orbit.p === gi && !l.settle && !l.primitive);
    if (!m) throw new Error(`${g.name} has no moon without a settlement`);
    STORY.dockAt(m); return m.name;
  });
});
Then('{captain} has/have landed on the moon, not taken station over the giant', async function (c) {
  const r = await panel(this);
  assert.deepEqual({ open: r.open, title: r.title }, { open: 'land', title: this.moon }); assert.ok(r.leave.startsWith('Lift off'), r.leave);
  assert.match(r.kind, /^Moon · /);
});

// ---------- the outfitter ----------
Then('the Drone factory is described as building drones that dive into gas giants and ice giants', function () {
  assert.ok(this.shop.drones, 'no Drone factory on offer'); assert.match(this.shop.drones.text, /dive into gas giants and ice giants, where nothing can land/);
});
