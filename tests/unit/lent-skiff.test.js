'use strict';
// The skiff Halvorsen Mutual lends, and the ship it replaces (js/port/death.js): one test for each
// of rules 1, 2, 3, and 5 of tests/stories/the-lent-skiff.feature, played with only the port's part
// of the game and no page (rule 4 is the panel's: gui-lent-skiff.test.js). Each test is titled with
// its rule as the story states it.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

// A new captain in galaxy 21, cast off from the capital, on Medium.
function career() {
  const g = part('port');
  g.run('difficulty = "medium"; beginCareer(21); PORT.castOff(); F.msgs = [];');
  // puts her in a hull with whatever else is given on G.p, and loses it: by mutiny, or in battle
  g.run(`var T = {
    fly(hull, more) { const p = G.p; p.hull = hull; fitHull(hull); Object.assign(p, more || {}); folk(p); syncP(); },
    lose(mutiny) { F.dead = true; F.mutiny = !!mutiny; PORT.replaceShip(); }
  };`);
  return g;
}
// Everything a capital ship can be fitted with: the gate is in a worldship's cradle.
const LOADED = `({
  lv: { armor: 5, shield: 5, reactor: 5, engine: 5, sensor: 5 }, side: true, retro: true, weapons: ['plasma', 'ion', 'driver'],
  mods: ['habitat', 'barracks', 'flak'], wards: 3, huds: ['tactical', 'mining'], hudOff: { tactical: true }, pods: 2, quarters: 1, cryo: 2,
  gatekits: [{ kit: 'small', from: G.sys, d: 0 }]
})`;

test('A Wren Skiff lent by Halvorsen Mutual, after a mutiny without the rider or to a captain who cannot pay the deductible, has no strafe engines and no forward engine, whatever the lost ship carried', () => {
  const lost = [['skiff', { side: true }], ['kestrel', { side: true, retro: true }], ['tug', {}]];
  const got = {}, want = {};
  for (const [way, mutiny, credits] of [['mutiny without the rider', true, 100000], ['cannot pay', false, 1]]) {
    for (const [hull, fitted] of lost) {
      const g = career();
      got[`${way}, from a ${hull}`] = g.play((hull, fitted, mutiny, credits) => {
        T.fly(hull, fitted); G.p.credits = credits;
        const before = [G.p.side, G.p.retro];
        T.lose(mutiny);
        const st = pstats();
        return { carried: before[0] === true && (hull === 'skiff' || before[1] === true), hull: G.p.hull, side: !!G.p.side, retro: !!G.p.retro, thrust: [st.side, st.retro] };
      }, hull, fitted, mutiny, credits);
      want[`${way}, from a ${hull}`] = { carried: true, hull: 'skiff', side: false, retro: false, thrust: [0, 0] };
    }
  }
  assert.deepEqual(got, want);
});

test('A forward engine lost with the ship draws none of its 1.2 power aboard the lent Wren Skiff, and is not fitted in the next hull bought with a mount for one', () => {
  const g = career();
  const r = g.play(() => {
    const fresh = powerInfo().draw;
    T.fly('kestrel', { side: true, retro: true }); G.p.credits = 100000;
    const carried = powerInfo().draw; G.p.retro = false;
    const engine = carried - powerInfo().draw; G.p.retro = true;
    T.lose(true);
    const lent = powerInfo().draw;
    const bought = PORT.buyShip('kestrel');
    return { fresh, engine, lent, bought, hull: G.p.hull, side: !!G.p.side, retro: !!G.p.retro };
  });
  assert.ok(Math.abs(r.engine - 1.2) < 1e-9, `the forward engine drew ${r.engine} aboard the lost ship`);
  assert.ok(Math.abs(r.lent - r.fresh) < 1e-9, `the lent skiff draws ${r.lent}, a new captain's ${r.fresh}`);
  assert.deepEqual([r.bought, r.hull], [true, 'kestrel'], 'a Kestrel Interceptor is bought afterwards');
  assert.deepEqual({ side: r.side, retro: r.retro }, { side: false, retro: false }, 'the engines fitted in it');
});

