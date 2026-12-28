'use strict';
// Playing with a gamepad: a stand-in controller in the standard layout, reported by
// navigator.getGamepads() and read by the game once a frame like a real one.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('assert');

const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, View: 8, Menu: 9, L3: 10, R3: 11, up: 12, down: 13, left: 14, right: 15 };

// Connects the stand-in pad and gives the page helpers to work it.
const connect = world => world.play(() => {
  const pad = window.__pad = { id: 'Story pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
  const set = (i, v) => { pad.buttons[i] = { pressed: v > 0.5, value: v }; };
  // presses and lets go, a few frames each, as a thumb would
  window.__padPress = i => { set(i, 1); STORY.frames(3); set(i, 0); STORY.frames(3); };
  window.__padHold = (i, s) => { set(i, 1); STORY.frames(Math.round(s * 60)); set(i, 0); STORY.frames(1); };
  window.__padSet = set;
  window.__stick = (x, y) => { pad.axes[0] = x; pad.axes[1] = y; };
  STORY.frames(3); // the game notices the pad
});
Given('{captain} has/have a gamepad connected', function (c) { return connect(this); });

const press = (world, b, n = 1) => world.play((i, n) => { for (let k = 0; k < n; k++) window.__padPress(i); return STORY.state(); }, BTN[b], n);
// (a story that only says she presses a button has not said she plugged the pad in)
When('{captain} presses/press {word} on the gamepad', async function (c, b) {
  if (!await this.play(() => !!window.__pad)) await connect(this);
  return press(this, b);
});
When('{captain} presses/press {word} on the gamepad twice', function (c, b) { return press(this, b, 2); });

Given('{captain} has/have opened New game from the pause menu', async function (c) {
  const open = await this.play(() => { STORY.undock(); STORY.press('Escape'); STORY.click('newgame'); return UI.open; });
  assert.equal(open, 'intro');
});
When('{captain} presses/press A on the gamepad until a career has begun', async function (c) {
  const n = await this.play(i => { for (let k = 1; k <= 5; k++) { window.__padPress(i); if (UI.open !== 'intro') return k; } return 0; }, BTN.A);
  assert.ok(n > 0, 'pressing A five times never began a career');
  // and once more, on the captain's papers
  assert.equal(await this.play(i => { const was = UI.open; window.__padPress(i); return was; }, BTN.A), 'papers');
});

// ---------- flight ----------
When('{captain} pushes/push the left stick all the way up for {int} second(s)', function (c, s) {
  return this.play(s => { STORY.mem.v0 = Math.hypot(P.vx, P.vy); window.__stick(0, -1); STORY.frames(s * 60); window.__stick(0, 0); STORY.frames(1); }, s);
});
Then('{captain} has/have moved off at speed', async function (c) {
  const v = await this.play(() => ({ v: Math.hypot(P.vx, P.vy), max: P.st.vmax }));
  assert.ok(v.v > v.max * 0.5, `going ${Math.round(v.v)} of a top speed of ${Math.round(v.max)}`);
});
When('{captain} flies/fly back to the capital and presses/press A on the gamepad', function (c) {
  return this.play(i => {
    const l = locById(G.p.lastDock); STORY.parkBeside(l); STORY.frames(5);
    if (!STORY.reaches(l)) throw new Error('parked out of reach of the capital');
    window.__padPress(i);
  }, BTN.A);
});

// Speed after a second of thrust from a standstill, with the stick at some height.
const thrustFor = (world, y, s) => world.play((y, s) => {
  P.vx = P.vy = 0; P.a = 0; P.energy = P.st.energyMax;
  window.__stick(0, y); STORY.frames(Math.round(s * 60)); window.__stick(0, 0);
  const v = Math.hypot(P.vx, P.vy); STORY.frames(1); return v;
}, y, s);
When('{captain} pushes/push the left stick halfway up for a second', async function (c) {
  // short enough that the full push doesn't reach top speed
  this.half = await thrustFor(this, -0.5, 0.5);
  this.full = await thrustFor(this, -1, 0.5);
});
Then('{captain} is/are going about half as fast as with the stick pushed all the way', function (c) {
  const r = this.half / this.full;
  assert.ok(r > 0.4 && r < 0.6, `half a push gave ${Math.round(this.half)}, a full one ${Math.round(this.full)}`);
});

When('{captain} holds/hold {word} on the gamepad for {word} second(s)', function (c, b, s) {
  const secs = { a: 1, one: 1, two: 2, half: 0.5 }[s] || +s;
  return this.play((i, s) => {
    STORY.mem.a0 = P.a; STORY.mem.fired = 0;
    const f0 = fire; fire = function (src) { if (src === P) STORY.mem.fired++; return f0.apply(this, arguments); };
    try { window.__padHold(i, s); } finally { fire = f0; }
  }, BTN[b], secs);
});
When('{captain} holds/hold the right trigger for a second', function (c) {
  return this.play(i => {
    STORY.mem.fired = 0;
    const f0 = fire; fire = function (src) { if (src === P) STORY.mem.fired++; return f0.apply(this, arguments); };
    try { window.__padHold(i, 1); } finally { fire = f0; }
  }, BTN.RT);
});
Then('her/his/their guns have fired', async function () {
  assert.ok(await this.play(() => STORY.mem.fired) > 0, 'no shots left her ship');
});
// sideways speed relative to the nose: positive is to the right (the way the ship turns with D)
const slide = world => world.play(() => ({ side: -Math.sin(P.a) * P.vx + Math.cos(P.a) * P.vy, turned: Math.abs(P.a - STORY.mem.a0) }));
Then('{captain} is/are sliding to the right without having turned', async function (c) {
  const s = await slide(this); assert.ok(s.side > 20, `sideways speed ${s.side.toFixed(1)}`); assert.ok(s.turned < 1e-6, `turned ${s.turned}`);
});
Then('{captain} is/are sliding to the left without having turned', async function (c) {
  const s = await slide(this); assert.ok(s.side < -20, `sideways speed ${s.side.toFixed(1)}`); assert.ok(s.turned < 1e-6, `turned ${s.turned}`);
});

When('{captain} pushes/push the left stick all the way up and holds/hold the left trigger until she/he/they is/are well past her/his/their normal top speed', function (c) {
  return this.play(i => {
    P.energy = P.st.energyMax; STORY.mem.drawn = 0;
    window.__stick(0, -1); window.__padSet(i, 1);
    let n = 0;
    while (Math.hypot(P.vx, P.vy) < P.st.vmax * 1.3 && n < 600) { const e = P.energy; STORY.frames(1); n++; STORY.mem.drawn += Math.max(0, e - P.energy); }
    window.__padSet(i, 0); window.__stick(0, 0); STORY.frames(1);
    if (n >= 600) throw new Error(`never got past ${Math.round(Math.hypot(P.vx, P.vy))} (top speed ${Math.round(P.st.vmax)})`);
  }, BTN.LT);
});
Then('the afterburner has drawn power', async function () {
  assert.ok(await this.play(() => STORY.mem.drawn) > 5);
});

When('{captain} rests/rest the left stick {int}% to the right for a second', function (c, pc) {
  return this.play(x => { P.vx = P.vy = 0; STORY.mem.a0 = P.a; window.__stick(x, 0); STORY.frames(60); window.__stick(0, 0); STORY.frames(1); }, pc / 100);
});
Then('the ship has not turned', async function () {
  const d = await this.play(() => P.a - STORY.mem.a0); assert.ok(Math.abs(d) < 1e-9, `turned ${d}`);
});
When('{captain} pushes/push the left stick all the way right for a second', function (c) {
  return this.play(() => {
    STORY.mem.a0 = P.a; window.__stick(1, 0); STORY.frames(60); window.__stick(0, 0); STORY.frames(1);
    STORY.mem.padTurn = P.a - STORY.mem.a0;
    const a1 = P.a; STORY.hold('KeyD', 61 / 60); STORY.mem.keyTurn = P.a - a1;
  });
});
Then('the ship has turned to the right as fast as with D held', async function () {
  const t = await this.play(() => [STORY.mem.padTurn, STORY.mem.keyTurn]);
  assert.ok(t[0] > 0.5, `turned ${t[0].toFixed(2)} radians`);
  assert.ok(Math.abs(t[0] - t[1]) < t[1] * 0.05, `the stick turned ${t[0].toFixed(3)}, D ${t[1].toFixed(3)}`);
});

Then('the trader is her/his/their target', async function () {
  assert.ok(await this.play(() => F.target === STORY.mem.ship));
});

// ---------- panels ----------
When('{captain} presses/press {word} on the D-pad', function (c, d) {
  return this.play(i => {
    const f = PAD.focus;
    STORY.mem.before = f ? { el: f, rect: f.getBoundingClientRect(), i: padItems().indexOf(f) } : null;
    STORY.mem.sel0 = MAP.sel;
    window.__padPress(i);
  }, BTN[d]);
});
Then('the outline has moved to a button below where it was', async function () {
  const r = await this.play(() => {
    const b = STORY.mem.before, f = PAD.focus;
    if (!b || !f) return { ok: false, why: 'no outline' };
    const laid = b.rect.height > 0;
    const now = f.getBoundingClientRect(), i = padItems().indexOf(f);
    STORY.mem.clicked = null; STORY.mem.before2 = f;
    $panel.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t) STORY.mem.clicked = t; }, { capture: true, once: true });
    return { ok: f !== b.el && f.classList.contains('padfocus') && (laid ? now.top >= b.rect.bottom - 1 : i > b.i), why: `from ${b.el.textContent.trim()} to ${f.textContent.trim()}` };
  });
  assert.ok(r.ok, r.why);
});
Then('that button has been pressed', async function () {
  assert.ok(await this.play(() => STORY.mem.clicked && STORY.mem.clicked === STORY.mem.before2), 'A pressed something else');
});

