'use strict';
// One full test run fits on a small computer (tests/stories/fits-in-memory.feature), rule by rule.
// The rules are about the test system and not about the game, so nothing here loads a page:
// rules 2 and 3 play a bare part of the game through tests/fixtures/memory/play.js, in a process
// of its own (a second record in one process would spoil the first), and the others start the
// small programs they test.
//
// The programs that play start now, as this file loads, all at once, and each test waits for its
// own, so the whole file takes as long as the slowest of them.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const { execFile } = require('child_process');

const ROOT = path.join(__dirname, '..', '..');
const PLAY = path.join(ROOT, 'tests', 'fixtures', 'memory', 'play.js');
const SYNTAX = path.join(ROOT, 'tests', 'syntax.js');
// This file runs with NODE_V8_COVERAGE set, and the stories' workers with LIGHTLAG_RECORD: the
// programs started here must have neither, nor the memory limit that cucumber.js gives a run.
const clean = (extra = {}) => {
  const env = { ...process.env, ...extra };
  for (const k of ['LIGHTLAG_RECORD', 'NODE_OPTIONS']) if (!(k in extra)) delete env[k];
  // Node hands NODE_V8_COVERAGE on to a program it starts even when the env lacks it: only '' stops that
  if (!('NODE_V8_COVERAGE' in extra)) env.NODE_V8_COVERAGE = '';
  return env;
};
const made = [];
const scratch = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lightlag-memory-')); made.push(d); return d; };
process.on('exit', () => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });
// runs a program and answers what it said, whether it succeeded or not
const run = (file, args, opts = {}) => new Promise(resolve =>
  execFile(file, args, { cwd: ROOT, env: clean(), encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 26, ...opts },
    (error, stdout, stderr) => resolve({ status: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout, stderr, out: stdout + stderr })));

// a program started through run()/clean() must not have the coverage variable this process has
test('A program started by this file does not have NODE_V8_COVERAGE, though the test\'s own process has it', async () => {
  const had = Object.prototype.hasOwnProperty.call(process.env, 'NODE_V8_COVERAGE'), was = process.env.NODE_V8_COVERAGE;
  process.env.NODE_V8_COVERAGE = scratch();
  try {
    const r = await run(process.execPath, ['-e', 'console.log(JSON.stringify(process.env.NODE_V8_COVERAGE || ""))']);
    assert.equal(r.stdout.trim(), '""', `the program saw NODE_V8_COVERAGE: ${r.out}`);
  } finally { if (had) process.env.NODE_V8_COVERAGE = was; else delete process.env.NODE_V8_COVERAGE; }
});

// ---------- a worker that plays, and what it says after each story ----------
// stories: how many games each story loads. end: whether it calls storyEnded() after each (a worker
// of a measuring run) or keeps its whole record to the end. game: a part of the game, as play.js says.
function worker({ stories, end = true, ballast = false, naive = false, light = false, measure = false, holdOne = false }) {
  const dir = path.join(scratch(), 'record'), game = light ? 'core' : 'galaxy';  // a game that plays nothing may be the smallest part
  const done = run(process.execPath, [PLAY, JSON.stringify({ dir, stories, game, end, ballast, naive, light, measure, holdOne })]).then(r => ({
    ...r, dir, said: r.stdout.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l)),
    files: fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort() : []
  }));
  return done;
}
const played = (w, n) => { assert.equal(w.said.length, n, `play.js said ${w.said.length} stories, not ${n}:\n${w.out.slice(-1500)}`); return w.said; };

// ---------- the runs that rules 2 and 3 are about, started now ----------
const ones = n => Array(n).fill(1);
const nine = worker({ stories: [9, 1], light: true });                       // 9 games write nothing; the 10th does
const again = worker({ stories: [10, 9, 1], light: true });                  // 10 games in one story write; counting starts again after it
const long = worker({ stories: [12], light: true });                         // one story of 12 games
const thirty = worker({ stories: ones(30), ballast: true, light: true, measure: true });    // 30 pages, each a heavy one
const recorded = worker({ stories: ones(20) });                 // 20 pages, the record written as it goes
const kept = worker({ stories: ones(20), end: false });         // the same 20, the record kept to the end
const holding = worker({ stories: ones(25), holdOne: true });   // one game kept across the restarts, and played in every story
const holdingAtEnd = worker({ stories: ones(12), holdOne: true }); // the same, and its last restart is not followed by a story's end
const naive = worker({ stories: ones(20), naive: true });       // the same 20, restarted without compiling anew

