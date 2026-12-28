'use strict';
// The 26 major species and where they live, one rule at a time (tests/stories/galactic-species.feature,
// rules 1 to 14): the roster in the catalogue, the sectors a galactic species is at home in, the
// homeworlds, the civilisations round the start, and the captain's own species. Each test is named
// for its rule and loads only the part of the game its rule lives in, with no page. What a trait
// does (standing, etiquette, rent, reefs, docking, hulls) is tests/unit/galactic-species-traits.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

const MAJOR = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'kiriit', 'hyrrha', 'burrin',
  'gorrum', 'sulaan', 'pirrik', 'chelth', 'tasseth', 'nereth', 'skeer', 'baruun', 'ilsaru', 'dvae', 'tirrim', 'lhum', 'ulvaar'];
const GALACTIC = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth'];
const OTHERS = MAJOR.filter(k => !GALACTIC.includes(k));
const MINOR = ['free', 'raider', 'vesper', 'fauna']; // not major species: as they were

// The settings of rule 9's four galaxies, all from seed 21.
const GALAXIES = {
  'a spiral galaxy of 200 billion stars': { seed: 21, type: 'spiral', stars: 2e11 },
  'an ancient elliptical galaxy of 10 thousand stars': { seed: 21, type: 'elliptical', age: 'ancient', stars: 1e4 },
  'an irregular galaxy of 100 thousand stars': { seed: 21, type: 'irregular', stars: 1e5 },
  'a barred spiral galaxy of a trillion stars': { seed: 21, type: 'barred', stars: 1e12 }
};

// A galaxy's civilisations round the start, as plain data, read once per galaxy.
const read = new Map();
function around(cfg) {
  const key = JSON.stringify(cfg);
  if (!read.has(key)) read.set(key, part('galaxy').run(`(() => {
    genUniverse(${key}); const s0 = stub(U.start), idOf = x => x && x.id || x, home = idOf(U.homeCiv);
    const civs = U.pinned.filter(o => o.kind === 'empire').map(o => ({ id: o.id, sp: o.sp, name: o.name, color: o.color, n: o.n, cap: o.cap, ly: dist3(stub(o.cap), s0) }));
    const hw = {}; for (const k of MAJOR) hw[k] = { id: U.homeworld[k].id, lost: !!U.homeworld[k].lost, ly: dist3(stub(U.homeworld[k].id), s0) };
    return { civs, home, hw, species: U.species, start: U.start };
  })()`));
  return read.get(key);
}
const roster = part('catalog');

test('Every galaxy has the same 26 major species, and invents none of its own', () => {
  assert.deepEqual(roster.run('MAJOR'), MAJOR);
  const kept = roster.run('Object.keys(SP)').sort();
  assert.deepEqual(kept.filter(k => !MAJOR.includes(k)), MINOR.slice().sort(), 'freeholders, raiders, the Vesperi, and fauna are as they were, and are not major');
  const seen = [21, 31, 424242].map(seed => part('galaxy').run(`(() => { genUniverse(${seed});
    return { keys: Object.keys(SP).sort(), invented: Object.keys(SP).filter(k => SP[k].gen), major: MAJOR, species: MAJOR.map(k => SP[k]) }; })()`));
  for (const r of seen) {
    assert.deepEqual(r.keys, kept, 'a galaxy adds no species to the game');
    assert.deepEqual(r.invented, []);
    assert.deepEqual(r.major, MAJOR);
  }
  assert.deepEqual(seen[1].species, seen[0].species, 'galaxy 31 has the same peoples as galaxy 21');
  assert.deepEqual(seen[2].species, seen[0].species, 'galaxy 424242 has the same peoples as galaxy 21');
});

