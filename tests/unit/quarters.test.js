'use strict';
// Quarters for everyone, one rule at a time (tests/stories/quarters-for-everyone.feature, rules 1 to 11).
// Rules 1 to 5 are the in-system map generator's (js/system/residents.js: quartersOf, interiorLines) and are
// asked of ports made by hand, with no page. Rules 6 to 11 are the port's (js/port/quarters.js: wayAboard, and
// PORT.berth, which uses it): a captain berths at a real port of galaxy 21 whose people, hazard, and kind are
// set by the test, so that nothing but the rule under test decides the berth. The tabs the GUI draws are the
// story's. Each test is named for its rule.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

const pop = (sp, share, origin = 'settlers') => ({ sp, share, origin });
const HUMANS = 'Shirt-sleeve habitat', KESH = 'Hot, ammonia-humid hive tunnels', THALM = 'Flooded corridors, 4 atm brine';
const CHELTH = 'Chlorine fog and acid rain', LHUM = 'Methane lakes at -170°C', ILSARU = 'Cold, deep water', OSSREK = 'Sun-baked stone halls, 50°C';

// ---------- rules 1 to 5: the system's ----------

// One game of galaxy 21. A port here is made by hand; a port with no count of its own speaks for the system
// of U.start, whose peoples a test sets.
const sys = part('system');
sys.run('genUniverse(21)');
const START = sys.run('U.start');
const quarters = (l, peoples) => sys.play((l, peoples) => { const s = SYS(U.start), keep = s.peoples; if (peoples) s.peoples = peoples;
  try { return quartersOf(l); } finally { s.peoples = keep; } }, l, peoples);
const lines = (l, peoples) => sys.play((l, peoples) => { const s = SYS(U.start), keep = s.peoples; if (peoples) s.peoples = peoples;
  try { return interiorLines(l); } finally { s.peoples = keep; } }, l, peoples);
const brief = qs => qs.map(q => [q.sp, q.hazard, q.hazText, q.builders]);

test('Every people living at a port have quarters there at their own habitat\'s hazard, in their own habitat\'s words: Humans at Safe (0), the Kesh at Suit needed (1), and the Thalm at Hostile (2)', () => {
  const l = { sp: 'thalm', stype: 'station', hazard: 2, sys: START, pops: [pop('human', 0.5), pop('kesh', 0.3), pop('thalm', 0.2, 'builders')] };
  assert.deepEqual(brief(quarters(l)), [['human', 0, HUMANS, false], ['kesh', 1, KESH, false], ['thalm', 2, THALM, true]]);
  // a people who do not build the port live in their own habitat, whatever hazard the port has stored: Gorrum at Extreme (4), beside builders at 2
  const g = { sp: 'thalm', stype: 'station', hazard: 2, sys: START, pops: [pop('thalm', 0.6), pop('gorrum', 0.4)] };
  const q = quarters(g);
  assert.deepEqual(brief(q), [['thalm', 2, THALM, true], ['gorrum', 4, 'Molten-rock caverns, 400°C', false]]);
  // and the Freeholders too, at their own
  const f = quarters({ sp: 'chelth', stype: 'city', hazard: 3, sys: START, pops: [pop('free', 0.6), pop('chelth', 0.4)] });
  assert.deepEqual(brief(f), [['free', 0, 'Patched, mostly breathable', false], ['chelth', 3, CHELTH, true]]);
});

