'use strict';
// The small print, part one: orders from the captain's console, routes from the contract list,
// customs and refused berths, and contracts paid off.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const cr = n => n.toLocaleString('en-US');

// ---------- cargo over the side ----------
When('{captain} jettisons/jettison her/his/their {good} from the console', function (c, g) {
  return this.play(g => { STORY.press('KeyI'); STORY.click('stab', 'cargo'); STORY.click('jet', g); STORY.press('KeyI'); }, g);
});
Then('{int} crates of {good} drift astern of her/his/their ship', async function (n, g) {
  // how far each lot of crates lies along the ship's heading: astern is behind the hull
  const lots = await this.play(g => F.picks.filter(k => k.g === g).map(k => ({ q: k.q, ahead: (k.x - P.x) * Math.cos(P.a) + (k.y - P.y) * Math.sin(P.a), hull: P.size })), g);
  assert.equal(lots.length, 1, `${lots.length} lots of crates overboard`); assert.equal(lots[0].q, n);
  assert.ok(lots[0].ahead < -lots[0].hull, `the crates lie ${Math.round(lots[0].ahead)} ahead of the ship`);
});
When('{count} seconds pass', function (n) { return this.play(n => STORY.frames(n * 60), n); });
When('{captain} flies/fly back over the crates', function (c) {
  return this.play(() => {
    const k = F.picks[0]; if (!k) throw new Error('the crates are gone');
    const aboard = () => { if (!F.picks.includes(k)) return true; P.x = k.x; P.y = k.y; P.vx = k.vx; P.vy = k.vy; return false; };
    aboard(); STORY.framesUntil(aboard, 'the crates to come aboard', 120);
  });
});

// ---------- crew put ashore ----------
const signOn = role => function () {
  return this.play(role => { G.p.crew.push(crewMember('Odile Marsh', 'human', role)); syncP(); UI.renderAny(); }, role);
};
Given('a human medic has signed on', signOn('medic'));
Given('{captain} has/have a medic aboard', function (c) { return signOn('medic').call(this); });
Given('{captain} has/have no medic aboard', async function (c) { assert.equal(await this.play(() => pstats().medic), false); });
When('{captain} dismisses/dismiss the medic from the console', function (c) {
  return this.play(() => { STORY.press('KeyI'); STORY.click('stab', 'crew'); STORY.click('dismiss', G.p.crew.findIndex(x => x.role === 'medic')); });
});
Then('her/his/their crew list names only the gunner', async function () {
  const r = await this.play(() => ({ roles: G.p.crew.map(x => x.role), listed: [...document.querySelectorAll('#panel ul.crew li')].map(li => li.textContent) }));
  assert.deepEqual(r.roles, ['gunner']); assert.equal(r.listed.length, 2, r.listed.join(' | '));
  assert.match(r.listed[0], /Gunner/); assert.match(r.listed[1], /deckhand/);
});
Then('no medic stands by for her/his/their landing parties', async function () {
  assert.deepEqual(await this.play(() => [pstats().medic, P.st.medic]), [false, false]);
});
When('{captain} dismisses/dismiss both deckhands', function (c) { return this.play(() => { STORY.click('dismisshand'); STORY.click('dismisshand'); }); });
Then('no deckhands are left, and the console offers none to dismiss', async function () {
  assert.deepEqual(await this.play(() => ({ hands: G.p.hands, greyed: STORY.button('dismisshand').disabled })), { hands: 0, greyed: true });
});

// ---------- contracts dropped ----------
When('{captain} casts/cast off and abandons/abandon it from the console', function (c) {
  return this.play(() => {
    const j = STORY.mem.job; STORY.mem.rep0 = rep(j.owner);
    STORY.undock(); STORY.press('KeyI'); STORY.click('stab', 'jobs'); STORY.click('abandon', j.id);
  });
});
const thinks = sign => async function (n) {
  const r = await this.play(() => ({ before: STORY.mem.rep0, now: rep(STORY.mem.job.owner) }));
  assert.equal(r.now - r.before, sign * n, `standing ${r.before} -> ${r.now}`);
};
Then('whoever posted it thinks {int} point(s) less of her/him/them', thinks(-1));
Then('whoever posted it thinks {int} point(s) more of her/him/them', thinks(1));

