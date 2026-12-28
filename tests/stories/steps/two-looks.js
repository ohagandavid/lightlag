'use strict';
// Two looks (tests/stories/two-looks.feature): the Graphics control, the L key, what the browser
// remembers, and that each look draws everything the game has. The page is played with its real
// buttons and keys; to see which look drew a thing, the page's own drawing functions are watched
// (a counter beside each, nothing changed in them) and the counts are read back by the Then.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const LOOK = /^(Astra|Classic)$/;
const name = v => v[0].toUpperCase() + v.slice(1);

// ---------- in the page ----------
// Steps run inside the page, so what they share is put there once, in STORY.mem.look.
function helpers() {
  if (STORY.mem.look) return;
  const L = STORY.mem.look = { n: {}, rows: [], switches: 0 };
  const bump = k => { L.n[k] = (L.n[k] || 0) + 1; };
  // Counts each call of a drawing function (by what it was asked to draw, where that matters).
  const watch = (obj, fn, tag) => {
    const f = obj[fn];
    if (typeof f !== 'function') throw new Error(`there is no ${fn} to watch`);
    obj[fn] = function (...a) { bump(tag ? `${fn}:${tag(...a)}` : fn); return f.apply(this, a); };
  };
  const w = window;
  for (const f of ['astraSky', 'astraTitle', 'astraRock', 'astraBolt', 'astraTunnel', 'astraGate', 'astraJet', 'astraHole', 'drawStars', 'drawHole', 'drawMap']) watch(w, f);
  watch(w, 'astraSun', st => st.cls);
  for (const f of ['astraOrb', 'astraStation', 'astraCylinder', 'planetTex', 'drawRogue', 'drawPlanet', 'drawStructure']) watch(w, f, l => l.id);
  watch(w, 'astraHull', h => h.shape);
  watch(w, 'drawShip', e => (e.h || HULL[e.hull]).shape);
  watch(w, 'drawTransit', () => F.transit ? 'busy' : 'idle');
  watch(ACT, 'graphics');
  const ASTRA = k => k.startsWith('astra'), CLASSIC = k => /^(drawStars|drawHole|drawRogue|planetTex)(:|$)/.test(k);
  const diff = a => Object.fromEntries(Object.entries(L.n).map(([k, v]) => [k, v - (a[k] || 0)]).filter(([, v]) => v > 0));
  L.switchesAt = () => L.n['graphics'] || 0;
  // Runs `run`, lets the game draw a few frames, and notes what ran: the keys of `need` that did not
  // (shared by both looks, and the look's own), and the other look's drawing that did.
  L.row = (kind, what, need, run) => {
    const a = Object.assign({}, L.n);
    run(); STORY.frames(3);
    const d = diff(a), keys = Object.keys(d), own = (astra ? need.astra : need.classic) || [];
    const missing = [...(need.shared || []), ...own].filter(k => !d[k]);
    const strays = keys.filter(astra ? CLASSIC : ASTRA);
    L.rows.push({ kind, what, look: astra ? 'astra' : 'classic', missing, strays });
  };
  // Runs `fn` and says how it left the look: before, after, and how many times the game switched.
  L.out = fn => { const was = astra, n = L.switchesAt(); fn(); return { before: was, after: astra, switches: L.switchesAt() - n }; };
  // Holds the ship still a gap away from a place (outside the heat of a sun), for a few frames.
  L.beside = (x, y, gap, run) => () => { const f = () => { P.x = x + gap; P.y = y; P.vx = P.vy = 0; }; f(); run(f); };
}
const play = (w, fn, ...a) => w.play(helpers).then(() => w.play(fn, ...a));

