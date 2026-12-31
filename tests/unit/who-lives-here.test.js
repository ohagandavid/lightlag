'use strict';
// Who lives here, one rule at a time (tests/stories/who-lives-here.feature, rules 1 to 11): the port
// descriptors in the catalogue, and the rules of the overview's list of peoples, which live in
// js/system/residents.js (whoLives, peoplesShown, wholeShares, peopleInText). The drawing of that list
// (the "Who lives here" heading, the "Built by" row, the Peoples row, the gate map's panel) is the
// story's to check; here the rules are asked of the functions that hold them, with no page.
// Each test is named for its rule.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

const MAJOR = ['human', 'ossrek', 'sessari', 'ommarin', 'enneth', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'kiriit', 'hyrrha', 'burrin',
  'gorrum', 'sulaan', 'pirrik', 'chelth', 'tasseth', 'nereth', 'skeer', 'baruun', 'ilsaru', 'dvae', 'tirrim', 'lhum', 'ulvaar'];
const ROSTER = MAJOR.concat(['free', 'vesper']); // the roster's order: the 26, the Freeholders, the Vesperi
const sentences = t => t.split(/(?<=[.!?])\s+/);
const words = t => t.split(/\s+/).filter(Boolean);
const pop = (sp, share, origin = 'settlers') => ({ sp, share, origin });

// One game of galaxy 21 for the rules of the overview. It reads a port as plain data, so nothing
// from the game's realm needs copying; the ports here are made by hand.
const g = part('system');
g.run('genUniverse(21)');
const who = l => g.play(l => whoLives(l), l);
const shown = pops => g.play(p => peoplesShown(p), pops);
const whole = pops => g.play(p => wholeShares(p), pops);
const texts = g.run(`(() => { const o = {}; for (const k of ${JSON.stringify(ROSTER)}) o[k] = SP[k].port; return o; })()`);
const first = k => sentences(texts[k])[0];

test('Each of the 26 major species, the Freeholders, and the Vesperi has a port descriptor of exactly 3 sentences and 40 to 70 words', () => {
  const c = part('catalog');
  const got = c.run(`(() => { const o = {}; for (const k of ${JSON.stringify(ROSTER)}) o[k] = SP[k].port; return o; })()`);
  const bad = [];
  for (const k of ROSTER) {
    const t = got[k];
    if (typeof t !== 'string') { bad.push(`${k} has no port descriptor`); continue; }
    const n = sentences(t).length, w = words(t).length;
    if (n !== 3) bad.push(`${k} has ${n} sentences`);
    if (w < 40 || w > 70) bad.push(`${k} has ${w} words`);
  }
  assert.deepEqual(bad, []);
});

test("A port descriptor's opening sentence is at most 30 words and names its people: a major species by its proper name and its common name", () => {
  const c = part('catalog');
  const got = c.run(`(() => { const o = {}; for (const k of ${JSON.stringify(ROSTER)}) o[k] = { port: SP[k].port, proper: SP[k].proper, common: SP[k].common, name: SP[k].name }; return o; })()`);
  const bad = [];
  for (const k of ROSTER) {
    const { port, proper, common, name } = got[k];
    if (typeof port !== 'string') { bad.push(`${k} has no port descriptor`); continue; }
    const s = sentences(port)[0];
    if (words(s).length > 30) bad.push(`${k}'s opening sentence has ${words(s).length} words`);
    if (MAJOR.includes(k)) {
      if (!s.includes(proper)) bad.push(`${k}'s opening sentence lacks "${proper}"`);
      if (!s.includes(common)) bad.push(`${k}'s opening sentence lacks "${common}"`);
    } else if (!s.includes(name)) bad.push(`${k}'s opening sentence lacks "${name}"`);
  }
  assert.deepEqual(bad, []);
});

