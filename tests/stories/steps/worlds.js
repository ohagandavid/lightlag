'use strict';
// Places: worlds to land on, derelicts, harsh habitats, and the gates between systems.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- worlds, derelicts and habitats ----------
const findPlace = what => async function () {
  const found = await this.play(what => {
    const tests = {
      world: l => l.type === 'planet' && !l.settle && !l.primitive && l.hazard >= 3 && l.hazard <= 4,
      derelict: l => l.type === 'derelict',
      harsh: l => l.settle && l.dock && l.hazard > pstats().env
    };
    for (const s of nearSystems(8, 300)) for (const l of s.locs) if (tests[what](l)) { STORY.mem.place = l.id; return locName(l); }
    return null;
  }, what);
  assert.ok(found, `no ${what} within eight jumps`);
};
Given('an uninhabited world of hazard 3 or 4 lies within eight jumps', findPlace('world'));
Given('a derelict drifts within eight jumps', findPlace('derelict'));
Given('a settlement too harsh for {captain}\'s crew lies within eight jumps', function (c) { return findPlace('harsh').call(this); });
Given('its people neither like nor dislike her/him/them', function () {
  return this.play(() => { G.rep[locById(STORY.mem.place).owner] = 0; });
});
When('{captain} flies/fly there and lands/docks/boards', function (c) {
  return this.play(() => { STORY.dockAt(locById(STORY.mem.place)); });
});
Then('{captain} cannot send a landing party', async function (c) {
  const r = await this.play(() => ({ open: UI.open, party: !!STORY.button('expedition') }));
  assert.deepEqual(r, { open: 'land', party: false });
});
When('{captain} lifts/lift off, refits/refit a Guild Pathfinder with an env-suit locker and a hardsuit bay, and lands/land again', function (c) {
  return this.play(() => {
    STORY.press('Escape'); G.p.hull = 'pathfinder'; G.p.mods = ['env1', 'env2']; syncP(); STORY.press('KeyE');
  });
});
Then('{captain} can send a landing party', async function (c) {
  assert.ok(await this.play(() => !!STORY.button('expedition')), 'no landing party button');
});
Then('when the party comes back the world counts as surveyed', async function () {
  const r = await this.play(() => { STORY.click('expedition', STORY.mem.place); return { surveyed: !!G.surveyed[STORY.mem.place], report: STORY.panelText() }; });
  assert.ok(r.surveyed, 'not surveyed'); assert.match(r.report, /Expedition report/);
});
Then('{captain} finds/find money aboard', async function (c) {
  const gain = await this.play(() => G.p.credits - STORY.mem.c0);
  assert.ok(gain > 0, `found ${gain} credits`);
});
When('{captain} casts/cast off and boards/board it again', function (c) {
  return this.play(() => { STORY.press('Escape'); STORY.mem.c1 = G.p.credits; STORY.press('KeyE'); });
});
Then('there is nothing left to take', async function () {
  const r = await this.play(() => ({ gain: G.p.credits - STORY.mem.c1, text: STORY.panelText() }));
  assert.equal(r.gain, 0); assert.match(r.text, /Stripped to the frames/);
});
Then('{captain} can only trade through a cargo tether', async function (c) {
  const r = await this.play(() => ({ tether: UI.tether, tabs: STORY.tabs() }));
  assert.deepEqual(r, { tether: true, tabs: ['overview', 'market'] });
});
Then('there is no cantina to visit', async function () {
  assert.ok(!(await this.play(() => STORY.tabs())).includes('cantina'));
});

// ---------- routes ----------
When('{captain} opens/open the map and plots/plot a route to a system five jumps away', async function (c) {
  this.route = await this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    const to = [...bfs(G.sys, 5, 300)].pop()[0];
    MAP.sel = to; UI.mapSide(); STORY.click('route', to); STORY.press('KeyM');
    STORY.mem.route = { to, n: G.route.length, hops: hops(G.sys, to), days: routeDays(), best: lag(G.sys, to) };
    return STORY.mem.route;
  });
});
Then('the route takes at least as many jumps as the gates require', function () {
  assert.ok(this.route.n >= this.route.hops, `${this.route.n} jumps for ${this.route.hops} hops`);
});
Then('it is no more than six days slower than the fastest possible', function () {
  const r = this.route;
  assert.ok(r.days >= r.best && r.days <= r.best + 6, `route ${r.days} days, fastest ${r.best}`);
});
When('{captain} follows/follow the route gate by gate', async function (c) {
  this.trip = await this.play(() => {
    const d0 = G.day; let guard = 0;
    while (G.route.length && guard++ < 100) { STORY.parkBeside(F.nav); STORY.press('KeyJ'); STORY.crossing(); if (F.dead) break; }
    return { arrived: G.sys === STORY.mem.route.to, elapsed: G.day - d0, dead: F.dead };
  });
});
Then('{captain} arrives/arrive after exactly the days the route promised', function (c) {
  assert.equal(this.trip.dead, false, 'lost on the way'); assert.equal(this.trip.arrived, true);
  assert.ok(Math.abs(this.trip.elapsed - this.route.days) < 1e-6, `${this.trip.elapsed} days for a ${this.route.days}-day route`);
});

