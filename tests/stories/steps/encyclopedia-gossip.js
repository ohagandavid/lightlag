'use strict';
// The Encyclopedia Galactica, Part 2: the cantina's gossip, and the links on the captain's papers.
// What a line of gossip tells of is read from the world itself, as a captain would; STORY.enc
// (tests/stories/page/encyclopedia.js) does what a person does at the page.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const harness = require('../../harness');
const entry = world => world.play(() => STORY.enc.entry());
const gossipLinks = world => world.play(() => {
  const ul = document.querySelector('#panel ul.gossip'); STORY.mem.gossip = ul.textContent;
  return { all: [...ul.querySelectorAll('.lnk')].map(x => x.dataset.v), small: [...ul.querySelectorAll('small .lnk')].map(x => x.dataset.v) };
});

// ---------- gossip about what she has not seen ----------
Given('the gossip at the capital\'s cantina tells of a port {captain} has never visited', async function (c) {
  const r = await this.play(() => {
    const o = [...bfs(G.sys, 4, 200)].filter(([id, h]) => h === 3 && G.visited[id] == null).flatMap(([id]) => settlements(id)).find(l => l.dock);
    if (!o) return null;
    STORY.mem.gossipPort = ENC.ref.settlement(o.id); STORY.mem.gossipSys = ENC.ref.system(o.sys);
    PORT.rumors = [{ k: 'price', sys: o.sys, settle: o.id, t: `They say ${o.sname} in ${SYS(o.sys).name} always pays well for machinery.` }];
    return { port: o.sname, never: G.visited[o.sys] == null };
  });
  assert.ok(r && r.never, 'no port three jumps away that she has not visited');
});
Given('the gossip at the capital\'s cantina tells of a dead ship in a system {captain} has never visited', async function (c) {
  const r = await this.play(() => {
    const d = [...bfs(G.sys, 4, 200).keys()].filter(id => G.visited[id] == null).map(SYS).flatMap(s => s.locs).find(x => x.type === 'derelict' && !x.ruin);
    if (!d) return null;
    STORY.mem.gossipSys = ENC.ref.system(d.sys);
    PORT.rumors = [{ k: 'hint', id: d.id, sys: d.sys, t: `A prospector swears there's a dead ship in the ${SYS(d.sys).name} system. "Nobody's been aboard. Yet."` }];
    return d.sys;
  });
  assert.ok(r != null, 'no dead ship in a system she has not visited');
});
Given('it holds a piece of news from another system she has never visited', async function () {
  const r = await this.play(() => {
    const own = STORY.mem.gossipSys, news = makeRumors(PORT.loc, 0).find(x => x.k === 'news' && G.visited[x.sys] == null && ENC.ref.system(x.sys) !== own && !x.t.includes(SYS(x.sys).name));
    if (!news) return null;
    STORY.mem.newsSys = ENC.ref.system(news.sys); PORT.rumors.push(news);
    return news.sys;
  });
  assert.ok(r != null, 'no news from a system she has not visited');
});
Then('the gossip names that port and its system as links, though she has never been there', async function () {
  const r = await gossipLinks(this), want = await this.play(() => [STORY.mem.gossipPort, STORY.mem.gossipSys, G.visited[PORT.rumors[0].sys]]);
  assert.equal(want[2] == null, true, 'she has been there');
  assert.ok(r.all.includes(want[0]) && r.all.includes(want[1]), `${JSON.stringify(r.all)} lacks ${want}`);
});
Then('the entry gives its kind and its system, and nothing else', async function () {
  assert.deepEqual((await entry(this)).fields.map(f => f.label), ['Kind', 'System']);
});
Then('the dead ship\'s system is a link', async function () {
  const r = await gossipLinks(this), sys = await this.play(() => STORY.mem.gossipSys);
  assert.ok(r.all.includes(sys), `${JSON.stringify(r.all)} lacks ${sys}`);
});
Then('the system in the small print under the news is a link', async function () {
  const r = await gossipLinks(this), sys = await this.play(() => STORY.mem.newsSys);
  assert.ok(r.small.includes(sys), `${JSON.stringify(r.small)} lacks ${sys}`);
});
// ---------- what a line of gossip is about ----------
let part = null;
const game = () => part || (part = harness.part('encyclopedia'));
When('the Encyclopedia Galactica of galaxy {int} reads each kind of gossip a cantina tells', function (seed) {
  const g = game(); g.run(`beginCareer(${seed})`);
  this.gossip = g.play(() => {
    const out = [], seen = {};
    // every port near the capital tells its gossip once, with the world as it was
    for (const [id] of bfs(G.sys, 5, 300)) for (const l of settlements(id).slice(0, 1)) {
      const hints = Object.assign({}, G.hints), etiq = Object.assign({}, G.etiqKnown), near = bfs(l.sys, 4, 120);
      for (const r of makeRumors(l, 200)) {
        let kind = null, want = null;
        if (r.k === 'news') { kind = 'news'; want = ['system:' + r.sys]; }
        else if (r.k === 'price') {
          kind = 'price'; const o = [...near].filter(([i, h]) => h <= 3 && i !== l.sys).flatMap(([i]) => settlements(i)).find(o => r.t.includes(o.sname + ' in ' + SYS(o.sys).name + ' always'));
          want = ['settlement:' + o.id, 'system:' + o.sys];
        } else if (r.k === 'hint') { kind = 'hint'; want = ['system:' + [...near.keys()].map(SYS).flatMap(s => s.locs).find(x => x.id === r.id).sys]; }
        else if (r.k === 'tip' && r.sp) { kind = 'advice'; want = ['species:' + r.sp]; }
        else if (r.k === 'tip') { kind = 'gate'; want = ['system:' + [...near.keys()].find(i => r.t.includes('gate to ' + SYS(i).name + ' without'))]; }
        else if (r.t.startsWith("There's a world in ")) { kind = 'primitive'; const s = [...near.keys()].map(SYS).find(s => s.primitive && r.t.includes('in ' + s.name + ' where')); want = ['system:' + s.id, 'species:' + s.primitive]; }
        else kind = 'plain';
        if (r.k === 'hint') kind = r.t.startsWith('Pilots') ? 'ghost' : 'ship';
        seen[kind] = (seen[kind] || 0) + 1;
        const titles = refs => refs.map(encTitle).sort(); // two ports of one name in a system are the same port to a reader
        out.push({ kind, line: r.t, want: want && titles(want), got: titles(ENC.aboutGossip(r)), refs: ENC.aboutGossip(r) });
      }
      Object.keys(G.hints).forEach(k => { if (!hints[k]) delete G.hints[k]; }); Object.keys(G.etiqKnown).forEach(k => { if (!etiq[k]) delete G.etiqKnown[k]; });
    }
    return { out, seen };
  });
});
const about = (world, kinds) => world.gossip.out.filter(r => kinds.includes(r.kind));
const aboutAll = (world, kinds) => { const rows = about(world, kinds); assert.ok(rows.length, `no line of ${kinds} was told`); for (const r of rows) assert.deepEqual(r.got, r.want, r.line); };
Then('a port that pays well is about that port and its system', function () { aboutAll(this, ['price']); });
Then('a dead ship, a sensor ghost, and a gate nobody has kept up are each about 1 system', function () {
  aboutAll(this, ['ship', 'ghost', 'gate']);
  for (const r of about(this, ['ship', 'ghost', 'gate'])) assert.equal(r.got.length, 1, r.line);
});
Then('a word of advice about a people is about that people, and no system', function () {
  aboutAll(this, ['advice']); for (const r of about(this, ['advice'])) assert.ok(r.refs.every(x => x.startsWith('species:')), r.line);
});
Then('a world whose people have not left the ground is about its system and that people', function () { aboutAll(this, ['primitive']); });
Then('a piece of news is about the 1 system it happened in', function () { aboutAll(this, ['news']); });
Then('a saying with no record is about nothing', function () { assert.ok(about(this, ['plain']).length); for (const r of about(this, ['plain'])) assert.deepEqual(r.got, [], r.line); });
Then('none is about more than 1 system, 1 settlement, and 1 species', function () {
  assert.ok(this.gossip.out.length > 20);
  for (const r of this.gossip.out) for (const kind of ['system', 'settlement', 'species']) assert.ok(r.refs.filter(x => x.startsWith(kind + ':')).length <= 1, r.line);
});

