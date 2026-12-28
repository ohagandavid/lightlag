'use strict';
// The Encyclopedia Galactica, one rule at a time (tests/stories/the-encyclopedia-galactica.feature,
// rules 1 to 16): what a captain can look up, what each entry says and links to, which names are
// found in a text, how the box answers, and the trail Back follows. Each test is titled with its
// rule and reads only js/encyclopedia (and the folders under it), with no page.
//
// What these tests ask of the game (the names js/encyclopedia must give, and nothing more):
//   ENC.kinds()            the 13 kinds: [{ id, name, count }], in the order of the index
//   ENC.list(kind)         the refs the index lists under a kind, for this captain
//   ENC.get(ref)           an entry, or null: { ref, kind, title, gist, fields, see, mark?, where? }
//   ENC.search(query)      the box: [{ ref, title, label }], at most 20
//   ENC.link(text, own)    free text as parts: strings and { ref, text }; own is the record's refs
//   ENC.aboutJob(job), ENC.aboutNews(event)   the refs a record is about
//   ENC.open(page), ENC.back(), ENC.here(), ENC.trail(), ENC.close()   the trail of Back
// A ref is a string: species:<id>, trait:<id>, civ:<id> and org:<id> (an empire, or any other
// organisation), econ:<id>, system:<system id>, settlement:<place id>, and for every row of the
// catalogue <family>.<shelf>:<id>, such as ships.hulls:kestrel or items.goods:mach. A field is
// { label, parts }, and parts are strings and { ref, text } links. Where a test looks for a field
// by its label, the labels are the ones named in the test; any other field may be called as the
// game likes. The game is galaxy 21, and the captain a new one docked at its capital, Sarsarmi.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

// The part is made when a test asks for it, so that each test fails by itself while the part is
// missing; one is made for the file, and every test starts a fresh career in it.
let made;
const HELP = `var ET = {
  txt: parts => parts.map(p => typeof p === 'string' ? p : p.text).join(''),
  refs: parts => parts.filter(p => typeof p !== 'string').map(p => p.ref),
  field: (e, label) => e.fields.find(f => f.label === label),
  flat: e => e.fields.map(f => f.label + ': ' + ET.txt(f.parts)).join('\\n'),
  everything: e => e.title + '\\n' + e.gist + '\\n' + ET.flat(e),
  linked: e => e.fields.flatMap(f => ET.refs(f.parts)),
  orgRef: id => (ORG(id).kind === 'empire' ? 'civ:' : 'org:') + id,
  visit: hopsMax => { for (const [id] of bfs(G.sys, hopsMax, 400)) G.visited[id] = G.day; },
  named: name => [...bfs(G.sys, 8, 400)].filter(([id]) => SYS(id).name === name).map(([id]) => id),
  ly: id => dist3(stub(G.sys), stub(id)),
  // every ref of the sample the rules 3 and 4 read: the catalogue, the peoples, and what lies about the capital
  sample: () => {
    const refs = [];
    for (const [f, shelves] of Object.entries(CATALOG)) for (const [s, rows] of Object.entries(shelves)) for (const id of Object.keys(rows)) refs.push(f + '.' + s + ':' + id);
    for (const k of Object.keys(SP)) refs.push('species:' + k);
    for (const k of Object.keys(TRAITS)) refs.push('trait:' + k);
    for (const k of Object.keys(ECON)) refs.push('econ:' + k);
    const orgs = new Set(U.pinned.map(o => o.id));
    for (const [id] of bfs(G.sys, 4, 300)) {
      const s = SYS(id); refs.push('system:' + id);
      for (const l of settlements(id)) refs.push('settlement:' + l.id);
      for (const o of s.govs) orgs.add(o); if (s.ally) orgs.add(s.ally); if (s.clan) orgs.add(s.clan);
    }
    for (const o of orgs) refs.push(ET.orgRef(o));
    return refs;
  }
};`;
function career() {
  if (!made) { made = part('encyclopedia'); made.run(HELP); }
  made.run('beginCareer(21)');
  return made;
}

// Which kind of the index a row of the catalogue is under.
const kindOf = (family, shelf) => family === 'ships' ? (shelf === 'builders' ? 'builders' : 'ships')
  : family === 'items' ? (shelf === 'goods' ? 'goods' : 'fittings') : family === 'celestial' ? 'stars' : 'crew';

// ---------- the page: kinds, entries, titles, gists, links ----------

test('The Encyclopedia Galactica has 13 kinds of entry: species, traits, civilisations, organisations, star systems, settlements, ships, shipbuilders, goods, economies, weapons and fittings, crew, and stars, worlds, and structures', () => {
  const x = career();
  const ks = x.play(() => ENC.kinds().map(k => ({ id: k.id, name: k.name, count: k.count, listed: ENC.list(k.id).length })));
  assert.deepEqual(ks.map(k => [k.id, k.name]), [
    ['species', 'Species'], ['traits', 'Traits'], ['civilisations', 'Civilisations'], ['organisations', 'Organisations'], ['systems', 'Star systems'],
    ['settlements', 'Settlements'], ['ships', 'Ships'], ['builders', 'Shipbuilders'], ['goods', 'Goods'], ['economies', 'Economies'],
    ['fittings', 'Weapons and fittings'], ['crew', 'Crew'], ['stars', 'Stars, worlds, and structures']]);
  for (const k of ks) assert.equal(k.count, k.listed, `${k.name}: the index's number is the number of entries it lists`);
  // what a new captain has: 3 species met (hers, and the two of the capital) with the Raiders and the Void Fauna, the capital's
  // civilisation, no other organisation, the capital's system and its settlements; and every kind that is all of a table
  const n = Object.fromEntries(ks.map(k => [k.id, k.count]));
  const here = x.play(() => settlements(G.sys).length);
  assert.deepEqual([n.species, n.civilisations, n.organisations, n.systems, n.settlements], [5, 1, 0, 1, here]);
  assert.deepEqual([n.traits, n.ships, n.builders, n.goods, n.economies, n.crew], [34, 12 + 3 + 3 + 3, 8, 16, 8, 8 + 2]);
});