test('The builders\' halls keep the hazard the port has today, wherever it was set apart: the halls of an outpost in an asteroid belt are never past Suit needed (1)', () => {
  // an outpost in an asteroid belt of the Gorrum (habitat 4), stored at Suit needed (1) as the generator does: its halls are 1, and not the habitat's 4
  const outpost = { sp: 'gorrum', stype: 'outpost', hazard: 1, sys: START, pops: [pop('gorrum', 0.7), pop('human', 0.3)] };
  assert.deepEqual(brief(quarters(outpost)), [['gorrum', 1, 'Molten-rock caverns, 400°C', true], ['human', 0, HUMANS, false]]);
  // a reef of the Oru (habitat 4), stored at 2: the halls are what is stored
  const reef = { sp: 'oru', stype: 'reef', hazard: 2, sys: START, pops: [pop('oru', 1)] };
  assert.deepEqual(brief(quarters(reef)), [['oru', 2, 'Cloud-reef at 40 atmospheres', true]]);
  // builders who do not live at their port keep their halls there, last, at the hazard stored
  const absent = { sp: 'thalm', stype: 'city', hazard: 2, sys: START, pops: [pop('human', 0.6), pop('kesh', 0.4)] };
  assert.deepEqual(brief(quarters(absent)), [['human', 0, HUMANS, false], ['kesh', 1, KESH, false], ['thalm', 2, THALM, true]]);
  // and the generator's own ports: within eight jumps of the start, a belt outpost is stored at the smaller of its builders' habitat and 1, and a
  // Claim Beacon (an outpost raised where there is no belt; a belt outpost is the one set in the belt, with a fixed place, not an orbit) keeps its builders' own habitat hazard
  const found = sys.play(() => {
    const belt = [], beacon = [];
    for (const id of region(U.start, 8, 100000)) for (const l of SYS(id).locs) {
      if (!l.settle || l.stype !== 'outpost') continue;
      const h = quartersOf(l).find(q => q.builders).hazard;
      if (l.fixed) belt.push({ name: l.sname, hab: SP[l.sp].hab, h });
      else if (/Claim Beacon$/.test(l.sname)) beacon.push({ name: l.sname, hab: SP[l.sp].hab, h });
    }
    return { belt, beacon };
  });
  assert.ok(found.belt.length > 0 && found.beacon.length > 0, 'the region has belt outposts and Claim Beacons');
  for (const o of found.belt) assert.equal(o.h, Math.min(o.hab, 1), `${o.name}: a belt outpost's halls`);
  for (const o of found.beacon) assert.equal(o.h, o.hab, `${o.name}: a Claim Beacon's halls`);
  assert.ok(found.belt.some(o => o.hab > 1), 'some belt outpost has builders\' habitat past 1');
  assert.ok(found.beacon.some(o => o.hab > 1), 'some Claim Beacon has builders\' habitat past 1');
});

test('A port with no count of its own has quarters for each people of its system, and a port nobody has counted has its builders\' halls alone', () => {
  const peoples = [pop('human', 0.5), pop('kesh', 0.3), pop('thalm', 0.2)];
  // an outpost, with no count: the system's peoples, builders among them in their place
  const outpost = { sp: 'kesh', stype: 'outpost', hazard: 1, sys: START };
  assert.deepEqual(brief(quarters(outpost, peoples)), [['human', 0, HUMANS, false], ['kesh', 1, KESH, true], ['thalm', 2, THALM, false]]);
  // builders the system does not count are told of last
  assert.deepEqual(brief(quarters({ sp: 'chelth', stype: 'carrier', hazard: 3, sys: START }, peoples)),
    [['human', 0, HUMANS, false], ['kesh', 1, KESH, false], ['thalm', 2, THALM, false], ['chelth', 3, CHELTH, true]]);
  // a port with a count of its own does not take the system's
  assert.deepEqual(brief(quarters({ sp: 'kesh', stype: 'colony', hazard: 1, sys: START, pops: [pop('kesh', 1)] }, peoples)), [['kesh', 1, KESH, true]]);
  // a port nobody has counted, in a system nobody has counted: its builders' halls alone
  assert.deepEqual(brief(quarters({ sp: 'thalm', stype: 'station', hazard: 2, sys: START }, [])), [['thalm', 2, THALM, true]]);
});

test('A concourse has 1 interior, a shirt-sleeve ring at Safe (0), and no quarters beside it, whoever lives in its system', () => {
  const peoples = [pop('human', 0.4), pop('kesh', 0.3), pop('thalm', 0.2), pop('chelth', 0.1)];
  for (const l of [{ sp: 'thalm', stype: 'concourse', hazard: 0, sys: START }, { sp: 'thalm', stype: 'concourse', hazard: 0, sys: START, pops: peoples }]) {
    assert.deepEqual(quarters(l, peoples), [{ sp: 'thalm', hazard: 0, hazText: 'Shirt-sleeve concourse', builders: true }]);
    assert.deepEqual(lines(l, peoples), [{ name: '', hazText: 'Shirt-sleeve concourse', hazard: 0 }]);
  }
});

