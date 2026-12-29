'use strict';
// The captain: careers, money, cargo and crew, and the keys and buttons they press.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

function cast(world, name) { world.cast = { names: [...new Set([name, name.split(' ')[0]])] }; }

// ---------- careers ----------
Given('{captain}, a new captain in galaxy {int}', async function (name, seed) {
  cast(this, name);
  await this.play(seed => STORY.newCareer(seed), seed);
  assert.equal(await this.play(() => UI.open), 'dock', 'a new career starts docked at the capital');
});
Given('{captain} is/are at the title screen', async function (name) {
  cast(this, name);
  // a feature with a Background has begun a career: the title screen is where she leaves it
  if (await this.play(() => UI.open) !== 'intro') await this.play(() => UI.intro());
  assert.equal(await this.play(() => UI.open), 'intro');
});
Given('{captain} began in a(n) {shape} of {stars} stars from seed {int}', async function (name, shape, stars, seed) {
  cast(this, name);
  await this.play(o => STORY.designGalaxy(o), { ...shape, stars, seed: String(seed) });
  const gen = await this.play(() => G.gen);
  assert.deepEqual({ type: gen.type, age: gen.age, stars: gen.stars, seed: gen.seed }, { ...shape, stars, seed });
});
When('{captain} start(s) a new career in galaxy {int}', async function (c, seed) {
  await this.play(seed => {
    if (G.mode !== 'fly' || UI.open) throw new Error('only a captain in flight can open the menu');
    STORY.press('Escape'); STORY.click('newgame'); STORY.newCareer(seed);
  }, seed);
  assert.equal(await this.play(() => G.seed), seed);
});

// ---------- what they have ----------
const give = inv => {
  const p = G.p;
  if (inv.empty) p.cargo = {};
  if (inv.nofood) for (const f of FOODS) delete p.cargo[f];
  Object.assign(p.cargo, inv.cargo);
  for (const k of ['credits', 'wards', 'pods', 'hands', 'morale']) if (inv[k] != null) p[k] = inv[k];
  syncP(); UI.renderAny();
};
Given('{captain} has/have {inventory}', function (c, inv) { return this.play(give, inv); });
Given('{captain} carries/carry {inventory}', function (c, inv) { return this.play(give, inv); });
Then('{captain} has/have {inventory} again', async function (c, inv) {
  const p = await this.play(() => ({ credits: G.p.credits, cargo: G.p.cargo, wards: G.p.wards }));
  if (inv.credits != null) assert.equal(p.credits, inv.credits, 'credits');
  for (const g in inv.cargo) assert.equal(p.cargo[g] || 0, inv.cargo[g], g);
  if (inv.empty) assert.deepEqual(p.cargo, {}, 'the hold');
});
Then('her/his/their hold is empty( again)', async function () {
  assert.deepEqual(await this.play(() => G.p.cargo), {});
});

// ---------- the ship ----------
Given('{captain} flies/fly a refitted Guild Pathfinder with an env-suit locker and a hardsuit bay', function (c) {
  return this.play(() => { G.p.hull = 'pathfinder'; G.p.mods = ['env1', 'env2']; syncP(); UI.renderAny(); });
});
Given('a Kesh gunner has signed on', function () {
  return this.play(() => { G.p.crew.push({ name: 'Tik-Arrak', sp: 'kesh', role: 'gunner' }); syncP(); UI.renderAny(); });
});
Then('{captain} flies/fly a(n) {hull}', async function (c, hull) {
  assert.equal(await this.play(() => G.p.hull), hull);
});
Then('{captain} flies/fly a(n) {hull} with a sound hull', async function (c, hull) {
  const s = await this.play(() => ({ hull: G.p.hull, armor: P.armor, max: P.st.maxArmor }));
  assert.equal(s.hull, hull); assert.equal(s.armor, s.max, 'hull integrity');
});

// ---------- docking and flying ----------
async function castOff(c) {
  const s = await this.play(() => { if (UI.open === 'dock') STORY.press('Escape'); return STORY.state(); });
  assert.equal(s.mode, 'fly', `still ${s.mode}`); assert.equal(s.open, null);
}
Given('{captain} has/have cast off( from the capital)', castOff);
Given('{captain} has/have cast off from the capital, which saves the game', async function (c) {
  await castOff.call(this, c);
  const s = await this.play(() => ({ saved: !!localStorage.getItem(SAVE_KEY), sys: G.sys, day: G.day }));
  assert.ok(s.saved, 'no save in local storage');
  this.saved = { sys: s.sys, day: s.day };
});
When('{captain} press(es) {key}', function (c, code) { return this.play(code => STORY.press(code), code); });
Then('{captain} is/are docked at the capital', async function (c) {
  const s = await this.play(() => ({ open: UI.open, loc: PORT.loc && PORT.loc.id, home: SYS(U.homeCiv.cap).locs.filter(l => l.settle).map(l => l.id) }));
  assert.equal(s.open, 'dock'); assert.ok(s.home.includes(s.loc), `docked at ${s.loc}`);
});
Then('{captain} is/are flying', async function (c) {
  const s = await this.play(() => STORY.state());
  assert.equal(s.mode, 'fly'); assert.equal(s.open, null);
});
Then('the {word} tab is open', async function (tab) {
  const s = await this.play(() => ({ open: UI.open, tab: UI.tab, on: (document.querySelector('#panel .tabs button.on') || {}).textContent }));
  assert.equal(s.open, 'dock'); assert.equal(s.tab, tab === 'contracts' ? 'jobs' : tab); assert.match(s.on, new RegExp(tab, 'i'));
});
Then('the game says {string}', async function (text) {
  const toasts = await this.play(() => [...document.querySelectorAll('#toast div')].map(d => d.textContent));
  assert.ok(toasts.includes(text), `the game said: ${JSON.stringify(toasts)}`);
});
