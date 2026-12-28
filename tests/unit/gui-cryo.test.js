'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load, panelHTML } = require('../harness');

test('The outfitter and crew console agree on the next jump after installing and removing beds', () => {
  const g = load();
  g.run("startNew(424242); ACT.tab('outfit')");
  assert.match(panelHTML(g), /Cryobed Module/);
  g.run("document.querySelector('[data-a=cryo]').click(); UI.ship('crew')");
  assert.match(panelHTML(g), /2 of 5 cryobeds in use \(including yours\).*0 rations a day/);
  g.run("ACT.tab('outfit'); document.querySelector('[data-a=uncryo]').click(); UI.ship('crew')");
  assert.match(panelHTML(g), /0 of 0 cryobeds in use.*1 ration a day/);
});
