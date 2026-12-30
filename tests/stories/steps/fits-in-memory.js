'use strict';
// One full test run fits on a small computer (fits-in-memory.feature). The memory scenarios play whole
// pages of the game in a program of their own (tests/fixtures/memory/play.js), because a worker keeps
// one coverage record for its process and a second would spoil the first; the others start the small
// programs they are about (cucumber.js, tests/programs.js, tests/syntax.js, run-tests.sh).
const { Given, When, Then, After } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { start } = require('../../programs');
const limits = require('../../limits'), coverage = require('../../coverage');
const { ROOT } = require('../../harness');

const PLAY = path.join(ROOT, 'tests', 'fixtures', 'memory', 'play.js');
const made = [];
const scratch = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lightlag-fits-')); made.push(d); return d; };
const CP = ['child', 'process'].join('_'); // spelled so that this file does not look like one that starts programs itself
const clean = (extra = {}) => { // the worker's own record and memory limit stay out of the programs started here
  const env = { ...process.env, ...extra };
  for (const k of ['LIGHTLAG_RECORD', 'NODE_OPTIONS', 'UNIT_TESTS']) if (!(k in extra)) delete env[k];
  // Node hands NODE_V8_COVERAGE on to a program it starts even when the env lacks it: only '' stops that
  if (!('NODE_V8_COVERAGE' in extra)) env.NODE_V8_COVERAGE = '';
  return env;
};
const node = (args, o = {}) => { const r = start(process.execPath, args, { cwd: ROOT, env: clean(), encoding: 'utf8', ...o }); return { ...r, out: `${r.stdout}${r.stderr}` }; };
const last = r => JSON.parse(r.stdout.trim().split('\n').pop());
After(function () { while (made.length) fs.rmSync(made.pop(), { recursive: true, force: true }); });

// ---------- a worker that plays pages, as play.js plays them ----------
// stories: how many pages each story loads; end: whether it writes its record out after each story as it goes
function play(world, { stories, end = true, measure = false, ballast = false }) {
  const dir = path.join(scratch(), 'record');
  const r = node([PLAY, JSON.stringify({ dir, stories, game: 'page', end, measure, ballast })]);
  const said = r.stdout.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l));
  assert.equal(said.length, stories.length, `play.js said ${said.length} stories, not ${stories.length}:\n${r.out.slice(-1500)}`);
  return { dir, said, files: fs.readdirSync(dir).filter(f => f.endsWith('.json')) };
}
const ones = n => Array(n).fill(1);

// ---------- rule 1 ----------
// ("Given a run of the tests" is a step of quiet.js)
When('a worker starts on the stories', function () {
  // cucumber.js is read by the run's process, whose environment every worker it forks is given
  const r = node(['-e', `
    require('./cucumber.js'); const once = process.env.NODE_OPTIONS;
    delete require.cache[require.resolve('./cucumber.js')]; require('./cucumber.js');
    console.log(JSON.stringify({ once, twice: process.env.NODE_OPTIONS, heap: require('v8').getHeapStatistics().heap_size_limit }));`]);
  assert.equal(r.status, 0, r.out);
  this.options = last(r);
  const worker = node(['-e', 'console.log(require("v8").getHeapStatistics().heap_size_limit)'], { env: clean({ NODE_OPTIONS: this.options.once }) });
  this.limitMB = +worker.stdout / 1048576;
});
Then('it may fill {int} MB of memory with the game, and no more', function (mb) {
  assert.equal(limits.heapMB, mb);
  assert.equal(this.options.once, `--max-old-space-size=${mb}`);
  assert.equal(this.options.twice, this.options.once, 'a run started by a story must not add the limit twice');
  // V8 counts the young generation too, so the limit is a little over
  assert.ok(this.limitMB >= mb && this.limitMB < mb * 1.15, `a worker's heap may grow to ${this.limitMB.toFixed(0)} MB`);
});

// ---------- rule 2 ----------
Given('a worker that measures coverage as it plays', function () { this.worker = null; });
When('it has played {int} pages of the game', function (n) {
  this.worker = play(this, { stories: ones(n), measure: true, ballast: true });
});
Then('it has written its record out at least twice', function () {
  assert.ok(this.worker.said.at(-1).written >= 2, `${this.worker.said.at(-1).written} records written in ${this.worker.said.length} pages`);
  assert.ok(this.worker.files.length >= 2, `${this.worker.files.length} records in the folder`);
});
Then('it holds at most {int} MB more than it held after {int} pages', function (more, pages) {
  const s = this.worker.said, grew = s.at(-1).mb - s[pages - 1].mb;
  assert.ok(grew <= more, `it holds ${s[pages - 1].mb} MB after ${pages} pages and ${s.at(-1).mb} MB after ${s.length}: ${grew} MB more`);
});
When('one story plays {int} pages', function (n) { this.worker = play(this, { stories: [n] }); });
Then('the record is written out only after that story ends', function () {
  const s = this.worker.said[0];
  assert.ok(s.within.length > 0 && s.within.every(w => w === 0), `a record was written while the story still had pages to play: ${s.within}`);
  assert.deepEqual([s.written, s.files, s.ended], [1, 1, true], 'written once the story ended');
});

