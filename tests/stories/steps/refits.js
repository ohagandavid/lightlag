'use strict';
// Refits, repairs, and shore leave: fittings sold back at the outfitter, missiles by the
// handful, the services desk, and a capital ship's people and escorts. Everything is done
// with the buttons a captain presses; the purse before and after says what it cost or paid.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Does something in port, keeping the purse from before and after it.
async function act(world, fn, ...args) {
  const before = await world.play(() => G.p.credits);
  const did = await world.play(fn, ...args);
  world.purse = { before, after: await world.play(() => G.p.credits) };
  return did;
}
// A fitting by the name the outfitter gives it: its id, and the buttons that fit and remove it.
// A weapon is removed by its hardpoint, an engine by its mount.
const fitting = (world, name) => world.play(name => {
  // a room: removed by its own button, and (the pod and the module) sold back for part of what it cost
  if (/^cryobed modules?$/i.test(name)) return { buy: ['cryo', null], sell: ['uncryo', null] };
  if (/^cargo pods?$/i.test(name)) return { buy: ['pod', null], sell: ['unpod', null] };
  const is = e => e.name.toLowerCase() === name.toLowerCase();
  const w = Object.values(WEAPONS).find(is), f = Object.values(FAC).find(is), h = Object.values(HUDS).find(is), t = Object.values(THRUST).find(e => is(e) || e.name.toLowerCase() + 's' === name.toLowerCase());
  if (w) return { buy: ['buyw', w.id], sell: ['unw', G.p.weapons.indexOf(w.id)] };
  if (f) return { buy: ['buyf', f.id], sell: ['unf', f.id] };
  if (h) return { buy: ['buyhud', h.id], sell: ['unhud', h.id] };
  if (t) return { buy: ['buythr', t.id], sell: ['unthr', t.id] };
  throw new Error(`the outfitter sells no "${name}"`);
}, name);
const press = (a, v, tab) => { STORY.click('tab', tab); STORY.click(a, v); };
// Docks at the nearest outfitter kept by a people, where the crew can walk in, and opens it.
const PEOPLE = { Human: 'human', Freeholder: 'free', Kesh: 'kesh', Oru: 'oru', Thalm: 'thalm', Vashti: 'vashti', Tasseth: 'tasseth', Ossrek: 'ossrek' };
async function outfitterOf(world, who = 'Human') {
  assert.ok(PEOPLE[who], `no such people: ${who}`);
  const port = await world.play(sp => {
    let port = sp === 'human' ? STORY.cylinder() : null;
    for (const s of port ? [] : [SYS(G.sys)].concat(nearSystems(14, 1500), (U.homeworld[sp] ? [SYS(U.homeworld[sp].id)] : []))) { port = s.locs.find(l => l.settle && l.dock && l.outfit && l.sp === sp && rep(l.owner) > -30); if (port) break; }
    if (!port) return null;
    // a port too harsh for the crew holds the ship to a tether unless drones do the walking
    if (!STORY.aboard(port) && !G.p.mods.includes('drones')) { G.p.mods.push('drones'); syncP(); }
    STORY.mem.provisioned = G.p.credits; // a long way to a far port: the larder is topped up on the road
    STORY.dockAt(port); STORY.click('tab', 'outfit');
    return { name: port.sname, sp: PORT.loc.sp, tether: PORT.tether };
  }, PEOPLE[who]);
  assert.ok(port, `no ${who} outfitter within twelve jumps`);
  assert.deepEqual({ sp: port.sp, tether: port.tether }, { sp: PEOPLE[who], tether: false }, port.name);
}
// The ship's record of who lives aboard, read from the captain's console in open space.
const aboard = world => world.play(() => { STORY.undock(); UI.ship('ship'); const el = document.querySelector('#panel .aboard'), t = el ? el.textContent : ''; UI.close(); return t; });

// ---------- money ----------
Then('it costs her/him/them {amount} credits', function (n) { assert.equal(this.purse.before - this.purse.after, n); });
Then('{captain} is/are paid {amount} credits', function (c, n) { assert.equal(this.purse.after - this.purse.before, n); });

