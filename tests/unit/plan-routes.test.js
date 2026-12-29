'use strict';
// Plan from the dock, Part 2: a route with more than one stop (tests/stories/plan-from-the-dock.feature,
// rules 9 to 13 and 16 to 18). Each test is titled with its rule and plays it with the folders up to
// js/flight, with no page. Rule 14 (reaching a stop) and rule 15 (casting off) are in js/port, so they are
// in plan-from-the-dock.test.js.
//
// What these tests ask of the game, all in js/flight/navigation.js unless said:
//   G.stops          the ids of the systems she means to call at, in her order, beside G.route (the plain
//                    list of systems still to enter, every leg of it end to end); newGame starts it empty
//   STOPS_MAX = 6
//   layRoute(stops, from = G.sys)   the systems from there through every stop by the fastest chain of gates
//                    for each leg, or null when a leg has no safe chain; it changes nothing
//   plotRoute(to)    replaces the route with 1 stop; addStop(to) gives { ok, text } (when ok is false the
//                    route is as it was); clearRoute()
//   routeStops()     [{ sys, jumps, days, arrive }], a row for each stop: the jumps and gate days from the
//                    stop before (or from here), and the day she would arrive, G.day plus every gate day before it
//   slack(arrive, deadline)   { late, days }: whole days to spare rounded down, or whole days late rounded up
//   enterSystem(sid, from) (js/flight/arrive.js) runs the route afresh when the system is off the route
//   applySave(g) (js/flight/career.js) gives an older save 1 stop, the last system of its route, or none
// The game is galaxy 21, the captain a new one in flight beside the capital Sarsarmi, on day 0.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

const SYS_ID = { Akux: '-2387.511.0.0', Vecotal: '-2387.511.0.3', Darorpri: '-2390.509.0.1', Belrha: '-2390.512.0.3', Shalo: '-2390.511.0.0', Nezandar: '-2387.509.-1.1' };

// One game for the file, and a fresh career in it for each test: the Wren Skiff in open space beside the capital.
let made;
function career() {
  if (!made) {
    made = part('flight');
    made.play(() => { KIT = { F0: JSON.stringify(F), R0: Object.assign({}, R) }; newGame(21); KIT.G0 = JSON.stringify(G); });
  }
  made.play(() => {
    for (const k of Object.keys(F)) delete F[k];
    Object.assign(F, JSON.parse(KIT.F0)); Object.assign(R, KIT.R0);
    Object.assign(INPUT, { k: {}, mx: null, my: null, mdown: false, mouseAim: false, pad: {} });
    Object.assign(PORT, { loc: null, tether: false, drones: false, notes: [], rumors: [] });
    difficulty = 'medium';
    G = JSON.parse(KIT.G0); rebuildLinks([]);
    firstDay(locById(G.p.lastDock));
    F.ents = []; F.roids = []; F.msgs = []; F.spawnT = 1e9; P.vx = 0; P.vy = 0; P.a = 0;
  });
  return made;
}
// The route a leg at a time, as the game plotted a single route before stops: the reference for what "the fastest chain" is.
const LEGS = `(from, stops) => { const keep = [G.sys, G.route, G.stops]; let at = from, all = [], days = 0; G.sys = from;
  for (const s of stops) { G.sys = at; plotRoute(s); all = all.concat(G.route); days += routeDays(); at = s; }
  [G.sys, G.route, G.stops] = keep; return { route: all, days }; }`;

