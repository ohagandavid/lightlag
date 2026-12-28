'use strict';
// Shared gates: every gate pairs with exactly one far gate; crowded stars are bound into
// multiple-star groups that share one big map, with life crowding toward the gates.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When('the navigator surveys every gate within six jumps of the capital', async function () {
  this.survey = await this.play(() => {
    const out = { n: 0, bad: [] }, bad = m => out.bad.length < 10 && out.bad.push(m);
    for (const s of nearSystems(6, 300)) for (const g of s.locs.filter(l => l.type === 'gate')) {
      out.n++;
      if (g.links.length !== 1 || g.far !== g.links[0]) bad(`${g.name} in ${s.name} leads to ${g.links.length} places`);
      const fs = SYS(g.far), f = fs.locs.filter(l => l.type === 'gate' && l.pair === g.pair);
      if (f.length !== 1) { bad(`${g.name} in ${s.name}: ${f.length} far gates`); continue; }
      if (f[0].far !== s.id || f[0].links.join() !== s.id) bad(`${g.name} in ${s.name}: far gate ${f[0].name} does not lead back`);
      if (f[0].cls !== g.cls) bad(`${g.name} is ${GATECLS[g.cls].sz} but ${f[0].name} is ${GATECLS[f[0].cls].sz}`);
    }
    return out;
  });
});
Then('every gate leads to exactly one far gate', function () {
  assert.ok(this.survey.n > 50, `only ${this.survey.n} gates`);
  assert.deepEqual(this.survey.bad.filter(m => !/lead back| but /.test(m)), []);
});
Then('that far gate leads back to it', function () { assert.deepEqual(this.survey.bad.filter(m => /lead back/.test(m)), []); });
Then('the two gates are the same size', function () { assert.deepEqual(this.survey.bad.filter(m => / but /.test(m)), []); });

// A member of a multiple-star group within eight jumps: with a gate of its own (gated), or any.
const GROUP = `gated => { for (const s of nearSystems(8, 400)) { if (groupOf(s.id).length < 2) continue; if (!gated || s.locs.some(l => l.type === 'gate')) return s.id; } return null; }`;
Given('{captain} has/have cast off from a system in a multiple-star group', async function (c) {
  const id = await this.play(GROUP => { const id = eval(GROUP)(true); if (id) { STORY.visit(id); G.p.wards = 99; G.p.cargo.food = 400; } return id; }, GROUP);
  assert.ok(id, 'no multiple-star group within eight jumps');
});
Given('{captain} is/are lined up at one of its gates, with no route plotted', function (c) {
  return this.play(() => {
    const g = STORY.here().locs.find(l => l.type === 'gate'); STORY.mem.gate = g.id; STORY.mem.far = g.far; STORY.mem.pair = g.pair;
    F.ents = []; G.route = []; STORY.parkBeside(g); STORY.frames(5);
  });
});
When('{captain} presses/press J and the crossing ends', function (c) {
  return this.play(() => { STORY.press('KeyJ'); STORY.mem.open = UI.open; STORY.frames(5); if (F.transit) STORY.crossing(); });
});
Then('{captain} has/have come out of the gate\'s one far gate, in the far gate\'s system', async function (c) {
  const r = await this.play(() => {
    const g = SYS(G.sys).locs.find(l => l.type === 'gate' && l.pair === STORY.mem.pair), p = g && locPos(g, G.day);
    return { open: STORY.mem.open, sys: G.sys, far: STORY.mem.far, near: p ? hyp(P.x - p.x, P.y - p.y) : null, dead: !!F.dead };
  });
  assert.notEqual(r.open, 'gate', 'the gate asked where to go'); assert.equal(r.dead, false);
  assert.equal(r.sys, r.far); assert.ok(r.near != null && r.near < 1500, `came out ${r.near} from the far gate`);
});

