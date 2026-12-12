'use strict';
// Console output for run-tests.sh: one line per scenario (✔ or ✖, feature and scenario name),
// then Cucumber's own summary with the details of anything that failed.
// The full story-by-story report goes to tests/out/*.html.
const { SummaryFormatter } = require('@cucumber/cucumber');

const MARK = { PASSED: '✔', FAILED: '✖', SKIPPED: '-', PENDING: '?', UNDEFINED: '?', AMBIGUOUS: '✖' };
const secs = t => t.seconds + t.nanos / 1e9;

class OneLineFormatter extends SummaryFormatter {
  static documentation = 'One line per scenario, then a summary of failures.';
  constructor(options) {
    super(options);
    const started = new Map();
    options.eventBroadcaster.on('envelope', env => {
      if (env.testCaseStarted) started.set(env.testCaseStarted.id, env.testCaseStarted.timestamp);
      if (!env.testCaseFinished || env.testCaseFinished.willBeRetried) return;
      const id = env.testCaseFinished.testCaseStartedId, a = this.eventDataCollector.getTestCaseAttempt(id);
      const status = a.worstTestStepResult.status, color = this.colorFns.forStatus(status);
      const took = secs(env.testCaseFinished.timestamp) - secs(started.get(id));
      this.log(`${color(MARK[status] || '?')} ${a.gherkinDocument.feature.name}: ${a.pickle.name}${took >= 2 ? ` (${took.toFixed(0)} s)` : ''}\n`);
    });
  }
}
module.exports = OneLineFormatter;
