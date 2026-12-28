'use strict';
// Near the wreck, rules 1 to 5, 8, and 9 of tests/stories/near-the-wreck.feature, each played with only the
// port's part of the game and no page (rules 6 and 7 are the panel's: gui-near-the-wreck.test.js). A captain
// who loses her ship wakes at the port nearest where it was lost, if she can walk off there, and otherwise as
// near as the hauler can bring her. Each test is titled with its rule as the story states it.
//
// What a test expects it works out for itself, by its own plain reckoning (W below, run in the game): the
// nearest of a system's settlements by where they lie on the day of the loss, and a breadth-first walk over
// links(). It never asks the code under test where she should wake, only where it says she will (PORT.wakesAt)
// and where she is when she has woken (PORT.replaceShip).
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

// The reckoning and the ways of losing a ship, as code for the game.
const WORLD = `
var W = {
  // the ship she is about to fly: the lent skiff or the replacement, and what her crew can stand in it
  env() { return insurerTerms().skiff ? HULL.skiff.env : pstats().env; },
  // whether a ship at system sid could still leave it: by a gate that has not collapsed, its own or a companion star's
  leaves(sid, day) {
    const seen = new Set([sid]), todo = [sid];
    while (todo.length) for (const e of links(todo.pop())) {
      if (e.crawl) { if (!seen.has(e.to)) { seen.add(e.to); todo.push(e.to); } }
      else if (linkCond(e.key, day) > 0.02) return true;
    }
    return false;
  },
  // whether port l counts: a berth, an owner who does not hate her, quarters she goes aboard, and a way out
  takes(l, env, day) { return !!l.dock && rep(l.owner) >= -30 && wayAboard(l, env, G.p.sp).aboard && W.leaves(l.sys, day); },
  // the port of system sid that counts and lies nearest the point pt on that day, or null
  nearest(sid, pt, env, day) {
    let best = null, bd = Infinity;
    for (const l of settlements(sid)) if (W.takes(l, env, day)) { const p = locPos(l, day), d = hyp(p.x - pt.x, p.y - pt.y); if (d < bd) { bd = d; best = l; } }
    return best;
  },
  // where the hauler comes into system sid from system from: out of the gate, 4 AU short of its star on the side of
  // the star it left (the map of from marks sid at m.fixed, 4 AU short of it, so in sid's own map that is m.fixed - m.centre),
  // or (hyper) out of the dark on the side it came from
  entry(sid, from, day, how) {
    const s = SYS(sid);
    if (how === 'gate') return locPos(s.locs.find(l => l.type === 'gate' && l.links.includes(from)), day);
    if (how === 'crawl') { const m = SYS(from).locs.find(l => l.type === 'farstar' && l.to === sid); return { x: m.fixed.x - m.centre.x, y: m.fixed.y - m.centre.y }; }
    const a = stub(from), b = stub(sid); return polar(s.gateR, Math.atan2(a.y - b.y, a.x - b.x));
  },
  // where she should wake after a loss at lost = { sys, x, y, day }
  expect(lost) {
    const env = W.env(), day = lost.day, home = stub(lost.sys);
    const here = W.nearest(lost.sys, lost, env, day);
    if (here) return { l: here, how: 'here', sys: lost.sys, jumps: 0 };
    let layer = new Map([[lost.sys, { days: 0 }]]); const seen = new Set([lost.sys]);
    for (let h = 1; h <= 8; h++) {
      const next = new Map();
      for (const [sid, st] of layer) for (const e of links(sid)) {
        if (seen.has(e.to) || !(e.crawl || linkCond(e.key, day) > 0.02)) continue;
        const days = st.days + e.days, was = next.get(e.to);
        if (!was || days < was.days) next.set(e.to, { days, from: sid, how: e.crawl ? 'crawl' : 'gate' });
      }
      for (const k of next.keys()) seen.add(k);
      const ranked = [...next].filter(([sid]) => settlements(sid).some(l => W.takes(l, env, day)))
        .sort((p, q) => p[1].days - q[1].days || dist3(home, stub(p[0])) - dist3(home, stub(q[0])));
      if (ranked.length) { const [sid, st] = ranked[0]; return { l: W.nearest(sid, W.entry(sid, st.from, day, st.how), env, day), how: 'jumps', sys: sid, jumps: h, days: st.days, from: st.from }; }
      layer = next;
    }
    const near = nodesNear(home, 30).map(x => x[1]).filter(b => b.id !== lost.sys && !b.voided), deep = deepNode();
    if (deep && dist3(home, deep) <= 30) near.push(deep);
    near.sort((p, q) => dist3(home, p) - dist3(home, q));
    for (const b of near) if (settlements(b.id).some(l => W.takes(l, env, day))) return { l: W.nearest(b.id, W.entry(b.id, lost.sys, day, 'hyper'), env, day), how: 'hyper', sys: b.id, ly: dist3(home, b) };
    return { l: locById(G.p.lastDock), how: 'last', sys: locById(G.p.lastDock).sys };
  },
  // the settlement named, in system sid
  port: (sid, name) => settlements(sid).find(l => l.sname === name),
  system: name => (nearSystems(8, 600).find(x => x.name === name) || {}).id,
  // collapses every gate of system sid
  collapse(sid) { for (const e of links(sid)) if (!e.crawl) G.wear[e.key] = 9; },
  // collapses the gate between two systems
  sever(a, b) { G.wear[linkBetween(a, b).key] = 9; },
  // everybody's standing with her near system at, but for the organisations named
  hostile(at, ...except) {
    const ids = new Set([...bfs(at, 10, 1e6).keys(), ...nodesNear(stub(at), 32).map(x => x[1].id)]);
    for (const k of Object.keys(U.orgs)) G.rep[k] = except.includes(k) ? 20 : -100;
    for (const sid of ids) for (const l of SYS(sid).locs) if (l.settle) G.rep[l.owner] = except.includes(l.owner) ? 20 : -100;
  }
};
var T = {
  // puts her hull on the ship, and what else is given, as the ship she is about to lose
  fly(hull, more) { const p = G.p; p.hull = hull; fitHull(hull); Object.assign(p, more || {}); folk(p); syncP(); },
  // puts the ship in system sid, 45 m beside the port named or at the point given, in open space and alive
  put(sid, port, at) {
    if (PORT.loc) PORT.castOff();
    F.dead = false; F.mutiny = false; F.pod = null;
    if (G.sys !== sid) enterSystem(sid);
    F.ents = []; F.roids = []; F.spawnT = 1e9; F.msgs = []; G.mode = 'fly'; P.armor = P.st.maxArmor;
    let x = 4000, y = 0;
    if (port) { const l = W.port(sid, port), p = locPos(l, G.day); x = p.x + 45; y = p.y; }
    if (at) { x = at.x; y = at.y; }
    P.x = x; P.y = y; P.vx = 0; P.vy = 0;
  },
  // loses the ship, the way named, and says where and when
  lose(how, to) {
    if (how === 'battle') damage(P, 1e9, { sm: 1, am: 1 }, null);
    else if (how === 'mutiny') mutiny();
    else if (how === 'asteroid') { P.armor = 1; P.shield = 0; const r = mkRoid(P.x + 40, P.y, 30, 'rock'); r.vx = -500; r.vy = 0; F.roids = [r]; updateFlight(1 / 600); }
    else if (how === 'star') { const c = sunPos(SYS(G.sys).suns[0], G.day); P.x = c.x; P.y = c.y; P.armor = 1; P.shield = 0; sunContact(1); }
    else if (how === 'remnant') swallowed({ x: P.x, y: P.y }, '#000');
    else if (how === 'wrench') { P.armor = 1; F.spool = { to, ang: 0, t: 0, turned: 3 }; hyperLaunch(); }
    return { sys: G.sys, x: P.x, y: P.y, day: G.day, dead: !!F.dead, mutiny: !!F.mutiny };
  },
  // wakes her, and says where she is
  wake() {
    const day = G.day, named = PORT.wakesAt();
    PORT.replaceShip();
    return { named: named.id, docked: G.mode === 'dock' && PORT.loc ? PORT.loc.id : null, tether: !!PORT.tether, drones: !!PORT.drones,
      sys: G.sys, mode: G.mode, hull: G.p.hull, lastDock: G.p.lastDock, days: G.day - day, away: PORT.loc ? 0 : hyp(P.x - locPos(locById(G.p.lastDock), G.day).x, P.y - locPos(locById(G.p.lastDock), G.day).y) };
  }
};`;

