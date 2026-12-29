'use strict';
// The gate map over the dock (js/gui, so the whole page is loaded): the two rules of
// tests/stories/plan-from-the-dock.feature that are about the GUI, 2 and 8. The rules of the game
// under it (where the map may be opened, the offers, the trail set aside) are in plan-*.test.js.
//
// What these tests ask of the GUI:
//   mapOn()         true when G.mode is 'map' or the map is open over the dock; G.mode stays 'dock' while it is
//   UI.mapOpen(sid = G.sys)   opens the map with that system picked and, over the dock, remembers what she left:
//                   the tab or the entry, its trail (ENC.setAside), UI.encFrom, and how far each was scrolled
//   UI.mapClose()   closes it and puts her there again
//   a "Back to port [M]" button at the top of the map's side panel while she is docked
//   a "Show on gate map" button on a star system's entry, which opens the map with that system picked
// The game is galaxy 21 and the captain a new one docked at Port Belith in Sarsarmi.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const AKUX = '-2387.511.0.0', STATION = '-2387.511.0.0:1', VECOTAL = '-2387.511.0.3';
const PAD_B = 1, PAD_VIEW = 8;
// A key pressed and let go, as the keyboard handler hears it.
const key = (g, code) => g.play(code => {
  const make = type => new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true });
  (document.activeElement || document.body).dispatchEvent(make('keydown')); (document.activeElement || document.body).dispatchEvent(make('keyup'));
}, code);
// A button of the panel or of the map's side panel, pressed by its words; tells whether there was one.
const click = (g, text) => g.play(text => {
  const b = [...document.querySelectorAll('#panel button, #side button')].find(b => b.textContent.trim() === text && !b.disabled);
  if (b) b.click(); return !!b;
}, text);
// A stand-in gamepad in the standard layout, noticed by the game before anything is pressed.
function gamepad(g) {
  g.run(`window.__pad = { id: 'pad', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad], configurable: true });`);
  g.frames(3);
}
function pad(g, i, down) { g.play((i, v) => { window.__pad.buttons[i] = { pressed: !!v, value: v }; }, i, down ? 1 : 0); g.frames(3); }
const tap = (g, i) => { pad(g, i, true); pad(g, i, false); };
// Everything a look at the map must leave alone, and where she stands.
const look = g => g.play(() => {
  const body = document.querySelector('#panel .body');
  return {
    on: typeof mapOn === 'function' && !!mapOn(), mode: G.mode, berth: PORT.loc && PORT.loc.id, open: UI.open, tab: UI.tab, encFrom: UI.encFrom,
    here: ENC.here(), trail: ENC.trail(), scroll: body ? body.scrollTop : null, picked: MAP.sel,
    notes: PORT.notes.slice(), day: G.day, x: P.x, y: P.y, save: localStorage.getItem('lightlag.save.v3'), career: JSON.stringify(G)
  };
});
const docked = (g, tab = 'overview') => { g.run(`UI.closePapers(); ACT.tab('${tab}')`); return look(g); };
const scrollTo = (g, n) => g.run(`document.querySelector('#panel .body').scrollTop = ${n}`);
// Nothing a look at the map may change.
function unchanged(was, now, how) {
  for (const k of ['day', 'x', 'y', 'save', 'career', 'berth', 'notes']) assert.deepEqual(now[k], was[k], `${how}: ${k} is as it was`);
}