// ---------- rule 1: a worker's memory ----------
const options = (more = '') => run(process.execPath, ['-e', `
  const before = process.env.NODE_OPTIONS || '';
  require('./cucumber.js');
  const once = process.env.NODE_OPTIONS;
  delete require.cache[require.resolve('./cucumber.js')];
  require('./cucumber.js');
  console.log(JSON.stringify({ before, once, twice: process.env.NODE_OPTIONS }));`], { env: clean(more ? { NODE_OPTIONS: more } : {}) });

test('Each worker that plays the stories may fill 700 MB of memory with the game, and tidies up when it gets there, where Node let it reach about 2 GB', async () => {
  const limits = require('../limits');
  assert.equal(limits.heapMB, 700);
  // cucumber.js puts the limit where every worker it forks gets it, after what was there, once
  for (const had of ['', '--no-warnings']) {
    const r = await options(had), seen = JSON.parse(r.stdout.trim().split('\n').pop());
    assert.equal(seen.once, `${had ? had + ' ' : ''}--max-old-space-size=${limits.heapMB}`, 'the limit goes in NODE_OPTIONS after what it held');
    assert.equal(seen.twice, seen.once, 'a run that a story starts must not add the limit twice');
  }
  // and a process that has it really is held there: V8 counts the young generation too, so a little over
  const r = await run(process.execPath, ['-e', 'console.log(require("v8").getHeapStatistics().heap_size_limit)'], { env: clean({ NODE_OPTIONS: `--max-old-space-size=${limits.heapMB}` }) });
  const mb = +r.stdout / 1048576;
  assert.ok(mb >= limits.heapMB && mb < limits.heapMB * 1.15, `the heap may grow to ${mb.toFixed(0)} MB`);
});

// ---------- rule 2: the record is written, and forgotten, every 10 pages ----------
test('In a run that measures coverage, a worker that has played 10 pages or more since it last wrote its record writes the record out before its next story, and forgets it: 9 pages write nothing, and 10 write', async () => {
  assert.equal(require('../limits').pages, 10);
  const before = played(await nine, 2), at = played(await again, 3);
  assert.deepEqual(before.map(s => [s.games, s.written, s.files, s.ended]), [[9, 0, 0, false], [10, 1, 1, true]], 'after 9 games nothing is written, after 10 the record is');
  assert.deepEqual([at[0].games, at[0].written, at[0].files, at[0].ended], [10, 1, 1, true], '10 games in one story');
  // what is written is a record in V8's format, of the game's own scripts
  const w = await again, record = JSON.parse(fs.readFileSync(path.join(w.dir, w.files[0]), 'utf8'));
  assert.ok(Array.isArray(record.result) && record.result.length >= 5, 'a record with the game\'s scripts in it');
  assert.ok(record.result.every(s => s.url.startsWith('js/')), 'only the game\'s own scripts');
});

test('In a run that measures coverage, a worker that has played 10 pages or more since it last wrote its record writes the record out before its next story, and forgets it: it counts again from the write', async () => {
  const s = played(await again, 3);
  assert.deepEqual(s.map(x => [x.games, x.written, x.files, x.ended]), [[10, 1, 1, true], [19, 1, 1, false], [20, 2, 2, true]],
    'after 10 games a write, then 9 more games write nothing, and the 10th since the write does');
});

test('In a run that measures coverage, a worker that has played 10 pages or more since it last wrote its record writes the record out before its next story, and forgets it: a page is never cut off halfway through its story', async () => {
  const w = await long, s = played(w, 1);
  assert.equal(s[0].within.length, 12);
  assert.ok(s[0].within.every(n => n === 0), `a record was written while the story still had pages to play: ${s[0].within}`);
  assert.deepEqual([s[0].games, s[0].written, s[0].files, s[0].ended], [12, 1, 1, true], 'written once the story ended');
});

test('In a run that measures coverage, a worker that has played 10 pages or more since it last wrote its record writes the record out before its next story, and forgets it: after 30 pages it has written at least twice', async () => {
  const s = played(await thirty, 30);
  assert.ok(s[29].written >= 2, `${s[29].written} records written in 30 pages`);
  assert.equal((await thirty).files.length >= 2, true);
});