test('The overview describes the peoples who live at a port in order of share, largest first, whoever built it; 2 peoples with equal shares come in the roster\'s order', () => {
  // the builders, the Kesh, are the smallest share here, and the list is not in order as given
  const r = who({ sp: 'kesh', pops: [pop('kesh', 0.2, 'natives'), pop('tasseth', 0.3), pop('human', 0.5)] });
  assert.deepEqual(r.rows.map(x => x.sp), ['human', 'tasseth', 'kesh']);
  // five equal shares, given in the reverse of the roster's order
  const eq = who({ sp: 'vesper', pops: [pop('vesper', 0.2), pop('free', 0.2), pop('vashti', 0.2), pop('human', 0.2), pop('ossrek', 0.2)] });
  assert.deepEqual(eq.rows.map(x => x.sp), ['human', 'ossrek', 'vashti', 'free', 'vesper']);
});

test('The people with the largest share are described by all 3 sentences of their descriptor, and every other people by its opening sentence alone', () => {
  const r = who({ sp: 'kesh', pops: [pop('human', 0.6), pop('kesh', 0.3, 'natives'), pop('tasseth', 0.1, 'migrants')] });
  for (const k of ['human', 'kesh', 'tasseth']) assert.equal(typeof texts[k], 'string', `${k} has a descriptor`);
  assert.equal(sentences(texts.human).length, 3);
  assert.deepEqual(r.rows.map(x => x.text), [texts.human, first('kesh'), first('tasseth')]);
});

test('Every people living at a port has an entry in the overview and a line in its Peoples row, however small its share and however many there are: no list of peoples stops at 4', () => {
  const pops = [pop('human', 0.3), pop('ossrek', 0.2), pop('kesh', 0.15), pop('vashti', 0.1), pop('oru', 0.1), pop('thalm', 0.1), pop('skeer', 0.004), pop('free', 0.046)];
  const r = who({ sp: 'human', pops });
  assert.equal(r.rows.length, 8);
  assert.deepEqual(r.rows.map(x => x.sp).sort(), pops.map(p => p.sp).sort());
  // the Peoples row is drawn from peoplesShown: one line for each, the smallest too
  assert.equal(shown(pops).length, 8);
  assert.deepEqual(shown(pops).map(x => x.sp), r.rows.map(x => x.sp));
});

test('Each entry is headed by the people\'s name, its common name where it has one, its share as a whole percentage, and how it came there; a share below 1% reads "under 1%"', () => {
  // the builders are the Skeer, who live here, so their entry's heading also says so
  const r = who({ sp: 'skeer', pops: [pop('enneth', 0.62, 'settlers'), pop('kesh', 0.378, 'migrants'), pop('skeer', 0.002, 'refugees')] });
  assert.deepEqual(r.rows.map(x => x.head), [
    'Enneth (spiders) · 62% · settled here',
    'Kesh (brokers) · 38% · migrated here peacefully',
    'Skeer (limpets) · under 1% · arrived as refugees · built this place'
  ]);
  // a people with no common name has none; and all seven ways of coming there are said in the game's words
  const origins = { natives: 'natives of this system', settlers: 'settled here', migrants: 'migrated here peacefully', conquerors: 'arrived as conquerors',
    subjugated: 'natives, under conquest', refugees: 'arrived as refugees', citizens: 'natives, joined peacefully' };
  const peoples = ['enneth', 'kesh', 'vashti', 'oru', 'thalm', 'burrin', 'gorrum'], oks = Object.keys(origins);
  const seven = who({ sp: 'human', pops: oks.map((o, i) => pop(peoples[i], 0.2 - i * 0.02, o)) });
  seven.rows.slice(0, 7).forEach((x, i) => assert.ok(x.head.includes(` · ${origins[oks[i]]}`), `"${x.head}" says "${origins[oks[i]]}"`));
  const free = who({ sp: 'human', pops: [pop('human', 0.8), pop('free', 0.2, 'migrants')] });
  assert.equal(free.rows[1].head, 'Freeholders · 20% · migrated here peacefully');
});

