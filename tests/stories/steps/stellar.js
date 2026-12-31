'use strict';
// Black holes, neutron stars, white dwarfs, and binary and ternary systems: their places, their
// pull, what touching them does, the gravitic-assist HUD's no-go ring, and their quests.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- surveys ----------
When('the navigator surveys every system within sixteen jumps of the capital', async function () {
  this.survey = await this.play(() => {
    const ids = region(G.sys, 16, 4000), out = { n: ids.length, cls: {}, suns: { 1: 0, 2: 0, 3: 0 }, ordinary: 0, groupBinaries: 0, bh: [], ns: [], elders: [] };
    for (const id of ids) {
      const a = stub(id), st = starOf(a); if (!st) continue;
      out.cls[st.cls] = (out.cls[st.cls] || 0) + 1;
      if (ORDINARY.includes(st.cls)) { out.ordinary++; out.suns[sunCount(a)]++; }
      // a multiple-star group of two stars, but each star with only one sun of its own
      if (members(stub(hubOf(a))).length === 2 && sunCount(a) === 1 && hubOf(a) === id) out.groupBinaries++;
      if (st.cls === 'BH') { const s = SYS(id); out.bh.push({ status: s.status, settled: s.locs.filter(l => l.settle && !l.well).length }); }
      if (st.cls === 'NS') { const s = SYS(id); out.ns.push({ status: s.status, lone: members(stub(hubOf(a))).length === 1, gates: s.locs.filter(l => l.type === 'gate').length, kinds: s.locs.filter(l => l.type === 'planet').map(l => l.kind), hermits: s.locs.some(l => l.hermit), settled: INHABITED.includes(s.status) }); }
      if (st.cls === 'WD') { const s = SYS(id); if (s.elders) { const hall = s.locs.find(l => l.stype === 'elderhold'), first = s.locs.filter(l => l.type === 'planet' && l.orbit && l.orbit.p < 0).map(l => l.orbit.r); out.elders.push({ r: hall.orbit.r, star: s.star.r, first: first.length ? Math.min(...first) : null }); } }
    }
    return out;
  });
});
const share = (n, of) => n / Math.max(1, of);
Then('at least one of them is a black hole', function () { assert.ok(this.survey.cls.BH >= 1, JSON.stringify(this.survey.cls)); });
Then('black holes are far rarer than white dwarfs or neutron stars', function () {
  const c = this.survey.cls;
  assert.ok(c.BH * 2 <= c.NS && c.BH * 20 <= c.WD, JSON.stringify(c));
});
Then('most black-hole systems are abandoned, with nobody living there', function () {
  const b = this.survey.bh, empty = b.filter(s => !INHABITED_.includes(s.status) && !s.settled);
  assert.ok(empty.length * 2 > b.length, JSON.stringify(b));
});
const INHABITED_ = ['core', 'settled', 'colony'];
Then('at least one of them is a neutron star, and they are fewer than one in fifty systems', function () {
  const n = this.survey.cls.NS || 0;
  assert.ok(n >= 1 && n * 50 < this.survey.n, `${n} of ${this.survey.n}`);
});
Then('nearly every neutron star system has only one or two gates', function () {
  const ns = this.survey.ns, ok = ns.filter(s => s.gates <= 2 && (s.gates >= 1 || !s.lone));
  assert.ok(ok.length >= ns.length * 0.9, JSON.stringify(ns.map(s => s.gates)));
});
Then('their worlds are barren, and most of the systems are abandoned', function () {
  const ns = this.survey.ns, kinds = new Set(ns.flatMap(s => s.kinds));
  for (const k of kinds) assert.ok(['barren', 'frozen', 'toxic'].includes(k), `a neutron star has a ${k} world`);
  assert.ok(ns.filter(s => !s.settled).length * 2 > ns.length, JSON.stringify(ns.map(s => s.status)));
});
Then('now and then one has been resettled by people seeking peace and quiet', function () {
  assert.ok(this.survey.ns.some(s => s.hermits), 'no hermitage at any neutron star');
});
Then('at least one white dwarf is home to the ancient race', function () { assert.ok(this.survey.elders.length >= 1); });
Then('their settlement orbits close to the dim star, where its light is still warm', function () {
  for (const e of this.survey.elders) { assert.ok(e.r < 1.2 * 1000 && e.r > e.star * 3, JSON.stringify(e)); if (e.first) assert.ok(e.r < e.first, JSON.stringify(e)); }
});
Then('about one in seven of the ordinary stars has a second sun', function () {
  const s = this.survey, f = share(s.suns[2], s.ordinary);
  assert.ok(f > 1 / 7 * 0.75 && f < 1 / 7 * 1.25, `${s.suns[2]} binaries of ${s.ordinary} ordinary stars`);
});
Then('the multiple-star groups are not counted as binary systems', async function () {
  // a star's suns are its own: being one of a multiple-star group adds none, and only a star
  // with a bound companion is called a binary
  const r = await this.play(() => region(G.sys, 16, 4000).map(id => { const s = SYS(id); return { own: sunCount(stub(id)), suns: s.suns.length, group: members(stub(hubOf(stub(id)))).length, label: s.star ? starLabel(s) : '' }; }));
  for (const x of r) { assert.equal(x.suns, x.own); assert.equal(/^Binary/.test(x.label), x.own === 2, x.label); }
  const grouped = r.filter(x => x.group > 1);
  if (grouped.length) assert.ok(grouped.some(x => x.own === 1), 'every grouped star has a companion');
});
Then('at least one of them has three suns', function () { assert.ok(this.survey.suns[3] >= 1); });
Then('ternary systems are fewer than binary systems', function () { assert.ok(this.survey.suns[3] < this.survey.suns[2], JSON.stringify(this.survey.suns)); });

