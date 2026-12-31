'use strict';
// The right word (tests/stories/the-right-word.feature): the rules of the story that live in the game, each in the
// part of the game that holds it, with no page, and each titled with its rule. Rules 1, 2, and 5 (the word tools of
// js/core) are in core.test.js, and rule 4 (natives) in who-lives-here.test.js.
//   part('system')       rules 3 and 9: the names the galaxy makes
//   part('society')      rule 13: the contracts to carry passengers
//   part('flight')       rule 11: what the stargazers say
//   part('port')         rules 6, 7, 8, and 10: a count of 1, a crate of one good, a people named in a sentence, and in the cheat codes
//   part('encyclopedia') rules 8 and 12: a people before a noun, and the first line of an organisation's entry
// What the crew page, the cantina, the board, and the console show is held by the story's scenarios.
// The tools these tests look for, for whoever builds them:
//   article(word), aan(word), plural(n, one, many)  in js/core/text.js (core.test.js)
//   peopleAdj(sp) in js/catalog/species.js: 'Human', 'Freeholder', 'Quiet', and 'Raider' for those 4 peoples, SP[sp].name for the rest
//   peopleInText(sp) in js/system/residents.js: 'Humans', 'Freeholders', 'the Quiet', 'the Skeer'; that is what the texts below read
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { part, ROOT } = require('../harness');
const { society, flight, rule } = require('../rules');

// Every people a person can meet in a sentence: the 26 major species, the Freeholders, and the Vesperi.
const MAJOR = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'kiriit', 'hyrrha', 'burrin',
  'gorrum', 'sulaan', 'pirrik', 'chelth', 'tasseth', 'nereth', 'skeer', 'baruun', 'ilsaru', 'dvae', 'tirrim', 'lhum', 'ulvaar'];
const PEOPLES = MAJOR.concat(['free', 'vesper']);
// The four peoples whose names are plurals, with the word that describes one of them, and what their names are today.
const ADJ = { human: 'Human', free: 'Freeholder', quiet: 'Quiet', raider: 'Raider' }, PLURAL = { human: 'Humans', free: 'Freeholders', quiet: 'The Quiet', raider: 'Raiders' };
const sentences = t => t.split(/(?<=[.!?])\s+/);

// ---------- names (rules 3 and 9) ----------
// Every name a galaxy makes round its start: the organisations (and every one it made on the way), the systems, and the
// places in them.
const namesAround = (g, seed) => g.play(seed => {
  genUniverse(seed);
  const out = [];
  for (const sid of region(U.start, 6, 2500)) { polOf(sid); const s = SYS(sid); out.push(s.name); for (const l of s.locs) { out.push(l.name); if (l.sname) out.push(l.sname); } }
  for (const o of Object.values(U.orgs)) out.push(o.name);
  return out.filter(Boolean);
}, seed);
// The names of the governments of the systems within 6 jumps of the start.
const governments = (g, seed) => g.play(seed => {
  genUniverse(seed);
  const out = [];
  for (const sid of region(U.start, 6, 2500)) for (const id of polOf(sid).govs) if (ORG(id).kind === 'govt') out.push(ORG(id).name);
  return [...new Set(out)];
}, seed);

