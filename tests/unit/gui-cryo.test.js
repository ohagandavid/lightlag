'use strict';
// What the screens say of cryobeds: rules 18 to 20 of tests/stories/cryobeds-and-hibernation.feature,
// each test titled with the rule's own sentence. They load the whole page, since the screens are
// the GUI's; the rules those screens speak of are tests/unit/cryo.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { load, panelHTML } = require('../harness');

const words = html => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
// A new career docked at the capital, then `code` run on its ship (p).
const dock = code => { const g = load(); g.run(`startNew(424242); ACT.tab('outfit'); (() => { const p = G.p; ${code} })()`); return g; };
// The captain's console on its crew page, and the officers' lines, each without its small print.
function crewPage(g) {
  g.run("UI.ship('crew')");
  const lines = [...g.document.querySelectorAll('#panel ul.crew li')].map(li => { const c = li.cloneNode(true); c.querySelectorAll('small, button').forEach(x => x.remove()); return words(c.innerHTML).trim(); });
  return { text: words(panelHTML(g)), lines };
}
const SHIP = `p.credits = 90000; p.cargo = { food: 12 };`;

test('The console\'s crew page says of the next jump how many beds of how many are in use, whether the captain\'s is one, how many hibernate, and the rations a day, and marks each officer Awake, Cryobed, or Hibernating', () => {
  // an Atlas Freighter with 4 deckhands, 5 officers, and 3 passengers (2 Tirrim and 1 Human), and 5 beds
  const g = dock(`${SHIP} p.hull = 'atlas'; p.cryo = 1; p.hands = 4; p.handSpecies = ['human', 'human', 'human', 'human'];
    p.crew = [['Odile Marchetti', 'human', 'engineer'], ['Great Slow Tide', 'oru', 'gunner'], ['Anders Holt', 'human', 'pilot'], ['Nib', 'burrin', 'gunner'], ['Hrakk', 'gorrum', 'gunner']]
      .map(([n, s, r]) => crewMember(n, s, r));
    G.jobs = [{ pax: 2, sp: 'tirrim', deadline: 1000 }, { pax: 1, sp: 'human', deadline: 1000 }];`);
  const full = crewPage(g);
  assert.ok(full.text.includes('Next jump: 5 of 5 cryobeds in use · 3 hibernating · 1 ration a day.'), full.text.match(/Next jump:[^.]*\./)?.[0]);
  assert.ok(!full.text.includes('(including yours)'), 'the 5 beds went to 4 deckhands and the pilot: not the captain');
  assert.ok(full.text.includes('The lowest wages get beds first, then the captain, and then passengers.'));
  const mark = name => full.lines.find(l => l.includes(name)).split('·').pop().trim();
  assert.deepEqual(['Odile Marchetti', 'Great Slow Tide', 'Anders Holt', 'Nib', 'Hrakk'].map(mark), ['Awake', 'Awake', 'Cryobed', 'Hibernating', 'Awake']);

  // the captain's bed, a bed left over, no rations, and 2 rations
  g.run(`G.p.hull = 'skiff'; G.p.hands = 0; G.p.handSpecies = []; G.p.crew = []; G.jobs = []; G.p.cryo = 1`);
  assert.ok(crewPage(g).text.includes('Next jump: 1 of 5 cryobeds in use (including yours) · 0 hibernating · 0 rations a day.'));
  g.run(`G.jobs = [{ pax: 4, sp: 'human', deadline: 1000 }]`);
  assert.ok(crewPage(g).text.includes('Next jump: 5 of 5 cryobeds in use (including yours) · 0 hibernating · 0 rations a day.'));
  g.run(`G.jobs = [{ pax: 5, sp: 'human', deadline: 1000 }]`);
  assert.ok(crewPage(g).text.includes('Next jump: 5 of 5 cryobeds in use (including yours) · 0 hibernating · 1 ration a day.'));
  g.run(`G.p.cryo = 0; G.jobs = [{ pax: 5, sp: 'human', deadline: 1000 }]`);
  assert.ok(crewPage(g).text.includes('Next jump: 0 of 0 cryobeds in use · 0 hibernating · 2 rations a day.'));
  g.run(`G.p.sp = 'burrin'; G.jobs = [{ pax: 2, sp: 'tirrim', deadline: 1000 }]; G.p.hands = 1`);
  assert.ok(crewPage(g).text.includes('Next jump: 0 of 0 cryobeds in use · 4 hibernating · 0 rations a day.'));
  g.close();
});

