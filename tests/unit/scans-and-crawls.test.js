'use strict';
// Two flight rules that were always in the game, each played on its own with no page (js/flight and
// the folders it builds on): what studying an anomaly with a scan brings, and where the autopilot
// heads when a route ends in a system crawled into. Each test is titled with its rule.
const assert = require('node:assert/strict');
const { flight, rule } = require('../rules');

// galaxy 1: the start is in a multiple-star group (galaxy 21's region has none)
const g = flight(1);
const it = rule(g);

// ---------- studying an anomaly with a scan ----------
// An anomaly 100 m ahead, scanned to its end with the dice set by the test: the data is the
// least (or the most) of its range, and the effect is the one named. Returns what the scan left.
const study = (opts = {}) => g.play(o => {
  const s = SYS(G.sys);
  s.locs.push({ id: 'test-anomaly', type: 'anomaly', name: 'Test lens', fixed: { x: P.x + 100, y: P.y }, radius: 60, seed: 1 });
  if (o.lab) G.p.mods.push('lab');
  G.hints = {}; G.looted = {}; G.scanned = {}; G.p.data = 0; G.p.morale = o.morale || 70; P.shield = 40; F.target = null; F.msgs = [];
  R.range = (lo, hi) => (o.most ? hi : lo); R.int = () => o.fx;
  const run = () => { scanStart(); for (let i = 0; i < 200 && F.scan; i++) scanTick(0.1); };
  const near = region(G.sys, 5, 200).map(SYS).flatMap(x => x.locs.filter(l => l.type === 'derelict').map(l => l.id));
  if (o.again) { run(); G.p.data = 0; G.hints = {}; F.msgs = []; }
  const day = G.day; run();
  return { data: G.p.data, days: G.day - day, morale: G.p.morale, shield: P.shield, said: KIT.said(), hints: Object.keys(G.hints), near };
}, opts);

it('An anomaly studied with a scan gives 1,100 to 2,600 credits of data', () => {
  assert.equal(study({ fx: 1 }).data, 1100, 'the least');
  assert.equal(study({ fx: 1, most: true }).data, 2600, 'the most');
});

it('A lab aboard raises the data from an anomaly by half', () => {
  assert.equal(study({ fx: 1, lab: true }).data, 1650);
});

it('An anomaly already studied gives no more data', () => {
  const r = study({ fx: 1, again: true });
  assert.equal(r.data, 0);
  assert.ok(r.said.some(t => /already studied/.test(t)), r.said.join(' | '));
});

it('One effect of studying an anomaly is that two days pass', () => {
  assert.equal(study({ fx: 0 }).days, 2);
});

it('One effect of studying an anomaly is that the crew\'s morale rises by 15, up to 100', () => {
  assert.equal(study({ fx: 1 }).morale, 85);
  assert.equal(study({ fx: 1, morale: 95 }).morale, 100);
});

it('One effect of studying an anomaly is a distress beacon from a derelict within 5 jumps, marked on the map', () => {
  const r = study({ fx: 2 });
  assert.ok(r.near.length > 0, 'a derelict lies within 5 jumps');
  assert.equal(r.hints.length, 1, 'one derelict is marked');
  assert.ok(r.near.includes(r.hints[0]), 'the marked one is within 5 jumps');
  assert.ok(r.said.some(t => /distress beacon/.test(t)), r.said.join(' | '));
});

it('One effect of studying an anomaly is that the shields are drained', () => {
  assert.equal(study({ fx: 3 }).shield, 0);
});

// ---------- the autopilot after a crawl ----------
// Each test crawls into a neighbouring star of a multiple-star group as the last stop of the
// route, with that star's locations set by the test.

it('A route that ends in a system crawled into brings the autopilot to its biggest dockable port', () => {
  const r = g.play(() => {
    const far = SYS(U.start).locs.find(l => l.type === 'farstar'); enterSystem(U.start, null);
    const s = SYS(far.to);
    const ports = [1, 2, 3].map(i => ({ id: 'port' + i, type: 'planet', name: 'Port ' + i, settle: true, dock: true, pop: i === 2 ? 900 : 100 * i, fixed: { x: 100 * i, y: 0 }, radius: 10 }));
    s.locs = s.locs.concat(ports);
    G.route = [far.to]; F.nav = null; F.auto = true;
    crawlInto(far.to, far.centre);
    return { nav: F.nav && F.nav.id, auto: F.auto };
  });
  assert.equal(r.nav, 'port2');
  assert.equal(r.auto, true);
});

it('With no dockable port, the autopilot of a crawl heads for the innermost world that is not a moon', () => {
  const r = g.play(() => {
    const far = SYS(U.start).locs.find(l => l.type === 'farstar'); enterSystem(U.start, null);
    const s = SYS(far.to);
    s.locs = s.locs.filter(l => !(l.settle && l.dock) && l.type !== 'planet').concat([
      { id: 'w-out', type: 'planet', name: 'Outer', fixed: { x: 0, y: 5 * AU }, radius: 10 },
      { id: 'w-moon', type: 'planet', name: 'Moon', moon: true, fixed: { x: 0, y: 0.5 * AU }, radius: 5 },
      { id: 'w-in', type: 'planet', name: 'Inner', fixed: { x: 0, y: 1 * AU }, radius: 10 }]);
    G.route = [far.to]; F.nav = null; F.auto = true;
    crawlInto(far.to, far.centre);
    return { nav: F.nav && F.nav.id };
  });
  assert.equal(r.nav, 'w-in');
});

it('With no port and no world, the autopilot of a crawl heads for a waypoint in the inner system', () => {
  const r = g.play(() => {
    const far = SYS(U.start).locs.find(l => l.type === 'farstar'); enterSystem(U.start, null);
    const s = SYS(far.to);
    s.locs = s.locs.filter(l => !(l.settle && l.dock) && l.type !== 'planet');
    G.route = [far.to]; F.nav = null; F.auto = true;
    crawlInto(far.to, far.centre);
    return { type: F.nav && F.nav.type, name: F.nav && F.nav.name, y: F.nav && F.nav.fixed.y, sname: s.name, au: AU };
  });
  assert.equal(r.type, 'waypoint');
  assert.equal(r.name, `${r.sname} inner system`);
  assert.equal(r.y, 2 * r.au);
});
