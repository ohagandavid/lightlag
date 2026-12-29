'use strict';
// Plan from the dock, the two rules that live in js/encyclopedia (tests/stories/plan-from-the-dock.feature,
// rules 6 and 7): where an entry's "Show on gate map" leads, and the trail set aside while the map is open.
// Each test is titled with its rule and reads only js/encyclopedia (and the folders under it), with no page.
//
// What these tests ask of the game:
//   ENC.mapOf(ref)   the id of the system an entry's "Show on gate map" would pick (a system's own, a
//                    settlement's system), or null for any other entry and wherever PORT.mayMap() is false
//   ENC.setAside()   puts the trail aside and leaves it empty
//   ENC.takeUp()     gives the same trail back whole, once (ENC.trail() reads it again)
// The game is galaxy 21, and the captain a new one docked at Port Belith in Sarsarmi.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

let made;
const career = () => { made = made || part('encyclopedia'); made.run('beginCareer(21); PORT.notes = []; F.msgs = []; ENC.close();'); return made; };

test('A star system\'s entry offers the map wherever the map may be opened, and a settlement\'s entry offers it for its 1 system', () => {
  const g = career();
  const AKUX = '-2387.511.0.0', STATION = '-2387.511.0.0:1', HOME = '-2388.510.0.2';
  // what "Show on gate map" would pick, for a system, a settlement of another system, and some entries that are neither
  const ask = () => g.play((a, s, h) => ({
    system: ENC.mapOf('system:' + a), home: ENC.mapOf('system:' + h), settlement: ENC.mapOf('settlement:' + s),
    other: [ENC.mapOf('species:' + G.p.sp), ENC.mapOf('org:' + U.homeCiv.id), ENC.mapOf('index'), ENC.mapOf('system:no-such-system')]
  }), AKUX, STATION, HOME);
  const opens = { system: AKUX, home: HOME, settlement: AKUX, other: [null, null, null, null] };
  const shut = { system: null, home: null, settlement: null, other: [null, null, null, null] };

  assert.deepEqual(ask(), opens, 'at a berth');
  g.run('PORT.tether = true');
  assert.deepEqual(ask(), opens, 'on a cargo tether');
  g.run('beginCareer(21); PORT.castOff()');
  assert.deepEqual(ask(), opens, 'in flight');
  g.run("G.mode = 'map'");
  assert.deepEqual(ask(), opens, 'on the map in flight');
  // where the map may not be opened an entry has no map to show
  g.run("beginCareer(21); PORT.land(SYS(G.sys).locs.find(l => l.type === 'planet' && !l.settle))");
  assert.deepEqual(ask(), shut, 'with a landing party');
  g.run("beginCareer(21); G.mode = 'dock'; PORT.loc = null");
  assert.deepEqual(ask(), shut, 'aboard a derelict');
  g.run('beginCareer(21); PORT.castOff(); F.transit = { t: 0, from: G.sys, to: G.sys, days: 1, d0: G.day, crossed: false }');
  assert.deepEqual(ask(), shut, 'in a gate crossing');
  g.run('F.transit = null; F.dead = true');
  assert.deepEqual(ask(), shut, 'once the ship is lost');
});

test('The trail set aside when the map opens from an entry is given back whole when the map closes: the same entries, in the same order, and 0 more', () => {
  const g = career();
  const r = g.play(() => {
    const out = {};
    const start = G.sys, station = settlements(start)[0].id;
    ENC.open('index'); ENC.open('system:' + start); ENC.open('settlement:' + station); ENC.open('species:' + G.p.sp);
    out.before = ENC.trail(); out.hereBefore = ENC.here();
    ENC.setAside();
    out.aside = ENC.trail(); out.hereAside = ENC.here();
    // while the map is open she reads on: links of the side panel open entries, and Back follows them
    ENC.open('system:' + links(start)[0].to); ENC.open('system:' + links(start)[1].to);
    out.reading = ENC.trail();
    ENC.back();
    ENC.takeUp();
    out.after = ENC.trail(); out.hereAfter = ENC.here();
    // once: another takeUp gives nothing more, and adds nothing to the trail
    ENC.takeUp();
    out.again = ENC.trail();
    return out;
  });
  assert.equal(r.before.length, 4, 'a trail of 4 entries to set aside');
  assert.deepEqual(r.aside, [], 'set aside, the trail is empty');
  assert.equal(r.hereAside, null, 'and no page is open');
  assert.equal(r.reading.length, 2, 'what she reads while the map is open is a trail of its own');
  assert.deepEqual(r.after, r.before, 'given back whole: the same entries, in the same order, and 0 more');
  assert.equal(r.hereAfter, r.hereBefore, 'the entry she left is the one open');
  assert.deepEqual(r.again, r.before, 'given back once: a second time adds nothing');
});
