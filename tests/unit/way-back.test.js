'use strict';
// A way back, rules 1, 2, and 11 of tests/stories/a-way-back.feature, each played with only the flight part of
// the game and no page (rules 3 to 10 and 12 are about the GUI: gui-way-back.test.js). Each test is titled with
// its rule as the story states it.
//
// What these tests ask of js/flight (a new script, js/flight/way-back.js, and a line in js/flight/hyperdrive.js):
//   waysBack()    the ways back in order, home first: [{ sys, marks }], marks being ['home'], ['jumped'], or
//                 ['home', 'jumped'] (1 entry for a system that is both). The system she is in is never one.
//   jumpedFrom()  the id of the system her last hyperdrive jump left from, or null; it is read from G.log
//                 (entries of kind 'transit' with hyper: true hold from and to), and the save gains no field
//   hyperTarget(sid)  says the target as it does today, then, with a hyperdrive and less food in the hold than
//                 the jump's days of rations, a second message in a gate's words
// The game is galaxy 21 and the captain a new one at the capital, in the Ironside Cruiser the tests fit.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

// A new career in galaxy 21, and helpers for the scenes: a log entry as the game writes it, a ship, and a jump.
function game() {
  const g = part('flight');
  g.run(`firstDay(newGame(21));
    var T = {
      // a crossing as logAdd() is given it (js/flight/transit.js), newest first in G.log
      crossing: (from, to, hyper) => ({ d: G.day, text: 'x', kind: 'transit', hyper, from, to, days: 5, d0: G.day, wages: 0, food: 0, morale: [70, 70] }),
      // the captain takes the Ironside Cruiser (as the "warship" code fits it), with plenty of food
      cruiser() { G.p.hull = 'ironside'; fitHull('ironside'); G.p.armor = null; G.p.shield = null; syncP(); G.p.cargo = { food: 5000 }; G.p.credits = 1e6; F.msgs = []; },
      // jumps by hyperdrive from where she is to system sid, through the spool and the crossing
      jump(sid) {
        const a = stub(G.sys), b = stub(sid); P.a = Math.atan2(b.y - a.y, b.x - a.x); G.hyper = sid;
        if (!startHyper()) throw new Error('the hyperdrive did not start');
        for (let n = 0; F.spool && n < 2000; n++) spoolTick(1 / 60);
        finishTransit(); F.ents = []; F.msgs = [];
      },
      // 3 systems near the capital that are not it, and the capital
      others: () => region(G.sys, 3).filter(id => id !== G.sys).slice(0, 3),
      said: () => F.msgs.map(m => m.text)
    };`);
  return g;
}

test('The ways back are at most 2 systems: home, the capital her career began at, and the system her last hyperdrive jump left from; the system she is in is never 1 of them, and a system that is both counts once', () => {
  const g = game();
  const r = g.play(() => {
    const home = G.sys, [a, b] = T.others(), out = { home, a, b }, set = (at, ...log) => { G.sys = at; G.log = log; };
    set(home); out.atHome = waysBack();
    set(home, T.crossing(a, home, true)); out.atHomeJumpedFromElsewhere = waysBack();
    set(home, T.crossing(home, a, true)); out.atHomeJumpedFromHome = waysBack();
    set(a); out.neverJumped = waysBack();
    set(a, T.crossing(home, a, false)); out.onlyGates = waysBack();
    set(a, T.crossing(b, a, true)); out.both = waysBack();
    set(a, T.crossing(home, a, true)); out.same = waysBack();
    set(b, T.crossing(b, a, true)); out.inTheSystemJumpedFrom = waysBack();
    return out;
  });
  const { home, a, b } = r;
  assert.deepEqual(r.atHome, [], 'at home, with no hyperdrive jump, there is no way back');
  assert.deepEqual(r.atHomeJumpedFromElsewhere, [{ sys: a, marks: ['jumped'] }], 'at home, only the system she jumped from');
  assert.deepEqual(r.atHomeJumpedFromHome, [], 'at home, having jumped from home: the system she is in is never one');
  assert.deepEqual(r.neverJumped, [{ sys: home, marks: ['home'] }], 'one who has never used a hyperdrive has only home');
  assert.deepEqual(r.onlyGates, [{ sys: home, marks: ['home'] }], 'a crossing of a gate is not a jump');
  assert.deepEqual(r.both, [{ sys: home, marks: ['home'] }, { sys: b, marks: ['jumped'] }], 'home, then the system she jumped from');
  assert.deepEqual(r.same, [{ sys: home, marks: ['home', 'jumped'] }], 'a system that is both counts once');
  assert.deepEqual(r.inTheSystemJumpedFrom, [{ sys: home, marks: ['home'] }], 'back in the system she jumped from, it is no way back');
});

