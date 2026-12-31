'use strict';
// The "warship" cheat code, one rule at a time (js/port/cheats.js, tests/stories/a-warship-on-demand.feature).
// Each test is titled with its rule as the story states it, and plays it through runCheat with only
// the port's part of the game and no page: a new captain in galaxy 21, cast off from the capital.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

const g = part('port');
// What the tests set the scene with, and read it back with, inside the game.
g.run(`var W = {
  // a fresh career, cast off, flying this hull (the Wren Skiff, as a new captain does, when none)
  // (galaxy 21 is made once, in W.first(); each scene restores the first career from its JSON)
  first() {
    W.F0 = JSON.stringify(F); W.R0 = Object.assign({}, R);
    beginCareer(21); W.G0 = JSON.stringify(G);
  },
  begin(hull) {
    for (const k of Object.keys(F)) delete F[k];
    Object.assign(F, JSON.parse(W.F0)); Object.assign(R, W.R0);
    Object.assign(PORT, { loc: null, tether: false, drones: false, notes: [], rumors: [] });
    difficulty = 'medium';
    G = JSON.parse(W.G0); rebuildLinks([]);
    const home = locById(G.p.lastDock); firstDay(home);
    PORT.loc = home; PORT.castOff(); F.msgs = [];
    if (hull && hull !== G.p.hull) { G.p.hull = hull; fitHull(hull); syncP(); }
    return G.p;
  },
  // the ship as the rules describe it
  snap() {
    const p = G.p, st = pstats(), roles = {};
    for (const c of p.crew) roles[c.role] = (roles[c.role] || 0) + 1;
    return {
      hull: p.hull, lv: Object.assign({}, p.lv), side: !!p.side, retro: !!p.retro, weapons: p.weapons.slice(), mods: p.mods.slice().sort(),
      mag: Object.assign({}, p.mag), msel: p.msel, magSize: p.magSize, craft: p.craft, wards: p.wards, huds: (p.huds || []).slice(), hudOff: Object.assign({}, p.hudOff || {}),
      roles, crewSp: p.crew.map(c => c.sp), hands: p.hands, specialistPay: p.crew.reduce((a, c) => a + ROLES[c.role].wage, 0),
      cargo: Object.assign({}, p.cargo), credits: p.credits, armor: p.armor, shield: p.shield, energy: p.energy, shOff: !!p.shOff, morale: p.morale,
      gatekits: (p.gatekits || []).length, pods: p.pods, quarters: p.quarters, marines: marines(p), residents: residents(p).length,
      maxArmor: st.maxArmor, maxShield: st.maxShield, energyMax: st.energyMax, berths: st.berths, day: G.day, jobs: G.jobs.length
    };
  }
};`);
g.run('W.first()');
// Runs the code from a fresh career in this hull, after the scene fn (its source runs in the game) has set up.
function warship(code, { hull, setup, arg } = {}) {
  return g.play((code, hull, setup, arg) => {
    const p = W.begin(hull);
    if (setup) (0, eval)('(' + setup + ')')(p, arg);
    const reply = runCheat(code);
    return Object.assign({ ok: reply.ok, text: reply.text }, W.snap());
  }, code, hull || null, setup ? String(setup) : null, arg === undefined ? null : arg);
}
// a new captain starts in a Wren Skiff, and "warship skiff" from it is a restock: where a test means a new ship of each
// hull, the skiff's comes from a Pelican
const from = id => id === 'skiff' ? 'pelican' : undefined;
const IDS = ['skiff', 'pelican', 'kestrel', 'sclerite', 'drifter', 'tidecaller', 'lancer', 'atlas', 'corsair', 'pathfinder', 'tug', 'rambeak', 'ironside', 'concord', 'worldship'];
const WEAPON = { P: 'plasma', I: 'ion', D: 'driver', S: 'seeker' };
const ROLE_ORDER = ['gunner', 'engineer', 'pilot', 'tactician', 'medic', 'linguist'];
const crewOf = r => ROLE_ORDER.map(k => r.roles[k] || 0);

