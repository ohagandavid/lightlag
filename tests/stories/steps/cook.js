'use strict';
// A cook in the galley: hiring one in a cantina, what a cook does for a Galley's food and
// morale, and what the console and the ration warning say of it. The cantina's steps are the
// pilot's (pilot.js), and a day passing and the crates eaten are contracts.js's.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const { lookingFor, cantinaSays, signOn } = require('./pilot');

// ---------- the cantina ----------
Given('a cook is looking for a berth in the capital\'s cantina', async function () {
  assert.ok(await lookingFor(this, 'cook'), 'no cook came looking for a berth at the capital in 400 days');
});
Then('the cantina describes the Cook as {string}', async function (text) {
  const shown = await cantinaSays(this);
  assert.ok(shown, 'the cantina shows no cook for hire');
  assert.ok(shown.startsWith(`${text}. Fee `), shown);
});
When('{captain} signs/sign the cook on', function (c) { return signOn(this); });
Then('her/his/their crew includes a Cook drawing {int} credits a day', async function (n) {
  const r = await this.play(() => ({ wages: G.p.crew.filter(c => c.role === 'cook').map(c => ROLES[c.role].wage), hired: G.p.crew.map(c => c.name), cand: STORY.mem.hire.name }));
  assert.deepEqual(r.wages, [n]);
  assert.ok(r.hired.includes(r.cand), `${r.cand} among ${r.hired.join(', ')}`);
});

// ---------- the outfitter and the cheat code ----------
Then('the Galley is described as {string}', async function (text) {
  const shown = await this.play(() => { const li = [...document.querySelectorAll('#panel li')].find(li => li.querySelector('b') && li.querySelector('b').textContent === 'Galley'); return li && li.querySelector('small').textContent; });
  assert.ok(shown, 'the outfitter shows no Galley');
  assert.equal(shown, text);
});
Then('the cheat code\'s own description names the cook among the crew it signs on', async function () {
  const desc = await this.play(() => CHEATS.crew[1]);
  assert.match(desc, /\bcook\b/);
});

// ---------- aboard ----------
Given('a Galley is fitted to her/his/their ship', function () { return this.play(() => { G.p.mods.push('galley'); syncP(); UI.renderAny(); }); });
Given('a Galley and {count} crew quarters are fitted to her/his/their ship', function (n) {
  return this.play(n => { G.p.mods.push('galley'); G.p.quarters = n; syncP(); UI.renderAny(); }, n);
});
const cooks = n => world => world.play(n => { for (let i = 0; i < n; i++) G.p.crew.push(crewMember('Odile Marchetti', 'human', 'cook')); syncP(); UI.renderAny(); }, n);
Given(/^a cook, (.+), has signed on$/, function (name) {
  return this.play(name => { G.p.crew.push(crewMember(name, 'human', 'cook')); syncP(); UI.renderAny(); }, name);
});
Given('{count} cooks have signed on', function (n) { return cooks(n)(this); });

// The console's crew page, opened as the captain opens it in open space: I, then the Crew tab.
const consolePage = (world, tab) => world.play(tab => {
  STORY.undock(); if (UI.open) UI.close();
  STORY.press('KeyI'); STORY.click('stab', tab);
  const r = { text: STORY.panelText(), hands: [...document.querySelectorAll('#panel ul.crew li')].filter(li => /deckhand/.test(li.textContent)).map(li => li.textContent), cooks: [...document.querySelectorAll('#panel ul.crew li')].filter(li => /Cook/.test(li.textContent)).map(li => li.textContent) };
  UI.close();
  return r;
}, tab);
const crewPage = world => consolePage(world, 'crew');
When('{captain} dismisses/dismiss the cook from the console', function (c) {
  return this.play(() => { STORY.undock(); if (UI.open) UI.close(); STORY.press('KeyI'); STORY.click('stab', 'crew'); STORY.click('dismiss', G.p.crew.findIndex(x => x.role === 'cook')); UI.close(); });
});
Then('the console shows a morale of {int}', async function (n) {
  const m = /Morale (\d+)/.exec((await crewPage(this)).text);
  assert.ok(m, 'the console shows no morale');
  assert.equal(+m[1], n);
});
Then('the console\'s crew page says of her/his/their cook {string}', async function (text) {
  const r = await crewPage(this);
  assert.equal(r.cooks.length, 1, r.cooks.join(' | '));
  assert.ok(r.cooks[0].includes(text), r.cooks[0]);
});

