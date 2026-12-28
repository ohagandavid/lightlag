'use strict';
// The Encyclopedia Galactica, Part 1: its page, the box, the entries, the trail of Back, and the
// gamepad. STORY.enc (tests/stories/page/encyclopedia.js) does what a person does at the page;
// these steps read what it shows. The entries read without a page are in encyclopedia-read.js.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- the page ----------
Then('the console has a tab that reads {string}, and none that reads {string}', async function (yes, no) {
  const tabs = await this.play(() => [...document.querySelectorAll('#panel .tabs button')].map(b => b.textContent.trim()));
  assert.ok(tabs.includes(yes), `the tabs are ${tabs.join(', ')}`);
  assert.ok(!tabs.includes(no), `the tabs are ${tabs.join(', ')}`);
});
Then('the page is headed {string}', async function (head) {
  assert.equal(await this.play(() => (document.querySelector('#panel .enc-head') || {}).textContent), head);
});
Then('its index lists 13 kinds of entry, each with the number of entries it lists', async function () {
  const r = await this.play(() => ({ page: ENC.here(), rows: [...document.querySelectorAll('#panel .enc-index li')].map(li => [li.querySelector('button').textContent, +li.querySelector('.n').textContent]), want: ENC.kinds().map(k => [k.name, k.count]) }));
  assert.equal(r.page, 'index'); assert.equal(r.rows.length, 13); assert.deepEqual(r.rows, r.want);
});
Then('a box to type a name in stands above the index, and is not chosen', async function () {
  const r = await this.play(() => { const b = document.getElementById('encbox'), i = document.querySelector('#panel .enc-index'); return { box: !!b, above: !!(b && i && (b.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING)), chosen: document.activeElement === b }; });
  assert.ok(r.box && r.above, 'no box above the index'); assert.equal(r.chosen, false);
});
Then('the page has a Back button and a Close button', async function () {
  const r = await this.play(() => ({ back: !!STORY.button('encback'), close: !!STORY.button('encclose') }));
  assert.deepEqual(r, { back: true, close: true });
});

// ---------- opening it ----------
When('{captain} presses/press I and opens/open the Encyclopedia Galactica', function (c) { return this.play(() => STORY.enc.open()); });
When('{captain} presses/press I and opens/open the Encyclopedia tab', function (c) { return this.play(() => { STORY.press('KeyI'); STORY.click('stab', 'enc'); }); });
// Back to the index, and into one kind of it.
const openKind = kind => { STORY.enc.open(); for (let i = 0; i < 20 && ENC.here() !== 'index'; i++) STORY.press('Backspace'); STORY.click('enc', 'list:' + kind); };
When('{captain} presses/press I and opens/open the Encyclopedia Galactica\'s {word}', function (c, kind) { return this.play(openKind, kind); });
When('{captain} opens/open the Encyclopedia Galactica\'s {word}', function (c, kind) { return this.play(openKind, kind); });
When('{captain} opens/open the cargo page, and then the Encyclopedia tab again', function (c) { return this.play(() => { STORY.click('stab', 'cargo'); STORY.click('stab', 'enc'); }); });
Then('the Encyclopedia Galactica is open at its index', async function () {
  const r = await this.play(() => ({ showing: STORY.enc.showing(), page: ENC.here() }));
  assert.deepEqual(r, { showing: true, page: 'index' });
});
Then('{captain} is/are still docked at the capital', async function (c) {
  const r = await this.play(() => ({ mode: G.mode, loc: PORT.loc && PORT.loc.sys, cap: U.homeCiv.cap }));
  assert.deepEqual(r, { mode: 'dock', loc: r.cap, cap: r.cap });
});
Then('{captain} has/have not cast off', async function (c) { assert.equal(await this.play(() => G.mode), 'dock'); });
Then('{captain} is/are flying, and the console is closed', async function (c) {
  assert.deepEqual(await this.play(() => [G.mode, UI.open]), ['fly', null]);
});
Then('{captain} is/are flying, and the Encyclopedia Galactica is closed', async function (c) {
  assert.deepEqual(await this.play(() => [G.mode, UI.open, STORY.enc.showing(), ENC.trail()]), ['fly', null, false, []]);
});