test('Every major species has a proper name, a common name, a mass, a height, a body type, a home, and exactly 2 traits, of which at most 1 is an etiquette', () => {
  const r = roster.run(`MAJOR.map(k => { const s = SP[k]; return { k, name: s.name, common: s.common, mass: s.mass, height: s.height, body: s.body,
    home: s.home, homeKinds: s.home.every(h => !!PK[h]), traits: s.traits, known: (s.traits || []).every(t => !!TRAITS[t]),
    etiquettes: (s.traits || []).filter(t => TRAITS[t] && TRAITS[t].etiq).length }; })`);
  assert.equal(r.length, 26);
  for (const s of r) {
    for (const f of ['name', 'common', 'body']) assert.ok(typeof s[f] === 'string' && s[f].trim().length > 1, `${s.k}: ${f} is ${JSON.stringify(s[f])}`);
    assert.notEqual(s.name, s.common, `${s.k}: the proper name and the common one differ`);
    for (const f of ['mass', 'height']) assert.ok(Number.isFinite(s[f]) && s[f] > 0, `${s.k}: ${f} is ${s[f]}`);
    assert.ok(Array.isArray(s.home) && s.home.length >= 1 && s.homeKinds, `${s.k}: a home of world kinds from the catalogue: ${JSON.stringify(s.home)}`);
    assert.equal(s.traits.length, 2, `${s.k}: traits ${JSON.stringify(s.traits)}`);
    assert.notEqual(s.traits[0], s.traits[1], `${s.k}: two different traits`);
    assert.ok(s.known, `${s.k}: every trait is in the catalogue of traits`);
    assert.ok(s.etiquettes <= 1, `${s.k} has ${s.etiquettes} etiquettes`);
  }
  // and a trait is a name and a sentence, found by its name
  const t = roster.run(`Object.values(TRAITS).map(t => ({ id: t.id, name: t.name, desc: t.desc }))`);
  assert.ok(t.length > 0);
  for (const x of t) assert.ok(x.name && x.desc && x.id, JSON.stringify(x));
});

test('5 of the major species are galactic: Humans, Ossrek, Sessari, Ommarin, and Enneth', () => {
  const r = roster.run(`({ flagged: MAJOR.filter(k => SP[k].galactic), list: Array.isArray(GALACTIC) ? GALACTIC.slice() : Object.keys(GALACTIC) })`);
  assert.deepEqual(r.flagged, GALACTIC);
  assert.deepEqual(r.list.slice().sort(), GALACTIC.slice().sort());
  assert.deepEqual(roster.run(`MAJOR.filter(k => SP[k].galactic).map(k => SP[k].name)`), ['Humans', 'Ossrek', 'Sessari', 'Ommarin', 'Enneth']);
});

