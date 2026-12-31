'use strict';
// The "warship" cheat code restocking the ship she flies, one rule at a time (js/port/cheats.js,
// tests/stories/a-warship-restocked.feature). Each test is titled with its rule as the story states it,
// and plays it through runCheat with only the port's part of the game and no page: a new captain in
// galaxy 21, cast off from the capital, in a ship of the scene's own making.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

const g = part('port');
// What the tests set the scene with, and read it back with, inside the game.
g.run(`var V = {
  // galaxy 21 is made once, in V.first(); each scene restores the first career from its JSON
  first() { V.F0 = JSON.stringify(F); V.R0 = Object.assign({}, R); beginCareer(21); V.G0 = JSON.stringify(G); },
  // a career cast off from the capital, in this hull as a shipyard hands it over (nothing fitted, nothing done by the code)
  begin(hull) {
    for (const k of Object.keys(F)) delete F[k];
    Object.assign(F, JSON.parse(V.F0)); Object.assign(R, V.R0);
    Object.assign(PORT, { loc: null, tether: false, drones: false, notes: [], rumors: [] });
    difficulty = 'medium';
    G = JSON.parse(V.G0); rebuildLinks([]);
    const home = locById(G.p.lastDock); firstDay(home);
    PORT.loc = home; PORT.castOff(); F.msgs = [];
    if (hull && hull !== G.p.hull) { G.p.hull = hull; fitHull(hull); syncP(); }
    return G.p;
  },
  // strafe and forward engines on, which leaves an Ironside 4 bays
  engines(p) { p.side = true; p.retro = true; },
  snap() {
    const p = G.p, st = pstats(), roles = {};
    for (const c of p.crew) roles[c.role] = (roles[c.role] || 0) + 1;
    return {
      hull: p.hull, lv: Object.assign({}, p.lv), side: !!p.side, retro: !!p.retro, weapons: p.weapons.slice(), mods: p.mods.slice().sort(),
      mag: Object.assign({}, p.mag), msel: p.msel, craft: p.craft, wards: p.wards, huds: (p.huds || []).slice().sort(), hudOff: Object.assign({}, p.hudOff || {}),
      roles, hands: p.hands, pay: p.crew.reduce((a, c) => a + ROLES[c.role].wage, 0) + p.hands * ROLES.hand.wage,
      cargo: Object.assign({}, p.cargo), credits: p.credits, armor: p.armor, shield: p.shield, energy: p.energy, shOff: !!p.shOff,
      maxArmor: st.maxArmor, maxShield: st.maxShield, energyMax: st.energyMax, hold: st.cargo, berths: st.berths,
      pods: p.pods, quarters: p.quarters, cryo: p.cryo, gatekits: (p.gatekits || []).length, residents: residents(p).reduce((a, r) => a + r.n, 0), marines: marines(p),
      empty: folk(p).filter(f => !f.sp).length, drones: dronesAboard(p), out: F.ents.filter(e => e.escort && !e.gone).length
    };
  }
};`);
g.run('V.first()');
// Runs the code in a ship of this hull that the scene fn (its source runs in the game) has set up; the ship as it stood
// before the code is "before", and as the code left it, the rest, with the reply's "text".
function restock(code, { hull, setup, arg } = {}) {
  return g.play((code, hull, setup, arg) => {
    const p = V.begin(hull);
    if (setup) (0, eval)('(' + setup + ')')(p, arg);
    const before = V.snap(), reply = runCheat(code);
    return Object.assign({ ok: reply.ok, text: reply.text, before }, V.snap());
  }, code, hull || null, setup ? String(setup) : null, arg === undefined ? null : arg);
}
const WEAPON = { P: 'plasma', I: 'ion', D: 'driver', S: 'seeker' };