// A new captain in galaxy 21 (or another), cast off from the capital and fed, with the reckoning loaded.
function scene(seed = 21) {
  const g = part('port');
  g.run(`difficulty = "medium"; beginCareer(${seed}); PORT.castOff(); G.p.cargo.food = 60; G.p.credits = 100000; F.msgs = []; ${WORLD}`);
  return g;
}
// loses the ship (how) at where = [system, port, point], and says what was expected and what happened
const lost = (g, how, where, to, prep) => g.play((how, where, to, prep) => {
  T.put(...where); if (prep) (0, eval)(prep);
  const at = T.lose(how, to);
  const want = W.expect(at), r = { at, want: { port: want.l.sname, id: want.l.id, sys: want.sys, how: want.how, jumps: want.jumps, days: want.days } };
  return Object.assign(r, T.wake());
}, how, where, to, prep);
// the ids of the capital's system, and a port there
const HOME = () => ({ sys: '-2388.510.0.2', hive: 'Hive Shayr' });

test('A captain who loses her ship, in battle, on an asteroid, to a star or a stellar remnant, to a hyperdrive wrench, in the throat of a gate, or to a mutiny, wakes at the port that was nearest, at the moment of the loss, to where the ship was lost, in the same system, and 0 days pass', () => {
  const g = scene(), home = g.run('G.sys'), hive = g.play(h => W.port(G.sys, h).id, HOME().hive), belith = g.run('G.p.lastDock');
  assert.equal(home, HOME().sys, 'the capital');
  const to = g.run('links(G.sys)[0].to');
  const got = {}, want = {};
  for (const how of ['battle', 'asteroid', 'star', 'remnant', 'wrench', 'mutiny']) {
    const r = lost(g, how, [home, HOME().hive], to);
    assert.equal(r.at.dead, true, `${how}: the ship is lost`);
    got[how] = { named: r.named, docked: r.docked, sys: r.sys, days: r.days };
    want[how] = { named: r.want.id, docked: r.want.id, sys: home, days: 0 };
    if (how !== 'star') assert.equal(r.want.id, hive, `${how}: beside Hive Shayr, not at Port Belith (${belith}) where her career began`);
    assert.equal(r.want.how, 'here', `${how}: a port in the same system counts`);
  }
  // in the throat of a gate: the port nearest the gate she entered by (rule 5 has its own test)
  const gate = g.play(() => {
    T.put(G.sys, 'Hive Shayr'); G.p.wards = 0;
    const g0 = SYS(G.sys).locs.find(l => l.type === 'gate' && l.links.length === 1), key = linkBetween(G.sys, g0.links[0]).key;
    G.wear[key] += linkCond(key) - 0.2; const from = G.sys; let at = null;
    const chance = R.chance; R.chance = () => true;
    try { jump(g0, g0.links[0]); jump(g0, g0.links[0]); finishTransit(); at = { sys: from, ...locPos(g0, G.day), day: G.day, dead: !!F.dead }; } finally { R.chance = chance; }
    const want = W.expect(at);
    return Object.assign({ at, want: { id: want.l.id, how: want.how } }, T.wake());
  });
  assert.equal(gate.at.dead, true, 'gate: the ship is lost');
  got.gate = { named: gate.named, docked: gate.docked, sys: gate.sys, days: gate.days };
  want.gate = { named: gate.want.id, docked: gate.want.id, sys: home, days: 0 };
  assert.deepEqual(got, want);
  // at the moment of the loss: the pod drifts to another port and days pass before she wakes, and she still wakes beside the wreck
  for (const how of ['battle', 'mutiny']) {
    const r = g.play((how, hiveName) => {
      T.put(G.sys, hiveName); const hive = W.port(G.sys, hiveName), at = T.lose(how), want = W.expect(at);
      const hp = locPos(hive, at.day), far = (p, q) => { const a = locPos(p, at.day), b = locPos(q, at.day); return hyp(b.x - hp.x, b.y - hp.y) - hyp(a.x - hp.x, a.y - hp.y); };
      const other = settlements(G.sys).filter(l => l.dock && l !== hive).sort(far)[0], op = locPos(other, at.day);
      G.day += 4; P.x = op.x + 45; P.y = op.y;
      return Object.assign({ want: want.l.sname, other: other.sname }, T.wake());
    }, how, HOME().hive);
    assert.equal(r.want, 'Hive Shayr', `${how}: beside Hive Shayr when it was lost`); assert.notEqual(r.other, 'Hive Shayr');
    assert.deepEqual([r.named, r.docked, r.days], [hive, hive, 0], `${how}: still at Hive Shayr after the pod has drifted to ${r.other} and 4 days have passed`);
  }
});