// ---------- the captain's papers ----------
// Each of these is a link on the papers, and opens an entry that is not blank; Close brings the papers back.
const checkPapersLinks = (world, kinds) => world.play(kinds => {
  // the names on the papers that she can look up, as the refs they open
  const l = locById(G.p.lastDock), h = HULL[G.p.hull], ref = ENC.ref, bad = [];
  const want = { people: [ref.species(G.p.sp)], traits: SP[G.p.sp].traits.map(ref.trait), civ: [ref.org(U.homeCiv.id)], port: [ref.settlement(l.id)], kind: [ref.kind(l.stype)], system: [ref.system(l.sys)],
    hull: [ref.hull(G.p.hull)], builder: [ref.builder(h.corp)], weapons: G.p.weapons.map(ref.weapon) };
  for (const ref of kinds.flatMap(k => want[k])) {
    const els = STORY.enc.linksTo(ref, '#panel .papers');
    if (!els.length) { bad.push(`no link to ${ref}`); continue; }
    els[0].click();
    if (ENC.here() !== ref || !STORY.enc.entry()) bad.push(`${ref} did not open`);
    STORY.click('encclose');
    if (UI.open !== 'papers') bad.push(`Close did not bring the papers back from ${ref}`);
  }
  return { n: kinds.flatMap(k => want[k]).length, bad };
}, kinds).then(r => { assert.ok(r.n > 0); assert.deepEqual(r.bad, []); });
Then('her people, its {word} traits, her civilisation, her port, its kind, and its system are links', function (n) { return checkPapersLinks(this, ['people', 'traits', 'civ', 'port', 'kind', 'system']); });
Then('her hull, its builder, and the Pulse Laser are links', async function () {
  assert.equal(await this.play(() => G.p.weapons.map(w => WEAPONS[w].name).join()), 'Pulse Laser');
  return checkPapersLinks(this, ['hull', 'builder', 'weapons']);
});

// ---------- Back and Close from a page of the console ----------
When('{captain} presses/press I and opens/open the console\'s {word} page', function (c, page) { return this.play(p => { STORY.press('KeyI'); STORY.click('stab', p); }, page); });
Then('the console is open at its {word} page, and she is still flying', async function (page) {
  assert.deepEqual(await this.play(() => ({ mode: G.mode, open: UI.open, sub: UI.sub, entry: !!STORY.enc.entry(), trail: ENC.trail() })), { mode: 'fly', open: 'ship', sub: page, entry: false, trail: [] });
});

// ---------- a people's port descriptor ----------
Then('it gives their one line, and then all three sentences of their port descriptor', async function () {
  const e = await entry(this), s = await this.play(() => ({ desc: SP.kesh.desc, port: SP.kesh.port }));
  const at = e.text.indexOf(s.desc), to = e.text.indexOf(s.port);
  assert.ok(at >= 0 && to > at, `the one line at ${at}, the port descriptor at ${to}`);
  assert.equal(s.port.split(/(?<=[.!?])\s+/).length, 3);
});
