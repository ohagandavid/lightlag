'use strict';
// Capital ships: classes, life aboard, hangar escorts, gate sizes, the hyperdrive, the giant
// cylinder in the dark and the half-gate delivery; and jumping under fire.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- taking a capital ship ----------
Given('{captain} flies/fly a(n) {capital}', function (c, hull) {
  return this.play(hull => {
    const p = G.p, h = HULL[hull];
    p.hull = hull; p.pods = 0; p.quarters = 0; p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length); p.cd = [];
    fitHull(hull); syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; P.energy = P.st.energyMax;
    p.cargo.food = Math.max(p.cargo.food || 0, 400);
  }, hull);
});
Given('{captain} flies/fly a(n) {capital} with {int} raw ore and {int} refined metals in the hold', async function (c, hull, ore, metal) {
  await this.play(hull => { G.p.hull = hull; fitHull(hull); syncP(); }, hull);
  this.hold0 = await this.play((ore, metal) => { const p = G.p; p.cargo = { food: 40, ore, metal }; return Object.assign({}, p.cargo); }, ore, metal);
});

// ---------- the classes ----------
When('{captain} looks/look over the capital ships at the capital\'s shipyard', async function (c) {
  this.caps = await this.play(() => {
    STORY.dockAt(STORY.cylinder()); STORY.click('tab', 'yard');
    const cs = document.querySelector('#panel .capships'); if (cs && cs.previousElementSibling && cs.previousElementSibling.scrollIntoView) cs.previousElementSibling.scrollIntoView();
    const listed = [...document.querySelectorAll('#panel .capships article')].map(a => ({ name: a.querySelector('h3').textContent, stats: [...a.querySelectorAll('.stats li')].map(li => li.textContent) }));
    return { listed, hulls: HULLS.filter(h => h.cap).map(h => ({ id: h.id, name: h.name, cap: h.cap, mass: h.mass, cargo: h.cargo, ws: h.ws, power: h.power, hangar: h.hangar, works: h.works, gates: h.gates })), kits: GATEKIT };
  });
});
Then('they are listed as cruiser, fleet carrier and worldship class', function () {
  const cls = this.caps.listed.map(a => a.stats[0]);
  assert.deepEqual(cls, ['Cruiser class', 'Fleet carrier class', 'Worldship class'], JSON.stringify(this.caps.listed.map(a => a.name)));
});
Then('each class is heavier, carries more cargo, mounts more weapons and has a bigger power plant than the class below it', function () {
  const h = this.caps.hulls.sort((a, b) => a.cap - b.cap);
  for (let i = 1; i < h.length; i++) for (const k of ['mass', 'cargo', 'ws', 'power']) assert.ok(h[i][k] > h[i - 1][k], `${h[i].name} ${k} ${h[i][k]} vs ${h[i - 1][k]}`);
});
Then('each has a hyperdrive, a hangar, an ore refinery and a factory', function () {
  for (const a of this.caps.listed) {
    const t = a.stats.join(' | ');
    assert.match(t, /Hyperdrive/, a.name); assert.match(t, /Hangar/, a.name); assert.match(t, /Ore refinery/, a.name); assert.match(t, /Factory/, a.name);
  }
});
Then('the cruiser\'s hangar takes light craft, the fleet carrier\'s light and medium, and the worldship\'s any size', function () {
  assert.deepEqual(this.caps.hulls.map(h => h.hangar[0]), ['light', 'medium', 'large']);
  const t = this.caps.listed.map(a => a.stats.find(s => /Hangar/.test(s)));
  assert.match(t[0], /light craft/); assert.match(t[1], /light or medium/); assert.match(t[2], /any size/);
});
Then('the fleet carrier and the worldship have farms, and only the worldship has a city', function () {
  assert.deepEqual(this.caps.hulls.map(h => [h.works.includes('farm'), h.works.includes('city')]), [[false, false], [true, false], [true, true]]);
});
Then('the fleet carrier can carry one small gate, and the worldship two small gates or half of a medium gate', function () {
  const { hulls, kits } = this.caps;
  assert.equal(hulls[1].gates / kits.small.units, 1); assert.equal(hulls[2].gates / kits.small.units, 2); assert.equal(hulls[2].gates / kits.half.units, 1);
  assert.ok(hulls[1].gates < kits.half.units, 'a fleet carrier could carry half a medium gate');
});
Then('the cruiser carries no gates, and no ship can carry a large gate', function () {
  assert.equal(this.caps.hulls[0].gates, 0);
  assert.ok(Object.values(this.caps.kits).every(k => k.ring < 3), 'a large gate is for sale');
});