test('In a run that measures coverage, a worker that has played 10 pages or more since it last wrote its record writes the record out before its next story, and forgets it: it holds at most 60 MB more after 30 pages than after 10', async () => {
  const s = played(await thirty, 30), grew = s[29].mb - s[9].mb;
  assert.ok(grew <= 60, `it holds ${s[9].mb} MB after 10 pages and ${s[29].mb} MB after 30, ${grew} MB more`);
});

// ---------- rule 3: coverage says what it always said ----------
// Every share, function and line comes from the records alone, measured as run-tests.sh measures them.
const measure = dir => require('../coverage').measure({ root: ROOT, stages: { unit: dir } });
const same = (a, b, f) => a.scripts.filter((s, i) => JSON.stringify(f(s)) !== JSON.stringify(f(b.scripts[i]))).map(s => s.file);
const enough = (a, b, c) => {
  // the comparison needs something to compare: the record was let go and restarted, some scripts ran in part
  // and some functions never ran, and the 20 games did not all reach the same code
  assert.ok(a.files.length >= 2, `the worker that tidies up wrote ${a.files.length} records, not 2 or more`);
  assert.equal(b.files.length, 1, 'the worker that keeps its record writes it once, at the end');
  assert.equal(c.files.length >= 2, true, 'the control restarts as often');
  played(a, 20); played(b, 20); played(c, 20);
};

test('Every share, and every function and line that never ran, is the same as if each worker had kept its whole record to the end: every script has the same share', async () => {
  const [a, b, c] = await Promise.all([recorded, kept, naive]);
  enough(a, b, c);
  const x = measure(a.dir), y = measure(b.dir), z = measure(c.dir);
  assert.ok(x.scripts.filter(s => s.ran > 0 && s.ran < s.code).length >= 20, 'the games ran some scripts in part');
  assert.deepEqual(same(x, y, s => [s.ran, s.code]), [], 'scripts whose share is not what a record kept whole gives');
  assert.equal(x.game.share, y.game.share);
  // the check can fail: restarting the record without compiling the scripts anew, as a first try at this did,
  // counts functions that never ran as run, and then the shares differ
  assert.ok(same(z, y, s => [s.ran, s.code]).length > 0 && z.game.share !== y.game.share, 'a record restarted over scripts compiled before it shows nothing wrong: the comparison cannot fail');
});

test('Every share, and every function and line that never ran, is the same as if each worker had kept its whole record to the end: both name the same functions that never ran, and the same lines', async () => {
  const [a, b, c] = await Promise.all([recorded, kept, naive]);
  enough(a, b, c);
  const x = measure(a.dir), y = measure(b.dir), z = measure(c.dir);
  assert.ok(y.scripts.filter(s => s.never.length).length >= 20 && y.game.never > 100, 'some functions never ran in the 20 games');
  assert.deepEqual(same(x, y, s => s.never), [], 'scripts that name other functions that never ran');
  assert.deepEqual(same(x, y, s => s.lines), [], 'scripts that name other lines that never ran');
  assert.ok(same(z, y, s => s.lines).length > 0, 'a record restarted over scripts compiled before it names the same lines: the comparison cannot fail');
});

