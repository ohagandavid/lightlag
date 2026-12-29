'use strict';
// Room at the gate, the rules that need a berth (tests/stories/room-at-the-gate.feature, rules 6,
// 15, and 23): the line a friend says in one stay, what a berth, a landing, or a wreck answers, and the seconds that a
// berth and a gate's tunnel do not count. The ships are those of room-at-the-gate.test.js (tests/gate-kit.js).
// The whole game but its GUI is loaded (part('port')), with no page.
const assert = require('node:assert/strict');
const test = require('node:test');
const { part } = require('../harness');
const { GATE_KIT, LINES: L } = require('../gate-kit');
const g = part('port');
g.run(GATE_KIT);
// A new career just cast off from the capital's port, nobody about, and nothing to fire.
g.run(`function career() { beginCareer(21); PORT.castOff(); F.ents = []; F.msgs = []; F.spawnT = 1e9; GATE.begin(); }
  const myPort = () => locById(G.p.lastDock);
  const calm = () => { P.st.xlat = 0; R.f = () => 0.999; R.chance = () => false; };`);

test("A friend that lets it pass says so in 1 line, and an organisation says at most 1 such line in one stay, which lasts until she is out of close quarters or takes a berth", () => {
  const r = g.play(SPARE => {
    const out = {};
    // a stay beside the port, by three ships and a fourth that comes later; then a berth ends it
    career(); const o = GATE.civ('T:a', 'thalm', 20);
    GATE.ship(o, 300); GATE.ship(o, 200); GATE.ship(o, 350); GATE.step(3); GATE.ship(o, 250); GATE.step(1); out.stay = GATE.told(SPARE);
    PORT.berth(myPort()); PORT.castOff(); calm(); GATE.step(2); out.afterBerth = GATE.told(SPARE);
    // a stay that she leaves for open space, and comes back to
    career(); GATE.open(); const q = GATE.civ('T:a', 'thalm', 20), p = locPos(myPort(), G.day);
    GATE.go(p.x + 200, p.y); GATE.ship(q, 300); GATE.step(3); out.first = GATE.told(SPARE);
    F.ents = []; GATE.deep(); GATE.step(1); GATE.go(p.x + 200, p.y); GATE.ship(q, 340); GATE.step(2); out.again = GATE.told(SPARE);
    return out;
  }, L.thalm.spare);
  assert.deepEqual([r.stay, r.afterBerth], [1, 2], 'one line for four ships in a stay, and one more after a berth');
  assert.deepEqual([r.first, r.again], [1, 2], 'one line, and one more when she has been out in open space and comes back');
});