test('In a name the galaxy makes, "of" and "the" are small everywhere but as its first word: 0 names within 6 jumps of the start in galaxies 21, 424242, and 7 have " Of " or " The " inside them', () => {
  const g = part('system'), bad = [];
  let small = 0, leading = 0;
  for (const seed of [21, 424242, 7]) {
    const names = namesAround(g, seed);
    assert.ok(names.length > 300, `${names.length} names in galaxy ${seed}`);
    for (const n of names) {
      if (/\s(Of|The)\b/.test(n)) bad.push(`${seed}: ${n}`);
      if (/\s(of|the)\s/.test(n)) small++;
      if (/^The\s/.test(n)) leading++;
      assert.ok(!/^(of|the)\s/.test(n), `${n} begins with a small word`);
    }
  }
  assert.deepEqual([...new Set(bad)].slice(0, 12), [], 'names with a capital "Of" or "The" inside them');
  // beside the rule: the words are kept as small ones, and a "The" that begins a name keeps its capital
  assert.ok(small > 20, `${small} names say "of" or "the" in small letters`);
  assert.ok(leading >= 1, 'a name that begins with "The" is still there, with its capital');
  assert.equal(g.run('U.orgs.wake.name'), 'The Ashen Wake');
  // and the names are made so at their source: no pattern that the galaxy makes a name from has them either
  const patterns = [];
  for (const f of ['js/catalog/organisations.js', 'js/galaxy/organisations.js', 'js/galaxy/politics.js']) {
    for (const m of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/'([^'\n]*%[SAN][^'\n]*)'/g)) patterns.push(m[1]);
  }
  assert.ok(patterns.length > 20, `${patterns.length} patterns of names found`);
  assert.deepEqual(patterns.filter(p => /\S\s(Of|The)\b/.test(p)), [], 'patterns of names with a capital "Of" or "The" inside them');
  assert.ok(patterns.some(p => /\sof\s/.test(p)), 'a pattern says "of" in small letters');
  // ... nor does a name made in a template string of js/galaxy or js/system: `${...} Of ${s.name}` of the ice-holds is the one that was
  const templates = [];
  for (const dir of ['js/galaxy', 'js/system']) for (const f of fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith('.js'))) {
    fs.readFileSync(path.join(ROOT, dir, f), 'utf8').split('\n').forEach((line, i) => { if (/(\S|\}) (Of|The) (\$\{|%[SAN])/.test(line)) templates.push(`${dir}/${f}:${i + 1}: ${line.trim().slice(0, 100)}`); });
  }
  assert.deepEqual(templates, [], 'templates of names with a capital "Of" or "The" inside them');
});

test('An ice-hold\'s government is named with a small "of": in galaxy 424242, within 20 jumps of the start, "Deep Hold of Shapridar" is one, and no name has " Of " inside it', () => {
  const g = part('system');
  const names = g.play(seed => {
    genUniverse(seed);
    for (const sid of region(U.start, 20, 6000)) polOf(sid);
    for (const sid of region(U.start, 20, 6000)) SYS(sid);
    return Object.values(U.orgs).map(o => o.name);
  }, 424242);
  assert.ok(names.length > 300, `${names.length} organisations`);
  assert.deepEqual([...new Set(names.filter(n => /\s(Of|The)\b/.test(n)))].slice(0, 8), [], 'organisations with a capital "Of" or "The" inside the name');
  assert.ok(names.includes('Deep Hold of Shapridar'), names.filter(n => /Shapridar/.test(n)).join() || 'no Shapridar');
});

test('0 governments within 6 jumps of the start in galaxies 5, 6, and 37 have a name that starts with "Humans "', () => {
  const g = part('system'), got = {};
  for (const seed of [5, 6, 37]) got[seed] = governments(g, seed);
  for (const seed of [5, 6, 37]) assert.ok(got[seed].length >= 15, `${got[seed].length} governments in galaxy ${seed}`);
  // not "Humans Commune of Bello": the name of a people that is a plural is not a describing word, and neither is any other plural
  const plurals = Object.values(PLURAL), bad = [];
  for (const seed of [5, 6, 37]) for (const n of got[seed]) if (plurals.some(p => n.startsWith(p + ' '))) bad.push(`${seed}: ${n}`);
  assert.deepEqual(bad, [], 'governments named for the plural of a people');
  // beside the rule: they are named for one of the people, by its describing word
  assert.ok(got[5].includes('Human Commune of Bello'), got[5].filter(n => /Bello/.test(n)).join());
  assert.ok(got[6].includes('Human Uxdunrha Authority'), got[6].filter(n => /Uxdunrha/.test(n)).join());
  assert.ok(got[37].includes('Human Ithsar Council'), got[37].filter(n => /Ithsar/.test(n)).join());
  // and a people that has no describing word of its own is still named by its name
  assert.ok(got[6].includes('Tasseth Syndics of Senoris'), got[6].filter(n => /Senoris/.test(n)).join());
});

