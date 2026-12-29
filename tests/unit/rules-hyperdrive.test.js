'use strict';
// The hyperdrive and the hangar, one rule at a time (js/flight/hyperdrive.js): from choosing a
// target, through the spool, to the crossing, and the escorts a capital ship flies. Each test is
// named for its rule, as tests/stories/rules-one-at-a-time.feature lists them, and plays it
// directly: a ship in open space, with the folders up to js/flight loaded and no page.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn, close } = require('../rules');
const g = flight(), rule = ruleIn(g);

// In the game: a capital ship with a neighbouring system as its hyperdrive target, its bows
// this many radians off the way there. FAR is that system, and WAY the heading to it.
g.run(`let FAR = null, WAY = 0;
  function aimed(hull, off = 0) {
    KIT.fresh(); KIT.hull(hull);
    FAR = region(G.sys, 2).find(id => id !== G.sys);
    const a = stub(G.sys), b = stub(FAR); WAY = Math.atan2(b.y - a.y, b.x - a.x);
    G.hyper = FAR; P.a = WAY + off;
  }
  // runs the spool to its end, a two-hundredth of a second at a time; returns how long it took
  function spoolOut(each) { const dt = 1 / 200; let t = 0; while (F.spool && t < 5) { spoolTick(dt); t += dt; if (each) each(t); } return t; }`);
const DT = 1 / 200;

rule('A hyperdrive target can be any system but the one the ship is in, and a ship that is no capital ship is told it has no hyperdrive', () => {
  const r = g.play(() => {
    const far = region(G.sys, 2).find(id => id !== G.sys), out = { far, name: SYS(far).name, ly: dist3(stub(G.sys), stub(far)).toFixed(1), days: hyperDays(G.sys, far) };
    hyperTarget(far); out.skiff = [G.hyper, KIT.said()];
    G.hyper = null; KIT.hull('ironside'); G.p.cargo = { food: 99999 }; F.msgs = []; // food enough for the jump, so the galley has nothing to warn of
    hyperTarget(G.sys); out.here = [G.hyper, KIT.said()];
    hyperTarget(far); out.cruiser = [G.hyper, KIT.said()];
    return out;
  });
  assert.deepEqual(r.skiff, [r.far, [`Target set: ${r.name}. Only capital ships have a hyperdrive.`]]);
  assert.deepEqual(r.here, [null, []], 'the system the ship is in is no target');
  assert.deepEqual(r.cruiser, [r.far, [`Hyperdrive target: ${r.name}, ${r.ly} ly, ${r.days} days. Away from the gates, press [J] to jump.`]]);
});

rule('The hyperdrive starts only on a capital ship with a target, and not while it spools, during a crossing, or after the ship is lost', () => {
  const r = g.play(() => {
    const far = region(G.sys, 2).find(id => id !== G.sys), out = {};
    G.hyper = far; out.skiff = [startHyper(), F.spool == null]; out.said = KIT.said();
    KIT.hull('ironside');
    G.hyper = null; out.noTarget = startHyper();
    G.hyper = G.sys; out.here = [startHyper(), G.hyper];
    G.hyper = far;
    F.dead = true; out.lost = startHyper(); F.dead = false;
    F.transit = { t: 0 }; out.crossing = startHyper(); F.transit = null;
    out.unspooled = F.spool == null;
    out.starts = startHyper(); out.spooling = !!F.spool; out.again = startHyper();
    return out;
  });
  assert.deepEqual(r.skiff, [false, true]);
  assert.ok(r.said.includes('Only capital ships have a hyperdrive. Your Wren Skiff can only use the gates.'), r.said.join(' / '));
  assert.equal(r.noTarget, false); assert.deepEqual(r.here, [false, null]);
  assert.equal(r.lost, false); assert.equal(r.crossing, false); assert.equal(r.unspooled, true, 'none of those began a spool');
  assert.deepEqual([r.starts, r.spooling, r.again], [true, true, false]);
});