// ---------- worn and failing links ----------
// Sets the link's condition by wearing it down (0 = collapsed), then presses J.
const setLink = (cond, o = {}) => function () {
  return this.play((cond, o) => {
    const m = STORY.mem; if (!m.key) { m.key = linkBetween(G.sys, m.to).key; m.from = G.sys; }
    const L = linkInfo(m.key), raw = L.base - L.decay * Math.max(0, G.day);
    G.wear[m.key] = raw - cond;
    if (o.wards != null) { G.p.wards = o.wards; F.gateWarn = null; }
    if (o.fail) { const chance = R.chance; R.chance = () => true; try { STORY.press('KeyJ'); } finally { R.chance = chance; } STORY.crossing(); }
    else STORY.press('KeyJ');
  }, cond, o);
};
When('the link has collapsed and {captain} presses/press J', function (c) { return setLink(0).call(this); });
Then('nothing happens: the ring is dark', async function () {
  const s = await this.play(() => ({ ...STORY.state(), from: STORY.mem.from }));
  assert.equal(s.transit, false); assert.equal(s.sys, s.from); assert.match(s.last, /collapsed/);
});
When('the link is failing, {captain} has/have no transit wards, and he/she/they presses/press J', function (c) { return setLink(0.1, { wards: 0 }).call(this); });
Then('{captain} is/are only warned', async function (c) {
  const s = await this.play(() => ({ ...STORY.state(), from: STORY.mem.from, warned: F.gateWarn === STORY.mem.key }));
  assert.equal(s.transit, false); assert.equal(s.sys, s.from); assert.equal(s.warned, true); assert.match(s.last, /Jump again to risk it/);
});
When('{captain} presses/press J again and the link gives way', function (c) { return setLink(0.1, { fail: true }).call(this); });
Then('her/his/their ship is lost in the throat of the gate', async function () {
  const s = await this.play(() => ({ ...STORY.state(), from: STORY.mem.from }));
  assert.equal(s.dead, true); assert.equal(s.sys, s.from);
});
When('{captain} tries/try again with one transit ward and the link gives way again', function (c) {
  return this.play(() => {
    const m = STORY.mem; F.dead = false; syncP(); P.armor = P.st.maxArmor; G.p.wards = 1;
    enterSystem(m.from); STORY.lineUpFor(m.to);
    const chance = R.chance; R.chance = () => true; try { STORY.press('KeyJ'); } finally { R.chance = chance; }
    STORY.crossing();
  });
});
Then('{captain} arrives/arrive with the ward burned out and her/his/their hull badly damaged', async function (c) {
  const s = await this.play(() => ({ ...STORY.state(), to: STORY.mem.to }));
  assert.equal(s.dead, false); assert.equal(s.sys, s.to); assert.equal(s.wards, 0);
  assert.ok(s.armor < s.maxArmor * 0.4, `hull at ${Math.round(s.armor)} of ${Math.round(s.maxArmor)}`);
});

// ---------- great gates and wards ----------
Given('{captain} is/are lined up at a gate that serves several systems, with no route plotted', async function (c) {
  const found = await this.play(() => {
    for (const s of nearSystems(10, 500)) {
      const g = s.locs.find(l => l.type === 'gate' && l.links.length > 1);
      if (g) { STORY.visit(s.id); G.route = []; STORY.parkBeside(g); return g.name; }
    }
    return null;
  });
  assert.ok(found, 'no gate within ten jumps serves several systems');
});
Then('the gate asks him/her/them to pick a destination', async function () {
  const r = await this.play(() => ({ open: UI.open, choices: document.querySelectorAll('#panel [data-a="gatejump"]').length }));
  assert.equal(r.open, 'gate'); assert.ok(r.choices > 1, `${r.choices} choices`);
});
Given('{captain} is/are docked at a friendly high-tech station with {amount} credits', async function (c, n) {
  const found = await this.play(n => {
    let l = null;
    for (const s of nearSystems(8, 300)) for (const y of s.locs) if (!l && y.settle && y.dock && ['hightech', 'research'].includes(y.econ) && y.hazard === 0) l = y;
    if (!l) return null;
    STORY.visit(l.sys); G.rep[l.owner] = 10; F.ents = []; STORY.dockAt(l);
    G.p.credits = n; UI.render(); return l.sname;
  }, n);
  assert.ok(found, 'no high-tech station within eight jumps');
});
When('{captain} buys/buy two transit wards at the services desk', function (c) {
  return this.play(() => { STORY.click('tab', 'services'); STORY.click('ward'); STORY.click('ward'); });
});
Then('{captain} has/have {int} transit wards and has/have paid {amount} credits', async function (c, n, paid) {
  const r = await this.play(() => ({ wards: G.p.wards, credits: G.p.credits }));
  assert.equal(r.wards, n); assert.equal(50000 - r.credits, paid);
});

// ---------- the gravitic assist ----------
Then('the gravitic assist is on', async function () { assert.equal(await this.play(() => G.grav), true); });
Then('every gate in the system lies at least {int} AU from the star', async function (au) {
  const d = await this.play(() => Math.min(...STORY.here().locs.filter(l => l.type === 'gate').map(l => hyp(l.fixed.x, l.fixed.y) / AU)));
  assert.ok(d >= au, `a gate at ${d.toFixed(2)} AU`);
});
Then('the gravitic assist is off and the screen still draws', async function () {
  assert.equal(await this.play(() => { STORY.frames(3); return G.grav; }), false);
});