// ---------- the contracts (rules 6 and 13) ----------
const boards = {};
const board = seed => boards[seed] || (boards[seed] = (() => { const s = society(seed); s.fresh(); return s.play(() => KIT.posted(4, [0, 10, 20])); })());
const SEEDS = [21, 424242, 7];
// galaxy 5 on day 35: the board of Morgol Visitor Concourse, 2 jumps from the start, has a courier contract that gets there "about 1 day sooner"
const lateBoard = (() => { let b; return () => b || (b = (() => { const s = society(5); s.fresh(); return s.play(() => KIT.posted(4, [35])); })()); })();
const ONE = ['a pilgrim', 'a refugee', 'a surveyor', 'a touring singer', 'a brood-auditor', 'a honeymooner', 'a very quiet diplomat'];
const SEVERAL = ['pilgrims', 'refugees', 'surveyors', 'a touring choir', 'brood-auditors', 'honeymooners', 'very quiet diplomats'];

test('A contract to transport 1 passenger names one person, and one to transport 2, 3, or 4 names several, by the 7 pairs above', () => {
  const seen = { one: new Set(), several: new Set() }, counts = new Set(), wrong = [];
  for (const seed of SEEDS) for (const j of board(seed)) {
    const m = /^Transport (\d+) passengers? \((.+?)\) to /.exec(j.desc);
    if (!m) continue;
    const n = +m[1], who = m[2];
    assert.equal(n, j.pax, `${j.desc} is for ${j.pax} passengers`);
    counts.add(n);
    const set = n === 1 ? ONE : SEVERAL;
    if (!set.includes(who)) wrong.push(`${n} passenger${n > 1 ? 's' : ''} (${who})`);
    else seen[n === 1 ? 'one' : 'several'].add(who);
  }
  assert.deepEqual([...counts].sort(), [1, 2, 3, 4], 'the numbers of passengers on the boards');
  assert.deepEqual([...new Set(wrong)], [], 'contracts that name the wrong words for their number of passengers');
  // every kind turns up, in both forms, so that no pair is left out or kept to 1 form
  assert.deepEqual([...seen.one].sort(), ONE.slice().sort(), 'the words for 1 passenger, as the boards use them');
  assert.deepEqual([...seen.several].sort(), SEVERAL.slice().sort(), 'the words for several, as the boards use them');
});

