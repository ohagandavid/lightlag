'use strict';
// The save key in this browser (js/gui, so the whole page is loaded): careers are saved under
// "lightlag.save.v3", and a career saved before the peoples were redrawn is neither loaded, nor
// overwritten, nor imported (tests/stories/galactic-species.feature, rule 24).
const test = require('node:test'), assert = require('node:assert/strict');
const { load, panelHTML } = require('../harness');

const toasts = g => g.run(`[...document.querySelectorAll('#toast div')].map(d => d.textContent)`);
const NOTE = 'This career is from a galaxy as it was before its peoples were redrawn. It cannot be loaded.';

test('Careers are saved under "lightlag.save.v3"; a career saved before that is neither loaded nor overwritten, and importing one is refused with a note', () => {
  assert.equal(load().run('SAVE_KEY'), 'lightlag.save.v3');
  // a career as the game saved it before this change: version 2, and no captain's species in its galaxy settings
  const before = load(); before.run('startNew(9); ACT.undock()');
  const old = before.run(`(() => { const g = JSON.parse(JSON.stringify(G)); g.v = 2; delete g.gen.species; delete g.species; return g; })()`);
  const oldText = JSON.stringify(old), exported = Buffer.from(unescape(encodeURIComponent(oldText)), 'binary').toString('base64');

  const g = load(); g.store['lightlag.save.v2'] = oldText;
  // not offered, and not loaded
  g.run('UI.intro()');
  assert.ok(!panelHTML(g).includes('data-a="continue"'), 'the title screen offers no Continue');
  assert.equal(g.run('loadGame()'), false);
  // a new career is saved beside it, and the old one is as it was
  g.run('startNew(21); ACT.undock()');
  assert.equal(g.store['lightlag.save.v2'], oldText, 'the old career is untouched');
  assert.ok(g.store['lightlag.save.v3'], 'the new career is saved under the new key');
  assert.notEqual(g.store['lightlag.save.v3'], oldText);
  // importing it is refused with a note, and the new career is as it was
  const kept = g.run('JSON.stringify(G)');
  g.run('UI.menu(); ACT.import()');
  g.run(`$panel.querySelector('textarea').value = ${JSON.stringify(exported)}; ACT.doimport()`);
  assert.ok(toasts(g).includes(NOTE), `the game said: ${JSON.stringify(toasts(g))}`);
  assert.equal(g.run('JSON.stringify(G)'), kept, 'nothing has changed');
});
