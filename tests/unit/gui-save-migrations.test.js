'use strict';
// Browser persistence: keep the original, refuse newer saves, and do not save failed imports.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const NOT_SAVED = 'This career is not being saved in this browser. Use Export in the menu to keep it.';
const NEWER_HELD = 'This browser holds a career from a newer version of Lightlag, so this one is not being saved. Use Export in the menu to keep it.';
const toasts = g => g.run(`[...document.querySelectorAll('#toast div')].map(d => d.textContent)`);
const said = (g, text) => toasts(g).filter(t => t === text).length;
// The browser refuses to write: every key, or only the one named.
const refuse = (g, key) => g.run(`(() => { const set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (${JSON.stringify(key || null)} === null || k === ${JSON.stringify(key || null)}) throw new Error('quota'); return set.call(this, k, v); }; })()`);

test('a compatible browser save upgrades and keeps its exact original text', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const old = g.run(`(() => { const raw = JSON.parse(localStorage.getItem(SAVE_KEY)); raw.v = 2;
      delete raw.log; raw.p.credits = 12345; return JSON.stringify(raw); })()`);
    g.store['lightlag.save.v3'] = old;
    assert.equal(g.run('loadGame()'), true);
    assert.equal(g.run('G.v'), 3);
    assert.equal(g.run('G.p.credits'), 12345);
    assert.equal(g.store['lightlag.save.v3.pre-schema-3'], old);
    assert.equal(JSON.parse(g.store['lightlag.save.v3']).v, 3);
    g.run('autosave()');
    assert.equal(g.store['lightlag.save.v3.pre-schema-3'], old);
  } finally { g.close(); }
});
test('a future browser save cannot be loaded or overwritten by autosave', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const before = g.run('JSON.stringify(G)');
    const future = JSON.stringify({ ...JSON.parse(before), v: 99 });
    g.store['lightlag.save.v3'] = future;
    assert.equal(g.run('loadGame()'), false);
    assert.equal(g.run('JSON.stringify(G)'), before);
    assert.equal(g.run('autosave()'), false);
    assert.equal(g.store['lightlag.save.v3'], future);
  } finally { g.close(); }
});

test('an automatic save that cannot be kept tells the captain once to use Export', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    refuse(g);
    assert.equal(g.run('autosave()'), false);
    assert.equal(said(g, NOT_SAVED), 1);
    g.run('autosave(); autosave()');
    assert.equal(said(g, NOT_SAVED), 1);
  } finally { g.close(); }
});
test('a new game begun after a failed automatic save tells the captain once again', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    refuse(g);
    g.run('autosave(); autosave()');
    g.run('startNew(22); ACT.undock(); autosave(); autosave()');
    assert.equal(said(g, NOT_SAVED), 2);
  } finally { g.close(); }
});
test('a failed backup of an older save tells the captain once to use Export', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const old = g.run(`(() => { const raw = JSON.parse(localStorage.getItem(SAVE_KEY)); raw.v = 2; return JSON.stringify(raw); })()`);
    g.store['lightlag.save.v3'] = old;
    refuse(g, 'lightlag.save.v3.pre-schema-3');
    g.run('loadGame(); autosave()');
    assert.equal(said(g, NOT_SAVED), 1);
    assert.equal(g.store['lightlag.save.v3'], old);
  } finally { g.close(); }
});
test('a load whose save cannot be written tells the captain once, and the first dock after it stays quiet', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const text = g.store['lightlag.save.v3'];
    refuse(g);
    assert.equal(g.run('loadGame()'), true);
    assert.equal(said(g, NOT_SAVED), 1);
    g.run('autosave()');
    assert.equal(said(g, NOT_SAVED), 1);
    assert.equal(g.store['lightlag.save.v3'], text);
  } finally { g.close(); }
});
test('a new career next to a save from a newer version says once that it is not being saved', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const future = JSON.stringify({ ...JSON.parse(g.store['lightlag.save.v3']), v: 99 });
    g.store['lightlag.save.v3'] = future;
    g.run('startNew(22); ACT.undock(); autosave(); autosave()');
    assert.equal(said(g, NEWER_HELD), 1);
    assert.equal(g.store['lightlag.save.v3'], future);
  } finally { g.close(); }
});
test('the Save button says every time that a save from a newer version is held', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const future = JSON.stringify({ ...JSON.parse(g.store['lightlag.save.v3']), v: 99 });
    g.store['lightlag.save.v3'] = future;
    g.run('startNew(22); ACT.undock()');
    const before = said(g, NEWER_HELD);
    assert.equal(g.run('autosave(true)'), false);
    assert.equal(g.run('autosave(true)'), false);
    assert.equal(said(g, NEWER_HELD), before + 2);
    assert.equal(g.store['lightlag.save.v3'], future);
  } finally { g.close(); }
});
test('importing a newer career leaves the browser save as it was', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const kept = g.store['lightlag.save.v3'];
    const future = Buffer.from(JSON.stringify({ ...JSON.parse(kept), v: 99 })).toString('base64');
    g.run('UI.menu(); ACT.import()');
    g.run(`$panel.querySelector('textarea').value = ${JSON.stringify(future)}; ACT.doimport()`);
    assert.equal(g.store['lightlag.save.v3'], kept);
  } finally { g.close(); }
});
test('an import made after the first notice, into a browser that still refuses writes, says it once more for the imported career', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    const text = Buffer.from(g.store['lightlag.save.v3']).toString('base64');
    refuse(g);
    g.run('autosave()');
    assert.equal(said(g, NOT_SAVED), 1);
    g.run('UI.menu(); ACT.import()');
    g.run(`$panel.querySelector('textarea').value = ${JSON.stringify(text)}; ACT.doimport()`);
    g.run('autosave()');
    assert.equal(said(g, NOT_SAVED), 2);
  } finally { g.close(); }
});
test('a save that fails after one that worked in between is news again', () => {
  const g = load();
  try {
    g.run('startNew(21); ACT.undock()');
    g.run(`Storage.prototype.setItem = (function (set) { return function (k, v) { if (globalThis.__refuse) throw new Error('quota'); return set.call(this, k, v); }; })(Storage.prototype.setItem); globalThis.__refuse = true`);
    g.run('autosave()');
    assert.equal(said(g, NOT_SAVED), 1);
    g.run('globalThis.__refuse = false');
    assert.equal(g.run('autosave()'), true);
    g.run('globalThis.__refuse = true; autosave()');
    assert.equal(said(g, NOT_SAVED), 2);
  } finally { g.close(); }
});
