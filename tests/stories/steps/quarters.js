'use strict';
// Quarters for everyone (tests/stories/quarters-for-everyone.feature): the quarters each people have at a port, the Interior row,
// who goes aboard and through which quarters, what a captain is told, and the neighbourhood of the start. The page is read as a
// player reads it (the Interior row, the tabs, the notes); the game's own rules (quartersOf, wayAboard) only find the ports to fly
// to, and the stored data is what the screen is checked against.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const { part } = require('../../harness');

// Steps run inside the page, so what they share is put there once, in STORY.mem.q.
function helpers() {
  const ok = l => l.settle && l.dock && l.sp !== 'quiet' && rep(l.owner) > -30 && l.stype !== undefined;
  const sysPeoples = l => (l.pops || SYS(l.sys).peoples || []).map(p => p.sp);
  const shirt = HULL.skiff.env, plainHz = n => hz(n).replace(/<[^>]*>/g, '');
  // each kind of port: a test of the port, its quarters, the ship's tolerance, the captain's people, and the story's arguments
  const FIND = {
    built: (l, qs, env, own, a) => l.sp === a.builder && l.stype !== 'concourse' && qs.some(q => !q.builders && q.sp === a.lives),
    mild: (l, qs, env, own, a) => l.hazard > env && l.stype !== 'concourse' && !qs.some(q => q.sp === a.none) && qs.some(q => !q.builders && q.hazard <= env),
    none: (l, qs, env, own, a) => {
      const e = a.env == null ? shirt : a.env;
      return qs.length >= 2 && l.stype !== 'concourse' && qs.every(q => q.hazard > e && q.sp !== own) && (a.env != null || env <= e || l.hazard <= env);
    },
    outpost: (l, qs, env, own, a) => l.stype === 'outpost' && !l.pops && sysPeoples(l).includes(a.lives) && sysPeoples(l).some(sp => SP[sp].hab > 1),
    carrier: (l, qs, env, own, a) => l.stype === 'carrier' && l.hazard > env && !l.pops && sysPeoples(l).includes(a.lives),
    concourse: l => l.stype === 'concourse' && SYS(l.sys).peoples.length >= 2,
    past: (l, qs, env, own, a) => l.sp !== a.own && l.stype !== 'concourse' && l.hazard > env && qs.some(q => !q.builders && q.sp === a.own && q.hazard > env),
    harsher: (l, qs, env, own, a) => l.hazard >= a.hazard && qs.every(q => q.sp !== a.own && q.hazard >= a.hazard),
    thalm: (l, qs, env, own, a) => l.sp === a.builder && l.stype !== 'concourse' && qs.every(q => q.sp === a.builder || q.hazard > SP[a.builder].hab)
  };
  STORY.mem.q = {
    // From the title screen (or a game's menu): describes the galaxy in Advanced world generation, with the captain's people, and starts it.
    newOf(sp, seed) { UI.intro(); STORY.click('worldgen'); STORY.click('wgset', 'species:' + sp); STORY.type('#wgseed', seed); STORY.click('wgstart'); STORY.readPapers(); },
    find(kind, hops, a = {}, cap = 3000) {
      for (const s of nearSystems(hops, cap)) for (const l of s.locs) if (ok(l) && FIND[kind](l, quartersOf(l), pstats().env, G.p.sp, a)) return l;
      return null;
    },
    // what the screen says of the docked port, and what it is checked against
    read() {
      const l = PORT.loc, ov = STORY.overview(), rows = whoLives(l).rows;
      return { open: UI.open, tether: PORT.tether, drones: PORT.drones, tabs: STORY.tabs(), notes: STORY.notes().filter(n => /^(The halls here|The mildest quarters|Interior conditions)/.test(n)),
        interior: ov.lines.Interior, entries: ov.entries.map(e => e.head), env: pstats().env, own: G.p.sp, id: l.id, yard: !!l.yard, outfit: !!l.outfit, builders: l.sp,
        expected: rows.map(r => `${SP[r.sp].name}${r.builders && rows.length > 1 ? ' (builders)' : ''}: ${SP[r.sp].hazText} · ${plainHz(r.builders ? l.hazard : SP[r.sp].hab)}`), who: rows.map(r => ({ sp: r.sp, builders: r.builders })),
        hab: rows.map(r => r.builders ? l.hazard : SP[r.sp].hab), rows: rows.map(r => ({ sp: r.sp, builders: r.builders })) };
    },
    // the first of "Who lives here" whose quarters her crew can stand, as the note names them
    through() {
      const l = PORT.loc, r = whoLives(l).rows.find(r => (r.builders ? l.hazard : SP[r.sp].hab) <= pstats().env);
      return { adj: peopleAdj(r.sp), text: SP[r.sp].hazText };
    }
  };
}
const play = (w, fn, ...a) => w.play(helpers).then(() => w.play(fn, ...a));
const quarters = (w, ...a) => play(w, () => STORY.mem.q.read());

