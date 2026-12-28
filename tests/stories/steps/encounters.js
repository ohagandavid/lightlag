'use strict';
// Other ships: etiquette, hails, kills, and losing your own ship.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- etiquette ----------
Given('{captain} has/have cast off with no translator, crew or facilities', async function (c) {
  const s = await this.play(() => {
    if (UI.open === 'dock') STORY.press('Escape');
    G.p.mods = []; G.p.crew = []; F.ents = []; syncP(); return STORY.state();
  });
  assert.equal(s.mode, 'fly');
});
Given('a(n) {species} trader is {int} metres away', function (sp, d) {
  return this.play((sp, d) => { STORY.mem.ship = STORY.near(sp, 'trader', d, 0); }, sp, d);
});
Given('an angry human trader is {int} metres away', function (d) {
  return this.play(d => { const e = STORY.mem.ship = STORY.near('human', 'trader', d, 0); e.hostP = true; }, d);
});
Given('an angry trader of her own civilisation is {int} metres away', function (d) {
  return this.play(d => { const e = STORY.mem.ship = STORY.near(U.homeCiv.id, 'trader', d, 0); e.hostP = true; }, d);
});
When('{captain} races/race past it', function (c) { return this.play(() => { P.vx = 400; P.vy = 0; STORY.frames(15); }); });
When('{captain} fires/fire her/his/their guns nearby', function (c) { return this.play(() => STORY.hold('Space', 0.2)); });
When('{captain} comes/come close without a hail', function (c) { return this.play(() => STORY.frames(15)); });
When('{captain} lingers/linger too close', function (c) { return this.play(() => STORY.frames(15)); });
When('{captain} targets/target it and scans/scan it', function (c) {
  return this.play(() => { STORY.press('Tab'); if (F.target !== STORY.mem.ship) throw new Error('Tab targeted something else'); STORY.press('KeyC'); });
});
Then('the {species} ship takes offence or warns her/him/them off', async function (sp) {
  const e = await this.play(() => { const e = STORY.mem.ship; return { fac: e.fac, hostile: !!e.hostP, warned: !!e.warned }; });
  assert.equal(e.fac, sp); assert.ok(e.hostile || e.warned, `no reaction: ${JSON.stringify(e)}`);
});
Then('her/his/their encyclopedia now explains {species} etiquette', async function (sp) {
  assert.ok(await this.play(sp => !!G.etiqKnown[sp], sp));
});

// ---------- hails ----------
Given('{captain} has/have a translator matrix and her/his/their own civilisation thinks highly of her/him/them', function (c) {
  return this.play(() => { G.p.mods = ['xlat']; G.rep[U.homeCiv.id] = 80; syncP(); });
});
When('{captain} keeps/keep hailing it', async function (c) {
  this.hails = await this.play(() => {
    for (let i = 1; i <= 40; i++) { F.hailCD = 0; STORY.press('KeyH'); if (!STORY.mem.ship.hostP) return i; }
    return 0;
  });
});
Then('it eventually stands down', function () { assert.ok(this.hails > 0, 'still hostile after 40 hails'); });
When('{captain} targets/target it and hails/hail', function (c) {
  return this.play(() => { STORY.press('Tab'); if (F.target !== STORY.mem.ship) throw new Error('Tab targeted something else'); F.hailCD = 0; STORY.press('KeyH'); });
});
Then('the {species} ship has been greeted', async function (sp) {
  const e = await this.play(() => ({ fac: STORY.mem.ship.fac, hailed: !!STORY.mem.ship.hailed }));
  assert.deepEqual(e, { fac: sp, hailed: true });
});

// ---------- kills ----------
When('{captain} destroys/destroy a trader of her/his/their own civilisation', async function (c) {
  this.repChange = await this.play(() => { const id = U.homeCiv.id, r0 = rep(id); kill(spawnNPC(id, 'trader', 'scatter'), P); return rep(id) - r0; });
});
Then('her/his/their own civilisation thinks much less of her/him/them', function () { assert.ok(this.repChange < -5, `standing changed by ${this.repChange}`); });
When('{captain} destroys/destroy a raider', async function (c) {
  this.raider = await this.play(() => {
    const e = spawnNPC('raider', 'raider', 'scatter'), hostile = hostileTo(e, P), h0 = rep(U.homeCiv.id);
    kill(e, P); return { hostile, human: rep(U.homeCiv.id) - h0 };
  });
});
Then('the raider had been hostile to her/him/them all along', function () { assert.equal(this.raider.hostile, true); });
Then('her/his/their own civilisation thinks better of her/him/them', function () { assert.ok(this.raider.human > 0, `standing changed by ${this.raider.human}`); });

// ---------- losing the ship ----------
When('her/his/their ship is destroyed', async function () {
  assert.ok(await this.play(() => { damage(P, 1e6, { sm: 1, am: 1 }, null); return F.dead; }), 'the ship survived');
});
Then('the insurer\'s offer comes up a couple of seconds later', async function () {
  const n = await this.play(() => STORY.framesUntil(() => UI.open === 'death', 'the insurance offer', 400));
  assert.ok(n / 60 >= 2 && n / 60 <= 3, `after ${(n / 60).toFixed(2)} s`);
});
When('{captain} accepts/accept the payout', function (c) {
  return this.play(() => {
    if (UI.open !== 'death') STORY.framesUntil(() => UI.open === 'death', 'the insurance offer', 400);
    STORY.click('respawn');
  });
});
