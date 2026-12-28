'use strict';
// When a career posts the captain's papers (the 'papers' notice, js/port), as
// tests/stories/who-you-are.feature words the rule. Played with the folders up to js/port
// loaded and no page.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

test('A new career posts its papers exactly once, after the ship has tried to dock, and a loaded career posts none', () => {
  const g = part('port');
  g.run(`const HEARD = [], POSTED = [];
    const berth = PORT.berth;
    PORT.berth = l => { HEARD.push('tried to dock'); return berth(l); };
    listen('papers', p => { HEARD.push('papers'); POSTED.push(p); });`);
  g.run('beginCareer(21)');
  assert.deepEqual(g.run('HEARD'), ['tried to dock', 'papers']);
  assert.deepEqual(g.run('POSTED[0]'), g.run('captainsPapers()'), 'what is posted is the papers');
  // later dockings post none
  g.run('PORT.castOff(); arrive(locById(G.p.lastDock))');
  assert.equal(g.run('POSTED.length'), 1);
  // nor does a career taken up from its save
  g.run('HEARD.length = 0; applySave(JSON.parse(JSON.stringify(G)))');
  assert.deepEqual(g.run('HEARD'), []);
  // a start with no berth still has its papers
  g.run('PORT.berth = () => { HEARD.push(\'refused\'); return false; }; beginCareer(5)');
  assert.deepEqual(g.run('HEARD'), ['refused', 'papers']);
});
