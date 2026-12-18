'use strict';
// "Pause on gate exit" setting (js/gui, so the whole page is loaded): after the transit animation
// the game holds on a summary panel until the player continues. finishTransit() never pauses.
// The transit itself, with no page, is tests/unit/transit.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { load, panelHTML, badText, ROOT } = require('../harness');

// Flies through a gate with real frames (the main loop's frame(), so its pause rule applies).
const JUMP = `(() => { startNew(424242); ACT.undock(); G.route = []; const s0 = G.sys;
  const gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1); const p = locPos(gate, G.day); P.x = p.x - 150; P.y = p.y;
  jump(gate); let t = 1000, n = 0; while (F.transit && n < 400) { frame(t += 1000 / 60); n++; }
  return { s0, to: gate.links[0], sys: G.sys, transit: !!F.transit }; })()`;
const runFrames = (g, n) => g.run(`(() => { let t = 1e6; for (let i = 0; i < ${n}; i++) frame(t += 1000 / 60); return G.day; })()`);

test('pause on gate exit is on by default and listed under Settings in the menu', () => {
  const g = load(); g.run('startNew(9); ACT.undock(); UI.menu()');
  assert.equal(g.run('GATEPAUSE.on'), true);
  const html = panelHTML(g);
  assert.match(html, /<h3>Settings<\/h3>/);
  assert.match(html, /Pause on gate exit: on/);
  g.run("ACT.gatepause()");
  assert.equal(g.run('GATEPAUSE.on'), false);
  assert.equal(g.store['lightlag.gatepause'], '0');
  assert.match(panelHTML(g), /Pause on gate exit: off/);
});

test('the stored setting is read at startup; anything but "0" means on', () => {
  for (const [v, want] of [['0', false], ['1', true], [null, true]]) {
    const g = load();
    // re-run the settings script's own startup read against a store holding v
    const line = fs.readFileSync(path.join(ROOT, 'js', 'gui', 'settings.js'), 'utf8').split('\n').find(l => l.includes("'lightlag.gatepause'"));
    if (v != null) g.store['lightlag.gatepause'] = v;
    g.run(line);
    assert.equal(g.run('GATEPAUSE.on'), want, `stored ${v}`);
  }
});

test('on gate exit the game pauses on a transit summary and holds game time', () => {
  const g = load();
  const r = g.run(JUMP);
  assert.equal(r.transit, false); assert.equal(r.sys, r.to);
  assert.equal(g.run('UI.open'), 'transit');
  const html = panelHTML(g);
  assert.equal(badText(html), null);
  const sum = g.run('F.lastTransit');
  assert.equal(sum.from, r.s0); assert.equal(sum.to, r.to);
  for (const k of ['days', 'day', 'paid', 'eaten', 'food']) assert.ok(Number.isFinite(sum[k]), k);
  assert.ok(Array.isArray(sum.news));
  for (const s of ['Gate transit', 'In transit', 'Arrived', 'Wages paid', 'Rations eaten', `${sum.days} day`]) assert.ok(html.includes(s), s);
  const day = g.run('G.day'), pos = g.run('({ x: P.x, y: P.y })');
  assert.equal(runFrames(g, 120), day, 'game day does not advance while paused');
  assert.deepEqual(g.run('({ x: P.x, y: P.y })'), pos, 'ship does not move while paused');
});

test('continue (button, Enter or Esc) resumes the game', () => {
  for (const how of ["ACT.closeany()", "UI.close()"]) {
    const g = load(); g.run(JUMP);
    assert.equal(g.run('UI.open'), 'transit');
    g.run(how);
    assert.equal(g.run('UI.open'), null);
    const day = g.run('G.day');
    assert.ok(runFrames(g, 60) > day, 'time runs again after continuing');
  }
});

test('with the setting off, gate exit does not pause', () => {
  const g = load(); g.run('GATEPAUSE.on = false');
  g.run(JUMP);
  assert.equal(g.run('UI.open'), null);
  const day = g.run('G.day');
  assert.ok(runFrames(g, 60) > day);
  assert.ok(g.run('F.lastTransit.to') != null, 'the summary is still recorded');
});

test('finishTransit never pauses, and records the summary', () => {
  const g = load();
  const r = g.run(`(() => { startNew(424242); ACT.undock(); const s1 = G.sys, gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1); jump(gate); finishTransit();
    return { open: UI.open, to: gate.links[0], sum: F.lastTransit, done: !F.transit && G.sys === gate.links[0] && G.sys !== s1 }; })()`);
  assert.equal(r.open, null);
  assert.equal(r.sum.to, r.to);
  assert.equal(r.done, true, 'finishTransit completes the jump at once');
});