// ---------- routes from the contract list ----------
// A contract in hand without a trip to find it: the capital's own board signs it.
const hold = (world, job) => world.play(job => {
  const l = PORT.loc || locById(G.p.lastDock);
  const j = STORY.mem.job = Object.assign({ id: `story-${job.type}-${G.jobs.length}`, from: l.id, owner: l.owner, pay: 800, deadline: G.day + 60 }, job);
  if (j.to === 'here') j.to = l.id;
  if (j.to === 'far') {
    j.to = null;
    for (const [sid, h] of bfs(G.sys, 3, 400)) if (h === 3 && !j.to) { const port = settlements(sid).find(x => x.dock); if (port) j.to = port.id; }
    if (!j.to) throw new Error('no port three jumps away');
  }
  G.jobs.push(j); UI.renderAny();
  return j;
}, job);
Given('{captain} holds/hold a courier run to a port three jumps away', function (c) {
  return hold(this, { type: 'courier', to: 'far', desc: 'Carry a sealed message three jumps.' });
});
Given('{captain} holds/hold a mining contract that ends at the capital', function (c) {
  return hold(this, { type: 'mining', to: 'here', good: 'ore', qty: 10, desc: 'Deliver 10 units of raw ore here. Mining it yourself is encouraged.' });
});
Given('every link out of the capital\'s system has collapsed', function () {
  return this.play(() => { for (const e of links(G.sys)) { const L = linkInfo(e.key); G.wear[e.key] = L.base - L.decay * Math.max(0, G.day); } });
});
When('{captain} plots/plot a route to it from the Contracts tab', async function (c) {
  this.route = await this.play(() => {
    const j = STORY.mem.job, to = j.sys != null ? j.sys : locById(j.to).sys;
    STORY.click('tab', 'jobs'); STORY.click('route', to);
    // the fastest chain of open gates, worked out the slow way, to hold the game's route against
    const all = region(G.sys, 6, 600), d = new Map(all.map(id => [id, Infinity])); d.set(G.sys, 0);
    for (let again = true, pass = 0; again && pass < 60; pass++) {
      again = false;
      for (const u of all) if (d.get(u) < Infinity) for (const e of links(u)) if (d.has(e.to) && linkCond(e.key) > 0.02 && d.get(u) + e.days < d.get(e.to)) { d.set(e.to, d.get(u) + e.days); again = true; }
    }
    let at = G.sys, chained = true; for (const b of G.route) { if (!linkBetween(at, b)) chained = false; at = b; }
    return { notes: STORY.notes(), name: SYS(to).name, here: SYS(G.sys).name, jumps: G.route.length, days: routeDays(), fastest: d.get(to), ends: at === to, chained };
  });
});
Then('a note gives the route as {int} jumps, and the days in transit its gates take', function (n) {
  const r = this.route;
  assert.equal(r.jumps, n); assert.ok(r.days > 0, `${r.days} days`);
  assert.ok(r.notes.includes(`Route plotted to ${r.name}: ${n} jumps, ${r.days} days in transit.`), r.notes.join(' | '));
});
Then('the route plotted is the fastest chain of gates there', function () {
  const r = this.route;
  assert.ok(r.chained && r.ends, 'the route is not a chain of gates to the port\'s system');
  assert.equal(r.days, r.fastest, `the route takes ${r.days} days; the fastest takes ${r.fastest}`);
});
Then('a note says no jump is needed, as she/he/they is/are already in that system', function () {
  const r = this.route;
  assert.equal(r.name, r.here); assert.equal(r.jumps, 0);
  assert.ok(r.notes.includes(`No jump needed: you are already in the ${r.here} system.`), r.notes.join(' | '));
});
Then('a note says no safe route was found within reach', function () {
  const r = this.route;
  assert.ok(r.notes.includes(`No safe route to ${r.name} found within reach.`), r.notes.join(' | '));
});
Then('no route is plotted', function () { assert.equal(this.route.jumps, 0); });