// ---------- the map ----------
Then('the gate map is open', async function () { assert.equal(await this.play(() => G.mode), 'map'); });
Then('a system to the right of her/his/their own on the screen is selected', async function () {
  const r = await this.play(() => {
    STORY.frames(1);
    const own = MAP.proj.find(q => q.id === G.sys), sel = MAP.proj.find(q => q.id === MAP.sel);
    return { sel: MAP.sel, own: G.sys, dx: sel && own ? sel.x - own.x : null, dy: sel && own ? sel.y - own.y : null };
  });
  assert.ok(r.sel != null && r.sel !== r.own, 'nothing new is selected');
  assert.ok(r.dx > 0 && Math.abs(r.dy) <= r.dx, `the selection is ${r.dx}, ${r.dy} from her own system`);
});
Then('a route to that system is plotted', async function () {
  const r = await this.play(() => ({ route: G.route.slice(), sel: MAP.sel }));
  assert.ok(r.route.length > 0 && r.route[r.route.length - 1] === r.sel, `route ${JSON.stringify(r.route)} to ${r.sel}`);
});

// ---------- hints and menus ----------
When('{captain} parks/park beside the capital', function (c) {
  return this.play(() => { STORY.parkBeside(locById(G.p.lastDock)); STORY.frames(3); });
});
Then('the prompt on screen reads {string}', async function (text) {
  const t = await this.play(() => hudPrompt());
  assert.ok(t && t.startsWith(text), `the prompt reads ${JSON.stringify(t)}`);
});
Then('the pause menu is open', async function () { assert.equal(await this.play(() => UI.open), 'menu'); });