// ---------- a new captain of another people ----------
Given(/^([A-Z][a-z]+(?: [A-Z][a-z]+)?), a new ([A-Z][a-z]+) captain in galaxy (\d+)$/, async function (name, people, seed) {
  this.cast = { names: [...new Set([name, name.split(' ')[0]])] };
  await play(this, (sp, seed) => STORY.mem.q.newOf(sp, seed), people.toLowerCase(), String(seed));
  assert.deepEqual(await this.play(() => [UI.open, G.p.sp]), ['dock', people.toLowerCase()]);
});

// ---------- ports to fly to ----------
// (a step's function must say how many words it takes)
const withArity = (n, f) => Object.defineProperty(f, 'length', { value: n });
const given = (text, kind, arg) => Given(text, withArity(text.split('{').length - 1, async function (...all) {
  const args = all.filter(x => typeof x !== 'function'), hops = args[args.length - 1], a = arg(...args.slice(0, -1)), found = await play(this, (kind, hops, a) => { const l = STORY.mem.q.find(kind, hops, a); if (l) STORY.mem.place = l.id; return l && l.sname; }, kind, hops, a);
  assert.ok(found, `no such port within ${hops} jumps`);
}));
given('a port built by the {species} where {species} live lies within {count} jumps', 'built', (builder, lives) => ({ builder, lives }));
given('a port with halls too harsh for her crew, where no {species} live but another people\'s quarters are within her tolerance, lies within {count} jumps', 'mild', none => ({ none }));
given('a port where several peoples live, none in quarters a shirt-sleeve crew can stand, lies within {count} jumps', 'none', () => ({}));
given('an outpost in a system where {species} and a people of a harsher habitat live lies within {count} jumps', 'outpost', lives => ({ lives }));
given('a carrier with halls too harsh for her crew, in a system where {species} live, lies within {count} jumps', 'carrier', lives => ({ lives }));
given('a concourse in a system where several peoples live lies within {count} jumps', 'concourse', () => ({}));
given('a port built by another people, with halls and {species} quarters past her ship\'s tolerance, lies within {count} jumps', 'past', own => ({ own }));
given('a port of hazard {int} or more where neither the {species} nor any people of a milder habitat live lies within {count} jumps', 'harsher', (hazard, own) => ({ hazard, own }));
given('a port built by the {species} where only the {species} and peoples of harsher habitats live lies within {count} jumps', 'thalm', (builder) => ({ builder }));

// An Ironside Cruiser's crew can stand what its tolerance says: the argument is its hull's tolerance, looked up in the page.
Given('a port where several peoples live, none in quarters an {capital}\'s crew can stand, lies within {count} jumps', async function (hull, hops) {
  const found = await play(this, (hull, hops) => { const l = STORY.mem.q.find('none', hops, { env: HULL[hull].env }); if (l) STORY.mem.place = l.id; return l && l.sname; }, hull, hops);
  assert.ok(found, `no such port within ${hops} jumps`);
});

