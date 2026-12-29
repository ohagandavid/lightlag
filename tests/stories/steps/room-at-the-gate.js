'use strict';
// Room at the gate (room-at-the-gate.feature): what a Hail-first or Perimeter ship does when the captain is
// too near it beside a gate or a port, and the words that say so. The scenes are set with tests/gate-scene.js;
// where she is (gates, open space, the hyperdrive, a loaded career) is in room-at-the-gate-places.js.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const scene = require('../../gate-scene');

const rg = (w, fn, ...a) => w.play(scene).then(() => w.play(fn, ...a));
const ship = (w, which = 0) => rg(w, i => { const R = STORY.mem.rg; return R.look(R.ships[i] || STORY.mem.ship); }, which);

// ---------- the scene ----------
Given('{captain} holds/hold her/his/their ship still beside the port', async function (c) {
  const d = await rg(this, () => { const R = STORY.mem.rg; R.reset(); const l = locById(G.p.lastDock), v = locVel(l, G.day), p = locPos(l, G.day); P.vx = v.x; P.vy = v.y; F.ents = []; return Math.hypot(P.x - p.x, P.y - p.y); });
  assert.ok(d < 700, `she is ${d} from the port`);
});
Given('a(n) {species} trader holds station {int} metres away', function (sp, d) { return rg(this, (sp, d) => { STORY.mem.rg.beside(sp, d); }, sp, d); });
Given('a {species} smuggler, running dark, holds station {int} metres away', function (sp, d) { return rg(this, (sp, d) => { smuggle(STORY.mem.rg.beside(sp, d)); }, sp, d); });
Given('two more traders of its organisation hold station {int} and {int} metres away', function (a, b) {
  return rg(this, (a, b) => { const R = STORY.mem.rg, org = R.ships[0].org; R.beside(org, a); R.beside(org, b); }, a, b);
});
Given('an angry Thalm trader is {int} metres away', function (d) { return rg(this, d => { const e = STORY.mem.ship = STORY.near('thalm', 'trader', d, 0); e.hostP = true; STORY.mem.rg.r0[e.org] = rep(e.org); }, d); });
Given('a trader of her own civilisation holds station {int} metres away', function (d) { return rg(this, d => { STORY.mem.rg.beside(U.homeCiv.id, d); }, d); });
Given('a trader of the other Thalm civilisation within eight jumps holds station {int} metres away', async function (d) {
  const ok = await rg(this, d => {
    const o = U.pinned.filter(o => o.kind === 'empire' && o.sp === 'thalm' && o !== U.homeCiv && hops(G.sys, o.cap) <= 8)[0];
    if (!o) return false; STORY.mem.rg.beside(o.id, d); return true;
  }, d);
  assert.ok(ok, 'no other Thalm civilisation within eight jumps');
});
Given(/^her standing with its organisation is (-?[\d.]+), which reads (\w+) \((-?\d+)\)$/, async function (n, word, r) {
  const label = await rg(this, n => { const e = STORY.mem.ship; G.rep[e.org] = n; STORY.mem.rg.r0[e.org] = n; return repLabel(n); }, +n);
  assert.equal(label, `${word} (${r})`);
});

// ---------- time and her moves ----------
When('a second passes', function () { return this.play(() => STORY.frames(60)); });
When('another {count} seconds pass', function (n) { return this.play(n => STORY.frames(n * 60), n); });
When('twenty seconds pass', function () { return this.play(() => STORY.frames(1200)); });
When('another {count} seconds pass, and the second ship does not join the first one\'s quarrel', function (n) {
  return this.play(n => { STORY.dice({ chance: p => p === 0.6 ? false : undefined }, () => STORY.frames(n * 60)); }, n);
});
When('{captain} hails/hail', function (c) { return this.play(() => STORY.press('KeyH')); });
When('{captain} steers/steer with the gamepad for a second', function (c) { return this.play(() => { window.__stick(0.5, 0); STORY.frames(60); window.__stick(0, 0); STORY.frames(1); }); });
// she moves along the line from the ship to herself until she is d from it, and the world runs a quarter second
const move = function (c, d) {
  return this.play(d => {
    const e = STORY.mem.ship; let dx = P.x - e.x, dy = P.y - e.y; const h = Math.hypot(dx, dy) || 1;
    if (h < 1e-6) { dx = -1; dy = 0; }
    P.x = e.x + (dx / h) * d; P.y = e.y + (dy / h) * d; STORY.frames(15);
  }, d);
};
When('{captain} pulls/pull back to {int} metres from it', move);
When('{captain} comes/come back to {int} metres from it', move);
When('another trader of its organisation comes to hold station {int} metres away', function (d) {
  return rg(this, d => { const R = STORY.mem.rg; R.beside(R.ships[0].org, d); STORY.frames(15); }, d);
});
When('a(n) {species} trader comes to hold station {int} metres away', function (sp, d) {
  return rg(this, (sp, d) => { STORY.mem.rg.beside(sp, d); STORY.frames(15); }, sp, d);
});

