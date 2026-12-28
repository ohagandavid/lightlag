'use strict';
// The skiff Halvorsen Mutual lends: what the offer says of it, and what is (not) fitted in it.
const { Given, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const { fly } = require('./strafe');

Given('{captain} flies/fly a(n) {hull} with strafe engines and a forward engine', async function (c, hull) {
  // her ship is still a new captain's Wren Skiff: what it draws is what a lent one is held to
  this.newSkiffDraw = await this.play(() => powerInfo().draw);
  await fly(this, hull, { side: true, retro: true });
});

Then(/^it says the skiff comes as the yard built it, with nothing fitted to (?:her|his|their) lost (.+)$/, async function (hull) {
  const text = (await this.play(() => STORY.panelText())).replace(/\s+/g, ' ');
  const want = `a used Wren Skiff( instead)?\\. The skiff comes as the yard built it: nothing fitted to your lost ${hull} comes with it\\.`;
  assert.match(text, new RegExp(want));
});
Then('it says {captain} cannot pay the deductible', async function (c) {
  assert.match(await this.play(() => STORY.panelText()), /deductible, which you can't pay/);
});
Then('her/his/their ship draws no more power than a new captain\'s Wren Skiff', async function () {
  assert.ok(this.newSkiffDraw > 0, 'no new captain\'s skiff was measured');
  const r = await this.play(() => ({ hull: G.p.hull, draw: powerInfo().draw }));
  assert.equal(r.hull, 'skiff');
  assert.ok(r.draw <= this.newSkiffDraw + 1e-9, `${r.draw} power, a new captain's skiff draws ${this.newSkiffDraw}`);
});
Then('her/his/their ship has no forward engine', async function () {
  const r = await this.play(() => ({ fitted: !!G.p.retro, push: pstats().retro || 0, remove: !!STORY.button('unthr', 'retro') }));
  assert.deepEqual(r, { fitted: false, push: 0, remove: false });
});