// ---------- life aboard ----------
When('ten days pass', function () { return this.play(() => STORY.days(10)); });
Then('the refinery has turned raw ore into refined metals', async function () {
  const c = await this.play(() => Object.assign({}, G.p.cargo));
  assert.ok((c.ore || 0) < this.hold0.ore, `ore ${c.ore}`);
  this.hold1 = c;
});
Then('the factory has turned refined metals into machinery', function () {
  const c = this.hold1;
  assert.ok((c.mach || 0) > 0, 'no machinery');
  // every refined metal made or loaded went to machinery, two to one
  assert.equal((c.metal || 0) + 2 * c.mach, this.hold0.metal + (this.hold0.ore - (c.ore || 0)) / 2);
});
Then('the farms have grown food for the crew', function () {
  assert.ok(this.hold1.food > this.hold0.food, `food ${this.hold1.food}, was ${this.hold0.food}`);
});

// ---------- escorts ----------
When('three raiders close in and open fire', function () {
  return this.play(() => {
    F.ents = []; for (let i = 0; i < 3; i++) { const e = STORY.near('raider', 'raider', 500 + i * 90, -200 + i * 150); e.hostP = true; }
    STORY.mem.escortShots = 0;
    for (let i = 0; i < 8 * 60; i++) { STORY.frames(1); P.vx = P.vy = 0; STORY.mem.escortShots += F.shots.filter(s => s.own && s.own.escort && s.life > s.w.range / s.w.speed - 0.02).length; }
  });
});
Then('her/his/their hangar launches escort craft that fly with her/him/them', async function () {
  const r = await this.play(() => ({ out: F.ents.filter(e => e.escort).length + F.ents.filter(e => e.escort && e.dead).length, craft: G.p.craft, near: F.ents.filter(e => e.escort).every(e => hyp(e.x - P.x, e.y - P.y) < 2500), msgs: STORY.msgs().join(' | ') }));
  assert.ok(r.out > 0, `no escorts out: ${r.msgs}`); assert.match(r.msgs, /Hangar doors open: 4/); assert.ok(r.near);
});
Then('the escorts fire on the raiders', async function () {
  assert.ok(await this.play(() => STORY.mem.escortShots) > 0, 'the escorts never fired');
});

// ---------- gates of different sizes ----------
When('{captain} flies/fly up to a small gate and presses/press J', async function (c) {
  const r = await this.play(() => {
    const g = STORY.here().locs.find(l => l.type === 'gate' && l.links.every(to => linkRing(linkBetween(G.sys, to)) < 2));
    if (!g) return null;
    STORY.parkBeside(g); STORY.frames(5); STORY.press('KeyJ');
    STORY.mem.gate = g.id; return { open: UI.open, n: g.links.length };
  });
  assert.ok(r, 'no small gate at the capital');
  this.gatePick = r;
});
Then('the gate lists its destinations', async function () {
  const n = await this.play(() => document.querySelectorAll('#panel [data-a="gatejump"]').length);
  assert.equal(this.gatePick.open, 'gate'); assert.equal(n, this.gatePick.n);
});
When('{captain} picks/pick one', function (c) {
  return this.play(() => { const b = document.querySelector('#panel [data-a="gatejump"]'); STORY.mem.to = b.dataset.v; b.click(); STORY.frames(5); });
});
Then('{captain} does/do not enter the gate, because her/his/their ship is too big for it', async function (c) {
  const r = await this.play(() => ({ transit: !!F.transit, sys: G.sys, start: U.homes.human, msgs: STORY.msgs().join(' | ') }));
  assert.equal(r.transit, false); assert.equal(r.sys, r.start); assert.match(r.msgs, /too big for this small gate/);
});
Then('the destination is set as her/his/their hyperdrive target', async function () {
  assert.equal(await this.play(() => G.hyper === STORY.mem.to), true);
});
// Finds a gate whose link has a ring of the given size, goes there and parks beside it.
const toRing = ring => function () {
  return this.play(ring => {
    // Medium and large gates crowd the galactic core and the nebulae, far from a new captain:
    // the story stages her there, on the road from the start toward the core.
    const o = stub(G.sys);
    for (let f = 0; f <= 1; f += 0.01) {
      const n = nearestNode(o.x * (1 - f), o.y * (1 - f), o.z * (1 - f), 2, n => !n.rogue && n.cls === ring); if (!n) continue;
      const s = SYS(n.id), g = s.locs.find(l => l.type === 'gate' && l.cls === ring); if (!g) continue;
      const to = g.links.find(t => linkRing(linkBetween(s.id, t)) === ring && linkCond(linkBetween(s.id, t).key) > 0.6);
      if (!to) continue;
      if (G.sys !== s.id) enterSystem(s.id);
      F.ents = []; STORY.parkBeside(g); STORY.frames(5); STORY.mem.to = to; STORY.mem.d0 = G.day;
      return true;
    }
    return false;
  }, ring);
};
const pickAndCross = async function () {
  const r = await this.play(() => {
    STORY.press('KeyJ');
    if (UI.open === 'gate') STORY.click('gatejump', STORY.mem.to);
    if (!F.transit) return { transit: false, msgs: STORY.msgs().join(' | ') };
    STORY.crossing(); return { transit: true, sys: G.sys };
  });
  assert.ok(r.transit, `no transit: ${r.msgs}`);
};
Given('{captain} is/are beside a medium gate', async function (c) { assert.ok(await toRing(2).call(this), 'no medium gate on the way to the core'); });
When('{captain} presses/press J and picks/pick a destination', function (c) { return pickAndCross.call(this); });
When('{captain} flies/fly up to a great gate, presses/press J and picks/pick a destination', async function (c) {
  assert.ok(await toRing(3).call(this), 'no great gate on the way to the core');
  await pickAndCross.call(this);
});
Then('{captain} crosses/cross through the gate like any other ship', async function (c) {
  assert.equal(await this.play(() => G.sys === STORY.mem.to), true);
});
Then('{captain} crosses/cross through that gate too', async function (c) {
  assert.equal(await this.play(() => G.sys === STORY.mem.to), true);
});