test('A route has from 1 to 6 stops, in the order she added them, and runs from each stop to the next by the fastest chain of gates', () => {
  const g = career();
  const r = g.play((ids, LEGS) => {
    const legs = (from, stops) => eval(LEGS)(from, stops), out = {};
    const six = [ids.Akux, ids.Vecotal, ids.Darorpri, ids.Belrha, ids.Nezandar, links(G.sys)[0].to];
    out.six = six;
    plotRoute(six[0]);
    out.one = { stops: G.stops.slice(), route: G.route.slice(), want: legs(G.sys, six.slice(0, 1)) };
    out.added = [];
    for (let i = 1; i < 6; i++) { out.added.push(addStop(six[i]).ok); }
    out.max = STOPS_MAX;
    out.full = { stops: G.stops.slice(), route: G.route.slice(), days: routeDays(), want: legs(G.sys, six) };
    // a route of 2 stops, the first she names the second she adds
    plotRoute(ids.Vecotal); addStop(ids.Akux);
    out.back = { stops: G.stops.slice(), route: G.route.slice(), days: routeDays(), jumps: G.route.length, want: legs(G.sys, [ids.Vecotal, ids.Akux]) };
    // layRoute reads and changes nothing
    out.layWant = legs(G.sys, [ids.Akux, ids.Vecotal]).route; out.layFromWant = legs(ids.Akux, [ids.Vecotal]).route;
    const before = JSON.stringify([G.route, G.stops, F.nav && F.nav.id]);
    out.lay = layRoute([ids.Akux, ids.Vecotal]); out.layFrom = layRoute([ids.Vecotal], ids.Akux);
    out.untouched = before === JSON.stringify([G.route, G.stops, F.nav && F.nav.id]);
    return out;
  }, SYS_ID, LEGS);
  assert.deepEqual(r.one.stops, [r.six[0]], 'a route with 1 stop');
  assert.deepEqual(r.one.route, r.one.want.route, 'and the fastest chain of gates to it');
  assert.deepEqual(r.added, [true, true, true, true, true], 'stops 2 to 6 are added');
  assert.equal(r.max, 6, 'a route has at most 6 stops');
  assert.deepEqual(r.full.stops, r.six, 'a route of 6 stops, in the order she added them');
  assert.deepEqual(r.full.route, r.full.want.route, 'runs from each stop to the next by the fastest chain of gates');
  assert.equal(r.full.days, r.full.want.days, 'and its days in gates are those of the legs');
  assert.deepEqual(r.back.stops, [SYS_ID.Vecotal, SYS_ID.Akux], 'the order of the stops is hers: Vecotal, and then Akux');
  assert.deepEqual(r.back.route, r.back.want.route, 'by the fastest chain of gates for each leg');
  assert.equal(r.back.jumps, 5, '5 jumps');
  assert.equal(r.back.days, 41, 'and 41 days in gates');
  assert.deepEqual(r.lay, r.layWant, 'layRoute gives the systems through every stop');
  assert.deepEqual(r.layFrom, r.layFromWant, 'and from the system it is given');
  assert.equal(r.untouched, true, 'layRoute changes nothing');
});

test('Plotting a route to a system replaces the whole route with 1 stop', () => {
  const g = career();
  const r = g.play(ids => {
    plotRoute(ids.Akux); addStop(ids.Vecotal);
    const two = { stops: G.stops.slice(), jumps: G.route.length };
    plotRoute(ids.Shalo);
    return { two, stops: G.stops.slice(), route: G.route.map(s => SYS(s).name), jumps: G.route.length, days: routeDays(), stopRows: routeStops().length };
  }, SYS_ID);
  assert.equal(r.two.stops.length, 2, 'a route of 2 stops first');
  assert.deepEqual(r.stops, [SYS_ID.Shalo], '1 stop, Shalo');
  assert.deepEqual(r.route, ['Veyrbel', 'Morvorra', 'Baqu', 'Shalo'], 'the way to Shalo alone');
  assert.equal(r.jumps, 4, '4 jumps');
  assert.equal(r.days, 41, 'and 41 days in gates');
  assert.equal(r.stopRows, 1, 'one row of stops');
});