test('The summary on arrival has a Sleep row, with how many slept in cryobeds and how many hibernated, only when at least 1 did', () => {
  const summary = ship => {
    const g = dock(ship);
    g.run(`ACT.undock(); G.route = []; const gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1); jump(gate); finishTransit(); UI.gatePause(F.lastTransit)`);
    const html = panelHTML(g), row = /<dt>Sleep<\/dt><dd>([^<]*)<\/dd>/.exec(html);
    g.close();
    return row ? row[1] : null;
  };
  // the captain and her deckhand in a module's beds
  assert.equal(summary(`p.credits = 2000; p.cargo = {}; p.cryo = 1; p.hands = 1`), '2 in cryobeds · 0 hibernating');
  // a Burrin captain and her deckhand hibernate
  assert.equal(summary(`p.credits = 2000; p.cargo = {}; p.sp = 'burrin'; p.hands = 1`), '0 in cryobeds · 2 hibernating');
  // some of each
  assert.equal(summary(`p.credits = 2000; p.cargo = {}; p.cryo = 1; p.hands = 2; p.handSpecies = ['burrin', 'human']`), '2 in cryobeds · 1 hibernating');
  // nobody slept: no row
  assert.equal(summary(`p.credits = 2000; p.cargo = { food: 12 }; p.cryo = 0; p.hands = 1`), null);
  // beds but nobody to fill them: a captain no bed will hold
  assert.equal(summary(`p.credits = 2000; p.cargo = { food: 12 }; p.sp = 'oru'; p.cryo = 1; p.hands = 0`), null);
});

test('The outfitter shows the Cryobed Modules fitted and the most that fit, and says of a pod\'s removal how many modules are sold with it, or to unload cargo first', () => {
  const outfit = (code, check) => { const g = dock(code); g.run('UI.render()'); const html = panelHTML(g), text = words(html); check(html, text, g); g.close(); };
  const cryoLine = html => { const li = [...html.matchAll(/<li>(?:(?!<\/li>).)*Cryobed Module(?:(?!<\/li>).)*<\/li>/gs)][0][0]; return words(li); };
  // the modules fitted and the most that fit: 12 crates in a hold of 20 leave room for 6
  outfit(`${SHIP}`, (html, text) => {
    assert.match(cryoLine(html), /Cryobed Module 0\/6 /);
    assert.ok(html.includes('After five modules each takes 5 cargo.'));
  });
  outfit(`${SHIP} p.cryo = 3`, html => assert.match(cryoLine(html), /Cryobed Module 3\/6 /));
  outfit(`${SHIP} p.cargo = {}; p.cryo = 9`, html => assert.match(cryoLine(html), /Cryobed Module 9\/9 /));
  // a pod removed takes 2 modules with it
  outfit(`${SHIP} p.pods = 1; p.cryo = 8`, (html, text, g) => {
    assert.ok(text.includes('Remove pod (+1,950)'), 'the pod and 2 modules');
    assert.ok(text.includes('Also sells 2 cryobed modules.'));
    assert.equal(g.document.querySelector('[data-a=unpod]').disabled, false);
  });
  outfit(`${SHIP} p.pods = 1; p.cryo = 7`, (html, text) => {
    assert.ok(text.includes('Remove pod (+1,200)'));
    assert.ok(text.includes('Also sells 1 cryobed module.'));
  });
  // no module sold with it
  outfit(`${SHIP} p.pods = 1; p.cryo = 6`, (html, text) => {
    assert.ok(text.includes('Remove pod (+450)'));
    assert.ok(!text.includes('Also sells'));
    assert.ok(!text.includes('Unload cargo'));
  });
  // cargo that would not fit the smaller hold: the pod stays
  outfit(`${SHIP} p.pods = 1; p.cargo = { food: 21 }`, (html, text, g) => {
    assert.ok(text.includes('Unload cargo before removing a pod.'));
    assert.ok(!text.includes('Also sells'));
    assert.equal(g.document.querySelector('[data-a=unpod]').disabled, true);
  });
  // freight counts as cargo does
  outfit(`${SHIP} p.pods = 1; p.cargo = { food: 12 }; G.jobs = [{ type: 'deliver', qty: 9 }]`, (html, text) => assert.ok(text.includes('Unload cargo before removing a pod.')));
  // no pod, no word about one
  outfit(`${SHIP}`, (html, text) => assert.ok(!text.includes('removing a pod') && !text.includes('Remove pod')));
});
