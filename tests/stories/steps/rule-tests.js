'use strict';
// Rules checked one at a time: the story runs a rules file from tests/unit by itself and reads
// the name and the result of each test in it. For the wrong-number check the same file is run
// on a copy of the game with one number changed as it loads (RULES_EDIT, see tests/rules.js);
// the game's own files are not touched.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), { start } = require('../../programs');
const { ROOT } = require('../../harness');

// The number a story row names: where the game keeps it, and how it is written there.
const NUMBERS = {
  'the standing lost for firing on a peaceful ship': { file: 'js/flight/combat.js', says: n => `e.hostP = true; addRep(e.org, -${n});` },
  'the distance at which a nuclear warhead arms': { file: 'js/flight/missiles.js', says: n => `const ARM_DIST = ${n};` },
  'the morale below which a day adds to the grumbling': { file: 'js/catalog/crew.js', says: n => `const MUTINY = { low: ${n},` },
  'the hull strain of an about-face during the spool': { file: 'js/flight/hyperdrive.js', says: n => `const STRAIN = ${n / 100};` },
  'a courier\'s pay for each jump': { file: 'js/society/contracts.js', says: n => `j.pay = 300 + ${n} * h + j.lag * 12;` },
  'the share of the reactor\'s power a pilot keeps in hand': { file: 'js/flight/pilot.js', says: n => `reserve: ${n},` }
};

// One run of a unit test file, read from its TAP report: each test's name and whether it passed.
// A worker runs a file once for the game as it is, and once for each edited copy.
const runs = new Map();
function run(file, edits) {
  const key = file + (edits ? ' ' + JSON.stringify(edits) : '');
  if (runs.has(key)) return runs.get(key);
  assert.ok(fs.existsSync(path.join(ROOT, file)), `${file} does not exist`);
  const env = { ...process.env };
  env.NODE_V8_COVERAGE = ''; // a coverage run counts what the stories play, not what this file plays ('' because deleting it does not stop Node handing it on)
  delete env.RULES_EDIT; if (edits) env.RULES_EDIT = JSON.stringify(edits);
  const r = start(process.execPath, ['--test', '--test-reporter=tap', file], { cwd: ROOT, env, encoding: 'utf8' });
  const out = { passed: [], failed: [], text: r.stdout + r.stderr };
  for (const line of r.stdout.split('\n')) {
    const m = /^\s*(not ok|ok) \d+ - (.+?)(?: # (?:SKIP|TODO).*)?$/.exec(line);
    if (!m || m[2].endsWith(file)) continue; // some versions of Node report the file as a test of its own
    (m[1] === 'ok' && !/# (SKIP|TODO)/.test(line) ? out.passed : out.failed).push(m[2]);
  }
  runs.set(key, out);
  return out;
}
const tail = r => r.text.split('\n').filter(l => /^\s*(not ok|error:|RULES_EDIT|Error)/.test(l) || /does not say/.test(l)).slice(0, 12).join('\n  ');

When(/^the unit tests in (tests\/unit\/[\w.-]+) are run$/, function (file) { this.ruleRun = run(file, null); this.ruleFile = file; });
Then('every one of them passes', function () {
  const r = this.ruleRun;
  assert.ok(r.passed.length > 0, `${this.ruleFile} ran no tests:\n  ${r.text.slice(0, 600)}`);
  assert.deepEqual(r.failed, [], `${this.ruleFile}: ${r.failed.length} of ${r.passed.length + r.failed.length} tests failed`);
});
Then('each of these rules has a test named for it', function (table) {
  const rules = table.raw().map(row => row[0]), r = this.ruleRun;
  const missing = rules.filter(rule => r.passed.filter(name => name === rule).length !== 1);
  assert.deepEqual(missing, [], `Rules with no passing test of exactly that name in ${this.ruleFile}`);
  // and the file holds nothing else: a test there is a rule listed by a scenario that runs this very
  // file (a subject can have several stories: who works the galley has two). The rows of a table
  // in a scenario that runs another file do not count, so a rule cannot sit in the wrong file.
  const dir = path.join(ROOT, 'tests/stories'), listed = new Set(rules);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.feature'))) {
    for (const part of fs.readFileSync(path.join(dir, f), 'utf8').split(/^ *Scenario/m)) {
      if (!part.includes(`When the unit tests in ${this.ruleFile} are run\n`)) continue;
      for (const l of part.split('\n')) { const m = /^\s*\| (.+?) \|\s*$/.exec(l); if (m) listed.add(m[1].trim()); }
    }
  }
  assert.deepEqual(r.passed.concat(r.failed).filter(name => !listed.has(name)), [], `Tests in ${this.ruleFile} that the story does not list`);
});

Given(/^a copy of the game's rules in which (.+) is (\S+)(?: \S+)? instead of (\S+)(?: \S+)?$/, function (what, wrong, right) {
  const number = NUMBERS[what];
  assert.ok(number, `The steps do not know where the game keeps "${what}" (NUMBERS in tests/stories/steps/rule-tests.js)`);
  const from = number.says(parseFloat(right)), to = number.says(parseFloat(wrong));
  assert.ok(fs.readFileSync(path.join(ROOT, number.file), 'utf8').includes(from), `${number.file} no longer says "${from}": is ${what} still ${right}?`);
  assert.notEqual(from, to);
  this.ruleEdits = [{ file: number.file, from, to }];
});
When(/^the unit tests in (tests\/unit\/[\w.-]+) are run on the copy$/, function (file) { this.ruleRun = run(file, this.ruleEdits); this.ruleFile = file; });
Then('exactly one test fails: the one for the rule that begins {string}', function (begins) {
  const r = this.ruleRun;
  assert.ok(r.passed.length > 0, `${this.ruleFile} did not run on the copy:\n  ${tail(r) || r.text.slice(0, 600)}`);
  assert.equal(r.failed.length, 1, `${r.failed.length} tests failed on the copy${r.failed.length ? ':\n  ' + r.failed.join('\n  ') : ''}`);
  assert.ok(r.failed[0].startsWith(begins), `The test that failed is "${r.failed[0]}"`);
  // and with the number as it is, that same test passes
  assert.ok(run(this.ruleFile, null).passed.includes(r.failed[0]), `"${r.failed[0]}" fails on the game as it is, too`);
});

