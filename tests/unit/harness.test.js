'use strict';
// The harness itself: the game loads as index.html loads it, randomness and time are under the
// test's control, and data and errors cross from the page as ordinary Node values; and a part
// of the game loads on its own, with no page.
const test = require('node:test'), assert = require('node:assert/strict');
const { load, bare, part, badText, EPOCH, SCRIPTS, FOLDERS } = require('../harness');

test('the game loads the scripts index.html names, in order, and shows the title screen', () => {
  const g = load();
  assert.ok(SCRIPTS[0].startsWith('js/core/')); assert.equal(SCRIPTS.at(-1), 'js/main.js');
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

test('g.drawing(fn) returns the fillText and fillRect calls made while fn ran, with the font, the alignment, and the width given, in order', () => {
  const g = load();
  const calls = g.drawing(() => g.run(`const c = document.createElement('canvas').getContext('2d');
    c.font = '12px Mono'; c.textAlign = 'center'; c.fillText('Hello', 10, 20, 90); c.fillRect(1, 2, 3, 4);
    c.textAlign = 'right'; c.font = '9px Serif'; c.fillText('Bye', 5, 6)`));
  assert.deepEqual(calls, [
    { op: 'fillText', text: 'Hello', x: 10, y: 20, maxWidth: 90, font: '12px Mono', align: 'center' },
    { op: 'fillRect', x: 1, y: 2, w: 3, h: 4 },
    { op: 'fillText', text: 'Bye', x: 5, y: 6, maxWidth: undefined, font: '9px Serif', align: 'right' }]);
  g.run('startNew(21); ACT.undock()');
  const frame = g.drawing(() => g.frames(1));
  assert.ok(frame.some(d => d.op === 'fillText') && frame.some(d => d.op === 'fillRect'), 'a frame of flight is words and boxes');
});

test('a frame drawn outside g.drawing() leaves nothing noted: the canvas keeps nothing, and g has no drawn', () => {
  const g = load(); g.run('startNew(21); ACT.undock()');
  g.frames(100);
  assert.deepEqual(g.drawing(() => { }), [], 'what was drawn before is not kept');
  assert.equal('drawn' in g, false, 'g has no drawn');
  assert.deepEqual(g.drawing(() => g.run("document.createElement('canvas').getContext('2d').fillRect(0, 0, 1, 1)")), [{ op: 'fillRect', x: 0, y: 0, w: 1, h: 1 }], 'and it notes again when asked');
});

test('part() loads a folder and the folders it builds on, in the page\'s order, and no page', () => {
  const folders = g => [...new Set(g.scripts.map(f => f.split('/')[1]))];
  const RULES = FOLDERS.filter(d => d !== 'render' && d !== 'gui');
  assert.deepEqual(RULES, FOLDERS.slice(0, RULES.length), 'the drawing and the GUI are loaded last');
  RULES.forEach((name, i) => assert.deepEqual(folders(part(name)), FOLDERS.slice(0, i + 1), name));
  const g = part('system');
  assert.deepEqual(g.scripts, SCRIPTS.filter(f => /^js\/(core|catalog|galaxy|system)\//.test(f)), 'every script of those folders, in the page\'s order');
  assert.deepEqual(['document', 'window', 'localStorage', 'requestAnimationFrame', 'PORT', 'UI'].filter(n => g.run(`typeof ${n}`) !== 'undefined'), []);
  assert.equal(g.run('typeof SYS'), 'function');
  assert.throws(() => part('bridge'), e => /no part "bridge"/.test(e.message) && FOLDERS.every(d => e.message.includes(d)));
  for (const name of ['render', 'gui']) assert.throws(() => part(name), e => e.message.includes(`"${name}" needs the page`) && /load\(\)/.test(e.message));
});

test('a part is seeded and dated as the page is, and carries data and errors the same way', () => {
  const draw = seed => part('core', { seed }).run('[Math.random(), Math.random(), Date.now()]');
  assert.deepEqual(draw(5), load({ seed: 5 }).run('[Math.random(), Math.random(), Date.now()]').slice(0, 2).concat(EPOCH + 5));
  assert.notDeepEqual(draw(5).slice(0, 2), draw(6).slice(0, 2));
  const g = bare(['core']);
  assert.deepEqual(g.play((a, b) => ({ sum: a.n + b }), { n: 2 }, 3), { sum: 5 });
  assert.throws(() => g.run('nosuchthing.x'), e => e instanceof Error && /nosuchthing/.test(e.message));
});