test('Adding a system the route already passes through makes it a stop where it lies, and adds 0 jumps and 0 gate days', () => {
  const g = career();
  const r = g.play(ids => {
    const out = {};
    // Shalo is the fourth of the five jumps to Belrha
    plotRoute(ids.Belrha);
    const before = { route: G.route.slice(), days: routeDays() };
    out.add = addStop(ids.Shalo);
    out.after = { stops: G.stops.slice(), route: G.route.slice(), days: routeDays() };
    out.before = before;
    // a system on the way to the 1st of 2 stops becomes a stop before it
    plotRoute(ids.Akux); addStop(ids.Vecotal);
    const way = G.route[1], again = { route: G.route.slice(), days: routeDays() };
    out.way = way; out.again = again;
    out.addWay = addStop(way);
    out.afterWay = { stops: G.stops.slice(), route: G.route.slice(), days: routeDays() };
    return out;
  }, SYS_ID);
  assert.equal(r.add.ok, true, 'Shalo is added');
  assert.deepEqual(r.after.stops, [SYS_ID.Shalo, SYS_ID.Belrha], 'Shalo is a stop where it lies, before Belrha');
  assert.deepEqual(r.after.route, r.before.route, '0 jumps added: the route is the same systems');
  assert.equal(r.after.days, r.before.days, '0 gate days added');
  assert.equal(r.addWay.ok, true, 'a system on the way to Akux is added');
  assert.deepEqual(r.afterWay.stops, [r.way, SYS_ID.Akux, SYS_ID.Vecotal], 'it is a stop before Akux');
  assert.deepEqual(r.afterWay.route, r.again.route, '0 jumps added there too');
  assert.equal(r.afterWay.days, r.again.days, 'and 0 gate days');
});

test('Plotting a route to a system no safe chain of gates reaches leaves the route and its stops as they were, and says so', () => {
  const g = career();
  const r = g.play(ids => {
    const out = {}, state = () => JSON.stringify([G.stops, G.route, G.sys]);
    for (const e of links(ids.Nezandar)) G.wear[e.key] = 1; // every link of Nezandar is worn through
    // with no route: nothing to keep, and the note alone
    out.none = plotRoute(ids.Nezandar); out.noneState = state();
    // with a route of 2 stops: it stands, and the note says so
    plotRoute(ids.Akux); addStop(ids.Vecotal); const s0 = state(), nav0 = F.nav && F.nav.id;
    out.had = plotRoute(ids.Nezandar); out.hadSame = state() === s0; out.navSame = (F.nav && F.nav.id) === nav0;
    // the port's note through chartRoute is the same words
    G.mode = 'dock'; PORT.notes = []; chartRoute(ids.Nezandar); out.note = PORT.notes.slice(); out.noteSame = state() === s0;
    // her own system keeps its note, and a route she has stands
    out.here = plotRoute(G.sys); out.hereSame = state() === s0;
    out.name = SYS(ids.Nezandar).name;
    return out;
  }, SYS_ID);
  assert.equal(r.none.ok, false, 'no route is plotted');
  assert.equal(r.none.text, `No safe route to ${r.name} found within reach.`, 'with no route, the note alone');
  assert.deepEqual(JSON.parse(r.noneState).slice(0, 2), [[], []], 'and she has none');
  assert.equal(r.had.ok, false, 'a route to it is refused');
  assert.equal(r.had.text, `No safe route to ${r.name} found within reach. Your route stands as it was.`, 'and the note says her route stands');
  assert.equal(r.hadSame, true, 'the stops and the route are as they were');
  assert.equal(r.navSame, true, 'and so is her destination');
  assert.deepEqual(r.note, [r.had.text], 'in port the same words are the port\'s note');
  assert.equal(r.noteSame, true, 'through chartRoute too');
  assert.equal(r.here.ok, false, 'her own system needs no route');
  assert.match(r.here.text, /^No jump needed: /, 'and says so');
  assert.equal(r.hereSame, true, 'a route she has stands');
});

