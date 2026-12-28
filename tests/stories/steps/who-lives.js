'use strict';
// Who lives here (tests/stories/who-lives-here.feature): the port descriptors, the overview's list of
// peoples, the Peoples row, the shares that add up, and the gate map's panel. The page is read as a
// player reads it; the data (SP, a port's pops, its system's peoples) is only what the screen is checked against.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const sentences = t => t.split(/(?<=[.!?])\s+/);
const words = t => t.split(/\s+/).filter(Boolean).length;
const pct = line => { const m = line.match(/(\d+)% |^(\d+)%/); return m ? +(m[1] || m[2]) : 0; };

// Steps run inside the page, so what they share is put there once, in STORY.mem.who.
function helpers() {
  const living = l => l.pops || SYS(l.sys).peoples || [];
  const top = P => P.slice().sort((a, b) => b.share - a.share)[0];
  const FIND = {
    leads: (l, P) => P.length >= 2 && top(P).sp !== l.sp && P.some(p => p.sp === l.sp),
    most: (l, P) => P.length >= 2 && top(P).share > 0.5,
    several: (l, P) => P.length >= 3 && top(P).share <= 0.5,
    one: (l, P) => P.length === 1 && P[0].sp === l.sp,
    five: (l, P) => P.length >= 5,
    five_led: (l, P) => P.length === 5 && top(P).sp !== l.sp && P.some(p => p.sp === l.sp),
    conquest: (l, P) => P.some(p => p.origin === 'subjugated') && P.some(p => p.origin === 'conquerors'),
    station: (l, P) => !!l.pops && l.type === 'station' && SYS(l.sys).peoples.length >= 4 && l.pops.length === 3,
    away: (l, P) => P.length > 0 && !P.some(p => p.sp === l.sp),
    claim: (l, P) => !P.length && /Claim/.test(l.sname)
  };
  // The nearest port of a kind that she can dock at.
  STORY.mem.who = {
    living,
    find(kind, hops, cap = 4000) {
      for (const s of nearSystems(hops, cap)) for (const l of s.locs) {
        if (l.settle && l.dock && l.sp !== 'quiet' && l.hazard <= pstats().env && rep(l.owner) > -30 && FIND[kind](l, living(l))) return l;
      }
      return null;
    },
    // what the screen is checked against: the port, its counted peoples, and the catalogue's words
    ctx() {
      const l = PORT.loc, s = SYS(l.sys), P = living(l), name = k => SP[k].common ? `${SP[k].name} (${SP[k].common})` : SP[k].name;
      return { ov: STORY.overview(), own: !!l.pops, builders: l.sp, loc: l.id, sys: s.peoples.map(p => ({ sp: p.sp, share: p.share })), origin: ORIGIN, desc: SP[l.sp].desc,
        P: P.map(p => ({ sp: p.sp, share: p.share, origin: p.origin })), names: Object.fromEntries(P.concat([{ sp: l.sp }]).map(p => [p.sp, { name: name(p.sp), plain: SP[p.sp].name, port: SP[p.sp].port }])) };
    }
  };
}
const play = (w, fn, ...a) => w.play(helpers).then(() => w.play(fn, ...a));

// The Given steps: a port of a kind within so many jumps, remembered as the place to fly to.
const given = (text, kind, hops, slot = 'place') => Given(text, async function () {
  const found = await play(this, (kind, hops, slot) => { const l = STORY.mem.who.find(kind, hops); if (l) STORY.mem[slot] = l.id; return l && l.sname; }, kind, hops, slot);
  assert.ok(found, `no such port within ${hops} jumps`);
});
given('a port built by one people where another people are the largest share lies within eight jumps', 'leads', 8);
given('a port where one people are more than half of several lies within eight jumps', 'most', 8, 'first');
given('a port where several peoples live and none is more than half lies within eight jumps', 'several', 8, 'second');
given('a port where only one people live lies within eight jumps', 'one', 8);
given('a port where five or more peoples live lies within eight jumps', 'five', 8);
given('a port where natives live under conquest lies within twelve jumps', 'conquest', 12);
given('a station in a system where four or more peoples live lies within eight jumps', 'station', 8);
given('a port whose builders are not among those who live there lies within eight jumps', 'away', 8);
given('a claim station in a system where nobody is counted lies within eight jumps', 'claim', 8);
Given('a system where five or more peoples live lies within eight jumps', async function () {
  const found = await this.play(() => { const s = nearSystems(8, 300).find(s => s.peoples.length >= 5); if (s) STORY.mem.sys = s.id; return s && s.name; });
  assert.ok(found, 'no system of five peoples within eight jumps');
});
When('{captain} flies/fly to the {word} and docks/dock', function (c, which) {
  return this.play(slot => { STORY.dockAt(locById(STORY.mem[slot])); }, which);
});
When('{captain} travels/travel to the nearest port where five peoples live, built by a people who are not the largest of them, and docks/dock', async function (c) {
  const found = await play(this, () => { const l = STORY.mem.who.find('five_led', 14, 2000); if (!l) return null; STORY.visit(l.sys); F.ents = []; STORY.dockAt(l); return l.sname; });
  assert.ok(found, 'no such port within fourteen jumps');
});