// ---------- going there ----------
const KIND = { 'black-hole': 'BH', 'neutron star': 'NS', 'white dwarf': 'WD', binary: 2, ternary: 3 };
Then(/^(?:she|he|they|[A-Z][a-z]+) (?:is|are) in the nearest (black-hole|neutron star|white dwarf|binary|ternary) system, beside one of its gates$/, async function (kind) {
  const r = await this.play(k => {
    const ok = a => typeof k === 'number' ? sunCount(a) === k : starOf(a) && starOf(a).cls === k;
    const s = SYS(G.sys), g = s.locs.filter(l => l.type === 'gate').map(l => { const p = locPos(l, G.day); return Math.hypot(p.x - P.x, p.y - P.y); });
    // the first of its kind outward from the capital, jump by jump
    const here = G.sys; G.sys = U.start; const first = nearestSystem(ok); G.sys = here;
    return { ok: ok(stub(G.sys)), mode: G.mode, open: UI.open, near: Math.min(...g), first: first === G.sys };
  }, KIND[kind]);
  assert.ok(r.ok, `not a ${kind} system`); assert.equal(r.mode, 'fly'); assert.ok(!r.open);
  assert.ok(r.near < 400, `${Math.round(r.near)} from the nearest gate`);
  assert.ok(r.first, 'a nearer system of that kind exists');
});
Then('the system\'s description tells of the supernova that made it', async function () {
  const t = await this.play(() => { STORY.press('KeyM'); MAP.sel = G.sys; UI.mapSide(); const t = document.getElementById('side').textContent; STORY.press('KeyM'); return t; });
  assert.match(t, /supernova/);
});
Then(/^the system shows (two|three) suns, and the system panel names (?:both|all three)$/, async function (n) {
  const r = await this.play(() => { const s = SYS(G.sys); STORY.press('KeyM'); MAP.sel = G.sys; UI.mapSide(); const t = document.getElementById('side').textContent; STORY.press('KeyM'); return { n: s.suns.length, names: s.suns.map(u => u.st.name.toLowerCase()), t: t.toLowerCase() }; });
  assert.equal(r.n, n === 'two' ? 2 : 3);
  for (const x of r.names) assert.ok(r.t.includes(x), `${x} missing from "${r.t.slice(0, 200)}"`);
  assert.match(r.t, n === 'two' ? /binary/ : /ternary/);
});

// ---------- the no-go ring ----------
const ring = w => w.play(() => { STORY.frames(2); return F.ring; });
Then(/^the gravitic-assist HUD rings the (?:black hole|neutron star) with a no-go zone reaching about ([\d.]+) AU out from its centre$/, async function (au) {
  const r = await ring(this); assert.ok(r, 'no ring drawn');
  assert.ok(Math.abs(r / 1000 - +au) < 0.1, `${(r / 1000).toFixed(2)} AU`);
  this.ring = r;
});
Then('the no-go ring widens to about {float} AU, because a freighter\'s engines are weaker', async function (au) {
  const r = await ring(this); assert.ok(Math.abs(r / 1000 - au) < 0.15, `${(r / 1000).toFixed(2)} AU`); assert.ok(r > this.ring);
});
When('{captain} presses {key} to turn the gravitic assist off', function (c, k) { return this.play(k => STORY.press(k), k); });
Then('the no-go ring is gone from her screen', async function () { assert.equal(await ring(this), null); });
Then('that ring is smaller than the black hole\'s ring for the same ship', async function () {
  const bh = await this.play(() => noGoR(WELL.BH, P.st.acc)); assert.ok(this.ring < bh);
});
Then('the gravitic-assist HUD draws no no-go ring around the star', async function () { assert.equal(await ring(this), null); });