// ---------- the hyperdrive ----------
// Picks a system on the gate map and presses J there.
const mapPickJ = function (pick) {
  return this.play(pick => {
    UI.mapOpen();
    const o = stub(G.sys), ids = mapData().nodes.filter(id => id !== G.sys && !links(G.sys).some(e => e.to === id));
    const to = pick === 'deep' ? U.deepId : ids.sort((a, b) => Math.abs(dist3(o, stub(a)) - pick) - Math.abs(dist3(o, stub(b)) - pick))[0];
    MAP.sel = to; UI.mapSide(); STORY.press('KeyJ');
    STORY.mem.to = to; STORY.mem.ly = dist3(o, stub(to)); STORY.mem.from = G.sys;
    return { to, hyper: G.hyper, side: document.getElementById('side').textContent };
  }, pick);
};
const closeMapJ = function () {
  return this.play(() => {
    STORY.press('KeyM');
    // clear of the gates
    const s = STORY.here(); while (nearestInteract() && nearestInteract().type === 'gate') { P.x += 800; }
    STORY.mem.d0 = G.day; STORY.mem.a0 = P.a; STORY.press('KeyJ');
    return { mode: G.mode, spool: !!F.spool };
  });
};
When('{captain} opens/open the gate map, picks/pick a system {int} light-years away and presses/press J', async function (c, ly) {
  const r = await mapPickJ.call(this, ly);
  assert.equal(r.hyper, r.to); assert.match(r.side, /Hyperdrive.*target/);
});
When('{captain} opens/open the gate map, picks/pick a system and presses/press J', function (c) { return mapPickJ.call(this, 8); });
When('{captain} closes/close the map and presses/press J again', async function (c) {
  this.closed = await closeMapJ.call(this);
  assert.equal(this.closed.mode, 'fly');
});
Then('her/his/their hyperdrive spools up for {int} seconds', async function (secs) {
  this.spool = await this.play(secs => {
    // raiders open fire as the drive spools
    for (let i = 0; i < 2; i++) { const e = STORY.near('raider', 'raider', 420, -150 + i * 300); e.hostP = true; }
    const out = { shields: [], speed: [], spooling: [], sys0: G.sys };
    const v0 = Math.hypot(P.vx, P.vy);
    STORY.keyDown('KeyW'); STORY.keyDown('KeyA');
    for (let i = 0; i < Math.round((secs - 0.05) * 60); i++) { STORY.frames(1); out.shields.push(P.shield); out.speed.push(Math.hypot(P.vx, P.vy) - v0); out.spooling.push(!!F.spool); }
    STORY.keyUp('KeyW'); STORY.keyUp('KeyA');
    out.stillSys = G.sys; out.faceOff = Math.abs(angNorm(Math.atan2(stub(STORY.mem.to).y - stub(G.sys).y, stub(STORY.mem.to).x - stub(G.sys).x) - P.a));
    STORY.frames(6); out.transitAfter = !!F.transit;
    return out;
  }, secs);
  const s = this.spool;
  assert.ok(s.spooling.every(Boolean), 'the spool ended early'); assert.equal(s.stillSys, s.sys0); assert.equal(s.transitAfter, true, 'no jump after the spool');
});
Then('while it does, her/his/their shields are cut and she/he/they cannot steer', function () {
  assert.ok(this.spool.shields.every(x => x === 0), 'shields up during the spool');
  assert.ok(this.spool.speed.every(x => Math.abs(x) < 1e-6), 'thrust changed her speed');
});
Then('her/his/their ship turns to face the jump, even with raiders firing on her/him/them', function () {
  assert.ok(this.spool.faceOff < 0.03, `still ${this.spool.faceOff.toFixed(2)} rad off the jump`);
});
When('the jump completes', function () { return this.play(() => STORY.crossing()); });
Then('{captain} arrives/arrive in that system', async function (c) {
  assert.equal(await this.play(() => G.sys === STORY.mem.to), true);
});
Then('the jump took more days than a gate link of the same length would', async function () {
  const r = await this.play(() => ({ days: G.day - STORY.mem.d0, ly: STORY.mem.ly }));
  assert.ok(r.days > Math.round(2 + r.ly * 1.5), `${r.days} days for ${r.ly.toFixed(1)} ly`);
});
Then('it took as long as a hyperlight message needs to cross the same distance', async function () {
  const r = await this.play(() => { const e = G.log.find(e => e.kind === 'transit'); return { days: G.day - e.d0, h: hyperDays(STORY.mem.from, STORY.mem.to), log: e.text }; });
  assert.ok(Math.abs(r.days - r.h) < 1e-6, `${r.days} vs ${r.h}`); assert.match(r.log, /^Hyperdrive jump/);
});
Then('the game tells her/him/them that only capital ships have a hyperdrive', async function () {
  const r = await this.play(() => ({ last: STORY.lastMsg(), spool: !!F.spool, transit: !!F.transit }));
  assert.match(r.last, /Only capital ships have a hyperdrive/); assert.equal(r.spool, false); assert.equal(r.transit, false);
});