// ---------- the descriptors ----------
When('the catalogue lists the peoples who can live at a port or build one', async function () {
  this.peoples = await this.play(() => MAJOR.concat(['free', 'vesper']).map(k => ({ k, major: MAJOR.includes(k), name: SP[k].name, proper: SP[k].proper, common: SP[k].common, port: SP[k].port, desc: SP[k].desc })));
});
Then('they are the 26 major species, the Freeholders, and the Vesperi', function () {
  assert.equal(this.peoples.length, 28);
  assert.deepEqual(this.peoples.slice(26).map(p => p.k), ['free', 'vesper']);
});
Then('each has a port descriptor of three sentences, 40 to 70 words long', function () {
  for (const p of this.peoples) { assert.equal(sentences(p.port).length, 3, p.k); assert.ok(words(p.port) >= 40 && words(p.port) <= 70, `${p.k}: ${words(p.port)} words`); }
});
Then('each opening sentence is at most 30 words, and names its people', function () {
  for (const p of this.peoples) { const s = sentences(p.port)[0]; assert.ok(words(s) <= 30, `${p.k}: ${words(s)} words`); assert.ok(s.includes(p.major ? p.proper : p.name), `${p.k}: "${s}"`); }
});
Then('each major species\' opening sentence gives its proper name and its common name', function () {
  for (const p of this.peoples.filter(p => p.major)) { const s = sentences(p.port)[0]; assert.ok(s.includes(p.proper) && s.includes(p.common), `${p.k}: "${s}"`); }
});
Then('each still has its one line for the encyclopedia', function () {
  for (const p of this.peoples) assert.ok(typeof p.desc === 'string' && p.desc.length > 10 && p.desc !== p.port, p.k);
});

// ---------- reading the overview ----------
const read = w => play(w, () => STORY.mem.who.ctx()).then(c => (w.seen = c));
// A heading's share, as a number, or 0 for "under 1%".
const share = head => { const m = head.match(/ · (\d+)% · /); return m ? +m[1] : 0; };
// The entries of those who live there: every one but a builder who does not.
const living = c => c.ov.entries.slice(0, c.P.length);
Then('the overview has the heading {string}', async function (h) { assert.ok((await read(this)).ov.headings.includes(h), 'no such heading'); });
Then('its first entry is the people with the largest share, described by all three sentences of their descriptor', async function () {
  const c = await read(this), t = c.P.slice().sort((a, b) => b.share - a.share)[0];
  assert.ok(c.ov.entries[0].head.startsWith(c.names[t.sp].name), `${c.ov.entries[0].head} is not ${t.sp}`);
  assert.equal(c.ov.entries[0].text, c.names[t.sp].port);
});
Then('the builders\' entry comes after it, marked {string}', async function (mark) {
  const c = await read(this), i = c.ov.entries.findIndex(e => e.head.endsWith(` · ${mark}`));
  assert.ok(i > 0, `no entry marked "${mark}" after the first: ${c.ov.entries.map(e => e.head).join(' | ')}`);
  assert.ok(c.ov.entries[i].head.startsWith(c.names[c.builders].name));
});
Then('the {string} row names the builders', async function (row) { const c = await read(this); assert.ok(c.ov.rows[row].includes(c.names[c.builders].name), c.ov.rows[row]); });
Then('the builders\' old one line is nowhere on the overview', async function () { const c = await read(this); assert.ok(!c.ov.text.includes(c.desc), c.desc); });

