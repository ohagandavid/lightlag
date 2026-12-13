'use strict';
// Shared gates: every gate pairs with exactly one far gate; crowded neighbours share gates.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Runs inside the page: the gate at the far end of gate g (standing in system sid).
const FAR = `(sid, g) => { const fs = SYS(g.far); return fs.locs.find(l => l.type === 'gate' && l.pair === g.pair) || null; }`;

When('the navigator surveys every gate within six jumps of the capital', async function () {
  this.survey = await this.play(FAR => {
    const far = eval(FAR), out = { n: 0, bad: [] }, bad = m => out.bad.length < 10 && out.bad.push(m);
    for (const s of nearSystems(6, 300)) for (const g of s.locs.filter(l => l.type === 'gate')) {
      out.n++;
      const across = g.links.filter(t => !g.serves.includes(t)), farHubs = new Set(across.map(t => g.built || stub(s.id).deep || stub(t).deep ? t : hubOf(stub(t))));
      if (farHubs.size !== 1 || !farHubs.has(g.far)) bad(`${g.name} in ${s.name} reaches ${farHubs.size} far gates`);
      const f = far(s.id, g);
      if (!f) { bad(`${g.name} in ${s.name}: no far gate`); continue; }
      if (!f.serves.includes(g.far) && f.sys !== g.far) bad(`${g.name}: far gate not at the far end`);
      if (!g.serves.includes(f.far) && f.far !== s.id) bad(`${g.name} in ${s.name}: far gate ${f.name} does not lead back`);
      if (f.cls !== g.cls) bad(`${g.name} is ${GATECLS[g.cls].sz} but ${f.name} is ${GATECLS[f.cls].sz}`);
    }
    return out;
  }, FAR);
});
Then('every gate leads to exactly one far gate', function () {
  assert.ok(this.survey.n > 50, `only ${this.survey.n} gates`);
  assert.deepEqual(this.survey.bad.filter(m => !/lead back|sz|is (small|medium|large)/.test(m)), []);
});
Then('that far gate leads back to it', function () { assert.deepEqual(this.survey.bad.filter(m => /lead back/.test(m)), []); });
Then('the two gates are the same size', function () { assert.deepEqual(this.survey.bad.filter(m => / is (small|medium|large) but /.test(m)), []); });

// A group of systems sharing gates, within eight jumps.
const SHARED = `() => { for (const s of nearSystems(8, 400)) { const m = groupOf(s.id); if (m.length > 1) return m; } return null; }`;
When('{captain} looks/look at a crowded region on the gate map', async function (c) {
  this.group = await this.play(SHARED => {
    const m = eval(SHARED)(); if (!m) return null;
    STORY.press('KeyM'); MAP.sel = m[0]; UI.mapSide(); STORY.frames(2); STORY.press('KeyM');
    return m.map(id => ({ id, gates: SYS(id).locs.filter(l => l.type === 'gate').map(l => ({ name: l.name, pair: l.pair, far: l.far, serves: l.serves })) }));
  }, SHARED);
  assert.ok(this.group, 'no shared gates within eight jumps');
});
Then('some gates serve two or more systems', function () {
  assert.ok(this.group[0].gates.some(g => g.serves.length >= 2));
});
Then('a shared gate stands in every system it serves, under the same name', function () {
  const [first, ...rest] = this.group;
  for (const g of first.gates.filter(g => g.serves.length > 1)) for (const o of rest) {
    const same = o.gates.find(x => x.pair === g.pair);
    assert.ok(same, `${g.name} is missing from ${o.id}`); assert.equal(same.name, g.name);
  }
});
Then('none of the systems it serves has a second gate to the same far gate', function () {
  for (const s of this.group) { const pairs = s.gates.map(g => g.pair); assert.equal(new Set(pairs).size, pairs.length, `two gates share a pair in ${s.id}`); }
});