// ---------- the outfitter: fitting and removing ----------
When(/^(?:she|he|they) fits? an? (.+) at the outfitter$/, async function (name) {
  const f = await fitting(this, name);
  await act(this, press, ...f.buy, 'outfit');
});
When(/^(?:she|he|they) (?:has|have) the (.+) removed$/, async function (name) {
  const f = await fitting(this, name);
  await act(this, press, ...f.sell, 'outfit');
});
When(/^(?:she|he|they) (?:has|have) (?:the|one) (.+) removed at an outfitter$/, async function (name) {
  await outfitterOf(this);
  const f = await fitting(this, name);
  await act(this, press, ...f.sell, 'outfit');
});
Then(/^(?:her|his|their) hardpoints carry (only )?an? (.+)$/, async function (only, list) {
  const r = await this.play(() => ({ fitted: G.p.weapons.map(w => WEAPONS[w].name), slots: HULL[G.p.hull].ws, text: STORY.panelText() }));
  assert.deepEqual(r.fitted, list.split(/ and an? |, an? /));
  assert.ok(r.text.includes(`Hardpoints (${r.fitted.length}/${r.slots})`), 'the outfitter\'s count of hardpoints');
});
Then('her/his/their environment tolerance is {int}', async function (n) { assert.equal(await this.play(() => pstats().env), n); });
Then('her/his/their one facility bay is free', async function () {
  const r = await this.play(() => ({ mods: G.p.mods, bays: freeBays(), text: STORY.panelText() }));
  assert.deepEqual({ mods: r.mods, bays: r.bays }, { mods: [], bays: 1 });
  assert.ok(r.text.includes('Facilities (0/1 bays)'), 'the outfitter\'s count of bays');
});
Then('her/his/their ship has no strafe engines', async function () {
  const r = await this.play(() => ({ fitted: !!G.p.side, push: pstats().side || 0, sold: !!STORY.button('buythr', 'side'), remove: !!STORY.button('unthr', 'side') }));
  assert.deepEqual(r, { fitted: false, push: 0, sold: true, remove: false });
});
When('{captain} looks/look over the engines at the outfitter', async function (c) {
  this.engines = await this.play(() => {
    STORY.click('tab', 'outfit');
    return Object.fromEntries([...document.querySelectorAll('#panel li[data-thrust]')].map(li => [li.dataset.thrust, { text: li.textContent, remove: !!li.querySelector('[data-a="unthr"]'), buy: !!li.querySelector('[data-a="buythr"]') }]));
  });
});
Then('it lists her/his/their strafe engines and her/his/their forward engine as fitted', function () {
  for (const k of ['side', 'retro']) assert.match(this.engines[k].text, /fitted/, k);
});
Then('it offers to remove neither', function () {
  for (const k of ['side', 'retro']) assert.deepEqual({ remove: this.engines[k].remove, buy: this.engines[k].buy }, { remove: false, buy: false }, k);
});
Then(/^(?:her|his|their) console has no (.+ HUD)$/, async function (name) {
  const r = await this.play(() => { const huds = (G.p.huds || []).map(k => HUDS[k].name); STORY.undock(); UI.ship('ship'); const t = document.querySelector('#panel .huds').textContent; UI.close(); return { huds, t }; });
  assert.ok(!r.huds.includes(name), r.huds.join(', ')); assert.ok(!r.t.includes(name), r.t);
});

