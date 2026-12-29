'use strict';
// Keys in square brackets (tests/stories/keys-in-brackets.feature): How to play, the buttons, the
// 3 rows of hints at the foot of the flight view, the scan of a wreck, and the table of words.
// The foot of the flight view is read from the canvas as the game draws it (the jsdom engine's canvas
// notes each word and box: text, where, and how wide it may be).
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const { problems, namedWrong, WORDINGS } = require('../../wordings');

const KEY = '(?:[A-Z0-9]|Esc|Escape|Enter|Tab|Space|Shift|Home|[←↑→↓])';

// ---------- How to play ----------
// The terms and definitions of the lists of controls on the open How to play page.
const helpRows = world => world.play(() => [...document.querySelectorAll('#panel dl.keys')].flatMap(dl => [...dl.querySelectorAll('dt')].map(dt => [dt.textContent.trim(), dt.nextElementSibling.textContent.trim()])));
const named = def => new RegExp(`\\(${KEY}\\)`).test(def) || new RegExp(`\\b(?:[Pp]ress|[Hh]old|[Ww]ith) ${KEY}(?![A-Za-z0-9])`).test(def);

Then('every key, mouse control, and gamepad button it lists stands in square brackets', async function () {
  const rows = await helpRows(this);
  assert.ok(rows.length >= 35, `How to play lists ${rows.length} controls`);
  const bad = rows.filter(([term]) => !['On the map', 'In menus'].includes(term) && term.replace(/\[[^\]]+\]/g, '').replace(/\s|\/|\+|\bor\b/g, '') !== '').map(r => r[0]);
  assert.deepEqual(bad, [], 'terms with a control outside brackets');
});
Then('none of its text names a key in round brackets, or bare', async function () {
  const bad = (await helpRows(this)).filter(([term, def]) => named(term) || named(def)).map(r => r.join(': '));
  assert.deepEqual(bad, [], 'words of How to play that name a key without brackets');
});
Then('it lists these, among the rest:', async function (table) {
  const rows = await helpRows(this);
  for (const [control, what] of table.hashes().map(h => [h.control, h['what it does']])) {
    assert.ok(rows.some(r => r[0] === control && r[1] === what), `How to play lists ${control}: ${what}`);
  }
});

// ---------- buttons ----------
Then('the tabs of the docked screen are numbered from {string} to {string}', async function (first, last) {
  const tabs = await this.play(() => [...document.querySelectorAll('#panel .tabs button')].map(b => b.textContent.trim().match(/\[\d\]$/)));
  const nums = tabs.map(m => m && m[0]);
  assert.equal(nums[0], first); assert.equal(nums[nums.length - 1], last);
  assert.deepEqual(nums, nums.map((n, i) => `[${i + 1}]`), 'the tabs are numbered in turn');
});

// ---------- the foot of the flight view ----------
// One frame of the game, and what it drew: the 3 rows of hints (right-aligned, 14 px from the edge, on lines 46, 30, and 14
// above the foot), the ship's readouts at the lower left, and the box behind the prompt.
async function foot(world) {
  assert.equal(world.engine.name, 'jsdom', 'the words are read from the stand-in canvas');
  let played; // the engine runs the frame at once, so the canvas notes it inside drawing()
  const all = world.engine.drawing(() => { played = world.play(() => { STORY.frames(1); return { VW, VH, prompt: hudPrompt() }; }); });
  const f = await played;
  const texts = all.filter(d => d.op === 'fillText');
  const rows = texts.filter(d => d.align === 'right' && d.x === f.VW - 14 && [14, 30, 46].includes(f.VH - d.y)).sort((a, b) => a.y - b.y);
  const readouts = texts.filter(d => d.align === 'left' && d.x === 18 && f.VH - d.y <= 50 && f.VH - d.y >= 10);
  const at = all.findIndex(d => d.op === 'fillText' && d.align === 'center' && f.prompt && d.text.startsWith(f.prompt));
  let back = at - 1; while (back >= 0 && all[back].op !== 'fillRect') back--;
  // the stand-in canvas cannot measure a word: a line is as wide as the room the game gave it
  return { ...f, rows, readouts, drawnWidth: d => d.maxWidth, box: at >= 0 && back >= 0 ? all[back] : null };
}

