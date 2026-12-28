'use strict';
// Cryobeds and hibernation (tests/stories/cryobeds-and-hibernation.feature): the Cryobed Module at
// the outfitter, who sleeps through a crossing and who does not, and what the console, the summary
// of a crossing, and the Encyclopedia Galactica say of it. A new career of another people is
// quarters.js's, a day passing and the crates eaten are contracts.js's, and the crossing is news.js's.
const { Given, When, Then, BeforeStep, AfterStep } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// The peoples the story names, as the game keys them.
const SPECIES_KEYS = Object.fromEntries(['gorrum', 'oru', 'burrin', 'lhum', 'tirrim', 'vashti', 'ilsaru', 'ulvaar', 'ossrek'].map(k => [k[0].toUpperCase() + k.slice(1), k]));

// ---------- the purse ----------
// "she looks over the modules at an outfitter" tops her purse up to two million (modules.js), which
// would hide what a module costs. In this story's own scenarios the purse is put back as it was.
const LOOK = 'she looks over the modules at an outfitter';
const mine = (pickle, step) => /cryobeds-and-hibernation\.feature$/.test(pickle.uri) && step.text === LOOK;
BeforeStep(async function ({ pickle, pickleStep }) {
  if (mine(pickle, pickleStep)) this.purse0 = await this.play(() => G.p.credits);
});
AfterStep(async function ({ pickle, pickleStep }) {
  if (mine(pickle, pickleStep)) await this.play(c => { G.p.credits = c; UI.renderAny(); }, this.purse0);
});

// ---------- the ship ----------
Given('a Cryobed Module is fitted to her/his/their ship', function () {
  return this.play(() => { G.p.cryo = (G.p.cryo || 0) + 1; syncP(); UI.renderAny(); });
});
Given('these officers have signed on', function (table) {
  const rows = table.hashes().map(r => ({ name: r.name, sp: r.people, role: r.role }));
  return this.play(rows => {
    for (const r of rows) {
      const sp = Object.keys(SP).find(k => SP[k].name === r.sp || SP[k].name === `${r.sp}s`), role = Object.keys(ROLES).find(k => ROLES[k].name === r.role);
      if (!sp || !role) throw new Error(`no such officer: ${JSON.stringify(r)}`);
      G.p.crew.push(crewMember(r.name, sp, role));
    }
    syncP(); UI.renderAny();
  }, rows);
});
Given('{captain} holds/hold a contract to carry {int} {species} passenger(s)', function (c, n, sp) {
  return this.play((n, sp) => {
    const l = PORT.loc;
    G.jobs.push({ id: `story-pax-${sp}`, type: 'passenger', pax: n, sp, from: l.id, to: l.id, owner: l.owner, pay: 800, deadline: G.day + 60, desc: `A party of ${SP[sp].name} signed for the story.` });
    UI.render();
  }, n, sp);
});
Given(/^(?:she|he|they) (?:has|have) met (the [A-Z].+)$/, function (list) {
  const keys = list.split(/,? and |, /).map(w => SPECIES_KEYS[w.replace(/^the /, '')]);
  assert.ok(keys.every(Boolean), `no such peoples: ${list}`);
  return this.play(keys => { for (const k of keys) G.codex[k] = 1; UI.renderAny(); }, keys);
});