// ---------- customs ----------
// Asks a port for a berth with the customs officers' dice loaded: they search (true) or wave the
// ship through (false) whenever the game lets them roll. Remembers the odds they rolled at.
const berth = (world, search, capital) => world.play((search, capital) => {
  const m = STORY.mem, l = locById(capital ? G.p.lastDock : m.place);
  m.place = l.id; m.narc0 = G.p.cargo.narc || 0;
  STORY.dockAt(l, go => { m.rep0 = rep(l.owner); m.odds = STORY.dice({ chance: p => p === 0.4 || p === 0.6 ? search : undefined }, go).filter(p => p === 0.4 || p === 0.6); });
}, search, capital);
When('{captain} docks/dock at the capital again and customs search her/his/their hold', function (c) { return berth(this, true, true); });
When('{captain} docks/dock at the capital again and customs wave her/him/them through', function (c) { return berth(this, false, true); });
When('{captain} flies/fly there, dock(s), and customs search her/his/their hold', function (c) { return berth(this, true, false); });
When('{captain} flies/fly there and dock(s), with customs ready to search if they may', function (c) { return berth(this, true, false); });
const findPort = (what, test) => async function () {
  const found = await this.play(test => {
    const ok = { cruel: (l, o) => o.law === 'L' && o.moral === 'E' && l.hazard <= pstats().env, loose: (l, o) => o.law !== 'L' && l.hazard <= pstats().env, harsh: (l, o) => o.law === 'L' && !STORY.aboard(l) }[test];
    for (const s of nearSystems(8, 300)) for (const l of s.locs) if (l.settle && l.dock && ok(l, ORG(l.owner))) { STORY.mem.place = l.id; return `${l.sname}, ${alignName(ORG(l.owner))}`; }
    return null;
  }, test);
  assert.ok(found, `no ${what} within eight jumps`);
};
Given('a port of a lawful evil government lies within eight jumps', findPort('lawful evil port', 'cruel'));
Given('a port of a government that is not lawful lies within eight jumps', findPort('port outside lawful space', 'loose'));
Given('a lawful port too harsh for her/his/their crew lies within eight jumps', findPort('lawful port too harsh for the crew', 'harsh'));
Then('the dreamspore is confiscated', async function () {
  assert.deepEqual(await this.play(() => ({ before: STORY.mem.narc0 > 0, now: G.p.cargo.narc || 0 })), { before: true, now: 0 });
});
Then('a note says customs found {int} units and fined her/him/them {amount} credits', async function (q, fine) {
  const notes = await this.play(() => STORY.notes());
  assert.ok(notes.includes(`Customs found ${q} units of dreamspore. Confiscated, fined ${cr(fine)} cr.`), notes.join(' | '));
});
Then('{captain} has/have paid {amount} credits of the fine', async function (c, n) {
  assert.equal(await this.play(() => STORY.mem.c0 - G.p.credits), n);
});
Then('the port\'s government thinks {int} points less of her/him/them', async function (n) {
  const r = await this.play(() => ({ before: STORY.mem.rep0, now: rep(locById(STORY.mem.place).owner) }));
  assert.equal(r.before - r.now, n, `standing ${r.before} -> ${r.now}`);
});
Then('customs had {int} chances in 10 of searching', async function (n) {
  assert.deepEqual(await this.play(() => STORY.mem.odds), [n / 10]);
});
Then('{captain} has/have kept her/his/their dreamspore and paid no fine', async function (c) {
  const r = await this.play(() => ({ kept: (G.p.cargo.narc || 0) === STORY.mem.narc0 && STORY.mem.narc0 > 0, paid: STORY.mem.c0 - G.p.credits, notes: STORY.notes().filter(n => /Customs/.test(n)), docked: G.mode === 'dock' && !!PORT.loc }));
  assert.deepEqual(r, { kept: true, paid: 0, notes: [], docked: true });
});

