'use strict';
// How much of the game the tests ran: the coverage stage of run-tests.sh.
//
// The processes keep the record themselves, in V8's format, one folder for each stage (unit, stories,
// soak) that run-tests.sh names. The unit tests' processes have Node keep it: with NODE_V8_COVERAGE=<folder>
// set, every Node process writes, as it ends, which stretches of each script it ran. A worker of the stories
// keeps its own (LIGHTLAG_RECORD=<folder>, tests/record.js), writes it out and lets it go every few pages,
// for Node's grows with every page and a worker ran out of memory: its folder holds several records, and
// each script's share is the sum of them. The harness compiles the game's scripts under the names
// index.html gives them ("js/core/maths.js"), and that is how they are found in the records.
//
// A script's share is the part of its code that ran in any test, counted in characters, leaving
// out comments and blank space. A folder's share and the game's are the same sum over their
// scripts. A function "never ran" when no test called it, though the code around it ran (the
// functions inside a function that never ran are not listed again).
//
// From the command line (run-tests.sh uses this):
//   node tests/coverage.js report <records> [--root <dir>] [--out <dir>] [--narrowed]
// reads <records>/<stage>/, writes coverage.txt and coverage.json to <dir> (tests/out), and
// prints one line, or a table for a person at a terminal (LIGHTLAG_QUIET=0). It reports; it
// never fails. --root is the folder of the game's index.html; --narrowed marks a run of only
// some tests, whose shares say little about the rest.
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');

const ROOT = path.join(__dirname, '..');
const STAGES = { unit: 'Unit tests', stories: 'Stories', soak: 'The long haul' };
const scriptsOf = root => [...fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
// 'js/gui/panels/dock.js' is in 'gui'; js/main.js is on its own, as 'main.js'.
const folderOf = f => f.split('/').length > 2 ? f.split('/')[1] : path.basename(f);
const pct = (ran, code) => code ? 100 * ran / code : 0;

// One stage's record: for each script, which of its characters ran in any of the stage's processes.
function ranIn(dir, sources) {
  const ran = new Map();
  if (!fs.existsSync(dir)) return ran;
  for (const name of fs.readdirSync(dir).filter(n => n.endsWith('.json'))) {
    let record;
    try { record = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); } catch (e) { continue; } // a process stopped as it wrote
    for (const script of record.result || []) {
      const src = sources.get(script.url);
      if (src === undefined) continue;
      // V8's stretches nest: paint the outer ones first, so each character keeps its innermost count
      const stretches = script.functions.flatMap(f => f.ranges).sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
      const once = new Uint8Array(src.length);
      for (const s of stretches) once.fill(s.count > 0 ? 1 : 0, s.startOffset, s.endOffset);
      const all = ran.get(script.url) || new Uint8Array(src.length);
      for (let i = 0; i < once.length; i++) if (once[i]) all[i] = 1;
      ran.set(script.url, all);
    }
  }
  return ran;
}

// What a function is called, for a person looking for it.
function nameOf(fn, parent, src) {
  if (fn.id) return fn.id.name;
  const text = n => src.slice(n.start, n.end).replace(/\s+/g, ' ').slice(0, 40);
  if (!parent) return 'a function';
  if (parent.type === 'VariableDeclarator' && parent.init === fn) return text(parent.id);
  if (parent.type === 'AssignmentExpression' && parent.right === fn) return text(parent.left);
  if ((parent.type === 'Property' || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') && parent.value === fn) return text(parent.key);
  if (parent.type === 'CallExpression' && parent.arguments.includes(fn)) return `a function given to ${text(parent.callee)}`;
  return 'a function';
}

// One script, read without running it: which characters are code, and its functions.
function read(src) {
  const code = new Uint8Array(src.length);
  for (let i = 0; i < src.length; i++) code[i] = /\s/.test(src[i]) ? 0 : 1;
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true, onComment: (block, text, start, end) => code.fill(0, start, end) });
  const functions = [];
  walk.ancestor(ast, { Function(fn, state, ancestors) {
    const outer = ancestors.slice(0, -1).filter(a => /Function/.test(a.type)).map(a => a.body.start);
    functions.push({ name: nameOf(fn, ancestors[ancestors.length - 2], src), line: fn.loc.start.line, at: fn.body.start, outer });
  } });
  return { code, functions: functions.sort((a, b) => a.at - b.at) };
}

// Line ranges as text: [[5, 5], [12, 18]] is "5, 12-18".
const ranges = lines => lines.map(([a, b]) => a === b ? `${a}` : `${a}-${b}`).join(', ');

