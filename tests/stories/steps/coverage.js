'use strict';
// A full test run says how much of the game its tests ran: the measuring (tests/coverage.js) on a
// made-up game of two folders (tests/fixtures/coverage), ./run-tests.sh on one quick story, and
// the runner's own account of the stages a run would have (--plan).
const { Given, When, Then, After } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), { start } = require('../../programs');
const coverage = require('../../coverage');
const { ROOT, SCRIPTS, FOLDERS } = require('../../harness');
const { run, ONE } = require('./quiet');

const GAME = path.join(ROOT, 'tests', 'fixtures', 'coverage');
const scratch = world => world.covDir || (world.covDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lightlag-coverage-')));
After(function () { if (this.covDir) fs.rmSync(this.covDir, { recursive: true, force: true }); });

// One of the made-up game's tests (play.js), as a stage of a run that measures: Node keeps the
// record of what it ran in <records>/<stage>/, as it does for the real stages.
function play(world, what, stage) {
  const r = start(process.execPath, [path.join(GAME, 'play.js'), what, world.game],
    { env: { ...process.env, NODE_V8_COVERAGE: path.join(world.records, stage) }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}
const measure = world => world.m = coverage.measure({ root: world.game, records: world.records });
// The stage as run-tests.sh runs it, quiet or for a person at a terminal.
function reported(world, quiet) {
  const r = start(process.execPath, [path.join(ROOT, 'tests', 'coverage.js'), 'report', world.records, '--root', world.game, '--out', path.join(scratch(world), 'out')],
    { env: { ...process.env, LIGHTLAG_QUIET: quiet ? '1' : '0' }, encoding: 'utf8' });
  world.out = r.stdout + r.stderr; world.code = r.status;
}
const folder = (m, name) => m.folders.find(f => f.name === name);
const script = (m, file) => m.scripts.find(s => s.file === file);
const source = (world, file) => fs.readFileSync(path.join(world.game, file), 'utf8');
const lineOf = (src, text) => src.split('\n').findIndex(l => l.includes(text)) + 1;
const shares = m => [m.game, ...m.folders, ...m.scripts].map(t => [t.name || t.file || 'the game', t.share]);

Given('a made-up game with a hold and a bridge', function () {
  this.game = GAME; this.records = path.join(scratch(this), 'records');
});
When('its only test stows a sealed crate in the hold and weighs it', function () { play(this, 'stow', 'unit'); measure(this); });

Then("the hold's share is more than half of its code and less than all of it", function () {
  const hold = folder(this.m, 'hold');
  assert.ok(hold.share > 50 && hold.share < 100, `the hold's share is ${hold.share}%`);
});
Then("the bridge's share is 0%, because no test loaded it", function () { assert.equal(folder(this.m, 'bridge').share, 0); });
Then("the game's share is all the code that ran over all the code there is", function () {
  // the code there is, counted another way: the made-up game has only line comments
  const code = f => source(this, f).replace(/\/\/.*$/gm, '').replace(/\s/g, '').length;
  for (const s of this.m.scripts) assert.equal(s.code, code(s.file), `${s.file}: its code, in characters`);
  const sum = k => this.m.scripts.reduce((a, s) => a + s[k], 0);
  assert.equal(this.m.game.code, sum('code'));
  assert.equal(this.m.game.share, 100 * sum('ran') / sum('code'));
  assert.ok(this.m.game.share > folder(this.m, 'bridge').share && this.m.game.share < folder(this.m, 'hold').share);
});

Then(/^the report names "(\w+)" in (js\/\S+) as never run, with its line$/, function (name, file) {
  const line = lineOf(source(this, file), `function ${name}(`);
  assert.deepEqual(script(this.m, file).never, [{ name, line }]);
  assert.ok(coverage.text(this.m).includes(`${file}  ${Math.round(script(this.m, file).share)}%\n    never ran: ${name} (line ${line})\n`), coverage.text(this.m));
});
Then('it does not name {string} or {string}, which ran', function (a, b) {
  const named = this.m.scripts.flatMap(s => s.never.map(f => f.name));
  assert.ok(!named.includes(a) && !named.includes(b), `named as never run: ${named}`);
});
Then(/^(js\/\S+) is short of 100%, because weighing a loose crate never ran$/, function (file) {
  const s = script(this.m, file), loose = lineOf(source(this, file), '* 1.1');
  assert.ok(s.share > 50 && s.share < 100, `${file}: ${s.share}%`);
  assert.deepEqual(s.never, [], 'weigh itself ran');
  assert.deepEqual(s.lines, [[loose, loose]], 'the line of the loose crate is the one not run');
});

When('a long comment is added to a function no test ran', function () {
  play(this, 'stow', 'unit'); this.before = measure(this);
  // a copy of the game whose jettison() carries a long comment and blank lines
  const copy = path.join(scratch(this), 'game');
  for (const f of ['index.html', ...this.m.scripts.map(s => s.file)]) {
    fs.mkdirSync(path.dirname(path.join(copy, f)), { recursive: true }); fs.copyFileSync(path.join(GAME, f), path.join(copy, f));
  }
  const file = path.join(copy, 'js', 'hold', 'crates.js'), src = fs.readFileSync(file, 'utf8');
  const padded = src.replace('  return HOLD.pop();', `  // ${'Thrown overboard to outrun a patrol. '.repeat(12)}\n\n\n  /* and nobody\n     tests it */\n  return HOLD.pop();`);
  assert.notEqual(padded, src); fs.writeFileSync(file, padded);
  this.game = copy; this.records = path.join(scratch(this), 'records-again');
  play(this, 'stow', 'unit'); measure(this);
});
Then('every share stays the same', function () { assert.deepEqual(shares(this.m), shares(this.before)); });

When('its unit test stows a crate and its story steers the bridge', function () { play(this, 'stow', 'unit'); play(this, 'steer', 'stories'); measure(this); });
Then("the report gives each folder's share for the unit tests alone, the stories alone, and all the tests together", function () {
  assert.deepEqual(this.m.stages, ['unit', 'stories']);
  const rows = coverage.table(this.m).split('\n').map(l => l.trim().split(/ {2,}/));
  assert.deepEqual(rows[0], ['Folder', 'All tests', 'Unit tests alone', 'Stories alone', 'Functions never run']);
  assert.deepEqual(rows.slice(1).map(r => r[0]), ['hold', 'bridge', 'The game']);
  for (const f of this.m.folders) assert.ok(f.share >= f.by.unit && f.share >= f.by.stories && f.share <= f.by.unit + f.by.stories, `${f.name}: together ${f.share}%, alone ${f.by.unit}% and ${f.by.stories}%`);
  // the story loaded the hold without playing it, so the unit test alone ran more of it
  const hold = folder(this.m, 'hold'); assert.ok(hold.by.stories > 0 && hold.by.stories < hold.by.unit && hold.share === hold.by.unit);
});
Then("the bridge's share is 0% for the unit tests alone and more than 0% for all the tests together", function () {
  const bridge = folder(this.m, 'bridge');
  assert.equal(bridge.by.unit, 0); assert.ok(bridge.share > 0 && bridge.share === bridge.by.stories);
});

Given('a run of the tests whose output is not a terminal, asked for coverage', function () {
  // started as a story of a measuring run starts it: with that run's record folder in its environment
  // (a worker of the stories names its record in LIGHTLAG_RECORD, the unit tests' in NODE_V8_COVERAGE)
  this.stray = path.join(scratch(this), 'stray'); this.strayRecord = path.join(scratch(this), 'stray-record');
  run(this, ['--coverage', '--story', ONE], { env: { NODE_V8_COVERAGE: this.stray, LIGHTLAG_RECORD: this.strayRecord }, through: ['LIGHTLAG_RECORD'] });
  assert.equal(this.code, 0, this.out);
});
Then("the output has one more line: {string}, the share of the game's code that ran, each folder's share in the order the page loads them, and how many functions never ran", function (label) {
  assert.deepEqual(this.lines.map(l => l.match(/^\w+/)[0]), ['Syntax', 'Unit', 'Stories', label, 'ALL'], this.out);
  const m = this.lines[3].match(/^Coverage of this narrowed run: ([\d.]+)% of the game's code ran \((.+)\); (\d+) functions never ran \(every script: (.+)\)$/);
  assert.ok(m, this.lines[3]);
  assert.deepEqual(m[2].split(', ').map(f => f.replace(/ \d+$/, '')), [...FOLDERS, 'main.js']);
  this.said = { share: m[1], never: +m[3], file: m[4] };
});
Then(/^tests\/out\/coverage\.txt lists every script of the game with its share and its functions that never ran$/, function () {
  assert.equal(this.said.file, path.join(this.scratch, 'coverage.txt'));
  const txt = fs.readFileSync(this.said.file, 'utf8');
  assert.deepEqual(txt.match(/^js\/\S+(?=  \d+%$)/gm), SCRIPTS);
  assert.equal((txt.match(/^ {4}never ran: /gm) || []).length > 0, true);
  assert.equal(txt.match(/ \(line \d+\)/g).length, this.said.never, 'every function that never ran is named');
});
Then(/^tests\/out\/coverage\.json holds the same numbers for other tools$/, function () {
  const j = JSON.parse(fs.readFileSync(path.join(this.scratch, 'coverage.json'), 'utf8'));
  assert.equal(j.narrowed, true); assert.deepEqual(j.stages, ['unit', 'stories']);
  assert.equal(j.game.share.toFixed(1), this.said.share); assert.equal(j.game.never, this.said.never);
  assert.deepEqual(j.folders.map(f => f.name), [...FOLDERS, 'main.js']);
  assert.deepEqual(j.scripts.map(s => s.file), SCRIPTS);
});
Then('the test runs that the stories start themselves are left out of the measure', function () {
  for (const stray of [this.stray, this.strayRecord]) assert.ok(!fs.existsSync(stray) || !fs.readdirSync(stray).length, `the run wrote into ${path.basename(stray)}, the record of the run that started it`);
  assert.ok(!fs.existsSync(path.join(this.scratch, 'coverage-raw')), "the run's own record is cleared away once it is reported");
});

Given('the coverage of the made-up game, reported in a terminal', function () {
  this.game = GAME; this.records = path.join(scratch(this), 'records');
  play(this, 'stow', 'unit'); play(this, 'steer', 'stories'); measure(this); reported(this, false);
});
Then('each folder has a row: its share for all the tests, its share for the unit tests alone, and its functions that never ran', function () {
  const rows = this.out.split('\n').map(l => l.trim().split(/ {2,}/)), whole = n => `${Math.round(n)}%`;
  assert.deepEqual(rows[0], ['Folder', 'All tests', 'Unit tests alone', 'Stories alone', 'Functions never run'], this.out);
  this.m.folders.forEach((f, i) => assert.deepEqual(rows[i + 1], [f.name, whole(f.share), whole(f.by.unit), whole(f.by.stories), String(f.never)]));
  assert.deepEqual(rows[3], ['The game', `${this.m.game.share.toFixed(1)}%`, `${this.m.game.by.unit.toFixed(1)}%`, `${this.m.game.by.stories.toFixed(1)}%`, '2']);
  assert.match(this.out, /coverage\.txt\n$/);
});

// Which stages a run would have, by the runner's own account.
function plan(flags) {
  const env = { ...process.env }; delete env.UNIT_TESTS;
  const r = start('./run-tests.sh', [...flags.split(' ').filter(Boolean), '--plan'], { cwd: ROOT, env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const m = r.stdout.match(/^Stages: (.+)\n$/); assert.ok(m, r.stdout);
  return m[1].split(', ');
}
const measures = stages => stages.some(s => s.startsWith('coverage'));
Then('a full run has a coverage stage', function () {
  const stages = plan('');
  assert.equal(stages.at(-1), 'coverage'); assert.ok(stages.some(s => s.startsWith('screens')), `a full run: ${stages}`);
});
Then('a {string} run has none', function (flags) { assert.ok(!measures(plan(flags)), `${flags}: ${plan(flags)}`); });
Then('a {string} run has one', function (flags) { assert.equal(plan(flags).at(-1), 'coverage'); });
Then('a {string} run has one, marked as narrowed, because its shares cover only those stories', function (flags) {
  assert.equal(plan(flags).at(-1), 'coverage (narrowed)');
});
Then('a {string} run has none, because photographs in a browser are not measured', function (flags) {
  assert.ok(!measures(plan(flags)), `${flags}: ${plan(flags)}`); assert.ok(!measures(plan(`${flags} --coverage`)), 'even when asked');
});

Given('a made-up game whose tests ran next to nothing', function () {
  this.game = GAME; this.records = path.join(scratch(this), 'records'); play(this, 'idle', 'unit');
});
When('its coverage is reported', function () { reported(this, true); });
Then('the report says how little ran', function () {
  // nothing of the hold was even loaded, and none of the game's five functions was called
  const m = this.out.match(/^Coverage: ([\d.]+)% of the game's code ran \(hold 0, bridge \d+\); 5 functions never ran /);
  assert.ok(m && +m[1] > 0 && +m[1] < 25, this.out);
});
Then('the stage still passes', function () { assert.equal(this.code, 0, this.out); });