When('{captain} travels/travel to the nearest port built by the {species} where {species} live, and docks/dock', async function (c, builder, lives) {
  const found = await play(this, (builder, lives) => { const l = STORY.mem.q.find('built', 14, { builder, lives }, 2000); if (!l) return null; STORY.visit(l.sys); F.ents = []; STORY.dockAt(l); return l.sname; }, builder, lives);
  assert.ok(found, 'no such port within fourteen jumps');
});
// Asks the same port for a berth as a captain of another people, in a Wren Skiff: a captain of the scenario's own people flies there from where she is;
// one of another people begins a new career of hers in the same galaxy, casts off, and flies there.
When('a {species} captain in a Wren Skiff asks it for a berth', function (sp) {
  return play(this, sp => {
    const place = STORY.mem.place, seed = G.seed;
    if (G.p.sp !== sp) {
      STORY.undock(); STORY.press('Escape'); STORY.click('newgame');
      STORY.mem.q.newOf(sp, String(seed)); STORY.mem.place = place;
      STORY.press('Escape');
    } else STORY.undock();
    if (G.p.hull !== 'skiff') throw new Error(`she flies a ${G.p.hull}, not a Wren Skiff`);
    G.p.cargo.food = 200;
    const l = locById(place); STORY.visit(l.sys); F.ents = []; STORY.dockAt(l);
  }, sp);
});

// ---------- aboard, or on a tether ----------
Then('{captain} is aboard, and not on a cargo tether', async function (c) {
  const r = await quarters(this);
  assert.deepEqual([r.open, r.tether, r.drones], ['dock', false, false]);
});
Then('{captain} is held to a cargo tether', async function (c) { const r = await quarters(this); assert.deepEqual([r.open, r.tether], ['dock', true]); });
Then('{captain} has every tab the port has', async function (c) {
  const r = await quarters(this);
  assert.deepEqual(r.tabs, ['overview', 'market', 'cantina', 'jobs'].concat(r.yard ? ['yard'] : [], r.outfit ? ['outfit'] : [], ['services']));
});
Then('{captain} can visit the cantina', async function (c) {
  assert.ok(await this.play(() => { STORY.click('tab', 'cantina'); return UI.tab === 'cantina' && !!document.querySelector('#panel .tabs .on'); }), 'no cantina tab');
});
// The market tab is read as a player reads it: each row's name, buy price, and sell price, against the port's ordinary prices.
Then('every good is bought and sold at the port\'s ordinary prices', async function () {
  const r = await this.play(() => {
    STORY.click('tab', 'market');
    const l = PORT.loc, rows = [...document.querySelectorAll('#panel table.mk tbody tr')], num = c => +c.textContent.replace(/[^\d-]/g, '');
    return { listed: goodsAt(l).length, rows: rows.map(tr => { const g = goodsAt(l).find(g => tr.cells[0].textContent.startsWith(GOOD[g].name)); return { g, shown: [num(tr.cells[1]), num(tr.cells[2])], ordinary: g && [Math.round(priceOf(l, g)), Math.max(1, Math.round(sellPrice(l, g)))] }; }) };
  });
  assert.equal(r.rows.length, r.listed, 'a row for every good the market lists');
  assert.ok(r.rows.length > 10, `${r.rows.length} goods read`);
  for (const x of r.rows) assert.deepEqual(x.shown, x.ordinary, x.g);
});

// ---------- the Interior row ----------
const bare = t => t.replace(/ \(builders\)/, '');
const order = async function (world) {
  const r = await quarters(world);
  assert.ok(r.interior.length > 1, `one line: ${r.interior}`);
  assert.deepEqual(r.interior, r.expected, 'a line for each people, in their own habitat\'s words and hazard');
  assert.equal(r.interior.length, r.entries.length);
  r.interior.forEach((line, i) => {
    assert.ok(r.entries[i].startsWith(bare(line.split(':')[0]) + ' '), `${line} is not ${r.entries[i]}`);
    assert.equal(/ \(builders\)/.test(line), r.entries[i].includes('built this place'), line);
  });
  return r;
};
Then('the Interior row has a line for each people living there, in the order of {string}', async function (w) { assert.equal(w, 'Who lives here'); await order(this); });
Then('the Interior row has a line for each people of its system, in the order of {string}', async function (w) { assert.equal(w, 'Who lives here'); await order(this); });
Then('the {word}\' line reads {string}', async function (who, text) {
  const r = await quarters(this), line = r.interior.find(x => who === 'builders' ? / \(builders\)/.test(x.split(':')[0]) : x.startsWith(`${who}: `));
  assert.equal(line, text, r.interior.join(' | '));
});
Then('the Interior row is one line, {string}', async function (text) { assert.deepEqual((await quarters(this)).interior, [text]); });
Then('the Interior row is one line, the builders\' habitat and its hazard, with no name', async function () {
  const r = await quarters(this), l = await this.play(() => { const l = PORT.loc; return `${SP[l.sp].hazText} · ${hz(l.hazard).replace(/<[^>]*>/g, '')}`; });
  assert.deepEqual(r.interior, [l]);
});
Then('the builders\' halls are no harsher than {string}', async function (s) {
  const r = await quarters(this), line = r.interior.find(x => / \(builders\)/.test(x.split(':')[0])) || r.interior[0];
  assert.ok(+line.match(/\((\d)\)$/)[1] <= +s.match(/\((\d)\)/)[1], line);
});
Then('every other people\'s quarters are at its own habitat\'s hazard', async function () {
  const r = await quarters(this);
  r.rows.forEach((x, i) => { if (!x.builders) assert.equal(r.interior[i], `${r.interior[i].split(':')[0]}: ${r.expected[i].split(': ').slice(1).join(': ')}`); });
  assert.ok(r.rows.some(x => !x.builders), 'no other people');
});

