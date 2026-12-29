'use strict';
// Room at the gate, rule 24 (tests/stories/room-at-the-gate.feature), which is about the page: the
// main loop holds the world while a window or a panel is open, and neither the 10 seconds a ship
// waits nor the 10 seconds of her first in a system may run meanwhile. The page is loaded whole.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');
const { GATE_KIT, LINES: L } = require('../gate-kit');

// In the page: the real main loop, 50 ms a frame, with the captain and the ships held where they are.
const SETUP = `${GATE_KIT}
  var TT = 1e6;
  function fr(n) { const day = G.day, px = P.x, py = P.y; for (let i = 0; i < n; i++) { frame(TT += 50); G.day = day; P.x = px; P.y = py; P.vx = P.vy = 0; for (const e of F.ents) if (e.held) { e.x = e.held.x; e.y = e.held.y; e.vx = e.vy = 0; } GATE.said(); } }
  function calm() { P.st.xlat = 0; R.f = () => 0.999; R.chance = () => false; }`;

test("Neither count of 10 seconds runs while a window or a panel holds the world", () => {
  const g = load({ seed: 424242 });
  const r = g.run(`(() => {
    ${SETUP}
    const out = {}, ASK = ${JSON.stringify(L.thalm.ask)};
    // the ship's: it asks, she reads the menu for 30 seconds, and it has what is left of its 10
    startNew(424242); ACT.undock(); GATE.begin(); F.ents = []; F.spawnT = 1e9; calm();
    let o = GATE.civ('T:a', 'thalm', 0), e = GATE.ship(o, 300); fr(40); out.asked = [GATE.told(ASK), GATE.offended(e)];
    UI.menu(); const open = UI.open; fr(600); out.menu = [open, GATE.offended(e)];
    UI.close(); fr(150); out.after = GATE.offended(e); fr(30); out.late = GATE.offended(e);
    // the system's: through a gate, and the Gate Transit window open for 30 seconds
    startNew(424242); ACT.undock(); G.route = [];
    const gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1), gp = locPos(gate, G.day); P.x = gp.x - 150; P.y = gp.y;
    jump(gate); let n = 0; while (F.transit && n++ < 400) fr(1);
    out.panel = UI.open; fr(600); ACT.closeany(); F.ents = []; F.spawnT = 1e9; calm(); GATE.begin(); GATE.deep();
    o = GATE.civ('T:a', 'thalm', 0); e = GATE.ship(o, 300); fr(40); out.system = [GATE.told(ASK), GATE.offended(e)];
    return out; })()`);
  assert.deepEqual(r.asked, [1, false], 'the ship asks');
  assert.deepEqual(r.menu, ['menu', false], 'the menu holds the ship\'s wait');
  assert.equal(r.after, false, 'it has 10 seconds in all once the menu is closed: not out at 9.5');
  assert.equal(r.late, true, 'and out by 11');
  assert.equal(r.panel, 'transit', 'the Gate Transit window is up');
  assert.deepEqual(r.system, [1, false], 'her first 10 seconds in the system were held too: close quarters still');
});
