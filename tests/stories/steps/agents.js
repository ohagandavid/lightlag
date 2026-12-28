'use strict';
// A model for every job: the agents in .claude/agents/ and the table in CLAUDE.md are read as
// files (tests/agents.js) and held to each other and to the story's table. Nothing here plays
// the game, and no altered copy is ever written to disk: the planted slips live in memory.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const agents = require('../../agents');
const ROOT = path.resolve(__dirname, '../../..');
const text = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const fresh = () => agents.read(ROOT).map(a => ({ ...a, tools: a.tools && a.tools.slice() }));
const find = (list, name) => list.find(a => a.name === name);
const flat = s => s.replace(/\s+/g, ' ');
const SESSION = "the session's";
const EDITS = ['Edit', 'MultiEdit', 'Write', 'NotebookEdit'];

// ---------- each job has an agent ----------
Given('these jobs, each with its agent, its model, and its effort', function (table) {
  this.jobs = table.hashes();
  this.agents = fresh();
});
Then(/^\.claude\/agents\/ holds an agent for each of these jobs, and no others$/, function () {
  assert.deepEqual(this.agents.map(a => a.name).sort(), this.jobs.map(r => r.agent).sort(),
    '.claude/agents/ holds a different set of agents from the story\'s table');
  for (const r of this.jobs) {
    const a = find(this.agents, r.agent);
    assert.ok(a, `${r.agent} has no file in .claude/agents/`);
    assert.equal(a.file, `.claude/agents/${r.agent}.md`, `${a.file} is not named for its agent ${r.agent}`);
  }
});
Then("each agent's file names the model and the effort its job has here", function () {
  for (const r of this.jobs) {
    const a = find(this.agents, r.agent), effort = r.effort === SESSION ? null : r.effort;
    assert.ok(a, `${r.agent} has no file in .claude/agents/`);
    assert.equal(a.model, r.model, `${a.file} names the model ${a.model}, and the story gives ${r.agent} ${r.model}`);
    assert.equal(a.effort, effort, `${a.file} has effort ${a.effort || SESSION}, and the story gives ${r.agent} ${r.effort}`);
  }
});
Then("each agent's file says when to hand it work, what it is given, and what it hands back", function () {
  for (const a of this.agents) {
    assert.match(a.description || '', /\bHand it\b/, `${a.file}: its description does not say when to hand it work ("Hand it ...")`);
    assert.match(a.body, /^## You are given\s*$/m, `${a.file} has no "You are given" section`);
    assert.match(a.body, /^## Hand back\s*$/m, `${a.file} has no "Hand back" section`);
  }
});

// ---------- CLAUDE.md lists the same ----------
Then('CLAUDE.md lists each of these jobs in the same words, beside its agent, its model, and its effort', function () {
  this.md = text('CLAUDE.md');
  const table = agents.rows(this.md);
  for (const r of this.jobs) {
    const row = table.find(x => x.job === r.job);
    assert.ok(row, `CLAUDE.md has no row whose Job cell reads exactly "${r.job}"`);
    assert.equal(row.agent, r.agent, `CLAUDE.md gives "${r.job}" to ${row.agent}, and the story gives it to ${r.agent}`);
    assert.equal(row.model, r.model, `CLAUDE.md gives ${r.agent} ${row.model}, and the story gives it ${r.model}`);
    assert.equal(row.effort, r.effort === SESSION ? null : r.effort, `CLAUDE.md gives ${r.agent} the effort ${row.effort || SESSION}, and the story gives it ${r.effort}`);
  }
  for (const row of table.filter(x => x.agent))
    assert.ok(this.jobs.some(r => r.agent === row.agent), `CLAUDE.md has a row for the agent ${row.agent}, which the story's table lacks`);
  assert.deepEqual(agents.check(this.agents, this.md), [], 'CLAUDE.md and the agents\' files disagree');
});
Then(/^it says the session that owns the task coordinates it, on (claude-[\w-]+)$/, function (model) {
  const row = agents.rows(this.md).find(r => /session that owns the task/.test(r.who));
  assert.ok(row, 'CLAUDE.md has no row for the session that owns the task');
  assert.equal(row.model, model, `CLAUDE.md puts the coordinating session on ${row.model}, not ${model}`);
  assert.match(flat(this.md), /session that owns the task coordinates it/, 'CLAUDE.md does not say the session that owns the task coordinates it');
});
Then(/^it says the order a task goes round in: (.+)$/, function (list) {
  const items = l => l.replace(/, and (then )?/, ', ').split(/,\s*/).map(w => w.replace(/^the /, '').replace(/ described$/, '').trim());
  const words = items(list);
  const hit = /A task goes round in this order:(.*?)\. Start/.exec(flat(this.md));
  assert.ok(hit, 'CLAUDE.md does not say the order a task goes round in ("A task goes round in this order: ...")');
  // the story's steps, in its order, among CLAUDE.md's (which may add steps, such as David's OK)
  const said = items(hit[1]);
  let at = -1;
  for (const w of words) {
    const i = said.indexOf(w, at + 1);
    assert.ok(i > at, `CLAUDE.md's order (${said.join(', ')}) does not hold "${w}" after ${at < 0 ? 'the start' : `"${said[at]}"`}`);
    at = i;
  }
});

// ---------- the agents that only look ----------
function named(list) { return list.split(/,\s*(?:and\s+)?|\s+and\s+/).map(w => w.replace(/^the /, '').trim()).filter(Boolean); }
Then(/^the (.+) have no tool that edits or writes a file$/, function (list) {
  const all = fresh();
  for (const name of named(list)) {
    const a = find(all, name);
    assert.ok(a, `${name} has no file in .claude/agents/`);
    assert.ok(a.tools, `${a.file} has no tools: line, so ${name} would inherit every tool, those that edit a file too`);
    const bad = a.tools.filter(t => EDITS.includes(t));
    assert.deepEqual(bad, [], `${a.file}: ${name} has the tool ${bad.join(', ')}, which changes a file`);
  }
});
Then(/^the test-runner's file says it accepts no changed screen and mends no failing test$/, function () {
  const body = flat(find(fresh(), 'test-runner').body);
  assert.match(body, /mend\s+no\s+failing\s+test/, "the test-runner's file does not say it mends no failing test");
  assert.match(body, /accept\s+no\s+changed\s+screen/, "the test-runner's file does not say it accepts no changed screen");
});
Then(/^the screen-describer has no tool that runs a command, so it can accept no screen$/, function () {
  const a = find(fresh(), 'screen-describer');
  assert.ok(a.tools, `${a.file} has no tools: line, so the screen-describer would inherit every tool, Bash too`);
  assert.ok(!a.tools.includes('Bash'), `${a.file}: the screen-describer has Bash, so it could run --accept`);
  assert.match(flat(a.body), /accept\s+no\s+screen/, "the screen-describer's file does not say it accepts no screen");
});

// ---------- the advisory specialists ----------
Then('the advisory specialists have only their approved tools and say to change nothing', function () {
  const all = fresh();
  const readOnly = ['game-designer', 'science-reviewer', 'ux-reviewer'];
  const measured = ['playtester', 'economist', 'performance-engineer', 'adversarial-tester'];
  for (const name of [...readOnly, ...measured]) {
    const a = find(all, name);
    assert.ok(a && a.tools, `${name} has no explicit tool list`);
    const expected = ['Read', 'Grep', 'Glob', ...(measured.includes(name) ? ['Bash'] : [])];
    assert.deepEqual(a.tools.slice().sort(), expected.sort(), `${name} has an unexpected tool list`);
    assert.match(a.body, /Change nothing:/, `${name} is not told to change nothing`);
    if (measured.includes(name)) assert.match(a.body, /must use \.\/docker-test\.sh/, `${name} is not told to use Docker`);
  }
});
Then('CLAUDE.md says the specialists are advisory and called when relevant', function () {
  const md = flat(text('CLAUDE.md'));
  assert.match(md, /seven specialists are advisory and called when relevant, not required stages of every task/);
  assert.match(md, /mandatory task order above is unchanged/);
  for (const name of ['game-designer', 'playtester', 'economist', 'science-reviewer', 'ux-reviewer', 'performance-engineer', 'adversarial-tester'])
    assert.ok(md.includes('`' + name + '`'), `${name} is not named`);
});

// ---------- the shipper ----------
Then(/^the shipper's file says it pushes only when its brief quotes David asking for the push$/, function () {
  this.ship = flat(find(fresh(), 'shipper').body);
  assert.match(this.ship, /only\s+when\s+your\s+brief\s+quotes\s+David\s+asking\s+for/i, "the shipper's file does not say it pushes only when its brief quotes David asking for the push");
});
Then('it says it never forces a push, and does not merge', function () {
  assert.match(this.ship, /never\s+force\s+a\s+push/i, "the shipper's file does not say it never forces a push");
  assert.match(this.ship, /do\s+not\s+merge/i, "the shipper's file does not say it does not merge");
});
Then(/^CLAUDE\.md says the same of the shipper$/, function () {
  const bullet = /^- The `shipper` pushes only on David's word[\s\S]*?(?=\n- |\n\n|(?![\s\S]))/m.exec(text('CLAUDE.md'));
  assert.ok(bullet, 'CLAUDE.md has no bullet that begins "The `shipper` pushes only on David\'s word"');
  const md = flat(bullet[0]);
  assert.match(md, /never\s+forces\s+a\s+push/, 'the shipper\'s bullet in CLAUDE.md does not say it never forces a push');
  assert.match(md, /does\s+not\s+merge/, 'the shipper\'s bullet in CLAUDE.md does not say it does not merge');
});