test('Adding the route\'s last stop again, a 7th stop, or a system no safe chain of gates reaches leaves the route as it was, and a note says why', () => {
  const g = career();
  const r = g.play(ids => {
    const out = {}, state = () => JSON.stringify([G.stops, G.route, G.sys]);
    plotRoute(ids.Akux); addStop(ids.Vecotal);
    // the last stop again
    let s0 = state(); out.last = addStop(ids.Vecotal); out.lastSame = state() === s0;
    // a stop that is not the last: already a stop, and nothing changes
    out.early = addStop(ids.Akux); out.earlySame = state() === s0;
    // a system no safe chain of gates reaches: every link of Nezandar is worn through
    for (const e of links(ids.Nezandar)) G.wear[e.key] = 1;
    out.laid = layRoute([ids.Akux, ids.Vecotal, ids.Nezandar]);
    out.far = addStop(ids.Nezandar); out.farSame = state() === s0;
    for (const e of links(ids.Nezandar)) delete G.wear[e.key];
    // a 7th stop
    plotRoute(ids.Akux);
    for (const s of [ids.Vecotal, ids.Darorpri, ids.Belrha, ids.Nezandar, links(G.sys)[0].to]) addStop(s);
    out.six = G.stops.length; s0 = state();
    out.seventh = addStop(links(G.sys)[1].to); out.seventhSame = state() === s0; out.sevenStops = G.stops.length;
    out.names = { Vecotal: SYS(ids.Vecotal).name, Nezandar: SYS(ids.Nezandar).name };
    return out;
  }, SYS_ID);
  assert.equal(r.last.ok, false, 'the last stop again is refused');
  assert.equal(r.lastSame, true, 'the route is as it was');
  assert.match(r.last.text, /Vecotal/, 'the note names the system');
  assert.match(r.last.text, /already/i, 'the note says it is already there');
  assert.match(r.last.text, /last stop/i, 'the last stop of the route');
  assert.equal(r.early.ok, false, 'a stop that is already a stop, but not the last, is refused');
  assert.equal(r.earlySame, true, 'and changes nothing');
  assert.match(r.early.text, /already/i, 'and says it is already a stop');
  assert.equal(r.laid, null, 'layRoute gives null when a leg has no safe chain');
  assert.equal(r.far.ok, false, 'a system no safe chain of gates reaches is refused');
  assert.equal(r.farSame, true, 'the route is as it was');
  assert.match(r.far.text, /no safe/i, 'the note says there is no safe route');
  assert.match(r.far.text, /Nezandar/, 'and names the system');
  assert.equal(r.six, 6, 'a route of 6 stops');
  assert.equal(r.seventh.ok, false, 'a 7th stop is refused');
  assert.equal(r.seventhSame, true, 'the route is as it was');
  assert.equal(r.sevenStops, 6, 'with 6 stops still');
  assert.match(r.seventh.text, /at most 6 stops/, 'the note says a route has at most 6 stops');
});

test('Clearing the route leaves 0 stops and 0 jumps', () => {
  const g = career();
  const r = g.play(ids => {
    plotRoute(ids.Akux); addStop(ids.Vecotal);
    const had = G.stops.length;
    clearRoute();
    return { had, stops: G.stops, route: G.route, days: routeDays(), rows: routeStops() };
  }, SYS_ID);
  assert.equal(r.had, 2, 'a route of 2 stops first');
  assert.deepEqual(r.stops, [], '0 stops');
  assert.deepEqual(r.route, [], '0 jumps');
  assert.equal(r.days, 0, 'and 0 days in gates');
  assert.deepEqual(r.rows, [], 'and no rows of stops');
});

