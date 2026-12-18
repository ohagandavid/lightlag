'use strict';
// The rule tests (tests/unit/rules-*.test.js) check one rule of the game at a time, with no page
// and no career played round it: each test is named for its rule and holds the rule's numbers.
//   flight()   a ship in open space, with every folder up to js/flight loaded
//   society()  the living galaxy alone, with the folders up to js/society: no ship, no captain
// Each makes galaxy 21 once (about a second) and gives every test a fresh start in it, through
// rule(name, fn). In the game, KIT (below) has what a test needs to set a scene.
//
// RULES_EDIT='[{"file":"js/flight/missiles.js","from":"ARM_DIST = 300","to":"ARM_DIST = 200"}]'
// runs the tests on a copy of the game with those words changed as it loads; the files are not
// touched. The story rules-one-at-a-time.feature uses it to see that a wrong number fails the
// test named for its rule.
const fs = require('fs'), path = require('path');
const test = require('node:test'), assert = require('node:assert/strict');
const { bare, SCRIPTS, FOLDERS, ROOT } = require('./harness');

const EDITS = process.env.RULES_EDIT ? JSON.parse(process.env.RULES_EDIT) : [];
const upTo = folder => FOLDERS.slice(0, FOLDERS.indexOf(folder) + 1);

// The game's folders up to this one, in a bare context: the game as it is, or the edited copy.
function part(folder) {
  const folders = upTo(folder);
  if (!EDITS.length) return bare(folders);
  const g = bare([]);
  for (const f of SCRIPTS.filter(f => folders.some(d => f.startsWith(`js/${d}/`)))) {
    let src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const e of EDITS.filter(e => e.file === f)) {
      if (!src.includes(e.from)) throw new Error(`RULES_EDIT: ${f} does not say "${e.from}"`);
      src = src.split(e.from).join(e.to);
    }
    g.run(src + '\n;void 0');
  }
  return g;
}

// ---------- in the game: what a flight test sets its scene with ----------
const FLIGHT_KIT = `const KIT = {
  // a fresh career in the same galaxy: the Wren Skiff at rest in open space beside the capital,
  // one deckhand aboard, and nobody else about
  fresh() {
    for (const k of Object.keys(F)) delete F[k];
    Object.assign(F, JSON.parse(KIT.F0)); Object.assign(R, KIT.R0);
    Object.assign(INPUT, { k: {}, mx: null, my: null, mdown: false, mouseAim: false, pad: {} });
    Object.assign(PORT, { loc: null, tether: false, drones: false, notes: [], rumors: [] });
    difficulty = 'medium';
    G = JSON.parse(KIT.G0); rebuildLinks([]);
    firstDay(locById(G.p.lastDock));
    F.ents = []; F.roids = []; F.msgs = []; F.spawnT = 1e9;
    P.vx = 0; P.vy = 0; P.a = 0;
  },
  // another ship, 500 m off the bow unless told otherwise: a patrol of the local government
  // with 100 armour and no shield, sitting still
  ship(over = {}) {
    const h = HULL[over.hull || 'kestrel'];
    const e = Object.assign({ kind: 'npc', fac: 'human', org: SYS(G.sys).govs[0], role: 'patrol', h, name: 'Test ship', size: h.size,
      x: P.x + 500, y: P.y, vx: 0, vy: 0, a: 0, armor: 100, shield: 0, maxArmor: 100, maxShield: 0,
      acc: h.acc, turn: h.turn, vmax: h.vmax, cd: 9, think: 9, offT: 0, weapon: 'pulse', cargo: null }, over);
    delete e.hull; F.ents.push(e); return e;
  },
  raider: (over = {}) => KIT.ship(Object.assign({ fac: 'raider', org: raiderOrg(SYS(G.sys)), role: 'raider' }, over)),
  beast: (over = {}) => KIT.ship(Object.assign({ fac: 'fauna', org: 'fauna', role: 'fauna', name: 'Void-ray' }, over)),
  // the captain takes another hull, in perfect repair
  hull(id) { G.p.hull = id; fitHull(id); G.p.armor = null; G.p.shield = null; syncP(); return HULL[id]; },
  // what the captain has been told since the test began
  said: () => F.msgs.map(m => m.text),
  // every organisation's standing that has moved since rep0 was taken
  moved(rep0) { const out = {}; for (const k of Object.keys(U.orgs)) { const d = rep(k) - rep0[k]; if (Math.abs(d) > 1e-9) out[k] = +d.toFixed(6); } return out; },
  standings() { const out = {}; for (const k of Object.keys(U.orgs)) out[k] = rep(k); return out; }
};`;