test('Every row of the catalogue has exactly 1 entry, and so has each of the 30 species, the 34 traits, and the 8 economies; no two of these share a kind and a title', () => {
  const x = career();
  const r = x.play(() => {
    const rows = [], more = [];
    for (const [f, shelves] of Object.entries(CATALOG)) for (const [s, es] of Object.entries(shelves)) for (const [id, e] of Object.entries(es)) {
      const ref = f + '.' + s + ':' + id, en = ENC.get(ref);
      rows.push({ ref, f, s, name: e.name, got: en && { ref: en.ref, kind: en.kind, title: en.title } });
    }
    const add = (ref, name, kind) => { const en = ENC.get(ref); more.push({ ref, name, kind, got: en && { ref: en.ref, kind: en.kind, title: en.title } }); };
    for (const k of Object.keys(SP)) add('species:' + k, SP[k].name, 'species');
    for (const k of Object.keys(TRAITS)) add('trait:' + k, TRAITS[k].name, 'traits');
    for (const k of Object.keys(ECON)) add('econ:' + k, ECON[k].name, 'economies');
    return { rows, more, nothing: ENC.get('nothing:at-all'), inherited: ['species', 'trait', 'econ', 'civ', 'org'].map(k => ENC.get(k + ':toString')),
      rowless: [ENC.get('row:x'), ENC.get('row:')] };
  });
  assert.equal(r.nothing, null, 'a ref that is nothing opens nothing');
  assert.deepEqual(r.inherited, [null, null, null, null, null], 'a name every object inherits is no species, trait, economy, civilisation, or organisation: it opens nothing');
  assert.deepEqual(r.rowless, [null, null], 'a ref of the kind "row" is no entry: it opens nothing, and does not fail');
  assert.ok(r.rows.length > 100, 'the catalogue has its rows');
  assert.equal(r.more.length, 30 + 34 + 8);
  // six rows have names that do not stand alone; "Gate" and "Moon" stand as they are
  const RENAMED = { 'items.missiles:light': 'Light missile', 'items.missiles:medium': 'Medium missile', 'items.missiles:heavy': 'Heavy missile',
    'items.warheads:conv': 'Conventional warhead', 'items.warheads:nuke': 'Nuclear warhead', 'items.warheads:anti': 'Antimatter warhead' };
  const seen = new Map();
  for (const e of r.rows.map(e => Object.assign(e, { kind: kindOf(e.f, e.s) })).concat(r.more)) {
    assert.ok(e.got, `${e.ref} has an entry`);
    assert.equal(e.got.ref, e.ref, `the entry of ${e.ref} says which ref it is`);
    assert.equal(e.got.kind, e.kind, `${e.ref} is under ${e.kind}`);
    assert.equal(e.got.title, RENAMED[e.ref] || e.name, `${e.ref} is titled by its name`);
    const key = `${e.got.kind}|${e.got.title}`;
    assert.ok(!seen.has(key), `${e.ref} and ${seen.get(key)} share the kind and title "${key}"`);
    seen.set(key, e.ref);
  }
  for (const ref of Object.keys(RENAMED)) assert.ok(r.rows.some(e => e.ref === ref), `${ref} is a row of the catalogue`);
  for (const ref of ['celestial.structures:gate', 'celestial.structures:moon']) assert.ok(r.rows.some(e => e.ref === ref && e.got.title === e.name), `${ref} stands as it is`);
});

test('Every entry has a title, a kind, and a gist of 1 line, at most 100 characters long, worked out from its kind and its figures', () => {
  const x = career();
  const r = x.play(() => {
    ET.visit(2); G.codex.ossrek = 1;
    const kinds = ENC.kinds().map(k => k.id), out = [];
    for (const ref of ET.sample().concat(ENC.kinds().flatMap(k => ENC.list(k.id)))) {
      const e = ENC.get(ref);
      out.push({ ref, ok: !!e, title: e && e.title, kind: e && e.kind, gist: e && e.gist, kinds: e && kinds.includes(e.kind) });
    }
    return out;
  });
  assert.ok(r.length > 500, `${r.length} entries read`);
  for (const e of r) {
    assert.ok(e.ok, `${e.ref} has an entry`);
    assert.ok(typeof e.title === 'string' && e.title.trim(), `${e.ref} has a title`);
    assert.ok(e.kinds, `${e.ref} is of kind ${e.kind}, which is not one of the 13`);
    assert.ok(typeof e.gist === 'string' && e.gist.trim(), `${e.ref} has a gist`);
    assert.ok(!/[\r\n]/.test(e.gist), `${e.ref}: the gist is 1 line: ${JSON.stringify(e.gist)}`);
    assert.ok(e.gist.length <= 100, `${e.ref}: the gist is ${e.gist.length} characters: ${e.gist}`);
  }
  // worked out from the figures: the gist of a ship is not the gist of another
  const g = x.play(() => ['ships.hulls:skiff', 'ships.hulls:kestrel', 'items.goods:mach', 'items.goods:elec'].map(ref => ENC.get(ref).gist));
  assert.equal(new Set(g).size, 4, `four rows, four gists: ${JSON.stringify(g)}`);
});

test('Every link in an entry\'s text opens an entry, no entry links to itself, and "See also" lists each entry it links to exactly 1 time', () => {
  const x = career();
  const r = x.play(() => {
    ET.visit(2); G.codex.ossrek = 1;
    const out = [];
    for (const ref of ET.sample().concat(ENC.kinds().flatMap(k => ENC.list(k.id)))) {
      const e = ENC.get(ref), links = ET.linked(e);
      out.push({ ref, links, see: e.see, bad: links.filter(l => !ENC.get(l)), parts: e.fields.every(f => f.parts.every(p => typeof p === 'string' || (typeof p.ref === 'string' && typeof p.text === 'string' && p.text))) });
    }
    return out;
  });
  const ghost = x.play(() => ({ title: ['civ:toString', 'org:toString', 'civ:nobody-at-all'].map(encTitle), parts: ENC.link('Ask toString and nobody-at-all.', ['civ:toString', 'org:toString', 'civ:nobody-at-all']) }));
  assert.deepEqual(ghost.title, [null, null, null], 'a civilisation or organisation that does not exist has no title');
  assert.ok(ghost.parts.every(p => typeof p === 'string'), 'a civilisation or organisation that does not exist is never made a link');
  let n = 0;
  for (const e of r) {
    assert.ok(e.parts, `${e.ref}: every link has a ref and the words it is on`);
    assert.deepEqual(e.bad, [], `${e.ref}: a link opens nothing`);
    assert.ok(!e.links.includes(e.ref), `${e.ref} links to itself`);
    assert.ok(!e.see.includes(e.ref), `${e.ref} lists itself under See also`);
    assert.deepEqual([...e.see].sort(), [...new Set(e.links)].sort(), `${e.ref}: See also lists each entry the text links to, once`);
    n += e.links.length;
  }
  assert.ok(n > 500, `the entries link ${n} times in all`);
});

// ---------- who is met, what is visited ----------

