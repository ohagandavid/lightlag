'use strict';
// A way back (tests/stories/a-way-back.feature): a captain far from home, and the arrows and marks the gate map gives her.
// The steps play the map as a person does (keys, the wheel, a click on the canvas, the D-pad) and read what it drew
// in its last frame: MAP.arrows, MAP.proj, and MAP.core (js/gui/map/arrows.js).
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const NAME = '([A-Z][a-z]+)';
// Steps run inside the page, so the helpers they share are put there once, in STORY.mem.
function helpers() {
  // The id of a system by name, as far as 16 jumps from where she is.
  STORY.mem.wb = {
    sys: name => { const id = [...bfs(G.sys, 16, 3000).keys()].find(i => sysName(stub(i)) === name); if (id == null) throw new Error(`no system called ${name} within 16 jumps`); return id; },
    // a hyperdrive jump, the galley full and the crew paid, through the spool and the crossing
    jump(sid) {
      G.p.cargo = { food: 9000 }; G.p.credits = 1e6; G.p.morale = 90;
      const a = stub(G.sys), b = stub(sid); P.a = Math.atan2(b.y - a.y, b.x - a.x); G.hyper = sid;
      if (!startHyper()) throw new Error('the hyperdrive did not start');
      for (let n = 0; F.spool && n < 2000; n++) spoolTick(1 / 60);
      finishTransit(); F.ents = []; F.msgs = []; G.hyper = null;
    },
    // the arrow of a way back, or of the home of her career
    arrow: id => MAP.arrows.find(a => a.id === id),
    home: () => U.homeCiv.cap,
    // a click on the canvas, as the mouse makes it: the press on the canvas, the release on the window
    click(x, y) {
      const cv = document.getElementById('cv');
      cv.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0, bubbles: true }));
      window.dispatchEvent(new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0, bubbles: true }));
      STORY.frames(2);
    }
  };
}
const play = (world, fn, ...a) => world.play(helpers).then(() => world.play(fn, ...a));

Given(new RegExp(`^she has jumped by hyperdrive to ${NAME}(?: and on to ${NAME})?, with the galley kept full and the crew paid$`), function (a, b) {
  return play(this, (a, b) => { for (const n of [a, b].filter(Boolean)) STORY.mem.wb.jump(STORY.mem.wb.sys(n)); }, a, b);
});
Given('she flies a {hull}, which fits every gate', function (hull) { return this.play(h => { G.p.hull = h; fitHull(h); syncP(); }, hull); });

// ---------- the wheel and the clicks ----------
When('{captain} rolls the wheel out {int} notches', function (c, n) { return this.play(n => { for (let i = 0; i < n; i++) { STORY.wheel(+1); STORY.frames(2); } }, n); });
When('{captain} clicks the arrow home', function (c) {
  return play(this, () => { const a = STORY.mem.wb.arrow(STORY.mem.wb.home()); if (!a) throw new Error('no arrow points home'); STORY.mem.wb.click(a.x, a.y); });
});
// A tap is the press and the release of a click at the same place.
When('{captain} taps the arrow home', function (c) {
  return play(this, () => { const a = STORY.mem.wb.arrow(STORY.mem.wb.home()); if (!a) throw new Error('no arrow points home'); STORY.mem.wb.click(a.x, a.y); });
});
When(new RegExp(`^she clicks the dot of ${NAME}$`), function (n) {
  return play(this, n => { const id = STORY.mem.wb.sys(n), p = MAP.proj.find(q => q.id === id); if (!p) throw new Error(`${n} has no dot on the map`); STORY.mem.wb.click(p.x, p.y); }, n);
});
When(/^she presses M and picks (Talgolgol|Vorak|Sarsarmi)$/, function (n) {
  return play(this, n => { STORY.press('KeyM'); STORY.frames(2); const id = STORY.mem.wb.sys(n), p = MAP.proj.find(q => q.id === id); if (!p) throw new Error(`${n} has no dot on the map`); STORY.mem.wb.click(p.x, p.y); }, n);
});
When('{captain} presses I and types {string} in the box', function (c, text) { return this.play(t => { STORY.press('KeyI'); STORY.enc.type(t); }, text); });
// 1 click, as a browser makes it: the press on the name, the box losing the pointer (it says it has changed), the release.
When(new RegExp(`^she clicks ${NAME} in the list, once$`), function (n) {
  return this.play(n => {
    const find = () => [...document.querySelectorAll('#encfound [data-a="enc"]')].find(x => x.dataset.v.startsWith('system:') && x.textContent.startsWith(n));
    const pressed = find(); if (!pressed) throw new Error(`${n} is not in the list`);
    pressed.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    const b = document.getElementById('encbox'); b.dispatchEvent(new Event('change', { bubbles: true })); b.blur();
    const released = find(); released.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }));
    if (released === pressed && pressed.isConnected) pressed.click();
    STORY.frames(1);
  }, n);
});
When(/^she presses the D-pad towards the arrow home until the pick no longer moves$/, function () {
  return play(this, () => {
    const pad = (i, v) => { window.__padSet(i, v); STORY.frames(1); };
    for (let n = 0; n < 200; n++) {
      if (MAP.sel === STORY.mem.wb.home()) break; // the arrow's own system: nothing lies further that way
      const a = STORY.mem.wb.arrow(STORY.mem.wb.home()), me = MAP.proj.find(p => p.id === (MAP.sel != null ? MAP.sel : G.sys)) || MAP.arrows.find(x => x.id === MAP.sel);
      if (!a || !me) break;
      const dx = a.x - me.x, dy = a.y - me.y, i = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 15 : 14) : (dy > 0 ? 13 : 12), was = MAP.sel;
      pad(i, 1); pad(i, 0); STORY.frames(1);
      if (MAP.sel === was) break;
    }
  });
});

