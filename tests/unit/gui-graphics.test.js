'use strict';
// Graphics are a browser preference, independent of the captain, the seed, and the flight.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const selected = g => g.document.querySelector('[data-a="graphics"][aria-pressed="true"]').dataset.v;
const choose = (g, mode) => g.document.querySelector(`[data-a="graphics"][data-v="${mode}"]`).click();
const key = (g, repeat = false) => g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'KeyL', repeat }));

test('the title and pause menu share one preference without resetting inputs or the career', t => {
  const g = load();
  t.after(() => g.close());
  assert.equal(selected(g), 'astra');
  g.els.seed.value = '424242';
  choose(g, 'classic');
  assert.equal(g.els.seed.value, '424242');
  assert.equal(selected(g), 'classic');
  assert.equal(g.store['lightlag.graphics'], 'classic');
  g.run('ACT.start(); ACT.undock(); UI.menu()');
  assert.equal(selected(g), 'classic');
  const saved = g.run('G');
  g.frames(2);
  assert.equal(g.run('astraTextures.size'), 0, 'Classic skips all Astra textures');
  choose(g, 'astra');
  assert.equal(g.store['lightlag.graphics'], 'astra');
  assert.equal(selected(g), 'astra');
  assert.equal(g.run('UI.open'), 'menu');
  g.frames(2);
  assert.ok(g.run('astraTextures.size') > 0, 'the paused view redraws immediately');
  key(g);
  assert.equal(selected(g), 'astra', 'the flight shortcut is ignored in a panel');
  assert.deepEqual(g.run('G'), saved);
  g.run('UI.close()');
  key(g); key(g, true);
  assert.equal(g.run('astra'), false);
  assert.equal(g.store['lightlag.graphics'], 'classic');
  key(g);
  assert.equal(g.els.toast.children.length, 1, 'repeated comparisons replace the previous notice');
  assert.equal(g.store['lightlag.graphics'], 'astra');
  assert.deepEqual(g.run('G'), saved);
});

test('a missing, invalid, or inaccessible preference still lets the captain switch', t => {
  const g = load();
  t.after(() => g.close());
  for (const value of ['classic', 'astra', 'unknown']) {
    g.store['lightlag.graphics'] = value;
    g.run('readGraphics(); UI.intro()');
    assert.equal(selected(g), value === 'classic' ? value : 'astra');
  }
  g.run("Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); readGraphics(); UI.intro()");
  choose(g, 'classic');
  assert.equal(selected(g), 'classic');
  assert.deepEqual(g.errors, []);
});

test('drawing the same flight in either mode leaves the simulation and its random stream alike', t => {
  function fly(mode) {
    const g = load();
    t.after(() => g.close());
    choose(g, mode);
    g.run('startNew(424242); ACT.undock(); INPUT.k.KeyW = true');
    g.frames(45);
    assert.deepEqual(g.slips, []);
    assert.deepEqual(g.errors, []);
    return g.run('[G, P.x, P.y, F.ents.map(e => [e.x, e.y]), R.f()]');
  }
  assert.deepEqual(fly('classic'), fly('astra'));
});

// Rules 1 to 6 of tests/stories/two-looks.feature, each titled with the rule's own sentence.
const looks = g => ({ astra: g.run('astra'), body: g.document.body.classList.contains('astra'), pressed: selected(g) });
const toasts = g => [...g.els.toast.children].map(c => c.textContent);

test('A browser that holds no choice, or holds any word but "classic", or may not be read, shows Astra', t => {
  const fresh = load(); t.after(() => fresh.close());
  assert.equal(fresh.store['lightlag.graphics'], undefined, 'a browser that holds no choice');
  assert.deepEqual(looks(fresh), { astra: true, body: true, pressed: 'astra' });
  for (const word of ['astra', 'Classic', 'CLASSIC', ' classic', '', 'low', '0', 'null']) {
    const g = load(); t.after(() => g.close());
    g.store['lightlag.graphics'] = word; g.run('readGraphics(); UI.intro()');
    assert.deepEqual(looks(g), { astra: true, body: true, pressed: 'astra' }, `the word "${word}" is Astra`);
  }
  const classic = load(); t.after(() => classic.close());
  classic.store['lightlag.graphics'] = 'classic'; classic.run('readGraphics(); UI.intro()');
  assert.deepEqual(looks(classic), { astra: false, body: false, pressed: 'classic' }, 'only "classic" is Classic');
  const blocked = load(); t.after(() => blocked.close());
  blocked.run("Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); readGraphics(); UI.intro()");
  assert.deepEqual(looks(blocked), { astra: true, body: true, pressed: 'astra' }, 'a store the game may not read');
  assert.deepEqual(blocked.errors, []);
});

