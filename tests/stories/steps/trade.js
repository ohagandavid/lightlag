'use strict';
// Stations: markets, outfitters and shipyards.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

Given('{captain} docks/dock at the capital\'s O\'Neill cylinder', async function (c) {
  const s = await this.play(() => { STORY.dockAt(STORY.cylinder()); return { open: UI.open, loc: PORT.loc && PORT.loc.id, cyl: STORY.cylinder().id, tether: PORT.tether }; });
  assert.deepEqual(s, { open: 'dock', loc: s.cyl, cyl: s.cyl, tether: false });
});

// ---------- the market ----------
When('{captain} buys/buy {int} crates of {good} at the market', async function (c, n, g) {
  this.spent = await this.play((n, g) => {
    const c0 = G.p.credits; STORY.click('tab', 'market');
    for (let i = 0; i < n; i++) STORY.click('buy', g + ':1');
    return c0 - G.p.credits;
  }, n, g);
});
Then('{captain} has/have paid for {int} crates of {good}', async function (c, n, g) {
  assert.equal(await this.play(g => G.p.cargo[g] || 0, g), n); assert.ok(this.spent > 0, `paid ${this.spent}`);
});
When('{captain} sells/sell all of her/his/their {good}', async function (c, g) {
  this.got = await this.play(g => { const c0 = G.p.credits; STORY.click('tab', 'market'); STORY.click('sell', g + ':999'); return G.p.credits - c0; }, g);
});
Then('{captain} got back less than she/he/they paid', function (c) {
  assert.ok(this.got > 0 && this.got < this.spent, `paid ${this.spent}, got back ${this.got}`);
});
When('{captain} buys/buy as many {good} as the market will sell her/him/them', function (c, g) {
  return this.play(g => { STORY.click('tab', 'market'); STORY.click('buy', g + ':999'); }, g);
});
Then('her/his/their hold is full but not overfull', async function () {
  const r = await this.play(() => ({ used: cargoUsed(), cap: pstats().cargo }));
  assert.equal(r.used, r.cap);
});
When('{captain} is/are down to {amount} credits and tries/try to buy {good}', async function (c, n, g) {
  this.bought = await this.play((n, g) => { G.p.credits = n; UI.render(); return STORY.tryClick('buy', g + ':1'); }, n, g);
});
Then('{captain} gets/get no {good} and is/are not in debt', async function (c, g) {
  const r = await this.play(g => ({ have: G.p.cargo[g] || 0, credits: G.p.credits }), g);
  assert.equal(this.bought, false, 'the buy button worked'); assert.equal(r.have, 0); assert.ok(r.credits >= 0);
});

Given('the market has sold out of {good}', function (g) {
  return this.play(g => { market(PORT.loc).s[g] = 1; (STORY.mem.price = {})[g] = priceOf(PORT.loc, g); }, g);
});
When('the market has {int} days to recover', function (n) { return this.play(n => { G.day += n; }, n); });
Then('{good} are/is cheaper again', async function (g) {
  const r = await this.play(g => ({ was: STORY.mem.price[g], now: priceOf(STORY.mem.plague ? STORY.mem.plague.at : PORT.loc, g) }), g);
  assert.ok(r.now < r.was, `${r.was} cr then, ${r.now} cr now`);
});
Then('the stock of {good} is back near its usual level', async function (g) {
  const r = await this.play(g => ({ stock: market(PORT.loc).s[g], usual: eqStock(PORT.loc, g) }), g);
  assert.ok(Math.abs(r.stock - r.usual) < r.usual * 0.1, `stock ${r.stock.toFixed(1)}, usual ${r.usual}`);
});
When('a ten-day plague breaks out in the capital system', function () {
  return this.play(() => {
    const l = PORT.loc, other = nearSystems(4, 100).find(s => s.id !== l.sys && settlements(s.id).length), ol = settlements(other.id)[0];
    STORY.mem.plague = { at: l, there: ol, before: priceOf(l, 'meds'), elsewhere: priceOf(ol, 'meds') };
    STORY.breakNews('plague', l.sys, { dur: 10 });
  });
});
Then('medicines cost more than twice as much as before', async function () {
  const r = await this.play(() => { const p = STORY.mem.plague, now = priceOf(p.at, 'meds'); STORY.mem.price = { meds: now }; return { before: p.before, now }; });
  assert.ok(r.now > r.before * 2, `${r.before} cr before, ${r.now} cr now`);
});
Then('medicines cost the same as before in a neighbouring system', async function () {
  const r = await this.play(() => { const p = STORY.mem.plague; return { before: p.elsewhere, now: priceOf(p.there, 'meds') }; });
  assert.equal(r.now, r.before);
});
When('the plague has run its course', function () {
  return this.play(() => { G.day += 11; market(STORY.mem.plague.at).t = G.day; });
});