test('The Interior row lists each of a port\'s quarters on 1 line, in the order of "Who lives here", with the builders marked "builders" and listed last where they do not live there; a port with 1 interior reads as before, with no name', () => {
  const l = { sp: 'thalm', stype: 'station', hazard: 2, sys: START, pops: [pop('human', 0.5), pop('thalm', 0.3), pop('nereth', 0.2)] };
  assert.deepEqual(lines(l), [{ name: 'Humans', hazText: HUMANS, hazard: 0 }, { name: 'Thalm (builders)', hazText: THALM, hazard: 2 },
    { name: 'Nereth', hazText: 'Black oceans under the ice', hazard: 3 }]);
  // builders who do not live there come last, marked
  const absent = { sp: 'thalm', stype: 'station', hazard: 2, sys: START, pops: [pop('human', 0.6), pop('kesh', 0.4)] };
  assert.deepEqual(lines(absent).map(x => x.name), ['Humans', 'Kesh', 'Thalm (builders)']);
  // 1 interior: only the builders live there, or nobody is counted; no name, the builders' habitat and hazard as today
  const one = { name: '', hazText: THALM, hazard: 2 };
  assert.deepEqual(lines({ sp: 'thalm', stype: 'station', hazard: 2, sys: START, pops: [pop('thalm', 1)] }), [one]);
  assert.deepEqual(lines({ sp: 'thalm', stype: 'station', hazard: 2, sys: START }, []), [one]);
});

// ---------- rules 6 to 11: the port's ----------

const HELP = `
regOrg({ id: 'T:law', kind: 'govt', name: 'Test law', sp: 'free', law: 'L', moral: 'N', color: '#888888', size: 'local', desc: '' });
// Berths at a real port of the start system made over by spec (its people, kind, hazard, and count), and tells what came of it.
function tryPort(spec, cfg) {
  if (G.mode === 'dock') PORT.castOff();
  const s = SYS(U.start), keep = s.peoples; s.peoples = cfg.peoples || keep;
  const l = Object.assign({}, s.locs.find(x => x.settle && x.dock), { pops: undefined, owner: 'T:law', stype: 'station', dock: true, hazard: 0 }, spec);
  G.p.lastDock = 'elsewhere'; delete G.p.cargo.narc; if (cfg.narc) G.p.cargo.narc = 3;
  const chance = R.chance; R.chance = () => true; let ok; try { ok = PORT.berth(l); } finally { R.chance = chance; s.peoples = keep; }
  const notes = PORT.notes.filter(n => /^(The halls here|The mildest quarters|Interior conditions)/.test(n));
  return { ok, mode: G.mode, env: P.st.env, tether: PORT.tether, drones: PORT.drones, notes, lastDock: G.p.lastDock, id: l.id,
    buy: buyP(l, 'food'), ordinaryBuy: Math.round(priceOf(l, 'food')), sell: sellP(l, 'food'), ordinarySell: Math.max(1, Math.round(sellPrice(l, 'food'))),
    customs: PORT.notes.some(n => /^Customs found/.test(n)), narc: G.p.cargo.narc || 0 };
}`;
const CRUISER = `runCheat('hull ironside'); G.p.mods.push('drones'); G.p.drones = dronesAboard(); syncP();`;
// A new captain of a people in galaxy 21, in a ship, with a function to berth at a port made to order.
const captain = (species = 'human', ship = '') => {
  const g = part('port');
  g.run(`beginCareer({ seed: 21, species: ${JSON.stringify(species)} }); PORT.castOff(); G.p.cargo.food = 50; ${ship}; ${HELP}`);
  return (spec, cfg = {}) => g.play((spec, cfg) => tryPort(spec, cfg), spec, cfg);
};
// wayAboard is pure: it reads a port's count and a ship's tolerance, so the ports here are made by hand
const pure = part('port');
pure.run('genUniverse(21)');
const way = (l, env, own) => pure.play((l, env, own) => wayAboard(l, env, own), l, env, own);

