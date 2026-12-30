'use strict';
// The record of the code a worker of a measuring run has run, kept by the worker itself instead of by
// Node (NODE_V8_COVERAGE), so that it can be written out and let go as the worker plays.
//
// With Node's own record, V8 keeps 13 to 19 MB for every page that has been played for as long as the
// record is not let go, and a worker that plays hundreds of pages ran out of memory. So a worker
// starts its record here (keep), and after each story (storyEnded) writes it out and starts a new one
// once limits.pages games have been loaded since the last write. coverage.js adds the records up.
//
// What lets the memory go is taking the record over an inspector session of our own, writing it,
// stopping the profiler, ending the session, and forcing collections; v8.takeCoverage() alone frees nothing.
// A closed page is freed link by link, one at each collection with a tick of the event loop between, so
// limits.collections of them are forced: with one, what is left is held until the next restart and creeps up.
// The scripts compiled before a restart are forgotten (harness.forget()) so that the new record counts
// their blocks from the start: see harness.js.
//
// Each record is <dir>/<pid>-<n>.json, { "result": [...] } in V8's format, of the game's own scripts
// (url "js/...") only; a record with none of them is not written.
//
// A game kept across a restart would make the shares too high without a sign, so a script of an earlier
// record that has run in a later one is an error (a step file must keep such a game with harness.shared()).
const fs = require('fs'), path = require('path'), v8 = require('v8'), vm = require('vm'), inspector = require('inspector');
const limits = require('./limits');
const harness = require('./harness');

let dir = null, session = null, since = 0, count = 0, gc = null, late = null;
const seen = new Set(); // the scriptIds of the earlier records; forget() gives every script a new one
const ran = script => script.functions.some(f => f.ranges.some(r => r.count > 0));

function start() {
  session = new inspector.Session(); session.connect();
  session.post('Profiler.enable');
  session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
}
// Writes what the record holds, and ends it. The session answers these calls at once.
function write() {
  let result = [];
  session.post('Profiler.takePreciseCoverage', (e, r) => { if (r) result = r.result.filter(s => s.url.startsWith('js/')); });
  session.post('Profiler.stopPreciseCoverage'); session.post('Profiler.disable'); session.disconnect(); session = null;
  const stale = result.filter(s => seen.has(s.scriptId) && ran(s)).map(s => s.url);
  for (const s of result) seen.add(s.scriptId);
  if (stale.length) late = new Error(`${stale[0]} was compiled before the record was last restarted and has run since: a step file keeps a game across stories. Keep it with harness.shared(), which the restart lets go.`);
  if (result.length) fs.writeFileSync(path.join(dir, `${process.pid}-${count++}.json`), JSON.stringify({ result }));
}
// Starts the record in this process; what is left of it is written when the process ends.
function keep(folder) {
  if (dir) return;
  dir = folder; since = harness.loaded(); fs.mkdirSync(dir, { recursive: true });
  // the collector, taken once; the flag goes off again so that no game sees a global gc()
  v8.setFlagsFromString('--expose_gc'); gc = vm.runInNewContext('gc'); v8.setFlagsFromString('--no-expose_gc');
  start();
  process.on('exit', () => {
    if (session) write();
    if (late) { console.error(late.message); process.exitCode = 1; }
  });
}
// Called after each story, once its page is closed. Answers true when it wrote the record out.
async function storyEnded() {
  if (!dir || harness.loaded() - since < limits.pages) return false;
  write();
  harness.forget();
  for (let i = 0; i < limits.collections; i++) { await new Promise(r => setTimeout(r, 5)); gc(); } // a tick, then a collection, each
  start();
  since = harness.loaded();
  if (late) { const e = late; late = null; throw e; } // the new record is running, so the later stories still have one
  return true;
}
module.exports = { keep, storyEnded, written: () => count };