test('Entered for the hull she already flies, whether the code or a shipyard gave it to her, "warship" repairs and restocks that ship and takes out nothing fitted to it; for any other hull she gets a new ship, and of all that was fitted to the old one only her HUDs come with her', () => {
  // a Kestrel from a shipyard, which the code never touched: restocked, with her Pulse Laser and her pod
  const kestrel = restock('warship kestrel', { hull: 'kestrel', setup: p => { p.weapons = ['pulse']; p.pods = 1; p.armor = 1; } });
  assert.equal(kestrel.ok, true); assert.equal(kestrel.hull, 'kestrel');
  assert.deepEqual(kestrel.weapons, ['pulse', 'plasma', 'ion'], 'the Pulse Laser stays, and the free hardpoints are armed');
  assert.equal(kestrel.pods, 1, 'the pod is not replaced');
  assert.equal(kestrel.armor, kestrel.maxArmor, 'the hull is repaired');
  // the plain code, for the Ironside she flies: whatever she fitted stays
  const iron = restock('warship', { hull: 'ironside', setup: p => { p.weapons = ['mining', 'mining', 'mining', 'mining', 'mining']; p.mods = ['lab']; p.pods = 2; } });
  assert.deepEqual(iron.weapons, ['mining', 'mining', 'mining', 'mining', 'mining']); assert.ok(iron.mods.includes('lab')); assert.equal(iron.pods, 2);
  // the hull named in so many words, as well as by the plain code
  assert.deepEqual(restock('warship ironside', { hull: 'ironside', setup: p => { p.mods = ['lab']; } }).mods.includes('lab'), true);
  // another hull is a new ship, with none of the old one's pods, quarters, cryobeds, weapons, or modules; her Mining HUD comes along
  const concord = restock('warship concord', { hull: 'ironside', setup: p => { p.pods = 3; p.quarters = 2; p.cryo = 2; p.mods = ['lab']; p.weapons = ['mining']; p.huds = ['mining']; } });
  assert.equal(concord.hull, 'concord');
  assert.deepEqual([concord.pods, concord.quarters, concord.cryo], [0, 0, 0], 'no pods, quarters, or cryobeds');
  assert.ok(!concord.mods.includes('lab')); assert.ok(!concord.weapons.includes('mining')); assert.deepEqual(concord.huds, ['mining', 'tactical']);
  // the plain code from a Concord is a new Ironside
  const fresh = restock('warship', { hull: 'concord', setup: p => { p.pods = 3; p.quarters = 2; p.cryo = 2; p.weapons = ['mining']; } });
  assert.equal(fresh.hull, 'ironside'); assert.deepEqual([fresh.pods, fresh.quarters, fresh.cryo], [0, 0, 0]); assert.ok(!fresh.weapons.includes('mining'));
});

test('A restocked ship keeps every cargo pod, crew quarters, and Cryobed Module: an Ironside Cruiser with 4, 2, and 7 of them still has a hold of 430 and 44 berths', () => {
  const r = restock('warship', { hull: 'ironside', setup: p => { p.pods = 4; p.quarters = 2; p.cryo = 7; p.mods = ['lab']; } });
  assert.deepEqual([r.before.pods, r.before.quarters, r.before.cryo], [4, 2, 7]);
  assert.deepEqual([r.pods, r.quarters, r.cryo], [4, 2, 7]);
  assert.deepEqual([r.before.hold, r.before.berths], [430, 44], 'as she stood');
  assert.deepEqual([r.hold, r.berths], [430, 44], 'and as she stands');
});

test('Her weapons, facilities, and modules stay, with the residents, marines, and drones aboard, and so do her HUDs and the gates in her cradle', () => {
  // facilities and modules, the people who live in them, and the drones
  const a = restock('warship', { hull: 'ironside', setup: p => {
    p.side = true; p.retro = true; p.weapons = ['mining', 'seeker', 'pulse', 'ion', 'driver']; p.huds = ['mining'];
    p.mods = ['lab', 'habitat', 'barracks', 'drones']; p.folk = [{ k: 'habitat', sp: 'human' }, { k: 'barracks', sp: 'human' }]; p.drones = 3;
  } });
  assert.deepEqual(a.weapons, ['mining', 'seeker', 'pulse', 'ion', 'driver'], 'the weapons she chose');
  assert.deepEqual(a.mods, ['barracks', 'drones', 'habitat', 'lab'], 'the facilities and modules');
  assert.equal(a.residents, 5000); assert.equal(a.marines, 100);
  assert.equal(a.drones, 3, 'the Drone factory keeps its 3 of 4');
  assert.deepEqual(a.huds, ['mining', 'tactical'], 'her Mining HUD stays beside the Tactical');
  // a Habitat with nobody in it stays empty
  const b = restock('warship', { hull: 'ironside', setup: p => {
    V.engines(p); p.mods = ['habitat', 'habitat', 'barracks', 'lab']; p.folk = [{ k: 'habitat', sp: 'human' }, { k: 'habitat', sp: null }, { k: 'barracks', sp: 'human' }];
  } });
  assert.equal(b.residents, 5000); assert.equal(b.empty, 1, 'the empty Habitat is empty still'); assert.equal(b.marines, 100);
  // a small gate in a Concord's cradle
  const c = restock('warship concord', { hull: 'concord', setup: p => { p.gatekits = [{ kit: 'small', from: G.sys, d: 0 }]; } });
  assert.equal(c.gatekits, 1, 'the gate is still in the cradle');
});