Then('the console\'s crew page no longer says {string}', async function (text) { assert.ok(!(await crewPage(this)).text.includes(text), text); });
Then('the console\'s crew page says of her/his/their deckhands {string}', async function (text) {
  const r = await crewPage(this);
  assert.equal(r.hands.length, 1, r.hands.join(' | '));
  assert.ok(r.hands[0].includes(text), r.hands[0]);
});
Then('the console\'s crew page says nothing of the galley', async function () { assert.doesNotMatch((await crewPage(this)).text, /galley/i); });
Then('the console\'s cargo page says {string}', async function (text) {
  const t = (await consolePage(this, 'cargo')).text;
  assert.ok(t.includes(text), t);
});
When('{captain} dismisses/dismiss her/his/their deckhand from the console', function (c) {
  return this.play(() => { STORY.undock(); if (UI.open) UI.close(); STORY.press('KeyI'); STORY.click('stab', 'crew'); STORY.click('dismisshand'); UI.close(); });
});
Then('the entry describes the Deckhand as {string}', async function (text) {
  const e = await this.play(() => STORY.enc.entry());
  assert.ok(e.text.includes(text), e.text);
});

// What the crew's morale does for the ship: its damage with the morale it has over its damage with
// a middling morale, which is what the ship does at full strength.
const performance = world => world.play(() => {
  const m = G.p.morale; G.p.morale = 50; const base = pstats().dmg; G.p.morale = m;
  return Math.round(100 * pstats().dmg / base);
});
Then('the crew\'s morale leaves the ship\'s performance at {int}%', async function (n) { assert.equal(await performance(this), n); });
Then('the crew\'s morale lifts the ship\'s performance to {int}%', async function (n) { assert.equal(await performance(this), n); });

// ---------- the ration warning ----------
Given('her/his/their hold has one crate of {good} for each day of the crossing ahead', function (good) {
  return this.play(good => {
    const gates = SYS(G.sys).locs.filter(l => l.type === 'gate');
    for (const gate of gates) for (const to of gate.links) {
      const L = linkBetween(G.sys, to);
      if (linkCond(L.key) >= 0.55 && fitsRing(linkRing(L))) { STORY.mem.gate = { id: gate.id, to, days: L.days }; G.p.cargo = { [good]: L.days }; syncP(); return; }
    }
    throw new Error('no sound gate here that the ship fits through');
  }, good);
});
When('{captain} gives/give the order to jump', function (c) {
  return this.play(() => {
    const g = STORY.mem.gate; F.msgs = [];
    STORY.undock(); STORY.lineUpFor(g.to); STORY.press('KeyJ');
    if (!F.transit) throw new Error(`pressing J did nothing: "${STORY.lastMsg()}"`);
    STORY.mem.said = STORY.msgs();
  });
});
// what was said when the order to jump was given, or else what the ship has said since (a crossing already made)
const warnings = world => world.play(() => (STORY.mem.said || STORY.msgs()).filter(t => /^Warning: the crossing/.test(t)));
Then('{captain} is/are not warned that the galley holds too few rations', async function (c) { assert.deepEqual(await warnings(this), []); });
Then('{captain} is/are warned that the galley holds half the rations the crew will eat', async function (c) {
  const w = await warnings(this);
  assert.equal(w.length, 1, w.join(' / '));
  const m = /^Warning: the crossing takes (\d+) days and the galley holds (\d+) of the (\d+) rations the crew will eat\.$/.exec(w[0]);
  assert.ok(m, w[0]);
  assert.equal(+m[3], 2 * +m[2], w[0]);
});