test('"warship" puts the captain in an Ironside Cruiser, whatever she flies, and "warship NAME" in any of the 15 hulls, found by the first word typed, as the "hull" code finds one; a ship of another hull goes, with its weapons, modules, missiles, gates, escorts, marines, and residents, and nothing is paid for any of it', () => {
  for (const id of IDS) {
    const r = warship('warship ' + id, { hull: from(id) });
    assert.equal(r.ok, true, id); assert.equal(r.hull, id);
  }
  assert.equal(warship('warship', { hull: 'worldship' }).hull, 'ironside', 'the plain code, from a worldship');
  assert.equal(warship('warship').hull, 'ironside', 'the plain code, from the skiff');
  assert.equal(warship('warship facet').hull, 'lancer', 'a word of the hull\'s name');
  assert.equal(warship('warship lancer and a bit more').hull, 'lancer', 'only the first word counts');
  // a Concord with all it carried, for the plain code's Ironside: nothing of it stays, and the purse is not touched
  const old = warship('warship', {
    hull: 'concord',
    setup: p => {
      p.weapons = ['mining', 'mining', 'mining']; p.mods = ['habitat', 'barracks', 'lab']; p.pods = 3; p.quarters = 2;
      p.folk = [{ k: 'habitat', sp: 'human' }, { k: 'barracks', sp: 'human' }];
      p.gatekits = [{ kit: 'small', from: G.sys, d: 0 }]; p.mag = { 'nuke-u': 5, 'conv-g': 3 }; p.credits = 250000;
    }
  });
  assert.equal(old.gatekits, 0, 'the gate in the cradle is gone');
  assert.equal(old.marines, 0); assert.equal(old.residents, 0);
  assert.ok(!old.weapons.includes('mining'), 'the old weapons are gone');
  assert.ok(!old.mods.some(m => ['habitat', 'barracks', 'lab'].includes(m)), 'the old modules are gone');
  assert.equal(old.pods, 0); assert.equal(old.quarters, 0);
  assert.ok(!('nuke-u' in old.mag), 'the old missiles are gone');
  assert.equal(old.credits, 250000, 'nothing is paid for any of it');
  // missiles that do not fit the new launcher are paid for with nothing either: a half-price refund would show in a fuller purse
  const small = warship('warship', { setup: p => { p.mag = { 'conv-u': 4 }; p.credits = 250000; } });
  assert.equal(small.credits, 250000, 'no half-price refund on top of the purse');
  // escorts already launched go with the old ship, and are not put back in the hangar of the new one
  const out = (code, hull) => g.play((code, hull) => {
    const p = W.begin(hull); p.craft = 2; launchEscorts();
    const before = F.ents.filter(e => e.escort).length;
    runCheat(code);
    return { before, space: F.ents.filter(e => e.escort && !e.gone).length, craft: G.p.craft };
  }, code, hull);
  const lancer = out('warship lancer', 'ironside');
  assert.equal(lancer.before, 2, 'both Kestrels were out'); assert.equal(lancer.space, 0, 'none left in space'); assert.equal(lancer.craft, 0, 'none in a Lancer\'s hangar');
  const concord = out('warship concord', 'ironside');
  assert.equal(concord.space, 0); assert.equal(concord.craft, 4);
  const again = out('warship', 'ironside');
  assert.equal(again.before, 2); assert.equal(again.space, 0); assert.equal(again.craft, 2);
});

test('The hull has all 5 systems at Mk 5, strafe engines and a forward engine where it has the mounts, and, in the bays left over, one galley and a flak turret in each of the rest (3 flak turrets and a galley on the Ironside), or only the flak turret where a single bay is left', () => {
  // [hull, strafe engines, forward engine, galleys, flak turrets]
  const table = [
    ['skiff', true, false, 0, 1], ['pelican', false, false, 1, 2], ['kestrel', true, true, 0, 1], ['sclerite', true, false, 1, 2],
    ['drifter', true, false, 1, 3], ['tidecaller', true, false, 1, 3], ['lancer', true, true, 1, 1], ['atlas', false, false, 1, 4],
    ['corsair', true, true, 1, 1], ['pathfinder', true, false, 1, 5], ['tug', true, true, 1, 1], ['rambeak', true, false, 0, 1],
    ['ironside', true, true, 1, 3], ['concord', true, true, 1, 5], ['worldship', true, true, 1, 7]
  ];
  assert.equal(table.length, 15);
  for (const [id, side, retro, galley, flak] of table) {
    const r = warship('warship ' + id, { hull: from(id) });
    assert.deepEqual(r.lv, { armor: 5, shield: 5, reactor: 5, engine: 5, sensor: 5 }, id);
    assert.equal(r.side, side, `${id}: strafe engines`); assert.equal(r.retro, retro, `${id}: forward engine`);
    assert.deepEqual(r.mods, [...Array(flak).fill('flak'), ...Array(galley).fill('galley')].sort(), `${id}: bays`);
  }
});