// ---------- the cylinder in the dark ----------
When('the giant O\'Neill cylinder is found on the gate map', async function () {
  this.deep = await this.play(() => {
    UI.mapOpen(); const id = U.deepId, on = mapData().set.has(id); MAP.sel = id; UI.mapSide(); STORY.press('KeyM');
    return { id, on };
  });
  assert.ok(this.deep.id, 'no cylinder'); assert.ok(this.deep.on, 'not on the gate map');
});
Then('it lies more than ten light-years from the nearest star system', async function () {
  const d = await this.play(() => { const a = deepNode(), n = nearestNode(a.x, a.y, a.z, 3); return dist3(a, n); });
  assert.ok(d > 10, `${d.toFixed(1)} ly`);
});
Then('it has no star', async function () { assert.equal(await this.play(() => SYS(U.deepId).star), null); });
Then('it is served by ten small gates', async function () {
  const g = await this.play(() => SYS(U.deepId).locs.filter(l => l.type === 'gate').map(l => ({ cls: l.cls, n: l.links.length, ring: linkRing(linkBetween(U.deepId, l.links[0])) })));
  assert.equal(g.length, 10); assert.ok(g.every(x => x.cls === 1 && x.ring === 1 && x.n === 1), JSON.stringify(g));
});
Then('half of a medium gate hangs beside it, unfinished and dark', async function () {
  const h = await this.play(() => SYS(U.deepId).locs.filter(l => l.type === 'gatehalf').map(l => ({ cls: l.cls, links: l.links || null })));
  assert.deepEqual(h, [{ cls: 2, links: null }]);
});
Then('its people welcome ships at its docks', async function () {
  const r = await this.play(() => { const l = SYS(U.deepId).locs.find(l => l.giant); STORY.visit(U.deepId); F.ents = []; STORY.dockAt(l); return { open: UI.open, type: locType(l), name: l.sname }; });
  assert.equal(r.open, 'dock'); assert.equal(r.type, 'Giant O\'Neill cylinder');
});

