'use strict';
// Plan from the dock, the rules that live in js/port (tests/stories/plan-from-the-dock.feature,
// rules 1, 4, 5, 14, and 15): where the gate map may be opened, the offers on the board at her
// berth, what she does on entering a stop's system, and what casting off does with a route.
// Each test is titled with its rule and plays it with the folders up to js/port, with no page.
//
// What these tests ask of the game:
//   PORT.mayMap()      true in flight (G.mode 'fly' or 'map') and at a berth (G.mode 'dock' with PORT.loc);
//                      false with a landing party or aboard a derelict (G.mode 'dock', PORT.loc null), in a
//                      gate crossing (F.transit), and once the ship is lost (F.dead)
//   PORT.offers()      the contracts on the board of her berth, less any she has taken; [] in flight and
//                      on a cargo tether (PORT.tether)
//   PORT.offersFor(s)  those bound for the system s, in the board's order, each as
//                      { job, kind, pay, deadline, left, jumps, days }: kind is the board's word ("Courier"),
//                      left the whole days to the deadline as the board gives them, and jumps and days are
//                      hops() and lag() from the berth's system
//   G.stops, plotRoute, addStop (js/flight/navigation.js), and enterSystem (js/flight/arrive.js)
// The game is galaxy 21: Port Belith in Sarsarmi, and on day 0 its board offers 6 contracts, to Vecotal,
// Darorpri, Akux, Belrha, Shalo, and Nezandar, in that order.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

let made;
const career = () => { made = made || part('port'); made.run('beginCareer(21); PORT.notes = []; F.msgs = [];'); return made; };

const SYS_ID = { Akux: '-2387.511.0.0', Vecotal: '-2387.511.0.3', Darorpri: '-2390.509.0.1', Belrha: '-2390.512.0.3', Shalo: '-2390.511.0.0', Nezandar: '-2387.509.-1.1' };

test('The gate map may be opened in flight and at a berth, and in 0 other places: not with a landing party, not aboard a derelict, not in a gate crossing, and not once the ship is lost', () => {
  const g = career();
  const may = () => g.run('PORT.mayMap()');
  const flying = () => g.run('beginCareer(21); PORT.castOff()');
  // at a berth, the one she starts at, with the crew aboard or on a cargo tether
  assert.equal(may(), true, 'at a berth');
  g.run('PORT.tether = true');
  assert.equal(may(), true, 'at a berth on a cargo tether');
  // in flight, and on the map in flight
  flying();
  assert.equal(may(), true, 'in flight');
  g.run("G.mode = 'map'");
  assert.equal(may(), true, 'on the map in flight');
  // with a landing party on a world
  g.run("beginCareer(21); PORT.land(SYS(G.sys).locs.find(l => l.type === 'planet' && !l.settle))");
  assert.equal(g.run("G.mode === 'dock' && PORT.loc === null"), true, 'the landing party is on the ground');
  assert.equal(may(), false, 'with a landing party');
  // aboard a derelict
  flying();
  const derelict = g.run("(() => { const l = { id: 'test:derelict', type: 'derelict', name: 'Derelict', sys: G.sys, seed: 1, tier: 1 }; PORT.board(l); return G.mode === 'dock' && PORT.loc === null; })()");
  assert.equal(derelict, true, 'the crew are aboard the derelict');
  assert.equal(may(), false, 'aboard a derelict');
  // in a gate crossing
  flying();
  g.run('F.transit = { t: 0, from: G.sys, to: G.sys, days: 1, d0: G.day, crossed: false }');
  assert.equal(may(), false, 'in a gate crossing');
  // once the ship is lost
  flying();
  g.run('F.dead = true');
  assert.equal(may(), false, 'once the ship is lost');
  g.run('F.dead = false; beginCareer(21); F.dead = true');
  assert.equal(may(), false, 'lost at a berth');
});

test('The offers the map marks are those of the board at her berth, less any she has taken; there are 0 in flight, and 0 on a cargo tether', () => {
  const g = career();
  const r = g.play(() => {
    const out = {}, ids = list => list.map(j => j.id);
    const board = ids(boardJobs(PORT.loc));
    out.board = board; out.offers = ids(PORT.offers());
    const take = board[2]; PORT.accept(take);
    out.taken = take; out.afterTaking = ids(PORT.offers());
    PORT.tether = true; out.tether = ids(PORT.offers()); PORT.tether = false;
    PORT.castOff(); out.flying = ids(PORT.offers());
    return out;
  });
  assert.equal(r.board.length, 6, 'the board at Port Belith on day 0 offers 6 contracts');
  assert.deepEqual(r.offers, r.board, 'the offers are the board at her berth');
  assert.deepEqual(r.afterTaking, r.board.filter(id => id !== r.taken), 'less the one she has taken');
  assert.deepEqual(r.tether, [], '0 on a cargo tether');
  assert.deepEqual(r.flying, [], '0 in flight');
});