test('A port counts only if it has a berth, its owner\'s standing with her is not below -30, she could go aboard it, not by drones and not on a tether, in the ship she is about to fly, the replaced ship or else the lent Wren Skiff, and a ship can still leave its system by a gate that has not collapsed, its own or a companion star\'s in the same multiple-star group', () => {
  const home = HOME();
  const near = (g, setup, how = 'battle', where = [home.sys, home.hive]) => lost(g, how, where, undefined, setup);
  const same = (r, why) => assert.deepEqual([r.named, r.docked], [r.want.id, r.want.id], `${why}: ${r.want.port}`);
  // a berth: one that has none is passed over, and the next nearest takes her
  let g = scene();
  let r = near(g, `W.port(G.sys, 'Hive Shayr').dock = false`);
  same(r, 'no berth'); assert.notEqual(r.want.port, 'Hive Shayr'); assert.equal(r.want.how, 'here');
  // an owner whose standing is -30 takes her, and one below it does not
  g = scene();
  r = near(g, `G.rep.civ0 = -30`);
  same(r, 'standing -30'); assert.equal(r.want.port, 'Hive Shayr');
  g = scene();
  r = near(g, `G.rep.civ0 = -31`);
  same(r, 'standing -31'); assert.notEqual(r.want.sys, home.sys, 'every port of the capital is civ0\'s');
  // quarters: Mioss Outer Plate is a Skeer city, too harsh for the crew of a Wren Skiff (a tolerance of 1) or of a
  // Guild Pathfinder (2), but not of one with a Hardsuit Bay besides, or with a Suit Locker (3)
  const atMioss = (g, how = 'battle') => g.play(how => {
    T.put(T.mioss, 'Mioss Outer Plate');
    const at = T.lose(how), want = W.expect(at);
    return Object.assign({ env: W.env(), want: { port: want.l.sname, id: want.l.id, how: want.how } }, T.wake());
  }, how);
  // the lent skiff, after a battle she cannot pay for: the tether's port is passed over for the humans' own
  g = scene(); g.run(`T.mioss = W.system('Mioss'); G.p.credits = 1;`);
  r = atMioss(g);
  assert.equal(r.env, 1, 'a Wren Skiff'); same(r, 'a lent skiff'); assert.equal(r.want.port, 'Shanoxith Landing'); assert.equal(r.tether, false);
  // the replaced ship, whose crew can stand it: Mioss Outer Plate is the nearest and takes her
  g = scene(); g.run(`T.mioss = W.system('Mioss'); T.fly('pathfinder', { mods: ['env1'] });`);
  r = atMioss(g);
  assert.equal(r.env, 3, 'a Guild Pathfinder with a Suit Locker'); same(r, 'a replaced ship'); assert.equal(r.want.port, 'Mioss Outer Plate'); assert.equal(r.tether, false);
  // drones that would go in for the crew do not count as going aboard
  g = scene(); g.run(`T.mioss = W.system('Mioss'); T.fly('pathfinder', { mods: ['drones'] }); G.p.drones = dronesAboard();`);
  r = atMioss(g);
  assert.equal(r.env, 2, 'a Guild Pathfinder'); assert.ok(g.run('dronesAboard()') > 0, 'drones aboard'); same(r, 'drones'); assert.equal(r.want.port, 'Shanoxith Landing'); assert.deepEqual([r.tether, r.drones], [false, false]);
  // the ship she is about to fly after a mutiny: the replacement with the rider and the money, the skiff without either
  for (const [what, setup, port, env] of [
    ['no rider', `G.p.rider = null; G.p.credits = 100000;`, 'Shanoxith Landing', 1],
    ['the rider and the money', `G.p.rider = 'pathfinder'; G.p.credits = 100000;`, 'Mioss Outer Plate', 3],
    ['the rider and not the money', `G.p.rider = 'pathfinder'; G.p.credits = 1;`, 'Shanoxith Landing', 1]]) {
    g = scene(); g.run(`T.mioss = W.system('Mioss'); T.fly('pathfinder', { mods: ['env1'] }); ${setup}`);
    r = atMioss(g, 'mutiny');
    assert.deepEqual([r.env, r.want.port], [env, port], `mutiny, ${what}: the ship and the port`); same(r, `mutiny, ${what}`);
  }
  // a way out: a system whose gates have all collapsed holds no port that counts
  g = scene();
  r = near(g, `W.collapse(G.sys)`);
  same(r, 'all gates collapsed'); assert.notEqual(r.want.sys, home.sys); assert.equal(r.want.how, 'hyper');
  // a way out through a companion star: Vorgoltha has no gate of its own, and its port counts while Ossrhaere's gates stand
  g = scene(1);
  g.run(`T.vor = W.system('Vorgoltha'); T.oss = W.system('Ossrhaere');`);
  const vor = g.run('T.vor'), oss = g.run('T.oss');
  assert.ok(vor && oss, 'both stars are near the start of galaxy 1');
  assert.equal(g.run(`links(T.vor).every(e => e.crawl)`), true, 'Vorgoltha has no gate of its own');
  const lone = g.play(() => settlements(T.vor)[0].sname);
  r = lost(g, 'battle', [vor, lone]);
  same(r, 'a companion star\'s gate'); assert.equal(r.want.how, 'here'); assert.equal(r.want.sys, vor);
  // and with that star's gates collapsed too, no port of the group counts
  g.run(`W.collapse(T.oss)`);
  r = lost(g, 'battle', [vor, lone]);
  same(r, 'the companion star\'s gates collapsed'); assert.notEqual(r.want.sys, vor); assert.notEqual(r.want.sys, oss);
});

