'use strict';
// The agents in .claude/agents/ and the table in CLAUDE.md that lists them (section 4,
// "A model for every job"). read() and rows() take the two apart; check() holds them to each
// other. All three take plain data, so a story can hand check() an altered copy held in memory.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

// The simple front matter: `key: value` lines between two `---` lines. tools becomes a list.
function parse(file, source) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!m) return { file, name: null, description: null, model: null, effort: null, tools: null, body: source };
  const head = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([\w-]+):\s*(.*?)\s*$/.exec(line);
    if (kv) head[kv[1]] = kv[2];
  }
  return {
    file, name: head.name || null, description: head.description || null, model: head.model || null,
    effort: head.effort || null,
    tools: head.tools === undefined ? null : head.tools.split(',').map(t => t.trim()).filter(Boolean),
    body: m[2],
  };
}

// every agent: for each .md file in .claude/agents/ and its sub-folders, its front matter and body
function read(root = ROOT) {
  const found = [];
  const walk = rel => {
    for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      const at = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(at);
      else if (e.name.endsWith('.md')) found.push(parse(at, fs.readFileSync(path.join(root, at), 'utf8')));
    }
  };
  walk('.claude/agents');
  return found;
}

// the table of section 4: { job, who, agent, modelName, model, effort }; effort is null for "the session's"
function rows(claudeMd) {
  const at = claudeMd.search(/^## 4\. A model for every job\s*$/m);
  if (at < 0) return [];
  const rest = claudeMd.slice(at).split(/\r?\n/).slice(1), out = [];
  for (const line of rest) {
    if (/^## /.test(line)) break;
    if (!/^\|/.test(line)) continue;
    const cells = line.replace(/^\||\|\s*$/g, '').split('|').map(c => c.trim());
    if (cells.length < 4 || /^-+$/.test(cells[0]) || cells[0] === 'Job') continue;
    const tick = s => (/`([^`]+)`/.exec(s) || [])[1] || null;
    out.push({
      job: cells[0], who: cells[1], agent: tick(cells[1]), model: tick(cells[2]),
      modelName: cells[2].replace(/`[^`]*`/, '').replace(/[,\s]+$/, '').trim() || null,
      effort: /^the session's$/i.test(cells[3]) ? null : cells[3],
    });
  }
  return out;
}

// the complaints: an empty list when the agents and the table agree
function check(agents, claudeMd) {
  const table = rows(claudeMd), complaints = [];
  const named = table.filter(r => r.agent);
  for (const a of agents) {
    const label = a.name || a.file, mine = named.filter(x => x.agent === a.name), r = mine[0];
    if (mine.length > 1) complaints.push(`the agent ${label} has ${mine.length} rows in CLAUDE.md, and should have one`);
    if (!r) { complaints.push(`the agent ${label} (${a.file}) has no row in CLAUDE.md`); continue; }
    if (a.model !== r.model) complaints.push(`the agent ${label} names ${a.model}, but CLAUDE.md gives it ${r.model}`);
    if ((a.effort || null) !== r.effort) complaints.push(`the agent ${label} has effort ${a.effort || "the session's"}, but CLAUDE.md gives it ${r.effort || "the session's"}`);
  }
  for (const r of named) {
    if (!agents.some(a => a.name === r.agent)) complaints.push(`CLAUDE.md has a row for the agent ${r.agent}, which has no file in .claude/agents/`);
  }
  // a model's name and its id must agree: "Sonnet 5.5" goes with claude-sonnet-5-5
  for (const r of table) {
    if (!r.model || !r.modelName) continue;
    const id = 'claude-' + r.modelName.toLowerCase().replace(/[\s.]+/g, '-');
    if (id !== r.model) complaints.push(`CLAUDE.md gives ${r.agent ? `the agent ${r.agent}` : 'the session that owns the task'} the model name ${r.modelName}, which does not go with the id ${r.model} (it would be ${id})`);
  }
  return complaints;
}

module.exports = { read, rows, check, parse };
