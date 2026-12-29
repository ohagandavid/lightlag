'use strict';
// Plan from the dock, Part 1: the gate network while docked. These steps play the map over a berth
// with STORY.map (tests/stories/page/map.js) and read what it marks, its legend, and its side panel.
// A system is named as the stories name it ("Akux"); a place by its full name ("Akux Claim Station").
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const SYSTEM = '(Akux|Vecotal|Darorpri|Belrha|Shalo|Nezandar|Saris)';
const CAPTAIN = '(?:[A-Z][a-z]+(?: [A-Z][a-z]+)?|she|he|they)';

// ---------- opening and closing ----------
When('{captain} opens/open the contracts tab and scrolls/scroll down to the last offer on the board', function (c) {
  return this.play(() => {
    STORY.click('tab', 'jobs');
    const b = document.querySelector('#panel .body'), offers = [...document.querySelectorAll('#panel ul.jobs')[0].children];
    b.scrollTop = 240; // as far as a thumb takes the board; the story reads it back where she left it
    STORY.mem.board = { scroll: b.scrollTop, last: offers[offers.length - 1].querySelector('[data-a="mapjob"]').dataset.v };
    if (!STORY.mem.board.scroll) throw new Error('the board would not scroll');
  });
});
When('{captain} clicks/click {string} beside that offer', function (c, label) {
  return this.play(label => {
    const li = [...document.querySelectorAll('#panel ul.jobs')[0].children].pop(), b = [...li.querySelectorAll('button')].find(x => x.textContent.trim() === label);
    if (!b) throw new Error(`no "${label}" button beside the last offer`);
    b.click(); STORY.frames(1);
  }, label);
});
Then('the system that offer is bound for is the one picked', async function () {
  assert.equal(await this.play(() => MAP.sel), await this.play(() => STORY.mem.board.last));
});
Then('the contracts tab is open, scrolled where {captain} left it', async function (c) {
  const r = await this.play(() => ({ look: STORY.map.dockLook(), want: STORY.mem.board.scroll, on: mapOn() }));
  assert.deepEqual([r.look.open, r.look.tab, r.look.scroll, r.on], ['dock', 'jobs', r.want, false]);
});
Then('the footer has a {string} button beside {string}', async function (a, b) {
  const r = await this.play((a, b) => {
    const f = document.querySelector('#panel footer'), bs = f ? [...f.querySelectorAll('button')] : [], i = bs.findIndex(x => x.textContent.trim() === a), j = bs.findIndex(x => x.textContent.trim() === b);
    return { i, j, kin: i >= 0 && j >= 0 && bs[i].parentElement === bs[j].parentElement, texts: bs.map(x => x.textContent.trim()) };
  }, a, b);
  assert.ok(r.i >= 0 && r.j >= 0, `the footer's buttons are ${JSON.stringify(r.texts)}`);
  assert.ok(r.kin && Math.abs(r.i - r.j) === 1, `"${a}" is not beside "${b}": ${JSON.stringify(r.texts)}`);
});
Then('the docked screen has no Contracts tab, and its footer has a {string} button', async function (label) {
  const r = await this.play(() => ({ tabs: STORY.tabs(), tether: PORT.tether, foot: [...document.querySelectorAll('#panel footer button')].map(b => b.textContent.trim()) }));
  assert.ok(r.tether, 'she is not on a cargo tether'); assert.ok(!r.tabs.includes('jobs'), `the tabs are ${r.tabs}`); assert.ok(r.foot.includes(label), `the footer has ${r.foot}`);
});
Then('the side panel has a {string} button at its top', async function (label) {
  const r = await this.play(() => { const s = document.getElementById('side'), b = s.querySelector('button'); return { first: b && b.textContent.trim(), top: !!b && s.firstElementChild.contains(b), hidden: s.classList.contains('hide') }; });
  assert.ok(!r.hidden, 'the side panel is hidden'); assert.equal(r.first, label); assert.ok(r.top, 'the button is not the first thing in the panel');
});
Then('the side panel scrolled to its end still shows its {string} button, on top of the panel', async function (label) {
  // In Firefox the layout is real, so it is measured: the panel has more than its own height to read, and at its end the
  // button is in the window and is what is found there. jsdom cannot lay out, so there the rule is read from the style
  // sheet: the strip sticks to the top, covers the padding, and is opaque.
  if (this.parameters.engine !== 'firefox') {
    const css = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../../style.css'), 'utf8');
    const rule = (css.match(/#side \.mapback\{([^}]*)\}/) || [])[1] || '';
    assert.match(rule, /position:sticky/, 'the strip does not stick'); assert.match(rule, /top:-24px/, 'the strip leaves a gap above it');
    assert.match(rule, /margin:-24px -24px /, 'the strip does not cover the panel\'s padding'); assert.match(rule, /background:#[0-9a-f]{6}\b/i, 'the strip is not opaque');
    assert.equal(await this.play(() => document.querySelector('#side .mapback button').textContent.trim()), label);
    return;
  }
  const r = await this.play(() => {
    const s = document.getElementById('side'), b = s.querySelector('.mapback button'); STORY.frames(2);
    const room = s.scrollHeight - s.clientHeight; s.scrollTop = s.scrollHeight; STORY.frames(2);
    const x = b.getBoundingClientRect(), at = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
    const scrolled = s.scrollTop, wide = s.scrollWidth - s.clientWidth; s.scrollTop = 0; // the picture is of the panel at its top
    return { text: b.textContent.trim(), room, scrolled, box: [x.left, x.top, x.right, x.bottom], win: [innerWidth, innerHeight], found: !!at && (at === b || b.contains(at)), wide, panel: s.getBoundingClientRect().top, bg: getComputedStyle(b.parentElement).backgroundColor };
  });
  assert.equal(r.text, label); assert.ok(r.room > 0, `the panel has no more than its own height to scroll`); assert.ok(r.scrolled > 0, 'the panel did not scroll');
  assert.ok(r.box[0] >= 0 && r.box[1] >= 0 && r.box[2] <= r.win[0] && r.box[3] <= r.win[1], `the button is outside the window: ${r.box} in ${r.win}`);
  assert.ok(r.box[1] >= r.panel - 1 && r.box[1] < r.panel + 30, `the button is not at the top of the panel: ${r.box[1]} against ${r.panel}`);
  assert.ok(r.found, 'something else is on top of the button'); assert.equal(r.wide, 0, 'the panel scrolls sideways');
  assert.match(r.bg, /^rgb\(/, `the button's strip is see-through: ${r.bg}`);
});
Then('its button reads {string}, and is not greyed', async function (label) {
  const r = await this.play(() => { const b = [...document.querySelectorAll('#panel [data-a="encmap"]')][0]; return b ? { text: b.textContent.trim(), off: b.disabled } : null; });
  assert.ok(r, 'the entry has no map button'); assert.equal(r.text, label); assert.equal(r.off, false);
});
Then('the gate map is still open, and no tab has changed', async function () {
  const r = await this.play(() => ({ on: mapOn(), look: STORY.map.dockLook() }));
  assert.equal(r.on, true); assert.equal(r.look.tab, 'market'); // the one tab the pad's RB took her to, before the map
});
When('{captain} closes/close the map and casts/cast off', function (c) { return this.play(() => { STORY.press('KeyM'); if (mapOn()) throw new Error('the map stayed open'); STORY.press('Escape'); }); });

// ---------- naming the system that is picked ----------
When(new RegExp(`^${CAPTAIN} presses? M and picks? ${SYSTEM}$`), function (n) { return this.play(n => { STORY.press('KeyM'); STORY.map.pick(n); }, n); });
When(new RegExp(`^${CAPTAIN} picks? ${SYSTEM}$`), function (n) { return this.play(n => STORY.map.pick(n), n); });
Then(new RegExp(`^${SYSTEM} is the one picked$`), async function (n) { assert.equal(await this.play(() => MAP.sel), await this.play(n => STORY.map.sys(n), n)); });

// ---------- what the map marks, and says ----------
const named = list => list.split(/, (?:and )?/).filter(Boolean);
Then(/^((?:\w+, )+and \w+) are each marked with a dotted diamond$/, async function (list) {
  const m = await this.play(() => STORY.map.marks());
  for (const n of named(list)) assert.ok(m.dotted.includes(n), `${n} has no dotted diamond: ${JSON.stringify(m)}`);
});
Then(/^no system is marked with a (solid|dotted) diamond$/, async function (kind) {
  const m = await this.play(() => STORY.map.marks()); assert.deepEqual(m[kind], [], `marked with a ${kind} diamond: ${m[kind]}`);
});
Then(new RegExp(`^${SYSTEM} is marked with a solid diamond, and with no dotted one$`), async function (n) {
  const m = await this.play(() => STORY.map.marks()); assert.ok(m.solid.includes(n), `${n} has no solid diamond: ${JSON.stringify(m)}`); assert.ok(!m.dotted.includes(n), `${n} still has a dotted one`);
});
Then(new RegExp(`^${SYSTEM} is still marked with a dotted diamond$`), async function (n) {
  const m = await this.play(() => STORY.map.marks()); assert.ok(m.dotted.includes(n), `${n} has no dotted diamond: ${JSON.stringify(m)}`);
});
Then('the map\'s legend says {string}', async function (text) {
  const lines = await this.play(() => STORY.map.legend()); assert.ok(lines && lines.includes(text), `the legend reads ${JSON.stringify(lines)}`);
});
Then('the map\'s legend says nothing of offers', async function () {
  const lines = await this.play(() => STORY.map.legend()); assert.ok(lines, 'the map drew no legend');
  assert.ok(!lines.some(l => /offer|dotted diamond/i.test(l)), `the legend reads ${JSON.stringify(lines)}`);
});
Then('the side panel lists, under {string}, a courier run for {amount} cr, deadline day {int}, {int} jumps and {int} days away', async function (head, pay, day, jumps, days) {
  const paras = await this.play(h => STORY.map.sections()[h] || null, head);
  assert.ok(paras, `the side panel has no "${head}"`);
  const want = `Courier · ${pay.toLocaleString('en-US')} cr · Deadline: day ${day} (${day} days) · ${jumps} jumps, ${days} days in transit`;
  assert.ok(paras.some(p => p.includes(want)), `the offers read ${JSON.stringify(paras)}, not ${want}`);
});
Then('the offer names {} as a link', async function (place) {
  const links = await this.play(() => STORY.map.under(`Offered at ${PORT.loc.sname}`).flatMap(p => [...p.querySelectorAll('.lnk')].map(l => l.textContent)));
  assert.ok(links.includes(place), `the links are ${JSON.stringify(links)}`);
});
Then('the side panel lists the courier run under {string}, and nothing under {string}', async function (yes, no) {
  const s = await this.play(() => STORY.map.sections());
  assert.ok(s[yes] && s[yes].some(p => /courier|sealed message/i.test(p)), `"${yes}" has ${JSON.stringify(s[yes])}`);
  assert.ok(!s[no], `"${no}" has ${JSON.stringify(s[no])}`);
});

// ---------- the board's contracts, accepted ----------
Given('{captain} has/have accepted the courier run to {}', async function (c, place) {
  await this.play(place => {
    const o = PORT.offers().find(j => j.to && locById(j.to).sname === place);
    if (!o) throw new Error(`the board has no run to ${place}: ${PORT.offers().map(j => j.desc).join(' | ')}`);
    const was = UI.tab; STORY.click('tab', 'jobs'); STORY.click('accept', o.id); STORY.click('tab', was);
  }, place);
});

// ---------- what she does at the map ----------
Then('a route of {int} jumps and {int} days to {word} is plotted', async function (jumps, days, n) {
  const r = await this.play(n => ({ jumps: G.route.length, days: routeDays(), last: G.route[G.route.length - 1], want: STORY.map.sys(n) }), n);
  assert.deepEqual([r.jumps, r.days, r.last], [jumps, days, r.want]);
});
Then(/^her route still runs (\d+) jumps to (\w+)$/, async function (jumps, n) {
  const r = await this.play(n => ({ jumps: G.route.length, last: G.route[G.route.length - 1], want: STORY.map.sys(n), mode: G.mode }), n);
  assert.deepEqual([r.jumps, r.last, r.mode], [+jumps, r.want, 'fly']);
});
Then(new RegExp(`^${SYSTEM} is still her hyperdrive target$`), async function (n) {
  assert.equal(await this.play(() => G.hyper), await this.play(n => STORY.map.sys(n), n));
});
When('{captain} presses/press M, turns/turn the map, picks/pick {count} systems in turn, and closes/close it', function (c, n) {
  return this.play(n => {
    STORY.mem.day0 = G.day; STORY.mem.career0 = JSON.stringify(G); STORY.mem.save0 = localStorage.getItem(SAVE_KEY);
    STORY.press('KeyM'); mapTurn(1, 0.4); mapTurn(0, -0.2); STORY.frames(2);
    const ids = mapData().nodes.filter(id => id !== G.sys).slice(0, n);
    for (const id of ids) { MAP.sel = id; UI.mapSide(); STORY.frames(1); }
    STORY.press('KeyM');
  }, n);
});
Then('the saved game is the one made when she docked', async function () {
  assert.equal(await this.play(() => localStorage.getItem(SAVE_KEY) === STORY.mem.save0), true);
});
Then('{captain} is/are docked there still, on a cargo tether', async function (c) {
  const r = await this.play(() => ({ mode: G.mode, tether: PORT.tether, open: UI.open, loc: PORT.loc && PORT.loc.id }));
  assert.deepEqual([r.mode, r.tether, r.open, !!r.loc], ['dock', true, 'dock', true]);
});
Then('the gate map is not open, and the landing party\'s report is still on the screen', async function () {
  const r = await this.play(() => ({ on: mapOn(), open: UI.open, report: STORY.report().length }));
  assert.deepEqual([r.on, r.open], [false, 'land']); assert.ok(r.report > 0, 'the landing party\'s report is gone');
});