test('The entry of a species the captain has not met gives 2 things only: its name, and that it has not been contacted; the Raiders and the Void Fauna are met from day 0', () => {
  const x = career();
  const r = x.play(() => {
    const out = { unmet: {}, day: G.day, listed: ENC.list('species') };
    for (const k of ['ulvaar', 'vesper', 'oru', 'free']) {
      const e = ENC.get('species:' + k), s = SP[k], hw = U.homeworld[k];
      out.unmet[k] = { title: e.title, name: s.name, all: ET.everything(e), links: ET.linked(e), see: e.see,
        secret: [s.common, s.body, s.desc, s.port, s.hazText, s.proper !== s.name ? s.proper : null, ...(s.traits || []).map(t => TRAITS[t].name), ...(s.traits || []).map(t => TRAITS[t].desc),
          ...(s.home || []).map(h => PK[h].name), s.etiqText, hw && sysName(stub(hw.id))].filter(Boolean) };
    }
    out.raider = { all: ET.everything(ENC.get('species:raider')), desc: SP.raider.desc };
    out.fauna = { all: ET.everything(ENC.get('species:fauna')), desc: SP.fauna.desc };
    out.unmetCount = ENC.unmet(); out.major = MAJOR.filter(k => !encMet(k)).length;
    G.codex.ulvaar = 1; out.afterOne = ENC.unmet(); out.afterMajor = MAJOR.filter(k => !encMet(k)).length; out.met = ET.everything(ENC.get('species:ulvaar')); out.metCommon = SP.ulvaar.common; out.metBody = SP.ulvaar.body;
    return out;
  });
  assert.equal(r.day, 0);
  assert.ok(r.major > 10, 'most of the major species are not met at the start');
  assert.equal(r.unmetCount, r.major, 'ENC.unmet() counts the major species she has not contacted');
  assert.equal(r.afterOne, r.afterMajor, 'ENC.unmet() counts one fewer once she meets a people');
  for (const [k, u] of Object.entries(r.unmet)) {
    assert.equal(u.title, u.name, `${k}: the entry is under its name`);
    assert.match(u.all, /not (yet )?(been )?contacted/i, `${k}: it says it has not been contacted`);
    assert.deepEqual(u.links, [], `${k}: it links to nothing`);
    assert.deepEqual(u.see, [], `${k}: it has no See also`);
    for (const s of u.secret) assert.ok(!u.all.includes(s), `${k}: the entry says nothing of "${s}"`);
    assert.ok(!/white dwarf/i.test(u.all), `${k}: nothing of white dwarfs`);
  }
  for (const k of ['raider', 'fauna']) {
    assert.ok(r[k].all.includes(r[k].desc), `${k}: every captain knows them, so the entry describes them`);
    assert.ok(!/not (yet )?(been )?contacted/i.test(r[k].all), `${k}: they are met from day 0`);
    assert.ok(r.listed.includes('species:' + k), `${k}: the index lists them at the start`);
  }
  for (const k of ['ulvaar', 'vesper']) assert.ok(!r.listed.includes('species:' + k), `${k}: the index does not list a species she has not met`);
  assert.ok(!/not (yet )?(been )?contacted/i.test(r.met) && r.met.includes(r.metCommon) && r.met.includes(r.metBody), 'once she has met them, the entry is whole');
});

test('The entry of a species she has met names its 2 traits, each kind of world it is at home on, its homeworld\'s system or the loss of it, and up to 6 systems she has visited where its people live, nearest first', () => {
  const x = career();
  const r = x.play(() => {
    ET.visit(4);
    const out = {};
    for (const k of ['kesh', 'human', 'tasseth']) {
      const e = ENC.get('species:' + k), s = SP[k], hw = U.homeworld[k];
      const lives = Object.keys(G.visited).filter(id => SYS(id).peoples.some(p => p.sp === k)).sort((a, b) => ET.ly(a) - ET.ly(b));
      const f = l => ET.field(e, l);
      out[k] = { all: ET.everything(e), port: s.port, names: [s.name, s.proper, s.common, s.body], mass: String(s.mass), height: String(s.height), sizeField: !!f('Size'), heightField: !!f('Height'),
        traits: s.traits.map(t => 'trait:' + t), traitLinks: f('Traits') ? ET.refs(f('Traits').parts) : null,
        homes: s.home.map(h => 'celestial.planets:' + h), homeLinks: f('Home') ? ET.refs(f('Home').parts) : null,
        hw: 'system:' + hw.id, lost: !!hw.lost, hwField: f('Homeworld') ? { links: ET.refs(f('Homeworld').parts), text: ET.txt(f('Homeworld').parts) } : null,
        found: f('Where you have found them') ? ET.refs(f('Where you have found them').parts) : null,
        expected: lives.slice(0, 6).map(id => 'system:' + id), living: lives.length };
    }
    // two meetings (at 2 settlements made theirs) with a people that has a proper name, and with two that have none
    const sites = k => { const ls = Object.keys(G.visited).flatMap(id => settlements(id)).slice(0, 2); ls.forEach(l => { l.sp = k; }); return ls; };
    out.meet = {};
    for (const k of ['human', 'vesper', 'free']) {
      const ls = sites(k); G.codex[k] = 1; ls.forEach((l, i) => { G.met[l.id] = 10 + i; });
      const e = ENC.get('species:' + k), f = e.fields.filter(q => /meeting/i.test(q.label));
      out.meet[k] = { n: ls.length, labels: f.map(q => q.label), texts: f.map(q => ET.txt(q.parts)), at: f.map(q => ET.refs(q.parts)), ids: ls.map(l => 'settlement:' + l.id) };
    }
    return out;
  });
  assert.ok(r.human.living > 6, 'Humans live in more than 6 systems about the capital, so the list must stop at 6');
  for (const [k, m] of Object.entries(r.meet)) {
    assert.equal(m.n, 2, `${k}: 2 settlements of theirs to meet them at`);
    assert.equal(m.labels.length, 2, `${k}: each of 2 meetings has its own field: ${JSON.stringify(m.labels)}`);
    m.texts.forEach((t, i) => { assert.match(t, / on day \d+\.\d at /, `${k}: a meeting says when and where`); assert.ok(!/\.[A-Za-z]/.test(t), `${k}: meeting ${i + 1} does not run into another: ${t}`); assert.deepEqual(m.at[i], [m.ids[i]], `${k}: meeting ${i + 1} links the settlement where it happened`); });
  }
  for (const [k, e] of Object.entries(r).filter(([key]) => key !== 'meet')) {
    for (const s of e.names) assert.ok(e.all.includes(s), `${k}: the entry gives "${s}"`);
    assert.ok(e.port && e.all.includes(e.port), `${k}: it holds its port descriptor in full`);
    assert.ok(e.all.replace(/,/g, '').includes(e.mass), `${k}: it gives its mass, ${e.mass}`);
    assert.ok(e.all.replace(/,/g, '').includes(e.height), `${k}: it gives its height, ${e.height}`);
    assert.ok(e.sizeField && !e.heightField, `${k}: its size is in a field labelled "Size", not "Height"`);
    assert.deepEqual(e.traitLinks, e.traits, `${k}: its 2 traits, as links, in a field labelled "Traits"`);
    assert.deepEqual(e.homeLinks && [...e.homeLinks].sort(), [...e.homes].sort(), `${k}: each kind of world it is at home on, as links, in a field labelled "Home"`);
    assert.ok(e.hwField, `${k}: a field labelled "Homeworld"`);
    assert.deepEqual(e.hwField.links, [e.hw], `${k}: its homeworld's system, as a link`);
    assert.equal(/lost/i.test(e.hwField.text), e.lost, `${k}: the homeworld ${e.lost ? 'is' : 'is not'} lost, and the entry says ${e.lost ? 'so' : 'nothing of it'}: ${e.hwField.text}`);
    assert.deepEqual(e.found, e.expected, `${k}: up to 6 systems she has visited where they live, nearest first, in a field labelled "Where you have found them"`);
  }
  assert.ok(r.human.lost && !r.kesh.lost, 'in galaxy 21 the Human homeworld is lost, and the Kesh one is not');
  assert.equal(r.human.found.length, 6);
});

