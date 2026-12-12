'use strict';
// Careers that outlast a browser tab: saving, loading, exporting and importing, and
// designing a galaxy in Advanced World Generation.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- saving and loading ----------
When('{captain} loses/lose everything', function (c) {
  return this.play(() => { G.p.credits = 0; G.p.cargo = {}; });
});
When('{captain} loads/load the last save from the menu', async function (c) {
  const open = await this.play(() => { STORY.press('Escape'); STORY.click('loadgame'); return UI.open; });
  assert.equal(open, null, 'the menu stayed open');
});
Then('{captain} is/are in the same system on the same day', async function (c) {
  assert.deepEqual(await this.play(() => ({ sys: G.sys, day: G.day })), this.saved);
});

// ---------- exporting and importing ----------
When('{captain} exports/export the career from the menu', async function (c) {
  this.exported = await this.play(() => {
    STORY.press('Escape'); STORY.click('export');
    const text = document.querySelector('#panel textarea').value;
    STORY.press('Escape');
    return { text, sys: G.sys, R: U.gal.R };
  });
  assert.ok(this.exported.text.length > 100, 'the exported text is empty');
});
// Opens the menu in flight, pastes text into Import and loads it.
function importText(world, text) {
  return world.play(text => {
    STORY.undock(); STORY.press('Escape'); STORY.click('import');
    STORY.type('textarea', text); STORY.click('doimport');
  }, text);
}
When('{captain} casts/cast off and imports/import the exported text from the menu', function (c) {
  return importText(this, this.exported.text);
});
Then('{captain} is/are back in the {word} galaxy, in the same system', async function (c, type) {
  const now = await this.play(() => ({ type: G.gen.type, sys: G.sys, R: U.gal.R }));
  assert.deepEqual(now, { type, sys: this.exported.sys, R: this.exported.R });
});
const snapshot = () => ({ seed: G.seed, sys: G.sys, day: G.day, credits: G.p.credits, hull: G.p.hull });
When('{captain} imports/import a save from the first version of the game', async function (c) {
  this.before = await this.play(snapshot);
  await importText(this, Buffer.from(JSON.stringify({ v: 1, seed: 3, p: {} })).toString('base64'));
});
Then('nothing has changed', async function () {
  assert.deepEqual(await this.play(snapshot), this.before);
});

// ---------- Advanced World Generation ----------
When('{captain} opens/open Advanced World Generation', async function (c) {
  assert.match(await this.play(() => { STORY.click('worldgen'); return STORY.panelText(); }), /Advanced World Generation/);
});
// Clicks the galaxy's type, age and civilisations, and slides the star count.
const choose = o => {
  for (const k of ['type', 'age', 'civ']) if (o[k]) STORY.click('wgset', `${k}:${o[k]}`);
  STORY.type('[data-in="wgstars"]', Math.log10(o.stars));
};
When('{captain} chooses/choose a(n) {shape} of {stars} stars', function (c, shape, stars) {
  return this.play(choose, { ...shape, stars });
});
When('{captain} chooses/choose a(n) {shape} of {stars} stars with {word} civilisations', function (c, shape, stars, civ) {
  return this.play(choose, { ...shape, stars, civ });
});
When('{captain} names/name the seed {string} and generates/generate the galaxy', function (c, seed) {
  return this.play(seed => { STORY.type('#wgseed', seed); STORY.click('wgstart'); }, seed);
});
Then('the galaxy is a(n) {shape} of {stars} stars with {word} civilisations', async function (shape, stars, civ) {
  const g = await this.play(() => G.gen);
  assert.deepEqual({ type: g.type, age: g.age, stars: g.stars, civ: g.civ }, { ...shape, stars, civ });
});
Then('its seed is the number the game makes from {string}', async function (text) {
  const r = await this.play(text => ({ seed: G.gen.seed, made: hashStr(text) }), text);
  assert.equal(r.seed, r.made);
});