test('A people marked as natives is called "natives of this system", and 0 ports say that a people evolved there', () => {
  // the words, for a people of any share, builders or not
  const r = who({ sp: 'skeer', pops: [pop('human', 0.5, 'settlers'), pop('enneth', 0.35, 'natives'), pop('skeer', 0.15, 'natives')] });
  assert.deepEqual(r.rows.map(x => x.head), [
    'Humans (humanoids) · 50% · settled here',
    'Enneth (spiders) · 35% · natives of this system',
    'Skeer (limpets) · 15% · natives of this system · built this place'
  ]);
  // and in every port within 6 jumps of the start, in 3 galaxies
  const w = part('system'), heads = [];
  for (const seed of [21, 424242, 7]) heads.push(...w.play(seed => {
    genUniverse(seed);
    return region(U.start, 6, 2500).flatMap(id => settlements(id)).flatMap(l => { const w = whoLives(l); return w.rows.map(x => ({ origin: x.origin, head: x.head, text: x.text })).concat([{ origin: 'count', head: 'the count', text: w.count || '' }]); });
  }, seed));
  const natives = heads.filter(x => x.origin === 'natives');
  assert.ok(heads.filter(x => x.origin === 'count' && x.text).length > 200, 'the sentence that counts the peoples is read for every port');
  assert.ok(natives.length >= 30, `${natives.length} peoples marked as natives`);
  assert.deepEqual(natives.filter(x => !x.head.includes(' · natives of this system')).map(x => x.head).slice(0, 5), [], 'natives called something else');
  assert.deepEqual(heads.filter(x => /evolved/i.test(x.head + ' ' + x.text)).map(x => x.head).slice(0, 5), [], 'ports that say a people evolved there');
  // beside the rule: the other ways of coming to a port keep their words
  assert.ok(heads.some(x => x.head.includes(' · settled here')) && heads.some(x => x.origin === 'subjugated' && x.head.includes(' · natives, under conquest')), 'the other words stay');
});

test('The overview counts the peoples living at the port in words, and says "most" of the largest only where its share is more than 50%', () => {
  const count = pops => who({ sp: 'human', pops }).count;
  assert.equal(count([pop('vashti', 1)]), 'Only the Vashti live here.');
  // more than half: "most"
  assert.match(count([pop('enneth', 0.62), pop('kesh', 0.2), pop('oru', 0.1), pop('thalm', 0.08)]), /^Four peoples live here, and most are Enneth\.$/);
  assert.match(count([pop('human', 0.501), pop('kesh', 0.3), pop('oru', 0.199)]), /^Three peoples live here, and most are Humans\.$/);
  assert.equal(count([pop('quiet', 0.7), pop('kesh', 0.3)]), 'Two peoples live here, and most are Quiet.');
  // exactly half is not more than half
  assert.equal(count([pop('human', 0.5), pop('kesh', 0.3), pop('oru', 0.2)]), 'Three peoples live here, and Humans are the largest of them.');
  // no more than half, and the largest is named as the game writes it in a sentence
  assert.equal(count([pop('kesh', 0.4), pop('human', 0.35), pop('oru', 0.15), pop('thalm', 0.1)]), 'Four peoples live here, and the Kesh are the largest of them.');
  assert.equal(count([pop('human', 0.5), pop('free', 0.5)]), 'Two peoples live here, and Humans are the largest of them.');
  assert.equal(count([pop('quiet', 0.4), pop('kesh', 0.35), pop('oru', 0.25)]), 'Three peoples live here, and the Quiet are the largest of them.');
  assert.equal(count([pop('free', 0.3), pop('vesper', 0.2), pop('quiet', 0.2), pop('human', 0.1), pop('kesh', 0.1), pop('oru', 0.1)]),
    'Six peoples live here, and Freeholders are the largest of them.');
});

test('The overview names the people who built the port in a "Built by" row, and marks their entry "built this place"', () => {
  const r = who({ sp: 'kesh', pops: [pop('human', 0.5), pop('kesh', 0.4, 'citizens'), pop('tasseth', 0.1, 'migrants')] });
  assert.equal(r.builders, 'kesh', 'the "Built by" row names the builders');
  assert.deepEqual(r.rows.map(x => x.builders), [false, true, false]);
  assert.deepEqual(r.rows.map(x => x.head.endsWith(' · built this place')), [false, true, false]);
  assert.equal(r.rows[1].head, 'Kesh (brokers) · 40% · natives, joined peacefully · built this place');
});

