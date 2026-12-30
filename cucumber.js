'use strict';
// Cucumber profiles for the stories in tests/stories (run by ./run-tests.sh):
//   stories  every story in jsdom; screens included (staged and checked, no pictures)
//   screens  the @screen stories in a headless browser (SCREEN_BROWSER), photographed into tests/out/;
//            its steps have longer to finish (tests/stories/screens-support)
//   soak     the @long examples of the long haul
// Every worker the run forks gets this process's environment, so the limit on how much memory the game may
// fill goes into it here, once (a run that a story starts must not add it twice): at the limit a worker tidies up.
const limits = require('./tests/limits'), heap = `--max-old-space-size=${limits.heapMB}`;
if (!(process.env.NODE_OPTIONS || '').split(/\s+/).includes(heap)) process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, heap].filter(Boolean).join(' ');
const common = {
  paths: ['tests/stories/**/*.feature'],
  require: ['tests/stories/support/**/*.js', 'tests/stories/steps/**/*.js'],
  strict: true,
  formatOptions: { snippetInterface: 'async-await' }
};
// the screens' report goes beside their pictures (tests/out/<browser>/ for a second browser)
const out = name => ['./tests/stories/formatter.js',
  `html:${(name === 'screens' && process.env.SHOTS_OUT) || process.env.LIGHTLAG_OUT || 'tests/out'}/${name}.html`];
// one worker per spare CPU; Firefox workers are heavier, so at most three of those
const workers = Math.max(1, Math.min(6, require('os').availableParallelism() - 1));

module.exports = {
  default: { ...common, tags: 'not @long', format: out('stories'), parallel: workers },
  stories: { ...common, tags: 'not @long', format: out('stories'), parallel: workers },
  screens: { ...common, require: [...common.require, 'tests/stories/screens-support/*.js'], tags: '@screen', format: out('screens'), worldParameters: { engine: 'firefox' }, parallel: Math.min(workers, 3) },
  soak: { ...common, tags: '@long', format: out('soak'), parallel: workers }
};