test('The day she would arrive at a stop is today plus the gate days of every jump before it; against a deadline, days to spare are rounded down and days late are rounded up', () => {
  const g = career();
  const r = g.play(ids => {
    G.day = 5;
    plotRoute(ids.Akux); addStop(ids.Vecotal);
    const out = { rows: routeStops() };
    out.slack = { spare: slack(38, 43.2), exact: slack(43.2, 43.2), onTheDay: slack(43, 43), lateBy1: slack(44.2, 43.2), partly: slack(43.5, 43.2), lateBy2: slack(45, 43.2), whole: slack(73, 63), wide: slack(33, 43.2) };
    return out;
  }, SYS_ID);
  assert.deepEqual(r.rows, [
    { sys: SYS_ID.Akux, jumps: 4, days: 33, arrive: 38 },
    { sys: SYS_ID.Vecotal, jumps: 1, days: 6, arrive: 44 }], 'from day 5: Akux after 4 jumps and 33 days, and Vecotal 1 jump and 6 days after it');
  assert.deepEqual(r.slack.spare, { late: false, days: 5 }, 'arriving day 38 against day 43.2: 5.2 days to spare, rounded down');
  assert.deepEqual(r.slack.wide, { late: false, days: 10 }, '10.2 days to spare is 10');
  assert.deepEqual(r.slack.exact, { late: false, days: 0 }, 'arriving exactly on the deadline is 0 days to spare');
  assert.deepEqual(r.slack.onTheDay, { late: false, days: 0 }, 'on a whole day too');
  assert.deepEqual(r.slack.lateBy1, { late: true, days: 1 }, 'a day late');
  assert.deepEqual(r.slack.partly, { late: true, days: 1 }, 'a third of a day late is rounded up to 1');
  assert.deepEqual(r.slack.lateBy2, { late: true, days: 2 }, '1.8 days late is rounded up to 2');
  assert.deepEqual(r.slack.whole, { late: true, days: 10 }, '10 days late');
});

test('A career saved before this change loads with 1 stop, the last system of its route, or with 0 stops if it had no route', () => {
  const g = career();
  const r = g.play(ids => {
    const out = {};
    // a save as an older game made it: a route, and no stops
    plotRoute(ids.Akux);
    const old = JSON.parse(JSON.stringify(G)); old.v = 2; delete old.stops; out.oldKeys = Object.keys(old).includes('stops'); out.route = old.route.slice();
    applySave(old);
    out.withRoute = { stops: G.stops, route: G.route };
    const none = JSON.parse(JSON.stringify(G)); none.route = []; none.v = 2; delete none.stops;
    applySave(none);
    out.noRoute = { stops: G.stops, route: G.route };
    // a save that has stops loads them as they were
    plotRoute(ids.Akux); addStop(ids.Vecotal);
    const now = JSON.parse(JSON.stringify(G)); now.v = 2; applySave(now);
    out.modern = G.stops;
    // a new career starts with none
    newGame(21); out.fresh = G.stops;
    return out;
  }, SYS_ID);
  assert.equal(r.oldKeys, false, 'the save has no stops');
  assert.equal(r.route.length, 4, 'and a route of 4 jumps');
  assert.deepEqual(r.withRoute.stops, [SYS_ID.Akux], '1 stop, the last system of its route');
  assert.equal(r.withRoute.route.length, 4, 'the route loads whole');
  assert.deepEqual(r.noRoute.stops, [], '0 stops with no route');
  assert.deepEqual(r.modern, [SYS_ID.Akux, SYS_ID.Vecotal], 'a save with stops loads them as they were');
  assert.deepEqual(r.fresh, [], 'a new career starts with none');
});