// ---------- rule 4: a program a story starts has 3 minutes ----------
test('A test run, or any other program, that a story starts has 3 minutes to finish, where it had 50 seconds or less', async () => {
  const limits = require('../limits');
  assert.equal(limits.programMs, 180000);
  // tests/programs.js: stand in for spawnSync, and see what it is given
  const r = await run(process.execPath, ['-e', `
    const cp = require('child_process'), calls = [];
    cp.spawnSync = (...a) => { calls.push(a); return { status: 0, stdout: 'ok', stderr: '' }; };
    process.env.LIGHTLAG_RECORD = '/somewhere/record';
    const { start } = require('./tests/programs');
    const a = start('a-program', ['one', 'two'], { cwd: '/tmp', env: { ...process.env, KEPT: 'yes', LIGHTLAG_RECORD: '/another/record' }, encoding: 'utf8' });
    const b = start('b-program', ['three']);
    console.log(JSON.stringify({ calls, a, b }));`]);
  assert.equal(r.status, 0, r.out);
  const { calls, a } = JSON.parse(r.stdout.trim().split('\n').pop());
  assert.equal(calls.length, 2, 'each start() is one spawnSync');
  assert.deepEqual(calls.map(c => [c[0], c[1]]), [['a-program', ['one', 'two']], ['b-program', ['three']]]);
  for (const [, , o] of calls) {
    assert.equal(o.timeout, limits.programMs, 'the program\'s own limit');
    assert.ok(!o.env || !('LIGHTLAG_RECORD' in o.env) && !o.env.NODE_V8_COVERAGE, 'a program a story starts must not keep the worker\'s coverage record');
  }
  assert.ok(calls[1][2].env && !('LIGHTLAG_RECORD' in calls[1][2].env), 'with no environment given, the worker\'s own less LIGHTLAG_RECORD');
  assert.equal(calls[0][2].cwd, '/tmp');
  assert.equal(calls[0][2].env.KEPT, 'yes');
  assert.equal(calls[0][2].encoding, 'utf8');
  assert.equal(a.status, 0, 'start() gives back what spawnSync gave');
  // and no story starts a program any other way
  const steps = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? steps(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
  const stories = steps(path.join(ROOT, 'tests', 'stories')), rel = f => path.relative(ROOT, f);
  assert.deepEqual(stories.filter(f => /child_process/.test(fs.readFileSync(f, 'utf8'))).map(rel), [], 'files of the stories that start programs themselves');
  const starters = ['quiet', 'coverage', 'rule-tests', 'browsers', 'packages', 'baselines'].map(n => path.join(ROOT, 'tests', 'stories', 'steps', `${n}.js`));
  assert.deepEqual(starters.filter(f => !/require\(['"]\.\.\/\.\.\/programs['"]\)/.test(fs.readFileSync(f, 'utf8'))).map(rel), [], 'steps that do not start their programs through tests/programs.js');
});

// ---------- rule 5: a step of a screen has 3 minutes ----------
// In a process of its own for each profile: the support library is the running one, and a second
// profile would reset it.
const timeoutOf = profile => run(process.execPath, ['-e', `
  const { loadConfiguration, loadSupport } = require('@cucumber/cucumber/api');
  (async () => {
    const { runConfiguration } = await loadConfiguration({ profiles: ['${profile}'] }, { cwd: process.cwd(), env: process.env });
    const support = await loadSupport(runConfiguration, { cwd: process.cwd(), env: process.env });
    console.log(JSON.stringify({ timeout: support.defaultTimeout }));
  })();`]);
const stepsOf = ['stories', 'soak', 'screens'].map(timeoutOf);

test('A step of a screen photographed in a browser has 3 minutes, where it had 1. Every other step still has 1, so a story that hangs is still soon found', async () => {
  const limits = require('../limits');
  assert.equal(limits.screenStepMs, 180000);
  assert.equal(limits.stepMs, 60000);
  const [stories, soak, screens] = (await Promise.all(stepsOf)).map(r => { assert.equal(r.status, 0, r.out); return JSON.parse(r.stdout.trim().split('\n').pop()).timeout; });
  assert.equal(screens, limits.screenStepMs, 'a step of the screens profile');
  assert.equal(stories, limits.stepMs, 'a step of the stories profile');
  assert.equal(soak, limits.stepMs, 'a step of the long haul');
});

// ---------- rule 6: the syntax stage ----------
const BROKEN = {
  'js/core/early-return.js': { text: "'use strict';\nconst a = 1;\nreturn a;\n", line: 3, error: /Illegal return/ },  // legal in a Node file, which is a function body
  'js/gui/oops.js': { text: "'use strict';\nconst b = ;\n", line: 2, error: /Unexpected token/ }
};
const GOOD = {
  'js/core/good.js': "'use strict';\nconst a = 1;\n",
  'tests/tool.js': "#!/usr/bin/env node\n'use strict';\nconst a = 1;\nif (a) return a;\n",  // a Node file: a return at the top is fine
  'tests/unit/u.test.js': "'use strict';\nmodule.exports = 1;\n",
  'tests/stories/s.js': "'use strict';\nmodule.exports = 1;\n",
  'tests/stories/steps/st.js': "'use strict';\nmodule.exports = 1;\n",
  'tests/fixtures/f/p.js': "'use strict';\nmodule.exports = 1;\n",
  'tests/fixtures/f/js/m/q.js': "'use strict';\nconst c = 1;\n",
  'cucumber.js': "'use strict';\nmodule.exports = {};\n",
  'docs/d.js': "'use strict';\nmodule.exports = 1;\n"
};
const lay = (dir, files) => { for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); } };
// a `node` that notes what it is asked and runs the real one
const withNode = dir => {
  const bin = path.join(dir, 'bin'), log = path.join(dir, 'node.log');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\necho "$*" >> "${log}"\nexec "${process.execPath}" "$@"\n`, { mode: 0o755 });
  fs.writeFileSync(log, '');
  return { bin, log, started: () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) };
};
const named = (out, file) => out.split('\n').some(l => l.includes('FAIL') && l.includes(file));

const syntaxDir = scratch();
lay(syntaxDir, { ...GOOD, ...Object.fromEntries(Object.entries(BROKEN).map(([f, b]) => [f, b.text])) });
const bothBroken = run(process.execPath, [SYNTAX, ...Object.keys(BROKEN), ...Object.keys(GOOD)], { cwd: syntaxDir });
// a name that is not there stops nothing: it is named, and the scripts after it are still read. A Node file whose error
// is in its first line holds the wrapper's text there, and a stack's own frames are this program's, not the script's.
const MISSING = 'js/core/not-there.js', FIRST = 'tests/first-line.js';
lay(syntaxDir, { [FIRST]: 'const = 1;\n' });
const rough = run(process.execPath, [SYNTAX, MISSING, FIRST, ...Object.keys(BROKEN)], { cwd: syntaxDir });
const allGood = run(process.execPath, [SYNTAX, ...Object.keys(GOOD)], { cwd: syntaxDir });

test('The syntax stage reads every script in one go, instead of starting Node afresh for each, and still names every script that doesn\'t parse, with its line and its error', async () => {
  const r = await bothBroken;
  for (const [file, b] of Object.entries(BROKEN)) {
    assert.ok(named(r.out, file), `${file} is not named by a FAIL line:\n${r.out}`);
    assert.ok(r.out.includes(`${file}:${b.line}`), `${file} is named without its line (${b.line}):\n${r.out}`);
    assert.match(r.out, b.error, `${file} is named without its error`);
  }
  for (const file of Object.keys(GOOD)) assert.ok(!r.out.includes(file), `${file} parses and must not be named:\n${r.out}`);
  assert.equal(r.status, 1, 'it exits 1 when a script does not parse');
  const ok = await allGood;
  assert.deepEqual([ok.status, ok.out], [0, ''], 'it says nothing and exits 0 when all parse');
});

test('The syntax stage names a script it cannot read, and goes on with the others, and prints errors without its own frames or the wrapper', async () => {
  const r = await rough;
  assert.equal(r.status, 1);
  assert.ok(named(r.out, MISSING) && /ENOENT/.test(r.out), `a script that is not there is not named:\n${r.out}`);
  for (const [file, b] of Object.entries(BROKEN)) assert.ok(r.out.includes(`${file}:${b.line}`), `${file} comes after the missing one and is not named:\n${r.out}`);
  assert.ok(r.out.includes(`${FIRST}:1\nconst = 1;\n`), `the quoted line of a first-line error carries the wrapper's text:\n${r.out}`);
  assert.ok(!/^\s+at /m.test(r.out) && !r.out.includes('function (exports'), `the error shows this program's frames or the wrapper:\n${r.out}`);
});

test('The syntax stage reads every script in one go, instead of starting Node afresh for each: it starts no Node of its own for the scripts of the game and its tests', async () => {
  const dir = scratch(), node = withNode(dir), files = [];
  const walk = (d, deep) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    if (e.isDirectory() && deep) walk(path.join(d, e.name), deep); else if (e.name.endsWith('.js') && !e.isDirectory()) files.push(path.join(d, e.name)); } };
  walk('js', true);
  for (const d of ['tests', 'tests/unit', 'tests/stories', 'docs']) walk(d, false);
  for (const d of ['tests/stories/steps', 'tests/stories/support', 'tests/fixtures/coverage', 'tests/fixtures/quiet', 'tests/fixtures/memory'].filter(d => fs.existsSync(path.join(ROOT, d)))) walk(d, false);
  for (const d of fs.readdirSync(path.join(ROOT, 'tests/fixtures'))) if (fs.existsSync(path.join(ROOT, 'tests/fixtures', d, 'js'))) walk(path.join('tests/fixtures', d, 'js'), true);
  files.push('cucumber.js');
  const wanted = [...new Set(files)];
  assert.ok(wanted.length > 300, `${wanted.length} scripts of the game and its tests`);
  const r = await run(process.execPath, [SYNTAX, ...wanted], { env: clean({ PATH: `${node.bin}:${process.env.PATH}` }) });
  assert.deepEqual([r.status, r.out], [0, ''], 'every script of the game and its tests parses, and it says nothing');
  assert.deepEqual(node.started(), [], 'it started Node again');
});