// What the Graphics control says is chosen, read off the page.
const chosen = world => world.play(() => [...document.querySelectorAll('[data-a="graphics"][aria-pressed="true"]')].map(b => b.dataset.v + ':' + b.textContent));
// What the game is drawing in: the flag, the body's class, and a few frames of the look's own drawing.
const drawn = (world, look) => play(world, look => {
  const a = Object.assign({}, STORY.mem.look.n);
  STORY.frames(2);
  const n = STORY.mem.look.n, d = k => (n[k] || 0) - (a[k] || 0);
  return { astra, body: document.body.classList.contains('astra'), sky: d('astraSky'), stars: d('drawStars'), strayAstra: Object.keys(n).filter(k => k.startsWith('astra') && d(k) > 0), look };
}, look);
const assertDrawn = (r, look) => {
  const want = look === 'astra';
  assert.deepEqual({ astra: r.astra, body: r.body }, { astra: want, body: want }, `the flag and the page's class`);
  if (want) assert.ok(r.sky > 0 && r.stars === 0, `Astra's sky ran ${r.sky} times and Classic's stars ${r.stars}`);
  else assert.ok(r.stars > 0 && r.strayAstra.length === 0, `Classic's stars ran ${r.stars} times and Astra's ${r.strayAstra.join(', ')}`);
};

// ---------- choosing ----------
Then(/^the Graphics control shows (Astra|Classic) chosen$/, async function (look) {
  assert.deepEqual(await chosen(this), [`${look.toLowerCase()}:${look}`]);
});
When(/^(?:she|he|they) chooses? (Astra|Classic) graphics$/, async function (look) {
  // what she had typed and the career, as they stand before the press
  this.before = await this.play(() => ({ career: JSON.stringify(typeof G === 'undefined' || !G ? null : G), ship: typeof P === 'undefined' || !P ? null : [P.x, P.y], seed: document.getElementById('seed') && document.getElementById('seed').value }));
  await play(this, look => { STORY.click('graphics', look); STORY.frames(2); }, look.toLowerCase());
});
Then(/^(?:she|he|they) (?:is|are) still at the title screen$/, async function () {
  assert.equal(await this.play(() => UI.open), 'intro');
});
Then('the browser remembers her/his/their choice of look as {string}', async function (word) {
  assert.equal(await this.play(() => localStorage.getItem('lightlag.graphics')), word);
});
Then(/^the menu is still open, with the view behind it drawn in (Astra|Classic)$/, async function (look) {
  assert.equal(await this.play(() => UI.open), 'menu');
  assertDrawn(await drawn(this, look.toLowerCase()), look.toLowerCase());
});
Then('her/his/their career is as it was before {captain} chose', async function (c) {
  const now = await this.play(() => ({ career: JSON.stringify(G), ship: [P.x, P.y] }));
  assert.ok(this.before.career && this.before.career === now.career, 'the career changed');
  assert.deepEqual(now.ship, this.before.ship, 'the ship moved');
});
Then('her/his/their saved game holds no word of the look', async function () {
  const text = await this.play(() => { if (!autosave(true)) throw new Error('the game could not be saved'); return localStorage.getItem(SAVE_KEY); });
  assert.ok(text && text.length > 1000, 'no saved game');
  assert.doesNotMatch(text, /graphics|astra|classic/i);
});
Given(/^(?:she|he|they) (?:has|have) chosen (Astra|Classic) graphics$/, async function (look) {
  await play(this, look => {
    // the control is in the Settings of the Esc menu, which a docked captain cannot open: she casts off first
    STORY.undock();
    STORY.press('Escape');
    if (UI.open !== 'menu') throw new Error(`Escape opened ${UI.open || 'nothing'}`);
    STORY.click('graphics', look); STORY.press('Escape');
  }, look.toLowerCase());
  assertDrawn(await drawn(this, look.toLowerCase()), look.toLowerCase());
});