// ---------- what she is told ----------
Then('{captain} is told nothing about its interior', async function (c) { assert.deepEqual((await quarters(this)).notes, []); });
Then('{captain} goes aboard, and is told nothing about its interior', async function (c) {
  const r = await quarters(this); assert.deepEqual([r.open, r.tether, r.drones, r.notes], ['dock', false, false, []]);
});
Then('{captain} is told {captain} goes aboard through the quarters of the largest people whose quarters her crew can stand', async function (c, c2) {
  const r = await quarters(this), t = await this.play(() => STORY.mem.q.through());
  assert.equal(r.notes.length, 1, r.notes.join(' | ')); assert.match(r.notes[0], new RegExp(`^The halls here \\(.+\\) would kill your crew\\. You go aboard through the ${t.adj} quarters: ${t.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.$`));
});
Then('{captain} is told {captain} goes aboard through {string}', async function (c, c2, text) {
  const r = await quarters(this); assert.equal(r.notes.length, 1, r.notes.join(' | ')); assert.ok(r.notes[0].endsWith(`You go aboard through ${text}`), r.notes[0]);
});
Then('{captain} is/are told the mildest quarters here exceed her/his/their environment tolerance, and what tolerance they need', async function (c) {
  const r = await quarters(this), mild = Math.min(...r.hab);
  assert.equal(r.notes.length, 1); assert.match(r.notes[0], new RegExp(`^The mildest quarters here \\(.+\\) exceed your environment tolerance \\(${r.env} of ${mild} needed\\)\\. You can only trade through a cargo tether, at worse prices\\.$`));
});
Then('{captain} is/are told the mildest quarters here would kill her/his/their crew', async function (c) {
  const r = await quarters(this); assert.equal(r.notes.length, 1); assert.match(r.notes[0], /^The mildest quarters here \(.+\) would kill your crew, so they stay aboard: your drones go in for them/);
});
Then('{captain} is/are told {string} exceed her/his/their environment tolerance, as before', async function (c, w) {
  const r = await quarters(this); assert.equal(r.notes.length, 1); assert.match(r.notes[0], new RegExp(`^${w} \\(.+\\) exceed your environment tolerance \\(${r.env} of ${r.hab[0]} needed\\)\\. You can only trade through a cargo tether, at worse prices\\.$`));
});