// ---------- the half-gate ----------
When('{captain} buys/buy the second half of a medium gate at the capital\'s shipyard', function (c) {
  return this.play(() => { G.p.credits = 1e6; STORY.dockAt(STORY.cylinder()); STORY.click('tab', 'yard'); STORY.click('buygate', 'half'); });
});
Then('the half-gate fills her/his/their gate cradle, tied to the capital', async function () {
  const r = await this.play(() => ({ kits: G.p.gatekits, home: U.homes.human, units: gateUnits(G.p.gatekits), room: HULL[G.p.hull].gates }));
  assert.equal(r.kits.length, 1); assert.equal(r.kits[0].kit, 'half'); assert.equal(r.kits[0].from, r.home); assert.equal(r.units, r.room);
});
Then('{captain} has/have no room for any other gate', async function (c) {
  assert.equal(await this.play(() => STORY.tryClick('buygate', 'small')), false);
});
When('{captain} targets/target the giant O\'Neill cylinder on the gate map and jumps/jump there by hyperdrive', async function (c) {
  await this.play(() => STORY.undock());
  await mapPickJ.call(this, 'deep');
  await closeMapJ.call(this);
  await this.play(() => { STORY.framesUntil(() => F.transit, 'the hyperdrive jump', 200); STORY.crossing(); });
});
Then('{captain} arrives/arrive at the cylinder after the hyperlight days have passed', async function (c) {
  const r = await this.play(() => ({ sys: G.sys, deep: U.deepId, days: G.day - G.log.find(e => e.kind === 'transit').d0, h: hyperDays(STORY.mem.from, U.deepId) }));
  assert.equal(r.sys, r.deep); assert.ok(Math.abs(r.days - r.h) < 1e-6, `${r.days} days vs ${r.h}`);
  this.outbound = r.days;
});
When('{captain} joins/join her/his/their half-gate to the half that hangs beside the cylinder', function (c) {
  return this.play(() => {
    const l = STORY.here().locs.find(l => l.type === 'gatehalf'); STORY.mem.half = l.id; STORY.mem.c0 = G.p.credits;
    F.ents = []; STORY.parkBeside(l); STORY.frames(5); STORY.press('KeyE');
  });
});
Then('the cylinder has eleven gates, and the new one is a medium gate to the capital', async function () {
  const r = await this.play(() => { const g = SYS(U.deepId).locs.filter(l => l.type === 'gate'), n = locById(STORY.mem.half); return { n: g.length, type: n.type, cls: n.cls, to: n.links, home: U.homes.human, ring: linkRing(linkBetween(U.deepId, U.homes.human)), kits: G.p.gatekits.length }; });
  assert.equal(r.n, 11); assert.equal(r.type, 'gate'); assert.equal(r.cls, 2); assert.deepEqual(r.to, [r.home]); assert.equal(r.ring, 2); assert.equal(r.kits, 0);
});
Then('the cylinder\'s people pay her/him/them for the new link and hold a festival', async function () {
  const r = await this.play(() => ({ paid: G.p.credits - STORY.mem.c0, fest: G.events.some(e => e.gate && e.sys === U.deepId && e.type === 'festival' && G.known[e.id] != null) }));
  assert.ok(r.paid >= 100000, `paid ${r.paid}`); assert.ok(r.fest, 'no festival');
});
When('{captain} jumps/jump through the new medium gate', function (c) {
  return this.play(() => { STORY.mem.d1 = G.day; F.ents = []; STORY.jumpTo(U.homes.human); });
});
Then('her/his/their worldship only just scrapes through', async function () {
  assert.match(await this.play(() => STORY.msgs().join(' | ')), /only just scrapes through the medium gate/);
});
Then('{captain} is/are back at the capital, far sooner than the hyperdrive took to get there', async function (c) {
  const r = await this.play(() => ({ sys: G.sys, home: U.homes.human, days: G.day - STORY.mem.d1 }));
  assert.equal(r.sys, r.home); assert.ok(r.days < this.outbound / 2, `${r.days} days back, ${this.outbound} out`);
});
Then('the capital is celebrating the new link too', async function () {
  assert.ok(await this.play(() => G.events.some(e => e.gate && e.sys === U.homes.human && evtActive(e) && knows(e, U.homes.human))));
});