test('Entering a system off the route, or on a route whose later link has collapsed, by a gate or by hyperdrive, runs the route afresh from there through the stops left, in her order', () => {
  const g = career();
  const r = g.play((ids, LEGS) => {
    const legs = (from, stops) => eval(LEGS)(from, stops), out = {}, home = G.sys, N = id => SYS(id).name;
    const set = (stops) => { G.sys = home; plotRoute(stops[0]); for (const s of stops.slice(1)) addStop(s); F.msgs = []; };
    // by a gate: a neighbour that the route does not pass
    set([ids.Akux, ids.Vecotal]);
    const side = links(home).map(e => e.to).find(s => !G.route.includes(s));
    out.sideWant = legs(side, [ids.Akux, ids.Vecotal]).route;
    enterSystem(side, home);
    out.gate = { stops: G.stops.slice(), route: G.route.slice(), nav: F.nav && F.nav.type === 'gate' && F.nav.links.includes(G.route[0]) };
    // by hyperdrive: three jumps off, with no gate between
    set([ids.Akux, ids.Vecotal]);
    out.hyperWant = legs(ids.Darorpri, [ids.Akux, ids.Vecotal]).route;
    enterSystem(ids.Darorpri, home);
    out.hyper = { stops: G.stops.slice(), route: G.route.slice(), nav: F.nav && F.nav.type === 'gate' && F.nav.links.includes(G.route[0]) };
    // the system she enters is itself a stop, the 2nd of 3: that 1 stop is struck, and the rest run on in her order
    set([ids.Akux, ids.Vecotal, ids.Darorpri]);
    out.struckWant = legs(ids.Vecotal, [ids.Akux, ids.Darorpri]).route;
    enterSystem(ids.Vecotal, home);
    out.struck = { stops: G.stops.slice(), route: G.route.slice() };
    // no safe chain reaches a stop from there: that stop and those after it are dropped, and a message says so
    set([ids.Akux, ids.Shalo, ids.Vecotal]);
    for (const e of links(ids.Shalo)) G.wear[e.key] = 1;
    F.msgs = [];
    enterSystem(ids.Darorpri, home);
    out.dropped = { stops: G.stops.slice(), route: G.route.slice(), said: F.msgs.map(m => m.text) };
    out.droppedWant = legs(ids.Darorpri, [ids.Akux]).route;
    out.shalo = N(ids.Shalo);
    return out;
  }, SYS_ID, LEGS);
  assert.deepEqual(r.gate.stops, [SYS_ID.Akux, SYS_ID.Vecotal], 'by a gate: both stops are left');
  assert.deepEqual(r.gate.route, r.sideWant, 'the route runs afresh from the system she entered');
  assert.equal(r.gate.nav, true, 'and her destination is the gate to its first system');
  assert.deepEqual(r.hyper.stops, [SYS_ID.Akux, SYS_ID.Vecotal], 'by hyperdrive: both stops are left');
  assert.deepEqual(r.hyper.route, r.hyperWant, 'the route runs afresh from there');
  assert.equal(r.hyper.nav, true, 'and her destination is the gate to its first system');
  assert.deepEqual(r.struck.stops, [SYS_ID.Akux, SYS_ID.Darorpri], 'the stop she entered is struck, whichever it was');
  assert.deepEqual(r.struck.route, r.struckWant, 'and the stops left run in her order from there');
  assert.deepEqual(r.dropped.stops, [SYS_ID.Akux], 'a stop no safe chain reaches, and those after it, are dropped');
  assert.deepEqual(r.dropped.route, r.droppedWant, 'the route runs to the stops left');
  assert.ok(r.dropped.said.some(t => t.includes(r.shalo)), `a message says so: ${r.dropped.said.join(' | ')}`);
});

