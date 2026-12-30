'use strict';
// The world each story runs in: a fresh game page per scenario, in one of two engines.
//   jsdom    (default) the game in Node with a standard DOM; fast, used for every story.
//   firefox  the game in Playwright's headless Firefox; used for the screens, which it
//            photographs into tests/out/<name>.png with a <name>.json verdict beside it, and
//            compares with the screen's approved baseline (tests/screens.js).
//            SCREEN_BROWSER=chromium uses Chromium instead (run-tests.sh runs each browser of a
//            list in turn, a second one into tests/out/<browser>/); CHROMIUM_PATH: a Chrome that is
//            not Playwright's own, whose baselines are kept apart as chromium-host.
// Steps reach into the page with this.play(fn, ...args): fn's source runs inside the game
// (so it cannot use variables from the step), args and the result travel as JSON.
const { setWorldConstructor, World, Before, After, AfterAll, setDefaultTimeout, Status } = require('@cucumber/cucumber');
const fs = require('fs'), path = require('path');
const harness = require('../../harness');
const screens = require('../../screens');
const record = require('../../record');
const limits = require('../../limits');

const STORY_JS = 'tests/stories/page/story.js', PAGE_JS = [STORY_JS, 'tests/stories/page/encyclopedia.js', 'tests/stories/page/map.js', 'tests/stories/page/marks.js'];
const OUT = process.env.SHOTS_OUT || path.join(harness.ROOT, 'tests', 'out'); // run-tests.sh: tests/out/<browser> for a second browser
const LABEL = process.env.SHOTS_LABEL || 'tests/out';
const SEED = () => +process.env.TEST_SEED || 1;
setDefaultTimeout(limits.stepMs);
// A worker of a measuring run keeps its own coverage record (tests/record.js), before anything of the game is compiled
if (process.env.LIGHTLAG_RECORD) record.keep(process.env.LIGHTLAG_RECORD);

class JsdomEngine {
  get name() { return 'jsdom'; }
  async open({ width, height }) { this.g = harness.load({ seed: SEED(), width, height, scripts: PAGE_JS }); this.errors = this.g.errors; this.slips = this.g.slips; }
  async play(fn, args) { return this.g.play(fn, ...args); }
  drawing(fn) { return this.g.drawing(fn); } // each word and box the canvas was asked for while fn ran, in order (tests/harness.js)
  async resize(width, height) {
    this.g.play((w, h) => { innerWidth = w; innerHeight = h; dispatchEvent(new Event('resize')); }, width, height);
  }
  async screenshot() { return null; }
  async close() { if (this.g) this.g.close(); }
}

let firefox = null; // one browser per worker process, a fresh context per scenario
const BROWSER = (process.env.SCREEN_BROWSER || 'firefox').split(/[ ,]+/)[0]; // run-tests.sh runs each of a list in turn
const launch = () => BROWSER === 'chromium'
  ? require('playwright').chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  : require('playwright').firefox.launch();