// ---------- cheats ----------
Then('{captain} flies/fly a(n) {capital} with half of a medium gate aboard, tied to the capital', async function (c, hull) {
  const r = await this.play(() => ({ hull: G.p.hull, kits: G.p.gatekits, home: U.homes.human }));
  assert.equal(r.hull, hull); assert.deepEqual(r.kits.map(k => [k.kit, k.from]), [['half', r.home]]);
});
Then('{captain} is/are beside the giant O\'Neill cylinder', async function (c) {
  const r = await this.play(() => { const l = STORY.here().locs.find(l => l.giant); const p = l && locPos(l, G.day); return { sys: G.sys, deep: U.deepId, d: p ? Math.hypot(p.x - P.x, p.y - P.y) : null, mode: G.mode }; });
  assert.equal(r.sys, r.deep); assert.ok(r.d < 700, `${r.d} m away`); assert.equal(r.mode, 'fly');
});

// ---------- hyperlight and the hyperdrive ----------
When('{captain} jumps/jump by hyperdrive to a system {int} light-years away', async function (c, ly) {
  await mapPickJ.call(this, ly); await closeMapJ.call(this);
  await this.play(() => { F.ents = []; STORY.framesUntil(() => F.transit, 'the hyperdrive jump', 200); STORY.crossing(); });
});
Then('the jump takes about {int} days, as long as hyperlight takes to cross the same distance', async function (days) {
  const r = await this.play(() => ({ days: G.day - G.log.find(e => e.kind === 'transit').d0, h: hyperDays(STORY.mem.from, STORY.mem.to), ly: STORY.mem.ly, sys: G.sys, to: STORY.mem.to }));
  assert.equal(r.sys, r.to); assert.ok(Math.abs(r.days - r.h) < 1e-6); assert.equal(r.h, Math.round(r.ly * 10));
  assert.ok(Math.abs(r.days - days) <= 5, `${r.days} days for ${r.ly.toFixed(1)} ly`);
});

// ---------- jumping under fire ----------
// Sets the hyperdrive on a system and turns the ship to face along (0) or against (PI) it.
const setJump = (self, off) => self.play(off => {
  const o = stub(G.sys), ids = region(G.sys, 3, 60).filter(id => id !== G.sys), to = ids[ids.length - 1];
  G.hyper = to; STORY.mem.to = to; STORY.mem.from = G.sys;
  const ang = Math.atan2(stub(to).y - o.y, stub(to).x - o.x); STORY.mem.ang = ang;
  while (nearestInteract() && nearestInteract().type === 'gate') P.x += 800;
  P.a = ang + off; P.vx = P.vy = 0; F.ents = [];
}, off);
const raidersAhead = (self, n, far) => self.play((n, far) => {
  const a = STORY.mem.ang;
  for (let i = 0; i < n; i++) { const d = far && i === n - 1 ? 2600 : 380 + i * 60, s = (i - 1) * 140; const e = STORY.near('raider', 'raider', Math.cos(a) * d - Math.sin(a) * s, Math.sin(a) * d + Math.cos(a) * s); e.hostP = true; e.stalker = true; }
}, n, far);
Given('her/his/their hyperdrive is set on a system that lies directly behind her/him/them', function () { return setJump(this, Math.PI); });
Given('her/his/their hyperdrive is set on a system', function () { return setJump(this, 0); });
Given('three raiders sit between her/him/them and the jump, firing on her/him/them', async function () {
  await raidersAhead(this, 3, false);
  this.a0 = await this.play(() => { STORY.frames(60); P.vx = P.vy = 0; return { armor: P.armor, a: P.a }; });
});
Then('for {int} seconds her/his/their ship turns about to face the jump, through the raiders\' fire', async function (secs) {
  this.turn = await this.play(secs => {
    const out = { a: [], speed: [], hits: 0, shield: [] }, v0 = Math.hypot(P.vx, P.vy), a0 = P.armor;
    STORY.keyDown('KeyW'); STORY.keyDown('KeyD');
    for (let i = 0; i < Math.round((secs - 0.05) * 60); i++) { const ar = P.armor; STORY.frames(1); if (P.armor < ar) out.hits++; out.a.push(P.a); out.speed.push(Math.hypot(P.vx, P.vy) - v0); out.shield.push(P.shield); }
    STORY.keyUp('KeyW'); STORY.keyUp('KeyD');
    out.spooling = !!F.spool; out.off = Math.abs(angNorm(STORY.mem.ang - P.a)); out.armor = P.armor; out.a0 = a0;
    let turned = 0; for (let i = 1; i < out.a.length; i++) turned += Math.abs(angNorm(out.a[i] - out.a[i - 1]));
    out.turned = turned; delete out.a;
    return out;
  }, secs);
  const t = this.turn;
  assert.equal(t.spooling, true, 'the spool ended early');
  assert.ok(t.turned > 2.8, `turned only ${t.turned.toFixed(2)} rad`); assert.ok(t.off < 0.03, `${t.off.toFixed(2)} rad off the jump`);
  assert.ok(t.hits > 0, 'the raiders never hit her');
});
Then('her/his/their shields are cut while it turns, so her/his/their hull takes damage', function () {
  assert.ok(this.turn.shield.every(s => s === 0)); assert.ok(this.turn.armor < this.a0.armor, 'no hull damage');
});
Then('neither thrust nor turning keys change her/his/their course', function () {
  assert.ok(this.turn.speed.every(x => Math.abs(x) < 1e-6), 'thrust changed her speed');
});
When('the {int} seconds are up', function (s) { return this.play(() => { STORY.framesUntil(() => F.transit || F.dead, 'the jump', 30); if (F.transit) STORY.crossing(); }); });
Then('{captain} jumps/jump out and leaves the raiders behind', async function (c) {
  const r = await this.play(() => ({ sys: G.sys, to: STORY.mem.to, dead: F.dead }));
  assert.equal(r.dead, false); assert.equal(r.sys, r.to);
});
Then('no raider follows her/him/them', async function () {
  assert.equal(await this.play(() => F.ents.filter(e => e.stalker).length), 0);
});