test('The offers bound for 1 system are given in the board\'s order, each with its kind, its pay, its deadline, and its jumps and gate days from the berth', () => {
  const g = career();
  const r = g.play(ids => {
    const out = {}, shape = list => list.map(o => ({ id: o.job.id, kind: o.kind, pay: o.pay, deadline: o.deadline, left: o.left, jumps: o.jumps, days: o.days }));
    out.akux = shape(PORT.offersFor(ids.Akux));
    out.vecotal = shape(PORT.offersFor(ids.Vecotal));
    out.survey = shape(PORT.offersFor(ids.Shalo));       // a contract that names a system, with no jumps of its own
    out.tour = shape(PORT.offersFor(ids.Nezandar));
    out.none = PORT.offersFor(U.start).length;
    // 3 offers for 1 system: the board's order is neither the order of pay nor of deadline
    const real = boardJobs, board = real(PORT.loc), akux = board.find(j => j.to && locById(j.to).sys === ids.Akux);
    const extra = (id, pay, deadline) => Object.assign({}, akux, { id, pay, deadline });
    boardJobs = l => real(l).concat([extra('test/low', 100, 10), extra('test/high', 9000, 99)]);
    out.three = shape(PORT.offersFor(ids.Akux)).map(o => o.id);
    out.akuxId = akux.id; out.byDeadline = [akux.id, 'test/low', 'test/high'];
    boardJobs = real;
    return out;
  }, SYS_ID);
  assert.deepEqual(r.akux.map(o => ({ ...o, id: undefined })), [{ id: undefined, kind: 'Courier', pay: 1480, deadline: 43.2, left: 43, jumps: 4, days: 33 }], 'the courier run to Akux');
  assert.deepEqual(r.vecotal.map(o => ({ ...o, id: undefined })), [{ id: undefined, kind: 'Courier', pay: 1500, deadline: 45.2, left: 45, jumps: 4, days: 35 }], 'the courier run to Vecotal');
  assert.deepEqual(r.survey.map(o => ({ ...o, id: undefined })), [{ id: undefined, kind: 'Survey', pay: 1540, deadline: 57, left: 57, jumps: 4, days: 41 }], 'a survey, whose jumps and days are the berth\'s own');
  assert.deepEqual(r.tour.map(o => ({ ...o, id: undefined })), [{ id: undefined, kind: 'Tour', pay: 3250, deadline: 67, left: 67, jumps: 5, days: 47 }], 'stargazers to fly across Nezandar');
  assert.equal(r.none, 0, 'no offer is bound for the berth\'s own system');
  assert.deepEqual(r.three, [r.akuxId, 'test/low', 'test/high'], 'in the board\'s order');
});

// ---------- rules 14 and 15: following a route to a stop ----------
// A career flying from Port Belith with the route plotted to Akux and on to Vecotal, a pilot at the helm
// if asked, and food and wages enough for the crossings. follow() flies the route as a captain does: to
// each gate, the autopilot engaged for it, and through it.
const SCENE = `(ids, o) => {
  beginCareer(21); PORT.castOff(); PORT.notes = []; F.msgs = [];
  G.p.cargo = { food: 400 }; G.p.credits = 20000; G.p.wards = 99; // worn links must not stop her, or sink her
  if (o.pilot) { G.p.crew.push(crewMember('Tamsin Okoro', 'human', 'pilot')); syncP(); }
  plotRoute(ids.Akux); addStop(ids.Vecotal);
  const owner = SYS(G.sys).govs[0];
  G.jobs = (o.jobs || []).map((to, i) => to === 'survey' ? { id: 'test/' + i, type: 'survey', sys: ids.Akux, need: 2, done: 0, pay: 500, deadline: 999, owner, desc: 'A survey.' }
    : { id: 'test/' + i, type: 'courier', to, pay: 500, deadline: 999, owner, desc: 'A courier run.' });
  return true;
}`;
const FOLLOW = `(target) => {
  for (let n = 0; G.sys !== target && n < 20; n++) {
    const gate = navFor(SYS(G.sys), G.route[0]), at = locPos(gate, G.day);
    P.x = at.x - 150; P.y = at.y; F.nav = gate; F.auto = true;
    jump(gate, G.route[0]); finishTransit();
  }
  return G.sys === target;
}`;
// What the captain has on arrival: the stops and the route left, whether the autopilot is on, and the destination.
const ARRIVAL = `() => ({ sys: G.sys, stops: G.stops, route: G.route, auto: F.auto, nav: F.nav ? { id: F.nav.id, type: F.nav.type, links: F.nav.links || null } : null })`;