test('The title screen and the Settings of the Esc menu each offer Classic and Astra, and a press takes effect at once, leaves the screen open, and keeps what was typed', t => {
  const g = load(); t.after(() => g.close());
  const buttons = () => [...g.document.querySelectorAll('#panel [data-a="graphics"], .graphics [data-a="graphics"]')].map(b => [b.dataset.v, b.textContent]);
  // the title screen
  assert.deepEqual(buttons(), [['classic', 'Classic'], ['astra', 'Astra']]);
  assert.match(g.document.querySelector('.graphics').textContent, /^\s*Graphics/);
  g.els.seed.value = 'Typed seed';
  choose(g, 'classic');
  assert.equal(g.run('astra'), false, 'at once');
  assert.equal(g.run('UI.open'), 'intro', 'the title screen stays');
  assert.equal(g.els.seed.value, 'Typed seed', 'and what was typed');
  choose(g, 'astra');
  assert.equal(g.run('astra'), true);
  assert.equal(g.els.seed.value, 'Typed seed');
  // the Settings of the Esc menu, over a flight
  g.run('startNew(424242); ACT.undock(); UI.menu()');
  assert.equal(g.run('UI.open'), 'menu');
  assert.match(g.els.panel.innerHTML, /<h3>Settings<\/h3>/);
  assert.deepEqual(buttons(), [['classic', 'Classic'], ['astra', 'Astra']]);
  const box = g.document.querySelector('#cheat'); box.value = 'credits 5000';
  choose(g, 'classic');
  assert.equal(g.run('astra'), false, 'at once');
  assert.equal(g.run('UI.open'), 'menu', 'the menu stays open');
  assert.equal(g.document.querySelector('#cheat').value, 'credits 5000', 'and what was typed');
  assert.equal(selected(g), 'classic');
  g.frames(2);
  assert.equal(g.run('astraTextures.size'), 0, 'the view behind it is drawn in Classic');
  choose(g, 'astra'); g.frames(2);
  assert.ok(g.run('astraTextures.size') > 0, 'and in Astra');
  assert.deepEqual(g.errors, []);
});

test('L in flight switches the look and says "Graphics · Classic" or "Graphics · Astra", each notice replacing the last, and a held key switches once', t => {
  const g = load(); t.after(() => g.close());
  g.run('startNew(424242); ACT.undock()');
  assert.equal(g.run('astra'), true);
  key(g);
  assert.equal(g.run('astra'), false);
  assert.deepEqual(toasts(g), ['Graphics · Classic']);
  assert.equal(g.store['lightlag.graphics'], 'classic');
  key(g);
  assert.equal(g.run('astra'), true);
  assert.deepEqual(toasts(g), ['Graphics · Astra'], 'the second notice takes the first one\'s place');
  key(g); key(g);
  assert.equal(toasts(g).length, 1, 'only one notice is showing');
  // a held key: a press and then its repeats
  const before = g.run('astra');
  key(g); for (let i = 0; i < 6; i++) key(g, true);
  assert.equal(g.run('astra'), !before, 'switched once');
  assert.equal(toasts(g).length, 1);
  // with modifiers it is not the shortcut
  g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'KeyL', ctrlKey: true }));
  assert.equal(g.run('astra'), !before);
});