Given('{captain} is/are in a system in a multiple-star group', async function (c) {
  const id = await this.play(GROUP => { const id = eval(GROUP)(false); if (id) { STORY.visit(id); G.p.cargo.food = 400; } return id; }, GROUP);
  assert.ok(id, 'no multiple-star group within eight jumps');
});
Then('the other stars of the group show on his/her/their map and minimap, tens of AU away', async function () {
  const r = await this.play(() => {
    const s = STORY.here(), fars = s.locs.filter(l => l.type === 'farstar'), suns = [];
    return { group: groupOf(G.sys).length, fars: fars.map(l => ({ to: l.to, au: hyp(l.centre.x, l.centre.y) / AU, sun: !!l.sun })), side: (() => { STORY.press('KeyM'); MAP.sel = fars[0] && fars[0].to; UI.mapSide(); const t = $side.textContent; STORY.press('KeyM'); return t; })() };
  });
  assert.equal(r.fars.length, r.group - 1);
  for (const f of r.fars) { assert.ok(f.au >= 30 && f.au <= 200, `${f.au.toFixed(0)} AU away`); assert.ok(f.sun); }
  assert.match(r.side, /crawl/);
});
Then('each of the group\'s gates stands beside only one of its stars', async function () {
  const r = await this.play(() => {
    const ids = groupOf(G.sys), seen = {};
    for (const id of ids) for (const g of SYS(id).locs.filter(l => l.type === 'gate' && !l.built)) seen[g.pair] = (seen[g.pair] || 0) + 1;
    return Object.values(seen);
  });
  assert.ok(r.length > 0); for (const n of r) assert.equal(n, 1);
});

When('{captain} plots/plot a route to a neighbouring star of the group', function (c) {
  return this.play(() => {
    const sib = groupOf(G.sys).find(id => id !== G.sys); STORY.mem.sib = sib;
    STORY.undock(); STORY.press('KeyM'); MAP.sel = sib; UI.mapSide(); STORY.click('route', sib); STORY.press('KeyM');
  });
});
Then('the route crosses no gate', async function () {
  const r = await this.play(() => ({ route: G.route.slice(), sib: STORY.mem.sib, crawl: !!linkBetween(G.sys, STORY.mem.sib).crawl, nav: F.nav && F.nav.type }));
  assert.deepEqual(r.route, [r.sib]); assert.ok(r.crawl); assert.equal(r.nav, 'farstar');
});
When('{captain} follows/follow it on autopilot', function (c) {
  return this.play(() => {
    STORY.mem.d0 = G.day; STORY.mem.gated = false; STORY.mem.mini = []; F.ents = []; F.shots = []; P.vx = P.vy = 0;
    if (!F.auto) STORY.press('KeyZ');
    STORY.framesUntil(() => {
      F.ents = []; F.shots = []; if (F.transit) STORY.mem.gated = true;
      if (F.miniView === 'group') STORY.mem.mini.push({ sys: G.sys, out: hyp(P.x, P.y) / STORY.here().extent });
      return G.sys === STORY.mem.sib && !F.auto;
    }, 'the ship to crawl to the next star', 40000, 1000 / 30);
  });
});
Then('while he/she/they is/are out between the stars the minimap shows the whole group, both suns and his/her/their ship crossing between them', async function () {
  const m = await this.play(() => ({ mini: STORY.mem.mini, from: STORY.mem.sib, now: F.miniView }));
  assert.ok(m.mini.length > 20, `the group minimap showed for only ${m.mini.length} frames`);
  assert.ok(m.mini.some(x => x.sys !== m.from) && m.mini.some(x => x.sys === m.from), 'the group minimap did not show on both sides of the midpoint');
  assert.ok(m.mini.every(x => x.out > 1), 'the group minimap showed inside a system');
  assert.equal(m.now, 'system', 'back among the planets, the minimap is still on the group');
});
Then('he/she/they flies/fly there on his/her/their own engines, taking several days', async function () {
  const r = await this.play(() => ({ days: G.day - STORY.mem.d0, transit: !!F.transit }));
  assert.ok(r.days >= 3 && r.days <= 30, `${r.days.toFixed(1)} days`); assert.equal(r.transit, false);
});
Then('he/she/they arrives/arrive among that star\'s planets and stations, with no gate crossed', async function () {
  // among the planets and stations: inside the ring of gates, or beside a port that lies beyond it
  const r = await this.play(() => ({ sys: G.sys, sib: STORY.mem.sib, r: hyp(P.x, P.y) / AU, gateR: STORY.here().gateR / AU, gated: STORY.mem.gated,
    besidePort: STORY.here().locs.some(l => l.settle && hyp(locPos(l, G.day).x - P.x, locPos(l, G.day).y - P.y) < 600) }));
  assert.equal(r.sys, r.sib); assert.ok(r.r < r.gateR || r.besidePort, `${r.r.toFixed(1)} AU out`); assert.equal(r.gated, false);
});
Then('the autopilot brings him/her/them in to the star\'s main port, not out to the edge of the system', async function () {
  const r = await this.play(() => {
    const s = STORY.here(), ports = s.locs.filter(l => l.settle && l.dock && l.type !== 'node').sort((p, q) => q.pop - p.pop), n = F.nav, p = n && locPos(n, G.day);
    return { nav: n && n.id, port: ports[0] && ports[0].id, planet: n && n.type === 'planet', near: p ? hyp(P.x - p.x, P.y - p.y) : null };
  });
  if (r.port) assert.equal(r.nav, r.port); else assert.ok(r.planet, 'no port, and not brought to a world either');
  assert.ok(r.near < 600, `${Math.round(r.near)} units from where the autopilot was taking him`);
});