test('Every hardpoint is filled, in the order Plasma Lance, Ion Scrambler, Mass Driver, and Seeker Missiles, and round again: 5 on the Ironside, 4 on the Facet Lancer, and 7 on the Concord', () => {
  const table = {
    skiff: 'P', pelican: 'P', kestrel: 'PID', sclerite: 'PI', drifter: 'P', tidecaller: 'PI', lancer: 'PIDS', atlas: 'PI', corsair: 'PID',
    pathfinder: 'PI', tug: 'P', rambeak: 'PI', ironside: 'PIDSP', concord: 'PIDSPID', worldship: 'PIDSPIDSPI'
  };
  for (const id of IDS) assert.deepEqual(warship('warship ' + id, { hull: from(id) }).weapons, [...table[id]].map(c => WEAPON[c]), id);
});

test('The magazine is full of guided missiles, with a conventional one chosen to fire first: half conventional, a quarter nuclear, and a quarter antimatter in a heavy launcher\'s (16, 8, and 8 of the Ironside\'s 32), half conventional and half nuclear in a medium launcher\'s, and all conventional in a light launcher\'s (the Lancer\'s 6)', () => {
  // [hull, missile size, conventional, nuclear, antimatter]
  const table = [
    ['skiff', 'light', 4, 0, 0], ['pelican', 'light', 6, 0, 0], ['kestrel', 'light', 4, 0, 0], ['sclerite', 'light', 6, 0, 0], ['drifter', 'light', 6, 0, 0],
    ['tidecaller', 'medium', 6, 6, 0], ['lancer', 'light', 6, 0, 0], ['atlas', 'medium', 6, 6, 0], ['corsair', 'light', 4, 0, 0], ['pathfinder', 'light', 6, 0, 0],
    ['tug', 'light', 6, 0, 0], ['rambeak', 'light', 6, 0, 0], ['ironside', 'heavy', 16, 8, 8], ['concord', 'heavy', 24, 12, 12], ['worldship', 'heavy', 40, 20, 20]
  ];
  for (const [id, size, conv, nuke, anti] of table) {
    const r = warship('warship ' + id, { hull: from(id) }), want = { 'conv-g': conv };
    if (nuke) want['nuke-g'] = nuke; if (anti) want['anti-g'] = anti;
    assert.deepEqual(r.mag, want, id); assert.equal(r.magSize, size, id); assert.equal(r.msel, 'conv-g', `${id}: a conventional missile fires first`);
  }
});

test('The hangar holds every escort the hull carries (both Kestrels on the Ironside, none on a hull without a hangar), 3 transit wards are racked, and a Tactical HUD is fitted and on', () => {
  const craft = { ironside: 2, concord: 4, worldship: 6 };
  for (const id of IDS) {
    const r = warship('warship ' + id, { hull: from(id) });
    assert.equal(r.craft, craft[id] || 0, `${id}: escorts`); assert.equal(r.wards, 3, `${id}: wards`);
    assert.deepEqual(r.huds, ['tactical'], `${id}: the HUD`); assert.ok(!r.hudOff.tactical, `${id}: the HUD is on`);
  }
  const kept = warship('warship', { setup: p => { p.huds = ['mining']; p.hudOff = { tactical: true }; } });
  assert.deepEqual(kept.huds.slice().sort(), ['mining', 'tactical'], 'a Mining HUD already fitted stays beside it');
  assert.ok(!kept.hudOff.tactical, 'a Tactical HUD that was switched off is on again');
});

test('The crew is topped up to 4 gunners, 3 engineers, 3 pilots, a tactician, a medic, and a xenolinguist, 13 specialists at 199 credits a day (204 with a new captain\'s one deckhand), of the captain\'s own people (humans, for a captain of the Quiet)', () => {
  const kesh = warship('warship', { setup: p => { p.sp = 'kesh'; } });
  assert.deepEqual(crewOf(kesh), [4, 3, 3, 1, 1, 1]); assert.equal(kesh.crewSp.length, 13);
  assert.ok(kesh.crewSp.every(s => s === 'kesh'), 'a Kesh captain\'s crew are Kesh');
  assert.equal(kesh.specialistPay, 199); assert.equal(kesh.hands, 1);
  const quiet = warship('warship', { setup: p => { p.sp = 'quiet'; } });
  assert.deepEqual(crewOf(quiet), [4, 3, 3, 1, 1, 1]);
  assert.ok(quiet.crewSp.every(s => s === 'human'), 'the Quiet have no crew of their own: humans sign on');
});