// ---------- a berth refused ----------
// Comes alongside the capital with one raider d away, nobody else about, and presses F.
const hail = (world, d) => world.play(d => {
  const l = locById(G.p.lastDock);
  for (let i = 0; i < 600; i++) { STORY.parkBeside(l); if (STORY.reaches(l)) break; STORY.frames(120); }
  F.ents = []; const e = STORY.near('raider', 'raider', d, 0); e.vx = P.vx; e.vy = P.vy;
  STORY.press('KeyF');
}, d);
When('{captain} asks/ask the capital for a berth with a raider {amount} away', function (c, d) { return hail(this, d); });
When('{captain} asks/ask again with the raider {amount} away', function (c, d) { return hail(this, d); });
Then('{captain} is/are told {string}', async function (c, text) {
  const said = await this.play(() => STORY.msgs().concat([...document.querySelectorAll('#toast div')].map(d => d.textContent), STORY.notes()));
  assert.ok(said.includes(text), `the game said: ${JSON.stringify(said)}`);
});

// ---------- contracts paid off ----------
Given('the contract board at the capital offers a mining contract', async function () {
  const job = await this.play(() => {
    let j = null;
    for (let d = 0; d <= 200 && !j; d += 5) { G.day = d; j = boardJobs(PORT.loc).find(x => x.type === 'mining' && x.qty > 1); }
    if (j) { STORY.mem.job = j; STORY.click('tab', 'jobs'); }
    return j;
  });
  assert.ok(job, 'the board offered no mining contract in 200 days');
});
// Back to the port the contract ends at, with so many units more or fewer than it asks for.
const deliver = (world, spare) => world.play(spare => {
  const j = STORY.mem.job; G.p.cargo[j.good] = j.qty + spare; STORY.mem.rep0 = rep(j.owner);
  STORY.dockAt(locById(j.to));
}, spare);
When('{captain} casts/cast off and docks/dock there again one unit short', function (c) { return deliver(this, -1); });
When('{captain} casts/cast off and docks/dock there again with two units to spare', function (c) { return deliver(this, 2); });
Then('the contract is still open, and nothing has been taken from her/his/their hold', async function () {
  const r = await this.play(() => { const j = STORY.mem.job; return { open: G.jobs.some(x => x.id === j.id), short: j.qty - (G.p.cargo[j.good] || 0), paid: G.p.credits - STORY.mem.c0 }; });
  assert.deepEqual(r, { open: true, short: 1, paid: 0 });
});
Then('the contract\'s goods are taken from her/his/their hold, leaving the two spare', async function () {
  const r = await this.play(() => { const j = STORY.mem.job; return { left: G.p.cargo[j.good] || 0, notes: STORY.notes(), pay: j.pay }; });
  assert.equal(r.left, 2); assert.ok(r.notes.includes(`Mining contract delivered. +${cr(r.pay)} cr.`), r.notes.join(' | '));
});