test('The entry of a civilisation she has met gives its founders, its alignment, its capital, and her standing with it; one she has not met gives its name, its kind, and its founders, and 0 of alignment, capital, and standing', () => {
  const x = career();
  const r = x.play(() => {
    const out = {}, civs = U.pinned.filter(o => o.kind === 'empire'), other = civs.find(o => o.id !== 'civ0');
    const read = id => {
      const o = ORG(id), e = ENC.get('civ:' + id), f = l => ET.field(e, l);
      return { id, title: e.title, name: o.name, gistAndText: e.gist + '\n' + ET.flat(e), kind: ORGKIND[o.kind], founders: f('Founded by') ? ET.refs(f('Founded by').parts) : null, sp: 'species:' + o.sp,
        labels: e.fields.map(x => x.label), align: alignName(o), capital: f('Capital') && { links: ET.refs(f('Capital').parts), text: ET.txt(f('Capital').parts) }, capName: sysName(stub(o.cap)), cap: 'system:' + o.cap,
        standing: f('Standing') && ET.txt(f('Standing').parts), standingIs: repLabel(rep(o.id)), alignText: f('Alignment') && ET.txt(f('Alignment').parts) };
    };
    out.met = read('civ0'); out.metCodex = G.codex.civ0;
    out.unmet = read(other.id); out.unmetCodex = G.codex[other.id] || null;
    G.codex[other.id] = 1; out.nowMet = read(other.id);
    return out;
  });
  for (const m of [r.met, r.nowMet]) {
    assert.deepEqual(m.founders, [m.sp], `${m.name}: its founders, as a link, in a field labelled "Founded by"`);
    assert.ok(m.alignText && m.alignText.includes(m.align), `${m.name}: its alignment, ${m.align}, in a field labelled "Alignment"`);
    assert.ok(m.capital && m.capital.text.includes(m.capName) && m.capital.links.includes(m.cap), `${m.name}: its capital, ${m.capName}, as a link, in a field labelled "Capital"`);
    assert.ok(m.standing && m.standing.includes(m.standingIs), `${m.name}: her standing with it, ${m.standingIs}, in a field labelled "Standing"`);
  }
  const u = r.unmet;
  assert.equal(r.unmetCodex, null, 'she has not met the second civilisation');
  assert.equal(u.title, u.name);
  assert.deepEqual(u.founders, [u.sp], `${u.name}: its founders, as a link`);
  assert.ok(u.gistAndText.includes(u.kind), `${u.name}: its kind, ${u.kind}`);
  for (const l of ['Alignment', 'Capital', 'Standing']) assert.ok(!u.labels.includes(l), `${u.name}: no "${l}" for a civilisation she has not met`);
  assert.ok(!u.gistAndText.includes(u.align), `${u.name}: nothing of its alignment, ${u.align}`);
});

test('A star system\'s entry says where it lies from the captain in 5 figures: jumps, light-years, light-years above or below her plane, days in gates, and days of lightlag', () => {
  const x = career();
  let r = x.play(() => {
    // the ship's place is G.sys: setting it stands in for jumping there
    const out = [], here = G.sys, ids = [...bfs(here, 8, 800)].filter(([, h]) => h >= 1 && h % 2 === 1).map(([id]) => id).slice(0, 6);
    const read = (from, id) => {
      G.sys = from;
      const e = ENC.get('system:' + id), o = stub(from), s = SYS(id), dz = s.z - o.z;
      return { from, id, w: e.where, text: ET.flat(e) + '\n' + e.gist, jumps: hops(from, id), ly: dist3(o, s), dz, days: Math.round(lag(from, id)), lag: Math.round(newsLag(from, id)) };
    };
    for (const id of ids) out.push(read(here, id));
    G.visited[ids[1]] = G.day; out.push(read(here, ids[1])); // visited or not, the same 5
    out.push(read(ids[2], here), read(ids[2], ids[4])); // from the ship she is in
    // one day reads "1 day"; the system she is in says she is there
    const one = ids.find(id => Math.round(lag(here, id)) === 1) || null; G.sys = here;
    const oneRead = one && ET.field(ENC.get('system:' + one), 'Where it lies'), hereRead = ENC.get('system:' + here);
    G.sys = here; const made = encWhereText(ids[0], { jumps: 1, ly: 1, dz: 0, days: 1, lag: 1 });
    out.push({ extra: { one, made, oneText: oneRead && ET.txt(oneRead.parts), hereText: ET.txt(ET.field(hereRead, 'Where it lies').parts), hereWhere: hereRead.where } });
    return out;
  });
  const extra = r.find(e => e.extra).extra; r = r.filter(e => e.w);
  assert.ok(r.length >= 8);
  let above = 0, below = 0;
  for (const e of r) {
    const w = e.w, what = `from ${e.from} to ${e.id}`;
    assert.ok(w, `${what}: where it lies`);
    assert.equal(w.jumps, e.jumps, `${what}: jumps`);
    assert.ok(Math.abs(w.ly - e.ly) < 0.05, `${what}: light-years ${w.ly}, expected ${e.ly}`);
    assert.ok(Math.abs(w.dz - e.dz) < 0.05, `${what}: light-years above (+) or below (-) her plane ${w.dz}, expected ${e.dz}`);
    assert.equal(w.days, e.days, `${what}: days in gates by the fastest route`);
    assert.equal(w.lag, e.lag, `${what}: days of lightlag`);
    assert.ok(e.text.includes(e.ly.toFixed(1)), `${what}: the text gives ${e.ly.toFixed(1)} ly`);
    if (e.dz >= 0.5) { above++; assert.match(e.text, /above/, `${what}: above her plane`); }
    if (e.dz <= -0.5) { below++; assert.match(e.text, /below/, `${what}: below her plane`); }
  }
  assert.ok(above + below > 0, 'some of the systems read lie above or below her plane');
  assert.match(extra.hereText, /^You are here\./, 'the system she is in says she is there, first');
  assert.ok(!/\b0 (jumps|days)\b|\b1 (jumps|days)\b/.test(extra.hereText) && !/\b1 days\b/.test(extra.oneText || ''), `no "0 jumps" and no "1 days": ${extra.hereText} / ${extra.oneText}`);
  assert.match(extra.made, /\b1 jump from here/, 'one jump is "1 jump"');
  assert.match(extra.made, /\b1 day in gates/, 'one day in gates is "1 day"');
  assert.match(extra.made, /\b1 day of lightlag/, 'one day of lightlag is "1 day"');
  assert.ok(!/\b1 days\b/.test(extra.made), `no "1 days": ${extra.made}`);
  assert.equal(extra.hereWhere.jumps, 0, 'the five figures stay in where');
});