test('Builders who do not live at their port are described last, by their opening sentence, with no share', () => {
  const r = who({ sp: 'kesh', pops: [pop('tasseth', 0.3, 'migrants'), pop('human', 0.7)] });
  assert.deepEqual(r.rows.map(x => x.sp), ['human', 'tasseth', 'kesh']);
  const b = r.rows[2];
  assert.equal(b.builders, true);
  assert.equal(b.share, null);
  assert.equal(b.shown, null);
  assert.equal(b.head, 'Kesh (brokers) · built this place');
  assert.equal(b.text, first('kesh'));
  assert.equal(r.count, 'Two peoples live here, and most are Humans.', 'the builders are not counted among those who live here');
});

test('A port with no count of its own is described by the peoples of its system; where the system has none, the overview says "Nobody has counted who lives here." and describes the builders alone, by all 3 sentences', () => {
  const peoples = [pop('ossrek', 0.45, 'natives'), pop('kesh', 0.35, 'conquerors'), pop('human', 0.2, 'refugees')];
  const [a, b] = g.run('(() => region(U.start, 6, 500).slice(1, 3))()');
  g.play((id, p) => { SYS(id).peoples = p; }, a, peoples);
  const viaSystem = who({ sp: 'kesh', sys: a });
  assert.deepEqual(viaSystem.rows, who({ sp: 'kesh', pops: peoples }).rows);
  assert.deepEqual(viaSystem.rows.map(x => x.sp), ['ossrek', 'kesh', 'human']);
  // no count at the port, and none in the system
  g.play(id => { SYS(id).peoples = []; }, b);
  const nobody = who({ sp: 'kesh', sys: b });
  assert.equal(nobody.count, 'Nobody has counted who lives here.');
  assert.equal(nobody.rows.length, 1);
  assert.equal(nobody.rows[0].sp, 'kesh');
  assert.equal(nobody.rows[0].builders, true);
  assert.equal(nobody.rows[0].share, null);
  assert.equal(nobody.rows[0].text, texts.kesh);
});