test('A captain goes aboard any port her own people built or live at, whatever her ship\'s environment tolerance', () => {
  // pure: the halls at Hostile (2), the people living there past tolerance 0 too
  const built = { sp: 'thalm', stype: 'station', hazard: 2, pops: [pop('thalm', 1)] };
  assert.equal(way(built, 0, 'thalm').aboard, true, 'a Thalm captain at a port the Thalm built, tolerance 0');
  assert.equal(way(built, 0, 'human').aboard, false, 'a Human captain at the same port');
  const lives = { sp: 'sessari', stype: 'station', hazard: 2, pops: [pop('sessari', 0.5), pop('thalm', 0.5)] };
  assert.equal(way(lives, 0, 'thalm').aboard, true, 'a Thalm captain at a Sessari port where the Thalm live');
  const sessariAlone = { sp: 'sessari', stype: 'station', hazard: 3, pops: [pop('sessari', 1)] };
  assert.equal(way(sessariAlone, 1, 'thalm').aboard, false, 'a port of the Sessari alone, past tolerance 1: not hers');
  // played: a Wren Skiff (tolerance 1), and a Thalm captain's ship is still measured from a shirt-sleeve crew
  const thalm = captain('thalm');
  const b = thalm({ sp: 'thalm', hazard: 2, pops: [pop('thalm', 1)] });
  assert.deepEqual([b.ok, b.env, b.tether, b.drones, b.mode], [true, 1, false, false, 'dock'], 'a port the Thalm built');
  const v = thalm({ sp: 'sessari', hazard: 2, pops: [pop('sessari', 0.7), pop('thalm', 0.3)] });
  assert.deepEqual([v.ok, v.tether, v.drones], [true, false, false], 'a port where the Thalm live');
  const human = captain('human');
  const h = human({ sp: 'chelth', hazard: 3, pops: [pop('human', 0.1), pop('chelth', 0.9)] });
  assert.deepEqual([h.ok, h.tether, h.drones], [true, false, false], 'Humans live at a Chelth port, a tolerance of 1');
});

test('A captain goes aboard any port whose mildest quarters are within her ship\'s environment tolerance: a tolerance of 1 boards a port with halls at Severe (3) where a people of Safe (0) or Suit needed (1) live', () => {
  const chelth = (...pops) => ({ sp: 'chelth', stype: 'station', hazard: 3, pops });
  // pure, and at the edge: a tolerance exactly equal to the mildest hazard boards; one below does not
  const kesh = way(chelth(pop('chelth', 0.6), pop('kesh', 0.4)), 1, 'human');
  assert.deepEqual([kesh.aboard, kesh.mildest.sp, kesh.mildest.hazard], [true, 'kesh', 1], 'quarters at Suit needed (1), tolerance 1');
  const kiriit = way(chelth(pop('chelth', 0.6), pop('kiriit', 0.4)), 1, 'human');
  assert.deepEqual([kiriit.aboard, kiriit.mildest.sp, kiriit.mildest.hazard], [true, 'kiriit', 0], 'quarters at Safe (0), tolerance 1');
  const ilsaru = way(chelth(pop('chelth', 0.6), pop('ilsaru', 0.4)), 1, 'human');
  assert.deepEqual([ilsaru.aboard, ilsaru.mildest.sp, ilsaru.mildest.hazard], [false, 'ilsaru', 2], 'quarters at Hostile (2), tolerance 1');
  assert.equal(way(chelth(pop('chelth', 0.6), pop('ilsaru', 0.4)), 2, 'human').aboard, true, 'the same port, tolerance 2');
  // of two equally mild, the first in the order of "Who lives here" is the mildest
  assert.equal(way(chelth(pop('lhum', 0.6), pop('chelth', 0.4)), 1, 'human').mildest.sp, 'lhum');
  assert.equal(way({ sp: 'thalm', stype: 'station', hazard: 2, pops: [pop('human', 0.6), pop('thalm', 0.4)] }, 1, 'human').mildest.sp, 'human');
  // the builders' halls count among the quarters
  const halls = way({ sp: 'kesh', stype: 'station', hazard: 1, pops: [pop('kesh', 0.5), pop('chelth', 0.5)] }, 1, 'ossrek');
  assert.deepEqual([halls.aboard, halls.mildest.sp, halls.mildest.hazard], [true, 'kesh', 1]);
  // played: a Wren Skiff boards a Chelth-built station, Severe (3), where the Kiriit live and no Human does
  const wren = captain('human');
  const r = wren({ sp: 'chelth', hazard: 3, pops: [pop('chelth', 0.7), pop('kiriit', 0.3)] });
  assert.deepEqual([r.ok, r.env, r.mode, r.tether, r.drones], [true, 1, 'dock', false, false]);
  const k = wren({ sp: 'chelth', hazard: 3, pops: [pop('chelth', 0.7), pop('kesh', 0.3)] });
  assert.deepEqual([k.tether, k.drones], [false, false], 'Suit needed (1) exactly the ship\'s tolerance');
});

