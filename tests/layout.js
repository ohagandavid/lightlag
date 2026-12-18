'use strict';
// Reads the game's scripts as a plan rather than running them: which folder each is in, which
// names each declares for the rest of the game, and which names it uses without declaring
// them. The stories hold the layout to its rules with it (a-place-for-everything.feature):
// folders build on one another in one direction only, and only the GUI touches the page.
const fs = require('fs'), path = require('path');
const acorn = require('acorn'), walk = require('acorn-walk');
const { SCRIPTS, ROOT } = require('./harness');

// Every script under js/, wherever it is (so one the page forgot is found too).
function files(dir = 'js') {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(e => {
    const f = `${dir}/${e.name}`;
    return e.isDirectory() ? files(f) : f.endsWith('.js') ? [f] : [];
  }).sort();
}
// 'js/gui/panels/dock.js' is in 'js/gui'; js/main.js is on its own.
const folderOf = f => f.split('/').length > 2 ? f.split('/').slice(0, 2).join('/') : f;
const lineCount = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\n$/, '').split('\n').length;

// The names a pattern binds: x, { a, b: c }, [d, ...e], f = 1.
function bound(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') for (const q of p.properties) bound(q.type === 'RestElement' ? q.argument : q.value, out);
  else if (p.type === 'ArrayPattern') for (const q of p.elements) bound(q, out);
  else if (p.type === 'RestElement') bound(p.argument, out);
  else if (p.type === 'AssignmentPattern') bound(p.left, out);
  return out;
}
const isFn = n => n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';
const SCOPES = new Set(['Program', 'BlockStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement', 'CatchClause', 'SwitchStatement', 'StaticBlock']);

// One script: the names it declares at its top level (they belong to the whole game, since
// the scripts share one scope), and the names it uses that no scope of its own declares.
function read(file) {
  const ast = acorn.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', locations: true });
  const names = new Map(); // scope node -> the names it declares
  const add = (scope, list) => { if (!names.has(scope)) names.set(scope, new Set()); for (const n of list) names.get(scope).add(n); };
  walk.fullAncestor(ast, (n, anc) => {
    const up = pred => { for (let i = anc.length - 2; i >= 0; i--) if (pred(anc[i])) return anc[i]; return ast; };
    if (isFn(n)) { add(n, n.params.flatMap(p => bound(p))); if (n.type === 'FunctionExpression' && n.id) add(n, [n.id.name]); }
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') add(up(a => SCOPES.has(a.type) || isFn(a)), [n.id.name]);
    if (n.type === 'ClassExpression' && n.id) add(n, [n.id.name]);
    if (n.type === 'VariableDeclaration') add(n.kind === 'var' ? up(a => isFn(a) || a.type === 'Program') : up(a => SCOPES.has(a.type) || isFn(a)), n.declarations.flatMap(d => bound(d.id)));
    if (n.type === 'CatchClause') add(n, bound(n.param));
  });
  const declares = [...(names.get(ast) || [])], uses = new Map();
  const use = (n, anc) => {
    for (let i = anc.length - 2; i >= 0; i--) if (names.has(anc[i]) && names.get(anc[i]).has(n.name)) return; // its own, the script's top level included
    if (!uses.has(n.name)) uses.set(n.name, []);
    uses.get(n.name).push(n.loc.start.line);
  };
  walk.ancestor(ast, { Identifier: use, VariablePattern: use });
  return { file, folder: folderOf(file), declares, uses };
}

// The whole game, in the page's order: each script as read() gives it, and who declares what.
function plan() {
  const scripts = SCRIPTS.map(read), owner = new Map();
  for (const s of scripts) for (const n of s.declares) owner.set(n, s.file);
  return { scripts, owner };
}

// The words of the JavaScript language itself: a script that uses only these and the game's
// own names needs no page, no canvas, no speakers, and no storage.
const LANGUAGE = new Set(['undefined', 'NaN', 'Infinity', 'globalThis', 'Object', 'Function', 'Array', 'Number', 'String', 'Boolean', 'Symbol', 'BigInt',
  'Math', 'JSON', 'Date', 'RegExp', 'Error', 'TypeError', 'RangeError', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Promise', 'Proxy', 'Reflect',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent', 'escape', 'unescape', 'arguments',
  'Float32Array', 'Float64Array', 'Int8Array', 'Int16Array', 'Int32Array', 'Uint8Array', 'Uint8ClampedArray', 'Uint16Array', 'Uint32Array', 'ArrayBuffer']);

// What a file of tests asks the harness for: the whole page (it brings in load), parts by name
// (part('galaxy')), or folders of its own choosing (bare(['core'])). `unnamed` lists the lines
// where the part or the folders are not written outright, so the file cannot be read this way.
function loads(file) {
  const ast = acorn.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', locations: true });
  const ASKS = ['load', 'part', 'bare'], local = new Map(), spaces = new Set(), out = { page: false, parts: [], bare: [], unnamed: [] };
  const harness = n => n && n.type === 'CallExpression' && n.callee.name === 'require' && n.arguments[0] && /(^|\/)harness$/.test(String(n.arguments[0].value));
  walk.simple(ast, {
    VariableDeclarator(d) {
      if (!harness(d.init)) return;
      if (d.id.type === 'Identifier') spaces.add(d.id.name);
      else for (const p of d.id.properties) if (p.type === 'Property' && ASKS.includes(p.key.name)) local.set(bound(p.value)[0], p.key.name);
    }
  });
  // load, part, or bare, when n is the harness's own: a name brought in from it, or harness.load
  const asked = n => n.type === 'Identifier' ? local.get(n.name)
    : n.type === 'MemberExpression' && !n.computed && ASKS.includes(n.property.name) && (harness(n.object) || spaces.has(n.object.name)) ? n.property.name : undefined;
  const words = list => list.every(a => a && a.type === 'Literal' && typeof a.value === 'string') ? list.map(a => a.value) : null;
  out.page = [...local.values()].includes('load');
  walk.simple(ast, {
    MemberExpression(n) { if (asked(n) === 'load') out.page = true; },
    CallExpression(n) {
      const what = asked(n.callee), a = n.arguments[0];
      if (what === 'part') { const w = words([a]); if (w) out.parts.push(w[0]); else out.unnamed.push(n.loc.start.line); }
      if (what === 'bare') { const w = a && a.type === 'ArrayExpression' && words(a.elements); if (w) out.bare.push(w); else out.unnamed.push(n.loc.start.line); }
    }
  });
  return out;
}

// Every call of one of these functions by its bare name, anywhere under js/: where it is, and
// the texts its first argument names outright. A choice between texts (a ? 'x' : 'y') gives
// each of them; an argument that is not plain text gives null in their place.
function calls(names) {
  const texts = n => !n ? [null] : n.type === 'Literal' && typeof n.value === 'string' ? [n.value]
    : n.type === 'ConditionalExpression' ? [...texts(n.consequent), ...texts(n.alternate)] : [null];
  return files().flatMap(file => {
    const out = [], ast = acorn.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'), { ecmaVersion: 'latest', sourceType: 'script', locations: true });
    walk.simple(ast, { CallExpression(n) { if (n.callee.type === 'Identifier' && names.includes(n.callee.name)) out.push({ file, line: n.loc.start.line, fn: n.callee.name, texts: texts(n.arguments[0]) }); } });
    return out;
  });
}

module.exports = { files, folderOf, lineCount, read, plan, loads, calls, LANGUAGE };