// ---------- counting them in words ----------
const best = c => c.P.slice().sort((a, b) => b.share - a.share)[0];
const plain = (c, k) => c.names[k].plain.replace(/^The /, '');
Then('the overview counts its peoples in words, and says most are the largest', async function () {
  const c = await read(this);
  assert.match(c.ov.count, /^[A-Z][\w-]+ peoples live here, and most are [^.]+\.$/); assert.ok(c.ov.count.includes(plain(c, best(c).sp)), c.ov.count);
});
Then('the overview counts its peoples in words, and says the first are the largest of them', async function () {
  const c = await read(this);
  assert.match(c.ov.count, /^[A-Z][\w-]+ peoples live here, and .+ are the largest of them\.$/); assert.ok(c.ov.count.includes(plain(c, best(c).sp)), c.ov.count);
});
Then('it does not say {string}', async function (w) { assert.ok(!(await read(this)).ov.count.includes(w)); });
Then('the overview says only that people live there', async function () {
  const c = await read(this); assert.match(c.ov.count, /^Only .+ live here\.$/); assert.ok(c.ov.count.includes(plain(c, c.P[0].sp)), c.ov.count);
});
Then('they are described by all three sentences of their descriptor', async function () { const c = await read(this); assert.equal(c.ov.entries[0].text, c.names[c.P[0].sp].port); });
Then('the overview has no other entry', async function () { assert.equal((await read(this)).ov.entries.length, 1); });

// ---------- every one of them ----------
Then('the overview has an entry for every people living there, largest share first', async function () {
  const c = await read(this), e = living(c);
  assert.equal(e.length, c.P.length);
  assert.equal(c.ov.entries.length, c.P.length + (c.P.some(p => p.sp === c.builders) ? 0 : 1));
  const order = c.P.slice().sort((a, b) => b.share - a.share).map(p => p.share);
  const shares = e.map(x => c.P.find(p => x.head.startsWith(c.names[p.sp].name + ' · ')).share);
  assert.deepEqual(shares, order);
});
Then('each entry is headed by the people\'s name, its common name, its share, and how it came there', async function () {
  const c = await read(this);
  for (const [i, p] of c.P.slice().sort((a, b) => b.share - a.share).entries()) {
    const h = c.ov.entries[i].head;
    assert.ok(h.startsWith(`${c.names[p.sp].name} · `), h); assert.match(h, / · (\d+%|under 1%) · /); assert.ok(h.includes(` · ${c.origin[p.origin]}`), h);
  }
});
Then('the first entry holds all three sentences of its people\'s descriptor', async function () { const c = await read(this); assert.equal(sentences(c.ov.entries[0].text).length, 3); });
Then('every other entry holds its people\'s opening sentence, and no more', async function () {
  const c = await read(this);
  for (const e of c.ov.entries.slice(1)) assert.equal(sentences(e.text).length, 1, e.head);
});
Then('the Peoples row lists every one of them, not the first four', async function () { const c = await read(this); assert.equal(c.ov.lines.Peoples.length, c.P.length); assert.ok(c.P.length >= 5); });

// ---------- however they came there ----------
Then('the conquerors and the conquered each have an entry', async function () {
  const c = await read(this);
  for (const o of ['conquerors', 'subjugated']) assert.ok(c.ov.entries.some(e => e.head.includes(c.origin[o])), o);
});
Then('one is headed {string} and the other {string}', async function (a, b) {
  const c = await read(this);
  for (const w of [a, b]) assert.ok(c.ov.entries.some(e => e.head.includes(` · ${w}`)), w);
});

