'use strict';
// Keys in square brackets (tests/stories/keys-in-brackets.feature): the rules about the page, 1, 3, and 7 to 10.
// The page is loaded on a canvas that notes each word it is asked to write (g.drawing(), tests/harness.js),
// so that a test reads the foot of the flight view as the game drew it: the text, where it ends, and how wide it may be.
// Rules 2 and 4 to 6 need no page and are in keys-in-brackets.test.js.
// The game is galaxy 21 and the captain a new one; she casts off from the capital, Port Belith, and has both HUDs fitted.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

// A key pressed and let go, as the keyboard handler hears it.
const key = (g, code) => g.play(code => {
  const make = type => new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true });
  document.body.dispatchEvent(make('keydown')); document.body.dispatchEvent(make('keyup'));
}, code);
// A stand-in gamepad in the standard layout; a tap of a button is a use of the pad.
function gamepad(g) {
  g.run(`window.__pad = { id: 'pad', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad], configurable: true });`);
  g.frames(3);
}
const tap = (g, i) => { for (const v of [1, 0]) { g.play((i, v) => { window.__pad.buttons[i] = { pressed: !!v, value: v }; }, i, v); g.frames(3); } };
const PAD_Y = 3;

// A new captain in flight beside the capital, in a window of this size, with both HUDs fitted.
function flying(width = 1024, height = 700) {
  const g = load({ width, height });
  g.run('startNew(21); UI.closePapers(); ACT.undock(); runCheat("hud tactical"); runCheat("hud mining")');
  g.frames(3);
  return g;
}
// One frame, and what the game wrote in it: the 3 rows of hints at the foot (right-aligned, at x = width - 14), and the rest.
function frame(g) {
  const drawn = g.drawing(() => g.frames(1));
  const VH = g.run('VH'), VW = g.run('VW'), texts = drawn.filter(d => d.op === 'fillText');
  const rows = texts.filter(d => d.align === 'right' && d.x === VW - 14 && VH - d.y <= 46 && VH - d.y >= 14).sort((a, b) => a.y - b.y);
  return { VW, VH, texts, rects: drawn.filter(d => d.op === 'fillRect'), rows, text: rows.map(r => r.text), prompt: g.run('hudPrompt()') };
}
// The words of a dl.keys of How to play, as [term, definition] pairs.
const helpRows = g => g.play(() => [...document.querySelectorAll('#panel dl.keys')].flatMap(dl => [...dl.querySelectorAll('dt')].map(dt => [dt.textContent.trim(), dt.nextElementSibling.textContent.trim()])));

const KEY = '(?:[A-Z0-9]|Esc|Escape|Enter|Tab|Space|Shift|Home|[←↑→↓])';