test('A free hardpoint gets the first weapon of the full set that she lacks, in the order Plasma Lance, Ion Scrambler, Mass Driver, and Seeker Missiles', () => {
  const w = (weapons, hull = 'ironside') => restock('warship ' + hull, { hull, setup: (p, ws) => { p.weapons = ws; }, arg: weapons }).weapons;
  assert.deepEqual(w(['plasma', 'driver', 'seeker', 'plasma']), ['plasma', 'driver', 'seeker', 'plasma', 'ion'], 'the Ion Scrambler, the one she lacks');
  assert.deepEqual(w(['pulse']), ['pulse', ...[...'PIDS'].map(c => WEAPON[c])], 'one weapon on an Ironside: the four, in order');
  assert.deepEqual(w(['plasma', 'ion', 'driver', 'seeker']), ['plasma', 'ion', 'driver', 'seeker', 'plasma'], 'an Ironside\'s full set has a second Plasma Lance');
  assert.deepEqual(w(['pulse', 'plasma', 'mining', 'ion', 'seeker']), ['pulse', 'plasma', 'mining', 'ion', 'seeker'], 'full hardpoints get nothing');
  assert.deepEqual(w(['pulse', 'pulse', 'pulse', 'pulse'], 'lancer'), ['pulse', 'pulse', 'pulse', 'pulse'], 'a full Lancer gets nothing');
});

test('A free bay gets, in this order, whichever she lacks: strafe engines and a forward engine (which take a bay each on a capital ship, and none on any other), a flak turret, and a galley, and then more flak turrets; with no bay free, nothing is added', () => {
  const iron = setup => restock('warship', { hull: 'ironside', setup });
  // one bay free, both engines missing: the strafe engines take it
  const one = iron(p => { p.side = false; p.retro = false; p.mods = ['lab', 'medbay', 'tractor', 'refinery', 'env1']; });
  assert.equal(one.side, true); assert.equal(one.retro, false); assert.deepEqual(one.mods, ['env1', 'lab', 'medbay', 'refinery', 'tractor']);
  // every bay full, and no engines: nothing is added
  const none = iron(p => { p.side = false; p.retro = false; p.mods = ['lab', 'medbay', 'tractor', 'refinery', 'env1', 'env2']; });
  assert.equal(none.side, false); assert.equal(none.retro, false); assert.deepEqual(none.mods, ['env1', 'env2', 'lab', 'medbay', 'refinery', 'tractor']);
  // empty bays: the engines, a flak turret, a galley, and more flak turrets
  const empty = iron(p => { p.side = false; p.retro = false; p.mods = []; });
  assert.equal(empty.side, true); assert.equal(empty.retro, true); assert.deepEqual(empty.mods, ['flak', 'flak', 'flak', 'galley']);
  // a galley and a flak turret already: more flak turrets, and no second galley
  assert.deepEqual(iron(p => { V.engines(p); p.mods = ['galley', 'flak']; }).mods, ['flak', 'flak', 'flak', 'galley']);
  // on a Lancer the engines take no bay: both come back, and the 2 bays go to the flak turret and the galley
  const lab = restock('warship lancer', { hull: 'lancer', setup: p => { p.side = false; p.retro = false; p.mods = ['lab']; } });
  assert.equal(lab.side, true); assert.equal(lab.retro, true); assert.deepEqual(lab.mods, ['flak', 'lab']);
  assert.deepEqual(restock('warship lancer', { hull: 'lancer', setup: p => { p.mods = ['flak']; } }).mods, ['flak', 'galley']);
});

test('The missiles aboard stay, and the magazine is filled up with guided ones: conventional up to their share, then nuclear, and then antimatter, while there is room. The kind she had chosen to fire stays chosen while she has any', () => {
  const mag = (mag, msel) => restock('warship', { hull: 'ironside', setup: (p, a) => { p.mag = a.mag; p.msel = a.msel; p.magSize = 'heavy'; }, arg: { mag, msel } });
  const a = mag({ 'conv-u': 5, 'conv-g': 3 }, 'conv-u');
  assert.deepEqual(a.mag, { 'conv-u': 5, 'conv-g': 16, 'nuke-g': 8, 'anti-g': 3 }); assert.equal(a.msel, 'conv-u', 'the unguided missile she chose');
  const nuke = mag({ 'nuke-g': 20 }, 'nuke-g');
  assert.deepEqual(nuke.mag, { 'nuke-g': 20, 'conv-g': 12 }); assert.equal(nuke.msel, 'nuke-g', 'nuclear stays chosen');
  const gone = mag({ 'conv-g': 2 }, 'nuke-u');
  assert.deepEqual(gone.mag, { 'conv-g': 16, 'nuke-g': 8, 'anti-g': 8 }); assert.equal(gone.msel, 'conv-g', 'a kind not aboard falls back to guided conventional');
  assert.equal(mag({ 'conv-g': 2 }, 'nuke-g').msel, 'nuke-g', 'a kind spent to the last and brought back by the restock stays chosen');
  const full = mag({ 'conv-u': 20, 'nuke-u': 12 }, 'nuke-u');
  assert.deepEqual(full.mag, { 'conv-u': 20, 'nuke-u': 12 }, 'a full magazine is left alone'); assert.equal(full.msel, 'nuke-u');
});