test('The system her last hyperdrive jump left from is read from the newest hyperdrive crossing among the 80 entries of her log; with none there home is the only way back, and the save gains 0 fields', () => {
  const g = game();
  const r = g.play(() => {
    const home = G.sys, [a, b] = T.others(), out = { home, a, b, schema: CAREER_SCHEMA };
    T.cruiser();
    const top = () => Object.keys(G).sort().join();
    const keys = top(); out.none = [jumpedFrom(), (G.sys = a, waysBack())]; G.sys = home;
    // 2 real jumps: home to a, and a on to b; the newest left from a
    T.jump(a); out.first = jumpedFrom(); T.jump(b); out.second = jumpedFrom();
    // a newer crossing of a gate, and entries of other kinds, do not count
    logAdd(T.crossing(b, a, false)); logAdd({ d: G.day, text: 'Bought a thing.' }); out.afterGate = jumpedFrom();
    // reading writes nothing, and the career has the fields it began with, under the version it had
    const before = JSON.stringify(G); jumpedFrom(); waysBack(); out.pure = JSON.stringify(G) === before;
    out.sameKeys = top() === keys; out.named = Object.keys(G).concat(Object.keys(G.p)).filter(k => /jump|way|back/i.test(k));
    // the log keeps 80 entries: with the jump's entry the 80th it is read, and as the 81st entry comes it is gone
    G.log = []; logAdd(T.crossing(a, b, true));
    while (G.log.length < 80) logAdd({ d: G.day, text: 'Filler.' });
    out.len80 = G.log.length; out.eightieth = jumpedFrom(); out.waysAtEighty = waysBack();
    logAdd({ d: G.day, text: 'One more.' });
    out.len = G.log.length; out.dropped = jumpedFrom(); out.waysDropped = waysBack();
    return out;
  });
  assert.deepEqual(r.none, [null, [{ sys: r.home, marks: ['home'] }]], 'with no hyperdrive crossing in the log, nothing is jumped from, and home is the only way back');
  assert.equal(r.first, r.home, 'the first jump left from home');
  assert.equal(r.second, r.a, 'the newest of the 2 hyperdrive crossings left from the system she jumped on from');
  assert.equal(r.afterGate, r.a, 'a gate crossing, and any other entry, however new, is not a hyperdrive jump');
  assert.equal(r.pure, true, 'reading the ways back writes nothing');
  assert.equal(r.sameKeys, true, 'the career has the fields it began with');
  assert.deepEqual(r.named, [], 'and no field of the save is for a jump or a way back');
  assert.equal(r.schema, 3, 'the save\'s version does not change');
  assert.equal(r.len80, 80); assert.equal(r.eightieth, r.a, 'the 80th entry of the log is read');
  assert.deepEqual(r.waysAtEighty, [{ sys: r.home, marks: ['home'] }, { sys: r.a, marks: ['jumped'] }]);
  assert.equal(r.len, 80, 'the log keeps its last 80');
  assert.equal(r.dropped, null, 'once the last hyperdrive crossing has dropped out of the log, nothing is jumped from');
  assert.deepEqual(r.waysDropped, [{ sys: r.home, marks: ['home'] }], 'and only home is marked');
});