test('A galaxy is cut into 12 sectors round its core, and a galactic species is at home in 6 of them, chosen from the seed', () => {
  const g = part('galaxy');
  // 12 sectors, by the angle of (x, y) round the core: a full turn, a degree at a time, fills each the same
  const turn = g.run(`({ n: SECTORS, by: Array.from({ length: 360 }, (_, d) => sectorOf({ x: 900 * Math.cos(d * Math.PI / 180), y: 900 * Math.sin(d * Math.PI / 180) })),
    far: Array.from({ length: 360 }, (_, d) => sectorOf({ x: 40000 * Math.cos(d * Math.PI / 180), y: 40000 * Math.sin(d * Math.PI / 180) })) })`);
  assert.equal(turn.n, 12);
  const counts = new Map(); for (const s of turn.by) counts.set(s, (counts.get(s) || 0) + 1);
  assert.deepEqual([...counts.keys()].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  for (const [s, n] of counts) assert.equal(n, 30, `sector ${s} spans 30 degrees`);
  assert.deepEqual(turn.far, turn.by, 'a sector is an angle: the distance from the core does not matter');
  // each galactic species is at home in 6 of them, and the seed chooses which
  const homes = [21, 31, 424242, 5].map(seed => g.run(`(() => { genUniverse({ seed: ${seed}, stars: 1e4 }); return U.homeSectors; })()`));
  for (const h of homes) {
    assert.deepEqual(Object.keys(h).sort(), GALACTIC.slice().sort(), 'a list of home sectors for each galactic species and no other');
    for (const sp of GALACTIC) {
      assert.equal(h[sp].length, 6, `${sp}`); assert.equal(new Set(h[sp]).size, 6, `${sp}: six different sectors`);
      for (const s of h[sp]) assert.ok(Number.isInteger(s) && s >= 0 && s <= 11, `${sp}: sector ${s}`);
    }
  }
  assert.ok(new Set(homes.map(h => JSON.stringify(h))).size === homes.length, 'different seeds choose different home sectors');
  const again = g.run(`(() => { genUniverse({ seed: 21, stars: 1e4 }); return U.homeSectors; })()`);
  assert.deepEqual(again, homes[0], 'the same seed chooses the same sectors');
  // the captain's own people, Human by default, are at home where the career starts
  const start = g.run(`(() => { genUniverse(21); return { at: sectorOf(stub(U.start)), homes: U.homeSectors[U.species] }; })()`);
  assert.ok(start.homes.includes(start.at), `Humans are at home in the start's sector ${start.at}: ${start.homes}`);
});

test('Every sector is home to at least 2 galactic species', () => {
  const g = part('galaxy');
  for (const seed of [21, 31, 424242, ...Array.from({ length: 24 }, (_, i) => i + 1)]) {
    const h = g.run(`(() => { genUniverse({ seed: ${seed}, stars: 1e4 }); return U.homeSectors; })()`);
    for (let s = 0; s < 12; s++) {
      const who = GALACTIC.filter(sp => h[sp].includes(s));
      assert.ok(who.length >= 2, `galaxy ${seed}, sector ${s}: only ${who.join(', ') || 'nobody'}`);
    }
  }
});

test('A galactic species has lost its homeworld in 1 galaxy in 2, by the seed; a lost homeworld is an abandoned world with ruins', () => {
  const g = part('galaxy'), seeds = Array.from({ length: 40 }, (_, i) => i + 1);
  const lost = Object.fromEntries(GALACTIC.map(sp => [sp, []]));
  for (const seed of seeds) {
    const hw = g.run(`(() => { genUniverse({ seed: ${seed}, stars: 1e4 }); return Object.fromEntries(MAJOR.map(k => [k, U.homeworld[k]])); })()`);
    for (const sp of GALACTIC) lost[sp].push(!!hw[sp].lost);
    for (const sp of OTHERS) assert.ok(!hw[sp].lost, `galaxy ${seed}: ${sp} is not galactic and has not lost its homeworld`);
  }
  for (const sp of GALACTIC) {
    const n = lost[sp].filter(Boolean).length;
    assert.ok(n >= 10 && n <= 30, `${sp} lost its homeworld in ${n} of 40 galaxies, about 1 in 2`);
  }
  // the same galaxy gives the same answer every time
  const twice = [part('galaxy'), part('galaxy', { seed: 99 })].map(p => p.run(`(() => { genUniverse({ seed: 7, stars: 1e4 }); return JSON.stringify(U.homeworld); })()`));
  assert.equal(twice[0], twice[1]);
  // a lost homeworld is an abandoned world with ruins; a kept one is lived on
  const s = part('system'), seen = { lost: 0, kept: 0 };
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const r = s.run(`(() => { genUniverse({ seed: ${seed}, stars: 1e4 }); return ${JSON.stringify(GALACTIC)}.map(sp => { const h = U.homeworld[sp], x = SYS(h.id);
      return { sp, lost: !!h.lost, status: x.status, ruins: x.locs.some(l => l.ruin) }; }); })()`);
    for (const h of r) {
      if (h.lost) { seen.lost++; assert.equal(h.status, 'abandoned', `galaxy ${seed}: the ${h.sp} homeworld`); assert.ok(h.ruins, `galaxy ${seed}: the ${h.sp} homeworld has ruins`); }
      else { seen.kept++; assert.notEqual(h.status, 'abandoned', `galaxy ${seed}: the ${h.sp} homeworld is lived on`); }
    }
  }
  assert.ok(seen.lost >= 5 && seen.kept >= 5, `${seen.lost} lost and ${seen.kept} kept homeworlds seen`);
});

test('Each of the other 21 major species has exactly 1 homeworld, of a kind it is at home on, where its own people are the natives', () => {
  const s = part('system');
  for (const seed of [21, 31]) {
    const r = s.run(`(() => { genUniverse(${seed}); return ${JSON.stringify(OTHERS)}.map(sp => { const h = U.homeworld[sp], x = SYS(h.id);
      return { sp, id: h.id, lost: !!h.lost, one: !Array.isArray(h) && typeof h.id === 'string' || typeof h.id === 'number',
        kinds: x.locs.filter(l => l.type === 'planet' && SP[sp].home.includes(l.kind)).length,
        natives: x.locs.filter(l => l.settle && (l.pops || []).some(p => p.sp === sp && p.origin === 'natives')).length,
        status: x.status }; }); })()`);
    assert.equal(r.length, 21);
    assert.equal(new Set(r.map(h => h.id)).size, 21, `galaxy ${seed}: no two species share a homeworld`);
    for (const h of r) {
      assert.ok(h.one && !h.lost, `galaxy ${seed}: ${h.sp} has one homeworld, still lived on`);
      assert.ok(h.kinds >= 1, `galaxy ${seed}: ${h.sp} homeworld has no world of a kind it is at home on`);
      assert.ok(h.natives >= 1, `galaxy ${seed}: no ${h.sp} native settlement in their homeworld system`);
      assert.notEqual(h.status, 'abandoned', `${h.sp}`);
    }
  }
});