test('A link that collapses under a plotted route is not walked: the route runs afresh through the stops left, and adding a stop runs it afresh first', () => {
  const g = career();
  const r = g.play((ids, LEGS) => {
    const out = {}, home = G.sys;
    const dead = route => { let a = G.sys; for (const b of route) { const e = linkBetween(a, b); if (!e || linkCond(e.key) <= 0.02) return true; a = b; } return false; };
    const lastLink = () => { const prev = G.route.length > 1 ? G.route[G.route.length - 2] : G.sys; return linkBetween(prev, G.route[G.route.length - 1]).key; };
    const set = stops => { G.sys = home; G.wear = {}; plotRoute(stops[0]); for (const s of stops.slice(1)) addStop(s); F.msgs = []; };
    // the last link collapses while she keeps to the route: entering its first system runs it afresh, and the stops stay
    set([ids.Akux, ids.Vecotal]);
    out.jumps0 = G.route.length; G.wear[lastLink()] = 1; out.deadBefore = dead(G.route);
    const first = G.route[0]; enterSystem(first, home);
    out.gate = { stops: G.stops.slice(), route: G.route.slice(), dead: dead(G.route), want: laidLegs([ids.Akux, ids.Vecotal], first).route, days: routeDays(), said: F.msgs.map(m => m.text) };
    // by hyperdrive onto a system of the route
    set([ids.Akux, ids.Vecotal]); G.wear[lastLink()] = 1;
    const mid = G.route[1]; enterSystem(mid, home);
    out.hyper = { stops: G.stops.slice(), dead: dead(G.route), want: laidLegs([ids.Akux, ids.Vecotal], mid).route, route: G.route.slice() };
    // a stop on the way is still struck: she follows the route to Akux
    set([ids.Akux, ids.Vecotal]); G.wear[lastLink()] = 1;
    for (let n = 0; G.route.length && G.sys !== ids.Akux && n < 12; n++) enterSystem(G.route[0], G.sys);
    out.struck = { at: G.sys === ids.Akux, stops: G.stops.slice(), dead: dead(G.route), ends: G.route[G.route.length - 1] };
    // no safe chain left to the last stop: it is dropped, with a message, and Akux stays
    set([ids.Akux, ids.Vecotal]); G.wear[lastLink()] = 1; for (const e of links(ids.Vecotal)) G.wear[e.key] = 1;
    enterSystem(G.route[0], home);
    out.lost = { stops: G.stops.slice(), said: F.msgs.map(m => m.text) };
    // adding a stop to a route with a collapsed link runs it afresh first
    set([ids.Akux]); G.wear[lastLink()] = 1;
    out.add = { r: addStop(ids.Vecotal) }; out.add.stops = G.stops.slice(); out.add.dead = dead(G.route); out.add.want = laidLegs([ids.Akux], G.sys).route; out.add.route = G.route.slice(); out.add.order = out.add.route.indexOf(ids.Vecotal) < out.add.route.indexOf(ids.Akux) ? [ids.Vecotal, ids.Akux] : [ids.Akux, ids.Vecotal];
    // a stop off the re-laid way: its leg is added after the last stop, by the fastest chain
    set([ids.Akux]); G.wear[lastLink()] = 1;
    const relaid = laidLegs([ids.Akux], G.sys).route; out.off = { r: addStop(ids.Shalo), relaid };
    out.off.stops = G.stops.slice(); out.off.route = G.route.slice(); out.off.leg = chain(ids.Akux, ids.Shalo); out.off.dead = dead(G.route);
    // a stop no safe chain reaches, on a route with a collapsed link: nothing changes, not even the re-laid route or the destination
    set([ids.Akux]); G.wear[lastLink()] = 1; for (const e of links(ids.Shalo)) G.wear[e.key] = 1;
    const st = JSON.stringify([G.stops, G.route, F.nav && F.nav.id]);
    out.nochain = { r: addStop(ids.Shalo), same: st === JSON.stringify([G.stops, G.route, F.nav && F.nav.id]) };
    // and when a leg then cannot be laid, it adds nothing and says so
    set([ids.Akux]); for (const e of links(ids.Akux)) G.wear[e.key] = 1;
    const was = JSON.stringify([G.stops, G.route]);
    out.refused = { r: addStop(ids.Vecotal), same: was === JSON.stringify([G.stops, G.route]) };
    out.name = SYS(ids.Vecotal).name; out.akux = SYS(ids.Akux).name;
    return out;
  }, SYS_ID, LEGS);
  assert.equal(r.deadBefore, true, 'the route holds a collapsed link');
  assert.deepEqual(r.gate.stops, [SYS_ID.Akux, SYS_ID.Vecotal], 'both stops are kept');
  assert.equal(r.gate.dead, false, 'the route walks no collapsed link');
  assert.deepEqual(r.gate.route, r.gate.want, 'it runs afresh from the system she entered, through the stops left, in her order');
  assert.deepEqual(r.gate.said.filter(t => /dropped/.test(t)), [], 'with nothing dropped there is nothing to say of it');
  assert.equal(r.hyper.dead, false, 'by hyperdrive onto a system of the route: no collapsed link');
  assert.deepEqual(r.hyper.route, r.hyper.want, 'run afresh from there');
  assert.deepEqual(r.hyper.stops, [SYS_ID.Akux, SYS_ID.Vecotal], 'both stops kept');
  assert.equal(r.struck.at, true, 'she reaches Akux');
  assert.deepEqual(r.struck.stops, [SYS_ID.Vecotal], 'the stop she came to is struck, and the other is kept');
  assert.equal(r.struck.dead, false, 'with a route that walks no collapsed link');
  assert.equal(r.struck.ends, SYS_ID.Vecotal, 'to Vecotal');
  assert.deepEqual(r.lost.stops, [SYS_ID.Akux], 'a stop no safe chain reaches is dropped, and Akux stays');
  assert.ok(r.lost.said.some(t => t.includes(r.name)), `with a message: ${r.lost.said.join(' | ')}`);
  assert.equal(r.add.r.ok, true, 'a stop is added to a route with a collapsed link');
  assert.deepEqual(r.add.stops, r.add.order, 'with both stops, in the order the way round meets them');
  assert.equal(r.add.dead, false, 'and the route walks no collapsed link');
  assert.deepEqual(r.add.route, r.add.want, 'it was run afresh first');
  assert.equal(r.off.r.ok, true, 'a stop off the re-laid way is added');
  assert.deepEqual(r.off.stops, [SYS_ID.Akux, SYS_ID.Shalo], 'after the last stop');
  assert.deepEqual(r.off.route, r.off.relaid.concat(r.off.leg), 'the re-laid way, and then the fastest chain from Akux to it');
  assert.equal(r.off.dead, false, 'with no collapsed link');
  assert.equal(r.nochain.r.ok, false, 'a stop no safe chain reaches is refused');
  assert.match(r.nochain.r.text, /^No safe route to Shalo|^No safe route to \w/, 'and the note says why');
  assert.equal(r.nochain.same, true, 'the route, stops, and destination are as they were');
  assert.equal(r.refused.r.ok, false, 'when a leg then cannot be laid nothing is added');
  assert.equal(r.refused.r.text, `No safe route to ${r.akux} found within reach.`, 'and the note names the stop that cannot be reached');
  assert.equal(r.refused.same, true, 'the route is as it was');
});