// ---------- in the pull ----------
// Puts the ship at rest at distance d from the centre, on the side it is already on.
const placeAt = (w, how) => w.play(how => {
  F.ents = []; F.spawnT = 1e9; const wl = wellOf(SYS(G.sys)), rg = noGoR(wl, P.st.acc), a = Math.atan2(P.y, P.x) || 0.3;
  const d = { outside: rg * 1.05, inside: rg * 0.95, deep: wl.deep * 0.97 }[how];
  P.x = Math.cos(a) * d; P.y = Math.sin(a) * d; P.vx = P.vy = 0; P.a = a; P.energy = P.st.energyMax; P.shield = P.st.maxShield;
  STORY.mem.d0 = d; STORY.mem.ring = rg; return d;
}, how);
When('{captain} is placed at rest just outside the no-go ring', function (c) { return placeAt(this, 'outside'); });
When(/^(?:she|he|they) (?:is|are) placed at rest a little inside the no-go ring(?: again)?$/, function () { return placeAt(this, 'inside'); });
When('{captain} is placed at rest just inside the deep well', function (c) { return placeAt(this, 'deep'); });
When('{captain} thrusts directly away from the black hole for {count} seconds', function (c, s) {
  return this.play(s => { P.a = Math.atan2(P.y, P.x); STORY.hold('KeyW', s); STORY.mem.d1 = Math.hypot(P.x, P.y); }, s);
});
When(/^(?:she|he|they) thrusts? directly away from the black hole with (?:her|his|their) afterburner lit$/, function () {
  return this.play(() => {
    P.a = Math.atan2(P.y, P.x); STORY.keyDown('ShiftLeft'); STORY.keyDown('KeyW');
    let far = 0; for (let i = 0; i < 60 * 12 && !F.dead; i++) { STORY.frames(1); far = Math.max(far, Math.hypot(P.x, P.y)); }
    STORY.keyUp('KeyW'); STORY.keyUp('ShiftLeft'); STORY.mem.far = far;
  });
});
Then('{captain} has climbed farther from it', async function (c) {
  const r = await this.play(() => STORY.mem); assert.ok(r.d1 > r.d0 + 200, `${Math.round(r.d0)} → ${Math.round(r.d1)}`);
});
Then('{captain} has been dragged closer, her engines losing to the pull', async function (c) {
  const r = await this.play(() => STORY.mem); assert.ok(r.d1 < r.d0 - 20, `${Math.round(r.d0)} → ${Math.round(r.d1)}`);
});
Then('{captain} climbs out past the no-go ring', async function (c) {
  const r = await this.play(() => ({ ...STORY.mem, dead: !!F.dead })); assert.ok(!r.dead); assert.ok(r.far > r.ring, `${Math.round(r.far)} of ${Math.round(r.ring)}`);
});
Then('{captain} falls through the event horizon and her ship is lost', async function (c) {
  const r = await this.play(() => ({ dead: !!F.dead, log: G.log.slice(0, 4).map(e => e.text).join(' | ') }));
  assert.ok(r.dead); assert.match(r.log, /event horizon/);
});
When('{captain} does nothing for a few seconds', function (c) {
  return this.play(() => { for (let i = 0; i < 60 * 8 && !F.dead; i++) STORY.frames(1); });
});
Then('{captain} strikes the neutron star in a blinding flash and his ship is lost', async function (c) {
  const r = await this.play(() => ({ dead: !!F.dead, log: G.log.slice(0, 4).map(e => e.text).join(' | ') }));
  assert.ok(r.dead); assert.match(r.log, /neutronium/);
});
Then('invincibility would not have saved him', async function () {
  const r = await this.play(() => {
    // the same fall again, from a fresh ship, with the invincible cheat on
    F.dead = false; F.deadT = 0; UI.close && UI.open && UI.close(); G.mode = 'fly'; syncP(); P.armor = P.st.maxArmor;
    (G.cheat || (G.cheat = {})).god = true;
    const wl = wellOf(SYS(G.sys)); P.x = wl.deep * 0.97; P.y = 0; P.vx = P.vy = 0;
    for (let i = 0; i < 60 * 8 && !F.dead; i++) STORY.frames(1);
    return !!F.dead;
  });
  assert.ok(r, 'the invincible cheat saved the ship');
});

