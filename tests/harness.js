'use strict';
// Loads the real game scripts into an isolated Node VM with a stub DOM/canvas,
// so game logic, simulation and UI rendering can be tested without a browser.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const FILES = ['data', 'galaxy', 'universe', 'flight', 'render', 'ui', 'main'];

// Canvas 2D context stub: accepts any call/property, never throws.
function anyFn() {
  return new Proxy(function () { }, {
    get: (t, k) => k === 'measureText' ? () => ({ width: 50 }) : k === Symbol.toPrimitive ? () => 0 : anyFn(),
    apply: () => anyFn(), set: () => true
  });
}
function el(id) {
  return {
    id, classList: { add() { }, remove() { }, contains: () => false }, style: {}, innerHTML: '', dataset: {}, value: '',
    addEventListener() { }, appendChild() { }, remove() { }, insertAdjacentHTML() { },
    querySelector: () => el(), querySelectorAll: () => [], focus() { }, getContext: () => anyFn(), width: 100, height: 100
  };
}
function seeded(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// VM objects carry foreign prototypes; copy results into this realm.
const plain = v => v === undefined || typeof v === 'function' ? v : JSON.parse(JSON.stringify(v));

// Returns { run(code), ctx, els, errors } with a fresh game loaded.
function load(opts = {}) {
  const seed = opts.seed != null ? opts.seed : (+process.env.TEST_SEED || 1);
  const els = {}, store = {};
  const M = Object.create(Math); M.random = seeded(seed);
  const D = function (...a) { return new Date(...a); }; D.now = () => 1700000000000 + seed;
  const ctx = {
    console, Math: M, Date: D, JSON, Object, Array, Set, Map, String, Number, Boolean, Error, TypeError, RegExp, Symbol, Proxy, Promise,
    parseFloat, parseInt, isNaN, isFinite, Infinity, NaN,
    encodeURIComponent, decodeURIComponent, escape, unescape,
    btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'),
    document: { getElementById: id => els[id] || (els[id] = el(id)), createElement: () => el(), body: el('body') },
    innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1, addEventListener() { }, performance: { now: () => 0 },
    requestAnimationFrame() { }, setTimeout() { }, navigator: {},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8'), ctx, { filename: `js/${f}.js` });
  return { ctx, els, store, seed, run: code => plain(vm.runInContext(code, ctx, { filename: 'test-snippet' })) };
}

// Text a player would see in the current overlay panel.
const panelHTML = g => g.els.panel ? g.els.panel.innerHTML : '';
// Flags rendering slips like "undefined", "NaN" or "[object Object]" in visible HTML.
function badText(html) {
  const text = html.replace(/<[^>]*>/g, ' ');
  const m = text.match(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|Infinity/);
  return m ? text.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\s+/g, ' ') : null;
}
module.exports = { load, panelHTML, badText, ROOT };