// ---------- the outfitter: missiles ----------
const WARHEADS = { conventional: 'conv', nuclear: 'nuke', antimatter: 'anti' };
const kind = (guided, wh) => `${WARHEADS[wh]}-${guided === 'guided' ? 'g' : 'u'}`;
When(/^(?:she|he|they) buys? (\d+) (guided|unguided) (conventional|nuclear|antimatter) missiles? at the outfitter$/, function (n, guided, wh) {
  return act(this, (k, n) => { STORY.click('tab', 'outfit'); for (let i = 0; i < n; i++) STORY.click('buymis', `${k}:1`); }, kind(guided, wh), +n);
});
When(/^(?:she|he|they) buys? (guided|unguided) (conventional|nuclear|antimatter) missiles by the handful$/, async function (guided, wh) {
  const k = kind(guided, wh);
  this.handful = await act(this, k => {
    STORY.click('tab', 'outfit');
    const b = [...document.querySelectorAll(`#panel [data-a="buymis"][data-v^="${k}:"]`)].find(b => b.dataset.v !== `${k}:1`);
    if (!b) throw new Error('the outfitter offers no handful');
    const before = G.p.mag[k] || 0; STORY.click('buymis', b.dataset.v);
    return { asked: +b.dataset.v.split(':')[1], got: (G.p.mag[k] || 0) - before };
  }, k);
  assert.ok(this.handful.asked > 1 && this.handful.got === this.handful.asked, JSON.stringify(this.handful));
});
Then(/^(?:her|his|their) launcher is set to fire (guided|unguided) (conventional|nuclear|antimatter) missiles$/, async function (guided, wh) {
  assert.equal(await this.play(() => G.p.msel), kind(guided, wh));
});
Then(/^(?:her|his|their) magazine holds (\d+) guided and (\d+) unguided (conventional|nuclear|antimatter) missiles$/, async function (g, u, wh) {
  assert.deepEqual(await this.play(() => G.p.mag), { [kind('guided', wh)]: +g, [kind('unguided', wh)]: +u });
});
Then(/^the outfitter sells (?:her|him|them) no more, as an? (.+)'s magazine holds (\d+)$/, async function (hull, n) {
  const r = await this.play(() => ({ hull: HULL[G.p.hull].name, room: launcher().mag, aboard: magCount(), open: [...document.querySelectorAll('#panel [data-a="buymis"]')].filter(b => !b.disabled).length, text: STORY.panelText() }));
  assert.deepEqual({ hull: r.hull, room: r.room, aboard: r.aboard, open: r.open }, { hull, room: +n, aboard: +n, open: 0 });
  assert.ok(r.text.includes(`Missiles (${n}/${n})`), 'the outfitter\'s count of missiles');
});

// ---------- the services desk: repairs and data ----------
Given('her/his/their hull has taken {int} points of damage', async function (n) {
  this.hull0 = await this.play(n => { P.armor = P.st.maxArmor - n; UI.renderAny(); return P.armor; }, n);
  assert.ok(this.hull0 > 0, 'that would have destroyed her ship');
});
When('{captain} has/have the hull repaired at the services desk', function (c) { return act(this, press, 'repair', null, 'services'); });
Then('her/his/their hull is sound', async function () {
  const r = await this.play(() => ({ armor: P.armor, max: P.st.maxArmor, desk: STORY.button('repair').textContent, shut: STORY.button('repair').disabled }));
  assert.deepEqual(r, { armor: r.max, max: r.max, desk: 'Hull intact', shut: true });
});
Then('{int} points of damage are mended and {int} remain', async function (mended, left) {
  const r = await this.play(() => ({ armor: P.armor, max: P.st.maxArmor }));
  assert.equal(r.armor - this.hull0, mended); assert.equal(r.max - r.armor, left);
});
Then('{captain} has/have no credits left and is/are not in debt', async function (c) { assert.equal(await this.play(() => G.p.credits), 0); });
Given('{captain} carries/carry survey data worth {amount} credits', function (c, n) { return this.play(n => { G.p.data = n; UI.renderAny(); }, n); });
When('{captain} sells/sell her/his/their data at the cartography office', function (c) { return act(this, press, 'selldata', null, 'services'); });
When('{captain} docks/dock at a research station and sells/sell her/his/their data at the cartography office', async function (c) {
  const port = await this.play(() => {
    let port = null;
    for (const s of [SYS(G.sys)].concat(nearSystems(8, 300))) { port = s.locs.find(l => l.settle && l.dock && l.econ === 'research' && l.hazard <= pstats().env && rep(l.owner) > -30); if (port) break; }
    if (!port) return null;
    STORY.dockAt(port); STORY.click('tab', 'services');
    return { name: port.sname, econ: PORT.loc.econ, tether: PORT.tether, text: STORY.panelText() };
  });
  assert.ok(port, 'no research station within eight jumps');
  assert.deepEqual({ econ: port.econ, tether: port.tether }, { econ: 'research', tether: false }, port.name);
  assert.match(port.text, /Research stations pay 30% more\./);
  await act(this, press, 'selldata', null, 'services');
});
Then('{captain} has/have no data left to sell', async function (c) {
  const r = await this.play(() => ({ data: G.p.data, desk: STORY.button('selldata').textContent, shut: STORY.button('selldata').disabled, text: STORY.panelText() }));
  assert.deepEqual({ data: r.data, desk: r.desk, shut: r.shut }, { data: 0, desk: 'No data to sell', shut: true });
  assert.ok(r.text.includes(`Data sold for ${(this.purse.after - this.purse.before).toLocaleString('en-US')} cr.`), 'the desk\'s receipt');
});