class BrowserEngine {
  get name() { return 'firefox'; }
  get browser() { return screens.baselineBrowser(BROWSER); }
  async open({ width, height }) {
    this.errors = []; this.slips = []; // Firefox draws for real; its own errors stand in for slips
    if (!firefox) firefox = await launch();
    this.context = await firefox.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    this.context.setDefaultTimeout(limits.screenStepMs); // Playwright's own 30 s for goto and screenshot are less than the step's
    // serve the game from the work tree; nothing else is reachable
    await this.context.route('**/*', route => {
      const url = new URL(route.request().url());
      const file = path.join(harness.ROOT, decodeURIComponent(url.pathname));
      if (url.hostname !== 'lightlag.test') return route.abort();
      if (!file.startsWith(harness.ROOT + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
      return route.fulfill({ path: file });
    });
    const page = this.page = await this.context.newPage();
    page.on('console', m => { if (m.type() === 'error') this.errors.push(m.text()); });
    page.on('pageerror', e => this.errors.push(String(e && e.stack || e)));
    await page.addInitScript({ content: harness.prelude(SEED()) });
    await page.goto('http://lightlag.test/index.html');
    // Load every font face now. The canvas does not wait for a face it has not used yet: a frame
    // drawn before "LL Figures" arrives shows its digits in the fallback, so the same screen
    // came out slightly different from run to run.
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load())));
    for (const f of PAGE_JS) await page.addScriptTag({ path: path.join(harness.ROOT, f) });
  }
  async play(fn, args) {
    return this.page.evaluate(async ([src, args]) => {
      const r = await (0, eval)(`(${src})`)(...args);
      return r === undefined ? undefined : JSON.parse(JSON.stringify(r));
    }, [String(fn), args]);
  }
  async resize(width, height) { await this.page.setViewportSize({ width, height }); }
  async screenshot(file) { return this.page.screenshot(file ? { path: file } : {}); }
  // Says why a picture looks blank (too few colours, or too little contrast), or null.
  async blank(png) {
    return this.page.evaluate(async b64 => {
      const img = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), ch => ch.charCodeAt(0))], { type: 'image/png' }));
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, colours = new Set(), lum = [];
      for (let y = 0; y < c.height; y += 12) for (let x = 0; x < c.width; x += 12) {
        const i = (y * c.width + x) * 4; colours.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); lum.push((d[i] + d[i + 1] + d[i + 2]) / 3);
      }
      const mean = lum.reduce((a, b) => a + b, 0) / lum.length, v = lum.reduce((a, b) => a + (b - mean) ** 2, 0) / lum.length;
      return colours.size < 25 || v < 4 ? `looks blank (${colours.size} colours, variance ${v.toFixed(1)})` : null;
    }, png.toString('base64'));
  }
  async close() { if (this.context) await this.context.close(); }
}
AfterAll(async () => { if (firefox) await firefox.close(); });

class StoryWorld extends World {
  constructor(options) {
    super(options);
    this.engine = this.parameters.engine === 'firefox' ? new BrowserEngine() : new JsdomEngine();
    this.window = { width: 1400, height: 850 };
    this.cast = null; // the captain, once a step names them
  }
  play(fn, ...args) { return this.engine.play(fn, args); }
}
setWorldConstructor(StoryWorld);

// Screen scenarios are tagged @screen plus one tag naming the picture, e.g. @market.
const shotName = tags => tags.includes('@screen') ? (tags.find(t => t !== '@screen' && t !== '@long') || '').slice(1) : null;

Before(async function ({ pickle }) {
  this.shot = shotName(pickle.tags.map(t => t.name));
  await this.engine.open(this.window);
});

// After each story, once its page is closed, a measuring worker writes its record out if it has played enough.
// This hook is defined first, so it runs last, after the hooks of the steps.
After(async function (scenario) {
  try { await closed.call(this, scenario); } finally { await record.storyEnded(); }
});
async function closed({ pickle, result }) {
  const e = this.engine;
  let blank = null, change = null;
  try {
    const failed = result.status !== Status.PASSED || e.errors.length > 0 || e.slips.length > 0;
    if (this.shot && e.name === 'firefox') {
      fs.mkdirSync(OUT, { recursive: true });
      const png = await e.screenshot(path.join(OUT, `${this.shot}.png`));
      blank = await e.blank(png);
      change = await screens.compare(this.shot, png, e.browser);
      const problems = [...(result.message ? [result.message.split('\n')[0]] : []), ...(blank ? [blank] : []), ...(change.message ? [change.message] : []), ...e.errors.slice(0, 5)];
      fs.writeFileSync(path.join(OUT, `${this.shot}.json`), JSON.stringify({
        name: this.shot, scenario: pickle.name, ok: !failed && !blank && change.status !== 'changed', ...this.window, browser: e.browser,
        baseline: change.status, ...(change.status === 'changed' ? { change: { pixels: change.pixels, share: change.share, box: change.box } } : {}), problems
      }, null, 1) + '\n');
    } else if (failed && e.name === 'firefox') this.attach(await e.screenshot(), 'image/png');
  } finally { await e.close(); }
  if (e.slips.length) throw new Error(`The canvas was asked to draw ${e.slips.length} slip(s):\n  ${e.slips.slice(0, 5).join('\n  ')}`);
  if (e.errors.length) throw new Error(`The game logged ${e.errors.length} error(s):\n  ${e.errors.slice(0, 5).join('\n  ')}`);
  if (blank) throw new Error(`${LABEL}/${this.shot}.png ${blank}`);
  if (change && change.status === 'changed') throw new Error(`The ${this.shot} screen ${change.message}`);
  if (change && change.status === 'new') this.log(change.message);
}

module.exports = { OUT };