test('A system the captain has not visited is uncharted: its entry names its holder, its status, and its gate links only if it is 1 gate from a system she has visited, and names a people only if she has met them and it is their homeworld', () => {
  const x = career();
  const r = x.play(() => {
    const lab = e => e.fields.map(f => f.label), out = {}, gates = id => links(id).map(l => 'system:' + l.to);
    const near = links(G.sys).map(l => l.to).find(id => SYS(id).owner);
    const homes = new Set(Object.values(U.homeworld).map(h => h.id));
    const far = [...bfs(G.sys, 8, 800)].filter(([id, h]) => h >= 3 && !homes.has(id) && SYS(id).owner).map(([id]) => id)[0];
    const cap = ENC.get('system:' + G.sys), n = ENC.get('system:' + near), f = ENC.get('system:' + far);
    out.cap = { mark: cap.mark || null, labels: lab(cap) };
    out.near = { mark: n.mark, labels: lab(n), held: ET.field(n, 'Held by') && ET.txt(ET.field(n, 'Held by').parts), owner: orgName(SYS(near).owner), status: ET.field(n, 'Status') && ET.txt(ET.field(n, 'Status').parts),
      statusIs: STATUSN[SYS(near).status], gates: ET.field(n, 'Gate links') ? ET.refs(ET.field(n, 'Gate links').parts) : null, gatesAre: gates(near), visited: G.visited[near] != null };
    out.far = { mark: f.mark, labels: lab(f), visited: G.visited[far] != null, nearOne: links(G.sys).some(l => l.to === far), where: !!f.where };
    // the Kesh are met, the Ulvaar not: the system that is the homeworld of each
    const kh = U.homeworld.kesh.id, uh = U.homeworld.ulvaar.id, k = ENC.get('system:' + kh), u = ENC.get('system:' + uh);
    out.kesh = { mark: k.mark, all: ET.everything(k), name: SP.kesh.name, labels: lab(k), visited: G.visited[kh] != null, near: [...bfs(G.sys, 1, 10).keys()].includes(kh) };
    out.ulvaar = { mark: u.mark, all: ET.everything(u), names: [SP.ulvaar.name, SP.ulvaar.common], labels: lab(u), visited: G.visited[uh] != null, near: [...bfs(G.sys, 1, 10).keys()].includes(uh) };
    return out;
  });
  assert.ok(!r.cap.mark && ['Star', 'Peoples', 'Settlements'].every(l => r.cap.labels.includes(l)), 'a system she has visited is not uncharted, and has its star, peoples, and settlements');
  assert.ok(!r.near.visited && !r.far.visited && !r.far.nearOne && !r.kesh.visited && !r.ulvaar.visited && !r.kesh.near && !r.ulvaar.near, 'the systems read here are ones she has not visited');
  for (const [what, e] of Object.entries({ near: r.near, far: r.far, kesh: r.kesh, ulvaar: r.ulvaar })) {
    assert.equal(e.mark, 'uncharted', `${what}: marked uncharted`);
    for (const l of ['Star', 'Peoples', 'Settlements']) assert.ok(!e.labels.includes(l), `${what}: a system she has not visited has no "${l}"`);
  }
  assert.ok(r.near.held && r.near.held.includes(r.near.owner), 'one gate from a system she has visited: its holder, in a field labelled "Held by"');
  assert.ok(r.near.status && r.near.status.includes(r.near.statusIs), 'its status, in a field labelled "Status"');
  assert.deepEqual(r.near.gates && [...r.near.gates].sort(), [...r.near.gatesAre].sort(), 'its gate links, as links, in a field labelled "Gate links"');
  for (const l of ['Held by', 'Status', 'Gate links']) assert.ok(!r.far.labels.includes(l) && !r.kesh.labels.includes(l) && !r.ulvaar.labels.includes(l), `a system not next to one she has visited has no "${l}"`);
  assert.ok(r.far.where, 'it still says where it lies');
  assert.ok(r.kesh.all.includes(r.kesh.name), 'the homeworld of a people she has met says so');
  for (const n of r.ulvaar.names) assert.ok(!r.ulvaar.all.includes(n), `the homeworld of a people she has not met names nobody: "${n}"`);
});

// ---------- names in free text ----------

// The parts of a text as pairs: [ref, the words it is on], and whether the words come back whole.
const looks = (x, text, own = []) => x.play((t, o) => { const p = ENC.link(t, o); return { links: p.filter(q => typeof q !== 'string').map(q => [q.ref, q.text]), same: ET.txt(p) === t }; }, text, own);

