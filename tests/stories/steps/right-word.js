'use strict';
// The right word (tests/stories/the-right-word.feature): what the game writes in the places the story names: "a" and "an",
// the small words of a name, a people before a noun, a count of 1, and the passengers' words. The page is read as a player
// reads it; the game's own data is only what the words are checked against.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const CAPTAIN = '(?:[A-Z][a-z]+(?: [A-Z][a-z]+)?|she|he|they)';
const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
const text = (world, fn, ...a) => world.play(fn, ...a);

// ---------- what she reads ----------
Then('the landing page says {string}', async function (words) {
  const r = await this.play(() => ({ open: UI.open, text: STORY.panelText() }));
  assert.equal(r.open, 'land'); assert.ok(r.text.includes(words), `the landing page says: ${r.text.slice(0, 400)}`);
});
Then('her/his/their log has the line {string}', async function (line) {
  const log = await this.play(() => G.log.map(l => l.text));
  assert.ok(log.includes(line), `the log has: ${JSON.stringify(log.slice(0, 6))}`);
});
Then('the offer says {string}', async function (words) {
  const r = await this.play(() => ({ open: UI.open, text: STORY.panelText() }));
  assert.equal(r.open, 'death'); assert.ok(r.text.includes(words), `the offer says: ${r.text.slice(0, 400)}`);
});

// ---------- a and an ----------
When('the toolbox puts "a" or "an" before {string}', function (word) { this.said = this.box.play(w => aan(w), word); });
Then('it writes {string}', function (words) { assert.equal(this.said, words); });

// ---------- a port, and its government ----------
// Flies to a port of that name, so many jumps away, and docks.
When(new RegExp(`^${CAPTAIN} travels to (.+), (\\w+) jumps away, and docks$`), async function (name, n) {
  const r = await this.play((name, n) => {
    for (const s of nearSystems(n, 3000)) {
      const l = s.locs.find(x => x.settle && x.dock && x.sname === name);
      if (l && hops(G.sys, s.id) === n) { STORY.visit(s.id); F.ents = []; STORY.dockAt(l); return { open: UI.open, at: PORT.loc && PORT.loc.sname }; }
    }
    return null;
  }, name, NUMBER[n]);
  assert.ok(r, `no port called ${name}, ${n} jumps away`); assert.deepEqual(r, { open: 'dock', at: name });
});
When(new RegExp(`^${CAPTAIN} travels to (\\w+), (\\w+) jumps away, where the Quiet live$`), async function (name, n) {
  const ok = await this.play((name, n) => {
    const s = nearSystems(n, 3000).find(x => x.name === name && hops(G.sys, x.id) === n);
    if (!s) return false;
    STORY.visit(s.id); return s.peoples.some(p => p.sp === 'quiet');
  }, name, NUMBER[n]);
  assert.ok(ok, `no system called ${name}, ${n} jumps away, where the Quiet live`);
});
Then('the port\'s header names its government {string}', async function (name) {
  const r = await this.play(() => ({ header: document.querySelector('#panel header.dh p').textContent, govt: ORG(PORT.loc.owner).name }));
  assert.equal(r.govt, name); assert.ok(r.header.includes(name), `the header says: ${r.header}`);
});
Then('the first line of that government\'s entry begins {string}', async function (words) {
  const gist = await this.play(() => ENC.get('org:' + PORT.loc.owner).gist);
  assert.ok(gist.startsWith(words), gist);
});