// ---------- the autopilot ----------
When('{captain} plots a course to the gate on the far side of the black hole and engages the autopilot', function (c) {
  return this.play(() => {
    F.ents = []; F.spawnT = 1e9;
    const s = SYS(G.sys), a = Math.atan2(P.y, P.x), opp = l => { const p = locPos(l, G.day); return Math.abs(angNorm(Math.atan2(p.y, p.x) - a)); };
    const t = s.locs.filter(l => l.type === 'gate').sort((x, y) => opp(y) - opp(x))[0];
    if (opp(t) < 1.6) { const g = s.locs.find(l => l.type === 'gate'); const p = locPos(g, G.day), d = Math.hypot(p.x, p.y); P.x = -p.x / d * (d - 260); P.y = -p.y / d * (d - 260); STORY.mem.far = g.id; }
    else STORY.mem.far = t.id;
    F.nav = locById(STORY.mem.far); STORY.press('KeyZ');
    let min = Infinity, n = 0;
    while (F.auto && n++ < 60 * 240) { STORY.frames(1); min = Math.min(min, Math.hypot(P.x, P.y)); }
    STORY.mem.min = min; STORY.mem.ring = noGoR(wellOf(s), P.st.acc);
  });
});
Then('the autopilot swings wide of the no-go ring and never crosses it', async function () {
  const r = await this.play(() => STORY.mem); assert.ok(r.min > r.ring, `came within ${Math.round(r.min)} of the hole; ring ${Math.round(r.ring)}`);
});
Then('{captain} arrives at the far gate', async function (c) {
  const r = await this.play(() => { const l = locById(STORY.mem.far), p = locPos(l, G.day); return { d: Math.hypot(p.x - P.x, p.y - P.y), dead: !!F.dead, last: STORY.lastMsg() }; });
  assert.ok(!r.dead); assert.ok(r.d < 300, `${Math.round(r.d)} from the gate: ${r.last}`);
});

// ---------- white dwarfs ----------
When('{captain} flies straight through the white dwarf', function (c) {
  return this.play(() => {
    F.ents = []; F.spawnT = 1e9; P.shield = P.st.maxShield; STORY.mem.a0 = P.armor; STORY.mem.s0 = P.shield;
    P.x = -300; P.y = 0; P.vx = 250; P.vy = 0; P.a = 0; STORY.mem.m0 = F.msgs.length;
    for (let i = 0; i < 60 * 2.4 && !F.dead; i++) STORY.frames(1);
    STORY.mem.seen = F.msgs.map(m => m.text).join(' | ');
  });
});
Then('her hull has taken damage even though her shields were up', async function () {
  const r = await this.play(() => ({ a: P.armor, a0: STORY.mem.a0, s0: STORY.mem.s0 }));
  assert.ok(r.s0 > 0); assert.ok(r.a < r.a0 - 5, `${r.a} of ${r.a0}`);
});
Then('the game warns her of degenerate matter', async function () {
  assert.match(await this.play(() => STORY.mem.seen), /[Dd]egenerate matter/);
});