// ---------- a job moved in one place only ----------
Given(/^a copy of the agents in which the coder's file names (claude-[\w-]+)$/, function (model) {
  this.md = text('CLAUDE.md');
  assert.deepEqual(agents.check(fresh(), this.md), [], 'the real agents already disagree with CLAUDE.md, so a planted slip proves nothing');
  this.copy = fresh();
  find(this.copy, 'coder').model = model;
});
When('the copy is checked against CLAUDE.md', function () {
  this.complaints = agents.check(this.copy, this.md);
});
Then(/^the check fails, naming the coder, (claude-[\w-]+), and (claude-[\w-]+)$/, function (wrong, right) {
  assert.ok(this.complaints.length > 0, 'the check passed a copy in which the coder names the wrong model');
  const hit = this.complaints.find(c => c.includes('coder') && c.includes(wrong) && c.includes(right));
  assert.ok(hit, `no complaint names the coder, ${wrong}, and ${right}:\n  ${this.complaints.join('\n  ')}`);
});
Then('a reviewer whose file has lost its low effort is caught by name', function () {
  const copy = fresh();
  find(copy, 'reviewer').effort = null;
  const hit = agents.check(copy, this.md).find(c => c.includes('reviewer') && /\blow\b/.test(c));
  assert.ok(hit, 'the check did not name the reviewer, whose file lost its low effort');
});
Then('an agent with no row in CLAUDE.md, and a row with no agent, are each caught by name', function () {
  const extra = fresh();
  extra.push({ ...find(extra, 'coder'), name: 'archivist', file: '.claude/agents/archivist.md' });
  assert.ok(agents.check(extra, this.md).some(c => c.includes('archivist')), 'the check did not name an agent that has no row');
  const missing = fresh().filter(a => a.name !== 'shipper');
  assert.ok(agents.check(missing, this.md).some(c => c.includes('shipper')), 'the check did not name a row that has no agent');
});

