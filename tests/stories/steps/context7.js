'use strict';
// Looking a library up before guessing, and signing in to Context7: .mcp.json, Context7's rule and
// skill, .claude/settings.json, section 2 of CLAUDE.md, and the agents' files are read as files.
// Nothing here plays the game, signs in, or contacts a server.
const { Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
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
const mcp = () => json('.mcp.json');
Then(/^\.mcp\.json names Context7's own server, (https:\/\/\S+), with no key in it, and starts no copy on the machine$/, function (url) {
  // exactly the address and its kind: a headers object, a key, or a command would each be one more field
  assert.deepEqual(mcp().mcpServers.context7, { type: 'http', url },
    `.mcp.json's context7 entry should be exactly { type: "http", url: "${url}" }, with no headers, key, or command`);
});
Then('it is the only server there', function () {
  const m = mcp();
  assert.deepEqual(Object.keys(m), ['mcpServers'], '.mcp.json holds something besides mcpServers');
  assert.deepEqual(Object.keys(m.mcpServers), ['context7'], '.mcp.json should name context7 and no other server');
});
// These two files are Context7's own words, written by `npx ctx7 setup --claude --mcp --oauth --project`
// on 2026-12-28. They are held to a sum, not to a sentence, because we do not own them: taking new
// words from Context7's setup is a change made on purpose, with the sums changed beside it.
const theirs = {
  '.claude/rules/context7.md': '1df320850518c787a8a0b8cc4a18a13ded4a83dd9ee8ba28284359bb5a6ed185',
  '.claude/skills/context7-mcp/SKILL.md': 'c4adf205fb49a5bd14e55d0d78ebb784fa528dbf312beadddb1491de7217e925'
};
Then("the rule and the skill that Context7's setup writes for Claude Code are in the project, word for word", function () {
  for (const [file, sum] of Object.entries(theirs)) {
    text(file); // says so when the file is missing
    const got = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex');
    assert.equal(got, sum, `${file} is not the file Context7's setup wrote, word for word`);
  }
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
const readsInstead = 'read the library where it is installed, or say that it is guessing';
function readsOrGuesses() {
  says(section2(), /Without Context7\b[^;]{0,60}?, read the library where it is installed\b[^;]{0,140}?, or say that you are guessing\b/,
    'have a session without Context7 ' + readsInstead);
}
Then('it has a session without Context7 ' + readsInstead, readsOrGuesses);

// ---------- signing in ----------
Then(/^CLAUDE\.md says how: open Lightlag in Claude Code, type "\/mcp", choose context7, then "Authenticate"$/, function () {
  says(section2(), /David does that once on each machine: open Lightlag in Claude Code, type `\/mcp`, choose context7, then "Authenticate"/,
    'say how David signs in: open Lightlag in Claude Code, type /mcp, choose context7, then "Authenticate"');
});
Then('it gives "claude mcp login context7" for a machine without a browser', function () {
  says(section2(), /On a machine without a browser\b[^.]{0,120}?\brun `claude mcp login context7`/,
    'give "claude mcp login context7" for a machine without a browser');
});
Then('it says that the sign-in covers every project on that machine, and that it can run out', function () {
  says(section2(), /The sign-in covers every project on that machine, and it can run out\b/,
    'say that the sign-in covers every project on that machine, and that it can run out');
});
Then('it leaves the sign-in to David: no agent signs in, or asks for a key or a password', function () {
  const md = section2();
  says(md, /\*\*Signing in to Context7 is David's\.\*\*/, "say that signing in to Context7 is David's");
  says(md, /Never sign in yourself, and never ask for a key or a password\b/, 'forbid an agent to sign in, or to ask for a key or a password');
  says(md, /Where nobody has signed in, Claude Code may offer you two tools that start it, `mcp__context7__authenticate` and `mcp__context7__complete_authentication`: leave them alone\b/,
    'name the two tools that start the sign-in, and tell an agent to leave them alone');
});
Then('CLAUDE.md has it say in one line that Context7 needs David to sign in, and then read the library where it is installed, or say that it is guessing', function () {
  const md = section2();
  says(md, /Where nobody has signed in, or the sign-in has run out, say in one line that Context7 needs David to sign in, and work on\b/,
    'have a session that is not signed in say in one line that Context7 needs David to sign in, and work on');
  says(md, /Say nothing when your `tools:` line leaves Context7 out, or when David has switched it off: you are meant to be without it\b/,
    'have an agent say nothing when its tools: line leaves Context7 out, or when David has switched it off');
  readsOrGuesses();
});
Then("a cloud session still has Context7 only through David's connector, because nobody can sign in there", function () {
  const md = section2();
  says(md, /A cloud session that does not start the project's servers has Context7 only through the Context7 connector, which David connects once on claude\.ai\b/,
    "say a cloud session has Context7 only through David's connector");
  says(md, /Nobody can sign in from a cloud session\b/, 'say that nobody can sign in from a cloud session');
  says(md, /When you also have the tools of David's Context7 connector, use this server's, `mcp__context7__\*`: only those run without a question\b/,
    "tell a session that also has the tools of David's connector to use this server's, mcp__context7__*, because only those run without a question");
});
Then('CLAUDE.md says that lookups are made, and counted, under the account that signed in', function () {
  says(section2(), /Lookups are made, and counted, under the account that signed in\b/,
    'say that lookups are made, and counted, under the account that signed in');
});
Then('that every session connects to Context7 when it starts, before anything is looked up', function () {
  says(section2(), /every session connects to Context7 when it starts, before anything is looked up\b/,
    'say that every session connects to Context7 when it starts, before anything is looked up');
});
Then("the rule to keep a question general also holds for whatever other tools David has turned on at Context7, such as the one that sends it feedback", function () {
  says(section2(), /keep the question general: none of Lightlag's code, no key or password, and nobody's name goes in it\. The same holds for whatever other tools David has turned on at Context7, such as the one that sends it feedback\b/,
    'say the rule to keep a question general also holds for the other tools David has turned on at Context7, such as the one that sends it feedback');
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