// ---------- the outfitter and the shipyard ----------
const stats = () => { const s = pstats(); return { maxArmor: s.maxArmor, acc: s.acc, cargo: s.cargo, berths: s.berths, env: s.env, eff: powerInfo().eff }; };
When('{captain} buys/buy armor plating, engines, a cargo pod, crew quarters and an env-suit locker at the outfitter', async function (c) {
  this.before = await this.play(stats);
  this.after = await this.play(() => {
    STORY.click('tab', 'outfit');
    STORY.click('upg', 'armor'); STORY.click('upg', 'engine'); STORY.click('pod'); STORY.click('quart'); STORY.click('buyf', 'env1');
    const s = pstats(); return { maxArmor: s.maxArmor, acc: s.acc, cargo: s.cargo, berths: s.berths, env: s.env };
  });
});
Then('his/her/their hull, thrust, hold, berths and environment tolerance have all improved', function () {
  for (const k of ['maxArmor', 'acc', 'cargo', 'berths', 'env']) assert.ok(this.after[k] > this.before[k], `${k}: ${this.before[k]} -> ${this.after[k]}`);
});
Then('the hold grew by {int} crates, the berths by {int} and the environment tolerance by {int}', function (cargo, berths, env) {
  assert.equal(this.after.cargo - this.before.cargo, cargo); assert.equal(this.after.berths - this.before.berths, berths); assert.equal(this.after.env - this.before.env, env);
});
When('{captain} tries/try to fit a mass driver', async function (c) {
  this.fit = await this.play(() => ({ clicked: STORY.tryClick('buyw', 'driver'), weapons: G.p.weapons.slice(), slots: HULL[G.p.hull].ws }));
});
Then('it does not fit, as a Wren Skiff has only one hardpoint', function () {
  assert.deepEqual(this.fit, { clicked: false, weapons: ['pulse'], slots: 1 });
});
When('{captain} buys/buy a(n) {hull} at the shipyard', async function (c, hull) {
  this.buy0 = await this.play(h => ({ credits: G.p.credits, trade: tradeIn(), price: HULL[h].price, was: G.p.hull }), hull); // what it cost (strafe engines)
  await this.play(hull => { STORY.click('tab', 'yard'); STORY.click('buyship', hull); }, hull);
  assert.equal(await this.play(() => G.p.hull), hull);
});
Then('{captain} flies/fly a(n) {hull} with a(n) {int}-crate hold', async function (c, hull, n) {
  const r = await this.play(() => ({ hull: G.p.hull, cargo: pstats().cargo }));
  assert.deepEqual(r, { hull, cargo: n });
});
Then('his/her/their env-suit locker came with him/her/them', async function () {
  assert.deepEqual(await this.play(() => G.p.mods), ['env1']);
});
Given('his/her/their ship draws no more power than its reactor makes', async function () {
  assert.equal(await this.play(() => powerInfo().eff), 1);
});
When('{captain} fits/fit a Guild Pathfinder with the best shields and engines and six facilities', async function (c) {
  this.eff = await this.play(() => {
    G.p.hull = 'pathfinder'; G.p.lv.shield = 5; G.p.lv.engine = 5; G.p.mods = ['lab', 'xlat', 'galley', 'medbay', 'env1', 'tractor']; syncP(); UI.render();
    return powerInfo().eff;
  });
});
Then('its systems run below full efficiency', function () { assert.ok(this.eff < 1, `efficiency ${this.eff}`); });
When('{captain} upgrades/upgrade the reactor all the way at the outfitter', async function (c) {
  this.eff2 = await this.play(() => { STORY.click('tab', 'outfit'); while (G.p.lv.reactor < 5) STORY.click('upg', 'reactor'); return powerInfo().eff; });
});
Then('its systems run more efficiently', function () { assert.ok(this.eff2 > this.eff, `${this.eff} -> ${this.eff2}`); });