rule('Starting the hyperdrive drops the shields to nothing, switches the autopilot off, lets go of the helm, and calls the escorts home', () => {
  const r = g.play(() => {
    aimed('ironside');
    const escort = KIT.ship({ escort: true, org: 'escort', role: 'escort' }), raider = KIT.raider({ x: P.x - 800 });
    const full = P.shield; F.auto = true; INPUT.k = { KeyW: true, Space: true }; INPUT.mdown = true;
    const started = startHyper();
    return { started, full, shield: P.shield, kept: F.spool.shield, auto: F.auto, keys: Object.keys(INPUT.k), fire: INPUT.mdown, home: escort.recall === true, raider: !!raider.recall,
      to: F.spool.to === FAR, facing: F.spool.ang === WAY, said: KIT.said() };
  });
  assert.equal(r.started, true); assert.equal(r.full, 700, 'an Ironside\'s shields, full');
  assert.deepEqual([r.shield, r.kept, r.auto, r.keys, r.fire, r.home, r.raider], [0, 700, false, [], false, true, false]);
  assert.deepEqual([r.to, r.facing], [true, true]);
  assert.ok(r.said.some(t => /^Hyperdrive spooling: \d+ seconds\. Shields down, helm locked\.$/.test(t)), r.said.join(' / '));
});

rule('The spool takes 2 seconds, with the shields held at nothing and the engines idle', () => {
  const r = g.play(() => {
    aimed('ironside'); P.vx = 12; P.vy = -7;
    const x0 = P.x, y0 = P.y, out = { shield: 0, engines: false, early: null };
    startHyper();
    // something tries to raise the shields and light the engines before every moment of it
    const dt = 1 / 200; let t = 0;
    while (F.spool && t < 5) {
      P.shield = 40; P.thr = true; P.burn = true;
      spoolTick(dt); t += dt;
      if (F.spool) { out.shield = Math.max(out.shield, P.shield); out.engines = out.engines || P.thr || P.burn; out.early = t; }
    }
    return Object.assign(out, { took: t, crossing: !!F.transit, drift: [P.x - x0 - 12 * t, P.y - y0 + 7 * t], said: KIT.said() });
  });
  assert.ok(r.said.includes('Hyperdrive spooling: 2 seconds. Shields down, helm locked.'), r.said.join(' / '));
  assert.ok(r.took >= 2 - 1e-9 && r.took <= 2 + DT + 1e-9, `the spool took ${r.took} s`);
  assert.ok(r.early < 2, 'and not a moment less');
  assert.equal(r.shield, 0); assert.equal(r.engines, false); assert.equal(r.crossing, true);
  close(r.drift[0] + 1, 1, 'the ship coasts on as it was going'); close(r.drift[1] + 1, 1);
});

rule('The ship is brought round to face the jump within 1.8 seconds, however slowly its helm turns', () => {
  // an about-face: the jump lies dead astern
  const about = hull => g.play(hull => {
    aimed(hull, Math.PI); startHyper();
    let faced = null; const helm = P.st.turn;
    const took = spoolOut(t => { if (faced == null && F.spool && Math.abs(angNorm(WAY - P.a)) < 1e-9) faced = t; });
    return { faced, took, helm, alone: Math.PI / helm };
  }, hull);
  for (const [hull, helm] of [['ironside', 0.9], ['concord', 0.65], ['worldship', 0.45]]) {
    const r = about(hull);
    assert.equal(r.helm, helm, hull); assert.ok(r.alone > 3.4, `${hull}'s own helm would take ${r.alone.toFixed(1)} s`);
    assert.ok(r.faced != null && r.faced <= 1.8 + DT + 1e-9, `${hull} faced the jump after ${r.faced} s`);
    assert.ok(r.faced > 1.7, `${hull} was swung round only as fast as it had to be: ${r.faced} s`);
  }
});

rule('Swinging round during the spool wrenches the hull: 8% of full armour for an about-face, in proportion for less, and nothing for a turn under 0.3 radians', () => {
  const turned = (hull, off) => g.play((hull, off) => {
    aimed(hull, off); const full = P.armor; startHyper(); spoolOut();
    return { full, lost: full - P.armor, jumped: !!F.transit, said: KIT.said().filter(t => /wrenched/.test(t)) };
  }, hull, off);
  const about = turned('ironside', Math.PI);
  assert.equal(about.full, 1300); close(about.lost, 104, 'an Ironside\'s about-face: 8% of 1,300');
  assert.deepEqual(about.said, ['The forced turn wrenched the hull (−104).']); assert.equal(about.jumped, true);
  close(turned('ironside', -Math.PI / 2).lost, 52, 'a quarter turn, to port: half of that');
  close(turned('ironside', 0.31).lost, 1300 * 0.08 * 0.31 / Math.PI, 'just over 0.3 radians');
  const slight = turned('ironside', 0.29);
  assert.equal(slight.lost, 0, 'just under 0.3 radians'); assert.deepEqual(slight.said, []);
  assert.equal(turned('ironside', 0).lost, 0, 'already facing the jump');
  close(turned('worldship', Math.PI).lost, 4600 * 0.08, 'a Wayfarer\'s about-face');
});