test('Where the system has no such port, she wakes in the system the fewest jumps away that has one, 8 jumps at most, a jump being a gate that has not collapsed or a crawl between the stars of a multiple-star group; of several, the one the fewest days away along those jumps, and then the fewest light-years', () => {
  const same = (r, why) => assert.deepEqual([r.named, r.docked], [r.want.id, r.want.id], `${why}: ${r.want.port}`);
  // the fewest days: Saris has no port, and 3 gates, to Emlipri in 5 days, to Oross in 7, and back to Sarsarmi in 8
  let g = scene();
  const saris = g.run(`W.system('Saris')`);
  let r = lost(g, 'battle', [saris]);
  same(r, 'the fewest days'); assert.deepEqual([r.want.port, r.want.sys, r.want.jumps, r.want.days], ['Emlipri Claim Station', g.run(`W.system('Emlipri')`), 1, 5]);
  // a collapsed gate is no jump: Emlipri is nearest, but its link has gone, and Oross is next
  g = scene();
  g.run(`W.sever(W.system('Saris'), W.system('Emlipri'))`);
  r = lost(g, 'battle', [saris]);
  same(r, 'a collapsed gate'); assert.deepEqual([r.want.port, r.want.jumps, r.want.days], ['Belan Meniscus', 1, 7]);
  // days that tie: the fewest light-years decides between Oross and Sarsarmi, both a day's gate-time of 5 away
  g = scene();
  const tie = g.play(() => {
    const s = W.system('Saris'), em = W.system('Emlipri'), o = W.system('Oross'), c = G.sys;
    for (const [a, b, d] of [[s, em, 9], [s, o, 5], [s, c, 5]]) { linkBetween(a, b).days = d; linkBetween(b, a).days = d; }
    const ly = [o, c].map(id => [id, dist3(stub(s), stub(id))]).sort((p, q) => p[1] - q[1]);
    return { nearer: ly[0][0], farther: ly[1][0], gap: ly[1][1] - ly[0][1] };
  });
  assert.ok(tie.gap > 0.01, 'the two lie at different distances');
  r = lost(g, 'battle', [saris]);
  same(r, 'days that tie'); assert.deepEqual([r.want.sys, r.want.days, r.want.jumps], [tie.nearer, 5, 1]);
  // days that tie 2 jumps away, where the order the search meets the systems is not the order of their light-years
  g = scene(1);
  r = lost(g, 'battle', [g.run(`W.system('Orvelpri')`)]);
  same(r, 'days that tie, 2 jumps away'); assert.deepEqual([r.want.port, r.want.jumps], ['Noxgol Updraft', 2]);
  // two chains of as many jumps and different days: the fewer days win
  g = scene(4);
  r = lost(g, 'battle', [g.run(`W.system('Priithere')`)]);
  same(r, 'two chains, the fewer days'); assert.deepEqual([r.want.port, r.want.jumps], ['Vorra Canopy', 2]);
  // a crawl between the stars of a group is a jump: Embaoss has no gate and no port, Issen is a crawl away
  g = scene(1);
  const emb = g.run(`W.system('Embaoss')`), iss = g.run(`G.sys`);
  r = lost(g, 'battle', [emb]);
  same(r, 'a crawl'); assert.deepEqual([r.want.sys, r.want.jumps, r.want.how], [iss, 1, 'jumps']);
  assert.equal(r.sys, iss, 'she wakes at Issen');
  // 8 jumps at most: a port 8 jumps away is reached, one 9 jumps away is not. Nobody else will have her.
  g = scene();
  const far = g.play(() => {
    const day = G.day, env = pstats().env, dist = new Map([[G.sys, 0]]); let front = [G.sys];
    for (let h = 1; h <= 9; h++) { const nx = []; for (const s of front) for (const e of links(s)) if (!dist.has(e.to) && (e.crawl || linkCond(e.key, day) > 0.02)) { dist.set(e.to, h); nx.push(e.to); } front = nx; }
    const nearest = {};
    for (const [s, h] of dist) for (const l of settlements(s)) if (l.dock && wayAboard(l, env, G.p.sp).aboard && W.leaves(s, day) && !(nearest[l.owner] <= h)) nearest[l.owner] = h;
    const ly = o => Math.min(...[...dist].filter(([s]) => settlements(s).some(l => l.owner === o)).map(([s]) => dist3(stub(G.sys), stub(s))));
    const eight = Object.keys(nearest).sort().find(o => nearest[o] === 8), nine = Object.keys(nearest).sort().find(o => nearest[o] === 9 && ly(o) > 30);
    return { eight, nine, eightSys: [...dist].filter(([s, h]) => h === 8 && settlements(s).some(l => l.owner === eight)).map(([s]) => s) };
  });
  assert.ok(far.eight && far.nine, `an organisation 8 jumps away and another 9 away and over 30 light-years: ${JSON.stringify(far)}`);
  g.run(`W.hostile(G.sys, ${JSON.stringify(far.eight)})`);
  r = lost(g, 'battle', [g.run('G.sys')]);
  assert.equal(r.want.how, 'jumps'); assert.equal(r.want.jumps, 8);
  assert.ok(far.eightSys.includes(r.sys), 'she wakes in a system 8 jumps away'); assert.equal(r.docked, r.want.id); assert.equal(r.named, r.want.id);
  g = scene();
  g.run(`W.hostile(G.sys, ${JSON.stringify(far.nine)})`);
  r = lost(g, 'battle', [g.run('G.sys')]);
  assert.notEqual(r.want.how, 'jumps'); assert.equal(r.named, r.want.id, 'she is not carried 9 jumps');
});