// ---------- the one rule that changed: in the whole game, at a real board ----------
When('{captain} signs/sign for the first courier run on the capital\'s board', async function (c) {
  const r = await this.play(() => {
    STORY.click('tab', 'jobs');
    const before = boardJobs(PORT.loc), took = before.find(j => j.type === 'courier');
    if (took) STORY.click('accept', took.id);
    STORY.mem.board = { before, took };
    return { offered: before.length, at: before.indexOf(took), held: G.jobs.map(j => j.id), id: took && took.id };
  });
  assert.ok(r.id, 'the capital\'s board offers no courier run today');
  assert.ok(r.at < r.offered - 1, 'the courier run is the last contract on the board, so nothing follows it to check');
  assert.deepEqual(r.held, [r.id], 'the contracts the captain holds');
});
Then('the board no longer offers that work', async function () {
  const r = await this.play(() => {
    const { took } = STORY.mem.board, same = j => j.type === took.type && j.to === took.to && j.pay === took.pay && j.desc === took.desc;
    return { again: boardJobs(PORT.loc).filter(j => j.id === took.id || same(j)).map(j => j.id), work: took.desc,
      shown: [...document.querySelectorAll('#panel .cols > div:first-child ul.jobs li p')].map(p => p.textContent), mine: [...document.querySelectorAll('#panel .cols > div:last-child ul.jobs li p')].map(p => p.textContent) };
  });
  assert.deepEqual(r.again, [], `"${r.work}" is still on the board`);
  // and so the captain sees it: on the screen the work is under her own contracts, not on the board
  assert.ok(r.shown.length >= 2 && !r.shown.includes(r.work), `the board on the screen reads: ${r.shown.join(' / ')}`);
  assert.deepEqual(r.mine, [r.work]);
});
Then('every other contract on the board is as it was', async function () {
  const r = await this.play(() => { const { before, took } = STORY.mem.board; return { now: boardJobs(PORT.loc), rest: before.filter(j => j.id !== took.id) }; });
  assert.ok(r.rest.length >= 2);
  assert.deepEqual(r.now, r.rest);
});

Then(/^tests\/README\.md says a rule of flight or society gets a unit test named for it, in the rules file for its subject$/, function () {
  const readme = fs.readFileSync(path.join(ROOT, 'tests', 'README.md'), 'utf8').replace(/\s+/g, ' ');
  for (const say of ['tests/unit/rules-<subject>.test.js', 'named for the rule', 'tests/rules.js', 'RULES_EDIT', 'rules-one-at-a-time.feature']) {
    assert.ok(readme.includes(say), `tests/README.md does not mention ${say}`);
  }
  const files = fs.readdirSync(path.join(ROOT, 'tests', 'unit')).filter(f => /^rules-.*\.test\.js$/.test(f)).sort();
  assert.deepEqual(files, ['combat', 'contracts', 'cook', 'hyperdrive', 'missiles', 'mutiny', 'papers', 'pilot'].map(s => `rules-${s}.test.js`), 'the rules files in tests/unit');
  for (const f of files) assert.ok(readme.includes(f.replace(/^rules-|\.test\.js$/g, '')), `tests/README.md does not name the subject of ${f}`);
});