rule('A wrench that takes the armour to nothing loses the ship instead of jumping', () => {
  const r = g.play(() => {
    aimed('ironside', Math.PI); P.armor = 50; // an about-face will cost 104
    startHyper(); spoolOut();
    return { lost: F.dead, armor: P.armor, crossing: !!F.transit, spool: F.spool, said: KIT.said() };
  });
  assert.deepEqual([r.lost, r.armor, r.crossing, r.spool], [true, 0, false, null]);
  assert.ok(r.said.includes('Hull breach. Escape pods away.'), r.said.join(' / '));
  assert.ok(!r.said.some(t => /wrenched/.test(t)));
});

rule('Escorts still outside at the jump are left behind and come off the hangar\'s count', () => {
  // out: escorts still flying when the spool ends; back: escorts already taken aboard
  const jump = (out, back) => g.play((out, back) => {
    aimed('ironside');
    const craft = G.p.craft, escort = over => KIT.ship(Object.assign({ escort: true, org: 'escort', role: 'escort' }, over));
    for (let i = 0; i < out; i++) escort({ y: P.y + 300 + i * 50 });
    for (let i = 0; i < back; i++) escort({ gone: true });
    startHyper(); spoolOut();
    return { craft, left: G.p.craft, jumped: !!F.transit, said: KIT.said().filter(t => /left behind/.test(t)) };
  }, out, back);
  assert.deepEqual(jump(1, 1), { craft: 2, left: 1, jumped: true, said: ['1 escort didn\'t make it back aboard and was left behind.'] });
  assert.deepEqual(jump(2, 0), { craft: 2, left: 0, jumped: true, said: ['2 escorts didn\'t make it back aboard and were left behind.'] });
  assert.deepEqual(jump(0, 2), { craft: 2, left: 2, jumped: true, said: [] });
});

rule('The crossing takes 10 days a light-year, to the nearest day and never less than one, and the target is cleared', () => {
  const r = g.play(() => {
    aimed('ironside');
    const here = G.sys, a = stub(here), b = stub(FAR), out = { ly: dist3(a, b) };
    out.near = region(here, 3).filter(id => id !== here).map(id => [dist3(a, stub(id)), hyperDays(here, id)]);
    startHyper(); spoolOut();
    out.crossing = F.transit && { hyper: F.transit.hyper, from: F.transit.from === here, to: F.transit.to === FAR, days: F.transit.days, since: F.transit.d0 === G.day };
    out.target = G.hyper;
    // the same neighbour, if its star stood this many light-years off
    const keep = { x: b.x, y: b.y, z: b.z };
    out.stood = [0.01, 0.14, 0.16, 2.04, 2.06].map(ly => { Object.assign(b, { x: a.x + ly, y: a.y, z: a.z }); return hyperDays(here, FAR); });
    Object.assign(b, keep);
    out.back = dist3(a, b); out.nowhere = hyperDays(here, here);
    return out;
  });
  assert.ok(r.near.length > 5, `${r.near.length} systems within three jumps`);
  for (const [ly, days] of r.near) assert.equal(days, Math.max(1, Math.round(ly * 10)), `${ly} light-years`);
  assert.deepEqual(r.crossing, { hyper: true, from: true, to: true, days: Math.round(r.ly * 10), since: true });
  assert.equal(r.target, null);
  assert.deepEqual(r.stood, [1, 1, 2, 20, 21], '0.01, 0.14, 0.16, 2.04, and 2.06 light-years');
  assert.equal(r.back, r.ly); assert.equal(r.nowhere, 0, 'and no time at all to go nowhere');
});