test('A lent Wren Skiff is as the yard built it: all 5 systems at Mk 0, 1 Pulse Laser in its 1 hardpoint, its 1 facility bay empty, 0 transit wards, no HUDs, no escort craft, and no gates in a cradle', () => {
  const got = {}, want = {};
  for (const [way, mutiny, credits] of [['mutiny without the rider', true, 12345], ['cannot pay', false, 1]]) {
    const g = career();
    const r = g.play((loaded, mutiny, credits) => {
      T.fly('worldship', (0, eval)(loaded));
      const p = G.p;
      p.folk.forEach(f => { f.sp = 'human'; });
      p.hands = 1; p.crew = ['A', 'B', 'C', 'D', 'E'].map(n => crewMember(n, 'human', 'gunner'));
      p.credits = credits; G.rep = { somebody: 7 };
      const carried = { craft: p.craft, gates: p.gatekits.length, residents: residents(p).length };
      T.lose(mutiny);
      const out = {
        carried, names: p.crew.map(c => c.name), aboard: crewCount(), credits: p.credits, rep: G.rep,
        ship: {
          hull: p.hull, lv: p.lv, weapons: p.weapons, mods: p.mods, residents: residents(p).length, marines: marines(p),
          wards: p.wards, huds: p.huds || [], hudOff: Object.keys(p.hudOff || {}).filter(k => p.hudOff[k]),
          craft: p.craft || 0, gatekits: (p.gatekits || []).length, pods: p.pods, quarters: p.quarters, cryo: p.cryo
        }
      };
      // a HUD bought for the skiff comes on, whatever was switched off on the lost ship
      p.credits = 100000; PORT.buyHud('tactical'); out.hudComesOn = hudOn('tactical');
      return out;
    }, LOADED, mutiny, credits);
    assert.ok(r.carried.craft > 0 && r.carried.gates === 1 && r.carried.residents > 0, `the lost ship was loaded: ${JSON.stringify(r.carried)}`);
    assert.ok(r.names.every(n => 'ABCDE'.includes(n)), `${way}: who is aboard`);
    got[way] = { ship: r.ship, hudComesOn: r.hudComesOn, credits: r.credits, rep: r.rep, aboard: r.aboard };
    want[way] = {
      ship: {
        hull: 'skiff', lv: { armor: 0, shield: 0, reactor: 0, engine: 0, sensor: 0 }, weapons: ['pulse'], mods: [], residents: 0, marines: 0,
        wards: 0, huds: [], hudOff: [], craft: 0, gatekits: 0, pods: 0, quarters: 0, cryo: 0
      },
      hudComesOn: true, credits, rep: { somebody: 7 },
      // after a mutiny the crew are gone; after a battle as many as the skiff berths stay
      aboard: mutiny ? 0 : 3
    };
  }
  assert.deepEqual(got, want);
});

test('A ship the insurer replaces for the deductible, 12% of the hull\'s price on Medium, comes back with its strafe engines, forward engine, system upgrades, weapons, facilities, transit wards, HUDs, cargo pods, crew quarters, escort craft, and gates as they were', () => {
  const ordinary = `({
    lv: { armor: 1, shield: 2, reactor: 3, engine: 4, sensor: 5 }, side: true, retro: true, weapons: ['plasma', 'ion', 'driver'],
    mods: ['flak'], wards: 2, huds: ['tactical', 'mining'], hudOff: { tactical: true }, pods: 2, quarters: 1, cryo: 2
  })`;
  for (const [hull, fitted] of [['worldship', LOADED], ['kestrel', ordinary]]) {
    for (const [way, mutiny] of [['the rider after a mutiny', true], ['the deductible after a battle', false]]) {
      const g = career();
      const r = g.play((hull, fitted, mutiny) => {
        T.fly(hull, (0, eval)(fitted));
        const p = G.p;
        if (mutiny) p.rider = hull;
        p.credits = 10000000;
        const snap = () => JSON.parse(JSON.stringify({
          hull: p.hull, side: p.side, retro: p.retro, lv: p.lv, weapons: p.weapons, mods: p.mods, wards: p.wards, huds: p.huds,
          hudOff: p.hudOff, pods: p.pods, quarters: p.quarters, cryo: p.cryo, craft: p.craft, gatekits: p.gatekits
        }));
        const before = snap(), cost = deathCost();
        T.lose(mutiny);
        return { before, after: snap(), cost, paid: 10000000 - p.credits };
      }, hull, fitted, mutiny);
      assert.ok(r.cost > 0 && r.paid === r.cost, `${hull}, ${way}: paid ${r.paid}, the deductible is ${r.cost}`);
      assert.deepEqual(r.after, r.before, `${hull}, by ${way}`);
    }
  }
});
