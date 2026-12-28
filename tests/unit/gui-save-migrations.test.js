'use strict';
// Browser persistence: keep the original, refuse newer saves, and do not save failed imports.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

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
