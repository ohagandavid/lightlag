'use strict';
// Loads the real game into jsdom (a standard DOM for Node) so its logic, simulation and UI
// can be tested without a browser: index.html is parsed for real, its scripts run in order,
// and clicks and key presses reach the game's own event handlers.
//
// jsdom leaves out two things a game needs, and they are stubbed here, nothing else:
//   - canvas drawing: getContext('2d') returns an object that accepts any call;
//   - the clock: see prelude() below, which the browser engine uses too.
// The stories (tests/stories) and the unit tests (tests/unit) both load the game through here.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
// The scripts index.html loads, in its order; a missing file fails here, loudly.
const SCRIPTS = [...INDEX.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const compiled = new Map();
const compile = file => {
  if (!compiled.has(file)) compiled.set(file, new vm.Script(fs.readFileSync(path.join(ROOT, file), 'utf8'), { filename: file }));
  return compiled.get(file);
};

// Seeded Math.random (mulberry32). Runs inside the page, so it must stay self-contained.
function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// The page's clock. Date.now() is fixed; requestAnimationFrame only queues, so nothing moves
// until a test calls window.__frames(n, ms), which runs the game's real main loop n times,
// ms apart; performance.now() reads that same clock. Runs inside the page: self-contained.
function installClock(dateNow) {
  Date.now = () => dateNow;
  let now = 0, queue = [];
  window.requestAnimationFrame = cb => { queue.push(cb); return queue.length; };
  window.cancelAnimationFrame = () => { };
  Object.defineProperty(performance, 'now', { value: () => now, configurable: true });
  window.__frames = (n = 1, ms = 1000 / 60) => {
    for (let i = 0; i < n; i++) { now += ms; const due = queue; queue = []; for (const cb of due) cb(now); }
    return now;
  };
}
const EPOCH = 1700000000000; // Date.now() is EPOCH + seed, in both engines
// Script that sets up the page before the game's own scripts, the same in jsdom and Firefox.
const prelude = seed => `(${seedRandom})(${seed}); (${installClock})(${EPOCH + seed});`;

// Canvas 2D context stub: accepts any call or property, never throws.
function anyFn() {
  return new Proxy(function () { }, {
    get: (t, k) => k === 'measureText' ? () => ({ width: 50 }) : k === Symbol.toPrimitive ? () => 0 : anyFn(),
    apply: () => anyFn(), set: () => true
  });
}

// Values crossing from the game's realm come back as plain JSON data.
const plain = v => v === undefined || typeof v === 'function' ? v : JSON.parse(JSON.stringify(v));
// Errors from the game's realm, rethrown as ordinary Node errors with the game's stack.
const rethrow = e => { const err = new Error(e && e.message || String(e)); if (e && e.stack) err.stack = e.stack; throw err; };

// Returns a fresh game. opts.seed seeds the randomness (default TEST_SEED or 1); opts.scripts
// adds scripts to run after the game's own (paths relative to the repo root); opts.width and
// opts.height size the window (default 1600 x 900).
//   run(code)          evaluates a string of code in the game, returns plain data
//   play(fn, ...args)  runs a function in the game (its source, so no closures), returns plain data
//   frames(n, ms)      runs the game's main loop n times, ms apart (default 1/60 s)
//   window, document, els (elements by id), store (localStorage as an object), errors, close()
function load(opts = {}) {
  const seed = opts.seed != null ? opts.seed : (+process.env.TEST_SEED || 1);
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('error', (...a) => { errors.push(a.map(String).join(' ')); console.error(...a); });
  virtualConsole.on('warn', (...a) => console.warn(...a));
  virtualConsole.on('log', (...a) => console.log(...a));
  virtualConsole.on('jsdomError', e => { errors.push(String(e && e.message || e)); console.error('jsdom:', e && e.message || e); });
  const dom = new JSDOM(INDEX, {
    url: 'https://lightlag.test/index.html', runScripts: 'outside-only', virtualConsole,
    beforeParse(w) {
      w.HTMLCanvasElement.prototype.getContext = () => anyFn();
      w.setTimeout = () => 0; w.clearTimeout = () => { }; w.setInterval = () => 0; w.clearInterval = () => { };
      for (const [k, v] of [['innerWidth', opts.width || 1600], ['innerHeight', opts.height || 900], ['devicePixelRatio', 1]]) Object.defineProperty(w, k, { value: v, configurable: true, writable: true });
    }
  });
  const window = dom.window, document = window.document, ctx = dom.getInternalVMContext();
  vm.runInContext(prelude(seed), ctx, { filename: 'prelude' });
  for (const f of SCRIPTS.concat(opts.scripts || [])) compile(f).runInContext(ctx);
  const ls = window.localStorage, parseInGame = vm.runInContext('JSON.parse', ctx);
  const keys = () => Array.from({ length: ls.length }, (_, i) => ls.key(i));
  return {
    window, document, ctx: window, seed, errors,
    els: new Proxy({}, { get: (_, id) => typeof id === 'string' ? document.getElementById(id) : undefined }),
    store: new Proxy({}, {
      get: (_, k) => typeof k === 'string' ? ls.getItem(k) ?? undefined : undefined,
      set: (_, k, v) => { ls.setItem(k, String(v)); return true; },
      deleteProperty: (_, k) => { ls.removeItem(k); return true; },
      has: (_, k) => ls.getItem(k) !== null,
      ownKeys: () => keys(),
      getOwnPropertyDescriptor: (_, k) => ls.getItem(k) === null ? undefined : { value: ls.getItem(k), enumerable: true, configurable: true, writable: true }
    }),
    run(code) { try { return plain(vm.runInContext(code, ctx, { filename: 'test-snippet' })); } catch (e) { rethrow(e); } },
    play(fn, ...args) {
      let r;
      try { r = vm.runInContext(`(${fn})`, ctx, { filename: 'story-step' })(...parseInGame(JSON.stringify(args))); }
      catch (e) { rethrow(e); }
      return r && typeof r.then === 'function' ? Promise.resolve(r).then(plain, rethrow) : plain(r);
    },
    frames: (n = 1, ms) => window.__frames(n, ms),
    close: () => window.close()
  };
}

// Text a player would see in the current overlay panel.
const panelHTML = g => g.els.panel ? g.els.panel.innerHTML : '';
// Flags rendering slips like "undefined", "NaN" or "[object Object]" in visible HTML.
function badText(html) {
  const text = html.replace(/<[^>]*>/g, ' ');
  const m = text.match(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|Infinity/);
  return m ? text.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\s+/g, ' ') : null;
}
module.exports = { load, prelude, panelHTML, badText, seedRandom, anyFn, EPOCH, SCRIPTS, ROOT };