// A survey contract for a nearby system with worlds enough to scan or land on.
const survey = (world, need, count) => world.play((need, count) => {
  const l = PORT.loc || locById(G.p.lastDock);
  const s = nearSystems(4, 100).find(x => x.id !== G.sys && !(x.owner && ORG(x.owner).sp === 'quiet') && STORY.unsurveyed(x).length > need);
  if (!s) throw new Error('no system with unsurveyed worlds within four jumps');
  for (let i = 0; i < count; i++) G.jobs.push({ id: `story-survey-${i}`, type: 'survey', sys: s.id, need, done: 0, pay: 700 + 420 * need, deadline: G.day + lag(G.sys, s.id) + 16, from: l.id, owner: l.owner, desc: `Survey ${need} unscanned worlds in ${s.name}. Scan with C.` });
  STORY.mem.job = G.jobs[G.jobs.length - count];
}, need, count);
Given('{captain} has/have signed a contract to survey {int} world(s) in a nearby system', function (c, n) { return survey(this, n, 1); });
Given('{captain} has/have signed two contracts to survey {int} worlds in a nearby system', function (c, n) { return survey(this, n, 2); });
// Holds station beside an unsurveyed world, close enough that C picks it, and scans it.
const scan = function (c) {
  return this.play(() => {
    F.ents = []; F.target = null; STORY.mem.c0 = G.p.credits;
    for (const w of STORY.unsurveyed()) {
      STORY.hover(w, (w.radius || 30) + 40, 0); STORY.press('KeyC');
      if (!F.scan || F.scan.tgt !== w) { F.scan = null; continue; } // a moon in the way: try the next world
      STORY.framesUntil(() => !F.scan, 'the scan to finish', 300);
      if (G.surveyed[w.id] == null) throw new Error(`the scan of ${w.name} came to nothing: "${STORY.lastMsg()}"`);
      return;
    }
    throw new Error('no unsurveyed world here could be scanned');
  });
};
When('{captain} scans/scan an unsurveyed world from orbit', scan);
When('{captain} scans/scan another unsurveyed world from orbit', scan);
Then('her/his/their contract list shows {int} of {int} worlds surveyed', async function (done, need) {
  const r = await this.play(() => {
    STORY.press('KeyI'); STORY.click('stab', 'jobs'); const text = STORY.panelText(); STORY.press('KeyI');
    return { text, done: STORY.mem.job.done };
  });
  assert.equal(r.done, done); assert.ok(r.text.includes(`${done}/${need} surveyed`), r.text);
});
const feesPaid = count => async function (c) {
  const r = await this.play(() => ({ paid: G.p.credits - STORY.mem.c0, fee: STORY.mem.job.pay, open: G.jobs.map(j => `${j.id} ${j.done}/${j.need}`), log: G.log.filter(e => /Survey contract fulfilled/.test(e.text)).length }));
  assert.deepEqual(r.open, [], 'contracts still open'); assert.equal(r.paid, r.fee * count); assert.equal(r.log, count);
};
Then('the survey fee is paid, and {captain} has/have no contracts left', feesPaid(1));
Then('both survey fees are paid, and {captain} has/have no contracts left', feesPaid(2));
When('{captain} lands/land on an unsurveyed world and sends/send a landing party', function (c) {
  return this.play(() => {
    let w = STORY.unsurveyed().find(p => p.hazard <= pstats().env);
    // none here: the nearest system that has one
    if (!w) for (const s of nearSystems(8, 300)) { const c = STORY.unsurveyed(s).find(p => p.hazard <= pstats().env); if (c) { STORY.visit(s.id); w = c; break; } }
    if (!w) throw new Error('no unsurveyed world here that the crew could stand on');
    STORY.mem.place = w.id; STORY.dockAt(w);
    STORY.mem.c0 = G.p.credits; STORY.dice({ f: 1, chance: () => false }, () => STORY.click('expedition', w.id));
  });
});
Then('her/his/their console counts {int} survey(s)', async function (n) {
  const r = await this.play(() => {
    STORY.undock(); STORY.press('KeyI');
    const dt = [...document.querySelectorAll('#panel dt')].find(x => /surveys/.test(x.textContent)), shown = dt && dt.nextElementSibling.textContent;
    STORY.press('KeyI');
    return { shown, surveys: G.stats.surveys, kills: G.stats.kills, jobs: G.stats.jobs };
  });
  assert.equal(r.surveys, n); assert.equal(r.shown, `${r.kills} · ${r.jobs} · ${n}`);
});
