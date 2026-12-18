'use strict';
// The toolbox answers for itself: js/core is loaded alone into a bare JavaScript context
// (harness.bare) and asked what each tool gives back. Only two steps look further: escaped text
// is written into the story's real page, and the notice list is checked against every script
// of the game, read without running it (tests/layout.js).
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const harness = require('../../harness'), layout = require('../../layout');

const none = (list, what) => assert.equal(list.length, 0, `${what}:\n  ${list.slice(0, 12).join('\n  ')}`);
// "about": within a share of what was expected
const about = (got, want, slack, what) => assert.ok(Math.abs(got - want) <= Math.abs(want) * slack, `${what}: ${got}, where about ${want} was expected`);
const each = (tally, want, slack, what) => { for (const [k, n] of Object.entries(tally)) about(n, want, slack, `${what} ${k}`); };

Given('the toolbox alone, with nothing else and no page', function () {
  this.box = harness.bare(['core']);
  assert.deepEqual([...this.box.scripts].sort(), layout.files().filter(f => f.startsWith('js/core/')), 'every script of js/core, and no other, is loaded');
  none(['document', 'window', 'localStorage', 'requestAnimationFrame', 'CATALOG', 'genUniverse', 'UI'].filter(n => this.box.run(`typeof ${n}`) !== 'undefined'), 'Names from outside the toolbox that exist here');
});

// ---------- seeded dice ----------
When(/^two sets of dice are seeded with (\d+), and a third with (\d+)$/, function (a, b) {
  this.dealt = this.box.play((a, b) => [a, a, b].map(seed => { const r = RNG(seed); return Array.from({ length: 1000 }, () => r.f()); }), +a, +b);
});
Then('the first two deal the same thousand numbers, and the third deals others', function () {
  const [first, second, third] = this.dealt;
  assert.equal(first.length, 1000); assert.equal(new Set(first).size, 1000, 'a thousand different numbers');
  assert.deepEqual(second, first);
  assert.equal(third.filter(v => first.includes(v)).length, 0, 'numbers the other seed dealt too');
});
Then('every number dealt is at least 0 and less than 1', function () {
  none(this.dealt.flat().filter(v => !(typeof v === 'number' && v >= 0 && v < 1)), 'Numbers dealt outside 0 to 1');
});
Then(/^seed (\d+) still deals ([\d.]+), ([\d.]+), and ([\d.]+) first, so a saved career wakes in the galaxy it left$/, function (seed, a, b, c) {
  assert.deepEqual(this.box.play(seed => { const r = RNG(seed); return [r.f(), r.f(), r.f()]; }, +seed), [+a, +b, +c]);
});