test('The crew is topped up while berths are free, those of her crew quarters counted, and food staples to 200 crates or half the hold, with her pods and cryobeds counted', () => {
  const gunners = r => r.roles.gunner || 0;
  // a Lancer's 3 berths, and 2 more in one crew quarters: the deckhand and 4 gunners
  const quarters = restock('warship lancer', { hull: 'lancer', setup: p => { p.quarters = 1; } });
  assert.equal(quarters.berths, 5); assert.equal(gunners(quarters), 4); assert.equal(quarters.hands, 1);
  assert.equal(gunners(restock('warship lancer', { hull: 'lancer' })), 2, 'without the quarters, only 2');
  // food: half of a Lancer's 30 with 2 pods, in an empty hold
  assert.equal(restock('warship lancer', { hull: 'lancer', setup: p => { p.pods = 2; p.cargo = {}; } }).cargo.food, 25, 'half of 50');
  // cryobeds past the fifth take hold: a Lancer's 30 less 5, and an Atlas's 220 less 10
  assert.equal(restock('warship lancer', { hull: 'lancer', setup: p => { p.cryo = 6; p.cargo = {}; } }).cargo.food, 12, 'half of 25, rounded down');
  assert.equal(restock('warship atlas', { hull: 'atlas', setup: p => { p.cryo = 7; p.cargo = {}; } }).cargo.food, 105, 'half of 210');
  // and 200 crates, where the hold is bigger
  assert.equal(restock('warship', { hull: 'ironside', setup: p => { p.pods = 4; p.cryo = 7; p.cargo = {}; } }).cargo.food, 200);
});

test('The rest is put right as it was before: all 5 systems at Mk 5, hull, shields, and power full, every escort sound and in the hangar, 3 transit wards, the Tactical HUD on, and at least 100,000 credits', () => {
  const r = g.play(() => {
    const p = V.begin('ironside'); p.credits = 40; p.craft = 2; launchEscorts();
    const es = F.ents.filter(e => e.escort); es[0].armor = 1; es[1].gone = true; p.craft = 1; // one damaged, and one lost
    p.lv = { armor: 1, shield: 2, reactor: 0, engine: 3, sensor: 4 }; p.wards = 0; p.huds = []; p.hudOff = { tactical: true };
    p.armor = 1; p.shield = 0; p.energy = 5; p.shOff = true;
    runCheat('warship'); return V.snap();
  });
  assert.deepEqual(r.lv, { armor: 5, shield: 5, reactor: 5, engine: 5, sensor: 5 });
  assert.equal(r.armor, r.maxArmor, 'hull'); assert.equal(r.shield, r.maxShield, 'shields'); assert.equal(r.energy, r.energyMax, 'power'); assert.equal(r.shOff, false);
  assert.equal(r.craft, 2, 'both escorts in the hangar'); assert.equal(r.out, 0, 'none left flying');
  assert.equal(r.wards, 3); assert.deepEqual(r.huds, ['tactical']); assert.ok(!r.hudOff.tactical);
  assert.equal(r.credits, 100000);
});

test('The reply to a restock says so: "Your Ironside Cruiser is repaired and restocked, and nothing fitted was taken out: 5 weapons, 32 missiles, 2 escorts, 3 transit wards, and a crew of 14 paid 204 credits a day."', () => {
  const iron = restock('warship', { hull: 'ironside', setup: p => { p.mag = { 'conv-u': 5, 'conv-g': 3 }; p.magSize = 'heavy'; } });
  assert.equal(iron.ok, true);
  assert.equal(iron.text, 'Your Ironside Cruiser is repaired and restocked, and nothing fitted was taken out: 5 weapons, 32 missiles, 2 escorts, 3 transit wards, and a crew of 14 paid 204 credits a day.');
  const skiff = restock('warship skiff', { hull: 'skiff' });
  assert.equal(skiff.text, 'Your Wren Skiff is repaired and restocked, and nothing fitted was taken out: 1 weapon, 4 missiles, 3 transit wards, and a crew of 3 paid 33 credits a day.');
});

test('A restock entered twice changes nothing the second time', () => {
  const r = g.play(() => {
    V.begin('ironside'); G.p.pods = 4; G.p.quarters = 2; G.p.cryo = 7; G.p.weapons = ['pulse']; G.p.mods = ['lab'];
    const first = runCheat('warship'), a = V.snap(), second = runCheat('warship');
    return { a, b: V.snap(), t1: first.text, t2: second.text };
  });
  assert.deepEqual(r.b, r.a); assert.equal(r.t2, r.t1);
});