Then('an agent listed twice in CLAUDE.md, and a model whose name and id disagree there, are each caught by name', function () {
  const lines = this.md.split('\n'), at = lines.findIndex(l => /^\|.*`coder`/.test(l));
  assert.ok(at >= 0, 'CLAUDE.md has no row for the coder');
  const twice = [...lines.slice(0, at + 1), lines[at], ...lines.slice(at + 1)].join('\n');
  assert.ok(agents.check(fresh(), twice).some(c => c.includes('coder')), 'the check did not name an agent listed twice');
  const slip = this.md.replace(/(\|[^|\n]*`coder`[^|\n]*\| )Sonnet 5\.5(, `claude-sonnet-5-5`)/, '$1Opus 5.5$2');
  assert.notEqual(slip, this.md, 'the coder\'s model name could not be changed in the copy');
  assert.ok(agents.check(fresh(), slip).some(c => c.includes('coder')), 'the check did not name an agent whose model name and id disagree');
  // whichever Opus coordinates: the row keeps its id and is given another model's name
  const boss = this.md.replace(/(\| the session that owns the task \| )Opus [\d.]+(, `claude-opus-[\d-]+`)/, '$1Haiku 5.5$2');
  assert.notEqual(boss, this.md, 'the coordinating session\'s model name could not be changed in the copy');
  assert.ok(agents.check(fresh(), boss).some(c => c.includes('session that owns the task')), 'the check did not name the session whose model name and id disagree');
});

// ---------- the published game, and the container ----------
Then(/^CLAUDE\.md says to leave \.claude\/ out when the game is republished as an artifact$/, function () {
  const md = flat(text('CLAUDE.md'));
  assert.match(md, /republishing the game as an artifact, leave out[^;]{0,120}`\.claude\/`/, 'CLAUDE.md does not say to leave .claude/ out when the game is republished as an artifact');
});
Then('docker-test.sh hands the container UNIT_TESTS and RULES_EDIT, beside the settings it already handed on', function () {
  const run = text('docker-test.sh').split('\n').find(l => /^\s*--user\b.*-e TEST_SEED/.test(l)) || '';
  assert.ok(run, 'docker-test.sh has no docker run line that hands on TEST_SEED');
  for (const v of ['TEST_SEED', 'SOAK_JUMPS', 'SCREEN_BROWSER', 'UNIT_TESTS', 'RULES_EDIT'])
    assert.match(run, new RegExp(`-e ${v}\\b`), `docker-test.sh does not hand the container ${v}`);
  assert.match(run, /-e BASELINES=/, 'docker-test.sh no longer hands the container BASELINES');
});
