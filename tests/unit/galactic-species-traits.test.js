'use strict';
// What a people's traits do, one rule at a time (tests/stories/galactic-species.feature, rules 15 to
// 23): standing is held with a civilisation, the five etiquettes, rent and marines, reefs in the
// clouds, closed ports, a captain at a port of her own species, and the hulls each people's
// shipyards sell and its traders fly. Each test is named for its rule and loads only the part of
// the game its rule lives in, with no page. The roster and the sectors are
// tests/unit/galactic-species.test.js; the save key is tests/unit/gui-galactic-saves.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');
const { flight, rule: ruleIn } = require('../rules');
const { GATE_KIT } = require('../gate-kit');

const MAJOR = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'kiriit', 'hyrrha', 'burrin',
  'gorrum', 'sulaan', 'pirrik', 'chelth', 'tasseth', 'nereth', 'skeer', 'baruun', 'ilsaru', 'dvae', 'tirrim', 'lhum', 'ulvaar'];
const GALACTIC = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth'];
// the five etiquettes, and who keeps each
const ETIQ = { speed: ['vashti', 'pirrik'], weapons: ['kesh', 'ossrek'], scan: ['oru', 'nereth'], hail: ['thalm', 'kiriit'], proximity: ['quiet', 'enneth'] };
const f = flight(), rule = ruleIn(f);

// A civilisation of one species, made up for the test.
const MAKE = `const civ = (id, sp) => regOrg({ id, kind: 'empire', name: 'Test ' + id, sp, law: 'N', moral: 'N', reach: 10, x: 0, y: 0, z: 0, cap: U.start, size: 'empire', color: '#888888', desc: '' });`;

f.run(MAKE); f.run(GATE_KIT);

test('The captain\'s own civilisation starts at a standing of 10, a civilisation of a people with Closed ports at −10 with a captain of another species, and every other at 0', () => {
  const g = part('society');
  const r = g.run(`(() => { ${MAKE}
    const out = {};
    genUniverse(21); const idOf = x => x && x.id || x;
    out.human = { own: repDefault(idOf(U.homeCiv)), others: U.pinned.filter(o => o.kind === 'empire' && o.id !== idOf(U.homeCiv)).map(o => [o.sp, repDefault(o.id)]),
      made: Object.fromEntries(MAJOR.map(sp => [sp, repDefault(civ('T:' + sp, sp).id)])) };
    genUniverse({ seed: 21, species: 'quiet' });
    out.quiet = { own: repDefault(idOf(U.homeCiv)), made: Object.fromEntries(MAJOR.map(sp => [sp, repDefault(civ('T:' + sp, sp).id)])) };
    return out; })()`);
  assert.equal(r.human.own, 10);
  for (const [sp, v] of r.human.others) assert.equal(v, sp === 'quiet' ? -10 : 0, `a ${sp} civilisation round the start`);
  for (const sp of MAJOR) assert.equal(r.human.made[sp], sp === 'quiet' ? -10 : 0, `a ${sp} civilisation, with a Human captain`);
  // and a galaxy does found such a civilisation: the Quiet are a major species like any other
  const closed = part('society').run(`(() => { const found = [];
    for (let seed = 1; seed <= 40; seed++) { genUniverse({ seed, stars: 1e4 });
      for (const id of region(U.start, 9, 1500)) SYS(id);
      const all = new Map(); for (const o of U.pinned) if (o.kind === 'empire') all.set(o.id, o);
      for (const e of U.emp.values()) if (e) all.set(e.id, e);
      for (const o of all.values()) if (SP[o.sp].nodock) found.push({ seed, sp: o.sp, rep: repDefault(o.id) }); }
    return found; })()`);
  assert.ok(closed.length > 0, 'in 40 galaxies of 10 thousand stars, none founds a civilisation of a people with Closed ports');
  for (const c of closed) assert.equal(c.rep, -10, `galaxy ${c.seed}: a ${c.sp} civilisation starts at ${c.rep}`);
  assert.equal(r.quiet.own, 10, 'a Quiet captain thinks as well of her own civilisation');
  for (const sp of MAJOR) assert.equal(r.quiet.made[sp], 0, `a ${sp} civilisation, with a Quiet captain: the Closed ports are for others`);
});