rule('A capital ship with no escorts out launches its whole hangar when a hostile ship comes within 1,600 m, and calls them home after 6 quiet seconds', () => {
  const r = g.play(() => {
    KIT.hull('ironside');
    const escorts = () => F.ents.filter(e => e.escort), out = { craft: G.p.craft };
    const raider = KIT.raider({ x: P.x + 1601 }), peaceful = KIT.ship({ x: P.x - 300 });
    escortTick(0.25); out.far = escorts().length;
    raider.x = P.x + 1599; escortTick(0.25); out.near = escorts().length; out.said = KIT.said();
    escortTick(0.25); out.still = escorts().length; out.count = G.p.craft;
    // the raider goes; the escorts stay out for 6 s more
    F.ents = F.ents.filter(e => e !== raider);
    for (let i = 0; i < 24; i++) escortTick(0.25);
    out.at6 = escorts().map(e => !!e.recall);
    escortTick(0.25); out.after6 = escorts().map(e => !!e.recall);
    // with one escort already out, a new raider brings no more
    KIT.fresh(); KIT.hull('ironside'); KIT.ship({ escort: true, org: 'escort', role: 'escort' }); KIT.raider({ x: P.x + 900 });
    escortTick(0.25); out.oneOut = escorts().length;
    // and a ship with no hangar launches nothing
    KIT.fresh(); KIT.raider({ x: P.x + 900 }); escortTick(0.25); out.skiff = escorts().length;
    return out;
  });
  assert.equal(r.craft, 2);
  assert.equal(r.far, 0, 'a raider 1,601 m off'); assert.equal(r.near, 2, 'a raider 1,599 m off');
  assert.ok(r.said.includes('Hangar doors open: 2 kestrel escorts launched.'), r.said.join(' / '));
  assert.equal(r.still, 2); assert.equal(r.count, 2, 'escorts outside still count as the hangar\'s');
  assert.deepEqual(r.at6, [false, false], 'at 6 s'); assert.deepEqual(r.after6, [true, true], 'after 6 s');
  assert.equal(r.oneOut, 1); assert.equal(r.skiff, 0);
});

rule('An Ironside launches two Kestrel escorts, a Concord four Sclerite escorts, and a Wayfarer six Atlas gunships, the gunships with Plasma Lances and the rest with Pulse Lasers', () => {
  const launched = hull => g.play(hull => {
    KIT.fresh(); KIT.hull(hull);
    const n = launchEscorts(), es = F.ents.filter(e => e.escort), one = list => [...new Set(list)];
    return { ship: HULL[hull].name, n, names: es.map(e => e.name), hulls: one(es.map(e => e.h.name)), guns: one(es.map(e => WEAPONS[e.weapon].name)),
      whole: es.every(e => e.armor === e.h.armor && e.shield === e.h.shield), again: launchEscorts() };
  }, hull);
  const numbered = (name, n) => Array.from({ length: n }, (_, i) => `${name} ${i + 1}`);
  assert.deepEqual(launched('ironside'), { ship: 'Ironside Cruiser', n: 2, names: numbered('Kestrel escort', 2), hulls: ['Kestrel Interceptor'], guns: ['Pulse Laser'], whole: true, again: 0 });
  assert.deepEqual(launched('concord'), { ship: 'Concord Fleet Carrier', n: 4, names: numbered('Sclerite escort', 4), hulls: ['Hivewright Sclerite'], guns: ['Pulse Laser'], whole: true, again: 0 });
  assert.deepEqual(launched('worldship'), { ship: 'Wayfarer Worldship', n: 6, names: numbered('Atlas gunship', 6), hulls: ['Atlas Freighter'], guns: ['Plasma Lance'], whole: true, again: 0 });
});

rule('A recalled escort is taken back aboard once it is within 160 m of the hull', () => {
  const r = g.play(() => {
    KIT.hull('ironside');
    const escort = over => KIT.ship(Object.assign({ escort: true, org: 'escort', role: 'escort', y: P.y }, over));
    const out = escort({ recall: true, x: P.x + P.size + 161 }), near = escort({ recall: true, x: P.x - P.size - 159 }), onStation = escort({ x: P.x + P.size + 20 });
    for (const e of [out, near, onStation]) escortFly(e, 1e-6);
    return { hull: P.size, out: !!out.gone, near: !!near.gone, onStation: !!onStation.gone };
  });
  assert.equal(r.hull, 46, 'an Ironside is 46 m from its middle to its side');
  assert.deepEqual([r.out, r.near, r.onStation], [false, true, false], 'recalled at 161 m, recalled at 159 m, and not recalled at 20 m');
});