Given('two captains in identical Concord Fleet Carriers under the same raiders\' fire', function () { this.runs = {}; });
Given('one has her jump dead ahead and the other directly behind', function () { this.offs = { ahead: 0, behind: Math.PI }; });
When('both press J at the same moment', async function () {
  for (const [k, off] of Object.entries(this.offs)) {
    await setJump(this, off);
    await raidersAhead(this, 3, false);
    this.runs[k] = await this.play(() => {
      P.armor = P.st.maxArmor; P.shield = P.st.maxShield; const a0 = P.armor, t0 = F.t;
      STORY.press('KeyJ'); STORY.framesUntil(() => F.transit || F.dead, 'the jump', 200);
      const r = { lost: a0 - P.armor, secs: F.t - t0, jumped: !!F.transit, dead: F.dead };
      if (F.transit) STORY.crossing();
      return r;
    });
  }
});
Then('both jump out after {int} seconds', function (s) {
  for (const r of Object.values(this.runs)) { assert.equal(r.jumped, true); assert.ok(Math.abs(r.secs - s) < 0.1, `${r.secs} s`); }
});
Then('the one who had to turn about has taken more hull damage', function () {
  assert.ok(this.runs.behind.lost > this.runs.ahead.lost, `about-face ${Math.round(this.runs.behind.lost)}, ahead ${Math.round(this.runs.ahead.lost)}`);
});