test('A civilisation founded by a galactic species has its capital in one of that species\' 6 home sectors; one founded by any other species has its capital within 70 light-years of that species\' homeworld', () => {
  const s = part('system'), kinds = { galactic: 0, other: 0 };
  for (const seed of [21, 31]) {
    const r = s.run(`(() => { genUniverse(${seed});
      for (const id of region(U.start, 9, 1500)) SYS(id); // walk the neighbourhood so every civilisation there is founded
      const all = new Map(); for (const o of U.pinned) if (o.kind === 'empire') all.set(o.id, o);
      for (const e of U.emp.values()) if (e) all.set(e.id, e);
      return [...all.values()].map(o => ({ id: o.id, sp: o.sp, galactic: !!SP[o.sp].galactic, sector: sectorOf(stub(o.cap)), homes: U.homeSectors[o.sp] || null,
        ly: dist3(stub(o.cap), stub(U.homeworld[o.sp].id)) })); })()`);
    assert.ok(r.length > 0, `galaxy ${seed}: no civilisations found round the start`);
    kinds.galactic += r.filter(c => c.galactic).length; kinds.other += r.filter(c => !c.galactic).length;
    for (const c of r) {
      if (c.galactic) assert.ok(c.homes.includes(c.sector), `galaxy ${seed}: ${c.id} (${c.sp}) has its capital in sector ${c.sector}, not in ${c.homes}`);
      else assert.ok(c.ly <= 70, `galaxy ${seed}: ${c.id} (${c.sp}) has its capital ${c.ly.toFixed(1)} ly from its homeworld`);
    }
  }
  assert.ok(kinds.galactic > 0 && kinds.other > 0, `civilisations of both kinds of founder were checked: ${JSON.stringify(kinds)}`);
});

test('8 to 10 civilisations stand round the start, the captain\'s own among them, each with a capital within 45 light-years of the start, in a galaxy of any size from 10 thousand stars to a trillion', () => {
  for (const [name, cfg] of Object.entries(GALAXIES)) {
    const r = around(cfg);
    assert.ok(r.civs.length >= 8 && r.civs.length <= 10, `${name}: ${r.civs.length} civilisations`);
    assert.ok(r.civs.some(c => c.id === r.home), `${name}: the captain's own civilisation is one of them`);
    assert.equal(r.civs.find(c => c.id === r.home).cap, r.start, `${name}: its capital is the start`);
    for (const c of r.civs) assert.ok(c.ly <= 45, `${name}: ${c.name}'s capital is ${c.ly.toFixed(1)} ly from the start`);
  }
});

test('The captain\'s own civilisation is sized for 45 systems; the others round the start are sized for 12 to 120 systems, the largest for at least 100 and the smallest for at most 20', () => {
  for (const [name, cfg] of Object.entries(GALAXIES)) {
    const r = around(cfg), mine = r.civs.find(c => c.id === r.home), others = r.civs.filter(c => c.id !== r.home).map(c => c.n);
    assert.equal(mine.n, 45, name);
    assert.ok(others.length > 0, name);
    assert.ok(Math.min(...others) >= 12 && Math.max(...others) <= 120, `${name}: sized ${others.join(', ')}`);
    assert.ok(Math.max(...others) >= 100, `${name}: the largest is ${Math.max(...others)}`);
    assert.ok(Math.min(...others) <= 20, `${name}: the smallest is ${Math.min(...others)}`);
  }
});

test('At least 5 different species founded the civilisations round the start, and no two of those civilisations share a name or a colour', () => {
  for (const [name, cfg] of Object.entries(GALAXIES)) {
    const r = around(cfg);
    assert.ok(new Set(r.civs.map(c => c.sp)).size >= 5, `${name}: founded by ${r.civs.map(c => c.sp).join(', ')}`);
    assert.ok(r.civs.every(c => MAJOR.includes(c.sp)), `${name}: every founder is a major species`);
    assert.equal(new Set(r.civs.map(c => c.name)).size, r.civs.length, `${name}: names ${r.civs.map(c => c.name).join(', ')}`);
    assert.equal(new Set(r.civs.map(c => c.color.toLowerCase())).size, r.civs.length, `${name}: colours ${r.civs.map(c => c.color).join(', ')}`);
  }
});