test('Opening and closing the map at a berth passes 0 days, moves the ship 0, saves nothing, and leaves her docked on the tab or the entry she left, scrolled where it was', () => {
  const g = load();
  g.run('startNew(21)');
  // the papers open: M does nothing, nor from an entry read over them; "Show on gate map" there opens the map,
  // closing it returns to the entry, and the entry's Close leads back to the papers
  key(g, 'KeyM');
  assert.equal(look(g).on, false, 'with the captain\'s papers open M does nothing');
  assert.equal(look(g).open, 'papers', 'the papers are still open');
  g.run(`UI.encOpen('system:${AKUX}')`);
  assert.equal(look(g).encFrom, 'papers', 'the entry was opened over the papers');
  key(g, 'KeyM');
  assert.equal(look(g).on, false, 'M does nothing from an entry read over the papers');
  assert.equal(click(g, 'Show on gate map'), true, 'but the entry offers "Show on gate map"');
  let now = look(g);
  assert.equal(now.on, true, 'which opens the map');
  assert.equal(now.mode, 'dock', 'she is docked');
  assert.equal(now.picked, AKUX, 'Akux is the one picked');
  key(g, 'KeyM');
  now = look(g);
  assert.equal(now.on, false, 'M closes it');
  assert.equal(now.open, 'enc', 'back on the entry');
  assert.equal(now.encFrom, 'papers', 'whose Close leads to the papers');
  g.run('ACT.encclose()');
  assert.equal(look(g).open, 'papers', 'Close leads back to the papers');

  // from a tab, scrolled: M opens the map with her own system picked, and M closes it
  const home = g.run('G.sys');
  let was = docked(g, 'jobs');
  scrollTo(g, 140); was = look(g);
  assert.equal(was.scroll, 140, 'the Contracts tab is scrolled');
  key(g, 'KeyM');
  now = look(g);
  assert.equal(now.on, true, 'M opens the gate map over the dock');
  assert.equal(now.mode, 'dock', 'G.mode stays \'dock\': she is docked');
  assert.equal(now.picked, home, 'her own system is the one picked');
  unchanged(was, now, 'the map is open');
  key(g, 'KeyM');
  now = look(g);
  assert.equal(now.on, false, 'M closes it');
  assert.equal(now.mode, 'dock', 'she is docked');
  assert.equal(now.open, 'dock', 'on the docked screen');
  assert.equal(now.tab, 'jobs', 'on the tab she left');
  assert.equal(now.scroll, 140, 'scrolled where it was');
  unchanged(was, now, 'the map is closed');

  // from an entry read over the dock, after links: the trail is set aside, and Show on gate map picks that system
  docked(g, 'market');
  g.run(`UI.encOpen('system:${AKUX}'); ACT.enc('settlement:${STATION}'); ACT.enc('system:${VECOTAL}');`);
  scrollTo(g, 77);
  was = look(g);
  assert.equal(was.open, 'enc', 'an entry is open over the dock');
  assert.deepEqual(was.trail, [`system:${AKUX}`, `settlement:${STATION}`, `system:${VECOTAL}`], 'with 3 steps behind it');
  assert.equal(click(g, 'Show on gate map'), true, 'the entry offers "Show on gate map"');
  now = look(g);
  assert.equal(now.on, true, 'Show on gate map opens the map');
  assert.equal(now.mode, 'dock', 'she is still docked');
  assert.equal(now.picked, VECOTAL, 'the entry\'s system is the one picked');
  assert.deepEqual(now.trail, [], 'the trail is set aside while the map is open');
  unchanged(was, now, 'the map is open over an entry');
  key(g, 'KeyM');
  now = look(g);
  assert.equal(now.on, false, 'M closes the map');
  assert.equal(now.open, 'enc', 'she is back on the entry, not on the tab behind it');
  assert.equal(now.here, was.here, 'the entry she left');
  assert.deepEqual(now.trail, was.trail, 'its trail as it was: the same steps, in the same order, and 0 more');
  assert.equal(now.encFrom, was.encFrom, 'with UI.encFrom as it was');
  assert.equal(now.scroll, 77, 'scrolled where it was');
  unchanged(was, now, 'back on the entry');
  g.run('ACT.encclose()');
  now = look(g);
  assert.equal(now.open, 'dock', 'Close leads home to the docked screen');
  assert.equal(now.tab, 'market', 'on her tab');
  assert.equal(now.mode, 'dock', 'docked');

  // a trail of one step is given back as one step, and Back from it leads home
  g.run(`UI.encOpen('system:${AKUX}')`);
  click(g, 'Show on gate map'); key(g, 'KeyM');
  assert.deepEqual(look(g).trail, [`system:${AKUX}`], 'a trail of 1 step is given back as 1 step');
  g.run('ACT.encback()');
  assert.equal(look(g).open, 'dock', 'and Back from it leads home to the tab');
});

