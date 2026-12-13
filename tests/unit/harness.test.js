'use strict';
// The harness itself: the game loads as index.html loads it, randomness and time are under the
// test's control, and data and errors cross from the page as ordinary Node values.
const test = require('node:test'), assert = require('node:assert/strict');
const { load, badText, EPOCH, SCRIPTS } = require('../harness');

test('the game loads the scripts index.html names, in order, and shows the title screen', () => {
  const g = load();
  assert.deepEqual(SCRIPTS.slice(0, 1), ['js/data.js']); assert.equal(SCRIPTS.at(-1), 'js/main.js');
  assert.equal(g.run('UI.open'), 'intro');
  assert.ok(g.els.panel.textContent.includes('Lightlag'));
  assert.deepEqual(g.errors, []);
});

test('randomness is seeded and the date is fixed', () => {
  const draw = seed => load({ seed }).run('[Math.random(), Math.random(), Date.now()]');
  const a = draw(5), b = draw(5), c = draw(6);
  assert.deepEqual(a, b); assert.notDeepEqual(a.slice(0, 2), c.slice(0, 2));
  assert.equal(a[2], EPOCH + 5);
});

test('time stands still until frames are run, and frames run the real main loop', () => {
  const g = load(); g.run('startNew(21); ACT.undock()');
  const t0 = g.run('performance.now()'), d0 = g.run('G.day');
  assert.equal(g.run('performance.now()'), t0);
  g.frames(60);
  assert.ok(Math.abs(g.run('performance.now()') - t0 - 1000) < 1e-6, 'sixty frames are one second');
  assert.ok(g.run('G.day') > d0, 'the flight simulation ran');
});

test('play() carries arguments in and plain data out; game errors become Node errors', () => {
  const g = load();
  assert.deepEqual(g.play((a, b) => ({ sum: a.n + b, list: [a.n, b] }), { n: 2 }, 3), { sum: 5, list: [2, 3] });
  assert.equal(g.play(() => undefined), undefined);
  assert.throws(() => g.play(() => { throw new TypeError('boom'); }), e => e instanceof Error && /boom/.test(e.message));
  assert.throws(() => g.run('nosuchthing.x'), e => e instanceof Error && /nosuchthing/.test(e.message));
});

test('localStorage and elements are at hand', () => {
  const g = load();
  g.store.k = 'v'; assert.equal(g.run("localStorage.getItem('k')"), 'v');
  assert.deepEqual(Object.keys(g.store), ['k']);
  delete g.store.k; assert.equal(g.store.k, undefined);
  assert.equal(g.els.panel.id, 'panel');
});

test('badText() flags rendering slips and nothing else', () => {
  assert.equal(badText('<p>Price: 12 cr</p>'), null);
  for (const slip of ['undefined', 'NaN', '[object Object]', 'null', 'Infinity']) assert.ok(badText(`<b>Price:</b> ${slip} cr`), slip);
});

test('the canvas notes drawing slips: NaN or Infinity numbers, negative radii and "undefined" text', () => {
  const g = load(); g.run('startNew(21); ACT.undock()'); g.frames(30);
  assert.deepEqual(g.slips, [], 'a new career in flight draws cleanly');
  g.run(`const c = document.createElement('canvas').getContext('2d');
    c.arc(0, 0, -2, 0, NaN); c.fillText('Day undefined', 0, 0); c.lineWidth = Infinity;
    c.createRadialGradient(0, 0, 1, 0, 0, 5).addColorStop(0, 'rgba(NaN,0,0,1)'); c.arc(0, 0, -2, 0, NaN)`);
  assert.deepEqual(g.slips, ['arc: argument 4 is NaN', 'arc: radius -2 is negative', 'fillText: text "Day undefined"',
    'lineWidth set to Infinity', 'addColorStop: colour "rgba(NaN,0,0,1)"']);
});