test("A berth, a landing on a world, or going aboard a wreck answers every ship that is waiting, a ship that turns hostile forgets its wait, and no ship asks or takes offence once her ship is lost", () => {
  const r = g.play((ASK, SPARE) => {
    const out = {};
    // a berth: two ships wait 8 seconds, she docks and casts off; a wait that went on would run out at 10
    career(); let o = GATE.civ('T:a', 'thalm', 0), b = GATE.civ('T:b', 'enneth', 0);
    let t = GATE.ship(o, 300), q = GATE.ship(b, 0, { x: P.x, y: P.y + 250 }); GATE.step(8); const r0 = GATE.stands();
    PORT.berth(myPort()); PORT.castOff(); calm(); GATE.step(4); out.berth = [GATE.offended(t), GATE.offended(q), GATE.moved(r0)];
    // a ship that turns hostile at 4 seconds and is calmed again at 8 asks afresh, and has not the old wait to run out at 10
    career(); o = GATE.civ('T:a', 'thalm', 0); t = GATE.ship(o, 300); GATE.step(4); t.hostP = true; GATE.step(4); t.hostP = false; t.offT = 0; GATE.step(3);
    out.hostile = [GATE.offended(t), GATE.told(ASK)];
    // a landing and a wreck do the same: a ship asks, she lands (or boards) at 8 seconds and lifts off, and no offence comes in the next 4
    const wreck = { id: 'T:wreck', type: 'derelict', name: 'Test wreck', sys: null, seed: 5, tier: 1 }, world = { id: 'T:world', type: 'planet', name: 'Test world', sys: null };
    for (const [how, go, back] of [['landing', () => PORT.land(world), () => PORT.liftOff()], ['wreck', () => { G.looted[wreck.id] = G.day; PORT.board(wreck); }, () => PORT.castOff()]]) {
      career(); world.sys = wreck.sys = G.sys; o = GATE.civ('T:a', 'thalm', 0); t = GATE.ship(o, 300); GATE.step(8); const q0 = GATE.stands(), n0 = GATE.told(ASK);
      go(); out[how + 'Down'] = G.mode === 'dock'; back(); calm(); GATE.step(4);
      out[how] = [GATE.offended(t), GATE.told(ASK) - n0, GATE.moved(q0)];
      // the let-pass line of a friend is said again in a new stay
      career(); o = GATE.civ('T:a', 'thalm', 20); GATE.ship(o, 300); GATE.step(3); const s0 = GATE.told(SPARE); go(); back(); calm(); GATE.step(2);
      out[how + 'Spare'] = [s0, GATE.told(SPARE)];
    }
    // her ship is lost at 9 seconds: it neither asks nor takes offence after
    career(); o = GATE.civ('T:a', 'thalm', 0); t = GATE.ship(o, 300); GATE.step(9); F.dead = true; GATE.step(1.8);
    const late = GATE.ship(GATE.civ('T:z', 'thalm', 0), 250); GATE.step(1);
    out.lost = [GATE.offended(t), GATE.told(ASK), GATE.offended(late)];
    return out;
  }, L.thalm.ask, L.thalm.spare);
  assert.deepEqual(r.berth, [false, false, {}], 'answered by a berth: no offence, no standing moved');
  for (const how of ['landing', 'wreck']) {
    assert.equal(r[how + 'Down'], true, how + ': she was down');
    assert.deepEqual(r[how], [false, 1, {}], how + ': answered, no offence in the 4 seconds after she lifts off, and a fresh question');
    assert.deepEqual(r[how + 'Spare'], [1, 2], how + ': the let-pass line is said again in a new stay');
  }
  assert.deepEqual(r.hostile, [false, 2], 'forgets its wait, and asks again');
  assert.deepEqual(r.lost, [false, 1, false], 'no more asks, and no offence, even from a ship that arrives after');
});

test("The 10 seconds, a ship's and a system's, count flight time only: not the gate's tunnel, and not her time in a berth", () => {
  const r = g.play(ASK => {
    const out = {};
    const gate = () => SYS(G.sys).locs.find(l => l.type === 'gate' && fitsRing(linkRing(linkBetween(G.sys, l.links[0]))) && settlements(l.links[0]).length);
    // a stranger comes to 300 now: is it offended within 0.4 seconds? In close quarters it asks first, and in open space it is, at once
    const comes = () => { const o = GATE.civ('T:a', 'thalm', 0), e = GATE.ship(o, 300); GATE.step(0.4); const off = GATE.offended(e); F.ents = []; return off; };
    // she goes through a gate to a system with a dock, and the world runs on through the tunnel
    career(); const gt = gate(), s0 = G.sys; jump(gt, gt.links[0]); let n = 0; while (F.transit && n++ < 400) updateFlight(0.05);
    out.tunnelJumped = G.sys !== s0 && !F.dead; F.ents = []; calm(); GATE.deep(); GATE.step(8.6); out.tunnel = [comes()];
    GATE.step(1.2); out.tunnel.push(comes());
    // and she spends days in a berth there
    career(); const g2 = gate(), s1 = G.sys; jump(g2, g2.links[0]); finishTransit(); F.ents = []; calm(); GATE.deep(); GATE.step(5);
    out.berthJumped = G.sys !== s1 && !F.dead; out.berthGiven = PORT.berth(settlements(G.sys)[0]) !== false; G.day += 3; PORT.castOff(); calm(); GATE.deep(); GATE.step(3.6); out.berth = [comes()];
    GATE.step(1.2); out.berth.push(comes()); out.alive = !F.dead;
    return out;
  }, L.thalm.ask);
  assert.deepEqual([r.tunnelJumped, r.berthJumped, r.berthGiven, r.alive], [true, true, true, true], 'she came through, was given a berth, and lived');
  assert.deepEqual(r.tunnel, [false, true], '8.6 seconds of flight in the system, after the tunnel: still close quarters, and not at 10.2');
  assert.deepEqual(r.berth, [false, true], '8.6 seconds of flight in the system, with a berth between: still close quarters, and not at 10.2');
});