When(/^dice seeded with (\d+) make twelve thousand draws of each kind$/, function (seed) {
  this.n = 12000;
  this.draws = this.box.play((seed, n) => {
    const r = RNG(seed), many = draw => Array.from({ length: n }, draw);
    const tally = draw => { const t = {}; for (const k of many(draw)) t[k] = (t[k] || 0) + 1; return t; };
    return {
      range: many(() => r.range(5, 10)), whole: tally(() => r.int(1, 6)), pick: tally(() => r.pick(['a', 'b', 'c', 'd', 'e'])),
      chance: [0, 1, 0.25].map(p => many(() => r.chance(p)).filter(Boolean).length),
      weighted: tally(() => r.wpick({ first: 1, second: 3, third: 0 })), shuffle: tally(() => r.shuffle([1, 2, 3, 4]).join(''))
    };
  }, +seed, this.n);
});
Then('a number from 5 to 10 is never below 5 and never as much as 10', function () {
  const v = this.draws.range, lo = Math.min(...v), hi = Math.max(...v);
  assert.ok(lo >= 5 && hi < 10, `drew from ${lo} to ${hi}`);
  assert.ok(lo < 5.01 && hi > 9.99, `the draws reach both ends: ${lo} to ${hi}`);
  about(v.reduce((a, b) => a + b, 0) / v.length, 7.5, 0.01, 'the average draw');
});
Then('a whole number from 1 to 6 is each of 1, 2, 3, 4, 5, and 6 about a sixth of the time', function () {
  assert.deepEqual(Object.keys(this.draws.whole).sort(), ['1', '2', '3', '4', '5', '6']);
  each(this.draws.whole, this.n / 6, 0.1, 'times it came up');
});
Then('a pick from a list of five is each of the five about a fifth of the time', function () {
  assert.deepEqual(Object.keys(this.draws.pick).sort(), ['a', 'b', 'c', 'd', 'e']);
  each(this.draws.pick, this.n / 5, 0.1, 'times it picked');
});
Then('a chance of 0 never comes up, a chance of 1 always does, and a chance of 0.25 comes up about a quarter of the time', function () {
  const [never, always, quarter] = this.draws.chance;
  assert.equal(never, 0); assert.equal(always, this.n); about(quarter, this.n / 4, 0.05, 'times a chance of 0.25 came up');
});
Then('a weighted pick from weights of 1, 3, and 0 gives the second about three times as often as the first, and never the third', function () {
  const { first, second, third } = this.draws.weighted;
  assert.equal(third, undefined, 'the one weighted 0 was picked');
  assert.equal(first + second, this.n); about(second / first, 3, 0.1, 'second to first');
});
Then('a shuffle of four keeps all four, in each of the 24 orders about as often', function () {
  const orders = Object.keys(this.draws.shuffle);
  assert.equal(orders.length, 24);
  none(orders.filter(o => [...o].sort().join('') !== '1234'), 'Shuffles that lost or gained an item');
  each(this.draws.shuffle, this.n / 24, 0.2, 'times it dealt the order');
});

// ---------- hashes ----------
Then('these words always hash to these numbers', function (table) {
  for (const { words, hash } of table.hashes()) for (const time of ['first', 'second']) {
    assert.equal(this.box.play(a => hash32(...a), words.split(', ')), +hash, `the hash of ${words}, the ${time} time`);
  }
});
Then('the number {int} hashes like the text {string}', function (n, s) {
  assert.equal(String(n), s);
  assert.equal(this.box.play(n => hash32(n), n), this.box.play(s => hash32(s), s));
  assert.equal(this.box.play(n => hash32('cell', n, 3), n), this.box.play(s => hash32('cell', s, '3'), s));
});
Then('{string} then {string} does not hash like {string} then {string}', function (a, b, c, d) {
  assert.equal(a + b, c + d, 'the two pairs run together into the same text');
  assert.notEqual(this.box.play((a, b) => hash32(a, b), a, b), this.box.play((a, b) => hash32(a, b), c, d));
});
Then('every hash is a whole number from 0 to 4,294,967,295', function () {
  const h = this.box.play(() => { const out = []; for (let i = 0; i < 4000; i++) out.push(hash32(i), hash32('sys', i, 'name'), hashStr('word' + i)); return out.concat(hash32(), hash32(''), hashStr('')); });
  none(h.filter(v => !(Number.isInteger(v) && v >= 0 && v <= 4294967295)), 'Hashes that are not whole numbers from 0 to 4,294,967,295');
  assert.ok(h.some(v => v > 2147483647) && h.some(v => v < 2147483648), 'the hashes use the whole span, top half and bottom');
});
Then(/^the hashes of sixteen thousand neighbouring cells of galaxy (\d+) fall evenly into 16 bins$/, function (seed) {
  // the galaxy creator seeds each cell's dice with hash32(seed, 'c', 'cx.cy.cz') (js/galaxy/cells.js)
  const { low, high } = this.box.play(seed => {
    const low = new Array(16).fill(0), high = new Array(16).fill(0);
    for (let x = 0; x < 40; x++) for (let y = 0; y < 40; y++) for (let z = 0; z < 10; z++) { const h = hash32(seed, 'c', x + '.' + y + '.' + (z - 5)); low[h % 16]++; high[h >>> 28]++; }
    return { low, high };
  }, +seed);
  each(low, 1000, 0.1, 'cells in bin (by the low bits)'); each(high, 1000, 0.1, 'cells in bin (by the high bits)');
});
Then('the plain string hash gives the published FNV-1a numbers', function (table) {
  for (const { text, hash } of table.hashes()) assert.equal(this.box.play(s => hashStr(s), text), +hash, `hashStr of "${text}"`);
});