// ---------- the L key ----------
// What a press of L did: the look before and after, and how many times the game switched.
// `fn` runs in the page, inside L.out, which says what it did to the look
const pressed = (world, fn) => play(world, fn).then(r => { world.press = r; });
const out = fn => `() => STORY.mem.look.out(${fn})`;
// (a plain "she presses L" is captain.js's)
When(/^(?:she|he|they) casts? off and presses? L$/, function () { return pressed(this, out(() => { STORY.undock(); STORY.press('KeyL'); })); });
When(/^(?:she|he|they) holds? L down$/, function () {
  return pressed(this, out(() => {
    const key = (type, repeat) => document.body.dispatchEvent(new KeyboardEvent(type, { code: 'KeyL', key: 'l', repeat, bubbles: true, cancelable: true }));
    key('keydown', false); STORY.frames(2);
    for (let i = 0; i < 6; i++) { key('keydown', true); STORY.frames(2); }
    key('keyup', false);
  }));
});
When(/^(?:she|he|they) opens? the gate map and presses? L$/, function () {
  return pressed(this, out(() => { STORY.press('KeyM'); if (!mapOn()) throw new Error('the map did not open'); STORY.frames(1); STORY.press('KeyL'); }));
});
When(/^(?:she|he|they) closes? the map, enters? the gate to the first neighbouring system, and presses? L in its throat$/, function () {
  return pressed(this, out(() => {
    STORY.press('KeyM'); if (mapOn()) throw new Error('the map did not close');
    STORY.lineUpFor(links(G.sys)[0].to); STORY.press('KeyJ');
    if (!F.transit) throw new Error(`pressing J did nothing: "${STORY.lastMsg()}"`);
    STORY.frames(5);
    if (!F.transit) throw new Error('the crossing was over before L was pressed');
    STORY.press('KeyL');
  }));
});
Then(/^the game is (?:still )?drawn in (Astra|Classic)$/, async function (look) {
  assertDrawn(await drawn(this, look.toLowerCase()), look.toLowerCase());
});
Then(/^the game is drawn in (Astra|Classic), and a notice says "(.+)"$/, async function (look, text) {
  assertDrawn(await drawn(this, look.toLowerCase()), look.toLowerCase());
  assert.equal(await this.play(() => document.getElementById('toast').lastElementChild.textContent), text);
});
Then('only one such notice is showing', async function () {
  const notes = await this.play(() => [...document.getElementById('toast').children].map(d => d.textContent).filter(t => t.startsWith('Graphics · ')));
  assert.equal(notes.length, 1, notes.join(' | '));
});
Then('the look has changed once', function () {
  assert.deepEqual(this.press, { before: !this.press.after, after: this.press.after, switches: 1 });
});
Then('the look has not changed', function () {
  assert.deepEqual({ ...this.press, same: this.press.before === this.press.after }, { before: this.press.before, after: this.press.before, switches: 0, same: true });
});

// ---------- only paint ----------
const FLIGHT = 45;
// each flight is flown in a page of its own, a browser with nothing yet kept
const flight = async (world, look) => {
  await world.engine.close(); await world.engine.open(world.window);
  return play(world, (look, frames, seed) => {
  STORY.click('graphics', look); STORY.newCareer(seed);
  if (astra !== (look === 'astra')) throw new Error('the look did not change');
  STORY.undock(); STORY.keyDown('KeyW'); STORY.frames(frames); STORY.keyUp('KeyW');
  return { career: JSON.stringify(G), ships: [P, ...F.ents].map(e => [e.x, e.y, e.a, e.vx, e.vy]), roll: [R.f(), R.f(), R.f()], look: astra };
}, look, FLIGHT, 424242);
};
When(/^a captain flies (\d+) frames out from the capital of galaxy (\d+) under thrust, once in (Astra|Classic) and once in (Astra|Classic)$/, async function (n, seed, a, b) {
  assert.deepEqual([+n, +seed], [FLIGHT, 424242], 'the helper flies 45 frames from galaxy 424242');
  this.flights = [await flight(this, a.toLowerCase()), await flight(this, b.toLowerCase())];
  assert.deepEqual(this.flights.map(f => f.look), [a === 'Astra', b === 'Astra']);
});
Then('both flights leave the same career', function () {
  const [a, b] = this.flights; assert.ok(a.career.length > 1000); assert.ok(a.career === b.career, 'the careers differ');
});
Then('every ship is in the same place in both', function () {
  const [a, b] = this.flights; assert.ok(a.ships.length >= 1 && a.ships.flat().every(Number.isFinite));
  assert.deepEqual(a.ships, b.ships);
});
Then('the next roll of the dice is the same in both', function () {
  const [a, b] = this.flights; assert.deepEqual(a.roll, b.roll); assert.notEqual(a.roll[0], a.roll[1], 'the dice did not roll');
});