test('In free text a name is found only as whole words, the longest name first, and only at its 1st mention; a good in any case, and every other name only with its own capitals', () => {
  const x = career();
  const ids = x.play(() => { ET.visit(5); return { cap: G.sys, stilthall: 'settlement:' + G.sys + ':0', line: ET.named('Line')[0] }; });
  assert.ok(ids.line, 'there is a system called Line');
  let r = looks(x, 'Haul 6 crates of sealed machinery to Sarsarmi Stilthall (Sarsarmi), past Sarsarmi, for the Kesh. No machinery is to be opened.');
  assert.ok(r.same, 'the words come back whole');
  assert.deepEqual(r.links, [['items.goods:mach', 'machinery'], [ids.stilthall, 'Sarsarmi Stilthall'], ['system:' + ids.cap, 'Sarsarmi'], ['species:kesh', 'Kesh']],
    'a good in any case, at its 1st mention; the longest name first, so the port and not the system; the system at its 1st mention standing alone; the Kesh');
  assert.deepEqual(looks(x, 'The engines want a pilot, and the keshi stew is off.').links, [], 'only whole words');
  assert.deepEqual(looks(x, 'Transport 1 passenger (a very quiet diplomat) on a line of credit.').links, [], 'a name that is not capitalised is a word: the Quiet are a people and Line a system she has visited');
  assert.deepEqual(looks(x, 'Destroy a pack of 3 raiders.').links, [], 'the Raiders only with a capital');
  assert.deepEqual(looks(x, 'Ever met the Quiet? The Raiders have.').links, [['species:quiet', 'Quiet'], ['species:raider', 'Raiders']], 'proper names with their own capitals');
  assert.deepEqual(looks(x, 'Line is far, and the Line gate is farther.').links, [['system:' + ids.line, 'Line']], 'a system she has visited, at its 1st mention');
  assert.deepEqual(looks(x, 'Sell Electronics, then electronics, then ELECTRONICS.').links, [['items.goods:elec', 'Electronics']], 'a good at its 1st mention, whatever its case');
  assert.deepEqual(looks(x, 'A Human trader met two Humans.').links, [['species:human', 'Human']], 'a people named in two forms is found at its 1st mention, whichever form');
  assert.deepEqual(looks(x, 'Words of Quiet, and of The Quiet.').links, [['species:quiet', 'Quiet']], 'a name with and without "The": the 1st mention');
  assert.deepEqual(looks(x, 'A Wren Skiff and a wren skiff.').links, [['ships.hulls:skiff', 'Wren Skiff']], 'a ship only with its own capitals');
});

test('Free text is searched for 8 kinds of name: species, civilisations and organisations she has met, star systems and settlements she has visited, ships, shipbuilders, and goods', () => {
  const x = career();
  const s = x.play(() => {
    ET.visit(3);
    const gov = [...bfs(G.sys, 5, 600).keys()].flatMap(id => SYS(id).govs).find(g => ORG(g).kind === 'govt');
    G.codex[gov] = 1;
    const hive = settlements(G.sys).find(l => l.sname === 'Hive Shayr'), unmet = U.pinned.find(o => o.kind === 'empire' && o.id !== 'civ0');
    const oru = U.homeworld.oru.id, unvisited = [...bfs(G.sys, 8, 400)].filter(([id, h]) => h >= 5 && settlements(id).length).map(([id]) => settlements(id)[0].sname)[0];
    return { orzan: ET.named('Orzan')[0], gov, govName: ORG(gov).name, hive: hive.id, civ: ORG('civ0').name, unmet: unmet.name, oru: sysName(stub(oru)), oruVisited: G.visited[oru] != null, unvisited,
      negatives: [TRAITS.duellists.name, ROLES.gunner.name, WEAPONS.pulse.name, PK.temperate.name] };
  });
  assert.ok(!s.oruVisited, 'the Oru homeworld is a system she has not visited');
  const text = `${s.civ} and ${s.govName} met the Ossrek near Orzan at Hive Shayr, where Kestrel Interceptor crews of Halvorsen Yards buy Electronics.`;
  const r = looks(x, text);
  assert.ok(r.same);
  assert.deepEqual(r.links.map(l => l[0]).sort(), ['civ:civ0', 'org:' + s.gov, 'species:ossrek', 'system:' + s.orzan, 'settlement:' + s.hive, 'ships.hulls:kestrel', 'ships.builders:halvorsen', 'items.goods:elec'].sort(),
    'a civilisation and an organisation she has met, a species, a system and a settlement she has visited, a ship, a shipbuilder, and a good');
  assert.deepEqual(looks(x, 'Humans first.').links, [['species:human', 'Humans']], 'a species by the name of the people');
  assert.deepEqual(looks(x, 'A Human first.').links, [['species:human', 'Human']], 'a species by the name of one of them');
  // what is not found: what she has not met or visited, and the everyday words of the catalogue (a name may hold a link of another kind, such as a people's name)
  const none = [[`They say ${s.oru} is lovely.`, 'system:'], [`Trade with ${s.unmet}.`, 'civ:'], [`Dock at ${s.unvisited}.`, 'settlement:'],
    [`The ${s.negatives[0]} are here.`, 'trait:'], [`The ${s.negatives[1]} is here.`, 'crew.'], [`The ${s.negatives[2]} is here.`, 'items.weapons:'], [`The ${s.negatives[3]} is here.`, 'celestial.planets:']];
  for (const [t, prefix] of none) assert.deepEqual(looks(x, t).links.filter(l => l[0].startsWith(prefix)), [], `nothing in "${t}" is a link to ${prefix}`);
});