test('On the map at a berth, Escape, M, the Back to port button, and the gamepad\'s B and View each close the map, and 0 of them cast off', () => {
  const g = load();
  g.run('startNew(21)');
  gamepad(g);
  const ways = [
    ['Escape', g => key(g, 'Escape')],
    ['M', g => key(g, 'KeyM')],
    ['the Back to port button', g => assert.equal(click(g, 'Back to port [M]'), true, 'the side panel has a "Back to port [M]" button')],
    ['B on a gamepad', g => tap(g, PAD_B)],
    ['View on a gamepad', g => tap(g, PAD_VIEW)]
  ];
  for (const [name, close] of ways) {
    const was = docked(g, 'market');
    g.run('UI.mapOpen()');
    const open = look(g);
    assert.equal(open.on, true, `${name}: the map is open over the dock`);
    assert.equal(open.mode, 'dock', `${name}: G.mode stays 'dock' while it is open`);
    close(g);
    const now = look(g);
    assert.equal(now.on, false, `${name} closes the map`);
    assert.equal(now.mode, 'dock', `${name} does not cast her off: she is docked`);
    assert.equal(now.berth, was.berth, `${name}: at the same berth`);
    assert.equal(now.open, 'dock', `${name}: on the docked screen`);
    assert.equal(now.tab, 'market', `${name}: on the tab she left`);
    unchanged(was, now, name);
  }
  // the next Escape, on the docked screen, casts off as it always has
  key(g, 'Escape');
  const off = look(g);
  assert.equal(off.mode, 'fly', 'the next Escape casts her off');
  assert.equal(off.berth, null, 'and she is no longer berthed');
});

test('Over the dock, the mouse turns, picks, and zooms the map as in flight, and a button that names a system opens the gate network with it picked', () => {
  const g = load();
  g.run('startNew(21)');
  docked(g, 'jobs');
  // she last left the map on the whole galaxy: "Show on gate map" must still bring the system into view
  g.run('UI.mapOpen(); MAP.u = 0; MAP.goal = null; UI.mapClose();');
  g.run(`UI.mapOpen('${AKUX}')`); g.frames(2);
  let r = g.play(() => ({ u: MAP.u, sel: MAP.sel, on: mapOn(), mode: G.mode }));
  assert.deepEqual(r, { u: 1, sel: AKUX, on: true, mode: 'dock' }, 'the gate network, with Akux picked, and she is still docked');
  // a click on a system picks it; a drag turns the map and picks nothing; the wheel zooms
  r = g.play(() => {
    const p = MAP.proj.find(p => p.id !== MAP.sel && p.id !== G.sys);
    const ev = (t, o) => new MouseEvent(t, Object.assign({ bubbles: true, clientX: p.x, clientY: p.y }, o));
    cv.dispatchEvent(ev('mousedown')); dispatchEvent(ev('mouseup'));
    const picked = MAP.sel === p.id;
    const R0 = JSON.stringify(MAP.R); MAP.sel = G.sys;
    cv.dispatchEvent(ev('mousedown', { clientX: 300, clientY: 300 })); cv.dispatchEvent(ev('mousemove', { clientX: 380, clientY: 330 })); dispatchEvent(ev('mouseup', { clientX: 380, clientY: 330 }));
    const turned = JSON.stringify(MAP.R) !== R0, none = MAP.sel === G.sys;
    const z0 = MAP.zoom; cv.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true }));
    return { picked, turned, none, zoomed: MAP.zoom > z0, mode: G.mode };
  });
  assert.deepEqual(r, { picked: true, turned: true, none: true, zoomed: true, mode: 'dock' }, 'a click picks, a drag turns, the wheel zooms, and G.mode stays dock');
});

test('Setting a hyperdrive target on the map over the dock tells her in a toast, and leaves the port\'s notes as they were; in flight it is a message as it was', () => {
  for (const how of ['the side panel button', 'J', 'X on a gamepad']) {
    const g = load();
    g.run('startNew(21)');
    gamepad(g);
    g.run(`G.p.hull = 'concord'; G.p.cargo = { food: 99999 }; PORT.notes = ['Docked at Port Belith.']`);
    const was = docked(g, 'market');
    g.run(`UI.mapOpen('${AKUX}')`);
    g.run(`document.getElementById('toast').innerHTML = ''`);
    if (how === 'J') key(g, 'KeyJ'); else if (how === 'X on a gamepad') tap(g, 2); else assert.equal(click(g, 'Set hyperdrive target'), true, 'the side panel offers it');
    const r = g.play(() => ({ hyper: G.hyper, toasts: [...document.querySelectorAll('#toast div')].map(d => d.textContent), notes: PORT.notes.slice() }));
    assert.equal(r.hyper, AKUX, `${how}: Akux is her hyperdrive target`);
    assert.equal(r.toasts.length, 1, `${how}: she is told, in a toast`); assert.match(r.toasts[0], /^Hyperdrive target: /);
    assert.deepEqual(r.notes, was.notes, `${how}: the port's notes are as they were`);
    key(g, 'KeyM');
    const now = look(g); // the target is the one thing set, so the whole career is not compared
    assert.deepEqual(now.notes, was.notes, `${how}: and when she closes the map`); assert.equal(now.day, was.day); assert.equal(now.tab, 'market');
  }
  // in flight nothing changes: the words are a message
  const g = load();
  g.run('startNew(21)'); g.run(`G.p.hull = 'concord'; G.p.cargo = { food: 99999 }; UI.closePapers()`); key(g, 'Escape');
  g.run(`F.msgs = []; document.getElementById('toast').innerHTML = ''; UI.mapOpen('${AKUX}')`);
  key(g, 'KeyJ');
  const r = g.play(() => ({ mode: G.mode, hyper: G.hyper, msgs: F.msgs.map(m => m.text), toasts: document.querySelectorAll('#toast div').length }));
  assert.equal(r.mode, 'map', 'in flight the map takes the screen'); assert.equal(r.hyper, AKUX);
  assert.ok(r.msgs.some(m => /^Hyperdrive target: /.test(m)), `a message, as it was: ${JSON.stringify(r.msgs)}`);
  assert.equal(r.toasts, 0, 'and no toast');
});