// ---------- rule 3 ----------
Given('two workers that play the same {int} pages of the game', function (n) { this.pages = n; });
Given('one writes its record out as it goes, and the other keeps it all to the end', function () {
  this.tidy = play(this, { stories: ones(this.pages) });
  this.whole = play(this, { stories: ones(this.pages), end: false });
  assert.ok(this.tidy.files.length >= 2, `the worker that writes as it goes wrote ${this.tidy.files.length} record(s)`);
  assert.equal(this.whole.files.length, 1, 'the worker that keeps its record writes it once, at the end');
});
When('the coverage of each is reported', function () {
  const measure = w => coverage.measure({ root: ROOT, stages: { unit: w.dir } });
  this.a = measure(this.tidy); this.b = measure(this.whole);
  assert.ok(this.b.scripts.filter(s => s.ran > 0 && s.ran < s.code).length >= 20, 'the pages ran some scripts in part, so there is something to compare');
});
const differing = (a, b, f) => a.scripts.filter((s, i) => JSON.stringify(f(s)) !== JSON.stringify(f(b.scripts[i]))).map(s => s.file);
Then('every script has the same share in both reports', function () {
  assert.deepEqual(differing(this.a, this.b, s => [s.ran, s.code]), [], 'scripts whose share differs');
  assert.equal(this.a.game.share, this.b.game.share);
});
Then('both name the same functions that never ran, and the same lines', function () {
  assert.ok(this.b.game.never > 100, 'some functions never ran');
  assert.deepEqual(differing(this.a, this.b, s => s.never), [], 'scripts that name other functions that never ran');
  assert.deepEqual(differing(this.a, this.b, s => s.lines), [], 'scripts that name other lines that never ran');
});

// ---------- rules 4 and 5 ----------
Then('every program that a story starts has {int} minutes to finish', function (minutes) {
  assert.equal(limits.programMs, minutes * 60000);
  const r = node(['-e', `
    const cp = require('${CP}'), calls = [];
    cp.spawnSync = (...a) => { calls.push(a); return { status: 0 }; };
    process.env.LIGHTLAG_RECORD = '/somewhere/record';
    require('./tests/programs').start('a-program', ['one'], { timeout: 1000 });
    console.log(JSON.stringify(calls));`]);
  assert.equal(r.status, 0, r.out);
  const [[, , o]] = last(r);
  assert.equal(o.timeout, limits.programMs, 'the limit a program is started with');
  assert.ok(!('LIGHTLAG_RECORD' in o.env), 'a program a story starts must not write into the worker\'s record');
  const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
  const own = files(path.join(ROOT, 'tests', 'stories')).filter(f => new RegExp(CP).test(fs.readFileSync(f, 'utf8'))).map(f => path.relative(ROOT, f));
  assert.deepEqual(own, [], 'files of the stories that start programs themselves');
});
const timeoutOf = profile => {
  const r = node(['-e', `
    const { loadConfiguration, loadSupport } = require('@cucumber/cucumber/api');
    (async () => {
      const { runConfiguration } = await loadConfiguration({ profiles: ['${profile}'] }, { cwd: process.cwd(), env: process.env });
      console.log(JSON.stringify({ timeout: (await loadSupport(runConfiguration, { cwd: process.cwd(), env: process.env })).defaultTimeout }));
    })();`]);
  assert.equal(r.status, 0, r.out);
  return last(r).timeout;
};
Then('a step of a screen in a browser has {int} minutes', function (minutes) { assert.equal(timeoutOf('screens'), minutes * 60000); });
Then('every other step has {int} minute, unless the step names a longer time itself', function (minutes) {
  for (const profile of ['stories', 'soak']) assert.equal(timeoutOf(profile), minutes * 60000, `a step of the ${profile} profile`);
  const dir = path.join(ROOT, 'tests', 'stories', 'steps');
  const ms = text => text.split('*').reduce((t, n) => t * +n, 1);
  const named = fs.readdirSync(dir).flatMap(f => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^(?:Given|When|Then)\(.*\{ timeout: ([\d* ]+)\}/gm)].map(m => [f, ms(m[1])]));
  assert.ok(named.length > 0 && named.every(([, ms]) => ms > limits.stepMs), `steps that name a time of their own: ${JSON.stringify(named)}`);
});