// ---------- a port drawn by hand ----------
const draw = (w, pops) => play(w, pops => {
  const l = Object.assign({}, SYS(U.homeCiv.cap).locs.find(x => x.settle), { pops, sp: 'human' }), d = document.createElement('div');
  d.innerHTML = TAB.overview(l, pstats());
  return { ov: STORY.overview(d), skeer: SP.skeer.name };
}, pops).then(r => (w.drawn = r));
When('the overview is drawn for a port where one people in two hundred are Skeer', function () {
  return draw(this, [{ sp: 'human', share: 0.995, origin: 'settlers' }, { sp: 'skeer', share: 0.005, origin: 'refugees' }]);
});
Then('the Skeer have an entry, headed {string}', function (w) {
  assert.ok(this.drawn.ov.entries.some(e => e.head.startsWith('Skeer') && e.head.includes(` · ${w} · `)), this.drawn.ov.entries.map(e => e.head).join(' | '));
});
Then('the Peoples row lists them as {string}', function (w) { assert.ok(this.drawn.ov.lines.Peoples.some(x => x.startsWith(`${w} Skeer`)), this.drawn.ov.lines.Peoples.join(' | ')); });
When('the overview is drawn for a port where three peoples live in equal thirds', function () {
  return draw(this, [{ sp: 'vashti', share: 1 / 3, origin: 'settlers' }, { sp: 'human', share: 1 / 3, origin: 'natives' }, { sp: 'ossrek', share: 1 / 3, origin: 'settlers' }]);
});
Then('their shares read {string}, {string}, and {string}, in the roster\'s order', function (a, b, c) {
  assert.deepEqual(this.drawn.ov.entries.map(e => e.head.match(/· (\d+%) ·/)[1]), [a, b, c]);
  assert.deepEqual(this.drawn.ov.entries.map(e => e.head.split(' ')[0]), ['Humans', 'Ossrek', 'Vashti']);
});
When('the overview is drawn for a port where one people in two hundred are Skeer and the rest are Human', function () {
  return draw(this, [{ sp: 'human', share: 0.995, origin: 'settlers' }, { sp: 'skeer', share: 0.005, origin: 'refugees' }]);
});
Then('the Humans\' share reads {string} and the Skeer\'s {string}', function (a, b) {
  const [h, s] = this.drawn.ov.entries.map(e => e.head);
  assert.ok(h.includes(` · ${a} · `) && s.includes(` · ${b} · `), `${h} | ${s}`);
});