// ---------- everything there is to draw ----------
When('each of the {int} kinds of sun is set before her in turn', async function (n) {
  const kinds = await play(this, () => Object.keys(STARCLASS));
  assert.equal(kinds.length, n);
  await play(this, kinds => {
    const L = STORY.mem.look, u = SYS(G.sys).suns[0];
    for (const k of kinds) {
      const was = u.st, c = sunPos(u, G.day);
      u.st = Object.assign({}, was, STARCLASS[k], { cls: k });
      L.row('sun', `a sun of class ${k}`, k === 'BH' ? { astra: ['astraHole'], classic: ['drawHole'] } : { astra: [`astraSun:${k}`] }, L.beside(c.x, c.y, STARCLASS[k].r * 1.7 + 150, f => { for (let i = 0; i < 3; i++) { f(); STORY.frames(1); } }));
      u.st = was;
    }
  }, kinds);
});
// A world of its own kind beside her: a copy of one of the system's, as a new body of the system.
const world = (kind, extra, rogue = false) => ({ kind, extra, rogue });
When('each of the {int} kinds of planet is set before her, one of them ringed and one settled', async function (n) {
  const kinds = await play(this, () => Object.keys(PK));
  assert.equal(kinds.length, n);
  await play(this, kinds => {
    const L = STORY.mem.look, s = SYS(G.sys), base = s.locs.find(l => l.type === 'planet' && !l.moon), home = s.locs.find(l => l.settle);
    kinds.forEach((k, i) => {
      const l = Object.assign({}, base, { id: `look:${k}`, kind: k, name: `Look ${k}`, radius: 100, seed: 700 + i, fixed: { x: P.x + 300, y: P.y }, orbit: undefined, moon: false, rogue: false,
        ring: k === 'gas', tilt: 0.4, settle: k === 'temperate', owner: home ? home.owner : base.owner });
      s.locs.push(l);
      try { L.row('planet', `a ${k} world${l.ring ? ', ringed' : ''}${l.settle ? ', settled' : ''}`, { shared: [`drawPlanet:${l.id}`], astra: [`astraOrb:${l.id}`], classic: [`planetTex:${l.id}`] }, () => { P.vx = P.vy = 0; }); } finally { s.locs.pop(); }
    });
  }, kinds);
});
When('a rogue planet is set before her', function () {
  return play(this, () => {
    const L = STORY.mem.look, s = SYS(G.sys), base = s.locs.find(l => l.type === 'planet' && !l.moon), star = s.star;
    const l = Object.assign({}, base, { id: 'look:rogue', kind: 'icegiant', name: 'Look rogue', radius: 100, seed: 9, fixed: { x: P.x + 300, y: P.y }, orbit: undefined, moon: false, rogue: true, ring: false, settle: false });
    s.locs.push(l); s.star = null; // a rogue planet has no sun: the system's star is taken from the view while it is drawn
    try { L.row('rogue', 'a rogue planet', { shared: [`drawPlanet:${l.id}`], astra: [`astraOrb:${l.id}`], classic: [`drawRogue:${l.id}`] }, () => { P.vx = P.vy = 0; }); } finally { s.locs.pop(); s.star = star; }
  });
});
When('each of the {int} kinds of structure is set before her', async function (n) {
  const kinds = ['station', 'concourse', 'oneill', 'carrier', 'outpost', 'derelict', 'anomaly', 'node', 'gatehalf', 'gate'];
  assert.equal(kinds.length, n);
  await play(this, kinds => {
    const L = STORY.mem.look, s = SYS(G.sys), gate = s.locs.find(l => l.type === 'gate'), home = s.locs.find(l => l.settle);
    kinds.forEach((k, i) => {
      const l = Object.assign({}, k === 'gate' ? gate : {}, { id: `look:${k}`, sys: G.sys, type: k, name: `Look ${k}`, radius: k === 'gate' ? gate.radius : 60, seed: 40 + i, sp: 'human', owner: home ? home.owner : null,
        fixed: { x: P.x + 300, y: P.y }, orbit: undefined, links: k === 'gate' ? gate.links : [], cls: k === 'gate' ? gate.cls : 1 });
      const own = k === 'station' || k === 'concourse' ? { astra: [`astraStation:${l.id}`] } : k === 'oneill' ? { astra: [`astraCylinder:${l.id}`] } : k === 'gate' ? { astra: ['astraGate'] } : {};
      const grav = G.grav; if (k === 'gate') G.grav = true; // a gate is drawn lit only when the gravitic-assist HUD picks it out
      s.locs.push(l);
      try { L.row('structure', `a ${k}`, { shared: [`drawStructure:${l.id}`], ...own }, () => { P.vx = P.vy = 0; }); } finally { s.locs.pop(); G.grav = grav; }
    });
  }, kinds);
});
When('a ship of each of the {int} outlines passes her with its engines lit', async function (n) {
  const shapes = await play(this, () => Object.keys(SHAPES));
  assert.equal(shapes.length, n);
  await play(this, shapes => {
    const L = STORY.mem.look;
    for (const shape of shapes) {
      const h = [...Object.values(HULL), ...Object.values(NPCH)].find(h => h.shape === shape);
      if (!h) throw new Error(`no hull or creature is drawn with the ${shape} outline`);
      const e = STORY.near('human', 'trader', 250, 120);
      Object.assign(e, { h, size: h.size, thr: true, burn: false, vx: 0, vy: 0, x: P.x + 250, y: P.y + 120 });
      try { L.row('ship', `a ship with the ${shape} outline`, { shared: [`drawShip:${shape}`], astra: [`astraHull:${shape}`] }, () => { P.vx = P.vy = 0; e.thr = true; e.vx = e.vy = 0; }); } finally { F.ents.splice(F.ents.indexOf(e), 1); }
    }
  }, shapes);
});
When('{captain} looks at the gate map, crosses to a neighbouring system, and goes back to the title screen', function (c) {
  return play(this, () => {
    const L = STORY.mem.look;
    L.row('map', 'the gate map', { shared: ['drawMap'] }, () => { STORY.press('KeyM'); if (!mapOn()) throw new Error('the map did not open'); });
    STORY.press('KeyM'); if (mapOn()) throw new Error('the map did not close');
    L.row('crossing', 'a crossing', { astra: ['astraTunnel'], classic: ['drawTransit:busy'] }, () => STORY.jumpTo(links(G.sys)[0].to));
    L.row('title', 'the title screen', { astra: ['astraSky'], classic: ['drawStars'] }, () => { UI.intro(); if (UI.open !== 'intro') throw new Error('the title screen did not open'); });
  });
});
Then(/^every one of those was drawn in (Astra|Classic)$/, async function (look) {
  const r = await this.play(() => ({ rows: STORY.mem.look.rows, n: STORY.mem.look.n, astra }));
  const kinds = {};
  for (const row of r.rows) kinds[row.kind] = (kinds[row.kind] || 0) + 1;
  assert.deepEqual(kinds, { sun: 11, planet: 9, rogue: 1, structure: 10, ship: 18, map: 1, crossing: 1, title: 1 });
  const bad = r.rows.filter(x => x.look !== look.toLowerCase() || x.missing.length || x.strays.length);
  assert.deepEqual(bad.map(x => `${x.what} (${x.look}): missing ${x.missing.join(', ') || 'nothing'}; the other look's ${x.strays.join(', ') || 'nothing'}`), []);
  // the rest of the flight: the belt, the fight, and the sky behind everything
  const ran = k => r.n[k] || 0, astraKeys = Object.keys(r.n).filter(k => k.startsWith('astra'));
  if (look === 'Astra') {
    for (const k of ['astraSky', 'astraRock', 'astraBolt', 'astraTunnel', 'astraJet']) assert.ok(ran(k) > 0, `${k} never ran`);
    assert.equal(ran('drawStars'), 0, 'Classic\'s stars ran');
  } else {
    assert.ok(ran('drawStars') > 0 && ran('drawTransit:busy') > 0 && ran('drawMap') > 0, 'Classic drew no stars, crossing, or map');
    assert.deepEqual(astraKeys, [], 'Astra\'s drawing ran');
  }
  assert.equal(r.astra, look === 'Astra');
  assert.deepEqual(this.engine.slips, [], 'the canvas noted slips');
  assert.deepEqual(this.engine.errors, [], 'the page logged errors');
});
