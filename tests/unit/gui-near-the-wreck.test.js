'use strict';
// Near the wreck, rules 6 and 7 of tests/stories/near-the-wreck.feature: what the insurer's offer says of where
// she will wake, and that the game holds still while it is open (js/gui/panels/death.js and the main loop, so
// the whole page is loaded). The other rules are in near-the-wreck.test.js. Each test is titled with its rule as
// the story states it.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

// A new captain in galaxy 21 on the page, cast off from the capital, with helpers for losing the ship in it.
function page() {
  const g = load();
  g.run('startNew(21); UI.close(); ACT.undock(); G.p.cargo.food = 60; G.p.credits = 100000; F.msgs = [];');
  g.run(`var T = {
    system: name => nearSystems(8, 600).find(x => x.name === name).id,
    // the ship in system sid, 45 m beside the port named (or in open space), and lost: in battle, or to a mutiny
    lose(sid, port, how) {
      if (G.sys !== sid) enterSystem(sid);
      F.ents = []; F.roids = []; F.spawnT = 1e9; G.mode = 'fly';
      const l = port && settlements(sid).find(l => l.sname === port), p = l ? locPos(l, G.day) : { x: 4000, y: 0 };
      P.x = p.x + 45; P.y = p.y; P.vx = 0; P.vy = 0;
      if (how === 'mutiny') mutiny(); else damage(P, 1e9, { sm: 1, am: 1 }, null);
    },
    // the panel's words
    said: () => document.getElementById('panel').textContent.replace(/\\s+/g, ' ')
  };`);
  return g;
}
// runs the real main loop, a frame at a time, until the offer is open
const open = g => { for (let i = 0; i < 400 && g.run('UI.open') !== 'death'; i++) g.frames(1, 1000 / 60); assert.equal(g.run('UI.open'), 'death', 'the insurer\'s offer comes up'); };
// where the offer says she will wake: the words after "infirmary at"
const wakes = g => (g.run('T.said()').match(/wake in the infirmary at ([^.]*)\./) || [])[1];

test('The panel of the insurer\'s offer names the port she will wake at, after a battle as after a mutiny, and adds its system, as in "at Emlipri Claim Station, in Emlipri", only when that is not the system the ship was lost in', () => {
  const got = {}, want = {};
  for (const [how, sys, port, says] of [
    ['battle', 'Sarsarmi', 'Hive Shayr', 'Hive Shayr'],
    ['mutiny', 'Sarsarmi', 'Hive Shayr', 'Hive Shayr'],
    ['battle', 'Saris', null, 'Emlipri Claim Station, in Emlipri'],
    ['mutiny', 'Saris', null, 'Emlipri Claim Station, in Emlipri']]) {
    const g = page();
    g.play((how, sys, port) => T.lose(T.system(sys), port, how), how, sys, port);
    open(g);
    got[`${how} in ${sys}`] = wakes(g); want[`${how} in ${sys}`] = says;
  }
  assert.deepEqual(got, want);
});

test('The game holds still while the insurer\'s offer is open, as for the pause menu and the Gate Transit window: no days pass, and the port and the ship the offer names are the ones she gets', () => {
  const g = page();
  // a Kestrel, and the deductible with 3 cr to spare: a day of wages would leave her short of it, and the skiff
  g.play(() => {
    G.p.hull = 'kestrel'; fitHull('kestrel'); G.p.armor = null; G.p.shield = null; syncP();
    G.p.credits = deathCost() + 3; G.p.hands = 2;
    T.lose(G.sys, 'Hive Shayr', 'battle');
  });
  open(g);
  const before = g.play(() => ({ day: G.day, text: T.said(), named: PORT.wakesAt().id, credits: G.p.credits, port: locPos(settlements(G.sys).find(l => l.sname === 'Hive Shayr'), G.day) }));
  assert.match(before.text, /will replace your Kestrel Interceptor/, 'the offer names the Kestrel');
  g.frames(1200, 50); // a minute of reading, 3 days of game time if it ran
  const after = g.play(() => ({ day: G.day, text: T.said(), named: PORT.wakesAt().id, credits: G.p.credits, open: UI.open, port: locPos(settlements(G.sys).find(l => l.sname === 'Hive Shayr'), G.day) }));
  assert.equal(after.open, 'death', 'the offer is still open');
  assert.equal(after.day, before.day, 'no days pass');
  assert.deepEqual([after.credits, after.port], [before.credits, before.port], 'nothing is paid and nothing moves');
  assert.deepEqual([after.named, after.text], [before.named, before.text], 'the offer says the same');
  g.run('ACT.respawn()');
  const got = g.play(() => ({ hull: G.p.hull, credits: G.p.credits, at: PORT.loc && PORT.loc.id, day: G.day, hive: settlements(G.sys).find(l => l.sname === 'Hive Shayr').id }));
  assert.deepEqual([got.hull, got.credits, got.at], ['kestrel', 3, got.hive], 'the Kestrel at Hive Shayr, for the deductible');
  assert.equal(got.day, before.day, 'waking takes no time');
});