rule('A kill or a slip of etiquette changes standing with the civilisation whose ship it was, and with no other civilisation of the same species', () => {
  const r = f.play(() => {
    civ('T:a', 'burrin'); civ('T:b', 'burrin'); civ('T:c', 'pirrik'); civ('T:d', 'pirrik');
    const out = {};
    // a kill: a trader of the first Burrin civilisation, already hostile so that no shot is the first
    let rep0 = KIT.standings(); const t = KIT.ship({ fac: 'burrin', org: 'T:a', armor: 1, hostP: true });
    damage(t, 5, { sm: 1, am: 1 }, P); out.kill = { dead: t.dead, moved: KIT.moved(rep0) };
    // a slip of etiquette: racing past a Pirrik ship of the third, which are Speed-shy; the translator never helps
    KIT.fresh(); R.f = () => 0.999;
    rep0 = KIT.standings(); const e = KIT.ship({ fac: 'pirrik', org: 'T:c', x: P.x + 400, hostP: false }); P.vx = 300; P.vy = 0;
    etiquette(); out.slip = { hostile: e.hostP, moved: KIT.moved(rep0) };
    return out;
  });
  assert.equal(r.kill.dead, true);
  assert.deepEqual(Object.keys(r.kill.moved), ['T:a'], 'only the civilisation whose ship it was');
  assert.ok(r.kill.moved['T:a'] < 0);
  assert.equal(r.slip.hostile, true);
  assert.deepEqual(Object.keys(r.slip.moved), ['T:c'], 'only the civilisation whose ship it was, and not the other Pirrik one');
  assert.ok(r.slip.moved['T:c'] < 0);
});

rule('A people with an etiquette trait takes offence at its one slip, a Hail-first or Perimeter people at once only in open space and from a captain who is no friend of theirs, and a people with none takes offence at none of the 5', () => {
  const r = f.play(MAJOR => {
    const out = [];
    // each slip has its own distance, so that no other etiquette is stirred by it
    const slips = {
      speed: e => { e.x = P.x + 400; P.vx = 300; P.vy = 0; },
      weapons: e => { e.x = P.x + 700; F.firedT = F.t; },
      hail: e => { e.x = P.x + 350; },
      proximity: e => { e.x = P.x + 200; e.hailed = true; },
      scan: e => { e.x = P.x + 600; F.target = e; scanStart(); }
    };
    for (const sp of MAJOR) {
      civ('T:' + sp, sp);
      for (const slip of Object.keys(slips)) {
        KIT.fresh(); GATE.open(); R.f = () => 0.999; // open space, past her first 10 seconds in the system; no translator's luck either way
        const e = KIT.ship({ fac: sp, org: 'T:' + sp, hostP: false });
        slips[slip](e); etiquette();
        out.push({ sp, slip, offended: !!(e.hostP || e.warned) });
      }
    }
    return out;
  }, MAJOR);
  assert.equal(r.length, 26 * 5);
  for (const o of r) {
    const owns = ETIQ[o.slip].includes(o.sp);
    assert.equal(o.offended, owns, owns ? `the ${o.sp} take offence at a ${o.slip} slip` : `the ${o.sp} take no offence at a ${o.slip} slip`);
  }
});

rule('Residents pay rent by their people\'s custom, 15 to 30 cr per thousand a day (Humans 20, Kesh 30, Vashti 15, Oru 15, Freeholders 25), and a Post-scarcity people pay 0 and serve as marines for free', () => {
  const r = f.play(MAJOR => {
    const rent = Object.fromEntries(MAJOR.concat(['free']).map(sp => [sp, rentOf(sp)]));
    const post = MAJOR.filter(sp => SP[sp].traits.some(t => TRAITS[t].postScarcity));
    const rentFor = sp => { G.p.mods = ['habitat']; G.p.folk = [{ k: 'habitat', sp }]; return rentDue(G.p) / (FAC.habitat.people / 1000); };
    const payFor = sp => { G.p.mods = ['barracks']; G.p.folk = [{ k: 'barracks', sp }]; return marinePay(G.p); };
    return { rent, post, due: Object.fromEntries(['human', 'kesh', 'thalm', 'oru'].map(sp => [sp, rentFor(sp)])),
      pay: Object.fromEntries(['human', 'thalm', 'tasseth'].map(sp => [sp, payFor(sp)])), wage: FAC.barracks.people * MARINE_PAY };
  }, MAJOR);
  assert.deepEqual([r.rent.human, r.rent.kesh, r.rent.vashti, r.rent.oru, r.rent.free], [20, 30, 15, 15, 25]);
  assert.deepEqual(r.post, ['thalm', 'tasseth'], 'the Post-scarcity peoples');
  for (const sp of MAJOR) assert.ok(r.post.includes(sp) ? r.rent[sp] === 0 : r.rent[sp] >= 15 && r.rent[sp] <= 30, `${sp} pays ${r.rent[sp]}`);
  assert.deepEqual(r.due, { human: 20, kesh: 30, thalm: 0, oru: 15 }, 'rent per thousand residents aboard');
  assert.deepEqual(r.pay, { human: r.wage, thalm: 0, tasseth: 0 }, 'marines draw pay, but a Post-scarcity people serve for free');
});