// ---------- the species and civilisations lists ----------
// Opens each species she has met from its list, reads the entry, and steps Back.
const eachSpecies = (world, fn) => world.play(src => {
  const out = [];
  for (const ref of ENC.list('species')) { const k = ref.slice(8); if (!SP[k].proper) continue; STORY.click('enc', ref); out.push(Function(`return (${src})`)()(k, STORY.enc.entry())); STORY.press('Backspace'); }
  return out;
}, String(fn));
Then('each species {captain} has met is described by its proper name, its common name, its body, its mass, its height, its home, and its two traits', async function (c) {
  const r = await eachSpecies(this, (k, e) => ({ k, text: e.text, labels: e.fields.map(f => f.label), want: [SP[k].proper, SP[k].common, SP[k].body, ...SP[k].traits.map(t => TRAITS[t].name)] }));
  assert.ok(r.length >= 5, `${r.length} species met`);
  for (const s of r) {
    for (const w of s.want) assert.ok(s.text.includes(w), `${s.k}: "${w}" is missing from the entry`);
    for (const l of ['Mass', 'Height', 'Home', 'Traits']) assert.ok(s.labels.includes(l), `${s.k}: no "${l}"`);
  }
});
Then('a galactic species is marked as galactic, with its homeworld named, or given as lost', async function () {
  const r = await eachSpecies(this, (k, e) => ({ k, galactic: !!SP[k].galactic, text: e.text, lost: !!(U.homeworld[k] || {}).lost, name: U.homeworld[k] && sysName(stub(U.homeworld[k].id)) }));
  const g = r.filter(s => s.galactic); assert.ok(g.length > 0, 'no galactic species met');
  for (const s of g) { assert.ok(/Galactic/.test(s.text), `${s.k} is not marked galactic`); assert.ok(s.lost ? /Lost\./.test(s.text) : s.text.includes(s.name), `${s.k}: homeworld`); }
});
Then('the entries of the Vashti and the Kesh explain their etiquette', async function () {
  const r = await eachSpecies(this, (k, e) => ({ k, text: e.text, etiq: SP[k].etiqText }));
  for (const k of ['vashti', 'kesh']) { const s = r.find(x => x.k === k); assert.ok(s && s.text.includes(s.etiq), `${k}: ${s && s.text}`); }
});
Then('one line counts the known species not yet contacted, and names none of them', async function () {
  const r = await this.play(() => ({ page: ENC.here(), text: STORY.enc.text(), n: MAJOR.filter(k => !G.codex[k]).length, names: MAJOR.filter(k => !G.codex[k]).map(k => SP[k].name) }));
  assert.equal(r.page, 'list:species'); assert.ok(r.text.includes(`${r.n} known species not yet contacted`), r.text);
  for (const n of r.names) assert.ok(!new RegExp(`\\b${n}\\b`).test(r.text), `the page names ${n}`);
});
Then('each civilisation is listed with the species that founded it and her standing with it', async function () {
  const r = await this.play(() => ({ page: ENC.here(), text: STORY.enc.text(), civs: U.pinned.filter(o => o.kind === 'empire').map(o => ({ name: o.name, by: SP[o.sp].name, standing: repLabel(rep(o.id)) })) }));
  assert.equal(r.page, 'list:civilisations');
  for (const c of r.civs) { assert.ok(r.text.includes(c.name), c.name); assert.ok(r.text.includes(`Founded by ${c.by}`) && r.text.includes(c.standing), `${c.name}: ${r.text}`); }
});
Then('no standing is given for a species', async function () {
  const r = await this.play(() => ENC.list('species').map(ref => ({ ref, text: ENC.get(ref).fields.map(f => f.label).join(' ') + ENC.get(ref).gist })));
  for (const s of r) assert.ok(!/standing/i.test(s.text), s.ref);
});