// ---------- scattered things ----------
When(/^dice seeded with (\d+) make twenty thousand poisson counts at each of these averages$/, function (seed, table) {
  this.seed = +seed;
  this.counts = table.hashes().map(row => ({ average: +row.average, counts: this.box.play((seed, lam) => { const r = RNG(seed); return Array.from({ length: 20000 }, () => poisson(r, lam)); }, this.seed, +row.average) }));
});
Then('every count is a whole number, 0 or more', function () {
  for (const { average, counts } of this.counts) none(counts.filter(k => !(Number.isInteger(k) && k >= 0)), `Counts at an average of ${average} that are not whole numbers, 0 or more`);
});
Then('the counts average what was asked, and vary as much as poisson counts should', function () {
  for (const { average, counts } of this.counts) {
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length, variance = counts.reduce((a, b) => a + (b - mean) ** 2, 0) / counts.length;
    about(mean, average, 0.03, `the mean count at an average of ${average}`);
    about(variance, average, 0.06, `the variance at an average of ${average} (a poisson count's variance is its average)`);
  }
});
Then('an average of 0, or less, always counts 0', function () {
  assert.deepEqual(this.box.play(seed => { const r = RNG(seed); return [0, -0.5, -40].flatMap(lam => Array.from({ length: 50 }, () => poisson(r, lam))); }, this.seed), new Array(150).fill(0));
});
Then('twenty thousand bell-curve draws centre on 0, with a spread of 1', function () {
  const v = this.box.play(seed => { const r = RNG(seed); return Array.from({ length: 20000 }, () => gauss(r)); }, this.seed);
  const mean = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  assert.ok(Math.abs(mean) < 0.02, `the mean is ${mean}`); about(sd, 1, 0.02, 'the spread');
  about(v.filter(x => Math.abs(x) < 1).length / v.length, 0.6827, 0.02, 'the share within one spread of the centre');
});

// ---------- numbers and words ----------
const written = (world, table, tool, from, to) => {
  for (const row of table.hashes()) assert.equal(world.box.play((tool, n) => globalThis.eval(tool)(n), tool, +row[from]), row[to], `${tool}(${row[from]})`);
};
Then('exact numbers are written like this', function (table) { written(this, table, 'fmt', 'number', 'written'); });
Then('big numbers are written like this', function (table) { written(this, table, 'fmtBig', 'number', 'written'); });
Then('ages in days are told like this', function (table) { written(this, table, 'ago', 'days', 'told'); });