// run-tests.sh in a small copy of its own, with a cucumber-js that does nothing
function copyOfRunTests(files) {
  const dir = scratch(), node = withNode(dir);
  lay(dir, files);
  fs.copyFileSync(path.join(ROOT, 'run-tests.sh'), path.join(dir, 'run-tests.sh')); fs.chmodSync(path.join(dir, 'run-tests.sh'), 0o755);
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  if (fs.existsSync(SYNTAX)) fs.copyFileSync(SYNTAX, path.join(dir, 'tests', 'syntax.js'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<html><body><script src="js/core/good.js"></script></body></html>\n');
  fs.writeFileSync(path.join(dir, 'bin', 'cucumber-js'), '#!/bin/sh\necho "cucumber-js $*"\necho "record=$LIGHTLAG_RECORD v8=$NODE_V8_COVERAGE"\nexit 0\n', { mode: 0o755 });
  const go = (more = [], env = {}) => run(path.join(dir, 'run-tests.sh'), ['--quick', '--story', 'nothing', '--quiet', ...more],
    { cwd: dir, env: clean({ PATH: `${node.bin}:${process.env.PATH}`, LIGHTLAG_OUT: path.join(dir, 'out'), ...env }) });
  return { dir, node, go };
}
const brokenRun = copyOfRunTests({ ...GOOD, ...Object.fromEntries(Object.entries(BROKEN).map(([f, b]) => [f, b.text])) }), brokenSaid = brokenRun.go();
const goodRun = copyOfRunTests(GOOD), goodSaid = goodRun.go();

test('The syntax stage reads every script in one go, instead of starting Node afresh for each, and still names every script that doesn\'t parse: ./run-tests.sh fails and lists each one', async () => {
  const r = await brokenSaid;
  for (const [file, b] of Object.entries(BROKEN)) {
    assert.ok(named(r.out, file), `${file} is not named by a FAIL line:\n${r.out}`);
    assert.ok(r.out.includes(`${file}:${b.line}`), `${file} is named without its line (${b.line}):\n${r.out}`);
    assert.ok(r.out.split('\n').some(l => l.trim() === `- syntax: ${file}`), `${file} is not in the list of failures:\n${r.out}`);
  }
  assert.match(r.out, /\bFAILED:/);
  assert.notEqual(r.status, 0, 'the run fails');
  assert.ok(r.out.includes('cucumber-js'), 'the other stages still ran');
  assert.deepEqual(brokenRun.node.started().filter(l => /--check/.test(l)), [], 'node --check started afresh for a script');
  assert.equal(brokenRun.node.started().filter(l => /syntax\.js/.test(l)).length, 1, 'tests/syntax.js read the scripts once');
});

test('The syntax stage reads every script in one go, instead of starting Node afresh for each: it says how many scripts parse, as before, and has started Node once', async () => {
  const r = await goodSaid;
  assert.equal(r.status, 0, r.out);
  // the copy of tests/syntax.js is a script too
  assert.ok(r.out.split('\n').includes(`Syntax: ok, all ${Object.keys(GOOD).length + 1} scripts parse`), `the syntax line is not what it was:\n${r.out}`);
  const started = goodRun.node.started();
  assert.deepEqual(started.filter(l => /--check/.test(l)), [], 'node --check started afresh for a script');
  assert.equal(started.filter(l => /syntax\.js/.test(l)).length, 1, 'tests/syntax.js read the scripts once');
});

// ---------- rule 2, as a worker really plays: the stories' own hooks ----------
// A real worker of the stories (cucumber-js, one worker) plays the 14 scenarios of the-toolbox.feature, each of
// which loads one game, with LIGHTLAG_RECORD set. It must write its record at least twice: once when the 10th game
// has been played and once at the end. The hook that does it is the one place storyEnded() is called.
const names = fs.readFileSync(path.join(ROOT, 'tests', 'stories', 'the-toolbox.feature'), 'utf8').split('\n')
  .filter(l => /^\s*Scenario:/.test(l)).map(l => l.replace(/^\s*Scenario:\s*/, '').trim());
const stories = (() => {
  const dir = scratch(), record = path.join(dir, 'record'), bin = path.join(ROOT, 'node_modules', '.bin', 'cucumber-js');
  const args = ['--profile', 'stories', '--parallel', '1', ...names.flatMap(n => ['--name', `^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`])];
  return run(fs.existsSync(bin) ? bin : 'cucumber-js', args, { env: clean({ LIGHTLAG_RECORD: record, LIGHTLAG_OUT: path.join(dir, 'out') }) })
    .then(r => ({ ...r, record, files: fs.existsSync(record) ? fs.readdirSync(record).filter(f => f.endsWith('.json')) : [] }));
})();

test('In a run that measures coverage, a worker that plays real stories writes its record out during the run and again at its end, one story after another', async () => {
  assert.ok(names.length >= 12, `${names.length} scenarios in the-toolbox.feature, and the test needs more than the 10 pages of a record`);
  const r = await stories;
  assert.equal(r.status, 0, r.out.slice(-1500));
  assert.ok(r.files.length >= 2, `${r.files.length} records written by a worker that played ${names.length} stories:\n${r.out.slice(-800)}`);
});

test('A worker calls storyEnded() from the hook that runs after each story, and from nowhere else', () => {
  const found = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f); else if (e.name.endsWith('.js')) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (/\bstoryEnded\(/.test(l)) found.push([path.relative(ROOT, f), i]); }); } };
  walk(path.join(ROOT, 'tests', 'stories'));
  assert.deepEqual(found.map(f => f[0]), ['tests/stories/support/world.js'], 'the files of the stories that call storyEnded()');
  const lines = fs.readFileSync(path.join(ROOT, found[0][0]), 'utf8').split('\n');
  let from = found[0][1];
  while (from > 0 && !/^After\(/.test(lines[from])) from--;
  assert.ok(/^After\(/.test(lines[from]), 'storyEnded() is called inside the After hook');
  const to = lines.findIndex((l, i) => i > from && /^\}\);/.test(l));
  assert.ok(found[0][1] < to, 'inside the After hook');
  // after the page is closed: the call stands in a finally, behind the hook's own work
  assert.match(lines.slice(from, to).join('\n'), /await closed\.call\(this, scenario\); \} finally \{ await record\.storyEnded\(\); \}/);
});