test('Where no quarters are within her ship\'s tolerance and her people neither built the port nor live there, a captain is held to a cargo tether, or her drones go in, as at a harsh port before', () => {
  const several = { sp: 'thalm', hazard: 2, pops: [pop('thalm', 0.5), pop('sessari', 0.3), pop('chelth', 0.2)] };
  const r = captain('human')(several);
  assert.deepEqual([r.ok, r.mode, r.tether, r.drones], [true, 'dock', true, false], 'a Wren Skiff, tolerance 1, past every quarters');
  // the Thalm are a people of Hostile (2) but a Thalm captain's ship is measured from a shirt-sleeve crew: held where only the Sessari live
  const t = captain('thalm')({ sp: 'sessari', hazard: 2, pops: [pop('sessari', 1)] });
  assert.deepEqual([t.tether, t.drones], [true, false], 'a Thalm captain where only the Sessari live');
  // a port nobody counted but its builders
  const none = captain('human')({ sp: 'chelth', hazard: 3, stype: 'outpost' }, { peoples: [] });
  assert.deepEqual([none.tether, none.drones], [true, false]);
  // a capital ship with drones aboard: the drones go in, with no tether (tolerance 2, quarters at 3)
  const sev = { sp: 'chelth', hazard: 3, pops: [pop('chelth', 0.6), pop('nereth', 0.4)] };
  const d = captain('human', CRUISER)(sev);
  assert.deepEqual([d.env, d.tether, d.drones, d.mode], [2, false, true, 'dock']);
  // and the cruiser's tolerance of 2 stands at Hostile (2) quarters: it goes aboard
  const ok = captain('human', CRUISER)({ sp: 'chelth', hazard: 3, pops: [pop('chelth', 0.6), pop('ilsaru', 0.4)] });
  assert.deepEqual([ok.tether, ok.drones], [false, false]);
});

test('A captain who goes aboard through any quarters has every tab the port has and its ordinary prices, with none of the tether\'s 18%, and may be searched by customs and wake there', () => {
  const human = captain('human');
  const spec = { sp: 'thalm', hazard: 2, pops: [pop('thalm', 0.6), pop('human', 0.4)] };
  const r = human(spec, { narc: true });
  assert.deepEqual([r.ok, r.tether, r.drones], [true, false, false]);
  // ordinary prices: neither 118% bought nor 82% sold
  assert.equal(r.buy, r.ordinaryBuy, 'bought at the port\'s own price');
  assert.equal(r.sell, r.ordinarySell, 'sold at the port\'s own price');
  // a lawful port searches the hold, and a berth she goes aboard becomes her last port
  assert.equal(r.customs, true, 'customs found the dreamspore');
  assert.equal(r.narc, 0);
  assert.equal(r.lastDock, r.id, 'berthing here makes it the last port she went aboard');
  // the same through quarters that are not her own people's
  const other = human({ sp: 'chelth', hazard: 3, pops: [pop('chelth', 0.6), pop('kiriit', 0.4)] }, { narc: true });
  assert.deepEqual([other.tether, other.drones, other.buy === other.ordinaryBuy, other.sell === other.ordinarySell, other.customs, other.lastDock === other.id], [false, false, true, true, true, true]);
});

