#!/usr/bin/env node
'use strict';
// The syntax stage of run-tests.sh: reads every script given and says which do not parse.
//   node tests/syntax.js <files...>
// Prints "FAIL <file>" and the error, whose first line is "<file>:<line>", for each script that does not
// parse, says nothing when all do, and exits 1 if any did not. All are read in this one process: the game's
// scripts (js/..., and the pages of the fixtures) as the page runs them, plain; every other script as Node
// runs it, inside a function, where a top-level return is allowed.
const fs = require('fs'), vm = require('vm'), Module = require('module');

const PAGE = /^(js|tests\/fixtures\/[^/]+\/js)\//;
// The error as a person reads it: "<file>:<line>", the line, a caret, and the message, without this program's own
// frames (the stack's lines from "    at" on) and, for a Node file, without the wrapper's text in the quoted line.
const WRAP = Module.wrap('').split('\n')[0];
const said = e => {
  const text = String(e && e.stack || e), cut = text.indexOf('\n    at '), lines = (cut < 0 ? text : text.slice(0, cut)).split('\n');
  if (lines[1] && lines[1].startsWith(WRAP)) { // the error is in the first line, which holds the wrapper too
    lines[1] = lines[1].slice(WRAP.length);
    if (/^ *\^+$/.test(lines[2] || '')) lines[2] = lines[2].slice(WRAP.length);
  }
  return lines.join('\n');
};
const failed = [];
for (const file of process.argv.slice(2)) {
  try {
    let text = fs.readFileSync(file, 'utf8');
    if (!PAGE.test(file)) {
      if (text.startsWith('#!')) text = '//' + text.slice(2); // a script that starts with a shebang
      text = Module.wrap(text);                               // the wrapper adds no line
    }
    new vm.Script(text, { filename: file });
  } catch (e) { failed.push(file); console.log(`FAIL ${file}\n${said(e)}`); }
}
process.exit(failed.length ? 1 : 0);
