'use strict';
// Mutiny: a crew left at rock bottom takes the ship, and the insurer's mutiny rider.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ("{int} days pass" is in news.js. A crew ready to mutiny in open space takes the ship in
// the next real frames, which the checks below run.)
When('{int} days pass with food in the hold', function (n) {
  return this.play(n => { G.p.cargo.food = (G.p.cargo.food || 0) + 10; STORY.days(n); STORY.frames(3); }, n);
});

Then('a message says the crew are muttering behind closed doors', async function () {
  assert.match(await this.play(() => STORY.msgs().join(' | ')), /muttering behind closed doors/);
});
Then('a message says the ringleaders have stopped hiding it', async function () {
  assert.match(await this.play(() => STORY.msgs().join(' | ')), /ringleaders have stopped hiding it/);
});
Then('the crew mutiny and the escape pod is launched', async function () {
  const r = await this.play(() => {
    if (!F.mutiny) STORY.framesUntil(() => F.mutiny, 'the mutiny', 30);
    return { dead: F.dead, pod: !!F.pod, ship: F.ents.some(e => e.mutineers && e.h === HULL[G.p.hull]), msgs: STORY.msgs().join(' | ') };
  });
  assert.ok(r.dead && r.pod, 'no escape pod'); assert.ok(r.ship, 'the mutineers have no ship');
  assert.match(r.msgs, /Mutiny!/);
});
Then('the stolen ship flies away from the pod', async function () {
  const r = await this.play(() => {
    const e = F.ents.find(e => e.mutineers), d = () => Math.hypot(e.x - F.pod.x, e.y - F.pod.y), d0 = d();
    STORY.frames(5); return { d0, d1: d(), dest: e.dest && e.dest.type };
  });
  assert.ok(r.d1 > r.d0, `${r.d0} -> ${r.d1}`); assert.equal(r.dest, 'gate');
});
Then('there has been no mutiny', async function () {
  const r = await this.play(() => { if (G.mode === 'fly' && !UI.open) STORY.frames(3); return { mutiny: !!F.mutiny, dead: F.dead, open: UI.open, log: G.log.map(e => e.text).join(' | ') }; });
  assert.equal(r.mutiny, false); assert.equal(r.dead, false); assert.notEqual(r.open, 'death');
  assert.doesNotMatch(r.log, /mutiny/i);
});

When('{captain} treats/treat the crew until morale is above {int}', function (c, n) {
  return this.play(n => {
    STORY.dockAt(STORY.cylinder()); STORY.click('tab', 'cantina');
    for (let i = 0; i < 20 && G.p.morale <= n; i++) STORY.click('eat', 0);
    if (G.p.morale <= n) throw new Error(`morale only reached ${G.p.morale}`);
    STORY.undock();
  }, n);
});
Given('{captain} docks/dock at the capital', function (c) { return this.play(() => STORY.dockAt(STORY.cylinder())); });
When('{captain} casts/cast off', function (c) { return this.play(() => STORY.undock()); });

When('the insurer\'s offer comes up', function () {
  return this.play(() => { if (UI.open !== 'death') STORY.framesUntil(() => UI.open === 'death', 'the insurance offer', 400); });
});
Then('it says the basic policy excludes mutiny', async function () {
  assert.match(await this.play(() => STORY.panelText()), /basic policy excludes mutiny/);
});
Then('it says the mutiny rider covers the loss', async function () {
  assert.match(await this.play(() => STORY.panelText()), /mutiny rider covers the loss/);
});
When('{captain} accepts/accept', function (c) {
  return this.play(() => { STORY.mem.c0 = G.p.credits; STORY.mem.hull0 = G.p.hull; STORY.click('respawn'); });
});
Then('{captain} flies/fly a used {hull}', async function (c, hull) {
  assert.equal(await this.play(() => G.p.hull), hull);
});
Then('{captain} has/have no crew', async function (c) {
  assert.equal(await this.play(() => crewCount()), 0);
});
Then('{captain} still has/have {amount} credits less any wages paid', async function (c, n) {
  const r = await this.play(() => ({ now: G.p.credits, before: STORY.mem.c0 }));
  assert.equal(r.now, r.before, 'the insurer took money'); assert.ok(r.now <= n && r.now >= n - 100, `${r.now} credits`);
});
Then('{captain} has/have paid the usual deductible', async function (c) {
  const r = await this.play(() => ({ paid: STORY.mem.c0 - G.p.credits, cost: Math.round(HULL[STORY.mem.hull0].price * diff().deductible) }));
  assert.equal(r.paid, r.cost);
});

When('{captain} buys/buy the mutiny rider for it', async function (c) {
  const r = await this.play(() => { const c0 = G.p.credits; STORY.click('tab', 'yard'); STORY.click('rider'); return { paid: c0 - G.p.credits, price: Math.round(HULL[G.p.hull].price * 0.05), rider: G.p.rider, hull: G.p.hull, text: STORY.panelText() }; });
  assert.equal(r.rider, r.hull); assert.equal(r.paid, r.price); assert.match(r.text, /Covered/);
});
When('{captain} buys/buy a(n) {hull}', function (c, hull) {
  return this.play(h => { STORY.click('tab', 'yard'); STORY.click('buyship', h); }, hull);
});
Then('the shipyard offers the mutiny rider again for the new hull', async function () {
  const r = await this.play(() => ({ btn: !!STORY.button('rider') && !STORY.button('rider').disabled, text: STORY.panelText(), on: G.p.rider === G.p.hull }));
  assert.ok(r.btn, 'no rider button'); assert.equal(r.on, false); assert.match(r.text, /covers your Wren Skiff/);
});
Then('crew morale is {int}', async function (n) { assert.equal(await this.play(() => G.p.morale), n); });