test('Every key, mouse control, and gamepad button that How to play lists stands in square brackets, and so does the key of every button that answers to one: [M], [Esc], [Enter], [Tab], and the tabs\' [1] to [7]', () => {
  const g = load();
  g.run('startNew(21)');
  assert.deepEqual(g.play(() => [...document.querySelectorAll('#panel button')].map(b => b.textContent.trim())), ['Continue to dock [Enter]'], 'the papers\' button');
  g.run('UI.closePapers()');
  const buttons = sel => g.play(sel => [...document.querySelectorAll(sel)].map(b => b.textContent.trim()), sel);
  assert.deepEqual(buttons('#panel footer button'), ['Gate map [M]', 'Undock [Esc]'], 'the footer of the docked screen');
  assert.deepEqual(buttons('#panel .tabs button').map(t => t.match(/\[\d\]$/) && t.match(/\[\d\]$/)[0]), ['[1]', '[2]', '[3]', '[4]', '[5]', '[6]', '[7]'], 'the 7 tabs');
  key(g, 'KeyM'); g.frames(2);
  assert.deepEqual(buttons('#side button').filter(t => /\[/.test(t)), ['Back to port [M]', 'Whole galaxy [Tab]'], 'the side panel of the map');
  key(g, 'KeyM');
  // How to play: every term is keys in brackets of their own (or a place's name), and no definition names a key in round brackets or bare
  g.run('UI.help()');
  const rows = helpRows(g);
  assert.ok(rows.length >= 35, `How to play lists ${rows.length} controls`);
  const bad = [];
  for (const [term, def] of rows) {
    if (!['On the map', 'In menus'].includes(term) && term.replace(/\[[^\]]+\]/g, '').replace(/\s|\/|\+|\bor\b/g, '') !== '') bad.push(`term "${term}"`);
    if (new RegExp(`\\(${KEY}\\)`).test(def) || new RegExp(`\\b(?:[Pp]ress|[Hh]old|[Ww]ith) ${KEY}(?![A-Za-z0-9])`).test(def)) bad.push(`definition "${def}"`);
  }
  assert.deepEqual(bad, [], 'words of How to play that name a key without brackets');
  const has = (t, d) => assert.ok(rows.some(r => r[0] === t && r[1] === d), `How to play lists ${t}: ${d}`);
  has('[W] / [↑]', 'Thrust'); has('[Space] / [Left click]', 'Fire all weapons'); has('[F]', 'Dock, land, or board');
  has('[N]', 'Cycle destination'); has('[Z]', 'Toggle autopilot for the selected destination');
  has('[G]', 'Toggle gravitic assist to show or hide gate markers');
  has('[Wheel] or [+] [−]', 'Zoom out to the galaxy, in to your gates, and closer to your neighbours');
  has('[LB] [RB]', 'Strafe'); has('[Y] / [Right stick click]', 'Cycle target / Select nearest hostile');
  has('[View] + [D-pad]', '[↑] Toggle tactical HUD · [→] Toggle mining HUD · [↓] Toggle transponder');
});

test('A hint of the flight view names the key until a gamepad is used, the gamepad\'s button from then on, and the key again at the next key pressed: [F] becomes [A], and [M] becomes [View]. A people\'s custom names the hail key in the same way wherever it is told', () => {
  const g = flying();
  gamepad(g);
  key(g, 'Tab'); // a key, so the hints name keys
  let f = frame(g);
  assert.match(f.prompt, /^\[F\] Dock at /);
  assert.deepEqual(f.text, [
    '[T] Toggle tactical HUD · [O] Toggle mining HUD · [P] Toggle transponder',
    '[M] Gate map · [I] Captain’s console · [N] Cycle destination · [Z] Toggle autopilot',
    '[H] Hail · [C] Scan · [G] Toggle gravitic assist · [Tab] Cycle target · [Esc] Menu'], 'on keys');
  tap(g, PAD_Y);
  f = frame(g);
  assert.match(f.prompt, /^\[A\] Dock at /);
  assert.deepEqual(f.text, [
    '[View]+[↑] Toggle tactical HUD · [View]+[→] Toggle mining HUD · [View]+[↓] Toggle transponder',
    '[View] Gate map · [left stick click] Captain’s console · [D-pad down] Cycle destination · [D-pad up] Toggle autopilot',
    '[B] Hail · [D-pad right] Scan · [Y] Cycle target · [Menu] Menu'], 'on a gamepad');
  key(g, 'KeyW');
  f = frame(g);
  assert.match(f.prompt, /^\[F\] Dock at /);
  assert.equal(f.text[1].startsWith('[M] Gate map'), true, 'on keys again');
});