// ---------- the outfitter ----------
When('{captain} fits/fit {int} Cryobed Module(s) at the outfitter', function (c, n) {
  return this.play(n => { STORY.click('tab', 'outfit'); for (let i = 0; i < n; i++) STORY.click('cryo'); }, n);
});
// The outfitter's row for the module, read off the page.
const row = world => world.play(() => {
  STORY.click('tab', 'outfit');
  const li = [...document.querySelectorAll('#panel li')].find(li => li.querySelector('b') && li.querySelector('b').textContent === 'Cryobed Module');
  if (!li) return null;
  const buy = li.querySelector('[data-a="cryo"]');
  return { small: li.querySelector('small').textContent, pips: li.querySelector('.pips').textContent, buy: buy && { text: buy.textContent, off: buy.disabled } };
});
Then('the Cryobed Module is described as {string}', async function (text) {
  const r = await row(this);
  assert.ok(r, 'the outfitter shows no Cryobed Module');
  assert.equal(r.small, text);
});
Then('her/his/their hold takes {int} units of cargo', async function (n) {
  assert.equal(await this.play(() => pstats().cargo), n);
});
Then('her/his/their ship has {int} Cryobed Module(s), and {captain} has/have {amount} credits', async function (n, c, credits) {
  assert.deepEqual(await this.play(() => ({ cryo: G.p.cryo, credits: G.p.credits })), { cryo: n, credits });
});
Then('{captain} still carries/carry {inventory}', async function (c, inv) {
  const cargo = await this.play(() => G.p.cargo);
  for (const g in inv.cargo) assert.equal(cargo[g] || 0, inv.cargo[g], g);
});
Then('the outfitter will fit no more Cryobed Modules', async function () {
  const [r, n] = await Promise.all([row(this), this.play(() => G.p.cryo)]);
  assert.ok(r.buy && r.buy.off, 'the button to fit another is not greyed out');
  assert.equal(r.pips, `${n}/${n}`);
});
// The button that removes a pod, and the note beside it.
const pod = world => world.play(() => {
  STORY.click('tab', 'outfit');
  const b = STORY.button('unpod');
  return b && { label: b.textContent.trim(), off: b.disabled, note: b.parentElement.querySelector('small').textContent };
});
Then('the outfitter offers {string} and says {string}', async function (label, note) {
  assert.deepEqual(await pod(this), { label, off: false, note });
});
Then('the outfitter will not remove the pod, and says {string}', async function (note) {
  assert.deepEqual(await pod(this), { label: 'Remove pod', off: true, note });
});

// ---------- a crossing ----------
Then('the crew ate nothing on the crossing', function () {
  assert.ok(this.trip, 'no crossing was made');
  assert.equal(this.trip.food - this.trip.now.food, 0);
});
Then('the summary of the crossing has a Sleep row, {string}', async function (text) {
  const rows = await this.play(() => {
    UI.gatePause(F.lastTransit);
    const r = [...document.querySelectorAll('#panel dl dt')].map(dt => [dt.textContent, dt.nextElementSibling.textContent]);
    UI.close();
    return r;
  });
  assert.deepEqual(rows.filter(r => r[0] === 'Sleep'), [['Sleep', text]], JSON.stringify(rows));
});

// ---------- the console ----------
const crew = world => world.play(() => {
  STORY.undock(); if (UI.open) UI.close();
  STORY.press('KeyI'); STORY.click('stab', 'crew');
  const officers = Object.fromEntries([...document.querySelectorAll('#panel ul.crew li')].filter(li => li.querySelector('b') && !/deckhand/.test(li.textContent)).map(li => {
    const c = li.cloneNode(true); c.querySelectorAll('small,button').forEach(x => x.remove());
    return [li.querySelector('b').textContent, (/·\s*(\w+)\s*$/.exec(c.textContent) || [])[1]];
  }));
  const r = { text: STORY.panelText(), officers };
  UI.close();
  return r;
});
Then('the console\'s crew page says {string}', async function (text) {
  const t = (await crew(this)).text;
  assert.ok(t.includes(text), t);
});
Then('the console\'s crew page shows her/his/their officers for the next jump as', async function (table) {
  const r = await crew(this);
  assert.deepEqual(Object.fromEntries(table.raw().map(([name]) => [name, r.officers[name]])), Object.fromEntries(table.raw()), JSON.stringify(r.officers));
});

// ---------- the encyclopedia ----------
Then('the entry\'s {word} field reads {string}', async function (label, text) {
  const e = await this.play(() => STORY.enc.entry());
  const f = e.fields.filter(f => f.label === label);
  assert.equal(f.length, 1, `${e.title} has ${f.length} "${label}" fields: ${e.fields.map(f => f.label).join(', ')}`);
  assert.equal(f[0].text, text);
});
Then('the entry says {string}', async function (text) {
  const e = await this.play(() => STORY.enc.entry());
  assert.ok(e.text.includes(text), e.text);
});