// ---------- the names a galaxy makes ----------
When(/^every organisation within six jumps of the start is named in galaxies (\d+), (\d+), and (\d+)$/, async function (a, b, c) {
  this.named = await this.play(seeds => Object.fromEntries(seeds.map(seed => {
    genUniverse(seed);
    for (const sid of region(U.start, 6, 2500)) { polOf(sid); SYS(sid); }
    return [seed, Object.values(U.orgs).map(o => o.name).filter(Boolean)];
  })), [+a, +b, +c]);
});
Then('none has "Of" or "The" anywhere but at its start', function () {
  for (const [seed, names] of Object.entries(this.named)) {
    assert.ok(names.length > 100, `${names.length} organisations in galaxy ${seed}`);
    assert.deepEqual(names.filter(n => /\s(Of|The)\b/.test(n)), [], `galaxy ${seed}`);
  }
});
Then('galaxy {int} names one {string}', function (seed, name) { assert.ok(this.named[seed].includes(name), `galaxy ${seed} has no ${name}`); });
Then('the government of Sensha is named {string}', async function (name) {
  const names = await this.play(() => nearSystems(8, 3000).filter(s => s.name === 'Sensha').flatMap(s => s.govs.map(id => ORG(id).name)));
  assert.ok(names.includes(name), names.join(', '));
});

// ---------- a people ----------
Then('the overview calls the Enneth {string}', async function (words) {
  const heads = await this.play(() => [...document.querySelectorAll('#panel .res h4')].map(h => h.textContent.replace(/\s+/g, ' ')));
  assert.ok(heads.some(h => h.startsWith('Enneth') && h.includes(words)), heads.join(' | '));
});
Then('nowhere does it say {string}', async function (words) {
  const t = await this.play(() => STORY.panelText());
  assert.ok(!t.includes(words), `the page says "${words}"`);
});
Then('the scan names the ship\'s people {string}, and not {string}', async function (adj, plural) {
  const said = await this.play(() => { STORY.framesUntil(() => STORY.msgs().some(t => /^Scan:/.test(t)), 'the scan', 600); return STORY.msgs().find(t => /^Scan:/.test(t)); });
  assert.ok(said.includes(`, ${adj} `), said); assert.ok(!said.includes(`, ${plural} `), said);
});
// The console's page, read and closed again.
const console = (world, page) => world.play(page => { STORY.undock(); STORY.press('KeyI'); STORY.click('stab', page); const t = STORY.panelText(); STORY.press('Escape'); return t; }, page);
Then('the console\'s ship page says {string}', async function (words) {
  const t = await console(this, 'ship'); assert.ok(t.includes(words), t.slice(0, 600));
});

// ---------- one of a thing ----------
Given('{captain} has/have 1 passenger aboard, 1 day left to deliver them, and no berth free', function (c) {
  return this.play(() => {
    const l = PORT.loc || locById(G.p.lastDock);
    G.jobs.push({ id: 'story-pax', type: 'passenger', pax: 1, from: l.id, to: l.id, owner: l.owner, pay: 800, deadline: G.day + 1, desc: 'Transport 1 passenger (a pilgrim) to the same dock. Needs 1 free berth.' });
    G.p.hands += Math.max(0, pstats().berths - crewCount() - paxCount()); syncP();
  });
});
Given('news in Talprivel\'s cantina is 1 day ahead of lightlag', async function () {
  const ok = await this.play(() => {
    const cap = U.homeCiv.cap, far = nearSystems(6, 300).find(s => s.id !== cap && newsLag(s.id, cap) >= 2);
    if (!far) return false;
    const e = STORY.breakNews('festival', far.id); e.t = G.day + 1 - newsLag(far.id, cap); G.known[e.id] = G.day;
    return !knows(e, cap);
  });
  assert.ok(ok, 'no system within six jumps is two days of lightlag from the capital');
});
// The offers on the board, each as the text of its entry and the words of its refusal.
const offers = world => world.play(() => [...document.querySelectorAll('#panel .jobs')[0].querySelectorAll('li')].map(li => ({ text: li.querySelector('p').textContent, refused: (li.querySelector('em') || {}).textContent || null })));
Then('the board offers {string}', async function (words) {
  const list = await offers(this); this.offer = list.find(o => o.text.includes(words));
  assert.ok(this.offer, `the board offers: ${list.map(o => o.text.slice(0, 60)).join(' | ')}`);
});
Then('that offer ends {string}, and is refused with {string}', function (end, refusal) {
  assert.ok(this.offer.text.endsWith(end), this.offer.text); assert.equal(this.offer.refused, refusal);
});
Then('her/his/their own contract has {string}', async function (words) {
  const t = await this.play(() => document.querySelectorAll('#panel .jobs')[1].textContent);
  assert.ok(t.includes(words), t);
});
Then('the cantina says {string}', async function (words) {
  const t = await this.play(() => STORY.panelText());
  assert.ok(t.includes(words), t.slice(0, 500));
});
Then('the cantina offers {word} {word} as {string}', async function (first, last, words) {
  const li = await this.play(name => [...document.querySelectorAll('#panel .crew li')].map(li => li.textContent.replace(/\s+/g, ' ')).find(t => t.startsWith(name)), `${first} ${last}`);
  assert.ok(li, `the cantina offers no ${first} ${last}`); assert.ok(li.includes(words), li);
});