test('With no such port within 8 jumps, she wakes at the nearest such port in light-years, 30 light-years at most; with none there either she is brought to the last port she went aboard, as before this story, and is left in space beside it if its owner\'s standing with her is below -30', () => {
  const home = HOME();
  // nothing by the gates, for Sarsarmi\'s are all gone: the nearest system in light-years that has a port she can use
  let g = scene();
  g.run(`W.collapse(G.sys)`);
  let r = lost(g, 'battle', [home.sys, home.hive]);
  assert.equal(r.want.how, 'hyper'); assert.ok(r.want.sys !== home.sys);
  assert.deepEqual([r.named, r.sys], [r.want.id, r.want.sys], 'the nearest in light-years');
  assert.equal(g.run(`dist3(stub('${home.sys}'), stub('${r.want.sys}')) <= 30`), true, 'within 30 light-years');
  // the giant cylinder in the dark is not on nodesNear()'s list: it is one 13 light-years from Goltaldun, and the only friend she has
  g = scene();
  const deep = g.play(() => {
    const d = deepNode(), nb = links(d.id).map(e => e.to).sort((p, q) => dist3(stub(p), d) - dist3(stub(q), d)), L = nb[0];
    W.collapse(L); for (const [, b] of nodesNear(stub(L), 32)) W.collapse(b.id);
    for (const e of links(d.id)) if (e.to !== nb[1]) W.sever(d.id, e.to);
    delete G.wear[linkBetween(d.id, nb[1]).key]; // the one gate it can still leave by
    W.hostile(L, d.pol.owner);
    return { L, ly: dist3(stub(L), d), listed: nodesNear(stub(L), 30).some(x => x[1].id === d.id) };
  });
  assert.ok(deep.ly < 30 && !deep.listed, JSON.stringify(deep));
  r = lost(g, 'battle', [deep.L]);
  assert.deepEqual([r.want.how, r.want.sys], ['hyper', 'deep.0']); assert.deepEqual([r.named, r.docked, r.sys], [r.want.id, r.want.id, 'deep.0']);
  // 30 light-years at most: from Sarsarmi the cylinder lies 30.2, and wherever else is out of reach the hauler brings her to Port Belith
  g = scene();
  const d30 = g.play(() => {
    const d = deepNode(); for (const [, b] of nodesNear(stub(G.sys), 32)) W.collapse(b.id);
    W.collapse(G.sys); for (const e of links(d.id)) if (e.to !== links(d.id)[0].to) W.sever(d.id, e.to);
    delete G.wear[links(d.id)[0].key];
    W.hostile(G.sys, d.pol.owner); return dist3(stub(G.sys), d);
  });
  assert.ok(d30 > 30 && d30 < 31, `the cylinder lies ${d30} light-years from Sarsarmi`);
  r = lost(g, 'battle', [home.sys, home.hive]);
  assert.equal(r.want.how, 'last'); assert.equal(r.named, r.want.id);
  // the last port, where nothing else is in reach: Port Belith welcomes her
  g = scene();
  g.run(`for (const [, b] of nodesNear(stub(G.sys), 32)) W.collapse(b.id); W.collapse(G.sys);`);
  const belith = g.run('G.p.lastDock');
  r = lost(g, 'battle', [home.sys, home.hive]);
  assert.equal(r.want.how, 'last'); assert.deepEqual([r.named, r.docked, r.lastDock], [belith, belith, belith], 'docked at the last port she went aboard');
  // and where its owner's standing is below -30 she is left in space beside it
  g = scene();
  g.run(`for (const [, b] of nodesNear(stub(G.sys), 32)) W.collapse(b.id); W.collapse(G.sys); G.rep.civ0 = -31;`);
  r = lost(g, 'battle', [home.sys, home.hive]);
  assert.equal(r.want.how, 'last'); assert.equal(r.named, belith); assert.deepEqual([r.docked, r.mode, r.sys], [null, 'fly', home.sys], 'not docked: in space');
  assert.ok(r.away > 0 && r.away < 400, `beside the port: ${r.away} m`);
});