// ---------- the neighbourhood of the start ----------
// Every port within eight jumps of the start, as a Human captain in a Wren Skiff would meet it, summed up in the page.
When('every port within eight jumps of the start is counted', async function () {
  const n = 8;
  this.counted = await this.play(n => {
    const env = HULL.skiff.env, out = { ports: 0, docks: 0, tether: 0, bad: [], concourses: 0, badConcourse: [], humanTethered: [] };
    for (const id of region(U.start, n, 100000)) for (const l of SYS(id).locs) {
      if (!l.settle) continue;
      out.ports++;
      const rows = whoLives(l).rows, qs = quartersOf(l), lines = interiorLines(l);
      if (l.stype === 'concourse') { out.concourses++; if (qs.length !== 1 || qs[0].hazard !== 0 || lines.length !== 1 || lines[0].name !== '') out.badConcourse.push(l.id); continue; }
      if (qs.length !== rows.length || rows.some((r, i) => qs[i].sp !== r.sp || qs[i].hazard !== (r.builders ? l.hazard : SP[r.sp].hab) || qs[i].hazText !== SP[r.sp].hazText)) out.bad.push(l.id);
      if (l.dock) {
        out.docks++;
        const aboard = wayAboard(l, env, 'human').aboard;
        if (!aboard) out.tether++;
        if (!aboard && rows.some(r => r.sp === 'human')) out.humanTethered.push(l.id);
      }
    }
    return out;
  }, n);
  assert.ok(this.counted.docks > 500, `${this.counted.docks} ports dock`);
});
Then('each people living at each port has quarters at its own habitat\'s hazard, or is the builder in the port\'s halls', function () {
  assert.deepEqual(this.counted.bad, []);
});
Then('every concourse has {count} interior, at {string}', function (n, hazard) {
  assert.equal(n, 1); assert.equal(hazard, 'Safe (0)'); assert.ok(this.counted.concourses > 0, 'no concourse'); assert.deepEqual(this.counted.badConcourse, []);
});
Then('no Human captain in a Wren Skiff is held to a tether at a port where Humans live', function () { assert.deepEqual(this.counted.humanTethered, []); });
Then('{captain} is still held to a tether at more than a fifth of the ports that dock', function (c) {
  assert.ok(this.counted.tether > this.counted.docks / 5, `${this.counted.tether} of ${this.counted.docks}`);
  // the story's table "How many ports this opens", held to the game: for a Human captain in a Wren Skiff, within eight jumps of the start
  for (const seed of Object.keys(OPENS)) {
    const g = part('port'); g.run(`genUniverse(${seed})`);
    const got = g.play(() => {
      const env = HULL.skiff.env, n = { dock: 0, before: 0, after: 0 };
      for (const id of region(U.start, 8, 100000)) for (const l of SYS(id).locs) {
        if (!l.settle || !l.dock || l.sp === 'quiet') continue;
        n.dock++;
        if (l.hazard > env && l.sp !== 'human') n.before++;
        if (!wayAboard(l, env, 'human').aboard) n.after++;
      }
      return [n.dock, n.before, n.after];
    });
    assert.deepEqual(got, OPENS[seed], `galaxy ${seed}: ports that dock, tethered before, tethered now`);
  }
});

// The story's own table "How many ports this opens": the ports that dock, those tethered before, and those tethered now.
const OPENS = { 21: [769, 280, 194], 424242: [904, 375, 257], 7: [2369, 801, 413] };
// What the seed gave before this story (commit 17f3a06): every port within eight jumps of each start, its builders, its count and its shares,
// its stored hazard, and its system's peoples, as a hash of their data; and the port a new career of galaxies 21, 424242, and 7 begins at.
const BEFORE = { 21: { digest: 422196503, start: '-2388.510.0.2:3' }, 424242: { digest: 2489612799, start: '1776.883.-1.1:5' }, 7: { digest: 1159187731, start: '1599.173.0.2:12' } };
Then('each port\'s builders, its count, its shares, and its stored hazard are what the seed gave before', function () {
  for (const seed of Object.keys(BEFORE)) {
    const g = part('system'); g.run(`genUniverse(${seed})`);
    const s = g.play(() => JSON.stringify(region(U.start, 8, 100000).flatMap(id => SYS(id).locs.filter(l => l.settle).map(l => [l.id, l.sp, l.stype, l.hazard, l.pops || null, SYS(id).peoples]))));
    let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    assert.equal(h, BEFORE[seed].digest, `galaxy ${seed}: a port's builders, count, shares, or hazard is not what the seed gave before`);
  }
});
Then('a new career in galaxies {int}, {int}, and {int} starts at the port it started at before', function (a, b, c) {
  for (const seed of [a, b, c]) {
    const g = part('port'); g.run(`beginCareer({ seed: ${seed}, species: 'human' })`);
    assert.equal(g.run('G.p.lastDock'), BEFORE[seed].start, `galaxy ${seed}`);
  }
});