test('A stop she passes on the way to an earlier stop is not struck until she comes to it, and the route ends with its last stop', () => {
  const g = career();
  const r = g.play(ids => {
    const home = G.sys, out = { steps: [] };
    // Akux, and then back to where she started: the way to Akux from a neighbour off the route passes home first
    plotRoute(ids.Akux); addStop(home); F.msgs = [];
    const through = s => { const r = layRoute([ids.Akux, home], s); return r && r.indexOf(home) >= 0 && r.indexOf(home) < r.indexOf(ids.Akux); };
    const side = links(home).map(e => e.to).find(s => !G.route.includes(s) && through(s));
    out.side = side; enterSystem(side, home);
    out.laid = G.route.slice();
    for (let n = 0; G.route.length && n < 40; n++) { const next = G.route[0]; enterSystem(next, G.sys); out.steps.push({ sys: next, stops: G.stops.slice(), akux: next === ids.Akux }); }
    out.home = home; out.end = { stops: G.stops.slice(), route: G.route.slice(), rows: routeStops().length };
    return out;
  }, SYS_ID);
  const first = r.steps.findIndex(s => s.akux), early = r.steps.slice(0, first).filter(s => s.sys === r.home);
  assert.ok(r.side != null && r.laid.includes(r.home) && r.laid.indexOf(r.home) < r.laid.indexOf(SYS_ID.Akux), 'the way to Akux passes the way-back stop first');
  assert.ok(early.length > 0 && early.every(s => s.stops.includes(r.home)), 'passing it on the way to Akux does not strike it');
  assert.deepEqual(r.steps[first].stops, [r.home], 'Akux is struck on coming to it, and the way back is kept');
  assert.deepEqual(r.end, { stops: [], route: [], rows: 0 }, 'the last stop is struck on coming to it, and the route is done with it');
});