test('A ship lost in the throat of a gate is lost at the gate it entered by, in the system it left', () => {
  const go = (g, finish) => g.play((finish) => {
    // Vorithis, 1 jump from the capital, has no port; the capital's gate to it stands far from Port Belith
    const vor = W.system('Vorithis'), cap = G.sys, gate = SYS(cap).locs.find(l => l.type === 'gate' && l.links[0] === vor);
    T.put(cap, 'Hive Sarsarmi'); G.p.wards = 0; const start = W.port(cap, 'Hive Sarsarmi').id;
    const key = linkBetween(cap, vor).key; G.wear[key] += linkCond(key) - 0.2;
    const chance = R.chance; R.chance = () => true; let lostAt;
    try {
      jump(gate, vor); jump(gate, vor);
      if (finish) finishTransit(); else for (let i = 0; i < 600 && F.transit && !F.dead; i++) updateFlight(1 / 60);
      lostAt = { sys: G.sys, dead: !!F.dead };
    } finally { R.chance = chance; }
    const gp = locPos(gate, G.day);
    const by = settlements(cap).map(l => { const p = locPos(l, G.day); return { id: l.id, d: hyp(p.x - gp.x, p.y - gp.y) }; }).sort((p, q) => p.d - q.d);
    return Object.assign({ lostAt, cap, vor, nearGate: by[0].id, start, belith: G.p.lastDock }, T.wake());
  }, finish);
  for (const [how, finish] of [['at once, without the animation', true], ['through the animation', false]]) {
    const r = go(scene(), finish);
    assert.equal(r.lostAt.dead, true, `${how}: the ship is lost`);
    assert.equal(r.lostAt.sys, r.cap, `${how}: lost in the system she left, not in the one she was going to (${r.vor})`);
    assert.deepEqual([r.named, r.docked, r.sys], [r.nearGate, r.nearGate, r.cap], `${how}: at the port nearest the gate she entered by`);
    assert.ok(r.nearGate !== r.start && r.nearGate !== r.belith, `${how}: the port nearest the gate is neither where she started nor where her career began`);
  }
});