test('With a hyperdrive, setting a target warns, in a gate\'s words, when the food in the hold is less than the rations of the jump\'s days, with sleepers in cryobeds eating 0; with food enough, or with no hyperdrive, there is no warning', () => {
  const g = game();
  const r = g.play(() => {
    const out = {}, far = region(G.sys, 4).filter(id => id !== G.sys).pop(), days = hyperDays(G.sys, far);
    out.far = far; out.days = days; out.name = SYS(far).name;
    // a hold of food, in the kinds the galley draws on, and 8 deckhands awake: with no galley 4 mouths share a crate, so they eat 2 crates a day
    const aboard = (food, protein, cryo) => {
      T.cruiser(); const p = G.p; p.crew = []; p.hands = 8; p.handSpecies = Array(8).fill('human'); p.sp = 'human'; p.cryo = cryo;
      p.cargo = { food, protein }; G.hyper = null; F.msgs = [];
    };
    const set = (food, protein = 0, cryo = 0) => { aboard(food, protein, cryo); hyperTarget(far); return T.said(); };
    out.rations = (aboard(1, 0, 0), sleepPlan(true).rations);
    out.short = set(2 * days - 1);
    out.exact = set(2 * days);
    out.plenty = set(5000);
    out.split = set(days - 3, 4); // 2 days' rations short by 1, in 2 kinds of food
    out.splitEnough = set(days, days);
    out.none = set(0);
    out.asleep = set(0, 0, 2);       // 2 cryobed modules hold all 8 deckhands: they eat nothing, so no food is too little
    out.oneAsleep = set(days - 1, 0, 0); out.beds = ROOM.cryo.beds;
    // no hyperdrive: a Wren Skiff is never warned
    aboard(0, 0, 0); G.p.hull = 'skiff'; fitHull('skiff'); syncP(); F.msgs = []; hyperTarget(far); out.skiff = T.said();
    return out;
  });
  const named = `Hyperdrive target: ${r.name}`, warn = (food, need) => `Warning: the jump takes ${r.days} days and the galley holds ${food} of the ${need} rations the crew will eat.`;
  assert.ok(r.days > 20, `a jump of ${r.days} days`);
  assert.equal(r.rations, 2, 'the 8 deckhands eat 2 crates a day');
  assert.equal(r.beds * 2 >= 8, true, '2 cryobed modules hold all 8 deckhands');
  const target = said => said[0].startsWith(named);
  assert.ok(target(r.short), r.short.join(' / '));
  assert.deepEqual(r.short.slice(1), [warn(2 * r.days - 1, 2 * r.days)], 'a crate short of the jump: the warning follows the message that names the target');
  assert.equal(r.short.length, 2);
  assert.equal(r.exact.length, 1, 'food for the days exactly: no warning'); assert.ok(target(r.exact));
  assert.equal(r.plenty.length, 1, 'with food enough there is no warning');
  assert.deepEqual(r.split.slice(1), [warn(r.days + 1, 2 * r.days)], 'every kind of food in the hold counts, as at a gate');
  assert.equal(r.splitEnough.length, 1);
  assert.deepEqual(r.none.slice(1), [warn(0, 2 * r.days)], 'an empty galley');
  assert.equal(r.asleep.length, 1, 'sleepers in cryobeds eat 0, so there is nothing to be short of');
  assert.deepEqual(r.oneAsleep.slice(1), [warn(r.days - 1, 2 * r.days)], 'awake, the 8 deckhands eat 2 a day');
  assert.deepEqual(r.skiff, [`Target set: ${r.name}. Only capital ships have a hyperdrive.`], 'a ship with no hyperdrive is never warned');
});

test('A crossing of exactly 1 day is warned of as "1 day", and 1 ration as "1 ration", at a gate and by hyperdrive (rule 5 of the-right-word.feature); 2 or more take the plural', () => {
  const g = game();
  const r = g.play(() => {
    T.cruiser(); const p = G.p; p.crew = []; p.hands = 4; p.handSpecies = Array(4).fill('human'); p.sp = 'human'; p.cryo = 0; p.cargo = { food: 0, protein: 0 };
    const out = { rations: foodPerDay(true) };
    out.gate = galleyWarning('the crossing', 1);
    out.two = galleyWarning('the crossing', 2);
    // a hyperdrive target 1 day away says "1 day" in its message and in its warning
    // (no 2 systems of the galaxy are so close, so one is moved up beside the other for the length of the test)
    const far = region(G.sys, 4).filter(id => id !== G.sys).pop(), a = stub(G.sys), b = stub(far), was = { x: b.x, y: b.y, z: b.z };
    b.x = a.x + 0.02; b.y = a.y; b.z = a.z;
    out.days = hyperDays(G.sys, far); G.hyper = null; F.msgs = []; hyperTarget(far); out.hyper = T.said();
    Object.assign(b, was); out.far = SYS(far).name;
    return out;
  });
  assert.equal(r.days, 1, 'a hyperdrive jump of 1 day');
  assert.equal(r.rations, 1, 'the 4 deckhands eat 1 crate a day');
  assert.equal(r.gate, 'Warning: the crossing takes 1 day and the galley holds 0 of the 1 ration the crew will eat.');
  assert.equal(r.two, 'Warning: the crossing takes 2 days and the galley holds 0 of the 2 rations the crew will eat.');
  assert.equal(r.hyper.length, 2);
  assert.ok(r.hyper[0].startsWith(`Hyperdrive target: ${r.far}, `) && r.hyper[0].includes(' ly, 1 day. Away'), r.hyper[0]);
  assert.equal(r.hyper[1], 'Warning: the jump takes 1 day and the galley holds 0 of the 1 ration the crew will eat.');
});