// ---------- the box ----------
When('{captain} types/type {string} in the box', function (c, text) { return this.play(t => STORY.enc.type(t), text); });
When('{captain} types/type {string} in the box and chooses/choose the {} from the list', function (c, text, what) {
  return this.play((t, w) => { STORY.enc.type(t); STORY.enc.choose(w); }, text, what);
});
Then('nothing is listed yet', async function () { assert.deepEqual(await this.play(() => STORY.enc.listed()), []); });
Then('the entries whose names begin with {string} are listed first, in alphabetical order, and the Wren Skiff is among them', async function (q) {
  const rows = (await this.play(() => STORY.enc.listed())).map(r => r.label), begin = rows.filter(l => l.toLowerCase().startsWith(q));
  assert.ok(begin.length > 0 && rows.slice(0, begin.length).join() === begin.join(), `the rows are ${rows.join(' | ')}`);
  assert.deepEqual(begin, [...begin].sort((a, b) => a.localeCompare(b))); assert.ok(rows.includes('Wren Skiff'));
});
Then('Tide-choir Wrights is listed below them', async function () {
  const rows = (await this.play(() => STORY.enc.listed())).map(r => r.label), i = rows.indexOf('Tide-choir Wrights');
  assert.ok(i > rows.findIndex(l => !l.toLowerCase().startsWith('wr')) - 1 && i > rows.indexOf('Wren Skiff'), rows.join(' | '));
});
Then('no more than 20 entries are listed', async function () { assert.ok((await this.play(() => STORY.enc.listed())).length <= 20); });
Then('no species she has not met and no system she has not visited is listed', async function () {
  const bad = await this.play(() => STORY.enc.listed().filter(r => (r.ref.startsWith('species:') && !encMet(r.ref.slice(8))) || (r.ref.startsWith('system:') && G.visited[r.ref.slice(7)] == null)).map(r => r.ref));
  assert.deepEqual(bad, []);
});
Then('the box reads {string}, and the Encyclopedia Galactica is still open', async function (text) {
  assert.deepEqual(await this.play(() => [STORY.enc.box().value, STORY.enc.showing()]), [text, true]);
});
// The two systems called Baqu.
const baqu = () => [...bfs(G.sys, 8, 400)].filter(([id]) => SYS(id).name === 'Baqu').map(([id]) => id);
Given('{captain} has/have visited both of the systems called Baqu', async function (c) {
  const n = await this.play(() => { const ids = [...bfs(G.sys, 8, 400)].filter(([id]) => SYS(id).name === 'Baqu').map(([id]) => id); for (const id of ids) G.visited[id] = G.day; return ids.length; });
  assert.equal(n, 2);
});
Then('both systems are listed, each with how far it lies, the nearer first', async function () {
  const r = await this.play(() => ({ rows: STORY.enc.listed().filter(x => x.ref.startsWith('system:') && x.label.startsWith('Baqu')), ly: Object.fromEntries([...bfs(G.sys, 8, 400)].filter(([id]) => SYS(id).name === 'Baqu').map(([id]) => ['system:' + id, encLy(id)])) }));
  assert.equal(r.rows.length, 2);
  for (const x of r.rows) assert.match(x.label, /^Baqu, \d+ jumps?, \d+ ly$/);
  assert.ok(r.ly[r.rows[0].ref] < r.ly[r.rows[1].ref], 'the nearer is first');
});
Then('each opens its own entry', async function () {
  const r = await this.play(() => {
    const out = [];
    for (const row of STORY.enc.listed().filter(x => x.ref.startsWith('system:') && x.label.startsWith('Baqu'))) {
      STORY.click('enc', row.ref); const e = ENC.get(row.ref);
      out.push({ page: ENC.here() === row.ref, jumps: +/^Baqu, (\d+)/.exec(row.label)[1], where: e.where.jumps, shown: STORY.enc.entry().title });
      STORY.press('Backspace'); STORY.enc.type('baqu');
    }
    return out;
  });
  assert.equal(r.length, 2);
  for (const x of r) { assert.ok(x.page && x.shown === 'Baqu'); assert.equal(x.jumps, x.where); }
});