test('0 contracts, notices, and lines of salvage read "1" and then a plural', () => {
  // 1, then up to 2 words with a plural at the end ("1 days", "1 free berths", "1 sealed crates")
  const ONEPLURAL = /(?<![\d.,])1 (?!crate of\b)(?:(?:free|sealed) )?[A-Za-z][A-Za-z-]*s\b/;
  // the contracts: every board within 4 jumps of the start on days 0, 10, and 20 of three galaxies
  const descs = [];
  for (const seed of SEEDS) for (const j of board(seed)) descs.push(j.desc);
  const late = lateBoard().map(j => j.desc);
  descs.push(...late);
  assert.ok(descs.length > 3000, `${descs.length} contracts read`);
  // "1 free berth." is said by a passenger contract and by a tour on its own, and neither says "1 free berths"
  for (const type of ['passenger', 'tour']) {
    const mine = SEEDS.flatMap(seed => board(seed)).filter(j => j.type === type);
    assert.ok(mine.some(j => /Needs 1 free berth\./.test(j.desc)), `a ${type} contract says "Needs 1 free berth."`);
    assert.deepEqual(mine.filter(j => /\b1 free berths/.test(j.desc)).map(j => j.desc), [], `${type} contracts that need "1 free berths"`);
  }
  assert.deepEqual([...new Set(descs.filter(d => ONEPLURAL.test(d)).map(d => d.replace(/^(.{0,90}).*$/, '$1')))].slice(0, 5), [], 'contracts that count 1 of a plural');
  assert.ok(late.some(d => /about 1 day sooner\./.test(d)), 'galaxy 5 on day 35 has a courier contract that gets there about 1 day sooner');
  // the boards do give a count of 1, and give it the singular
  for (const word of ['1 stargazer ', '1 passenger (', '1 free berth.']) assert.ok(descs.some(d => d.includes(word)), `a contract says "${word}"`);
  // the notices and the lines of salvage, of a captain in port
  const p = part('port');
  const r = p.play(() => {
    beginCareer(21); PORT.castOff();
    const out = { customs: {}, news: [], rest: [], salvage: [] };
    // customs: a lawful port that searches the hold, with 1 and with 2 of the dreamspore in it
    const l = PORT.loc || locById(G.p.lastDock);
    ORG(l.owner).law = 'L';
    for (const q of [1, 2]) {
      for (let i = 0; i < 200 && !out.customs[q]; i++) { G.p.cargo = { narc: q }; G.p.credits = 5000; PORT.notes = []; PORT.tether = false; arrive(l); const t = PORT.notes.find(n => /^Customs/.test(n)); if (t) out.customs[q] = t; }
    }
    // news that arrives by lightlag, a day after it happened
    G.mode = 'fly'; F.quiet = false; F.msgs = []; G.known = {};
    G.events.push({ id: 'test:news', t: G.day - 1, sys: G.sys, type: 'test', text: 'Something happened.', dur: 0 });
    dailyTick();
    out.news = F.msgs.map(m => m.text).filter(t => /News arrives .*Something happened/.test(t));
    return out;
  });
  assert.equal(r.customs[1], 'Customs found 1 unit of dreamspore. Confiscated, fined 340 cr.');
  assert.match(r.customs[2], /^Customs found 2 units of dreamspore\. Confiscated, fined 380 cr\.$/);
  assert.deepEqual(r.news.map(t => t.replace(/: .*/, '')), ['News arrives (1 day old)']);
  const lines = [...salvage(p).map(x => x.text), ...landing(p).map(x => x.text)];
  assert.ok(lines.length > 50, `${lines.length} lines of salvage`);
  assert.deepEqual(lines.filter(t => ONEPLURAL.test(t)), [], 'lines of salvage that count 1 of a plural');
  // and by reading every script: a value written straight before " days", " jumps", " crates", " berths", or " rations" says it with
  // plural() unless the value can never be 1
  const NEVER_1 = { // file and value: why it is never 1
    'js/gui/panels/yard.js HYPERLIGHT': 'a rule of the game: 10 days a light-year',
    'js/gui/map/draw.js MAP_HOPS': 'a rule of the game: 7 jumps',
    'js/gui/panels/ship.js MUTINY.days': 'a rule of the game: 3 days',
    'js/society/contracts.js j.qty': 'a delivery is 4 to 25 crates (r.int(4, 25))',
    'js/port/shipyard.js h.crew': 'the smallest hull in the catalogue has 2 berths',
    'js/gui/panels/cantina.js Math.round(G.day - e.t)': 'news is "too stale" only from NEWS_STALE (90) days on',
    'js/core/text.js fmt(d)': 'ago() says "1 day ago" itself before it says "days ago"'
  };
  const bare = [], seen = new Set();
  const scan = dir => { for (const f of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${f.name}`;
    if (f.isDirectory()) scan(rel);
    else if (f.name.endsWith('.js')) for (const m of fs.readFileSync(path.join(ROOT, rel), 'utf8').matchAll(/\$\{((?:[^{}`]|\{[^{}]*\})*)\} (days|jumps|crates|berths|rations)\b/g)) {
      const at = `${rel} ${m[1]}`; seen.add(at);
      if (!NEVER_1[at] && !/ === 1 \? /.test(m[1])) bare.push(`${at} ${m[2]}`);
    }
  } };
  scan('js');
  assert.deepEqual(Object.keys(NEVER_1).filter(k => !seen.has(k)), [], 'places in the list that are gone from the scripts');
  assert.deepEqual(bare, [], 'places that write a count before "days", "jumps", "crates", "berths", or "rations" without plural()');
});