// ---------- what the map shows ----------
Then(/^(Sarsarmi|Talgolgol|Vorak) is the one picked$/, async function (n) {
  const r = await play(this, n => [MAP.sel, STORY.mem.wb.sys(n)], n); assert.equal(r[0], r[1]);
});
const arrowTexts = world => world.play(() => { STORY.frames(1); return MAP.arrows.map(a => a.text); });
Then('the map is still titled {string}', async function (t) {
  const g = await this.play(() => { let got = null; const d = mapTitle; mapTitle = (...a) => { got = a[0]; return d(...a); }; try { STORY.frames(1); } finally { mapTitle = d; } return got; });
  assert.equal(g, t);
});
Then('an arrow at the edge of the map reads {string}', async function (t) { assert.ok((await arrowTexts(this)).includes(t), `the arrows read ${JSON.stringify(await arrowTexts(this))}`); });
Then('the arrow reads {string}', async function (t) { assert.ok((await arrowTexts(this)).includes(t), `the arrows read ${JSON.stringify(await arrowTexts(this))}`); });
Then(new RegExp(`^${NAME} is marked "([^"]+)" beside its name$`), async function (n, mark) {
  const label = await play(this, n => { const id = STORY.mem.wb.sys(n), p = MAP.proj.find(q => q.id === id); return p && p.label; }, n);
  assert.ok(label && label.split(' · ').includes(mark), `${n} reads ${JSON.stringify(label)}`);
});
Then(new RegExp(`^no arrow points to ${NAME}, the system she is in$`), async function (n) {
  const r = await play(this, n => MAP.arrows.some(a => a.id === STORY.mem.wb.sys(n)), n); assert.equal(r, false);
});
// The ring is looked for in what is drawn: the ring's drawing (mapRing) is watched while 1 frame is drawn.
Then('the arrow home is ringed', async function () {
  const r = await play(this, () => {
    const a = STORY.mem.wb.arrow(STORY.mem.wb.home()), rings = [], was = mapRing;
    mapRing = (x, y, r) => { rings.push([x, y, r]); return was(x, y, r); };
    try { STORY.frames(1); } finally { mapRing = was; }
    return { arrow: !!a, ring: !!a && rings.some(v => Math.abs(v[0] - a.x) < 1 && Math.abs(v[1] - a.y) < 1) };
  });
  assert.deepEqual(r, { arrow: true, ring: true });
});
Then('the map has no arrow home', async function () { assert.equal(await play(this, () => !!STORY.mem.wb.arrow(STORY.mem.wb.home())), false); });
Then('the map has no arrow but the galactic core\'s', async function () { assert.deepEqual(await arrowTexts(this), []); });
Then('the map has {int} arrow beside the galactic core\'s', async function (n) { assert.equal((await arrowTexts(this)).length, n); });
Then(new RegExp(`^its dot reads "([^"]+)"$`), async function (t) {
  const label = await this.play(() => (MAP.proj.find(p => p.id === MAP.sel) || {}).label); assert.equal(label, t);
});
Then('nothing on the map is marked {string} or {string}', async function (a, b) { await nothingMarked(this, [a, b]); });
Then('nothing on the map is marked {string}', async function (a) { await nothingMarked(this, [a]); });
async function nothingMarked(world, words) {
  const r = await world.play(() => MAP.proj.map(p => p.label).concat(MAP.arrows.map(a => a.text)).filter(Boolean));
  for (const w of words) assert.deepEqual(r.filter(t => t.includes(w)), [], `"${w}" is on the map`);
}
// Every arrow, its label, and the core's marker lie clear of the side panel: its real box on the page when the page has a
// layout, else the part of the map the code says it leaves clear.
Then('every arrow and mark on the map is clear of the side panel', async function () {
  const r = await this.play(() => {
    const sb = document.getElementById('side').getBoundingClientRect(), laid = sb.width > 0 && sb.height > 0;
    const c = mapClear(), ins = b => laid ? b.x + b.w <= sb.left + 0.5 || b.y + b.h <= sb.top + 0.5 || b.x >= sb.right || b.y >= sb.bottom : b.x >= c.x && b.y >= c.y && b.x + b.w <= c.x + c.w && b.y + b.h <= c.y + c.h;
    return { n: MAP.arrows.length, out: MAP.arrows.filter(a => !ins(a.box) || !ins({ x: a.x - 10, y: a.y - 10, w: 20, h: 20 })).map(a => a.text), core: ins(MAP.core.box) };
  });
  assert.ok(r.n > 0, 'the map has no arrow'); assert.deepEqual(r.out, []); assert.ok(r.core, 'the core\'s marker lies outside the clear part');
});

// ---------- the galley's warning ----------
// In flight the target's message is a line on the ship's display, which she reads when she closes the map.
Then('the ship\'s display says {string}', async function (text) {
  const lines = await this.play(() => STORY.msgs());
  assert.ok(lines.includes(text), `the display said: ${JSON.stringify(lines)}`);
});
Then('the game gives no warning about the galley', async function () {
  const said = await this.play(() => STORY.msgs().concat([...document.querySelectorAll('#toast div')].map(d => d.textContent), STORY.notes()));
  assert.deepEqual(said.filter(t => /^Warning: the jump/.test(t)), []);
});