// ---------- rule 2: what is run-tests.sh's and what is the worker's record ----------
const withRecord = copyOfRunTests(GOOD), withBoth = copyOfRunTests(GOOD), without = copyOfRunTests(GOOD);
const OUTSIDE = { LIGHTLAG_RECORD: '/outside/record', NODE_V8_COVERAGE: '/outside/v8' };
const measuring = withRecord.go(['--coverage']), measuringAmid = withBoth.go(['--coverage'], OUTSIDE), notMeasuring = without.go([], OUTSIDE);
const seenBy = out => { const m = out.match(/^record=(\S*) v8=(\S*)$/m); assert.ok(m, `the stand-in for cucumber-js was not run:\n${out}`); return { record: m[1], v8: m[2] }; };

test('In a run that measures coverage, the workers of the stories keep their own record (LIGHTLAG_RECORD) and Node keeps none for them (NODE_V8_COVERAGE)', async () => {
  const s = seenBy((await measuring).out);
  assert.ok(s.record.endsWith('coverage-raw/stories'), `the record of the stories: ${s.record}`);
  assert.equal(s.v8, '', 'Node must not keep a second record in a worker: its record is never let go');
});
test('A run that is started inside another measuring run does not write into that run\'s records, whatever the environment held', async () => {
  const amid = seenBy((await measuringAmid).out);
  assert.ok(amid.record.endsWith('coverage-raw/stories') && !amid.record.startsWith('/outside'), `the record of the stories: ${amid.record}`);
  assert.equal(amid.v8, '');
  assert.deepEqual(seenBy((await notMeasuring).out), { record: '', v8: '' }, 'a run that does not measure has no record, though the environment named one');
});