test('Entering a stop\'s system strikes that 1 stop and keeps the rest of the route; the destination is the port of the 1st contract she holds that is bound there, or else the route\'s next gate; and out of a gate the autopilot stands down', () => {
  const g = career();
  g.run(`var SCENE = ${SCENE}, FOLLOW = ${FOLLOW}, ARRIVAL = ${ARRIVAL};`);
  const STATION = SYS_ID.Akux + ':1', ZANLI = SYS_ID.Vecotal + ':13';
  const run = (opts, target) => g.play((ids, o, target) => { SCENE(ids, o); const arrived = FOLLOW(target); return { arrived, now: ARRIVAL() }; }, SYS_ID, opts, target);
  // with a pilot at the helm, and a survey (which has no port) held before the run to Akux Claim Station
  const akux = run({ pilot: true, jobs: ['survey', STATION, ZANLI] }, SYS_ID.Akux);
  assert.equal(akux.arrived, true, 'she reaches Akux');
  assert.deepEqual(akux.now.stops, [SYS_ID.Vecotal], 'Akux, the 1st stop, is struck and Vecotal is kept');
  assert.deepEqual(akux.now.route, [SYS_ID.Vecotal], 'the route that is left is the last gate, to Vecotal');
  assert.equal(akux.now.auto, false, 'the autopilot stands down, with a pilot at the helm');
  assert.equal(akux.now.nav && akux.now.nav.id, STATION, 'the destination is the port of the 1st contract she holds that is bound there (the survey has none)');
  // with no contract bound there, the destination is the route's next gate
  const bare = run({ pilot: true, jobs: [ZANLI] }, SYS_ID.Akux);
  assert.deepEqual(bare.now.stops, [SYS_ID.Vecotal], 'Akux is struck');
  assert.equal(bare.now.auto, false, 'the autopilot stands down');
  assert.equal(bare.now.nav && bare.now.nav.type, 'gate', 'the destination is a gate');
  assert.ok(bare.now.nav && bare.now.nav.links && bare.now.nav.links.includes(SYS_ID.Vecotal), 'the gate to Vecotal, the route\'s next');
  // the last stop: nothing of the route is left, and the destination is the port she holds a contract for there
  const last = run({ pilot: true, jobs: [STATION, ZANLI] }, SYS_ID.Vecotal);
  assert.deepEqual(last.now.stops, [], 'Vecotal, the last stop, is struck');
  assert.deepEqual(last.now.route, [], 'and the route is done');
  assert.equal(last.now.auto, false, 'the autopilot stands down');
  assert.equal(last.now.nav && last.now.nav.id, ZANLI, 'the destination is Gen-ship Zanli');
});

test('Casting off with a route plotted sets the destination to the route\'s next gate', () => {
  const g = career();
  g.run(`var SCENE = ${SCENE}, FOLLOW = ${FOLLOW};`);
  const r = g.play(ids => {
    const gateTo = sid => F.nav && F.nav.type === 'gate' && F.nav.links.includes(sid);
    const out = {};
    // docked at the berth, a route plotted (to Akux, and on to Vecotal) and then she casts off
    beginCareer(21); plotRoute(ids.Akux); addStop(ids.Vecotal);
    PORT.castOff();
    out.fromBerth = gateTo(G.route[0]); out.gateId = F.nav && F.nav.id;
    // from a stop the route goes on: berthed at Akux with the route to Vecotal still to go
    SCENE(ids, {}); FOLLOW(ids.Akux);
    F.ents = []; F.nav = null; arrive(settlements(ids.Akux)[0]);
    out.docked = G.mode === 'dock' && !!PORT.loc; out.left = G.route.slice(); out.navDocked = F.nav;
    PORT.castOff();
    out.fromStop = gateTo(ids.Vecotal);
    return out;
  }, SYS_ID);
  assert.equal(r.fromBerth, true, 'cast off with a route, the destination is the gate to its first system');
  assert.ok(r.gateId, 'the destination is a gate of the system');
  assert.equal(r.docked, true, 'she docks at Akux Claim Station, the 1st stop');
  assert.deepEqual(r.left, [SYS_ID.Vecotal], 'the route that is left runs to Vecotal');
  assert.equal(r.fromStop, true, 'cast off from the stop, the destination is the gate to Vecotal');
});

test('Waking at a port after the ship is lost runs the route afresh from that port, so its days are true', () => {
  const g = career();
  g.run(`var SCENE = ${SCENE};`);
  const r = g.play(ids => {
    SCENE(ids, {});
    const dock = G.p.lastDock, home = G.sys;
    const gate = navFor(SYS(G.sys), G.route[0]); jump(gate, G.route[0]); finishTransit(); // 1 jump out, off the way home
    const off = G.sys !== home;
    F.dead = true; PORT.replaceShip();
    return { off, back: G.sys === home && locById(dock).sys === home, stops: G.stops.slice(), route: G.route.slice(), want: layRoute(G.stops, G.sys), rows: routeStops().map(x => ({ sys: x.sys, jumps: x.jumps, days: x.days })), wantDays: (() => { let d = 0, a = G.sys; for (const b of layRoute(G.stops, G.sys)) { d += linkBetween(a, b).days; a = b; } return d; })() };
  }, SYS_ID);
  assert.equal(r.off, true, 'she was a jump out');
  assert.deepEqual(r.stops, [SYS_ID.Akux, SYS_ID.Vecotal], 'both stops are kept');
  assert.deepEqual(r.route, r.want, 'the route runs from where she wakes through the stops');
  assert.equal(r.rows.reduce((n, x) => n + x.days, 0), r.wantDays, 'and its days are those of the gates it uses');
});