test('A captain who goes aboard where the builders\' halls are past her ship\'s tolerance is told so in 1 note, which names the halls and the quarters she goes through: her own people\'s first, and otherwise those of the largest people whose quarters her crew can stand', () => {
  const human = captain('human');
  // her own people's first, though a milder people lives there too
  const a = human({ sp: 'thalm', hazard: 2, pops: [pop('thalm', 0.6), pop('human', 0.4)] });
  assert.deepEqual(a.notes, [`The halls here (${THALM}) would kill your crew. You go aboard through the Human quarters: ${HUMANS}.`]);
  // otherwise the largest people whose quarters her crew can stand: Ossrek (1) before the milder Kiriit (0), and not the Sessari (2)
  const b = human({ sp: 'lhum', hazard: 3, pops: [pop('sessari', 0.4), pop('ossrek', 0.3), pop('kiriit', 0.2), pop('lhum', 0.1)] });
  assert.deepEqual(b.notes, [`The halls here (${LHUM}) would kill your crew. You go aboard through the Ossrek quarters: ${OSSREK}.`]);
  assert.deepEqual([b.tether, b.drones], [false, false]);
  // the people are named as the game names them before a noun: Freeholder, Kesh
  const c = human({ sp: 'chelth', hazard: 3, pops: [pop('free', 0.6), pop('chelth', 0.4)] });
  assert.deepEqual(c.notes, [`The halls here (${CHELTH}) would kill your crew. You go aboard through the Freeholder quarters: Patched, mostly breathable.`]);
  const d = human({ sp: 'chelth', hazard: 3, pops: [pop('kesh', 0.6), pop('chelth', 0.4)] });
  assert.match(d.notes[0], /through the Kesh quarters: Hot, ammonia-humid hive tunnels\.$/);
  // a Thalm captain goes aboard through her own people's quarters, though her ship's tolerance (1) is below them
  const thalm = captain('thalm');
  const e = thalm({ sp: 'sessari', hazard: 2, pops: [pop('sessari', 0.5), pop('human', 0.3), pop('thalm', 0.2)] });
  assert.deepEqual(e.notes, [`The halls here (Warm tidal shallows, brine to the axles) would kill your crew. You go aboard through the Thalm quarters, your own people's: ${THALM}.`]);
  // told nothing where the halls suit her crew, or where she is one of the builders
  assert.deepEqual(human({ sp: 'kesh', hazard: 1, pops: [pop('kesh', 0.6), pop('human', 0.4)] }).notes, [], 'halls she can stand');
  assert.deepEqual(thalm({ sp: 'thalm', hazard: 2, pops: [pop('human', 0.6), pop('thalm', 0.4)] }).notes, [], 'one of the builders');
  assert.deepEqual(thalm({ sp: 'thalm', hazard: 2, pops: [pop('human', 0.6), pop('kesh', 0.4)] }).notes, [], 'one of the builders, who do not live there');
});

test('The tether\'s note and the drones\' note name the mildest quarters and the tolerance they need, and at a port with 1 interior they read word for word as before', () => {
  const human = captain('human'), cruiser = captain('human', CRUISER);
  // 1 interior: today's two notes, word for word
  const one = human({ sp: 'chelth', hazard: 3, pops: [pop('chelth', 1)] });
  assert.deepEqual(one.notes, [`Interior conditions here (${CHELTH}) exceed your environment tolerance (1 of 3 needed). You can only trade through a cargo tether, at worse prices.`]);
  const uncounted = human({ sp: 'chelth', hazard: 3, stype: 'outpost' }, { peoples: [] });
  assert.deepEqual(uncounted.notes, one.notes, 'a port nobody has counted');
  const oneD = cruiser({ sp: 'chelth', hazard: 3, pops: [pop('chelth', 1)] });
  assert.deepEqual(oneD.notes, [`Interior conditions here (${CHELTH}) would kill your crew, so they stay aboard: your drones go in for them, carrying the cargo and the talking.`]);
  // several quarters: "The mildest quarters here", naming the mildest and its hazard
  const tether = human({ sp: 'lhum', hazard: 3, pops: [pop('lhum', 0.6), pop('chelth', 0.4)] });
  assert.deepEqual(tether.notes, [`The mildest quarters here (${LHUM}) exceed your environment tolerance (1 of 3 needed). You can only trade through a cargo tether, at worse prices.`],
    'of two equally mild, the first in the order of "Who lives here"');
  const milder = human({ sp: 'lhum', hazard: 3, pops: [pop('lhum', 0.6), pop('ilsaru', 0.4)] });
  assert.deepEqual(milder.notes, [`The mildest quarters here (${ILSARU}) exceed your environment tolerance (1 of 2 needed). You can only trade through a cargo tether, at worse prices.`],
    'the milder quarters, though the smaller people\'s');
  const drones = cruiser({ sp: 'lhum', hazard: 3, pops: [pop('lhum', 0.6), pop('chelth', 0.4)] });
  assert.deepEqual(drones.notes, [`The mildest quarters here (${LHUM}) would kill your crew, so they stay aboard: your drones go in for them, carrying the cargo and the talking.`]);
});
