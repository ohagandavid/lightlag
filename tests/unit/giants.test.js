'use strict';
// Gas giants and ice giants: no ground to land on, so a ship can only hold station above one and
// only drones go down. These play the rules with no page (every folder but render and gui); the
// captain's side of it is told in tests/stories/into-the-giants.feature.
const test = require('node:test'), assert = require('node:assert/strict');
const { bare } = require('../harness');

const GAME = ['core', 'catalog', 'galaxy', 'system', 'society', 'flight', 'port'];
// A captain in galaxy 21, cast off, in the nearest system with a gas giant and an ice giant that
// nobody lives on. `ship` is run first: it refits her.
function atGiants(ship = '') {
  const g = bare(GAME);
  g.run(`beginCareer(21); PORT.castOff(); ${ship}; syncP();`);
  const found = g.play(() => {
    const free = k => l => l.kind === k && !l.settle && !l.primitive;
    for (const s of nearSystems(8, 300)) {
      const gas = s.locs.find(free('gas')), ice = s.locs.find(free('icegiant'));
      if (gas && ice) { enterSystem(s.id); return { gas: gas.id, ice: ice.id }; }
    }
    return null;
  });
  assert.ok(found, 'no system with both giants within eight jumps');
  return Object.assign(g, found);
}
const CRUISER = `runCheat('hull ironside'); G.p.mods.push('drones'); G.p.drones = dronesAboard(); G.p.cargo = { food: 50 }`;

test('the catalogue marks gas giants and ice giants, and only them, as worlds with no ground', () => {
  const g = bare(['core', 'catalog']);
  const r = g.play(() => ({
    clouds: Object.keys(PK).filter(k => PK[k].clouds), lethal: Object.keys(PK).filter(k => PK[k].hz >= 5),
    finds: { gas: EXPO.gas, icegiant: EXPO.icegiant }, noFinds: Object.keys(PK).filter(k => !EXPO[k]),
    strangers: Object.values(EXPO).flat().filter(k => !GOOD[k])
  }));
  assert.deepEqual(r.clouds, ['gas', 'icegiant']); assert.deepEqual(r.lethal, ['gas', 'icegiant']);
  assert.deepEqual(r.finds, { gas: ['iso', 'water'], icegiant: ['water', 'iso'] });
  assert.deepEqual(r.noFinds, [], 'a kind of world with nothing for an expedition to find');
  assert.deepEqual(r.strangers, [], 'a find that is not a trade good');
});

test('F reaches a giant nobody lives on, and a moon beside it is still the nearer place', () => {
  const g = atGiants();
  const r = g.play(id => {
    const l = locById(id), s = SYS(l.sys), moon = s.locs.find(m => m.moon && m.orbit.p === s.locs.indexOf(l));
    const beside = (x, gap) => { const p = locPos(x, G.day), c = x === l ? { x: 0, y: 0 } : locPos(l, G.day), a = Math.atan2(p.y - c.y, p.x - c.x); P.x = p.x + Math.cos(a) * (x.radius + gap); P.y = p.y + Math.sin(a) * (x.radius + gap); return nearestInteract(); };
    const out = { groundless: groundless(l), moonGroundless: groundless(moon) };
    out.atGiant = beside(l, 40).id === id; out.atMoon = beside(moon, 20).id === moon.id;
    out.far = beside(l, 400) === null;
    return out;
  }, g.gas);
  assert.deepEqual(r, { groundless: true, moonGroundless: false, atGiant: true, atMoon: true, far: true });
});

test('who may go down: no landing party at a giant, whatever the crew can stand; drones where there are drones', () => {
  const ask = (ship, k) => { const g = atGiants(ship); return g.play(id => { const x = PORT.ground(locById(id)); return { env: pstats().env, party: x.party, drones: x.drones, why: x.why, groundless: x.groundless }; }, g[k]); };
  for (const k of ['gas', 'ice']) {
    assert.deepEqual(ask('', k), { env: 1, party: false, drones: 0, why: 'giant', groundless: true }, `${k}: a Wren Skiff`);
    assert.deepEqual(ask(`G.p.hull = 'pathfinder'; G.p.mods = ['env1', 'env2']`, k), { env: 5, party: false, drones: 0, why: 'giant', groundless: true }, `${k}: tolerance 5`);
    assert.deepEqual(ask(`runCheat('hull worldship'); G.p.mods.push('env1', 'env2')`, k), { env: 6, party: false, drones: 0, why: 'giant', groundless: true }, `${k}: tolerance 6`);
    assert.deepEqual(ask(CRUISER, k), { env: 2, party: false, drones: 4, why: 'giant', groundless: true }, `${k}: a cruiser with a drone factory`);
  }
});

test('natives in the clouds and clouds picked over keep the drones aboard; 21 days later they may dive again', () => {
  const g = atGiants(CRUISER);
  const r = g.play(id => {
    const l = locById(id), ask = () => { const x = PORT.ground(l); return [x.party, x.drones, x.why]; }, out = {};
    l.primitive = { sp: 'oru', era: 'bronze-age' }; out.natives = ask(); delete l.primitive;
    G.expo[id] = G.day; out.picked = ask();
    G.day += 20; out.day20 = ask(); G.day += 1; out.day21 = ask();
    return out;
  }, g.gas);
  assert.deepEqual(r, { natives: [false, 0, 'natives'], picked: [false, 0, 'picked'], day20: [false, 0, 'picked'], day21: [false, 4, 'giant'] });
});