// ---------- salvage (rules 6 and 7) ----------
// With room in the hold for 1 thing more, a wreck or a landing hands over 1 of what it gives, and says so.
// The wreck gives from 4 goods by its seed, and a landing from its kind of world: a landing with a hazard far below
// 0 (nothing but a test makes one) gives 1 to 6 less than it would, and so 1 about as often as any count.
const salvage = p => p.play(() => {
  beginCareer(21); PORT.castOff();
  const out = [], st = pstats();
  for (let seed = 1; seed <= 120; seed++) {
    G.p.cargo = { water: st.cargo - 1 }; G.looted = {}; G.hints = {};
    const l = { id: 'test:wreck' + seed, type: 'derelict', name: 'Test wreck', sys: G.sys, seed, tier: 1 };
    const b = PORT.board(l);
    for (const t of b.salvage || []) out.push({ text: t, free: st.cargo - cargoUsed() });
  }
  return out.filter(x => !/ cr /.test(x.text) && !/^flight recorder/.test(x.text));
});
const landing = p => p.play(() => {
  beginCareer(21); PORT.castOff();
  const out = [], st = pstats();
  // a planet of the galaxy, made over into each kind of world in turn
  const l = region(U.start, 6, 2500).flatMap(id => SYS(id).locs).find(x => x.type === 'planet' && !x.settle && !x.primitive);
  const was = { kind: l.kind, hazard: l.hazard };
  for (const kind of Object.keys(EXPO)) {
    l.kind = kind; l.hazard = -4;
    for (let i = 0; i < 80; i++) {
      G.p.cargo = {}; G.expo = {}; G.surveyed = {}; G.p.morale = 100;
      for (const t of PORT.expedition(l.id, groundless(l))) if (/^Recovered /.test(t)) out.push({ text: t, kind });
    }
  }
  Object.assign(l, was);
  return out;
});

test('In a wreck or on a landing, 1 of any good reads "1 crate of" it', () => {
  const p = part('port');
  const goods = p.run('Object.fromEntries(Object.entries(GOOD).map(([id, g]) => [id, g.name.toLowerCase()]))');
  const names = Object.values(goods);
  // a wreck: the 1 thing it gives (the hold has room for 1) is a crate of it, whether the good's name is a plural or not
  const wreck = salvage(p).map(x => x.text);
  const ones = wreck.filter(t => /^1 /.test(t)), found = new Set();
  assert.ok(ones.length >= 20, `${ones.length} lines of 1 thing from a wreck`);
  for (const t of ones) {
    const m = /^1 crate of (.+)$/.exec(t);
    assert.ok(m && names.includes(m[1]), `"${t}" is "1 crate of" a good`);
    if (m) found.add(m[1]);
  }
  assert.ok(['machinery', 'electronics', 'data cores', 'medicines'].every(n => found.has(n)), `crates of ${[...found].join(', ')}: a wreck gives each of the 4 goods`);
  // a landing: each kind of world, and the goods it gives
  const down = landing(p), ground = new Set();
  const give = p.run('EXPO');
  for (const x of down) {
    const m = /^Recovered (\d+) (.+)\.$/.exec(x.text);
    assert.ok(m, x.text);
    if (+m[1] === 1) { assert.match(x.text, /^Recovered 1 crate of (.+)\.$/, `${x.text} on a ${x.kind} world`); ground.add(/crate of (.+)\.$/.exec(x.text)[1]); }
    else assert.match(x.text, new RegExp(`^Recovered ${m[1]} (crates of )?(${names.map(n => n.replace(/[-]/g, '\\-')).join('|')})\\.$`), `${x.text}: more than 1 is counted as it was`);
  }
  const wanted = new Set(Object.values(give).flat().map(id => goods[id]));
  assert.deepEqual([...ground].sort(), [...wanted].sort(), 'a crate of each good that a landing gives');
  // beside the rule: a landing that gives more than 1 of a good counts it as it did
  assert.ok(down.some(x => /^Recovered [2-9] /.test(x.text)), 'a landing gives more than 1 of a thing');
});