// ---------- shares that add up ----------
Then('the station\'s residents are the three largest of its system\'s peoples, in the system\'s order', async function () {
  const c = await read(this);
  assert.equal(c.own, true); assert.deepEqual(c.P.map(p => p.sp), c.sys.slice(0, 3).map(p => p.sp));
  living(c).forEach((e, i) => assert.ok(e.head.startsWith(`${c.names[c.P[i].sp].name} · `), e.head));
});
Then('their shares add up to 100%, in the entries\' headings and in the Peoples row', async function () {
  const c = await read(this);
  assert.equal(living(c).reduce((a, e) => a + share(e.head), 0), 100);
  assert.equal(c.ov.lines.Peoples.reduce((a, x) => a + pct(x), 0), 100);
});
Then('each people is to the others as it is in the system', async function () {
  const c = await read(this);
  c.P.forEach((p, i) => assert.ok(Math.abs(p.share / c.P[0].share - c.sys[i].share / c.sys[0].share) < 1e-9, `${p.sp}`));
});
const openMap = (w, sys) => w.play(sys => { STORY.undock(); STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open'); MAP.sel = sys; UI.mapSide(); STORY.frames(1); return null; }, sys);
When('{captain} opens/open the map and selects/select that system', async function (c) { await openMap(this, await this.play(() => locById(PORT.loc ? PORT.loc.id : STORY.mem.place).sys)); });
When('{captain} flies/fly there, opens/open the map, and selects/select that system', async function (c) {
  await this.play(() => { STORY.visit(STORY.mem.sys); F.ents = []; });
  await openMap(this, await this.play(() => STORY.mem.sys));
});
// What the system panel should list: the system's peoples, in order, each with its whole percentage.
const panel = async w => {
  const r = await w.play(() => { const s = SYS(MAP.sel); return { lines: STORY.sidePeoples(), shown: peoplesShown(s.peoples).map(p => ({ sp: p.sp, shown: p.shown, name: SP[p.sp].name, origin: ORIGIN[p.origin] })), n: s.peoples.length }; });
  return r;
};
Then('the system panel lists every one of its peoples, with the system\'s own shares', async function () {
  const r = await panel(this); assert.equal(r.lines.length, r.n); this.panel = r;
  r.lines.forEach((x, i) => assert.ok(x.startsWith(`${r.shown[i].shown} ${r.shown[i].name}`), `${x} is not ${r.shown[i].shown} ${r.shown[i].name}`));
});
Then('those add up to 100% too', function () { assert.equal(this.panel.lines.reduce((a, x) => a + pct(x), 0), 100); });
Then('the system panel lists every one of its peoples, with its share and how it came there', async function () {
  const r = await panel(this); assert.ok(r.n >= 5); assert.equal(r.lines.length, r.n);
  r.lines.forEach((x, i) => assert.ok(x.startsWith(`${r.shown[i].shown} ${r.shown[i].name}`) && x.endsWith(r.shown[i].origin), x));
});

// ---------- every count in the neighbourhood ----------
When('every port within six jumps of the start is counted', async function () {
  this.counts = await this.play(() => {
    const out = [];
    for (const id of region(U.start, 6, 500)) { const s = SYS(id); for (const l of s.locs) if (l.settle && l.pops) out.push({ id: l.id, own: l.pops.map(p => p.share), shown: peoplesShown(l.pops).map(x => ({ shown: x.shown, share: x.share })) }); }
    return out;
  });
  assert.ok(this.counts.length > 150, `${this.counts.length} ports with a count of their own`);
});
Then('the stored shares of each port\'s own count sum to 1', function () {
  for (const p of this.counts) assert.ok(Math.abs(p.own.reduce((a, x) => a + x, 0) - 1) < 1e-9, p.id);
});
Then('the percentages shown for each port sum to exactly 100, leaving aside any {string}', function (under) {
  for (const p of this.counts) assert.equal(p.shown.reduce((a, x) => a + (x.shown === under ? 0 : parseInt(x.shown, 10)), 0), 100, p.id);
});
Then('each port\'s peoples are listed largest share first', function () {
  for (const p of this.counts) p.shown.forEach((x, i) => { if (i) assert.ok(x.share <= p.shown[i - 1].share, p.id); });
});

// ---------- the builders ----------
Then('the entries of those who live there come first, largest share first', async function () {
  const c = await read(this), e = c.ov.entries;
  assert.equal(e.length, c.P.length + 1);
  assert.ok(!e.slice(0, -1).some(x => x.head.includes('built this place')));
  const shares = e.slice(0, -1).map(x => c.P.find(p => x.head.startsWith(c.names[p.sp].name + ' · ')).share);
  assert.deepEqual(shares, shares.slice().sort((a, b) => b - a));
});
Then('the builders\' entry comes last, headed {string} with no share', async function (mark) {
  const c = await read(this);
  assert.equal(c.ov.entries[c.ov.entries.length - 1].head, `${c.names[c.builders].name} · ${mark}`);
});
Then('it holds their opening sentence, and no more', async function () {
  const c = await read(this), e = c.ov.entries[c.ov.entries.length - 1];
  assert.equal(e.text, sentences(c.names[c.builders].port)[0]);
});

// ---------- nobody counted, the capital, the minor peoples ----------
Then('the overview says {string}', async function (t) { assert.equal((await read(this)).ov.count, t); });
Then('the builders are described by all three sentences of their descriptor', async function () {
  const c = await read(this); assert.equal(c.ov.entries.length, 1); assert.equal(c.ov.entries[0].text, c.names[c.builders].port);
});
Then('the Peoples row names the builders, with no share', async function () {
  const c = await read(this), row = c.ov.rows.Peoples;
  assert.ok(row.includes(c.names[c.builders].name) && !/\d/.test(row), row);
});
Then('the overview describes each people of the capital\'s system, largest share first', async function () {
  const c = await read(this);
  assert.equal(c.own, false);
  assert.equal(living(c).length, c.sys.length);
  living(c).forEach((e, i) => assert.ok(e.head.startsWith(`${c.names[c.sys[i].sp].name} · `), e.head));
});
Then('the Vesperi are described by all three sentences of their descriptor', async function () {
  const c = await read(this); assert.equal(c.ov.entries[0].text, c.names.vesper.port);
});

// The way to the Ember Hall, crossed gate by gate as a captain would.
When('{captain} travels/travel there gate by gate', async function (c) {
  const r = await this.play(() => {
    STORY.undock();
    return STORY.routeTo(STORY.mem.qsys);
  });
  assert.deepEqual(r, { arrived: true, dead: false });
});