test('on a world with ground the old rule stands: a party within tolerance, drones past it', () => {
  const g = atGiants(CRUISER);
  const r = g.play(() => {
    const worlds = nearSystems(8, 300).flatMap(s => s.locs).filter(l => l.type === 'planet' && !l.settle && !l.primitive && !groundless(l));
    const mild = worlds.find(l => l.hazard <= 2), harsh = worlds.find(l => l.hazard > 2), ask = l => { const x = PORT.ground(l); return [x.groundless, x.party, x.drones, x.why]; };
    return { mild: ask(mild), harsh: ask(harsh) };
  });
  assert.deepEqual(r, { mild: [false, true, 4, null], harsh: [false, false, 4, 'harsh'] });
});

test('a landing party asked for at a giant is refused: nothing is taken and no time passes', () => {
  const g = atGiants(`G.p.hull = 'pathfinder'; G.p.mods = ['env1', 'env2']`);
  const r = g.play(id => {
    const before = JSON.stringify([G.day, G.p.cargo, G.p.morale, G.p.hands, G.expo, G.surveyed, G.p.data || 0]);
    const out = PORT.expedition(id, false);
    return { out, same: before === JSON.stringify([G.day, G.p.cargo, G.p.morale, G.p.hands, G.expo, G.surveyed, G.p.data || 0]) };
  }, g.ice);
  assert.deepEqual(r, { out: ['No landing party can go down: there is no surface to land on.'], same: true });
});

test('a dive takes half a day, brings back 6 to 11 of each find in the catalogue\'s order, and never touches the crew', () => {
  for (const [k, finds] of [['gas', ['rare isotopes', 'water ice']], ['ice', ['water ice', 'rare isotopes']]]) {
    const g = atGiants(CRUISER);
    const dives = g.play(id => {
      const out = [];
      for (let i = 0; i < 60; i++) {
        G.p.cargo = { food: 50 }; G.p.drones = 4; delete G.expo[id]; if (i) G.surveyed[id] = 1; else delete G.surveyed[id];
        const d0 = G.day, m0 = G.p.morale, h0 = G.p.hands, c0 = G.p.crew.length, data0 = G.p.data || 0;
        const report = PORT.expedition(id, true);
        out.push({ report, days: G.day - d0, crew: G.p.morale === m0 && G.p.hands === h0 && G.p.crew.length === c0, drones: G.p.drones, cargo: Object.assign({}, G.p.cargo), data: (G.p.data || 0) - data0 });
      }
      return out;
    }, g[k]);
    let lost = 0, artifacts = 0;
    dives.forEach((d, i) => {
      const text = d.report.join(' | '), got = d.report.filter(t => t.startsWith('Recovered')).map(t => /^Recovered (\d+) (.+)\.$/.exec(t).slice(1));
      assert.equal(d.days, 0.5, text); assert.equal(d.crew, true, text);
      assert.deepEqual(got.map(x => x[1]), finds, text);
      for (const [q] of got) assert.ok(+q >= 6 && +q <= 11, text);
      assert.deepEqual([d.cargo.iso, d.cargo.water].sort(), got.map(x => +x[0]).sort(), text);
      assert.doesNotMatch(text, /buried|on the surface|Ground survey|party/);
      if (/went silent in the depths/.test(text)) { lost++; assert.equal(d.drones, 3); } else assert.equal(d.drones, 4);
      if (/adrift in the clouds that nobody here made/.test(text)) { artifacts++; assert.equal(d.cargo.artifact, 1); }
      assert.equal(d.data, i ? 0 : 450, 'only the first dive surveys the giant');
      assert.equal(/Atmospheric survey data \+450 cr\./.test(text), i === 0, text);
    });
    // a cruiser as built loses a drone on one dive in two, and finds an artifact on 15 in a hundred
    assert.ok(lost >= 18 && lost <= 42, `${k}: ${lost} of 60 dives lost a drone`);
    assert.ok(artifacts >= 2 && artifacts <= 20, `${k}: ${artifacts} of 60 dives found an artifact`);
  }
});

test('the roll that loses a drone: under one in two it is lost, over it comes back', () => {
  const g = atGiants(CRUISER);
  const r = g.play(id => {
    const dive = roll => { delete G.expo[id]; G.p.drones = 4; const f = R.f; R.f = () => roll; try { PORT.expedition(id, true); } finally { R.f = f; } return G.p.drones; };
    return [dive(0.499), dive(0.501)];
  }, g.gas);
  assert.deepEqual(r, [3, 4]);
});

test('a full hold brings nothing back from a dive', () => {
  const g = atGiants(CRUISER);
  const r = g.play(id => { G.p.cargo = { food: pstats().cargo }; const out = PORT.expedition(id, true); return { cargo: G.p.cargo, found: out.filter(t => /Recovered|artifact/.test(t)) }; }, g.gas);
  assert.deepEqual(r.found, []); assert.deepEqual(Object.keys(r.cargo), ['food']);
});