Given('three raiders are firing on her/him/them', async function () {
  await setJump(this, 0); await this.play(() => { G.hyper = null; });
  await raidersAhead(this, 3, true); // one hangs back, far out
  await this.play(() => { for (let i = 0; i < 4 * 60; i++) { STORY.frames(1); P.vx = P.vy = 0; } });
});
Given('her/his/their hangar has launched its escorts', async function () {
  const n = await this.play(() => {
    STORY.mem.craft0 = G.p.craft;
    // one has chased the raider that hung back far out, 3 km off
    const e = F.ents.find(e => e.escort), r = F.ents.find(e => e.stalker && Math.hypot(e.x - P.x, e.y - P.y) > 1500);
    if (e) { const a = r ? Math.atan2(r.y - P.y, r.x - P.x) : 0; e.x = P.x + Math.cos(a) * 3000; e.y = P.y + Math.sin(a) * 3000; e.vx = Math.cos(a) * 300; e.vy = Math.sin(a) * 300; }
    return F.ents.filter(e => e.escort).length;
  });
  assert.ok(n > 0, 'no escorts out');
});
When('{captain} presses/press J with her/his/their hyperdrive set on a system', function (c) {
  return this.play(() => {
    G.hyper = STORY.mem.to; while (nearestInteract() && nearestInteract().type === 'gate') P.x += 800;
    const esc = () => F.ents.filter(e => e.escort && !e.gone);
    STORY.mem.out0 = esc().length; STORY.mem.dist0 = esc().map(e => Math.hypot(e.x - P.x, e.y - P.y));
    STORY.press('KeyJ'); STORY.mem.spool = !!F.spool;
    STORY.frames(105);
    STORY.mem.dist1 = F.ents.filter(e => e.escort).map(e => Math.hypot(e.x - P.x, e.y - P.y));
    STORY.mem.recall = F.ents.filter(e => e.escort).every(e => e.recall);
    STORY.framesUntil(() => !F.spool, 'the jump', 120);
    STORY.mem.craft1 = G.p.craft; STORY.mem.lost = (STORY.msgs().join(' ').match(/(\d+) escorts? didn't make it back/) || [0, 0])[1] | 0;
    if (F.transit) STORY.crossing();
  });
});
Then('her/his/their escorts close in around her/him/them while she/he/they spools/spool up', async function () {
  const r = await this.play(() => ({ spool: STORY.mem.spool, recall: STORY.mem.recall, d0: STORY.mem.dist0, d1: STORY.mem.dist1 }));
  assert.equal(r.spool, true); assert.equal(r.recall, true);
  const avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  assert.ok(r.d1.length < r.d0.length || avg(r.d1) < avg(r.d0), `escorts ${avg(r.d0)} → ${avg(r.d1)} m`);
});
Then('escorts that reach her/him/them in time are back aboard when she/he/they jumps/jump', async function () {
  const r = await this.play(() => ({ out0: STORY.mem.out0, lost: STORY.mem.lost, craft0: STORY.mem.craft0, craft1: STORY.mem.craft1 }));
  assert.ok(r.out0 - r.lost > 0, 'no escort made it back');
  this.esc = r;
});
Then('any escort still out when she/he/they jumps/jump is lost, and her/his/their hangar is short of it', function () {
  const r = this.esc;
  assert.ok(r.lost > 0, 'every escort made it back: the far one should not have');
  assert.ok(r.craft1 <= r.craft0 - r.lost, `hangar ${r.craft1} of ${r.craft0}, ${r.lost} lost`);
});

Given('her/his/their hull is nearly gone and three raiders are firing on her/him/them', async function () {
  await setJump(this, Math.PI); await this.play(() => { G.hyper = null; });
  await raidersAhead(this, 3, false);
  await this.play(() => { G.p.craft = 0; STORY.frames(30); P.armor = 1; });
});
When('{captain} presses/press J with her/his/their hyperdrive set on a system behind her/him/them', function (c) {
  return this.play(() => { G.hyper = STORY.mem.to; STORY.mem.sys0 = G.sys; STORY.press('KeyJ'); STORY.mem.spool = !!F.spool; });
});
When('the raiders destroy her/him/them before the {int} seconds are up', async function (s) {
  const r = await this.play(() => { STORY.framesUntil(() => F.dead || F.transit, 'death or the jump', 150); return { dead: F.dead, transit: !!F.transit, spool: STORY.mem.spool }; });
  assert.equal(r.spool, true); assert.equal(r.dead, true, 'she survived the spool');
});
Then('{captain} does/do not jump, and her/his/their career ends where she/he/they fell', async function (c) {
  const r = await this.play(() => { STORY.frames(200); return { transit: !!F.transit, sys: G.sys, sys0: STORY.mem.sys0, open: UI.open }; });
  assert.equal(r.transit, false); assert.equal(r.sys, r.sys0); assert.equal(r.open, 'death');
});

When('{captain} presses/press J again, then Escape, during the spool-up', function (c) {
  return this.play(() => { STORY.mem.spool = !!F.spool; STORY.frames(20); STORY.press('KeyJ'); STORY.frames(20); STORY.press('Escape'); STORY.mem.open = UI.open; STORY.mem.stillSpool = !!F.spool; STORY.mem.t0 = F.t - 40 / 60; });
});
Then('the spool-up carries on and she/he/they jumps/jump after {int} seconds', async function (s) {
  const r = await this.play(() => { STORY.framesUntil(() => F.transit, 'the jump', 120); return { spool: STORY.mem.spool, still: STORY.mem.stillSpool, open: STORY.mem.open, secs: F.t - STORY.mem.t0, transit: !!F.transit }; });
  assert.equal(r.spool, true); assert.equal(r.still, true); assert.equal(r.open, null); assert.equal(r.transit, true);
  assert.ok(Math.abs(r.secs - s) < 0.1, `${r.secs} s`);
});

// ---------- screens ----------
When('{captain} presses/press J and the spool is a second in', function (c) { return this.play(() => { STORY.press('KeyJ'); STORY.frames(60); }); });
When('{captain} zooms/zoom out a little', function (c) { return this.play(() => { CAM.z = 0.45; STORY.frames(2); }); });