When('the navigator compares the stars of every multiple-star group within eight jumps', async function () {
  this.tc = await this.play(() => {
    const k = { town: { n: 0, pop: 0, set: 0, empty: 0, busy: 0 }, country: { n: 0, pop: 0, set: 0, empty: 0, busy: 0 } };
    for (const s of nearSystems(8, 400)) {
      if (!s.town) continue; const t = k[s.town], st = s.locs.filter(l => l.settle); t.n++; t.set += st.length; t.pop += st.reduce((a, l) => a + l.pop, 0);
      if (!INHABITED.includes(s.status)) t.empty++; if (st.length >= 3) t.busy++;
    }
    return k;
  });
});
Then('the stars hugging a gate are the towns: more people and more stations, docks and works', function () {
  const { town: t, country: c } = this.tc;
  assert.ok(t.n >= 10 && c.n >= 10, `${t.n} towns, ${c.n} country stars`);
  assert.ok(t.pop / t.n > 5 * c.pop / c.n, 'towns are not much more populous');
  assert.ok(t.set / t.n > 1.5 * c.set / c.n, 'towns do not have more settlements');
});
Then('the stars with no gate of their own are the countryside: fewer people, fewer settlements, more of them empty', function () {
  const { town: t, country: c } = this.tc;
  assert.ok(c.empty / c.n > 1.5 * t.empty / t.n, `${c.empty}/${c.n} country stars empty vs ${t.empty}/${t.n} towns`);
});
Then('now and then a far star is busy anyway', function () {
  assert.ok(this.tc.country.busy > 0, 'no busy country star');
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
    if (k.from === G.sys || linkBetween(G.sys, k.from)) k.from = nearSystems(12, 600).map(s => s.id).find(id => id !== G.sys && !linkBetween(G.sys, id));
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
  const r = await this.play(() => { const g = locById(STORY.mem.newGate), far = SYS(g.far).locs.filter(l => l.type === 'gate' && l.links.includes(G.sys)); return { n: far.length, links: far.map(f => f.links), sys: G.sys }; });
  assert.equal(r.n, 1); assert.deepEqual(r.links, [[r.sys]]);
});