test('A Cloud-dwelling people builds its own settlements as reefs in gas giants and ice giants', () => {
  const g = part('system');
  const r = g.run(`(() => { genUniverse(21);
    const cloud = MAJOR.filter(sp => SP[sp].traits.some(t => TRAITS[t].reef)), seen = [];
    const look = id => { for (const l of SYS(id).locs) if (l.settle && cloud.includes(l.sp)) seen.push({ sp: l.sp, at: id, stype: l.stype, kind: l.kind }); };
    for (const sp of cloud) look(U.homeworld[sp].id);
    for (const id of region(U.start, 8, 1500)) look(id);
    return { cloud, seen, derived: cloud.every(sp => SP[sp].reef === true) }; })()`);
  assert.deepEqual(r.cloud, ['oru', 'sulaan']);
  assert.ok(r.derived, 'the trait marks them as reef builders');
  for (const sp of r.cloud) assert.ok(r.seen.some(s => s.sp === sp), `no ${sp} settlement found`);
  for (const s of r.seen) { assert.equal(s.stype, 'reef', `${s.sp} in ${s.at}`); assert.ok(['gas', 'icegiant'].includes(s.kind), `${s.sp} reef in ${s.at} is on a ${s.kind} world`); }
});

test('A people with Closed ports lets only a captain of its own species dock', () => {
  const g = part('port');
  const at = species => g.run(`(() => { beginCareer({ seed: 21, species: ${JSON.stringify(species)} }); PORT.castOff();
    const ports = SYS(U.homeworld.quiet.id).locs.filter(l => l.settle && l.sp === 'quiet');
    return { closed: MAJOR.filter(sp => SP[sp].traits.some(t => TRAITS[t].closed)), n: ports.length, docks: ports.map(l => l.dock),
      berthed: ports.map(l => { const ok = PORT.berth(l); const mode = G.mode; PORT.castOff(); return [ok, mode]; }) }; })()`);
  const other = at('human'), own = at('quiet');
  assert.deepEqual(other.closed, ['quiet']);
  assert.ok(other.n >= 1 && own.n >= 1, 'the Quiet have ports at their homeworld');
  assert.ok(other.docks.every(d => d === false), 'nobody else docks');
  assert.ok(other.berthed.every(([ok, mode]) => ok === false && mode === 'fly'), 'the berth is refused');
  assert.ok(own.docks.every(d => d === true), 'a Quiet captain may dock');
  assert.ok(own.berthed.every(([ok, mode]) => ok === true && mode === 'dock'), 'and is given a berth');
});

test('A captain is never held to a cargo tether at a port of her own species', () => {
  const g = part('port');
  for (const species of ['thalm', 'gorrum', 'hyrrha']) {
    const r = g.run(`(() => { beginCareer({ seed: 21, species: ${JSON.stringify(species)} }); PORT.castOff();
      // a port of her own people where no quarters suit a shirt-sleeve crew: the halls and every people living there are past its tolerance
      const suits = x => whoLives(x).rows.some(r => (r.builders ? x.hazard : SP[r.sp].hab) <= P.st.env);
      // (the homeworld's ports first, and then the systems round the start: Humans or another mild people may live at a homeworld's ports)
      let l = null; for (const id of [U.homeworld[${JSON.stringify(species)}].id].concat(region(U.start, 9, 1500))) { l = SYS(id).locs.find(x => x.settle && x.dock && x.sp === ${JSON.stringify(species)} && x.hazard > P.st.env && !suits(x)); if (l) break; }
      if (!l) return null;
      const out = { hazard: l.hazard, env: P.st.env }; PORT.berth(l); out.own = PORT.tether; PORT.castOff();
      G.p.sp = 'human'; PORT.berth(l); out.human = PORT.tether; return out; })()`);
    assert.ok(r, `${species}: a port of their own where no quarters suit a shirt-sleeve crew`);
    assert.ok(r.hazard > r.env);
    assert.equal(r.own, false, `a ${species} captain at a ${species} port`);
    assert.equal(r.human, true, `a Human captain at the same port: the hazard is still measured from a shirt-sleeve crew`);
  }
});

