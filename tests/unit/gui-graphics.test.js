'use strict';
// Graphics are a browser preference, independent of the captain, the seed, and the flight.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const selected = g => g.document.querySelector('[data-a="graphics"][aria-pressed="true"]').dataset.v;
const choose = (g, mode) => g.document.querySelector(`[data-a="graphics"][data-v="${mode}"]`).click();
const key = (g, repeat = false) => g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'KeyL', repeat }));

test('the title and pause menu share one preference without resetting inputs or the career', t => {
  const g = load();
  t.after(() => g.close());
  assert.equal(selected(g), 'astra');
  g.els.seed.value = '424242';
  choose(g, 'classic');
  assert.equal(g.els.seed.value, '424242');
  assert.equal(selected(g), 'classic');
  assert.equal(g.store['lightlag.graphics'], 'classic');
  g.run('ACT.start(); ACT.undock(); UI.menu()');
  assert.equal(selected(g), 'classic');
  const saved = g.run('G');
  g.frames(2);
  assert.equal(g.run('astraTextures.size'), 0, 'Classic skips all Astra textures');
  choose(g, 'astra');
  assert.equal(g.store['lightlag.graphics'], 'astra');
  assert.equal(selected(g), 'astra');
  assert.equal(g.run('UI.open'), 'menu');
  g.frames(2);
  assert.ok(g.run('astraTextures.size') > 0, 'the paused view redraws immediately');
  key(g);
  assert.equal(selected(g), 'astra', 'the flight shortcut is ignored in a panel');
  assert.deepEqual(g.run('G'), saved);
  g.run('UI.close()');
  key(g); key(g, true);
  assert.equal(g.run('astra'), false);
  assert.equal(g.store['lightlag.graphics'], 'classic');
  key(g);
  assert.equal(g.els.toast.children.length, 1, 'repeated comparisons replace the previous notice');
  assert.equal(g.store['lightlag.graphics'], 'astra');
  assert.deepEqual(g.run('G'), saved);
});

test('a missing, invalid, or inaccessible preference still lets the captain switch', t => {
  const g = load();
  t.after(() => g.close());
  for (const value of ['classic', 'astra', 'unknown']) {
    g.store['lightlag.graphics'] = value;
    g.run('readGraphics(); UI.intro()');
    assert.equal(selected(g), value === 'classic' ? value : 'astra');
  }
  g.run("Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); readGraphics(); UI.intro()");
  choose(g, 'classic');
  assert.equal(selected(g), 'classic');
  assert.deepEqual(g.errors, []);
});

test('drawing the same flight in either mode leaves the simulation and its random stream alike', t => {
  function fly(mode) {
    const g = load();
    t.after(() => g.close());
    choose(g, mode);
    g.run('startNew(424242); ACT.undock(); INPUT.k.KeyW = true');
    g.frames(45);
    assert.deepEqual(g.slips, []);
    assert.deepEqual(g.errors, []);
    return g.run('[G, P.x, P.y, F.ents.map(e => [e.x, e.y]), R.f()]');
  }
  assert.deepEqual(fly('classic'), fly('astra'));
});