When('each of these is escaped and written into a page, once as text and once as a tooltip', async function (table) {
  this.texts = table.raw().slice(1).map(r => r[0]);
  this.escaped = this.texts.map(t => this.box.play(s => esc(s), t));
  this.shown = await this.play(list => list.map(e => {
    const d = document.createElement('div');
    d.innerHTML = `<p>${e}</p><p title="${e}">double-quoted</p><p title='${e}'>single-quoted</p>`;
    return { elements: d.querySelectorAll('*').length, text: d.children[0].textContent, tips: [d.children[1], d.children[2]].map(p => p.getAttribute('title')), attrs: [...d.querySelectorAll('*')].map(p => p.attributes.length).join() };
  }), this.escaped);
});
Then('the page shows each exactly as it was given, and gains no element or attribute from it', function () {
  this.texts.forEach((t, i) => assert.deepEqual(this.shown[i], { elements: 3, text: t, tips: [t, t], attrs: '0,1,1' }, `written as ${this.escaped[i]}`));
});
Then(/^only the five characters &, <, >, ", and ' were changed$/, function () {
  const CODES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  for (const [c, code] of Object.entries(CODES)) assert.equal(this.box.play(s => esc(s), c), code);
  const all = Array.from({ length: 0x250 - 32 }, (_, i) => String.fromCharCode(i + 32)).join('') + ' crate\tof\n日本 ☄ 🚀';
  assert.equal(this.box.play(s => esc(s), all), all.replace(/[&<>"']/g, c => CODES[c]));
  assert.ok(this.escaped.some((e, i) => e !== this.texts[i]) && this.escaped.every(e => !/[<>"']/.test(e)), 'the examples were escaped');
});
Then('a number is escaped as its digits', function () {
  assert.equal(this.box.play(() => esc(42)), '42'); assert.equal(this.box.play(() => esc(-1.5)), '-1.5');
});

When(/^dice seeded with (\d+) make up two thousand names$/, function (seed) {
  this.seed = +seed;
  this.names = this.box.play(seed => { const r = RNG(seed); return Array.from({ length: 2000 }, () => genName(r)); }, this.seed);
});
Then('each name is two or three syllables from the toolbox\'s list, with a capital first letter', function () {
  const SYL = this.box.run('SYL');
  // every way to cut a name into syllables from the list
  const cuts = s => s === '' ? [0] : SYL.filter(y => s.startsWith(y)).flatMap(y => cuts(s.slice(y.length)).map(n => n + 1));
  none(this.names.filter(n => !/^[A-Z][a-z]+$/.test(n)), 'Names that are not a capital and small letters');
  none(this.names.filter(n => !cuts(n.toLowerCase()).some(k => k === 2 || k === 3)), 'Names that are not two or three syllables from the list');
  assert.ok(new Set(this.names).size > 1000, 'the names are varied');
});
Then('the first three are {string}, {string}, and {string}', function (a, b, c) { assert.deepEqual(this.names.slice(0, 3), [a, b, c]); });
Then(/^other dice seeded with (\d+) make up the same names in the same order$/, function (seed) {
  assert.equal(+seed, this.seed);
  assert.deepEqual(this.box.play(seed => { const r = RNG(seed); return Array.from({ length: 2000 }, () => genName(r)); }, +seed), this.names);
});

// ---------- a little maths ----------
const places = v => +v.toFixed(4);
Then('these tools give these answers, to four decimal places', function (table) {
  for (const { tool, given, gives } of table.hashes()) {
    assert.ok(/^[a-zA-Z]\w*$/.test(tool), tool);
    assert.equal(places(this.box.play((tool, args) => globalThis.eval(tool)(...args), tool, given.split(',').map(Number))), +gives, `${tool}(${given})`);
  }
});
Then('a point {int} out at a quarter turn is at x {int}, y {int}', function (rad, x, y) {
  const p = this.box.play(rad => polar(rad, TAU / 4), rad);
  assert.deepEqual({ x: places(p.x) + 0, y: places(p.y) + 0 }, { x, y });
});
Then(/^\((-?\d+), (-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+), (-?\d+)\) are (\d+) apart$/, function (ax, ay, az, bx, by, bz, d) {
  const a = { x: +ax, y: +ay, z: +az }, b = { x: +bx, y: +by, z: +bz };
  assert.equal(this.box.play((a, b) => dist3(a, b), a, b), +d); assert.equal(this.box.play((a, b) => dist3(a, b), b, a), +d);
});
Then('hue, saturation, and lightness make these web colours', function (table) {
  for (const r of table.hashes()) assert.equal(this.box.play((h, s, l) => hslHex(h, s, l), +r.hue, +r.saturation, +r.lightness), r.colour, `hsl(${r.hue}, ${r.saturation}%, ${r.lightness}%)`);
});

// ---------- the notice board ----------
// Listeners write what they hear in HEARD, a list kept in the toolbox's own context.
const signUp = (box, who, notice) => box.play((who, notice) => { globalThis.HEARD = globalThis.HEARD || []; listen(notice, (...args) => HEARD.push({ who, notice, args })); }, who, notice);
const heard = box => box.run('globalThis.HEARD || []');
Given('two listeners for {string} and one for {string}', function (a, b) {
  signUp(this.box, 'first', a); signUp(this.box, 'second', a); signUp(this.box, 'other', b);
});
Given('a listener for {string}', function (notice) { signUp(this.box, 'first', notice); });
When('{string} is posted with a place and a berth number', function (notice) {
  this.posted = [{ id: 'cap-1', name: 'High Harbour' }, 7];
  this.box.play((notice, args) => announce(notice, ...args), notice, this.posted);
});
Then('the two {string} listeners hear it, first signed up first, each with the place and the berth number', function (notice) {
  assert.deepEqual(heard(this.box), ['first', 'second'].map(who => ({ who, notice, args: this.posted })));
});
Then('the {string} listener hears nothing', function (notice) {
  assert.ok(this.box.play(notice => NOTICES[notice].length, notice) >= 1, `somebody is listening for "${notice}"`);
  none(heard(this.box).filter(h => h.notice === notice || h.who === 'other'), `What the "${notice}" listener heard`);
});
When('{string} is posted with nobody listening', function (notice) {
  signUp(this.box, 'other', 'some-other-notice');
  assert.equal(this.box.run(`Object.keys(NOTICES).includes(${JSON.stringify(notice)})`), false, `somebody is listening for "${notice}"`);
  this.result = this.box.play(notice => { try { return { gave: announce(notice, { id: 'rock-3' }, 2) === undefined ? 'nothing' : 'something' }; } catch (e) { return { failed: String(e) }; } }, notice);
});
Then('nothing fails, and nothing is heard', function () {
  assert.deepEqual(this.result, { gave: 'nothing' }); assert.deepEqual(heard(this.box), []);
});
When('the game asks for the {string} sound', function (name) { this.box.play(name => sfx(name), name); });
Then('the listener hears {string}', function (name) { assert.deepEqual(heard(this.box), [{ who: 'first', notice: 'sound', args: [name] }]); });

// The notices listed at the top of js/core/notices.js, one to a comment line: "//   name (args)  what it means".
const listed = () => fs.readFileSync(path.join(harness.ROOT, 'js/core/notices.js'), 'utf8').split('\n').map(l => l.match(/^\/\/ {3}([a-z][a-z-]*)\b/)).filter(Boolean).map(m => m[1]);
const board = () => layout.calls(['announce', 'listen']).map(c => ({ ...c, at: `${c.file}:${c.line}` }));
Then(/^every notice posted or listened for anywhere in the game is on the list at the top of js\/core\/notices\.js$/, function () {
  const list = listed(), calls = board();
  assert.ok(list.length >= 8 && new Set(list).size === list.length, `the list names ${list.length} notices, each once: ${list.join(', ')}`);
  none(calls.filter(c => c.texts.includes(null)).map(c => `${c.at} ${c.fn}() does not name its notice outright`), 'Notices the story cannot read');
  none(calls.flatMap(c => c.texts.filter(t => !list.includes(t)).map(t => `${c.at} ${c.fn}('${t}')`)), 'Notices that are not on the list');
});
Then('every notice on that list is posted somewhere in the game, and listened for somewhere', function () {
  const calls = board(), named = fn => new Set(calls.filter(c => c.fn === fn).flatMap(c => c.texts));
  const posted = named('announce'), listenedFor = named('listen');
  none(listed().filter(n => !posted.has(n)), 'Listed notices that nothing posts');
  none(listed().filter(n => !listenedFor.has(n)), 'Listed notices that nothing listens for');
});
Then('every sound the game asks for by name is one the GUI\'s audio knows how to play', async function () {
  const known = await this.play(() => Object.keys(SFX));
  const asked = layout.calls(['sfx']).flatMap(c => c.texts.filter(Boolean).map(t => ({ name: t, at: `${c.file}:${c.line}` })));
  assert.ok(known.length >= 10 && new Set(asked.map(a => a.name)).size >= 10, `the game asks for ${asked.length} sounds by name, and the audio knows ${known.length}`);
  none(asked.filter(a => !known.includes(a.name)).map(a => `${a.at} asks for '${a.name}'`), 'Sounds the audio does not know');
});