test('Every specialist and deckhand already aboard stays and counts, even with too few berths for them, and the rest sign on in that order while berths are free: 2 gunners beside the deckhand in a Lancer\'s 3', () => {
  // a Lancer's 3 berths: the deckhand and 2 gunners
  assert.deepEqual(crewOf(warship('warship lancer')), [2, 0, 0, 0, 0, 0]);
  // the berths already full: nobody more signs on, and the old hands stay
  const full = warship('warship lancer', { setup: p => { p.hands = 2; p.crew.push(crewMember('Old Kesh', 'kesh', 'gunner')); } });
  assert.equal(full.hands, 2); assert.deepEqual(crewOf(full), [1, 0, 0, 0, 0, 0]); assert.deepEqual(full.crewSp, ['kesh']);
  // over the berths already: all of them stay, and nobody signs on
  const over = warship('warship kestrel', { setup: p => { p.crew.push(crewMember('A', 'human', 'engineer'), crewMember('B', 'human', 'engineer'), crewMember('C', 'human', 'pilot')); } });
  assert.deepEqual(crewOf(over), [0, 2, 1, 0, 0, 0]); assert.equal(over.hands, 1);
  // one free berth goes to the first of the roles
  const one = warship('warship lancer', { setup: p => { p.crew.push(crewMember('A', 'human', 'engineer')); } });
  assert.deepEqual(crewOf(one), [1, 1, 0, 0, 0, 0]);
  // passengers take berths, and stay aboard
  const pax2 = warship('warship lancer', { setup: p => { G.jobs.push({ pax: 2 }); } });
  assert.deepEqual(crewOf(pax2), [0, 0, 0, 0, 0, 0]); assert.equal(pax2.jobs, 1);
  assert.deepEqual(crewOf(warship('warship lancer', { setup: p => { G.jobs.push({ pax: 1 }); } })), [1, 0, 0, 0, 0, 0]);
  // a gunner already aboard counts as one of the four, on a ship with room for the rest
  const mixed = warship('warship', { setup: p => { p.hands = 2; p.crew.push(crewMember('Old Kesh', 'kesh', 'gunner')); } });
  assert.deepEqual(crewOf(mixed), [4, 3, 3, 1, 1, 1]); assert.equal(mixed.crewSp.filter(s => s === 'kesh').length, 1); assert.equal(mixed.hands, 2);
});

test('A purse under 100,000 credits is raised to 100,000, and food staples are topped up to 200 crates, or to half the hold, rounded down, where that is less (15 in a Lancer\'s 30, 17 in a Corsair\'s 35), as far as there is room; a fuller purse, more food, and whatever else is in the hold are left alone', () => {
  const empty = p => { p.cargo = {}; };
  // the purse
  assert.equal(warship('warship').credits, 100000);
  assert.equal(warship('warship', { setup: p => { p.credits = 99999; } }).credits, 100000);
  assert.equal(warship('warship', { setup: p => { p.credits = 100000; } }).credits, 100000);
  assert.equal(warship('warship', { setup: p => { p.credits = 250000; } }).credits, 250000);
  // the food in an empty hold, hull by hull
  const food = { skiff: 10, pelican: 40, kestrel: 7, sclerite: 30, drifter: 25, tidecaller: 35, lancer: 15, atlas: 110, corsair: 17, pathfinder: 30, tug: 12, rambeak: 10, ironside: 200, concord: 200, worldship: 200 };
  for (const id of IDS) assert.equal(warship('warship ' + id, { hull: from(id), setup: empty }).cargo.food, food[id], id);
  // more food than that stays; so does whatever else is aboard
  assert.equal(warship('warship skiff').cargo.food, 12, 'the new captain\'s 12 crates are more than half a skiff\'s 20');
  assert.equal(warship('warship', { setup: p => { p.cargo = { food: 300 }; } }).cargo.food, 300);
  assert.deepEqual(warship('warship', { setup: p => { p.cargo = { food: 150, meds: 5 }; } }).cargo, { food: 200, meds: 5 });
  // only as far as there is room: ore in the hold, or a delivery for a client
  assert.deepEqual(warship('warship lancer', { setup: p => { p.cargo = { ore: 28 }; } }).cargo, { ore: 28, food: 2 });
  assert.deepEqual(warship('warship lancer', { setup: p => { p.cargo = { ore: 15 }; G.jobs.push({ type: 'deliver', qty: 10 }); } }).cargo, { ore: 15, food: 5 });
  assert.deepEqual(warship('warship lancer', { setup: p => { p.cargo = { ore: 30 }; } }).cargo, { ore: 30 });
});