function flight(seed = 21) {
  const g = part('flight');
  g.run(FLIGHT_KIT);
  g.play(seed => {
    KIT.F0 = JSON.stringify(F); KIT.R0 = Object.assign({}, R);
    newGame(seed); KIT.G0 = JSON.stringify(G);
  }, seed);
  return Object.assign(g, { fresh: () => g.run('KIT.fresh()') });
}

// ---------- in the game: the galaxy with nobody flying in it ----------
const SOCIETY_KIT = `const KIT = {
  // day 0, nothing taken, nothing surveyed, no news
  fresh() {
    difficulty = 'medium';
    G = { day: 0, sys: U.start, taken: {}, surveyed: {}, looted: {}, scanned: {}, events: [], known: {}, told: {}, rep: {}, wear: {}, markets: {}, seen: {} };
  },
  // a contract as a test reads it: the contract, with the board that posted it, the day, and
  // what the galaxy itself says of the way there (jumps, gate days, and the mail's days)
  read(l, j) {
    const to = j.to ? locById(j.to) : null, sid = to ? to.sys : j.sys, s = sid ? SYS(sid) : null;
    return Object.assign({}, j, { board: l.id, boardSys: l.sys, day: G.day, toSys: sid || null,
      jumps: sid ? hops(l.sys, sid) : null, gateDays: sid ? lag(l.sys, sid) : null, mailDays: sid ? newsLag(l.sys, sid) : null,
      base: j.good ? GOOD[j.good].base : null, goodName: j.good ? GOOD[j.good].name : null,
      toOwner: s ? s.owner || null : null, toQuiet: !!(s && s.owner && ORG(s.owner).sp === 'quiet'), toPirate: s ? s.pirate : null,
      toRaiders: s ? raiderOrg(s) : null, toSuns: s ? s.suns.length : null,
      toPeoples: sid ? settlements(sid).map(x => x.sp) : null,
      toUnscanned: s ? s.locs.filter(p => p.type === 'planet' && G.surveyed[p.id] == null).length : null });
  },
  // every contract on every board within so many jumps of the start, read on each of these days
  posted(jumps, days) {
    const out = [];
    for (const day of days) { G.day = day; for (const sid of region(U.start, jumps, 400)) for (const l of settlements(sid)) for (const j of boardJobs(l)) out.push(KIT.read(l, j)); }
    G.day = 0;
    return out;
  }
};`;

function society(seed = 21) {
  const g = part('society');
  g.run(SOCIETY_KIT);
  g.play(seed => { genUniverse(seed); KIT.fresh(); }, seed);
  return Object.assign(g, { fresh: () => g.run('KIT.fresh()') });
}

// A test named for its rule, given a fresh start in each of these games.
const rule = (...games) => (name, fn) => test(name, () => { for (const g of games) g.fresh(); return fn(); });
// Two numbers that are the same but for rounding in the last places.
function close(got, want, why = '') { assert.ok(Math.abs(got - want) <= 1e-6 * Math.max(1, Math.abs(want)), `${why ? why + ': ' : ''}${got} is not ${want}`); }
// Every number of a list lies in a range, and the list reaches both ends of it.
function spans(list, min, max, why = '') {
  assert.ok(list.length > 0, `${why}: none to check`);
  assert.equal(Math.min(...list), min, `${why}: the least`); assert.equal(Math.max(...list), max, `${why}: the most`);
}

module.exports = { flight, society, rule, close, spans, EDITS };