test('The homeworlds of 8 species that are not galactic lie 18 to 70 light-years from the start', () => {
  for (const [name, cfg] of Object.entries(GALAXIES)) {
    const r = around(cfg), near = OTHERS.filter(k => r.hw[k].ly >= 18 && r.hw[k].ly <= 70);
    assert.ok(near.length >= 8, `${name}: ${near.length} of the 21 lie 18 to 70 ly from the start: ${OTHERS.map(k => k + ' ' + r.hw[k].ly.toFixed(0)).join(', ')}`);
  }
});

test('A career starts docked at the capital of a civilisation founded by the captain\'s species; for a species that is not galactic, that capital is in its homeworld\'s system', () => {
  const g = part('port'), wrong = [], AT = [{ seed: 21 }, { seed: 5, stars: 1e4, type: 'elliptical', age: 'ancient' }, { seed: 77, type: 'irregular', stars: 1e5 }];
  for (const cfg of AT) for (const species of MAJOR) {
    const c = JSON.stringify(Object.assign({}, cfg, { species })), at = `galaxy ${JSON.stringify(cfg)}, ${species}`;
    const r = g.run(`(() => { beginCareer(${c}); const own = ORG(U.homeCiv.id || U.homeCiv);
      return { sp: G.p.sp, species: U.species, founder: own.sp, docked: G.mode === 'dock', at: PORT.loc && PORT.loc.sys, people: PORT.loc && PORT.loc.sp, tether: !!PORT.tether, cap: own.cap, start: U.start,
        home: U.homeworld[${JSON.stringify(species)}].id, galactic: !!SP[${JSON.stringify(species)}].galactic, sector: sectorOf(stub(own.cap)), sectors: U.homeSectors[${JSON.stringify(species)}] || null }; })()`);
    assert.equal(r.sp, species, `${at}: the captain's species`); assert.equal(r.species, species, at);
    assert.equal(r.founder, species, `${at}: the civilisation she belongs to was founded by her own species`);
    assert.ok(r.docked, `${at}: docked`);
    assert.equal(r.at, r.cap, `${at}: docked in the capital's system`); assert.equal(r.cap, r.start, at);
    if (r.people !== species) wrong.push(`${at}: docked at a settlement of ${r.people}`);
    if (r.tether) wrong.push(`${at}: held to a cargo tether on day 0`);
    if (r.galactic) assert.ok(r.sectors.includes(r.sector), `${at}: the capital's sector ${r.sector} is one of its home sectors`);
    else assert.equal(r.at, r.home, `${at}: the capital is in the homeworld's system`);
  }
  assert.deepEqual(wrong, [], 'a captain starts at a settlement of her own people, never on a cargo tether');
});

test('A new game\'s captain is Human; Advanced World Generation offers each of the 26 major species and Random, and Random picks 1 of the 26 from the seed', () => {
  const g = part('port');
  assert.equal(g.run('GEN_DEFAULT.species'), 'human');
  const fresh = g.run(`(() => { newGame(21); return { sp: G.p.sp, species: U.species }; })()`);
  assert.deepEqual(fresh, { sp: 'human', species: 'human' });
  const offered = g.run(`Object.keys(GENOPT.species[1])`);
  assert.deepEqual(offered.slice().sort(), [...MAJOR, 'random'].sort(), 'each major species and Random, and nothing else');
  // Random: one of the 26, the same one for the same seed, and not always the same one
  const pick = seed => g.run(`(() => { genUniverse({ seed: ${seed}, stars: 1e4, species: 'random' }); return U.species; })()`);
  const picks = Array.from({ length: 30 }, (_, i) => pick(i + 1));
  for (const p of picks) assert.ok(MAJOR.includes(p), `Random picked ${p}`);
  assert.ok(new Set(picks).size >= 8, `30 seeds picked only ${new Set(picks).size} different species`);
  assert.deepEqual(Array.from({ length: 30 }, (_, i) => pick(i + 1)), picks, 'the same seed picks the same species');
  assert.equal(part('port', { seed: 77 }).run(`(() => { genUniverse({ seed: 5, stars: 1e4, species: 'random' }); return U.species; })()`), pick(5));
  // and a captain made Random by the seed begins as that species
  const dice = part('port').run(`(() => { beginCareer({ seed: 424242, stars: 1e4, species: 'random' }); return { sp: G.p.sp, species: U.species }; })()`);
  assert.equal(dice.sp, dice.species); assert.ok(MAJOR.includes(dice.sp));
});