// ---------- the services desk: shore leave ----------
// (the wages and the food eaten are checked by the crew's upkeep steps in contracts.js)
const ledger = () => ({ credits: G.p.credits, cargo: Object.assign({}, G.p.cargo), morale: G.p.morale, day: G.day, heard: G.events.filter(e => G.known[e.id] != null).map(e => e.id) });
When(/^(?:she|he|they) rests? (1|5) days? at the services desk$/, async function (n) {
  this.before = await this.play(ledger);
  await this.play(press, 'rest', n, 'services');
  this.after = await this.play(ledger);
  this.rested = +n;
});
Then(/^the calendar has moved on (\d+) days?$/, function (n) { assert.ok(Math.abs(this.after.day - this.before.day - n) < 1e-9, `${this.before.day} -> ${this.after.day}`); });
Then('her/his/their crew\'s morale is {int}', function (n) { assert.ok(Math.abs(this.after.morale - n) < 1e-9, `morale ${this.after.morale}`); });
Given('news of a famine in a neighbouring system is {int} days short of reaching the capital', async function (n) {
  const r = await this.play(n => {
    const nb = links(G.sys).map(e => ({ id: e.to, lag: newsLag(e.to, G.sys) })).sort((a, b) => a.lag - b.lag)[0];
    const e = STORY.mem.event = STORY.breakNews('famine', nb.id, { t: G.day + n - nb.lag });
    return { lag: nb.lag, due: e.t + nb.lag - G.day, heard: G.known[e.id] != null, here: knows(e, G.sys) };
  }, n);
  assert.ok(r.lag > n, `the nearest neighbour is ${r.lag} days of lightlag away`);
  assert.deepEqual({ due: Math.round(r.due * 1e6) / 1e6, heard: r.heard, here: r.here }, { due: n, heard: false, here: false });
});
const heard = world => world.play(() => G.known[STORY.mem.event.id] != null);
Then('{captain} has/have not heard of the famine', async function (c) { assert.equal(await heard(this), false); });
Then('{captain} has/have heard of the famine', async function (c) { assert.equal(await heard(this), true); });
Then('the services desk says how many new items of news arrived', async function () {
  const fresh = this.after.heard.filter(id => !this.before.heard.includes(id)).length, text = await this.play(() => STORY.panelText());
  assert.ok(fresh >= 1, 'no news arrived');
  assert.ok(text.includes(`You rest ${this.rested} days. ${fresh} new item${fresh > 1 ? 's' : ''} of news arrived.`), text.slice(0, 400));
});

