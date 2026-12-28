'use strict';
// The Encyclopedia Galactica, Part 2: its links on the market, the cantina, the contract board,
// the docked tabs, the console's pages, and the gate map; names found in free text; the gist on
// hover; and the phone. STORY.enc (tests/stories/page/encyclopedia.js) does what a person does.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const harness = require('../../harness');
const entry = world => world.play(() => STORY.enc.entry());
const field = (e, label) => e.fields.find(f => f.label === label);
const refsOn = (world, root = '#panel') => world.play(r => [...document.querySelectorAll(`${r} .lnk`)].map(x => x.dataset.v), root);

// ---------- pressing a link by what it is on the screen ----------
When('{captain} presses/press the link on {}', function (c, what) {
  return this.play(w => {
    const click = el => { if (!el) throw new Error(`there is no link ${w}`); el.click(); return el.dataset.v; };
    const lnks = (pre, root = '#panel') => [...document.querySelectorAll(`${root} .lnk`)].filter(x => x.dataset.v.startsWith(pre));
    if (w === 'the destination system') STORY.mem.pressed = click(lnks('system:').find(x => x.dataset.v === 'system:' + (STORY.mem.job.to ? locById(STORY.mem.job.to).sys : STORY.mem.job.sys)));
    else if (w === 'the port named in the gossip') STORY.mem.pressed = click(lnks('settlement:').find(x => x.dataset.v === STORY.mem.gossipPort));
    else if (w === 'the system named in the gossip') STORY.mem.pressed = click(lnks('system:').find(x => x.dataset.v === STORY.mem.gossipSys));
    else if (w === 'the system in the small print') STORY.mem.pressed = click(lnks('system:', '#panel ul.gossip small').find(x => x.dataset.v === STORY.mem.newsSys));
    else if (w === 'her hull\'s builder') STORY.mem.pressed = click(lnks('ships.builders:')[0]);
    else if (w === 'a system one of its gates leads to') { STORY.mem.gate = click(lnks('system:', '#side').find(x => x.dataset.v !== 'system:' + MAP.sel)); }
    else if (/^(?:a hand's|her) people, and then the link to one of their traits$/.test(w)) { click(lnks('species:')[0]); click(lnks('trait:')[0]); }
    else if (/^a hand's people$/.test(w)) click(lnks('species:')[0]);
    else if (/^\w+, where a courier run is bound$/.test(w)) STORY.enc.follow(w.split(',')[0]);
    else STORY.enc.follow(w);
  }, what);
});
When('{captain} presses/press Back twice', function (c) { return this.play(() => { STORY.click('encback'); STORY.click('encback'); }); });

// ---------- the market ----------
Then('every good on sale is a link', async function () {
  const r = await this.play(() => {
    STORY.mem.before = JSON.stringify([G.p.credits, G.p.cargo, G.day]);
    return { want: goodsAt(PORT.loc).map(ENC.ref.good), got: [...document.querySelectorAll('#panel .lnk')].map(x => [x.dataset.v, x.textContent]), names: goodsAt(PORT.loc).map(g => GOOD[g].name) };
  });
  assert.ok(r.want.length > 5);
  for (const [i, ref] of r.want.entries()) assert.ok(r.got.some(([v, t]) => v === ref && t === r.names[i]), `no link on ${r.names[i]}`);
});
Then('the entry gives its usual price, and the economies that make it and want it, as links', async function () {
  const e = await entry(this), r = await this.play(() => { const g = GOOD.elec; return { base: fmt(g.base), made: Object.keys(ECON).filter(k => ECON[k].prod.includes('elec')).map(k => 'econ:' + k), wanted: Object.keys(ECON).filter(k => ECON[k].cons.includes('elec')).map(k => 'econ:' + k) }; });
  assert.equal(e.title, 'Electronics'); assert.ok(field(e, 'Usual price').text.includes(r.base));
  assert.deepEqual([...field(e, 'Made by').links].sort(), r.made.sort()); assert.deepEqual([...field(e, 'Wanted by').links].sort(), r.wanted.sort());
});
Then('{captain} has/have bought nothing, and no day has passed', async function (c) {
  assert.ok(await this.play(() => JSON.stringify([G.p.credits, G.p.cargo, G.day]) === STORY.mem.before));
});
Then('the entry lists what a High-tech economy makes and wants, as links', async function () {
  const e = await entry(this), r = await this.play(() => ({ made: ECON.hightech.prod.map(ENC.ref.good), wanted: ECON.hightech.cons.map(ENC.ref.good) }));
  assert.equal(e.title, 'High-tech'); const all = e.fields.flatMap(f => f.links);
  for (const ref of [...r.made, ...r.wanted]) assert.ok(all.includes(ref), `no link to ${ref}`);
});

// ---------- the cantina ----------
Given('the gossip at the capital\'s cantina names a port {captain} has visited', async function (c) {
  const ref = await this.play(() => {
    const l = PORT.loc; STORY.mem.gossipPort = ENC.ref.settlement(l.id);
    PORT.rumors = [{ k: 'price', t: `They say ${l.sname} in ${SYS(l.sys).name} always pays well for machinery.` }]; return STORY.mem.gossipPort;
  });
  assert.ok(ref);
});
When('{captain} opens/open the cantina tab and rests/rest the pointer on a hand\'s people', function (c) {
  return this.play(() => { STORY.click('tab', 'cantina'); STORY.mem.hover = STORY.enc.rest(document.querySelector('#panel .crew .lnk[data-v^="species:"]')).textContent; STORY.mem.hoverRef = document.querySelector('#panel .crew .lnk[data-v^="species:"]').dataset.v; });
});
Then('every entry\'s name found in the gossip is a link', async function () {
  const r = await this.play(() => {
    const ul = document.querySelector('#panel ul.gossip'); STORY.mem.gossip = ul.textContent;
    return { n: PORT.rumors.length, want: PORT.rumors.flatMap(x => ENC.link(x.t).filter(p => typeof p !== 'string').map(p => p.ref)), shown: [...ul.querySelectorAll('.lnk')].map(x => x.dataset.v), port: STORY.mem.gossipPort };
  });
  assert.ok(r.n >= 2, 'the drink gave no gossip'); assert.ok(r.want.includes(r.port), 'the gossip does not name the port');
  assert.deepEqual([...new Set(r.shown)].sort(), [...new Set(r.want)].sort());
});
Then('each hand for hire has a link on their people and on their role', async function () {
  const r = await this.play(() => ({ shown: [...document.querySelectorAll('#panel ul.crew li')].map(li => [...li.querySelectorAll('.lnk')].map(x => x.dataset.v)), cands: crewCands(PORT.loc).map(c => [ENC.ref.species(c.sp), ENC.ref.role(c.role)]) }));
  assert.ok(r.cands.length > 0);
  r.cands.forEach((c, i) => assert.deepEqual(r.shown[i], c));
});
Then('that port\'s entry is open, and names its system as a link', async function () {
  const e = await entry(this), r = await this.play(() => ({ page: ENC.here(), sys: ENC.ref.system(PORT.loc.sys), want: STORY.mem.gossipPort }));
  assert.equal(r.page, r.want); assert.ok(field(e, 'System').links.includes(r.sys));
});
Then('the cantina tab is open, with the same gossip as before', async function () {
  const r = await this.play(() => ({ open: UI.open, tab: UI.tab, gossip: [...document.querySelectorAll('#panel .gossip')][0].textContent, before: STORY.mem.gossip }));
  assert.deepEqual([r.open, r.tab], ['dock', 'cantina']); assert.equal(r.gossip, r.before);
});

// ---------- the contract board ----------
Then('the contract names its destination port and system as links, though {captain} has never been there', async function (c) {
  const r = await this.play(() => { const j = STORY.mem.job, sys = locById(j.to).sys; return { want: [ENC.ref.settlement(j.to), ENC.ref.system(sys)], never: G.visited[sys] == null }; });
  const shown = await refsOn(this); assert.ok(r.never); for (const w of r.want) assert.ok(shown.includes(w), `no link to ${w}`);
});
Then('the contract is listed under her contracts, with the same links', async function () {
  const r = await this.play(() => { const j = STORY.mem.job; return { want: [ENC.ref.settlement(j.to), ENC.ref.system(locById(j.to).sys)], mine: [...document.querySelectorAll('#panel .cols > div:nth-child(2) .lnk')].map(x => x.dataset.v) }; });
  for (const w of r.want) assert.ok(r.mine.includes(w), `no link to ${w} among her contracts`);
});
// A contract bound for one of three ports of one name, read in a game on its own.
let part = null;
const game = () => part || (part = harness.part('encyclopedia'));
When('the Encyclopedia Galactica of galaxy {int} reads a contract bound for one Orzan Undercloud', function (seed) {
  const g = game(); g.run(`beginCareer(${seed})`);
  this.names = g.play(() => {
    const orzan = [...bfs(G.sys, 8, 400)].filter(([id]) => SYS(id).name === 'Orzan').map(([id]) => id)[0], reefs = settlements(orzan).filter(l => l.sname === 'Orzan Undercloud');
    const to = reefs[reefs.length - 1], job = { id: 'x', type: 'deliver', to: to.id, sys: undefined, desc: `Haul 4 crates of ore to ${to.sname} (${SYS(orzan).name}).` };
    return { reefs: reefs.length, to: to.id, sys: orzan, parts: ENC.link(job.desc, ENC.aboutJob(job)) };
  });
  assert.equal(this.names.reefs, 3);
});
const linkOn = (names, text) => names.parts.filter(p => typeof p !== 'string' && p.text === text);
Then('the link on {string} opens the settlement the contract is bound for', function (text) { assert.deepEqual(linkOn(this.names, text).map(p => p.ref), ['settlement:' + this.names.to]); });
Then('the link on its system opens that settlement\'s system', function () { assert.deepEqual(linkOn(this.names, 'Orzan').map(p => p.ref), ['system:' + this.names.sys]); });

// ---------- names found in free text ----------
Given('{captain} has/have never visited Thane', async function (c) {
  assert.ok(await this.play(() => !Object.keys(G.visited).some(id => sysName(stub(id)) === 'Thane')));
});
When('the Encyclopedia Galactica of galaxy {int} looks for names in {string}', function (seed, text) { const g = game(); g.run(`beginCareer(${seed})`); this.names = { text, parts: g.play(t => ENC.link(t), text), capital: g.play(() => U.homeCiv.cap) }; });
When('it looks for names in {string}', function (text) { this.names = { text, parts: game().play(t => ENC.link(t), text), capital: this.names.capital }; });
const links = n => n.parts.filter(p => typeof p !== 'string');
Then('{string} links to the good Machinery, the first time only', function (w) { assert.deepEqual(links(this.names).filter(p => p.text === w).map(p => p.ref), ['items.goods:mach']); });
Then('{string} links to the port, not to the system', function (w) { const l = links(this.names).filter(p => p.text === w); assert.ok(l.length === 1 && l[0].ref.startsWith('settlement:'), JSON.stringify(l)); });
Then('{string}, the first time it stands alone, links to the system, and the second time is plain text', function (w) {
  const i = this.names.parts.findIndex(p => typeof p !== 'string' && p.text === w);
  assert.ok(i > 0 && this.names.parts[i].ref === 'system:' + this.names.capital && this.names.parts[i - 1].endsWith('('), JSON.stringify(this.names.parts));
  assert.equal(links(this.names).filter(p => p.text === w).length, 1);
});
Then('{string} links to the species', function (w) { assert.deepEqual(links(this.names).filter(p => p.text === w).map(p => p.ref), ['species:' + w.toLowerCase()]); });
Then('{string}, {string}, and {string} are plain text', function (a, b, c) { for (const w of [a, b, c]) assert.ok(!links(this.names).some(p => p.text.toLowerCase().includes(w)), w); });
Then(/^nothing in it is a link(?:, though .+)?$/, function () { assert.deepEqual(links(this.names), []); });
Then('{string} links to the species the Quiet, and {string} to the Raiders', function (a, b) {
  assert.deepEqual(links(this.names).map(p => [p.text, p.ref]), [[a, 'species:quiet'], [b, 'species:raider']]);
});

// ---------- every screen ----------
When('{captain} opens/open each of these tabs in turn', function (c) { });
When('{captain} presses/press I and opens/open each of these pages in turn', function (c) { return this.play(() => STORY.press('KeyI')); });
const eachRow = (world, table, kind) => (async () => {
  for (const row of table.hashes()) {
    const r = await world.play((k, n) => STORY.enc.checkScreen(k, n), kind, row[kind]);
    assert.deepEqual(r.bad, [], `${row[kind]}: ${r.bad.join('; ')}`);
    if (!['news', 'services'].includes(row[kind])) assert.ok(r.n > 0, `${row[kind]} has nothing to link`);
  }
})();
Then('on each tab these are links, and each opens an entry of that name:', function (table) { return eachRow(this, table, 'tab'); });
Then('on each page these are links, and each opens an entry of that name:', function (table) { return eachRow(this, table, 'page'); });

// ---------- the gate map ----------
Then('the side panel\'s heading, the system\'s name, is a link', async function () {
  const r = await this.play(() => { const h = document.querySelector('#side h2 .lnk'); return h && [h.dataset.v, h.textContent, ENC.get(h.dataset.v).title, 'system:' + MAP.sel]; });
  assert.ok(r, 'no link in the heading'); assert.equal(r[0], r[3]); assert.equal(r[1], r[2]);
});
Then('its holder, its peoples, its settlements, and the systems its gates lead to are links', async function () {
  const r = await this.play(() => { const s = SYS(MAP.sel); return { want: [ENC.ref.org(s.owner), ...s.peoples.map(p => ENC.ref.species(p.sp)), ...s.locs.filter(l => l.settle).map(l => ENC.ref.settlement(l.id)), ...links(s.id).map(e => ENC.ref.system(e.to))] }; });
  const shown = await refsOn(this, '#side'); assert.ok(r.want.length > 4);
  for (const w of r.want) assert.ok(shown.includes(w), `no link to ${w}`);
});
Then('that system\'s entry is open', async function () { assert.equal(await this.play(() => ENC.here()), await this.play(() => STORY.mem.gate)); });

// ---------- the gist ----------
When('{captain} rests/rest the pointer on {word}', function (c, name) {
  return this.play(n => { const el = STORY.enc.terms().find(t => t.link && t.text === n).el; STORY.mem.hover = STORY.enc.rest(el).textContent; STORY.mem.hoverRef = el.dataset.v; }, name);
});
Then('a line of at most 100 characters says what Electronics is', async function () {
  const r = await this.play(() => ({ line: STORY.mem.hover, shown: !document.getElementById('gist').classList.contains('hide'), gist: ENC.get(STORY.mem.hoverRef).gist }));
  assert.ok(r.shown && r.line === r.gist && r.line.length <= 100 && /^Good\./.test(r.line), r.line);
});
Then('the line stands above {word}, clear of the pointer', async function (name) {
  const r = await this.play(n => {
    const el = STORY.enc.terms().find(t => t.link && t.text === n).el, g = document.getElementById('gist');
    // jsdom has no layout: every box is 0, so the link and the gist are given a size and the pointer rests again
    if (!g.offsetHeight) {
      el.getBoundingClientRect = () => ({ left: 400, top: 300, right: 460, bottom: 318, width: 60, height: 18 });
      Object.defineProperty(g, 'offsetWidth', { value: 200, configurable: true }); Object.defineProperty(g, 'offsetHeight', { value: 20, configurable: true });
      STORY.enc.rest(el);
    }
    const a = el.getBoundingClientRect(), s = getComputedStyle(g).pointerEvents, b = g.getBoundingClientRect().width ? g.getBoundingClientRect() : { left: parseFloat(g.style.left), top: parseFloat(g.style.top), right: parseFloat(g.style.left) + g.offsetWidth, bottom: parseFloat(g.style.top) + g.offsetHeight };
    return { link: a.top, linkLeft: a.left, gist: [b.left, b.top, b.right, b.bottom], win: [innerWidth, innerHeight], shown: !g.classList.contains('hide'), pe: g.style.pointerEvents || s };
  }, name);
  const [l, t, rt, bt] = r.gist, gap = r.link - bt;
  assert.ok(r.shown, 'the gist shows');
  // jsdom loads no stylesheet, so the rule is read from style.css itself
  const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../../style.css'), 'utf8');
  assert.ok(r.pe === 'none' || (r.pe === 'auto' && /#gist\{[^}]*pointer-events:none/.test(css)), `the gist does not let the pointer through (${r.pe})`);
  assert.ok(gap >= 10 - 0.5 && gap <= 11.5, `the gist's lower edge (${bt}) is not 10 pixels above the link's top (${r.link})`);
  assert.ok(Math.abs(l - Math.max(4, Math.min(r.linkLeft, r.win[0] - (rt - l) - 4))) <= 0.5, `the gist's left edge (${l}) is not at the link's left (${r.linkLeft})`);
  assert.ok(l >= 4 - 0.5 && t >= 4 - 0.5 && rt <= r.win[0] - 4 + 0.5 && bt <= r.win[1] - 4 + 0.5, `the gist is not inside the window: ${JSON.stringify(r)}`);
});
Then('a line says who they are, by both their names', async function () {
  const r = await this.play(() => { const k = STORY.mem.hoverRef.slice(8); return { line: STORY.mem.hover, names: [SP[k].proper, SP[k].common].filter(Boolean), gist: ENC.get(STORY.mem.hoverRef).gist }; });
  assert.ok(r.line === r.gist && r.names.length === 2); for (const n of r.names) assert.ok(r.line.includes(n), `"${n}" is not in "${r.line}"`);
});

// ---------- on a phone ----------
Then('the market is no wider than the window', async function () {
  const r = await this.play(() => ({ panel: document.getElementById('panel').getBoundingClientRect().width, scroll: document.documentElement.scrollWidth, win: innerWidth }));
  assert.ok(r.panel <= r.win && r.scroll <= r.win, JSON.stringify(r));
});
Then('the link on Electronics does not overlap its +1 and +10 buttons', async function () {
  const r = await this.play(() => {
    const l = STORY.enc.terms().find(t => t.link && t.text === 'Electronics').el, tr = l.closest('tr'), box = x => x.getBoundingClientRect();
    return { rows: [...tr.querySelectorAll('button')].filter(b => ['+1', '+10'].includes(b.textContent.trim())).map(b => { const a = box(l), c = box(b); return a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top; }), cell: l.closest('td') !== null };
  });
  assert.equal(r.rows.length, 2); assert.ok(r.rows.every(Boolean) && r.cell, JSON.stringify(r));
});
Then('the entry\'s first line is its gist', async function () {
  const r = await this.play(() => { const a = document.querySelector('#panel .enc-entry'); return { first: a.querySelector('.enc-gist').textContent, want: ENC.get(ENC.here()).gist, before: [...a.children].indexOf(a.querySelector('.enc-gist')) < [...a.children].indexOf(a.querySelector('dl')) }; });
  assert.equal(r.first, r.want); assert.ok(r.before);
});
Then('the Back and Close buttons are on the page', async function () {
  assert.deepEqual(await this.play(() => [!!STORY.button('encback'), !!STORY.button('encclose')]), [true, true]);
});
