'use strict';
// One part at a time: a unit test of the rules loads only its own part of the game
// (harness.part), and only the unit tests of the GUI and of the harness load the whole page.
// The first scenario asks the harness for a part and looks at what came; the others read the
// unit tests without running them (layout.loads). ./run-tests.sh runs them, in its own stage.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const harness = require('../../harness'), layout = require('../../layout');
const { ROOT, SCRIPTS, FOLDERS } = harness;
const UNIT = 'tests/unit';
const unitTests = () => fs.readdirSync(path.join(ROOT, UNIT)).filter(f => f.endsWith('.js')).sort();
const text = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const none = (list, what) => assert.equal(list.length, 0, `${what}:\n  ${list.slice(0, 12).join('\n  ')}${list.length > 12 ? `\n  and ${list.length - 12} more` : ''}`);
// "js/core, js/catalog, and js/main.js" as a list
const named = words => words.match(/js\/[\w.]+/g) || [];
// A file of unit tests may load the whole page when it is named for the GUI or the harness.
const ofThePage = f => f.startsWith('gui-') || f === 'harness.test.js';

// ---------- a part, by name ----------
When('a test asks the harness for the part {string}', function (name) {
  this.partName = name;
  this.part = harness.part(name);
});
Then(/^it is given (.+), in the page's order$/, function (words) {
  const want = this.given = named(words);
  assert.deepEqual(want, FOLDERS.slice(0, FOLDERS.indexOf(this.partName) + 1).map(d => `js/${d}`), `"${this.partName}" and the folders the page loads before it`);
  assert.deepEqual([...new Set(this.part.scripts.map(layout.folderOf))], want, 'the folders that were loaded');
  assert.deepEqual(this.part.scripts, SCRIPTS.filter(f => want.includes(layout.folderOf(f))), 'every script of those folders, in the page\'s order');
});
Then(/^nothing of (.+), and no page$/, function (words) {
  const rest = named(words), { scripts } = layout.plan();
  assert.deepEqual(this.given.concat(rest), FOLDERS.map(d => `js/${d}`).concat('js/main.js'), 'the story names every folder, and js/main.js');
  none(this.part.scripts.filter(f => rest.includes(layout.folderOf(f))), 'Scripts that were loaded from the folders left out');
  // every name those folders declare for the game, and the page's own, is unknown here
  const has = new Set(scripts.filter(s => !rest.includes(s.folder)).flatMap(s => s.declares));
  const theirs = [...new Set(scripts.filter(s => rest.includes(s.folder)).flatMap(s => s.declares))].filter(n => !has.has(n));
  assert.ok(['UI', 'ACT', 'frame'].every(n => theirs.includes(n)) && theirs.length > 100, `only ${theirs.length} names belong to the folders left out: is this step still looking?`);
  const names = theirs.concat('document', 'window', 'localStorage', 'navigator', 'requestAnimationFrame', 'setTimeout');
  const kinds = this.part.run(`[${names.map(n => `typeof ${n}`).join(', ')}]`);
  none(names.filter((n, i) => kinds[i] !== 'undefined'), 'Names from the folders left out, or from the page, that exist here');
});
Then('a part the game does not have is refused, with the names of the parts it has', function () {
  assert.throws(() => harness.part('bridge'), e => e.message.includes('no part "bridge"') && FOLDERS.every(d => e.message.includes(d)));
});

// ---------- which unit tests load what ----------
Then('these unit tests load these parts, and never the whole page', function (table) {
  const rows = table.hashes(), files = unitTests(), wrong = [];
  for (const row of rows) {
    const file = row['unit tests'], where = `${UNIT}/${file}`;
    if (!files.includes(file)) { wrong.push(`${where} is missing`); continue; }
    assert.ok(row['what they check'].length > 15, `the story does not say what ${file} checks`);
    assert.ok(FOLDERS.includes(row.part), `${row.part} is not a part of the game`);
    const L = layout.loads(where), parts = [...new Set(L.parts)];
    if (L.page) wrong.push(`${where} loads the whole page`);
    if (L.unnamed.length || L.bare.length) wrong.push(`${where} does not name its part outright, as part('${row.part}')`);
    if (parts.join() !== row.part) wrong.push(`${where} loads ${parts.length ? parts.map(p => `part('${p}')`).join(' and ') : 'no part'}, not part('${row.part}')`);
    if (!/\btest\(/.test(text(where))) wrong.push(`${where} has no tests in it`);
  }
  none(wrong, 'Unit tests that do not load their own part');
  assert.ok(rows.length >= 5, `only ${rows.length} files of unit tests are listed`);
});
Then(/^a file of unit tests loads the whole page only when its name begins with "gui-", or it is harness\.test\.js$/, function () {
  const files = unitTests(), loads = Object.fromEntries(files.map(f => [f, layout.loads(`${UNIT}/${f}`)]));
  none(files.filter(f => loads[f].page && !ofThePage(f)).map(f =>
    `${UNIT}/${f} loads the whole page. A unit test of the rules loads its part, as part('port') (tests/README.md); only a test of the GUI itself loads the page, in a file named gui-<subject>.test.js`),
  'Unit tests that load the whole page without being named for the GUI');
  none(files.filter(f => f.startsWith('gui-') && !loads[f].page).map(f => `${UNIT}/${f} is named for the GUI but never loads the page`), 'Unit tests misnamed for the GUI');
  assert.ok(files.some(f => loads[f].page) && files.some(f => loads[f].parts.length && !loads[f].page), 'some unit tests load the page and some a part: is this step still looking?');
});
Then('the difficulty button, the pause on gate exit, and the sound button are each tested in such a file', function () {
  const files = unitTests();
  for (const [file, press, what] of [['gui-difficulty.test.js', 'ACT.difficulty()', 'the difficulty button'], ['gui-gatepause.test.js', 'ACT.gatepause()', 'the pause on gate exit'], ['gui-sound.test.js', 'ACT.mute()', 'the sound button']]) {
    assert.ok(files.includes(file), `${UNIT}/${file} is missing`);
    assert.ok(ofThePage(file) && layout.loads(`${UNIT}/${file}`).page, `${UNIT}/${file} does not load the whole page`);
    assert.ok(text(`${UNIT}/${file}`).includes(press), `${UNIT}/${file} never presses ${what} (${press})`);
  }
});

// ---------- written down ----------
Then(/^tests\/README\.md says a unit test loads the part it is about, and the whole page only to test the GUI$/, function () {
  const t = text('tests/README.md'), at = t.indexOf('## Adding a unit test');
  assert.ok(at >= 0, 'tests/README.md has no "Adding a unit test" section');
  const how = t.slice(at).split(/\n## /)[0];
  assert.match(how, /part\('\w+'\)/, 'it does not show how to load a part');
  assert.match(how, /only the part of the game it is about/i, 'it does not say a unit test loads only its part');
  assert.match(how, /whole page/, 'it does not say when the whole page is loaded');
  assert.match(how, /gui-<subject>\.test\.js/, 'it does not say how a test of the GUI is named');
  assert.match(how, /one-part-at-a-time\.feature/, 'it does not name the story that holds the rule');
});