// ---------- contracts ----------
When(/^every contract board within four jumps of the start is read on days 0, 10, and 20 in galaxies (\d+), (\d+), and (\d+)$/, async function (a, b, c) {
  this.read = await this.play(seeds => Object.fromEntries(seeds.map(seed => {
    genUniverse(seed); difficulty = 'medium';
    G = { day: 0, sys: U.start, taken: {}, surveyed: {}, looted: {}, scanned: {}, events: [], known: {}, told: {}, rep: {}, wear: {}, markets: {}, seen: {} };
    const out = [];
    for (const day of [0, 10, 20]) { G.day = day; for (const sid of region(U.start, 4, 400)) for (const l of settlements(sid)) for (const j of boardJobs(l)) out.push({ desc: j.desc, pax: j.pax || 0 }); }
    return [seed, out];
  })), [+a, +b, +c]);
  this.contracts = Object.values(this.read).flat();
  assert.ok(this.contracts.length > 3000, `${this.contracts.length} contracts read`);
});
Then('no contract reads "1" and then a plural', function () {
  const bad = this.contracts.filter(j => /(?<![\d.,])1 [A-Za-z][A-Za-z-]*s\b/.test(j.desc)).map(j => j.desc.slice(0, 90));
  assert.deepEqual([...new Set(bad)].slice(0, 5), []);
});
const ONE = ['a pilgrim', 'a refugee', 'a surveyor', 'a touring singer', 'a brood-auditor', 'a honeymooner', 'a very quiet diplomat'];
const SEVERAL = ['pilgrims', 'refugees', 'surveyors', 'a touring choir', 'brood-auditors', 'honeymooners', 'very quiet diplomats'];
const carrying = (world, counts, words) => {
  const seen = new Set(), wrong = [];
  for (const j of world.contracts) {
    const m = /^Transport (\d+) passengers? \((.+?)\) to /.exec(j.desc);
    if (!m || !counts.includes(+m[1])) continue;
    (words.includes(m[2]) ? seen : wrong).add ? seen.add(m[2]) : wrong.push(j.desc.slice(0, 80));
  }
  assert.deepEqual(wrong, []); assert.deepEqual([...seen].sort(), words.slice().sort());
};
Then('each contract to transport 1 passenger names one person', function () { carrying(this, [1], ONE); });
Then('each contract to transport {int}, {int}, or {int} passengers names several', function (a, b, c) { carrying(this, [a, b, c], SEVERAL); });

// ---------- the stargazers ----------
Then(/^every sentence of the three lines (?:she|he|they) prompt(?:s)? starts with a capital$/, async function () {
  const lines = (await this.play(() => STORY.mem.seen)).split(' | ').filter(t => /\(\d of \d suns\)$/.test(t));
  assert.equal(lines.length, 3, `the lines: ${lines.join(' | ')}`);
  for (const t of lines) for (const s of t.replace(/ \(\d of \d suns\)$/, '').split(/(?<=[.!?])\s+/)) assert.ok(/^[A-Z]/.test(s), `"${s}" in "${t}"`);
});