// ---------- binaries and ternaries ----------
Then('both suns have moved round their common centre, staying opposite each other', async function () {
  const r = await this.play(() => ({ a: SYS(G.sys).suns.map(u => sunPos(u, G.day - 1)), b: SYS(G.sys).suns.map(u => sunPos(u, G.day)) }));
  for (let i = 0; i < 2; i++) assert.ok(Math.hypot(r.a[i].x - r.b[i].x, r.a[i].y - r.b[i].y) > 50, 'a sun stood still');
  const cross = r.b[0].x * r.b[1].y - r.b[0].y * r.b[1].x, dot = r.b[0].x * r.b[1].x + r.b[0].y * r.b[1].y;
  assert.ok(Math.abs(cross) < 1 && dot < 0, 'the suns are not opposite each other');
});
Then('every planet orbits outside both suns', async function () {
  const r = await this.play(() => { const s = SYS(G.sys), far = Math.max(...s.suns.slice(0, 2).map(u => u.r + u.st.r)); return { far, orbits: s.locs.filter(l => l.type === 'planet' && l.orbit && l.orbit.p < 0).map(l => l.orbit.r - l.radius) }; });
  for (const o of r.orbits) assert.ok(o > r.far, `a planet's orbit at ${Math.round(o)} passes inside a sun at ${Math.round(r.far)}`);
});
When('{captain} is placed at rest close to the smaller sun', function (c) {
  return this.play(() => {
    F.ents = []; F.spawnT = 1e9; const u = SYS(G.sys).suns[1], p = sunPos(u, G.day);
    P.x = p.x + u.st.r * 1.3; P.y = p.y; P.vx = P.vy = 0; STORY.mem.m0 = F.msgs.length;
    for (let i = 0; i < 60 * 1.5; i++) { STORY.frames(1); const q = sunPos(u, G.day); P.x = q.x + u.st.r * 1.3; P.y = q.y; P.vx = P.vy = 0; }
    STORY.mem.seen = F.msgs.map(m => m.text).join(' | ');
  });
});
Then('his hull temperature becomes critical', async function () { assert.match(await this.play(() => STORY.mem.seen), /Hull temperature critical/); });
Then('two suns orbit close together at the centre', async function () {
  const r = await this.play(() => SYS(G.sys).suns.slice(0, 2).map(u => u.r)); for (const x of r) assert.ok(x < 1500, `${x}`);
});
Then('the third sun orbits far out, beyond every planet', async function () {
  const r = await this.play(() => { const s = SYS(G.sys); return { r3: s.suns[2].r, orbits: s.locs.filter(l => l.orbit && l.orbit.p < 0).map(l => l.orbit.r) }; });
  for (const o of r.orbits) assert.ok(o < r.r3, `${Math.round(o)} beyond the third sun at ${Math.round(r.r3)}`);
});
Then('every gate stands clear of the third sun\'s orbit', async function () {
  const r = await this.play(() => { const s = SYS(G.sys), u = s.suns[2]; return s.locs.filter(l => l.type === 'gate').map(l => Math.abs(Math.hypot(l.fixed.x, l.fixed.y) - u.r) - u.st.r); });
  for (const d of r) assert.ok(d > 1500, `a gate stands ${Math.round(d)} from the third sun's path`);
});