test('Setting a hyperdrive target on the map over the dock, a hungry ship is told in 2 toasts, the target\'s and then the galley\'s warning in a gate\'s words, and the target is set all the same', () => {
  const g = load();
  g.run('startNew(21)');
  g.run(`G.p.hull = 'concord'; G.p.cargo = { food: 0 }; PORT.notes = ['Docked at Port Belith.']`);
  docked(g, 'market');
  g.run(`UI.mapOpen('${AKUX}')`);
  g.run(`document.getElementById('toast').innerHTML = ''`);
  assert.equal(click(g, 'Set hyperdrive target'), true, 'the side panel offers it');
  const r = g.play(akux => { const days = hyperDays(G.sys, akux); return { hyper: G.hyper, days, need: foodPerDay(true) * days, toasts: [...document.querySelectorAll('#toast div')].map(d => d.textContent), notes: PORT.notes.slice() }; }, AKUX);
  assert.equal(r.hyper, AKUX, 'the warning stops nothing: Akux is her hyperdrive target');
  assert.equal(r.toasts.length, 2, `2 toasts, the target's and the warning: ${JSON.stringify(r.toasts)}`);
  assert.match(r.toasts[0], /^Hyperdrive target: /, 'the message that names the target comes first');
  assert.equal(r.toasts[1], `Warning: the jump takes ${r.days} days and the galley holds 0 of the ${r.need} rations the crew will eat.`, 'then the warning, in the gate\'s words');
  assert.ok(r.need > 0, `the crew eat ${r.need} rations on the jump`);
  assert.deepEqual(r.notes, ['Docked at Port Belith.'], 'the port\'s notes are as they were');
});

test('On a gamepad, closing the map puts the outline back on the button that opened it', () => {
  const outlined = g => g.play(() => ({ text: PAD.focus && PAD.focus.textContent.trim(), on: !!PAD.focus && PAD.focus.classList.contains('padfocus'), live: !!PAD.focus && $panel.contains(PAD.focus), open: UI.open }));
  const opened = (g, where) => {
    g.run('startNew(21)'); gamepad(g);
    if (where === 'entry') g.run(`UI.closePapers(); ACT.tab('market'); UI.encOpen('system:${AKUX}')`); else g.run(`UI.closePapers(); ACT.tab('jobs')`);
    g.frames(3);
    g.run(`padSet([...padItems()].find(b => b.textContent.trim() === 'Show on gate map'))`);
    return outlined(g);
  };
  for (const where of ['entry', 'jobs']) {
    const g = load(), was = opened(g, where);
    assert.equal(was.text, 'Show on gate map', `${where}: the outline is on "Show on gate map"`);
    tap(g, 0); // A opens the map
    assert.equal(look(g).on, true, `${where}: A opened the map`);
    g.frames(3);
    tap(g, PAD_B); g.frames(3); // B closes it
    assert.equal(look(g).on, false, `${where}: B closed the map`);
    const now = outlined(g);
    assert.deepEqual([now.text, now.on, now.live, now.open], ['Show on gate map', true, true, was.open], `${where}: the outline is where she left it`);
  }
  // an entry opened over the map and closed leaves nothing stale: closing the map still gives back her place
  const g = load(); opened(g, 'jobs');
  tap(g, 0); g.frames(3);
  g.run(`UI.encOpen('system:${VECOTAL}')`); g.frames(3); g.run('ACT.encclose()'); g.frames(3);
  tap(g, PAD_B); g.frames(3);
  const now = outlined(g);
  assert.deepEqual([now.text, now.on], ['Show on gate map', true], 'after an entry over the map, closed, the outline is still where she left it');
});