// ---------- looking things up ----------
const speciesOf = who => ({ Vesperi: 'vesper' }[who] || who.toLowerCase());
When('{captain} presses/press I and looks/look up {}', function (c, what) { return this.play(w => STORY.enc.lookUp(STORY.enc.nameOf(w)), what); });
When('{captain} looks/look up {}', function (c, what) { return this.play(w => STORY.enc.lookUp(STORY.enc.nameOf(w)), what); });
When('{captain} follows/follow a link to the {word}', function (c, who) { return this.play(k => STORY.enc.goTo(`species:${k}`), speciesOf(who)); });
When('{captain} follows/follow a link to a major species she/he/they has/have not met', function (c) {
  return this.play(() => STORY.enc.goTo(`species:${MAJOR.find(k => !G.codex[k])}`));
});
Given('{captain} has/have not yet met the {word}', async function (c, who) {
  assert.equal(await this.play(k => !!G.codex[k], speciesOf(who)), false);
});
When('{captain} meets/meet the {word} and looks/look them up again', function (c, who) {
  return this.play((k, name) => { G.codex[k] = 1; STORY.enc.lookUp(name); }, speciesOf(who), who);
});
Then('the {word} are not listed', async function (who) {
  const r = await this.play(() => ENC.list('species').map(r => SP[r.slice(8)].name).concat(STORY.enc.terms().map(t => t.text)));
  assert.ok(!r.includes(who), `${who} is listed`);
});
// The entry open, read off the page.
const entry = world => world.play(() => STORY.enc.entry());
Then('the entry gives their name, and says they have not been contacted', async function () {
  const e = await entry(this); assert.ok(e, 'no entry is open');
  assert.match(e.text, /not (yet )?(been )?contacted/i); assert.deepEqual(e.fields.map(f => f.label), ['Contact']);
});
Then('it gives no common name, body, mass, height, home, trait, homeworld, or etiquette', async function () {
  const e = await entry(this); const k = await this.play(n => Object.keys(SP).find(k => SP[k].name === n), e.title);
  const s = await this.play(k => ({ common: SP[k].common, body: SP[k].body, hw: U.homeworld[k] && sysName(stub(U.homeworld[k].id)), traits: (SP[k].traits || []).map(t => TRAITS[t].name) }), k);
  for (const w of [s.common, s.body, s.hw, ...s.traits].filter(Boolean)) assert.ok(!e.text.includes(w), `the entry says "${w}"`);
  for (const l of ['Mass', 'Height', 'Home', 'Traits', 'Homeworld', 'Etiquette']) assert.ok(!e.fields.some(f => f.label === l), `a "${l}" field`);
});
Then('it says nothing of white dwarfs', async function () { assert.ok(!/white dwarf/i.test((await entry(this)).text)); });
Then('the entry describes them, as every captain knows the Raiders', async function () {
  const [e, d] = [await entry(this), await this.play(() => SP.raider.desc)]; assert.ok(e.text.includes(d)); assert.ok(!/not (yet )?contacted/i.test(e.text));
});
Then('the entry gives both their names, their body, their mass, their height, and their home', async function () {
  const e = await entry(this), s = await this.play(n => { const k = Object.keys(SP).find(k => SP[k].name === n); return { proper: SP[k].proper, common: SP[k].common, body: SP[k].body }; }, e.title);
  for (const w of [s.proper, s.common, s.body]) assert.ok(e.text.includes(w), `"${w}" is missing`);
  for (const l of ['Mass', 'Height', 'Home']) assert.ok(e.fields.some(f => f.label === l), `no "${l}"`);
});
const links = (e, label) => (e.fields.find(f => f.label === label) || { links: [] }).links;
Then(/^their two traits, (.+) and (.+), are links$/, async function (a, b) {
  const e = await entry(this), titles = await this.play(refs => refs.map(r => encTitle(r)), links(e, 'Traits'));
  assert.deepEqual(titles, [a, b]);
});
Then('each kind of world they are at home on is a link', async function () {
  const e = await entry(this), want = await this.play(n => SP[Object.keys(SP).find(k => SP[k].name === n)].home.map(h => 'celestial.planets:' + h), e.title);
  assert.deepEqual([...links(e, 'Home')].sort(), [...want].sort());
});
Then('their homeworld\'s system is named, as a link', async function () {
  const e = await entry(this), want = await this.play(n => 'system:' + U.homeworld[Object.keys(SP).find(k => SP[k].name === n)].id, e.title);
  assert.deepEqual(links(e, 'Homeworld'), [want]);
});
Then('the civilisations the Kesh have founded that she has met are links', async function () {
  const e = await entry(this), want = await this.play(() => Object.keys(G.codex).filter(id => !SP[id] && ORG(id).kind === 'empire' && ORG(id).sp === 'kesh').map(id => 'civ:' + id));
  assert.deepEqual([...links(e, 'Civilisations founded')].sort(), want.sort());
});
Then('the systems she has visited where the Kesh live are listed under {string}, nearest first', async function (label) {
  const e = await entry(this), want = await this.play(() => Object.keys(G.visited).filter(id => SYS(id).peoples.some(p => p.sp === 'kesh')).sort((a, b) => encLy(a) - encLy(b)).slice(0, 6).map(id => 'system:' + id));
  assert.ok(want.length > 0, 'the Kesh live nowhere she has been'); assert.deepEqual(links(e, label), want);
});
Then('the entry says they are galactic, spread over half the galaxy', async function () { assert.match((await entry(this)).text, /Galactic: spread over half the galaxy/); });
Then('it says their homeworld is lost, and names the system where it lies abandoned, as a link', async function () {
  const e = await entry(this), hw = e.fields.find(f => f.label === 'Homeworld'), name = await this.play(() => sysName(stub(U.homeworld.human.id)));
  assert.ok(/Lost\./.test(hw.text) && hw.text.includes(name) && /abandoned/.test(hw.text) && hw.links.length === 1, hw.text);
});