Given('{captain} has/have cast off from a system whose gate leads to a shared gate', async function (c) {
  const r = await this.play(() => {
    for (const s of nearSystems(8, 400)) for (const g of s.locs.filter(l => l.type === 'gate' && !l.built)) {
      const across = g.links.filter(t => !g.serves.includes(t));
      if (across.length < 2 || !fitsRing(g.cls) || linkCond(g.pair) < 0.4) continue;
      STORY.visit(s.id); G.p.wards = 99; G.p.cargo.food = 400; G.route = [];
      STORY.mem.gate = g.id; STORY.mem.across = across; STORY.mem.farName = g.farName;
      return true;
    }
    return false;
  });
  assert.ok(r, 'no gate within eight jumps leads to a shared gate');
});
Given('{captain} is/are lined up at that gate, with no route plotted', function (c) {
  return this.play(() => { F.ents = []; G.route = []; STORY.parkBeside(locById(STORY.mem.gate)); STORY.frames(5); });
});
Then('the gate names its one far gate', async function () {
  const r = await this.play(() => ({ open: UI.open, text: STORY.panelText(), far: STORY.mem.farName }));
  assert.equal(r.open, 'gate'); assert.ok(r.text.includes(r.far), `"${r.far}" not in: ${r.text.slice(0, 300)}`);
});
Then('asks him/her/them to pick one of the systems that far gate serves', async function () {
  const r = await this.play(() => ({ picks: [...document.querySelectorAll('#panel [data-a="gatejump"]')].map(b => b.dataset.v), across: STORY.mem.across }));
  for (const t of r.across) assert.ok(r.picks.includes(t), `${t} is not offered`);
});
When('{captain} picks/pick one of them and the crossing ends', function (c) {
  return this.play(() => {
    const to = STORY.mem.across[STORY.mem.across.length - 1];
    STORY.mem.to = to; document.querySelector(`#panel [data-a="gatejump"][data-v="${to}"]`).click(); STORY.frames(5);
    if (F.transit) STORY.crossing();
  });
});
Then('{captain} has/have arrived in the system he/she/they picked', async function (c) {
  const r = await this.play(() => ({ sys: G.sys, to: STORY.mem.to, dead: !!F.dead }));
  assert.equal(r.dead, false); assert.equal(r.sys, r.to);
});

Given('{captain} is/are in a system that shares its gates with a neighbour', async function (c) {
  const m = await this.play(SHARED => { const m = eval(SHARED)(); if (m) { STORY.visit(m[0]); STORY.mem.sib = m[1]; } return m; }, SHARED);
  assert.ok(m, 'no shared gates within eight jumps');
});
When('{captain} plots/plot a route to that neighbour', function (c) {
  return this.play(() => {
    STORY.undock(); STORY.press('KeyM'); MAP.sel = STORY.mem.sib; UI.mapSide(); STORY.click('route', STORY.mem.sib); STORY.press('KeyM');
  });
});
Then('the route is a single crossing through the shared gate, of a day or two', async function () {
  const r = await this.play(() => { const e = linkBetween(G.sys, STORY.mem.sib), g = gateFor(SYS(G.sys), STORY.mem.sib); return { route: G.route.slice(), sib: STORY.mem.sib, days: e && e.days, local: e && e.local, shared: g && g.serves.includes(G.sys) && g.serves.includes(STORY.mem.sib) }; });
  assert.deepEqual(r.route, [r.sib]); assert.equal(r.local, true); assert.equal(r.shared, true);
  assert.ok(r.days >= 1 && r.days <= 2, `${r.days} days`);
});

Then('each gate in the system is a standard gate serving only this system', async function () {
  const g = await this.play(() => STORY.here().locs.filter(l => l.type === 'gate').map(l => ({ cls: l.cls, serves: l.serves, sys: G.sys })));
  assert.ok(g.length > 0);
  for (const x of g) { assert.equal(x.cls, 1); assert.deepEqual(x.serves, [x.sys]); }
});
Then('it leads to one neighbouring system', async function () {
  const g = await this.play(() => STORY.here().locs.filter(l => l.type === 'gate').map(l => l.links));
  for (const l of g) assert.equal(l.length, 1);
});

Given('{captain} flies/fly a Concord Fleet Carrier carrying a small gate', function (c) {
  return this.play(() => {
    const p = G.p, h = HULL.concord;
    p.hull = 'concord'; p.pods = 0; p.quarters = 0; p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length); p.cd = [];
    fitHull('concord'); syncP(); p.cargo.food = 400; p.gatekits = [{ kit: 'small', from: U.start, d: G.day }];
  });
});
When('{captain} sets/set the gate down', function (c) {
  return this.play(() => {
    STORY.undock(); const k = G.p.gatekits[0];
    if (linkBetween(G.sys, k.from)) k.from = nearSystems(12, 600).map(s => s.id).find(id => id !== G.sys && !linkBetween(G.sys, id));
    const R = STORY.here().gateR * 0.6; P.x = R; P.y = 0; P.vx = P.vy = 0; // clear of every gate
    const e = setDownGate(0, null); if (e) throw new Error(e);
    STORY.mem.newGate = STORY.here().locs.filter(l => l.type === 'gate' && l.built).pop().id; STORY.mem.from = k.from;
  });
});
Then('the new gate serves only this system', async function () {
  const r = await this.play(() => { const g = locById(STORY.mem.newGate); return { serves: g.serves, sys: G.sys, links: g.links, from: STORY.mem.from }; });
  assert.deepEqual(r.serves, [r.sys]); assert.deepEqual(r.links, [r.from]);
});
Then('it is paired with exactly one gate', async function () {
  const r = await this.play(() => { const g = locById(STORY.mem.newGate), far = SYS(g.far).locs.filter(l => l.type === 'gate' && l.links.includes(G.sys)); return { n: far.length, links: far.map(f => f.links) }; });
  assert.equal(r.n, 1); assert.deepEqual(r.links, [[await this.play(() => G.sys)]]);
});