// ---------- quests ----------
// The nearest place of a kind within sixteen jumps; remembered as the quest's system and place.
const QUEST_PLACE = {
  well: s => s.star && s.star.cls === 'BH' && s.locs.find(l => l.well),
  inspect: s => s.star && s.star.cls === 'NS' && s.locs.find(l => l.drift),
  elders: s => s.star && s.star.cls === 'WD' && s.locs.find(l => l.stype === 'elderhold'),
  tour2: s => s.suns.length === 2 && s.locs.filter(l => l.type === 'gate').length >= 2 && s.locs.find(l => l.type === 'gate'),
  tour3: s => s.suns.length === 3 && s.locs.filter(l => l.type === 'gate').length >= 2 && s.locs.find(l => l.type === 'gate')
};
const findPlace = (w, kind) => w.play(kind => {
  const pre = { well: a => starOf(a) && starOf(a).cls === 'BH', inspect: a => starOf(a) && starOf(a).cls === 'NS', elders: a => starOf(a) && starOf(a).cls === 'WD', tour2: a => sunCount(a) === 2, tour3: a => sunCount(a) === 3 }[kind];
  const test = { well: s => s.locs.find(l => l.well), inspect: s => s.locs.find(l => l.drift), elders: s => s.locs.find(l => l.stype === 'elderhold'), tour2: s => s.locs.filter(l => l.type === 'gate').length >= 2, tour3: s => s.locs.filter(l => l.type === 'gate').length >= 2 }[kind];
  const b = bfs(G.sys, 16, 4000);
  for (const [id] of b) { if (id === G.sys || !pre(stub(id))) continue; const t = test(SYS(id)); if (t) { STORY.mem.qsys = id; STORY.mem.place = t.id || null; STORY.mem.qkind = kind; return id; } }
  return null;
}, kind);
Given('a black hole with a research station in orbit lies within sixteen jumps', async function () { assert.ok(await findPlace(this, 'well'), 'none within sixteen jumps'); });
Given('a neutron star with a derelict adrift near it lies within sixteen jumps', async function () { assert.ok(await findPlace(this, 'inspect'), 'none within sixteen jumps'); });
Given('a white dwarf with the ancient race lies within sixteen jumps', async function () { assert.ok(await findPlace(this, 'elders'), 'none within sixteen jumps'); });
Given('a binary system with at least two gates lies within sixteen jumps', async function () { assert.ok(await findPlace(this, 'tour2'), 'none within sixteen jumps'); });
Given('a ternary system with at least two gates lies within sixteen jumps', async function () { assert.ok(await findPlace(this, 'tour3'), 'none within sixteen jumps'); });
// A board within a few jumps of the place that offers its quest, waiting a few days at a time
// for one to be posted; the captain is left docked there with the contract board open.
const findBoard = async (w, quest) => {
  const r = await w.play(quest => {
    const target = STORY.mem.qsys, near = [...bfs(target, QUEST_HOPS, 400).entries()].filter(([id, h]) => id !== target && h >= 1).sort((a, b) => hops(G.sys, a[0]) - hops(G.sys, b[0]));
    const fits = j => j.quest === quest && (j.to ? locById(j.to).sys === target : j.sys === target);
    for (let k = 0; k < 24; k++) {
      for (const [id] of near) for (const l of settlements(id)) {
        if (l.sp === 'quiet' || l.hazard > P.st.env || rep(l.owner) < -30) continue; // a board she can dock at and read
        const j = boardJobs(l).find(fits);
        if (j) { STORY.mem.board = l.id; STORY.mem.job = j; STORY.mem.pay = j.pay; return { board: l.sname, desc: j.desc }; }
      }
      STORY.days(5);
    }
    return null;
  }, quest);
  assert.ok(r, `no board within ${6} jumps offered the ${quest} quest`);
  w.board = r;
};
Given('a job board near it offers to carry a researcher to that station', async function () { await findBoard(this, 'well'); assert.match(this.board.desc, /researcher/); });
Given('a job board near it offers a contract to inspect that derelict', async function () { await findBoard(this, 'inspect'); });
Given('a job board near it offers to carry a historian to visit them', async function () { await findBoard(this, 'elders'); assert.match(this.board.desc, /historian/); });
Given('a job board near it offers to fly stargazers across it', async function () { await findBoard(this, 'tour'); assert.match(this.board.desc, /stargazers?/); });
When('{captain} takes the job and travels there gate by gate', async function (c) {
  const r = await this.play(() => {
    const board = locById(STORY.mem.board);
    F.ents = []; G.p.cargo.food = Math.max(G.p.cargo.food || 0, 400); STORY.dockAt(board);
    // docking can take a while; if the posting has changed meanwhile, wait for the quest again
    const fits = j => j.quest === STORY.mem.job.quest && (j.to ? locById(j.to).sys === STORY.mem.qsys : j.sys === STORY.mem.qsys);
    for (let k = 0; k < 24 && !boardJobs(board).some(j => j.id === STORY.mem.job.id); k++) { const j = boardJobs(board).find(fits); if (j) { STORY.mem.job = j; STORY.mem.pay = j.pay; break; } STORY.days(5); }
    STORY.click('tab', 'jobs');
    if (!STORY.button('accept', STORY.mem.job.id)) throw new Error(`the board does not offer it: ${STORY.panelText().slice(0, 900)}`);
    STORY.click('accept', STORY.mem.job.id);
    if (!G.jobs.some(j => j.id === STORY.mem.job.id)) throw new Error('the contract was not taken');
    STORY.mem.c0 = G.p.credits; STORY.mem.rep0 = null;
    const to = STORY.mem.qsys;
    G.p.wards = Math.max(G.p.wards || 0, 12); // a careful captain buys transit wards for a long trip
    STORY.press('Escape');
    // the gates on the shortest way hold up: the contract was priced for it, whatever the years have done to a link
    { const back = new Map([[G.sys, null]]); let front = [G.sys]; while (front.length && !back.has(to)) { const nx = []; for (const u of front) for (const e of links(u)) if (!back.has(e.to)) { back.set(e.to, [u, e.key]); nx.push(e.to); } front = nx; }
      for (let c = to; back.get(c); c = back.get(c)[0]) { const key = back.get(c)[1], L = linkInfo(key); G.wear[key] = Math.min(G.wear[key] || 0, L.base - L.decay * (G.day + 150) - 0.6); } }
    STORY.press('KeyM'); MAP.sel = to; UI.mapSide(); STORY.click('route', to); STORY.press('KeyM');
    let guard = 0;
    while (G.route.length && guard++ < 100) { F.ents = []; STORY.parkBeside(F.nav); STORY.press('KeyJ'); if (!F.transit) throw new Error(STORY.lastMsg()); STORY.crossing(); if (F.dead) break; }
    F.ents = []; F.spawnT = 1e9;
    return { arrived: G.sys === to, dead: !!F.dead };
  });
  assert.ok(!r.dead, 'lost on the way'); assert.ok(r.arrived, 'never arrived');
});
When('her autopilot brings her to the station without crossing the no-go ring', function () {
  return this.play(() => {
    const l = locById(STORY.mem.place); F.nav = l; STORY.press('KeyZ');
    let min = Infinity, n = 0;
    while (F.auto && n++ < 60 * 300 && !F.dead) { STORY.frames(1); F.ents = []; min = Math.min(min, Math.hypot(P.x, P.y)); }
    const p = locPos(l, G.day);
    STORY.mem.min = min; STORY.mem.ring = noGoR(wellOf(SYS(G.sys)), P.st.acc); STORY.mem.gap = Math.hypot(p.x - P.x, p.y - P.y);
    if (F.dead) throw new Error('lost on the way in');
    if (STORY.mem.min <= STORY.mem.ring) throw new Error(`came within ${Math.round(min)} of the hole; ring ${Math.round(STORY.mem.ring)}`);
    if (STORY.mem.gap > 400) throw new Error(`stopped ${Math.round(STORY.mem.gap)} short of the station`);
  });
});
When(/^(?:she|he|they) docks? at (?:the research station|the ancient race's settlement)$/, function () {
  return this.play(() => { STORY.mem.rep0 = rep(locById(STORY.mem.place).owner); STORY.mem.c0 = G.p.credits; STORY.dockAt(locById(STORY.mem.place)); });
});
const paidFor = w => w.play(() => ({ paid: STORY.mem.paidNow != null ? STORY.mem.paidNow : G.p.credits - STORY.mem.c0, pay: STORY.mem.pay, open: G.jobs.some(j => j.id === STORY.mem.job.id) }));
Then('the researcher goes aboard the station, and she is paid', async function () {
  const r = await paidFor(this); assert.ok(!r.open); assert.ok(r.paid >= r.pay, JSON.stringify(r));
  assert.match(await this.play(() => PORT.notes.join(' | ')), /goes aboard/);
});
Then('the station\'s people think better of her', async function () {
  const r = await this.play(() => ({ now: rep(locById(STORY.mem.place).owner), was: STORY.mem.rep0 })); assert.ok(r.now > r.was, JSON.stringify(r));
});
Then('the elders receive the historian and tell of their sun when it was young', async function () {
  assert.match(await this.play(() => PORT.notes.join(' | ')), /sun when it was young/);
});
Then('she is paid, and her encyclopedia records the meeting with the ancient race', async function () {
  const r = await paidFor(this); assert.ok(!r.open); assert.ok(r.paid >= r.pay, JSON.stringify(r));
  const c = await this.play(() => { STORY.press('Escape'); STORY.enc.lookUp('Vesperi'); const t = STORY.panelText(); UI.close(); return { met: G.met[STORY.mem.place] != null, t }; });
  assert.ok(c.met); assert.match(c.t, /Vesper/); assert.match(c.t, /histories/);
});
Then('the derelict drifts close to the star but outside his no-go ring', async function () {
  const r = await this.play(() => { const l = locById(STORY.mem.place), p = locPos(l, G.day); return { d: Math.hypot(p.x, p.y), ring: noGoR(wellOf(SYS(G.sys)), P.st.acc) }; });
  assert.ok(r.d > r.ring && r.d < 3000, JSON.stringify(r));
});
When('{captain} flies within scanning range of the derelict and scans it', function (c) {
  return this.play(() => {
    const l = locById(STORY.mem.place), p = locPos(l, G.day), a = Math.atan2(p.y, p.x);
    STORY.mem.c0 = G.p.credits;
    P.x = p.x + Math.cos(a) * 220; P.y = p.y + Math.sin(a) * 220; P.vx = P.vy = 0; P.a = a + Math.PI; F.target = null;
    STORY.press('KeyC');
    for (let i = 0; i < 60 * 3 && F.scan; i++) { STORY.frames(1); P.x = p.x + Math.cos(a) * 220; P.y = p.y + Math.sin(a) * 220; P.vx = P.vy = 0; }
    STORY.mem.seen = G.log.slice(0, 6).map(e => e.text).join(' | ');
  });
});
Then(/^the contract is fulfilled and (?:she|he|they) (?:is|are) paid$/, async function () {
  const r = await paidFor(this); assert.ok(!r.open, 'the contract is still open'); assert.ok(r.paid >= r.pay, JSON.stringify(r));
});
Then('the derelict\'s log tells what became of its crew', async function () { assert.match(await this.play(() => STORY.mem.seen), /Last entry/); });
When(/^(?:she|he|they) flies? past (each of the (?:two|three) suns|only the close pair) within two AU$|^(?:she|he|they) flies? past only the close pair$/, function (which) {
  return this.play(only => {
    STORY.mem.c0 = G.p.credits; const s = SYS(G.sys), n = only && /close pair/.test(only) ? 2 : s.suns.length;
    for (let i = 0; i < n; i++) {
      const u = s.suns[i], c = sunPos(u, G.day), a = Math.atan2(c.y, c.x) + 2.2, d = Math.max(u.st.r * 2.5, 1500);
      P.x = c.x + Math.cos(a) * d; P.y = c.y + Math.sin(a) * d; P.vx = P.vy = 0; F.ents = [];
      STORY.frames(3);
    }
    STORY.mem.seen = G.log.slice(0, 8).map(e => e.text).join(' | ');
  }, which || 'only the close pair');
});
Then(/^the stargazers marvel at each sun as (?:she|he|they) passes it$/, async function () {
  const r = await this.play(() => { const j = G.jobs.find(j => j.id === STORY.mem.job.id); return { seen: j ? j.seen.length : -1, n: j ? j.suns : 0, log: STORY.mem.seen }; });
  assert.equal(r.seen, r.n); assert.match(r.log, new RegExp(`${r.n} of ${r.n} suns`));
});
When(/^(?:she|he|they) leaves? the system through a different gate(?: from the one (?:she|he|they) came in by)?$/, function () {
  return this.play(() => {
    const j = G.jobs.find(j => j.id === STORY.mem.job.id), s = SYS(G.sys), g = s.locs.find(l => l.type === 'gate' && l.links[0] !== j.inFrom);
    STORY.mem.c0 = G.p.credits; F.ents = [];
    STORY.parkBeside(g); STORY.press('KeyJ'); if (!F.transit) throw new Error(STORY.lastMsg());
    STORY.mem.paidNow = G.p.credits - STORY.mem.c0; // paid as they leave, before the crossing's wages
    STORY.mem.seen = G.log.slice(0, 4).map(e => e.text).join(' | ');
    STORY.crossing();
  });
});
Then('the stargazers are disappointed and the contract is still open', async function () {
  const r = await paidFor(this); assert.ok(r.open); assert.equal(r.paid <= 0, true);
  assert.match(await this.play(() => STORY.mem.seen), /disappointed/);
});