// ---------- following a link, and Back ----------
When('{captain} presses/press the link to {}', function (c, what) {
  return this.play(w => {
    let words = w.replace(/^the /, '');
    if (/homeworld's system/.test(w)) { const f = STORY.enc.entry().fields.find(x => x.label === 'Homeworld'); STORY.mem.pressed = f.links[0]; STORY.mem.unvisited = G.visited[f.links[0].slice(7)] == null; words = encTitle(f.links[0]); }
    else if (w === 'that settlement') words = encTitle('settlement:' + STORY.mem.meetingAt);
    else words = words.replace(/ economy$/, '');
    STORY.enc.follow(words);
  }, what);
});
When('{captain} presses/press {string}', function (c, label) { return this.play(l => { const b = [...document.querySelectorAll('#panel button, #side button')].find(x => x.textContent.trim() === l); if (!b) throw new Error(`no "${l}" button`); b.click(); }, label); });
When('{captain} presses/press Back', function (c) { return this.play(() => STORY.click('encback')); });
When('{captain} presses/press the Back button', function (c) { return this.play(() => STORY.click('encback')); });
When('{captain} presses/press Back until the page closes', function (c) { return this.play(() => { for (let i = 0; i < 30 && STORY.enc.showing(); i++) STORY.click('encback'); }); });
// The name a step gives an entry, as its title.
const titled = what => what.replace(/^the /, '').replace(/ economy$/, '');
Then('the entry for {} is open', async function (what) {
  const r = await this.play(w => ({ page: ENC.here(), title: (STORY.enc.entry() || {}).title, want: w === 'the capital\'s system' ? sysName(stub(U.homeCiv.cap)) : null }), what);
  assert.equal(r.title, r.want || titled(what), `the page is ${r.page}`);
});
Then('the entry for {} is open, and lists the Kesh among the peoples who have it', async function (what) {
  const e = await entry(this); assert.equal(e.title, titled(what));
  assert.ok(links(e, 'Peoples').includes('species:kesh'), JSON.stringify(e.fields));
});
Then('the entry for {} is open, and lists the hulls it builds, as links', async function (what) {
  const e = await entry(this), want = await this.play(n => HULLS.filter(h => CORPS[h.corp].name === n).map(h => encHullRef(h.id)), titled(what));
  assert.equal(e.title, titled(what)); assert.deepEqual([...links(e, 'Hulls')].sort(), want.sort());
});
Then('"See also" lists, once each, every entry the text links to', async function () {
  const e = await entry(this), all = e.fields.flatMap(f => f.links);
  assert.ok(e.see.length > 5); assert.deepEqual([...e.see].sort(), [...new Set(all)].sort());
});
Then('each is a button', async function () {
  const r = await this.play(() => ({ see: STORY.enc.entry().see, buttons: [...document.querySelectorAll('#panel .enc-see button[data-a="enc"]')].map(b => b.dataset.v) }));
  assert.deepEqual(r.buttons, r.see);
});
When('{captain} presses/press I and opens/open ten entries, one from another', function (c) {
  return this.play(() => {
    STORY.mem.day0 = G.day; STORY.mem.career0 = JSON.stringify(G);
    STORY.enc.open(); STORY.click('enc', 'list:species'); STORY.click('enc', 'species:kesh');
    // each new entry is one that the page in hand links to; at a dead end, one step Back
    const seen = new Set([ENC.here()]);
    for (let n = 0; seen.size < 10; n++) {
      if (n > 100 || !STORY.enc.showing()) throw new Error(`stuck after ${seen.size} entries`);
      const t = STORY.enc.terms().find(x => !seen.has(x.ref) && x.ref.indexOf('list:') < 0);
      if (t) { seen.add(t.ref); t.el.click(); } else STORY.press('Backspace');
    }
  });
});
Then('her/his/their career is as it was', async function () { assert.ok(await this.play(() => JSON.stringify(G) === STORY.mem.career0)); });