// Measures the game under root against the records in <records>/<stage>/ (or o.stages, a
// folder per stage). Returns { stages, game, folders, scripts }: every share is a percentage,
// `by` holds each stage's share alone, and each script lists the functions that never ran and
// the lines holding code that never ran.
function measure(o = {}) {
  const root = o.root || ROOT, files = scriptsOf(root);
  const sources = new Map(files.map(f => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
  const dirs = o.stages || Object.fromEntries(Object.keys(STAGES).map(s => [s, path.join(o.records, s)]).filter(([, d]) => fs.existsSync(d)));
  const stages = Object.keys(dirs), ran = Object.fromEntries(stages.map(s => [s, ranIn(dirs[s], sources)]));
  const sum = () => ({ code: 0, ran: 0, by: Object.fromEntries(stages.map(s => [s, 0])), never: 0 });
  const game = sum(), folders = new Map(), scripts = [];
  for (const file of files) {
    const src = sources.get(file), { code, functions } = read(src), one = sum(), any = new Uint8Array(src.length);
    for (const s of stages) { const r = ran[s].get(file); if (r) for (let i = 0; i < r.length; i++) if (r[i] && code[i]) { any[i] = 1; one.by[s]++; } }
    const lines = []; let line = 1, missed = false;
    const endLine = () => { if (missed) { const last = lines[lines.length - 1]; if (last && last[1] === line - 1) last[1] = line; else lines.push([line, line]); } };
    for (let i = 0; i < src.length; i++) {
      if (code[i]) { one.code++; if (any[i]) one.ran++; else if (/\w/.test(src[i])) missed = true; }
      if (src[i] === '\n') { endLine(); line++; missed = false; }
    }
    endLine();
    const never = functions.filter(f => !any[f.at] && f.outer.every(at => any[at])).map(f => ({ name: f.name, line: f.line }));
    const folder = folderOf(file);
    if (!folders.has(folder)) folders.set(folder, { name: folder, ...sum() });
    for (const t of [game, folders.get(folder)]) { t.code += one.code; t.ran += one.ran; t.never += never.length; for (const s of stages) t.by[s] += one.by[s]; }
    scripts.push({ file, folder, code: one.code, ran: one.ran, by: one.by, never, lines });
  }
  const shares = t => { t.share = pct(t.ran, t.code); for (const s of stages) t.by[s] = pct(t.by[s], t.code); return t; };
  return { narrowed: !!o.narrowed, stages, game: shares(game), folders: [...folders.values()].map(shares), scripts: scripts.map(shares) };
}

// 100% only when everything ran: a share that would round up to it is shown as 99%
const round = n => n < 100 ? Math.min(99, Math.round(n)) : 100, whole = n => `${round(n)}%`;
const tenth = n => `${n < 100 ? Math.min(99.9, +n.toFixed(1)).toFixed(1) : '100'}%`;
const functionsNever = n => `${n} function${n === 1 ? '' : 's'} never ran`;
// The folders as a table: all the tests, each stage alone, and the functions that never ran.
function table(m) {
  const head = ['Folder', 'All tests', ...m.stages.map(s => `${STAGES[s] || s} alone`), 'Functions never run'];
  const row = (name, t, show) => [name, show(t.share), ...m.stages.map(s => show(t.by[s])), String(t.never)];
  const rows = [head, ...m.folders.map(f => row(f.name, f, whole)), row('The game', m.game, tenth)];
  const wide = head.map((h, i) => Math.max(...rows.map(r => r[i].length)));
  return rows.map(r => r.map((c, i) => i ? c.padStart(wide[i]) : c.padEnd(wide[i])).join('   ')).join('\n');
}
// One line for a run nobody watches.
function line(m, where) {
  if (!m.stages.length || !m.game.ran) return 'Coverage: nothing was measured (no test ran the game in Node)';
  return `Coverage${m.narrowed ? ' of this narrowed run' : ''}: ${tenth(m.game.share)} of the game's code ran (${m.folders.map(f => `${f.name} ${round(f.share)}`).join(', ')}); ${functionsNever(m.game.never)} (every script: ${where})`;
}
// The whole report, as text: the table, then every script in the page's order.
function text(m) {
  const out = ['How much of the game the tests ran', '',
    'The share of the code (comments and blank space aside) that ran in any test. A function never ran when',
    'no test called it; the lines not run hold code that never ran, inside a function that ran or not.'];
  if (m.narrowed) out.push('This run was narrowed to some of the tests, so its shares say little about the rest.');
  out.push('', table(m));
  let folder = null;
  for (const s of m.scripts) {
    if (s.folder !== folder) { folder = s.folder; out.push(''); }
    out.push(`${s.file}  ${whole(s.share)}`);
    if (s.never.length) out.push(`    never ran: ${s.never.map(f => `${f.name} (line ${f.line})`).join(', ')}`);
    if (s.lines.length) out.push(`    lines not run: ${ranges(s.lines)}`);
  }
  return out.join('\n') + '\n';
}

// Writes coverage.txt and coverage.json into out, and returns what to print.
function report(o = {}) {
  const m = measure(o), out = o.out || process.env.LIGHTLAG_OUT || path.join(ROOT, 'tests', 'out');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'coverage.txt'), text(m));
  fs.writeFileSync(path.join(out, 'coverage.json'), JSON.stringify(m, null, 1) + '\n');
  const rel = path.relative(ROOT, path.join(out, 'coverage.txt')), where = rel.startsWith('..') ? path.join(out, 'coverage.txt') : rel;
  const quiet = (o.quiet != null ? o.quiet : process.env.LIGHTLAG_QUIET !== '0');
  const said = quiet || !m.game.ran ? line(m, where) : `${m.narrowed ? 'This run was narrowed to some of the tests, so its shares say little about the rest.\n' : ''}${table(m)}\nEvery script, with the functions and lines that never ran: ${where}`;
  return { ...m, said };
}

if (require.main === module) {
  const [cmd, records, ...rest] = process.argv.slice(2), opt = name => rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined;
  if (cmd !== 'report' || !records) { console.error('usage: node tests/coverage.js report <records> [--root <dir>] [--out <dir>] [--narrowed]'); process.exit(2); }
  console.log(report({ records, root: opt('--root'), out: opt('--out'), narrowed: rest.includes('--narrowed') }).said);
}
module.exports = { measure, report, table, line, text, folderOf, STAGES };