test('The entries a contract is about are its destination settlement, that settlement\'s system, and on a bounty the organisation hunted; a piece of news, its 1 system; a line of gossip, at most 1 system, 1 settlement, and 1 species: those it tells of, whether or not she has been there or met them', () => {
  const x = career();
  const r = x.play(() => {
    const jobs = [];
    for (const [id] of bfs(G.sys, 4, 300)) for (const l of settlements(id)) for (const j of boardJobs(l)) jobs.push(j);
    const pick = type => jobs.find(j => j.type === type && (type === 'bounty' || (j.to && G.visited[locById(j.to).sys] == null)));
    const out = { jobs: {}, news: [] };
    for (const type of ['deliver', 'courier', 'passenger', 'bounty']) {
      const j = pick(type), about = ENC.aboutJob(j);
      out.jobs[type] = { about, to: j.to && 'settlement:' + j.to, sys: j.to && 'system:' + locById(j.to).sys, hunted: j.target && ET.orgRef(j.target), bountySys: j.sys && 'system:' + j.sys,
        linked: ENC.link(j.desc, about).filter(p => typeof p !== 'string').map(p => p.ref) };
    }
    for (const e of G.events.slice(0, 6)) out.news.push({ about: ENC.aboutNews(e), sys: 'system:' + e.sys });
    return out;
  });
  for (const type of ['deliver', 'courier', 'passenger']) {
    const j = r.jobs[type];
    assert.deepEqual([...j.about].sort(), [j.to, j.sys].sort(), `a ${type}: its destination settlement and that settlement's system`);
    for (const ref of j.about) assert.ok(j.linked.includes(ref), `a ${type}: its text links ${ref}, though she has never been there`);
  }
  const b = r.jobs.bounty;
  assert.ok(b.about.includes(b.hunted), 'a bounty: the organisation hunted');
  assert.ok(b.about.every(ref => ref === b.hunted || ref === b.bountySys), `a bounty is about no more than the organisation hunted and its system: ${JSON.stringify(b.about)}`);
  assert.ok(b.linked.includes(b.hunted), 'a bounty\'s text links the organisation hunted');
  assert.equal(r.news.length, 6);
  for (const n of r.news) assert.deepEqual(n.about, [n.sys], 'a piece of news: its 1 system, whether or not she has been there');

  // a line of gossip: makeRumors makes every line the cantina can tell (n is large, so none is left out)
  const g = x.play(() => {
    const l = settlements(G.sys)[0], near = bfs(l.sys, 4, 120);
    const lines = makeRumors(l, 200).filter(r => r.k !== 'news');
    const sys = id => 'system:' + id;
    const out = { kinds: {}, plain: [] };
    const read = () => lines.map(r => ENC.aboutGossip(r).slice().sort());
    out.before = read();
    for (const r of lines) {
      let want = null;
      if (r.k === 'price') {
        const o = [...near].filter(([id, h]) => h <= 3 && id !== l.sys).flatMap(([id]) => settlements(id)).find(o => r.t.includes(o.sname + ' in ' + SYS(o.sys).name + ' always'));
        want = o && ['settlement:' + o.id, sys(o.sys)];
        (out.kinds.price = out.kinds.price || []).push(1);
      } else if (r.k === 'hint') {
        const d = [...near.keys()].map(SYS).flatMap(s => s.locs).find(x => x.id === r.id);
        want = [sys(d.sys)]; (out.kinds[d.type] = out.kinds[d.type] || []).push(1);
      } else if (r.k === 'tip' && r.sp) { want = ['species:' + r.sp]; (out.kinds.advice = out.kinds.advice || []).push(1); }
      else if (r.k === 'tip') {
        const id = [...near.keys()].find(id => { const L = linkBetween(l.sys, id); return L && linkCond(L.key) < 0.55 && r.t.includes('gate to ' + SYS(id).name + ' without'); });
        want = [sys(id)]; (out.kinds.gate = out.kinds.gate || []).push(1);
      } else if (r.t.startsWith("There's a world in ")) {
        const s = [...near.keys()].map(SYS).find(s => s.primitive && r.t.includes('in ' + s.name + ' where'));
        want = [sys(s.id), 'species:' + s.primitive]; out.kinds.primitive = [1];
      } else out.plain.push(r.t);
      out.kinds.rows = (out.kinds.rows || 0) + 1;
      r.want = want && want.slice().sort();
    }
    out.rows = lines.map((r, i) => ({ t: r.t, k: r.k, want: r.want, got: out.before[i] }));
    ET.visit(4);
    out.after = read();
    return out;
  });
  for (const k of ['price', 'derelict', 'advice']) assert.ok(g.kinds[k], `the cantina tells a line of gossip of kind ${k}, and the test reads it`);
  for (const r of g.rows) {
    if (r.want) assert.deepEqual(r.got, r.want, `gossip "${r.t}" tells of ${JSON.stringify(r.want)}, whether or not she has been there or met them`);
    else assert.deepEqual(r.got, [], `gossip with no subject, "${r.t}", links nothing`);
    const kinds = r.got.map(ref => ref.split(':')[0]);
    for (const kind of ['system', 'settlement', 'species']) assert.ok(kinds.filter(k => k === kind).length <= 1, `gossip "${r.t}" tells of at most 1 ${kind}`);
  }
  assert.deepEqual(g.after, g.before, 'what a line tells of is the same once she has visited the systems about her');
});

test('In free text a name that 2 or more entries share opens 1 of them: of systems, the nearest she has visited; of settlements, the text\'s own where its record has one of that name, and otherwise the first in the order of their system\'s worlds', () => {
  const x = career();
  const s = x.play(() => {
    const baqu = ET.named('Baqu').sort((a, b) => ET.ly(a) - ET.ly(b)), orzan = ET.named('Orzan')[0];
    const reefs = settlements(orzan).filter(l => l.sname === 'Orzan Undercloud').sort((a, b) => a.idx - b.idx).map(l => l.id);
    G.visited[orzan] = G.day;
    return { baqu, reefs, orzan };
  });
  assert.equal(s.baqu.length, 2, 'two systems are called Baqu');
  assert.equal(s.reefs.length, 3, 'three cloud-reefs are called Orzan Undercloud');
  const [near, far] = s.baqu;
  // she has visited the capital and these, and no other
  const visit = ids => x.play(ids => { for (const k of Object.keys(G.visited)) delete G.visited[k]; for (const id of [G.sys, ...ids]) G.visited[id] = G.day; return null; }, ids);
  visit([near, far, s.orzan]);
  assert.deepEqual(looks(x, 'Meet them at Baqu.').links, [['system:' + near, 'Baqu']], 'of two systems she has visited, the nearer');
  visit([far, s.orzan]);
  assert.deepEqual(looks(x, 'Meet them at Baqu.').links, [['system:' + far, 'Baqu']], 'of two systems, the one she has visited');
  visit([near, far, s.orzan]);
  assert.deepEqual(looks(x, 'Bound for Orzan Undercloud.').links, [['settlement:' + s.reefs[0], 'Orzan Undercloud']], 'with no record of its own, the first in the order of the system\'s worlds');
  assert.deepEqual(looks(x, 'Bound for Orzan Undercloud.', ['settlement:' + s.reefs[2]]).links, [['settlement:' + s.reefs[2], 'Orzan Undercloud']], 'the text\'s own settlement, where its record has one of that name');
  assert.deepEqual(looks(x, 'Bound for Orzan Undercloud.', ['settlement:' + s.reefs[1], 'system:' + s.orzan]).links, [['settlement:' + s.reefs[1], 'Orzan Undercloud']], 'the text\'s own, whichever world it is on');
});

// ---------- the box and the trail ----------