// ---------- natives, peoples, and capitals (rules 8, 10, 11, and 12) ----------
// A people as a sentence has it, whatever its name is: Humans, Freeholders, the Quiet, the Skeer.
const asIn = (k, name) => k === 'human' || k === 'free' ? name : /^The /.test(name) ? 't' + name.slice(1) : 'the ' + name;

test('A notice of a new people, a word of advice about one, and a rumour of one that has not left the ground name Humans and Freeholders with 0 "the" before them, and every other people with exactly 1', () => {
  const p = part('port');
  const r = p.play(keys => {
    beginCareer(21);
    const l = PORT.loc, out = {};
    const near = [...bfs(l.sys, 4, 120).keys()], other = near.find(id => id !== l.sys);
    for (const k of keys) {
      const had = SP[k].etiq; if (!SP[k].etiq) SP[k].etiq = 'hail'; // a word of advice is told of a people that keeps a custom
      G.codex = {}; F.msgs = []; contactPeoples({ owner: null, peoples: [{ sp: k }] });
      const logged = F.msgs.map(m => m.text);
      SYS(other).peoples = [{ sp: k, share: 1, origin: 'settlers' }]; delete SYS(other).primitive;
      G.etiqKnown = {}; const tip = makeRumors(l, 400).filter(x => x.k === 'tip' && x.sp === k).map(x => x.t);
      SYS(other).peoples = []; SYS(other).primitive = k; delete G.visited[other];
      G.etiqKnown = {}; const lore = makeRumors(l, 400).filter(x => x.k === 'lore' && x.sp === k).map(x => x.t);
      delete SYS(other).primitive;
      out[k] = { name: SP[k].name, logged, tip, lore };
      SP[k].etiq = had;
    }
    return out;
  }, PEOPLES);
  const bad = [];
  for (const k of PEOPLES) {
    const { name, logged, tip, lore } = r[k], as = asIn(k, name);
    if (logged.join('|') !== `New species logged: ${as}.`) bad.push(`new: ${logged}, expected "${as}"`);
    if (tip.length !== 1 || !tip[0].startsWith(`A word of advice about ${as}: `)) bad.push(`advice: ${tip[0]}, expected "${as}"`);
    if (lore.length !== 1 || !lore[0].includes(`where ${as} haven't left the ground yet`)) bad.push(`rumour: ${lore[0]}, expected "${as}"`);
  }
  assert.deepEqual(bad, []);
});