// ---------- what a ship does ----------
const waits = (w, r, text) => assert.ok(r.waiting, `${text}: ${JSON.stringify(r)}`);
Then('the {species} ship asks, and waits for her answer', async function (sp) {
  const r = await rg(this, () => { const R = STORY.mem.rg, e = STORY.mem.ship; return Object.assign(R.look(e), { said: R.told(e, SP[e.fac].ask[0]) }); });
  assert.equal(r.fac, sp); waits(this, r, 'not waiting'); assert.ok(r.said >= 1, 'it said nothing');
});
Then('the {species} ship is still waiting for her answer', async function (sp) {
  const r = await ship(this); assert.equal(r.fac, sp); waits(this, r, 'not waiting');
});
Then('the {species} ship is content', async function (sp) {
  const r = await ship(this); assert.equal(r.fac, sp);
  assert.ok(!r.waiting && !r.hostile && !r.warned, `not content: ${JSON.stringify(r)}`);
});
Then('the {species} ship lets it pass', async function (sp) {
  const r = await rg(this, () => { const R = STORY.mem.rg, e = STORY.mem.ship; return Object.assign(R.look(e), { said: R.said(e, 'spare') }); });
  assert.equal(r.fac, sp); assert.ok(!r.hostile && !r.warned && r.now === 'passes' && r.said >= 1, JSON.stringify(r));
});
Then('the {species} ship is still hostile to her', async function (sp) {
  const r = await ship(this); assert.equal(r.fac, sp); assert.ok(r.hostile);
});
Then('the {species} ship has sailed on beyond 380, or into port', async function (sp) {
  const r = await ship(this); assert.equal(r.fac, sp); assert.ok(r.gone || r.d > 380, `still ${Math.round(r.d)} away`);
});
Then('it has said nothing about letting her pass', async function () {
  assert.equal(await rg(this, () => { const R = STORY.mem.rg; return R.said(STORY.mem.ship, 'spare'); }), 0);
});
Then('the second ship says nothing', async function () {
  assert.equal(await rg(this, () => { const R = STORY.mem.rg, e = R.ships[1]; return R.heard.filter(h => h.who === e).length; }), 0);
});
Then('the first ship has taken offence or warned her off', async function () { const r = await ship(this, 0); assert.ok(r.hostile || r.warned, JSON.stringify(r)); });
Then('the second ship has taken offence or warned her off', async function () { const r = await ship(this, 1); assert.ok(r.hostile || r.warned, JSON.stringify(r)); });
Then('the second ship is still waiting for her answer', async function () { const r = await ship(this, 1); waits(this, r, 'second ship'); });
Then('only one of the three has spoken, and all three are waiting for her answer', async function () {
  const r = await rg(this, () => { const R = STORY.mem.rg; return { said: R.said(R.ships[0], 'ask'), ships: R.ships.map(e => R.look(e)) }; });
  assert.equal(r.said, 1); assert.equal(r.ships.length, 3); for (const s of r.ships) waits(this, s, 'a ship of three');
});
Then('all three have been greeted', async function () {
  const r = await rg(this, () => STORY.mem.rg.ships.map(e => !!e.hailed)); assert.deepEqual(r, [true, true, true]);
});
Then('none of the three has taken offence', async function () {
  const r = await rg(this, () => STORY.mem.rg.ships.map(e => !!(e.hostP || e.warned))); assert.deepEqual(r, [false, false, false]);
});
Then('no ship of that civilisation has turned on her/him/them', async function () {
  const r = await rg(this, () => F.ents.filter(e => e.org === STORY.mem.rg.civ && (e.hostP || e.warned)).length); assert.equal(r, 0);
});

// ---------- what it says ----------
Then('it has told her {string}, once', async function (line) { assert.equal(await rg(this, l => STORY.mem.rg.told(STORY.mem.ship, l), line), 1); });
Then('it tells her {string}', async function (line) { assert.ok(await rg(this, l => STORY.mem.rg.told(STORY.mem.ship, l), line) >= 1, `it did not say "${line}"`); });
Then('it tells her {string} again', async function (line) { assert.equal(await rg(this, l => STORY.mem.rg.told(STORY.mem.ship, l), line), 2); });
Then('she has been told {string} once', async function (line) { assert.equal(await rg(this, l => STORY.mem.rg.told(null, l), line), 1); });
Then('a ship of that civilisation has told her {string}', async function (line) {
  assert.ok(await rg(this, l => STORY.mem.rg.heard.filter(h => h.who && h.who.org === STORY.mem.rg.civ && h.text.endsWith(l)).length, line) >= 1, `nobody said "${line}"`);
});
Then('the game adds {string}', async function (row) {
  assert.ok(await rg(this, r => STORY.mem.rg.heard.some(h => !h.who && h.text === r), row), `no row "${row}"`);
});
Then('she has 10 seconds from then', async function () {
  const r = await rg(this, () => { STORY.frames(9 * 60); const early = STORY.mem.rg.look(STORY.mem.ship); STORY.frames(2 * 60); return [early.hostile || early.warned, STORY.mem.rg.look(STORY.mem.ship)]; });
  assert.equal(r[0], false, 'it took offence inside 9 seconds'); assert.ok(r[1].hostile || r[1].warned, 'it was still waiting after 11');
});

// ---------- what it costs her ----------
const noLess = async function () {
  const r = await rg(this, () => { const R = STORY.mem.rg, o = R.civ || STORY.mem.ship.org; return [rep(o), R.r0[o]]; });
  assert.ok(r[0] >= r[1] - 1e-9, `standing went from ${r[1]} to ${r[0]}`);
};
Then('its organisation thinks no less of her/him/them than before', noLess);
Then('that civilisation thinks no less of her/him/them than before', noLess);
Then('its organisation thinks less of her, by 1 point for a warning or 3 for a quarrel', async function () {
  const r = await rg(this, () => { const e = STORY.mem.ship; return { d: rep(e.org) - STORY.mem.rg.r0[e.org], hostile: !!e.hostP, warned: !!e.warned }; });
  assert.ok(Math.abs(r.d - (r.hostile ? -3 : -1)) < 1e-9 && (r.hostile || r.warned), JSON.stringify(r));
});