test('Hull, shields, and power are full, shields that were switched off are on again, and crew morale is left as it stands', () => {
  for (const id of IDS) {
    const r = warship('warship ' + id, { hull: from(id), setup: p => { p.armor = 1; p.shield = 0; p.energy = 5; p.shOff = true; } });
    assert.equal(r.armor, r.maxArmor, `${id}: hull`); assert.equal(r.shield, r.maxShield, `${id}: shields`); assert.equal(r.energy, r.energyMax, `${id}: power`);
    assert.equal(r.shOff, false, `${id}: shields on`);
  }
  const r = warship('warship', { setup: p => { p.morale = 33; } });
  assert.deepEqual([r.maxArmor, r.maxShield, r.energyMax], [3575, 2100, 300], 'an Ironside at Mk 5');
  assert.equal(r.morale, 33);
});

test('Entered again for the ship she flies, the code makes good whatever has been fired, eaten, removed, or lost since, and signs nobody on twice; what she has fitted stays (a-warship-restocked.feature)', () => {
  const r = g.play(() => {
    const p = W.begin(); runCheat('warship'); const first = W.snap();
    p.lv.engine = 0; p.lv.shield = 1; p.side = false; p.retro = false; p.mods = ['galley']; p.weapons = ['pulse']; p.mag = { 'conv-g': 3 }; p.msel = 'nuke-g';
    p.craft = 1; p.wards = 0; p.huds = []; p.hudOff = { tactical: true }; delete p.cargo.food; p.armor = 50; p.shield = 0; p.energy = 20; p.shOff = true;
    runCheat('warship');
    const again = W.snap();
    runCheat('warship'); // and a third time
    return { first, again, third: W.snap() };
  });
  // what was removed, fired, eaten, or lost is back; the Pulse Laser she fitted since stays, in the first hardpoint, with the four weapons in the rest,
  // and the nuclear missiles she chose are aboard again, so they stay chosen
  const want = Object.assign({}, r.first, { weapons: ['pulse', 'plasma', 'ion', 'driver', 'seeker'], msel: 'nuke-g' });
  assert.deepEqual(r.again, want); assert.deepEqual(r.third, want);
  assert.equal(r.third.crewSp.length, 13);
});

test('The code passes no time, is named in the list of known codes, is an unknown code with a name no hull answers to, changes nothing once her ship is lost, and replies with the ship\'s name and the crew\'s pay for a day', () => {
  const day = g.play(() => { W.begin(); const d = G.day; runCheat('warship'); return [d, G.day]; });
  assert.equal(day[0], day[1], 'no days pass');
  const list = g.play(() => { W.begin(); return runCheat('frobnicate').text; });
  assert.match(list, /Known codes:.*\bwarship\b/);
  const bad = g.play(() => { W.begin(); runCheat('warship'); const before = JSON.stringify(G.p), r = runCheat('warship dreadnought'); return { r, same: before === JSON.stringify(G.p), hull: G.p.hull }; });
  assert.equal(bad.r.ok, false); assert.match(bad.r.text, /Unknown cheat code/); assert.equal(bad.same, true, 'the ship is as it was'); assert.equal(bad.hull, 'ironside');
  const iron = warship('warship');
  assert.equal(iron.ok, true);
  assert.equal(iron.text, 'You now fly an Ironside Cruiser, armed and equipped: 5 weapons, 32 guided missiles, 2 escorts, 3 transit wards, and a crew of 14 paid 204 credits a day.');
  const lancer = warship('warship lancer');
  assert.equal(lancer.text, 'You now fly a Facet Lancer, armed and equipped: 4 weapons, 6 guided missiles, 3 transit wards, and a crew of 3 paid 33 credits a day.');
  const skiff = warship('warship skiff', { hull: 'pelican' });
  assert.equal(skiff.text, 'You now fly a Wren Skiff, armed and equipped: 1 weapon, 4 guided missiles, 3 transit wards, and a crew of 3 paid 33 credits a day.');
  const lost = g.play(() => {
    W.begin(); playerDie(null);
    const dead = F.dead, before = JSON.stringify(G.p), log = JSON.stringify(G.log), cheated = !!G.cheated;
    const a = runCheat('warship'), b = runCheat('warship lancer');
    return { dead, a, b, same: before === JSON.stringify(G.p), log: log === JSON.stringify(G.log), cheated: !!G.cheated === cheated, hull: G.p.hull };
  });
  assert.equal(lost.dead, true, 'her ship is lost');
  const text = 'Your ship is lost: it is too late for a warship.';
  assert.deepEqual(lost.a, { ok: false, text }); assert.deepEqual(lost.b, { ok: false, text });
  assert.equal(lost.same, true, 'the ship is as it was'); assert.equal(lost.hull, 'skiff');
  assert.equal(lost.log, true, 'nothing is written in the log'); assert.equal(lost.cheated, true, 'the career is not marked as cheated');
});