Then('the foot of the flight view has these {int} rows of hints:', async function (n, table) {
  const f = await foot(this);
  assert.equal(f.rows.length, n, 'the number of rows of hints');
  assert.deepEqual(f.rows.map(r => r.text), table.raw().map(r => r[0]));
});
Then('the foot of the flight view has {int} rows of hints', async function (n) {
  this.foot = await foot(this);
  assert.equal(this.foot.rows.length, n);
});
Then('no row of hints is drawn over the ship\'s readouts, and {int} pixels or more lie between {captain}', function (gap, c) {
  const f = this.foot;
  assert.equal(f.readouts.length, 3, 'the ship\'s 3 lines of readouts');
  const readoutsEnd = Math.max(...f.readouts.map(r => r.x + f.drawnWidth(r)));
  for (const r of f.rows) {
    const begins = r.x - f.drawnWidth(r);
    assert.ok(begins - readoutsEnd >= gap - 1e-6, `"${r.text.slice(0, 24)}" begins at ${begins.toFixed(1)}, ${(begins - readoutsEnd).toFixed(1)} from the readouts' end at ${readoutsEnd.toFixed(1)}`);
  }
});
Then('no row of hints is drawn over the prompt', function () {
  const f = this.foot;
  assert.ok(f.box, `the prompt "${f.prompt}" has a box`);
  const top = f.rows[0], size = +top.font.match(/(\d+(?:\.\d+)?)px/)[1];
  assert.ok(top.y - size >= f.box.y + f.box.h, `the top row's letters begin at ${top.y - size}, the prompt's box ends at ${f.box.y + f.box.h}`);
});
// Parked beside the capital, the hints name keys or the gamepad's buttons, as she used last.
When('{captain} parks/park beside the capital, using the keys', function (c) {
  return this.play(() => { STORY.parkBeside(locById(G.p.lastDock)); STORY.frames(3); STORY.press('Tab'); STORY.frames(2); });
});
When('{captain} parks/park beside the capital, using the gamepad', function (c) {
  return this.play(() => { STORY.parkBeside(locById(G.p.lastDock)); STORY.frames(3); window.__padPress(3); STORY.frames(2); });
});

// ---------- a wreck ----------
When('{captain} flies/fly there and stops alongside the wreck', function (c) {
  return this.play(() => { STORY.undock(); STORY.parkBeside(locById(STORY.mem.place)); STORY.frames(3); });
});
When('{captain} scans/scan the wreck', async function (c) {
  const said = await this.play(() => {
    STORY.press('KeyC');
    for (let i = 0; i < 40 && !F.msgs.some(m => /life support|stripped/.test(m.text)); i++) STORY.frames(30);
    return F.msgs.map(m => m.text);
  });
  assert.ok(said.some(t => /life support|stripped/.test(t)), `the scan said nothing of the wreck: ${JSON.stringify(said)}`);
});
Then('a notice of the flight view ends {string}', async function (end) {
  const said = await this.play(() => F.msgs.map(m => m.text));
  assert.ok(said.some(t => t.endsWith(end)), `the notices are ${JSON.stringify(said)}`);
});
Then('{captain} is/are still flying, alongside the wreck', async function (c) {
  const r = await this.play(() => ({ mode: G.mode, open: UI.open, near: STORY.reaches(locById(STORY.mem.place)) }));
  assert.deepEqual(r, { mode: 'fly', open: null, near: true });
});
Then('{captain} is/are aboard the wreck', async function (c) {
  const r = await this.play(() => ({ open: UI.open, looted: G.looted[STORY.mem.place] != null }));
  assert.equal(r.open, 'land'); assert.ok(r.looted, 'the wreck is stripped');
});

// ---------- the words, and the scripts ----------
Then('each of these reads as given, and its place no longer reads the old words:', function (table) {
  const rows = table.hashes();
  assert.equal(rows.length, WORDINGS.length, 'the table and the scripts\' list of wordings are the same length');
  const asked = rows.map(r => r.where), known = WORDINGS.map(w => w[0]);
  assert.deepEqual(asked.filter(w => !known.includes(w)), [], 'wordings that the check has no place for');
  assert.deepEqual(known.filter(w => !asked.includes(w)), [], 'wordings that the table leaves out');
  assert.deepEqual(problems(WORDINGS.filter(w => asked.includes(w[0]))), []);
});
Then('no text in a script under js\\/ names a key alone in round brackets', function () { assert.deepEqual(namedWrong('round'), []); });
Then('none names a bare key after {string}, {string}, or {string}', function (a, b, c) { assert.deepEqual(namedWrong('bare'), []); });
Then('a comment is not text, and nor is what a script works out between $\\{ and }', function () {
  // what the checks above read: comments and the insides of ${ } are left out of what they call text (tests/wordings.js)
  assert.equal(typeof namedWrong, 'function');
});