test('Every major species\' shipyards sell at least 1 builder\'s hulls: Kesh Brood-foundry among the Kesh, Lattice Works among the Vashti, Lumen Drift Co. among the Oru, Tide-choir Wrights among the Thalm, Halvorsen Yards and Meridian Heavy Industries among Humans, and Halvorsen Yards and the Cartographers\' Guild among the other 21', () => {
  const g = part('port');
  const r = g.run(`(() => { genUniverse(21); regOrg({ id: 'T:yard', kind: 'govt', name: 'Test yard', sp: 'free', law: 'N', moral: 'N', color: '#888', size: 'local', desc: '' });
    const sold = sp => hullsForSale({ sp, stype: 'station', owner: 'T:yard', sys: U.start });
    const bySp = Object.fromEntries(MAJOR.map(sp => [sp, [...new Set(sold(sp).map(h => h.corp))].sort()]));
    const every = new Set(); for (const sp of MAJOR.concat(['free'])) for (const h of sold(sp)) every.add(h.id);
    return { bySp, every: [...every].sort(), hulls: HULLS.map(h => h.id) }; })()`);
  const want = { kesh: ['brood'], vashti: ['lattice'], oru: ['lumen'], thalm: ['tide'], human: ['halvorsen', 'meridian'] };
  for (const sp of MAJOR) assert.deepEqual(r.bySp[sp], want[sp] || ['guild', 'halvorsen'], sp);
  assert.equal(MAJOR.filter(sp => !want[sp]).length, 21);
  // no ship disappeared, and none was added: the game's fifteen hulls, and every one but the capitals is for sale somewhere
  assert.deepEqual(r.hulls.slice().sort(), ['atlas', 'concord', 'corsair', 'drifter', 'ironside', 'kestrel', 'lancer', 'pathfinder', 'pelican', 'rambeak', 'sclerite', 'skiff', 'tidecaller', 'tug', 'worldship']);
  assert.deepEqual(r.every, ['atlas', 'corsair', 'drifter', 'kestrel', 'lancer', 'pathfinder', 'pelican', 'rambeak', 'sclerite', 'skiff', 'tidecaller', 'tug']);
});

test('A people\'s traders and patrols fly hulls its own shipyards sell, except the Quiet, who keep their own', () => {
  const g = part('port');
  const r = g.run(`(() => { genUniverse(21); regOrg({ id: 'T:yard', kind: 'govt', name: 'Test yard', sp: 'free', law: 'N', moral: 'N', color: '#888', size: 'local', desc: '' });
    const out = {};
    for (const sp of MAJOR.filter(k => k !== 'quiet')) {
      const sold = hullsForSale({ sp, stype: 'station', owner: 'T:yard', sys: U.start }).map(h => h.id), flown = new Set();
      for (const role of ['trader', 'patrol']) for (let i = 0; i < 40; i++) flown.add(npcHull(sp, role).id);
      out[sp] = { sold, flown: [...flown].sort(), strays: [...flown].filter(id => !sold.includes(id)) };
    }
    const quiet = [npcHull('quiet', 'trader'), npcHull('quiet', 'patrol')];
    return { out, quietOwn: quiet.every(h => h === NPCH.quiet) }; })()`);
  for (const [sp, o] of Object.entries(r.out)) assert.deepEqual(o.strays, [], `the ${sp} fly ${o.flown.join(', ')}, but their yards sell ${o.sold.join(', ')}`);
  assert.equal(r.quietOwn, true, 'the Quiet fly their own hull');
});