test('The box answers from 2 letters on, with at most 20 entries of the index: those whose names begin with the letters first, each group in alphabetical order; of 2 systems with one name the nearer first, and of 2 settlements with one name the one on the earlier world of their system first', () => {
  const x = career();
  const s = x.play(() => {
    ET.visit(8); G.codex.ossrek = 1;
    const pool = ENC.kinds().flatMap(k => ENC.list(k.id)).map(ref => ({ ref, title: ENC.get(ref).title }));
    const qs = ['er', 'an', 'ar', 'in', 'or', 'en', 'wr', 'ul', 'th'], answers = {};
    for (const q of qs.concat(['w', 'WR', 'baqu', 'orzan under', 'ulvaar', 'thane'])) answers[q] = ENC.search(q);
    const baqu = ET.named('Baqu').sort((a, b) => ET.ly(a) - ET.ly(b)), orzan = ET.named('Orzan')[0];
    const reefs = settlements(orzan).filter(l => l.sname === 'Orzan Undercloud').sort((a, b) => a.idx - b.idx).map(l => ({ id: l.id, on: l.name, sname: l.sname }));
    const baquWhere = baqu.map(id => ({ id, jumps: hops(G.sys, id) }));
    return { pool, qs, answers, baqu: baquWhere, reefs, unmet: ['species:ulvaar', 'system:' + U.homeworld.kesh.id] };
  });
  assert.deepEqual(s.answers.w, [], 'one letter finds nothing');
  const norm = t => t.toLowerCase(), byTitle = (a, b) => a.title.localeCompare(b.title);
  const expected = q => {
    const hit = s.pool.filter(p => norm(p.title).includes(norm(q)));
    return [...hit.filter(p => norm(p.title).startsWith(norm(q))).sort(byTitle), ...hit.filter(p => !norm(p.title).startsWith(norm(q))).sort(byTitle)].map(p => p.title);
  };
  let capped = 0;
  for (const q of s.qs) {
    const want = expected(q), got = s.answers[q].map(r => r.title);
    if (want.length > 20) capped++;
    assert.deepEqual(got, want.slice(0, 20), `"${q}": the titles that begin with it first, then the rest, each in alphabetical order, at most 20`);
    for (const r of s.answers[q]) assert.ok(s.pool.some(p => p.ref === r.ref), `"${q}": ${r.ref} is not in the index`);
  }
  assert.ok(capped >= 1, 'some query finds more than 20, so the cap is tried');
  assert.deepEqual(s.answers.WR.map(r => r.ref), s.answers.wr.map(r => r.ref), 'capitals make no difference');
  assert.ok(s.answers.wr.some(r => r.title === 'Wren Skiff') && s.answers.wr.some(r => r.title === 'Tide-choir Wrights'), 'the Wren Skiff and Tide-choir Wrights answer "wr"');
  for (const ref of s.unmet) for (const q of ['ulvaar', 'thane']) assert.ok(!s.answers[q].some(r => r.ref === ref), `${ref} is not in the index, so "${q}" does not find it`);
  const sys = s.answers.baqu.filter(r => r.ref.startsWith('system:'));
  assert.deepEqual(sys.map(r => r.ref), s.baqu.map(b => 'system:' + b.id), 'of 2 systems called Baqu, the nearer first');
  sys.forEach((r, i) => assert.match(r.label, new RegExp(`^Baqu, ${s.baqu[i].jumps} jumps?, \\d+ ly$`), 'each row adds where it lies'));
  const reefs = s.answers['orzan under'].filter(r => r.title === 'Orzan Undercloud');
  assert.deepEqual(reefs.map(r => r.ref), s.reefs.map(l => 'settlement:' + l.id), 'of 3 settlements called Orzan Undercloud, the one on the earliest world first');
  reefs.forEach((r, i) => assert.equal(r.label, `Orzan Undercloud, on ${s.reefs[i].on}`, 'each row adds the world it is on'));
});

test('The trail gives back the entries opened in reverse order, 1 at a time, and is empty after the 1st', () => {
  const x = career();
  const r = x.play(() => {
    const pages = ['index', 'list:species', 'species:kesh', 'trait:duellists', 'items.goods:mach'], out = { here: [], back: [], trail: [], start: [ENC.here(), ENC.trail()] };
    for (const p of pages) { ENC.open(p); out.here.push(ENC.here()); }
    out.trail = ENC.trail();
    for (let i = 0; i < pages.length; i++) out.back.push(ENC.back());
    out.after = [ENC.here(), ENC.trail()];
    ENC.open('species:oru'); ENC.open('species:human'); ENC.close();
    out.closed = [ENC.here(), ENC.trail(), ENC.back()];
    ENC.open('index'); out.again = [ENC.here(), ENC.trail()];
    return out;
  });
  const pages = ['index', 'list:species', 'species:kesh', 'trait:duellists', 'items.goods:mach'];
  assert.deepEqual(r.start, [null, []], 'nothing is open at first');
  assert.deepEqual(r.here, pages, 'what she opens is what is open');
  assert.deepEqual(r.trail, pages, 'the trail keeps the steps, the index and a kind\'s list among them');
  assert.deepEqual(r.back, [...pages.slice(0, 4).reverse(), null], 'Back gives them in reverse order, one at a time, and then nothing: she is home');
  assert.deepEqual(r.after, [null, []], 'after the 1st the trail is empty');
  assert.deepEqual(r.closed, [null, [], null], 'Close empties the trail at once');
  assert.deepEqual(r.again, ['index', ['index']], 'and a new reading begins afresh');
});

test('Reading any entry leaves the saved career equal to what it was, and the day unchanged', () => {
  const x = career();
  const r = x.play(() => {
    ET.visit(1);
    const before = JSON.stringify(G), day = G.day, refs = ET.sample().concat(ENC.kinds().flatMap(k => ENC.list(k.id)));
    let n = 0;
    for (const ref of refs) { ENC.open(ref); const e = ENC.get(ref); n += e.fields.length; for (const k of ENC.kinds()) ENC.list(k.id); }
    ENC.search('wr'); ENC.link('Haul 6 crates of sealed machinery to Sarsarmi Stilthall (Sarsarmi), past Sarsarmi.', []);
    for (const e of G.events.slice(0, 3)) ENC.aboutNews(e);
    ENC.close();
    return { same: JSON.stringify(G) === before, day, after: G.day, read: refs.length, n, codex: Object.keys(G.codex).sort(), visited: Object.keys(G.visited).length };
  });
  assert.ok(r.read > 500 && r.n > 500, `${r.read} entries read`);
  assert.ok(r.same, 'the saved career is as it was');
  assert.equal(r.after, r.day, 'no day has passed');
  assert.ok(!r.codex.includes('ulvaar') && !r.codex.includes('vesper'), 'reading of a people does not meet them');
});

test('A met people\'s entry says whether a cryobed will hold them: none for the too hot and the too large, none needed for those who hibernate, gladly for the cold, and a jump\'s sleep for ordinary people', () => {
  const x = career();
  const r = x.play(() => {
    const ks = MAJOR.filter(k => SP[k].proper), out = {};
    const pick = { hot: ks.find(k => SP[k].cryoBlock === 'too hot'), large: ks.find(k => SP[k].cryoBlock === 'too large'),
      hibernates: ks.find(k => !SP[k].cryoBlock && SP[k].hibernates), cold: ks.find(k => !SP[k].cryoBlock && !SP[k].hibernates && SP[k].cold),
      ordinary: ks.find(k => !SP[k].cryoBlock && !SP[k].hibernates && !SP[k].cold) };
    for (const [what, k] of Object.entries(pick)) {
      if (!k) { out[what] = null; continue; }
      G.codex[k] = 1; const f = ET.field(ENC.get('species:' + k), 'Cryobeds'); out[what] = f ? ET.txt(f.parts) : null;
    }
    return out;
  });
  assert.equal(r.hot, 'None will hold them: they are too hot.');
  assert.equal(r.large, 'None will hold them: they are too large.');
  assert.equal(r.hibernates, 'They need none: they hibernate through a jump.');
  assert.equal(r.cold, 'They sleep in one gladly, between jumps too.');
  assert.equal(r.ordinary, 'They can sleep through a jump in one.');
});