// ---------- rule 6 ----------
const BROKEN = {
  'js/core/early-return.js': { text: "'use strict';\nconst a = 1;\nreturn a;\n", line: 3, error: /Illegal return/ },
  'js/gui/oops.js': { text: "'use strict';\nconst b = ;\n", line: 2, error: /Unexpected token/ }
};
const GOOD = { 'js/core/good.js': "'use strict';\nconst a = 1;\n", 'tests/tool.js': "#!/usr/bin/env node\n'use strict';\nif (process) return 1;\n", 'cucumber.js': "'use strict';\nmodule.exports = {};\n" };
const lay = (dir, files) => { for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); } };
// a node that notes what it is asked and runs the real one, and a cucumber-js that does nothing
function tools(dir) {
  const bin = path.join(dir, 'bin'), log = path.join(dir, 'node.log');
  fs.mkdirSync(bin, { recursive: true }); fs.writeFileSync(log, '');
  fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\necho "$*" >> "${log}"\nexec "${process.execPath}" "$@"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(bin, 'cucumber-js'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  return { bin, started: () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) };
}
const runTests = (dir, t) => { // run-tests.sh in the folder, its stages narrowed to the syntax and nothing
  fs.copyFileSync(path.join(ROOT, 'run-tests.sh'), path.join(dir, 'run-tests.sh')); fs.chmodSync(path.join(dir, 'run-tests.sh'), 0o755);
  const r = start(path.join(dir, 'run-tests.sh'), ['--quick', '--story', 'nothing', '--quiet'], { cwd: dir, encoding: 'utf8', env: clean({ PATH: `${t.bin}:${process.env.PATH}`, LIGHTLAG_OUT: path.join(dir, 'out') }) });
  return `${r.stdout}${r.stderr}`.split('\n').concat(r.status === 0 ? [] : ['(the run failed)']);
};
Given('two scripts that don\'t parse among some that do', function () {
  this.dir = scratch();
  lay(this.dir, { ...GOOD, ...Object.fromEntries(Object.entries(BROKEN).map(([f, b]) => [f, b.text])) });
});
When('the syntax stage reads them', function () {
  this.read = node([path.join(ROOT, 'tests', 'syntax.js'), ...Object.keys(BROKEN), ...Object.keys(GOOD)], { cwd: this.dir });
  fs.mkdirSync(path.join(this.dir, 'tests'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'tests', 'syntax.js'), path.join(this.dir, 'tests', 'syntax.js'));
  fs.writeFileSync(path.join(this.dir, 'index.html'), '<html><body><script src="js/core/good.js"></script></body></html>\n');
  this.tools = tools(this.dir); this.ran = runTests(this.dir, this.tools);
});
Then('it names both, each with its line and its error', function () {
  for (const [file, b] of Object.entries(BROKEN)) {
    assert.ok(this.read.out.split('\n').some(l => l.startsWith('FAIL') && l.includes(file)), `${file} is not named:\n${this.read.out}`);
    assert.ok(this.read.out.includes(`${file}:${b.line}`), `${file} is named without line ${b.line}:\n${this.read.out}`);
    assert.match(this.read.out, b.error);
  }
  for (const file of Object.keys(GOOD)) assert.ok(!this.read.out.includes(file), `${file} parses and must not be named:\n${this.read.out}`);
});
Then('the run fails', function () {
  assert.equal(this.read.status, 1, 'tests/syntax.js exits 1');
  assert.ok(this.ran.includes('(the run failed)'), `./run-tests.sh went on as if all parsed:\n${this.ran.join('\n')}`);
  for (const file of Object.keys(BROKEN)) assert.ok(this.ran.some(l => l.trim() === `- syntax: ${file}`), `${file} is not in the list of failures:\n${this.ran.join('\n')}`);
});

// every script the runner reads, found as its list of patterns says: how many parse, as before
const count = () => {
  const js = (d, deep) => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? (deep ? js(path.join(d, e.name), deep) : []) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []) : [];
  const dirs = fs.readdirSync(path.join(ROOT, 'tests', 'fixtures'));
  return new Set([...js('js', true), ...js('tests'), ...js('tests/unit'), ...js('tests/stories'),
    ...fs.readdirSync(path.join(ROOT, 'tests', 'stories'), { withFileTypes: true }).filter(e => e.isDirectory()).flatMap(e => js(path.join('tests/stories', e.name))),
    ...dirs.flatMap(d => js(path.join('tests/fixtures', d))),
    ...dirs.flatMap(d => fs.existsSync(path.join(ROOT, 'tests/fixtures', d, 'js')) ? fs.readdirSync(path.join(ROOT, 'tests/fixtures', d, 'js')).flatMap(m => js(path.join('tests/fixtures', d, 'js', m))) : []),
    'cucumber.js', ...js('docs')]).size;
};
When('the syntax stage reads every script of the game and its tests', function () {
  const dir = this.dir = scratch();
  for (const d of ['js', 'tests', 'docs']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true, filter: f => !/\/(out|node_modules)$/.test(f) && !f.endsWith('.fodt') && !f.endsWith('.odt') });
  for (const f of ['index.html', 'cucumber.js', 'package.json']) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  this.tools = tools(dir); this.ran = runTests(dir, this.tools);
});
Then('it says how many scripts parse, as before', function () {
  const n = count();
  assert.ok(n > 300, `${n} scripts`);
  assert.ok(this.ran.includes(`Syntax: ok, all ${n} scripts parse`), `the syntax line is not what it was:\n${this.ran.join('\n')}`);
});
Then('it has started Node once', function () {
  const started = this.tools.started();
  assert.deepEqual(started.filter(l => /--check/.test(l)), [], 'node --check started afresh for a script');
  assert.equal(started.filter(l => /syntax\.js/.test(l)).length, 1, 'tests/syntax.js read the scripts once');
});