test('Before a noun, and for 1 person, a people is named by its adjective (Human, Freeholder, Quiet, and Raider): 0 scans, ruins, and worlds before spaceflight say "Humans", "Freeholders", "The Quiet", or "Raiders" there', () => {
  const e = part('encyclopedia');
  const adj = Object.fromEntries(['human', 'free', 'quiet', 'raider', 'ossrek', 'skeer', 'vesper', 'kesh'].map(k => [k, ADJ[k] || e.run(`SP.${k}.name`)]));
  const r = e.play(keys => {
    beginCareer(21); PORT.castOff();
    const out = { scan: {}, ruin: {}, world: {} }, h = HULL.wren || Object.values(HULL)[0];
    for (const k of keys) {
      // a scan of a ship of the people
      const ship = { kind: 'npc', fac: k, org: 'wake', role: 'trader', h, name: 'Test', size: h.size, x: P.x + 100, y: P.y, vx: 0, vy: 0, a: 0, armor: 100, shield: 0, maxArmor: 100, maxShield: 0, weapon: 'pulse' };
      F.ents.push(ship); F.msgs = []; F.scan = { tgt: ship, t: 0, need: 1 }; scanTick(2);
      out.scan[k] = F.msgs.map(m => m.text).join(' ');
      // a ruin they built, as the wreck's story tells it
      SYS(G.sys).formerly = k; let story = '';
      for (let seed = 1; seed < 80 && !/built by/.test(story); seed++) { G.looted = {}; G.hints = {}; story = PORT.board({ id: 'test:ruin' + seed, type: 'derelict', ruin: true, name: 'Ruin', sys: G.sys, seed, tier: 1 }).story; }
      out.ruin[k] = story;
    }
    delete SYS(G.sys).formerly;
    // a world before spaceflight, in the Encyclopedia Galactica
    const bare = region(U.start, 6, 2500).find(id => { const s = SYS(id); return s.status !== 'abandoned' && !s.locs.some(l => l.settle); });
    for (const k of keys) {
      SYS(bare).primitive = k; G.visited[bare] = G.day;
      out.world[k] = JSON.stringify(ENC.get('system:' + bare).fields.filter(f => f.label === 'Settlements'));
    }
    delete SYS(bare).primitive;
    return out;
  }, Object.keys(adj));
  const bad = [];
  for (const k of Object.keys(adj)) {
    const a = adj[k], plural = PLURAL[k];
    if (!r.scan[k].includes(`, ${a} Wren Skiff.`)) bad.push(`scan of a ${k} ship: ${r.scan[k]}, expected "${a} Wren Skiff"`);
    if (!r.ruin[k].includes(`built by ${a} hands`)) bad.push(`ruin of the ${k}: ${r.ruin[k]}, expected "built by ${a} hands"`);
    if (!r.world[k].includes(`A pre-spaceflight ${a} world.`)) bad.push(`world of the ${k}: ${r.world[k]}, expected "A pre-spaceflight ${a} world."`);
    if (plural) for (const [what, text] of [['scan', r.scan[k]], ['ruin', r.ruin[k]], ['world', r.world[k]]]) if (text.includes(plural)) bad.push(`${what} of the ${k} says "${plural}": ${text}`);
  }
  assert.deepEqual(bad, []);
});

test('A government made for a people that has no civilisation is named by its adjective ("Human spacers", "Quiet spacers"), and a ship spawned for a people names it by its adjective, with 0 plurals', () => {
  const p = part('port');
  const r = p.play(() => {
    beginCareer(21); PORT.castOff();
    const out = { civ: {}, calm: {}, hot: {} };
    // no civilisation of any people is known, so each is given a government of its own
    const kinds = new Map(Object.values(U.orgs).map(o => [o, o.kind]));
    for (const o of kinds.keys()) if (o.kind === 'empire') o.kind = 'govt';
    for (const k of ['human', 'quiet', 'ossrek']) out.civ[k] = civOf(k).name;
    for (const [o, kind] of kinds) o.kind = kind;
    G.mode = 'fly';
    for (const k of ['human', 'quiet']) {
      G.rep = {}; out.calm[k] = runCheat('spawn calm ' + k).text;
      out.hot[k] = runCheat('spawn ' + k).text;
    }
    return out;
  });
  assert.match(r.calm.human, /^.+ \(Human\), a calm trader in no hurry, is 650 m away\.$/);
  assert.match(r.calm.quiet, /^.+ \(Quiet\), a calm trader in no hurry, is 650 m away\.$/);
  assert.match(r.hot.human, /^.+ \(Human\) drops out of nowhere, 650 m away, guns hot\.$/);
  assert.match(r.hot.quiet, /^.+ \(Quiet\) drops out of nowhere, 650 m away, guns hot\.$/);
  assert.deepEqual(r.civ, { human: 'Human spacers', quiet: 'Quiet spacers', ossrek: 'Ossrek spacers' });
});

