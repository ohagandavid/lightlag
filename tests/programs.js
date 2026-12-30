'use strict';
// How a story starts a program (a test run, a script, a command): through start(), which is
// spawnSync with the time every such program has (tests/limits.js) and without the worker's
// LIGHTLAG_RECORD, so that what the program runs is not written into the worker's coverage record.
// A program's own timeout, if a story gives one, is replaced: they all have the same.
const cp = require('child_process');
const limits = require('./limits');

function start(command, args = [], options = {}) {
  const env = { ...(options.env || process.env) };
  delete env.LIGHTLAG_RECORD;
  return cp.spawnSync(command, args, { ...options, env, timeout: limits.programMs });
}
module.exports = { start };
