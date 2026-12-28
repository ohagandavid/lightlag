'use strict';
// Looking a library up before guessing: .mcp.json, .claude/settings.json, section 2 of CLAUDE.md,
// and the agents' files are read as files. Nothing here plays the game, and no server is started.
const { Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const agents = require('../../agents');
const ROOT = path.resolve(__dirname, '../../..');
const text = f => {
  assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is not there`);
  return fs.readFileSync(path.join(ROOT, f), 'utf8');
};
const json = f => JSON.parse(text(f));
const flat = s => s.replace(/\s+/g, ' ');
// section 2 of CLAUDE.md, from its "## 2." line to the next "## ", as one line
function section2() {
  const lines = text('CLAUDE.md').split(/\r?\n/);
  const at = lines.findIndex(l => l.startsWith('## 2.'));
  assert.ok(at >= 0, 'CLAUDE.md has no section 2');
  const end = lines.findIndex((l, i) => i > at && l.startsWith('## '));
  return flat(lines.slice(at, end < 0 ? lines.length : end).join('\n'));
}
function says(md, pattern, what) {
  assert.ok(pattern.test(md), `CLAUDE.md (section 2) does not ${what}`);
}

// ---------- the server and the settings ----------
Then(/^\.mcp\.json starts the Context7 server at one exact version, and starts nothing else$/, function () {
  const mcp = json('.mcp.json');
  assert.deepEqual(Object.keys(mcp), ['mcpServers'], '.mcp.json holds something besides mcpServers');
  assert.deepEqual(Object.keys(mcp.mcpServers), ['context7'], '.mcp.json should start context7 and no other server');
  const server = mcp.mcpServers.context7, args = server.args || [];
  assert.deepEqual(Object.keys(server).sort(), ['args', 'command'], '.mcp.json gives context7 something besides its command and args');
  assert.equal(server.command, 'npx', '.mcp.json does not start context7 with npx');
  assert.equal(args.length, 1, `.mcp.json should give npx exactly one argument, and gives ${JSON.stringify(args)}`);
  assert.match(args[0], /^@upstash\/context7-mcp@\d+\.\d+\.\d+$/, `.mcp.json does not pin @upstash/context7-mcp to one exact version: ${args[0]}`);
});
Then(/^\.claude\/settings\.json enables it and allows its tools, and holds nothing else$/, function () {
  assert.deepEqual(json('.claude/settings.json'),
    { permissions: { allow: ['mcp__context7__*'] }, enabledMcpjsonServers: ['context7'] },
    '.claude/settings.json should hold exactly context7 enabled and mcp__context7__* allowed');
});

// ---------- what CLAUDE.md says ----------
Then(/^CLAUDE\.md says to look an API up before guessing at it, for the libraries and versions in package\.json, and names Cucumber, Playwright, and jsdom$/, function () {
  const md = section2();
  says(md, /Look an API up before you guess at it\b/, 'say to look an API up before guessing at it');
  says(md, /documentation of the libraries in `package\.json`, such as Cucumber, Playwright, and jsdom\b/,
    'say the lookup is for the libraries in package.json, naming Cucumber, Playwright, and jsdom');
  says(md, /ask about the version `package\.json` pins\b/, 'say to ask about the version package.json pins');
  const deps = Object.keys(json('package.json').devDependencies || {});
  for (const name of ['@cucumber/cucumber', 'playwright', 'jsdom'])
    assert.ok(deps.includes(name), `CLAUDE.md names ${name}, which is not in package.json's devDependencies`);
});
Then(/^it says a lookup sends Context7's service the library's name and the question, word for word$/, function () {
  says(section2(), /Context7's service gets the library's name and your question, word for word\b/,
    "say a lookup sends Context7's service the library's name and the question, word for word");
});
Then(/^it has the agent keep the question general: none of Lightlag's code, no key or password, and nobody's name goes in it$/, function () {
  says(section2(), /keep the question general: none of Lightlag's code, no key or password, and nobody's name goes in it\b/,
    "have the agent keep the question general: none of Lightlag's code, no key or password, and nobody's name");
});
Then(/^CLAUDE\.md says to switch Context7 off by moving it from the settings' enabled servers to their disabled servers$/, function () {
  says(section2(), /Switching Context7 off\b.{0,40}?\bmoves `context7` from `enabledMcpjsonServers` to `disabledMcpjsonServers` in `\.claude\/settings\.json`/,
    'say to switch Context7 off by moving it from enabledMcpjsonServers to disabledMcpjsonServers');
});
Then(/^it says a cloud session that does not start the project's servers has Context7 only through the Context7 connector, which David connects once on claude\.ai$/, function () {
  says(section2(), /A cloud session that does not start the project's servers has Context7 only through the Context7 connector, which David connects once on claude\.ai\b/,
    "say a cloud session that does not start the project's servers has Context7 only through the connector David connects once on claude.ai");
});
Then('it has a session without Context7 read the library where it is installed, or say that it is guessing', function () {
  says(section2(), /Without it\b[^;]{0,60}?, read the library where it is installed\b[^;]{0,140}?, or say that you are guessing\b/,
    'have a session without Context7 read the library where it is installed, or say that it is guessing');
});

// ---------- the agents ----------
const agent = name => {
  const a = agents.read(ROOT).find(x => x.name === name);
  assert.ok(a, `${name} has no file in .claude/agents/`);
  return a;
};
Then('the coder, the unit-tester, and the story-writer still have no tools line, so they have Context7 whenever their session does', function () {
  for (const name of ['coder', 'unit-tester', 'story-writer']) {
    const a = agent(name);
    assert.equal(a.tools, null, `${a.file} has a tools: line, and ${name} should have none`);
  }
});
Then('the test-runner, the screen-describer, the reviewer, and the shipper still have the tools they had, and Context7 is not among them', function () {
  const had = {
    'test-runner': ['Bash', 'Read', 'Grep', 'Glob'],
    'screen-describer': ['Read', 'Grep', 'Glob'],
    reviewer: ['Bash', 'Read', 'Grep', 'Glob'],
    shipper: ['Bash', 'Read', 'Grep', 'Glob']
  };
  for (const [name, tools] of Object.entries(had)) {
    const a = agent(name);
    assert.ok(a.tools, `${a.file} has no tools: line, so ${name} would inherit every tool, Context7 too`);
    assert.deepEqual(a.tools.filter(t => /context7/i.test(t)), [], `${a.file}: ${name} has been given Context7`);
    assert.deepEqual(a.tools, tools, `${a.file}: ${name}'s tools have changed`);
  }
});

// ---------- the published game ----------
// what CLAUDE.md's sentence on republishing leaves out; a dot inside `backticks` does not end it
function leftOut() {
  const hit = /republishing the game as an artifact, leave out ((?:`[^`]*`|[^`.;])*)\./.exec(flat(text('CLAUDE.md')));
  assert.ok(hit, 'CLAUDE.md has no sentence on what to leave out when the game is republished as an artifact');
  return (hit[1].match(/`[^`]*`/g) || []).map(s => s.slice(1, -1));
}
Then(/^CLAUDE\.md says to leave \.mcp\.json out when the game is republished as an artifact$/, function () {
  assert.ok(leftOut().includes('.mcp.json'), 'CLAUDE.md does not say to leave .mcp.json out when the game is republished as an artifact');
});
Then(/^it still says to leave \.claude\/ out, where the new settings are$/, function () {
  assert.ok(leftOut().includes('.claude/'), 'CLAUDE.md no longer says to leave .claude/ out when the game is republished as an artifact');
  text('.claude/settings.json'); // the new settings are under it
});