test('L does nothing on the title screen, over the papers, in a panel, at the dock, on the gate map, in a gate, or after the ship is lost', t => {
  const look = g => g.run('astra') + '/' + g.store['lightlag.graphics'];
  const stays = (g, what) => { const was = look(g), n = toasts(g).length; key(g); assert.equal(look(g), was, `${what}: the look is as it was`); assert.equal(toasts(g).length, n, `${what}: no notice`); };
  const g = load(); t.after(() => g.close());
  stays(g, 'the title screen');
  g.run('beginCareer(424242)');
  assert.equal(g.run('UI.open'), 'papers');
  stays(g, 'the papers');
  g.run('UI.closePapers()');
  assert.equal(g.run('G.mode'), 'dock');
  stays(g, 'the dock');
  g.run("ACT.tab('outfit')"); stays(g, 'a dock panel');
  g.run('ACT.undock()');
  g.run("UI.ship('crew')"); assert.equal(g.run('UI.open'), 'ship'); stays(g, 'a panel over the flight');
  g.run('UI.close()');
  g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'KeyM' }));
  assert.equal(g.run('mapOn()'), true); stays(g, 'the gate map');
  g.window.dispatchEvent(new g.window.KeyboardEvent('keydown', { code: 'KeyM' }));
  assert.equal(g.run('mapOn()'), false);
  g.run("jump(SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1))");
  assert.equal(g.run('!!F.transit'), true); stays(g, 'a gate');
  g.run('finishTransit()');
  // and in flight it still works, so the silences above are not a dead key
  key(g); assert.equal(g.run('astra'), false);
  key(g); assert.equal(g.run('astra'), true);
  g.run('F.dead = true'); stays(g, 'a lost ship');
  assert.deepEqual(g.errors, []);
});

test('The browser keeps the choice as "classic" or "astra" under lightlag.graphics, and neither the career nor a saved game holds it', t => {
  const g = load(); t.after(() => g.close());
  const names = o => o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => [k, ...names(v)]) : [];
  const choose = (g, mode) => g.run(`ACT.graphics('${mode}')`); // the menu's buttons, with no menu open
  g.run('startNew(424242); ACT.undock()');
  const career = () => g.run('JSON.stringify(G)'), saved = () => { g.run('autosave()'); return g.store['lightlag.save.v3']; };
  const careerBefore = career(), savedBefore = saved();
  assert.ok(savedBefore, 'a career is saved');
  choose(g, 'classic');
  assert.equal(g.store['lightlag.graphics'], 'classic');
  assert.equal(career(), careerBefore, 'the career is as it was');
  assert.equal(saved(), savedBefore, 'and so is what is saved');
  choose(g, 'astra');
  assert.equal(g.store['lightlag.graphics'], 'astra');
  assert.equal(saved(), savedBefore);
  assert.deepEqual(names(g.run('G')).filter(k => /graphic|astra|classic|look/i.test(k)), [], 'no name of it is in the career');
  assert.deepEqual(names(JSON.parse(savedBefore)).filter(k => /graphic|astra|classic|look/i.test(k)), [], 'nor in the saved game');
  // the only keys of the browser that hold it
  assert.deepEqual(Object.keys(g.store).filter(k => /graphic/i.test(k)), ['lightlag.graphics']);
  // a save made in one look loads in the other
  choose(g, 'classic'); const made = saved();
  choose(g, 'astra');
  g.run('applySave(JSON.parse(localStorage.getItem(SAVE_KEY)))');
  assert.equal(g.run('astra'), true, 'loading does not change the look');
  assert.equal(g.store['lightlag.graphics'], 'astra');
  const m = JSON.parse(made);
  assert.deepEqual(g.run('[G.sys, G.day, G.seed, G.p.credits, G.p.hull, G.p.morale]'), [m.sys, m.day, m.seed, m.p.credits, m.p.hull, m.p.morale], 'and the career is the one that was saved');
  assert.deepEqual(g.errors, []);
});

test('The same flight of 45 frames, drawn in either look, leaves the same career, the same positions, and the same next roll of the dice', t => {
  function fly(mode) {
    const g = load({ pixels: true });
    t.after(() => g.close());
    choose(g, mode);
    g.run('startNew(424242); ACT.undock(); INPUT.k.KeyW = true; INPUT.k.KeyD = true');
    g.frames(45);
    assert.deepEqual(g.slips, []);
    assert.deepEqual(g.errors, []);
    assert.equal(g.painted.length > 0, mode === 'astra', `${mode}: the pictures painted`);
    return g.run('[JSON.stringify(G), P.x, P.y, P.a, F.ents.map(e => [e.x, e.y, e.a]), F.roids.map(r => [r.x, r.y]), R.f()]');
  }
  const classic = fly('classic'), astra = fly('astra');
  assert.ok(classic[1] !== 0 || classic[2] !== 0, 'the ship moved');
  assert.deepEqual(astra, classic);
});