rule(flight())('In each of the 3 lines a tour\'s stargazers prompt, 0 sentences start with a small letter', () => {
  const g = flight();
  g.fresh();
  const names = g.run('Object.values(STARCLASS).map(c => c.name)');
  assert.ok(names.length >= 8, `${names.length} kinds of star`);
  const lines = g.play(names => {
    const out = [], s = SYS(G.sys), suns = s.suns;
    for (const name of names) {
      s.suns = [0, 1, 2].map(() => ({ r: 0, st: { name } })); // 3 suns of one kind, all where the ship is
      G.jobs = [{ type: 'tour', sys: G.sys, suns: 3, seen: [], id: 'test:tour' }];
      P.x = 0; P.y = 0; F.msgs = []; tourTick();
      out.push({ name, said: F.msgs.map(m => m.text) });
    }
    s.suns = suns; G.jobs = [];
    return out;
  }, names);
  const bad = [];
  for (const { name, said } of lines) {
    assert.equal(said.length, 3, `${name}: the 3 lines of a tour`);
    said.forEach((t, i) => {
      assert.ok(t.endsWith(`(${i + 1} of 3 suns)`), t);
      assert.ok(t.toLowerCase().includes(name.toLowerCase()), `${t} names the sun, "${name}"`);
      for (const s of sentences(t)) if (/^[a-z]/.test(s)) bad.push(`${name}, line ${i + 1}: "${s}"`);
    });
  }
  assert.deepEqual(bad, [], 'sentences that start with a small letter');
  assert.equal(new Set(lines[0].said.map(t => t.replace(/ \(\d of 3 suns\)$/, ''))).size, 3, 'the 3 lines are 3 different lines');
});

test('In the first line of every organisation\'s entry, 0 sentences start with a small letter', () => {
  const e = part('encyclopedia'), bad = [], first = [];
  let count = 0, founders = 0;
  for (const seed of SEEDS) {
    const entries = e.play(seed => {
      beginCareer(seed);
      for (const sid of region(U.start, 6, 2500)) { polOf(sid); SYS(sid); }
      const out = [];
      for (const [id, o] of Object.entries(U.orgs)) {
        if (o.kind === 'fauna') continue; // not an organisation: it has no kind of its own to name
        G.codex[id] = 1;
        const ref = (o.kind === 'empire' ? 'civ:' : 'org:') + id, en = ENC.get(ref);
        if (en) out.push({ id, kind: o.kind, name: o.name, gist: en.gist });
      }
      return out;
    }, seed);
    for (const x of entries) {
      count++;
      for (const s of sentences(x.gist)) if (/^[a-z]/.test(s)) bad.push(`${seed}, ${x.name}: "${s}" in "${x.gist}"`);
      if (x.kind === 'govt') first.push(x.gist);
      if (x.kind === 'empire' && /Founded by/.test(x.gist)) { founders++; if (!/Founded by [^;]+; standing /.test(x.gist)) bad.push(`${x.name}: "${x.gist}" says "Founded by" and then a capital`); }
    }
  }
  assert.ok(count > 400, `${count} organisations`);
  assert.deepEqual(bad.slice(0, 8), [], 'sentences that start with a small letter');
  // beside the rule: after "Founded by Humans;" the small letter is right, and stays; and a government's line has its 2 sentences
  assert.ok(founders >= 10, `${founders} civilisations with founders`);
  assert.ok(first.length > 100 && first.every(t => /^System government, [^.]+\. Standing [^.]+\.$/.test(t)), first.find(t => !/^System government, [^.]+\. Standing [^.]+\.$/.test(t)));
});