test('The shares of the peoples living at a port add up to 100%: a port\'s own count is stored with shares that sum to 1, each people keeping its place and its proportion to the others, and it is shown as whole percentages that sum to exactly 100, where a share below 1% reads "under 1%" and counts for nothing', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  const total = rows => rows.reduce((a, x) => a + (x.shown === 'under 1%' ? 0 : parseInt(x.shown, 10)), 0);

  // made whole: a station's three of a system's four peoples, 40%, 30%, and 20%, are 4/9, 1/3, and 2/9
  const given = [pop('human', 0.4, 'natives'), pop('kesh', 0.3, 'citizens'), pop('tasseth', 0.2, 'migrants')];
  const w = whole(given);
  assert.deepEqual(w.map(x => [x.sp, x.origin]), given.map(x => [x.sp, x.origin]), 'each people keeps its place and its origin');
  [4 / 9, 1 / 3, 2 / 9].forEach((s, i) => near(w[i].share, s));
  assert.deepEqual(shown(w).map(x => x.shown), ['45%', '33%', '22%']);
  // it makes new ones: what it is given, which the system shares, is never touched
  assert.deepEqual(g.play(p => { const before = JSON.stringify(p); wholeShares(p); return JSON.stringify(p) === before; }, given), true);
  assert.deepEqual(g.play(p => { const w = wholeShares(p); return w.some((x, i) => x === p[i]); }, given), false, 'no object is shared with the system');
  assert.deepEqual(whole([pop('human', 0.3, 'natives')]), [{ sp: 'human', share: 1, origin: 'natives' }], 'where one people are counted, the port is all theirs');

  // whole percentages that come to exactly 100
  assert.deepEqual(shown([pop('kesh', 1 / 3), pop('human', 1 / 3), pop('ossrek', 1 / 3)]).map(x => [x.sp, x.shown]), [['human', '34%'], ['ossrek', '33%'], ['kesh', '33%']]);
  // one in two hundred: the rest is all Human, and the Skeer count for nothing
  assert.deepEqual(shown([pop('human', 0.995), pop('skeer', 0.005)]).map(x => [x.sp, x.shown]), [['human', '100%'], ['skeer', 'under 1%']]);
  // the points still missing go first to the share that lost the most in rounding down ...
  assert.deepEqual(shown([pop('human', 0.5), pop('kesh', 0.391), pop('oru', 0.109)]).map(x => x.shown), ['50%', '39%', '11%']);
  // ... and, of two that lost the same, to the larger share
  assert.deepEqual(shown([pop('oru', 0.125), pop('kesh', 0.625), pop('human', 0.25)]).map(x => [x.sp, x.shown]), [['kesh', '63%'], ['human', '25%'], ['oru', '12%']]);

  // every port of the neighbourhood of galaxy 21: its own count whole, in the system's order, shown to 100
  const ports = g.run(`(() => {
    const out = [];
    for (const id of region(U.start, 6, 500)) {
      const s = SYS(id);
      const sys = s.peoples.map(p => ({ sp: p.sp, share: p.share, origin: p.origin }));
      for (const l of s.locs) if (l.settle) out.push({ id: l.id, type: l.type, own: !!l.pops, sys,
        pops: (l.pops || s.peoples).map(p => ({ sp: p.sp, share: p.share, origin: p.origin })),
        shared: !!l.pops && l.pops.some(p => s.peoples.includes(p)),
        shown: peoplesShown(l.pops || s.peoples).map(x => ({ sp: x.sp, share: x.share, shown: x.shown })) });
    }
    return out;
  })()`);
  assert.ok(ports.filter(p => p.own).length > 150, 'ports with a count of their own');
  const bad = [];
  let big = 0;
  for (const p of ports) {
    if (!p.pops.length) continue;
    if (Math.abs(p.pops.reduce((a, x) => a + x.share, 0) - 1) > 1e-9) bad.push(`${p.id} stores shares that do not sum to 1`);
    if (p.shared) bad.push(`${p.id} shares objects with its system`);
    if (p.sys.length) if (Math.abs(p.sys.reduce((a, x) => a + x.share, 0) - 1) > 1e-9) bad.push(`${p.id}'s system shares do not sum to 1`);
    if (total(p.shown) !== 100) bad.push(`${p.id} reads ${total(p.shown)}%`);
    p.shown.forEach(x => { if (x.shown === 'under 1%' ? x.share >= 0.01 : x.share < 0.01 && x.shown !== 'under 1%') bad.push(`${p.id}: ${x.sp} ${x.share} reads ${x.shown}`); });
    for (const a of p.shown) for (const b of p.shown) {
      const pa = a.shown === 'under 1%' ? 0 : parseInt(a.shown, 10), pb = b.shown === 'under 1%' ? 0 : parseInt(b.shown, 10);
      if (a.share > b.share && pa < pb) bad.push(`${p.id}: ${a.sp} ${a.shown} reads smaller than ${b.sp} ${b.shown}`);
    }
    // a station keeps the system's order and proportions: its shares are the system's, divided by their sum
    if (p.type === 'station' && p.own && p.sys.length && p.pops.length <= p.sys.length && p.pops.every((x, i) => x.sp === p.sys[i].sp)) {
      const t = p.pops.reduce((a, x, i) => a + p.sys[i].share, 0);
      p.pops.forEach((x, i) => { if (Math.abs(x.share - p.sys[i].share / t) > 1e-9) bad.push(`${p.id}: ${x.sp} is not in proportion to its system`); });
      if (p.sys.length >= 4 && p.pops.length === 3) big++;
    }
  }
  assert.deepEqual(bad.slice(0, 10), []);
  assert.ok(big > 0, 'a station in a system of four or more peoples was found, and its three peoples are the system\'s, made whole');
});
