'use strict';
// Cucumber profiles for the stories in tests/stories (run by ./run-tests.sh):
//   stories  every story in jsdom; screens included (staged and checked, no pictures)
//   screens  the @screen stories in a headless browser (SCREEN_BROWSER), photographed into tests/out/
//   soak     the @long examples of the long haul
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
  screens: { ...common, tags: '@screen', format: out('screens'), worldParameters: { engine: 'firefox' }, parallel: Math.min(workers, 3) },
  soak: { ...common, tags: '@long', format: out('soak'), parallel: workers }
};