test('The flight view\'s hints stand in 3 rows, each ending 14 px from the right edge, on lines 46, 30, and 14 px above the foot: the HUDs and the transponder; the gate map, the console, the destination, and the autopilot; and hail, scan, gravitic assist, target, and menu', () => {
  const g = flying();
  const f = frame(g);
  assert.equal(f.rows.length, 3, '3 rows');
  assert.deepEqual(f.rows.map(r => f.VH - r.y), [46, 30, 14], 'their lines above the foot');
  assert.deepEqual(f.rows.map(r => f.VW - r.x), [14, 14, 14], 'their ends from the right edge');
  const has = (row, words) => words.forEach(w => assert.ok(f.rows[row].text.includes(w), `row ${row + 1} has "${w}": ${f.rows[row].text}`));
  has(0, ['tactical HUD', 'mining HUD', 'transponder']);
  has(1, ['Gate map', 'Captain’s console', 'Cycle destination', 'Toggle autopilot']);
  has(2, ['Hail', 'Scan', 'gravitic assist', 'Cycle target', 'Menu']);
});

test('On a gamepad the third row names 4 controls and no gravitic assist, for which a gamepad has no button', () => {
  const g = flying();
  gamepad(g); tap(g, PAD_Y);
  const f = frame(g);
  assert.equal(f.text[2].split(' · ').length, 4, f.text[2]);
  assert.equal(/gravitic/i.test(f.text[2]), false, f.text[2]);
});

test('The readouts are drawn no wider than the smaller of 500 px and 45% of the window, and a row of hints no wider than the window less that and 46 px more, which leaves 14 px between them: on a window 800 px wide the readouts end by 378 px and the hints begin at 392 px or beyond, on 1,024 px by 478.8 px and at 492.8 px, and on 1,366 px by 518 px and at 532 px, on keys and on a gamepad alike', () => {
  const want = { 800: [378, 392], 1024: [478.8, 492.8], 1366: [518, 532] };
  for (const [width, [readoutsEnd, hintsBegin]] of Object.entries(want)) for (const pad of [false, true]) {
    const g = flying(+width, 700), how = `${width} px wide, on ${pad ? 'a gamepad' : 'keys'}`;
    if (pad) { gamepad(g); tap(g, PAD_Y); }
    const f = frame(g);
    const readouts = f.texts.filter(d => d.align === 'left' && d.x === 18 && f.VH - d.y <= 50 && f.VH - d.y >= 10);
    assert.equal(readouts.length, 3, `${how}: 3 lines of readouts`);
    for (const r of readouts) {
      assert.ok(r.maxWidth !== undefined, `${how}: "${r.text.slice(0, 20)}" is drawn within a width`);
      assert.ok(Math.abs(r.x + r.maxWidth - readoutsEnd) < 1e-6, `${how}: the readouts end by ${readoutsEnd}, not ${r.x + r.maxWidth}`);
    }
    for (const r of f.rows) {
      assert.ok(r.maxWidth !== undefined, `${how}: a row of hints is drawn within a width`);
      assert.ok(Math.abs(r.x - r.maxWidth - hintsBegin) < 1e-6, `${how}: the hints begin at ${hintsBegin}, not ${r.x - r.maxWidth}`);
      assert.ok(r.x - r.maxWidth - (18 + readouts[0].maxWidth) >= 14 - 1e-6, `${how}: 14 px lie between them`);
    }
  }
});

test('The top row of hints, in letters 12 px high, lies wholly below the prompt, whose box ends 58 px above the foot', () => {
  const g = flying(800, 700);
  const f = frame(g);
  assert.ok(f.prompt, 'a prompt is up beside the capital');
  // the box is the last rectangle drawn before the prompt's words
  const all = g.drawing(() => g.frames(1)), i = all.findIndex(d => d.op === 'fillText' && d.text === f.prompt && d.align === 'center');
  let back = i - 1; while (back >= 0 && all[back].op !== 'fillRect') back--;
  const backdrop = all[back];
  assert.equal(f.VH - (backdrop.y + backdrop.h), 58, 'the prompt\'s box ends 58 px above the foot');
  const top = f.rows[0], size = +top.font.match(/(\d+(?:\.\d+)?)px/)[1];
  assert.equal(size, 12, 'the letters are 12 px high');
  assert.ok(top.y - size >= backdrop.y + backdrop.h, `the top row's letters begin at ${top.y - size}, below the box's end at ${backdrop.y + backdrop.h}`);
});