// ---------- capital ships: people ----------
const people = () => ({ marines: marines(), residents: residents().filter(r => r.k === 'habitat').reduce((a, r) => a + r.n, 0), from: [...new Set(folk().filter(f => f.sp).map(f => f.sp))], paid: G.p.marinePaid || 0, notes: PORT.notes.slice(), text: STORY.panelText() });
When('{captain} recruits/recruit marines at a(n) {word} port', async function (c, who) {
  await outfitterOf(this, who); await act(this, press, 'recruit', 'barracks', 'outfit');
  this.people = await this.play(people);
});
When('{captain} invites/invite residents at a(n) {word} port', async function (c, who) {
  await outfitterOf(this, who); await act(this, press, 'recruit', 'habitat', 'outfit');
  this.people = await this.play(people);
});
Then(/^([\d,]+) (\w+) (marines report|residents move) aboard, at no charge$/, function (n, who, what) {
  const p = this.people, count = +n.replace(/,/g, '');
  assert.equal(what === 'marines report' ? p.marines : p.residents, count); assert.deepEqual(p.from, [PEOPLE[who]]);
  assert.ok(p.notes.some(t => t.startsWith(`${n} ${who} ${what} aboard.`)), p.notes.join(' | '));
  assert.ok(p.text.includes(`${n} ${who} ${what} aboard.`), 'the outfitter\'s note');
  assert.equal(this.purse.after, this.purse.before, 'the purse');
});
Then(/^(?:she|he|they) (?:has|have) paid (?:her|his|their) (\w+) marines nothing, as they serve for free$/, async function (who) {
  const r = await this.play(() => ({ marines: marines(), paid: G.p.marinePaid || 0 }));
  assert.deepEqual(r, { marines: this.people.marines, paid: this.people.paid });
});
Given('{captain} flies/fly a(n) {capital} with an empty Habitat module', async function (c, hull) {
  const r = await this.play(hull => {
    const p = G.p, h = HULL[hull];
    p.hull = hull; p.pods = 0; p.quarters = 0; p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length); p.cd = [];
    fitHull(hull); p.mods.push('habitat'); p.cargo.food = Math.max(p.cargo.food || 0, 400);
    syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; P.energy = P.st.energyMax;
    return { homes: folk().filter(f => f.k === 'habitat').length, residents: residents().filter(r => r.k === 'habitat').length };
  }, hull);
  assert.deepEqual(r, { homes: 1, residents: 0 });
});
When('{captain} fits/fit a Barracks module and a Habitat module at a(n) {word} port', async function (c, who) {
  await outfitterOf(this, who);
  await act(this, () => { STORY.click('buyf', 'barracks'); STORY.click('buyf', 'habitat'); });
  this.people = await this.play(people);
});
Then(/^the outfitter tells (?:her|him|them) that ([\d,]+) (\w+) marines report aboard and ([\d,]+) (\w+) residents move aboard$/, function (m, who, n, who2) {
  const p = this.people;
  assert.deepEqual({ marines: p.marines, residents: p.residents, from: p.from }, { marines: +m.replace(/,/g, ''), residents: +n.replace(/,/g, ''), from: [PEOPLE[who]] });
  for (const t of [`${m} ${who} marines report aboard.`, `${n} ${who2} residents move aboard.`]) assert.ok(p.text.includes(t), `the outfitter never said "${t}": ${p.notes.join(' | ')}`);
});
Then(/^(?:her|his|their) ship's record lists ([\d,]+) (\w+) marines and ([\d,]+) (\w+) residents$/, async function (m, who, n, who2) {
  this.record = await aboard(this);
  assert.ok(this.record.includes(`Barracks: ${m} ${who} marines`), this.record); assert.ok(this.record.includes(`Habitat: ${n} ${who2} residents`), this.record);
});
Then(/^it gives their rent as (\d+) credits per thousand a day, by (\w+) custom$/, function (rent, who) {
  assert.ok(this.record.includes(`(${rent} per thousand, ${who} custom)`), this.record);
});
Then('{amount} residents remain aboard', async function (n) {
  assert.equal(await this.play(() => residents().reduce((a, r) => a + r.n, 0)), n);
});
Then('{captain} has/have no drones aboard', async function (c) {
  assert.deepEqual(await this.play(() => ({ drones: dronesAboard(), room: droneCap(), mods: G.p.mods.filter(m => m === 'drones').length })), { drones: 0, room: 0, mods: 0 });
});

// ---------- capital ships: the hangar ----------
Given('{captain} has/have lost one of her/his/their {int} {word} escorts', async function (c, n, name) {
  const r = await this.play(() => { const h = HULL[G.p.hull].hangar; G.p.craft = h[1] - 1; UI.renderAny(); return { room: h[1], craft: CRAFT[h[0]].name, aboard: G.p.craft }; });
  assert.deepEqual(r, { room: n, craft: `${name} escort`, aboard: n - 1 });
});
When('{captain} buys/buy a(n) {word} escort at the shipyard', function (c, name) { return act(this, press, 'buycraft', null, 'yard'); });
Then('her/his/their hangar holds {int} of {int} escorts', async function (n, room) {
  const r = await this.play(() => ({ aboard: G.p.craft, room: HULL[G.p.hull].hangar[1], text: STORY.panelText() }));
  assert.deepEqual({ aboard: r.aboard, room: r.room }, { aboard: n, room });
  assert.match(r.text, new RegExp(`Hangar \\(${n}/${room} `), 'the shipyard\'s count of escorts');
});
Then('the shipyard sells her/him/them no more', async function () {
  assert.equal(await this.play(() => STORY.button('buycraft').disabled), true);
});