// ---------- screens ----------
When(/^(?:she|he|they) flies? in until the (black hole|neutron star) and its no-go ring fill the view$/, function (what) {
  return this.play(what => {
    F.ents = []; F.spawnT = 1e9; const wl = wellOf(SYS(G.sys)), rg = noGoR(wl, P.st.acc), a = -2.4;
    const d = what === 'black hole' ? rg * 0.6 : rg * 0.62;
    P.x = Math.cos(a) * d; P.y = Math.sin(a) * d; P.vx = P.vy = 0; P.a = a + Math.PI;
    for (let i = 0; i < (what === 'black hole' ? 10 : 4); i++) STORY.press('Minus');
    STORY.frames(2); P.x = Math.cos(a) * d; P.y = Math.sin(a) * d; P.vx = P.vy = 0;
  }, what);
});
When(/^(?:she|he|they) flies? in until (both suns|the close pair) (?:are|is) in view$/, function (which) {
  return this.play(() => {
    F.ents = []; F.spawnT = 1e9; const s = SYS(G.sys), c0 = sunPos(s.suns[0], G.day), c1 = sunPos(s.suns[1], G.day);
    // at their common centre, between the two suns, looking across at both
    P.x = (c0.x + c1.x) / 2; P.y = (c0.y + c1.y) / 2 + 60; P.vx = P.vy = 0; P.a = -2.5;
    for (let i = 0; i < 4; i++) STORY.press('Minus');
    STORY.frames(2);
  });
});