test('In another system she wakes at the port nearest where the hauler comes in: through a gate, at that gate; from a companion star, 4 AU short of the star it comes to, where the map marks it; and by hyperdrive, at the gate ring on the side she comes from', () => {
  // through a gate: lost at Vorithis, no port, she comes into Sarsarmi by its gate to Vorithis, where Hive Shayr stands nearest
  let g = scene();
  const vor = g.run(`W.system('Vorithis')`), cap = g.run('G.sys');
  let r = lost(g, 'battle', [vor]);
  const gate = g.play((cap, vor) => {
    const day = G.day, gp = locPos(SYS(cap).locs.find(l => l.type === 'gate' && l.links[0] === vor), day), env = pstats().env;
    return { to: W.nearest(cap, gp, env, day).id, centre: W.nearest(cap, { x: 0, y: 0 }, env, day).id };
  }, cap, vor);
  assert.deepEqual([r.want.sys, r.want.how], [cap, 'jumps']); assert.notEqual(gate.to, gate.centre, 'the gate is not the middle of the system');
  assert.deepEqual([r.named, r.docked, r.sys], [gate.to, gate.to, cap], 'at the gate');
  // through a gate that does not stand where the straight line from the other star meets the ring: lost at Anyr, one jump away
  g = scene();
  r = lost(g, 'battle', [g.run(`W.system('Anyr')`)]);
  assert.deepEqual([r.want.port, r.want.how, r.want.jumps], ['Line Visitor Concourse', 'jumps', 1]);
  assert.deepEqual([r.named, r.docked], [r.want.id, r.want.id], 'at the gate itself');
  // from a companion star: lost at Embaoss, no port, she comes into Issen 4 AU short of Issen's star, on the side of Embaoss
  g = scene(1);
  const emb = g.run(`W.system('Embaoss')`), iss = g.run('G.sys');
  r = lost(g, 'battle', [emb]);
  const far = g.play((iss, emb) => {
    const day = G.day, env = pstats().env, mark = SYS(emb).locs.find(l => l.type === 'farstar' && l.to === iss), back = SYS(iss).locs.find(l => l.type === 'farstar' && l.to === emb);
    const pt = { x: mark.fixed.x - mark.centre.x, y: mark.fixed.y - mark.centre.y };
    return { short: hyp(pt.x, pt.y) / AU, at: W.nearest(iss, pt, env, day).id, wrong: W.nearest(iss, back.fixed, env, day).id, centre: W.nearest(iss, { x: 0, y: 0 }, env, day).id };
  }, iss, emb);
  assert.ok(Math.abs(far.short - 4) < 1e-6, `the point is ${far.short} AU from the star`);
  assert.ok(far.at !== far.wrong && far.at !== far.centre && far.wrong !== far.centre, 'the right point, the one 32 AU out, and the middle of the system pick three ports');
  assert.deepEqual([r.want.sys, r.want.how], [iss, 'jumps']); assert.deepEqual([r.named, r.docked, r.sys], [far.at, far.at, iss], 'at the mark');
  // by hyperdrive: Sarsarmi\'s gates are all gone, and she comes in at the gate ring of the nearest system on the side of Sarsarmi
  g = scene();
  g.run(`W.collapse(G.sys)`);
  r = lost(g, 'battle', [cap, 'Hive Shayr']);
  const ring = g.play((cap, to) => {
    const day = G.day, env = pstats().env, s = SYS(to), a = stub(cap), b = stub(to), ang = Math.atan2(a.y - b.y, a.x - b.x);
    return { at: W.nearest(to, polar(s.gateR, ang), env, day).id, away: W.nearest(to, polar(s.gateR, ang + Math.PI), env, day).id, centre: W.nearest(to, { x: 0, y: 0 }, env, day).id };
  }, cap, r.want.sys);
  assert.equal(r.want.how, 'hyper'); assert.notEqual(ring.at, ring.away, 'the two sides of the system differ');
  assert.deepEqual([r.named, r.docked, r.sys], [ring.at, ring.at, r.want.sys], 'at the ring on her side');
});

