'use strict';
// The window of the captain's papers: what closes it, and what waits while it is open (js/gui, so
// the whole page is loaded). The rules are worded in tests/stories/who-you-are.feature; what the
// papers say is tests/unit/rules-papers.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const BUTTON = 'Continue to dock [Enter]', PAD_A = 0, PAD_B = 1;
const state = g => g.play(() => ({ open: UI.open, tab: UI.tab, mode: G && G.mode, berth: PORT.loc && PORT.loc.id }));
const papersButton = `[...document.querySelectorAll('#panel button')].find(b => b.textContent.trim() === '${BUTTON}')`;
// A key pressed, or (with repeat) still held down, and let go unless it is held; tells whether
// the game kept the browser from acting on it itself (a held Enter or Space clicks a button).
const key = (g, code, repeat = false, held = repeat) => g.play((code, repeat, held) => {
  const make = type => new KeyboardEvent(type, { code, key: code, repeat, bubbles: true, cancelable: true });
  const down = make('keydown'); (document.activeElement || document.body).dispatchEvent(down);
  if (!held) (document.activeElement || document.body).dispatchEvent(make('keyup'));
  return down.defaultPrevented;
}, code, repeat, held);
// A stand-in gamepad in the standard layout, noticed by the game before anything is pressed.
function gamepad(g) {
  g.run(`window.__pad = { id: 'pad', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad], configurable: true });`);
  g.frames(3);
}
function pad(g, i, down) {
  g.play((i, v) => { window.__pad.buttons[i] = { pressed: !!v, value: v }; }, i, down ? 1 : 0);
  g.frames(3);
}
const dockedOnOverview = (g, how) => {
  const s = state(g);
  assert.equal(s.open, 'dock', how);
  assert.equal(s.tab, 'overview', how);
  assert.equal(s.mode, 'dock', how);
  assert.equal(s.berth, g.run('G.p.lastDock'), `${how}: still berthed where she started`);
  assert.equal(g.run(`document.querySelector('#panel .tabs button.on').dataset.v`), 'overview', how);
};
function started(before) {
  const g = load();
  if (before) before(g);
  g.run('startNew(21)');
  assert.equal(state(g).open, 'papers', 'a new career opens on the papers');
  return g;
}

test('The papers close on their button, Enter, Space, Esc, or a gamepad\'s A or B, and leave the docked screen on its Overview with the ship still berthed', () => {
  const closers = {
    'the button': g => g.run(`${papersButton}.click()`),
    Enter: g => key(g, 'Enter'),
    Space: g => key(g, 'Space'),
    Esc: g => key(g, 'Escape')
  };
  for (const [how, close] of Object.entries(closers)) {
    const g = started();
    close(g);
    dockedOnOverview(g, how);
  }
  for (const [how, i] of [['gamepad A', PAD_A], ['gamepad B', PAD_B]]) {
    const g = started(gamepad);
    g.frames(3);
    pad(g, i, true); pad(g, i, false);
    dockedOnOverview(g, how);
  }
});

test('While the papers are open the docked screen\'s keys do nothing, and a key or a button held since before they opened does not close them', () => {
  const g = started(), berth = state(g).berth;
  const still = how => assert.deepEqual(state(g), { open: 'papers', tab: 'overview', mode: 'dock', berth }, how);
  for (const code of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'KeyM', 'KeyI', 'KeyF', 'KeyJ', 'KeyZ']) {
    key(g, code);
    still(code);
  }
  for (const code of ['Enter', 'NumpadEnter', 'Space']) {
    assert.ok(key(g, code, true), `${code} still held: the browser must not click the button with it`);
    still(`${code} still held`);
  }
  key(g, 'Escape', true);
  still('Esc still held');

  // the press that closes them, held on: its repeats neither cast off nor open the menu
  const where = () => { const s = state(g); return { open: s.open, mode: s.mode }; };
  const holdEsc = () => { for (let i = 0; i < 3; i++) { key(g, 'Escape', true); g.frames(1); } };
  key(g, 'Escape', false, true);
  holdEsc();
  assert.deepEqual(where(), { open: 'dock', mode: 'dock' }, 'Esc held on after closing the papers');
  key(g, 'Escape', false, true); // let go and pressed again: she casts off
  holdEsc();
  assert.deepEqual(where(), { open: null, mode: 'fly' }, 'Esc held on after casting off');
  key(g, 'Escape', false, true); // and again: the menu, which a repeat does not shut
  holdEsc();
  assert.deepEqual(where(), { open: 'menu', mode: 'fly' }, 'Esc held on after opening the menu');

  // A held from the press on New game at the title screen
  const h = load();
  gamepad(h);
  h.run(`document.getElementById('seed').value = '21'`);
  pad(h, PAD_A, true);
  h.frames(120);
  assert.equal(state(h).open, 'papers', 'A on New game began a career, and held for two seconds it closes nothing');
  pad(h, PAD_A, false);
  assert.equal(state(h).open, 'papers', 'letting go is not a press');
  // B held since before they opened
  const b = load();
  gamepad(b);
  pad(b, PAD_B, true);
  b.run('startNew(21)');
  b.frames(120);
  assert.equal(state(b).open, 'papers', 'B held for two seconds');
});

test('The career is already saved while the papers are open', () => {
  const g = started();
  const r = g.play(() => {
    const t = localStorage.getItem(SAVE_KEY), saved = t && JSON.parse(t);
    return { saved: saved && { seed: saved.seed, day: saved.day, mode: saved.mode, port: saved.p.lastDock },
      now: { seed: G.seed, day: 0, mode: 'dock', port: G.p.lastDock } };
  });
  assert.deepEqual(r.saved, r.now);
});

test('With no berth given the papers still open and name the port, and closing them leaves open space on day 0', () => {
  const g = load();
  g.run('PORT.berth = () => false; startNew(21)');
  assert.deepEqual(state(g), { open: 'papers', tab: 'overview', mode: 'fly', berth: null });
  const port = g.run('locById(G.p.lastDock).sname');
  assert.ok(g.run(`document.querySelector('#panel .papers').textContent`).includes(port), `the papers name ${port}`);
  g.run(`${papersButton}.click()`);
  g.frames(3);
  assert.deepEqual(g.play(() => ({ open: UI.open, mode: G.mode, day: Math.floor(G.day), papers: !!document.querySelector('#panel .papers') })),
    { open: null, mode: 'fly', day: 0, papers: false });
});
