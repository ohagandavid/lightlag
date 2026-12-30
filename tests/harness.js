'use strict';
// Loads the real game into jsdom (a standard DOM for Node) so its logic, simulation and UI
// can be tested without a browser: index.html is parsed for real, its scripts run in order,
// and clicks and key presses reach the game's own event handlers.
//
// jsdom leaves out two things a game needs, and they are stubbed here, nothing else:
//   - canvas drawing: getContext('2d') returns an object that accepts any call;
//   - the clock: see prelude() below, which the browser engine uses too.
// The stories (tests/stories) load the game through here, and so do the unit tests (tests/unit):
// those of the GUI as a page with load(), those of the rules a part at a time with part().
const fs = require('fs'), path = require('path'), vm = require('vm');
const { JSDOM, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
// The scripts index.html loads, in its order; a missing file fails here, loudly.
const SCRIPTS = [...INDEX.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
// The game's scripts are compiled once and kept. A measuring worker (tests/record.js) lets its record go
// now and then, and then forget() makes the scripts compile anew, from a source V8 has not seen (a comment
// with a number at the end): V8 keeps no counts for blocks of a script that was compiled before the record
// began, and would call every function in it run.
const compiled = new Map();
let generation = 0, games = 0;
const kept = new Map(); // the games shared() keeps between stories
const compile = file => {
  if (!compiled.has(file)) compiled.set(file, new vm.Script(fs.readFileSync(path.join(ROOT, file), 'utf8') + (generation ? `\n//${generation}` : ''), { filename: file }));
  return compiled.get(file);
};
// How many games (pages and bare parts) have been loaded so far, for the record to count.
const loaded = () => games;
// Forgets the compiled scripts and the shared games: the next game compiles its scripts anew.
const forget = () => { compiled.clear(); kept.clear(); generation++; };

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

// Canvas 2D context stub: accepts any call or property and never throws, but notes drawing
// slips in `slips` (when given): a number that is NaN or Infinity, a circle or gradient with a
// negative radius (a real browser throws on those), and text reading "undefined", "NaN" and the
// like. Each slip is noted once per game, as "method: what", e.g. 'arc: argument 3 is NaN'.
const SLIP = /\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|Infinity/;
const RADII = { arc: [2], ellipse: [2, 3], arcTo: [4], createRadialGradient: [2, 5] };
function canvasSlips(name, args) {
  const out = [], num = n => typeof n === 'number';
  args.forEach((a, i) => { if (num(a) && !Number.isFinite(a)) out.push(`argument ${i} is ${a}`); });
  for (const i of RADII[name] || []) if (num(args[i]) && args[i] < 0) out.push(`radius ${+args[i].toFixed(2)} is negative`);
  if ((name === 'fillText' || name === 'strokeText') && SLIP.test(String(args[0]))) out.push(`text "${String(args[0]).slice(0, 80)}"`);
  if (name === 'addColorStop' && SLIP.test(String(args[1]))) out.push(`colour "${String(args[1]).slice(0, 60)}"`);
  return out;
}
function anyFn(slips, name) {
  const note = why => { if (slips && !slips.includes(why)) slips.push(why); };
  return new Proxy(function () { }, {
    get: (t, k) => k === 'measureText' ? () => ({ width: 50 }) : k === Symbol.toPrimitive ? () => 0 : anyFn(slips, String(k)),
    apply: (t, self, args) => { if (slips) for (const w of canvasSlips(name, args)) note(`${name}: ${w}`); return anyFn(slips); },
    set: (t, k, v) => {
      if ((typeof v === 'number' && !Number.isFinite(v)) || (typeof v === 'string' && SLIP.test(v))) note(`${String(k)} set to ${String(v).slice(0, 60)}`);
      return true;
    }
  });
}

// The canvas of load({ pixels: true }): anyFn, but with a pixel buffer for createImageData, and a note
// of the calls a test may want to read back.
const NOTED = ['createImageData', 'putImageData', 'drawImage', 'rotate', 'translate', 'createLinearGradient', 'createRadialGradient'];
function pixelContext(slips, painted, calls) {
  const base = anyFn(slips);
  return new Proxy(base, {
    get(t, k) {
      if (typeof k !== 'string' || !NOTED.includes(k)) return t[k];
      return (...args) => {
        calls.push([k, args]);
        if (k === 'createImageData') return { width: args[0], height: args[1], data: new Uint8ClampedArray(args[0] * args[1] * 4) };
        if (k === 'putImageData') { painted.push(args[0]); return undefined; }
        return t[k](...args);
      };
    },
    set: (t, k, v) => Reflect.set(t, k, v)
  });
}

// The canvas: anyFn, but while g.drawing(fn) runs (note.list is an array) it notes each fillText and fillRect as
// it is made, with the font and the alignment in force then, so that a test can read where the game wrote its
// words. Outside g.drawing() (note.list is null) it notes nothing and keeps nothing.
function drawnContext(slips, note) {
  const base = anyFn(slips), now = { font: '', textAlign: 'start' };
  return new Proxy(base, {
    get(t, k) {
      if (!note.list) return t[k];
      if (k === 'fillText') return (text, x, y, maxWidth) => { note.list.push({ op: 'fillText', text, x, y, maxWidth, font: now.font, align: now.textAlign }); return t[k](text, x, y, maxWidth); };
      if (k === 'fillRect') return (x, y, w, h) => { note.list.push({ op: 'fillRect', x, y, w, h }); return t[k](x, y, w, h); };
      return t[k];
    },
    set: (t, k, v) => { if (k in now) now[k] = v; return Reflect.set(t, k, v); }
  });
}

// Values crossing from the game's realm come back as plain JSON data.
const plain = v => v === undefined || typeof v === 'function' ? v : JSON.parse(JSON.stringify(v));
// Errors from the game's realm, rethrown as ordinary Node errors with the game's stack.
const rethrow = e => { const err = new Error(e && e.message || String(e)); if (e && e.stack) err.stack = e.stack; throw err; };

// Returns a fresh game. opts.seed seeds the randomness (default TEST_SEED or 1); opts.scripts
// adds scripts to run after the game's own (paths relative to the repo root); opts.width and
// opts.height size the window (default 1600 x 900). opts.pixels gives the canvas a pixel buffer: its
// createImageData hands back { width, height, data: Uint8ClampedArray } as a browser's does, so Astra's
// painters run in full and are not skipped; everything else on the canvas stays as it was. Then:
//   painted        every image putImageData was given, { width, height, data }, in order
//   drawing(fn)    runs fn and returns each fillText { op, text, x, y, maxWidth, font, align } and fillRect { op, x, y, w, h }
//                  the canvas was asked for while it ran, in order; outside it the canvas notes nothing
//   calls          each call to createImageData, putImageData, drawImage, rotate, translate, and the two
//                  gradients: [name, [arguments]], in order (clear it with calls.length = 0)
//   run(code)          evaluates a string of code in the game, returns plain data
//   play(fn, ...args)  runs a function in the game (its source, so no closures), returns plain data
//   frames(n, ms)      runs the game's main loop n times, ms apart (default 1/60 s)
//   window, document, els (elements by id), store (localStorage as an object), errors, close()
//   slips: drawing slips the canvas noticed so far (see anyFn); empty when all is well
function load(opts = {}) {
  const seed = opts.seed != null ? opts.seed : (+process.env.TEST_SEED || 1);
  games++;
  const errors = [], slips = [], painted = [], calls = [], note = { list: null };
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('error', (...a) => { errors.push(a.map(String).join(' ')); console.error(...a); });
  virtualConsole.on('warn', (...a) => console.warn(...a));
  virtualConsole.on('log', (...a) => console.log(...a));
  virtualConsole.on('jsdomError', e => { errors.push(String(e && e.message || e)); console.error('jsdom:', e && e.message || e); });
  const dom = new JSDOM(INDEX, {
    url: 'https://lightlag.test/index.html', runScripts: 'outside-only', virtualConsole,
    beforeParse(w) {
      w.HTMLCanvasElement.prototype.getContext = () => opts.pixels ? pixelContext(slips, painted, calls) : drawnContext(slips, note);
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
    window, document, ctx: window, seed, errors, slips, painted, calls,
    drawing(fn) { const list = note.list = []; try { fn(); } finally { note.list = null; } return list; },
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

// Loads only some of the game's folders (js/<folder>/, in the page's order) into a bare JavaScript
// context: no window, no document, no canvas, no storage, no frames. A part of the game that runs
// here stands on its own. opts.seed seeds Math.random and fixes Date.now() as load() does, so a
// run plays out the same way every time.
//   scripts            the scripts that were loaded
//   run(code), play(fn, ...args)   as load()
function bare(folders, opts = {}) {
  games++;
  const seed = opts.seed != null ? opts.seed : (+process.env.TEST_SEED || 1);
  // an ordinary global object, as jsdom's own is: a context wrapped round a sandbox object looks
  // every global name up through it, and the galaxy creator ran at half the speed there
  const ctx = vm.createContext(vm.constants.DONT_CONTEXTIFY);
  vm.runInContext(`(${seedRandom})(${seed}); Date.now = () => ${EPOCH + seed};`, ctx, { filename: 'prelude' });
  const scripts = SCRIPTS.filter(f => folders.some(d => f.startsWith(`js/${d}/`)));
  for (const f of scripts) compile(f).runInContext(ctx);
  const parseInGame = vm.runInContext('JSON.parse', ctx);
  return {
    scripts,
    run(code) { try { return plain(vm.runInContext(code, ctx, { filename: 'test-snippet' })); } catch (e) { rethrow(e); } },
    play(fn, ...args) {
      try { return plain(vm.runInContext(`(${fn})`, ctx, { filename: 'story-step' })(...parseInGame(JSON.stringify(args)))); }
      catch (e) { rethrow(e); }
    }
  };
}
// The game's folders, in the order the page loads them.
const FOLDERS = [...new Set(SCRIPTS.map(f => f.split('/').slice(0, 2).join('/')).filter(f => !f.endsWith('.js')))].map(f => f.slice(3));
// One part of the game, by name: its folder and the folders that one builds on (those the page
// loads before it; js/README.md has the plan), in a bare context as bare() makes it.
// part('galaxy') is the galaxy creator with the toolbox and the catalogue, and nothing else.
// A unit test of the rules loads its part this way (tests/unit; tests/README.md). The drawing
// and the GUI are parts too, but they need the page, so they are refused here: load() runs them.
const PAGED = ['render', 'gui'];
function part(name, opts) {
  const i = FOLDERS.indexOf(name);
  if (i < 0) throw new Error(`The game has no part "${name}". Its parts are ${FOLDERS.join(', ')}.`);
  if (PAGED.includes(name)) throw new Error(`The part "${name}" needs the page (its canvas, keys, and storage). Load the whole page with load().`);
  return bare(FOLDERS.slice(0, i + 1), opts);
}

// A part that a step file keeps between its stories, one game for the name, until forget() (the record being
// written out) lets it go; a step that plays only reads can share one this way instead of loading its own.
const shared = (name, opts) => { if (!kept.has(name)) kept.set(name, part(name, opts)); return kept.get(name); };

// Text a player would see in the current overlay panel.
const panelHTML = g => g.els.panel ? g.els.panel.innerHTML : '';
// Flags rendering slips like "undefined", "NaN" or "[object Object]" in visible HTML.
function badText(html) {
  const text = html.replace(/<[^>]*>/g, ' ');
  const m = text.match(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|Infinity/);
  return m ? text.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\s+/g, ' ') : null;
}
module.exports = { load, bare, part, shared, loaded, forget, prelude, panelHTML, badText, seedRandom, anyFn, canvasSlips, EPOCH, SCRIPTS, FOLDERS, ROOT };