test('Waking at a port makes it the last port she went aboard, charts its system if she had not seen it, and delivers a sealed message she was carrying for that port', () => {
  const g = scene();
  const r = g.play(() => {
    const saris = W.system('Saris'), em = W.system('Emlipri'), claim = W.port(em, 'Emlipri Claim Station');
    const cap = locById(G.p.lastDock);
    G.jobs.push({ id: 'sealed-1', type: 'courier', from: cap.id, to: claim.id, owner: cap.owner, pay: 640, deadline: G.day + 30, desc: 'Carry a sealed message to Emlipri Claim Station (Emlipri).' });
    const before = { last: G.p.lastDock, seen: G.visited[em] != null, credits: G.p.credits, jobs: G.jobs.length };
    T.put(saris); T.lose('battle');
    const cost = deathCost(), paid = G.p.credits, w = T.wake();
    return { before, claim: claim.id, em, w, cost, paid, after: { last: G.p.lastDock, seen: G.visited[em] != null, credits: G.p.credits, jobs: G.jobs.filter(j => j.id === 'sealed-1').length } };
  });
  assert.equal(r.before.seen, false, 'she had not seen Emlipri'); assert.notEqual(r.before.last, r.claim);
  assert.equal(r.w.docked, r.claim, 'she woke at Emlipri Claim Station');
  assert.equal(r.after.last, r.claim, 'it is her last port');
  assert.equal(r.after.seen, true, 'Emlipri is charted');
  assert.equal(r.after.jobs, 0, 'the message is delivered');
  assert.equal(r.after.credits, r.paid - r.cost + 640, 'the 640 cr it pays are in her purse, after the deductible');
});