// ---------- rule 2: a game kept across a restart is forgotten, and no step file keeps one ----------
test('The record\'s restart lets go of a game that harness.shared() keeps, and of nothing else', async () => {
  const r = await run(process.execPath, ['-e', `
    const harness = require('./tests/harness');
    const a = harness.shared('core'), b = harness.shared('core');
    harness.forget();
    const c = harness.shared('core');
    console.log(JSON.stringify({ twice: a === b, afterwards: c !== a, again: c === harness.shared('core') }));`]);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), { twice: true, afterwards: true, again: true });
});

test('No file of the stories keeps a game in a variable of its own: that is what harness.shared() is for', () => {
  const dir = path.join(ROOT, 'tests', 'stories', 'steps'), wrong = [];
  for (const f of fs.readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    const names = [...text.matchAll(/^(?:let|var)\s+(\w+)/gm)].map(m => m[1]);
    text.split('\n').forEach((l, i) => {
      const makes = /\bharness\.(part|bare|load)\(/.test(l);
      if (makes && /^(?:let|var|const)\s+\w+\s*=/.test(l)) wrong.push(`${f}:${i + 1}`);
      for (const n of names) if (makes && new RegExp(`(?<![\\w.])${n}\\s*=[^=]`).test(l)) wrong.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(wrong, [], 'step files that keep a game across stories: share it with harness.shared(part)');
});

// ---------- rule 3: a game kept across a restart is noticed, or the shares come out too high without a sign ----------
test('A game that a step file keeps across stories is an error that names the script and says to use harness.shared(), and the later stories still have a record', async () => {
  const w = await holding, s = played(w, 25), errors = s.filter(x => x.error);
  assert.ok(errors.length >= 1, 'the kept game was played again after a restart, and nobody said so');
  assert.match(errors[0].error, /js\/\S+\.js was compiled before the record was last restarted and has run since/);
  assert.match(errors[0].error, /harness\.shared\(\)/);
  assert.equal(errors[0].ended === null, true, 'the error is thrown, not answered');
  assert.ok(w.files.length > errors[0].written, 'the record that follows the error is written too, at the end: later stories still have one');
  assert.equal(s.slice(0, 10).filter(x => x.error).length, 0, 'nothing is wrong before the first restart');
});
test('A game kept across the last restart is an error when the worker ends: a message on stderr and a non-zero exit code', async () => {
  const w = await holdingAtEnd;
  assert.equal(w.status, 1, 'the exit code');
  assert.match(w.stderr, /has run since: a step file keeps a game across stories\. Keep it with harness\.shared\(\)/);
});
test('A worker that keeps no game across stories is told nothing', async () => {
  const w = await recorded;
  assert.deepEqual(w.said.filter(s => s.error), []);
  assert.equal(w.status, 0, w.out.slice(-600));
});

// ---------- rule 2: how the record is let go ----------
// Whether the memory comes free is measured above, but only by a margin that some slips do not cross (a record
// that is never stopped, one collection where four are needed). So the steps are also counted: the inspector
// and the collector are stood in for by programs that note what they are asked.
test('A record is let go by taking it, stopping it, ending the session, and then forcing limits.collections collections, each after a tick', async () => {
  const limits = require('../limits');
  const r = await run(process.execPath, ['-e', `
    const vm = require('vm'), inspector = require('inspector'), calls = [], real = vm.runInNewContext, tick = global.setTimeout;
    vm.runInNewContext = (code, ...a) => code === 'gc' ? () => calls.push('gc') : real(code, ...a);
    global.setTimeout = (f, ms) => { calls.push('tick'); return tick(f, ms); };
    inspector.Session = class { connect() { calls.push('connect'); } disconnect() { calls.push('disconnect'); }
      post(m, cb) { calls.push(m); if (typeof cb === 'function') cb(null, { result: [] }); } };
    const harness = require('./tests/harness'), record = require('./tests/record');
    (async () => {
      record.keep(require('os').tmpdir() + '/lightlag-memory-calls-' + process.pid);
      for (let i = 0; i < 10; i++) harness.part('core');
      calls.length = 0;
      const ended = await record.storyEnded();
      console.log(JSON.stringify({ ended, calls, inGame: vm.runInNewContext('typeof gc') }));
      require('fs').rmSync(require('os').tmpdir() + '/lightlag-memory-calls-' + process.pid, { recursive: true, force: true });
    })();`]);
  assert.equal(r.status, 0, r.out);
  const said = JSON.parse(r.stdout.trim().split('\n').pop());
  const begin = ['connect', 'Profiler.enable', 'Profiler.startPreciseCoverage'];
  assert.equal(said.ended, true);
  assert.deepEqual(said.calls, [
    'Profiler.takePreciseCoverage', 'Profiler.stopPreciseCoverage', 'Profiler.disable', 'disconnect',
    ...Array(limits.collections).fill(['tick', 'gc']).flat(), ...begin]);
  assert.equal(said.inGame, 'undefined', 'no game may see a global gc()');
});
