'use strict';
// Full 3D rotation of the map: trackball drags, keys on every axis, Home to level.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Runs inside the page: drags the pointer across the map by dx, dy pixels, in small moves.
const DRAG = `(dx, dy) => {
  const cv = document.getElementById('cv'), t = mapXf(), x0 = t.cx, y0 = t.cy, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
  const ev = (type, x, y, on) => on.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
  ev('mousedown', x0, y0, cv);
  for (let i = 1; i <= n; i++) ev('mousemove', x0 + dx * i / n, y0 + dy * i / n, cv);
  ev('mouseup', x0 + dx, y0 + dy, window);
}`;
const copyR = () => 'MAP.R.map(r => r.slice())';

Given('{captain} has/have opened the map', function (c) {
  return this.play(() => { STORY.undock(); STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open'); STORY.frames(1); });
});

// Drags downwards until the map has tipped a full turn, noting how the galactic plane faces her.
const tipAllTheWay = function () {
  return this.play(DRAG => {
    const drag = eval(DRAG), start = MAP.R.map(r => r.slice()), t0 = MAP.turned[0], up = [];
    for (let i = 0; MAP.turned[0] - t0 < TAU; i++) {
      if (i === 400) throw new Error(`400 drags turned the map only ${(MAP.turned[0] - t0).toFixed(2)} radians`);
      drag(0, 60); STORY.frames(1); up.push(MAP.R[2][2]); // > 0: she sees the plane from above
    }
    mapTurn(0, t0 + TAU - MAP.turned[0]); // the last drag overshoots a little: settle on exactly one turn
    const off = Math.max(...MAP.R.flatMap((r, i) => r.map((v, k) => Math.abs(v - start[i][k]))));
    return { up, off };
  }, DRAG);
};
When('{captain} drags/drag the map downwards, again and again', async function (c) { this.tips = [await tipAllTheWay.call(this)]; });
Then('it turns right over the top, past edge-on, and on until it is upside down', function () {
  const { up } = this.tips[0];
  assert.ok(Math.max(...up) > 0.97, `never looked straight down: ${Math.max(...up).toFixed(2)}`);
  assert.ok(up.some(v => Math.abs(v) < 0.1), 'never passed edge-on');
  assert.ok(Math.min(...up) < -0.97, `never seen from below: ${Math.min(...up).toFixed(2)}`);
});
Then('it comes back the right way up after a full turn', function () {
  assert.ok(this.tips[0].off < 1e-6, `off by ${this.tips[0].off}`);
});
When('{captain} glides/glide out to the whole galaxy and does/do the same', async function (c) {
  await this.play(() => { STORY.press('Tab'); STORY.framesUntil(() => MAP.goal == null, 'the map to stop gliding', 300); if (MAP.u !== 0) throw new Error('not out at the whole galaxy'); });
  this.tips.push(await tipAllTheWay.call(this));
});
Then('the galaxy turns right over in the same way', function () {
  const { up, off } = this.tips[1];
  assert.ok(Math.max(...up) > 0.97 && Math.min(...up) < -0.97, 'the galaxy did not turn right over');
  assert.ok(off < 1e-6);
});

When('{captain} turns/turn the map every way, with the mouse and with the keys, close in and far out', async function (c) {
  this.looks = await this.play(DRAG => {
    const drag = eval(DRAG), out = [], draw = mapCross; let marks = 0;
    mapCross = (x, y, col) => { marks++; return draw(x, y, col); };
    try {
      for (const view of ['close in', 'far out']) {
        if (view === 'far out') { STORY.press('Tab'); STORY.framesUntil(() => MAP.goal == null, 'the map to stop gliding', 300); }
        const moves = [() => drag(90, 0), () => drag(0, 90), () => drag(-70, 50), () => drag(40, -120), ...['ArrowLeft', 'ArrowUp', 'KeyD', 'KeyS', 'KeyQ', 'KeyE'].map(k => () => { for (let i = 0; i < 15; i++) STORY.press(k); })];
        for (let round = 0; round < 6; round++) for (const m of moves) {
          m(); marks = 0; STORY.frames(1);
          const t = mapXf(), me = MAP.proj.find(p => p.id === G.sys);
          out.push({ view, marks, cx: t.cx, cy: t.cy, me: me ? { x: me.x, y: me.y } : null, u: MAP.u });
        }
      }
    } finally { mapCross = draw; }
    return out;
  }, DRAG);
});
Then('her/his/their own system stays at the centre of the map', function () {
  for (const l of this.looks) {
    if (l.u < 0.5) continue; // far out the systems are not drawn one by one
    assert.ok(l.me, `${l.view}: her system was not drawn`);
    assert.ok(Math.abs(l.me.x - l.cx) < 1e-6 && Math.abs(l.me.y - l.cy) < 1e-6, `${l.view}: her system drawn at ${l.me.x},${l.me.y}`);
  }
});
Then('the galactic core keeps its orange crosshair throughout', function () {
  for (const l of this.looks) assert.ok(l.marks > 0, `${l.view}: no crosshair on the core`);
});

Given('{captain} has/have tipped the map upside down', function (c) {
  return this.play(DRAG => { const drag = eval(DRAG); for (let i = 0; MAP.R[2][2] > -0.95; i++) { if (i > 300) throw new Error('could not tip the map over'); drag(0, 30); } STORY.frames(1); }, DRAG);
});
When('{captain} drags/drag right', async function (c) {
  this.swing = await this.play(DRAG => {
    // a point straight toward the viewer, a little off the line of sight, nearer than her system
    const o = stub(G.sys), t = mapXf(), k = mapK(t, mapData()), R = MAP.R, p = { x: R[2][0] * 5, y: R[2][1] * 5, z: R[2][2] * 5 };
    const before = proj3(p.x, p.y, p.z, k, t.cx, t.cy);
    eval(DRAG)(80, 0); STORY.frames(1);
    const after = proj3(p.x, p.y, p.z, k, t.cx, t.cy);
    return { before: before.x, after: after.x, near: before.d > 0, cx: t.cx };
  }, DRAG);
});
Then('the near side of the map swings to the right on the screen', function () {
  const s = this.swing;
  assert.ok(s.near); assert.ok(s.after > s.before + 5, `moved from ${s.before.toFixed(1)} to ${s.after.toFixed(1)}`);
});

const holdKeys = (codes, n) => function () {
  return this.play((codes, n) => {
    const out = {};
    for (const code of codes) { const t0 = MAP.turned.slice(), seen = []; for (let i = 0; i < n; i++) { STORY.keyDown(code); seen.push(MAP.R[2][2]); } STORY.keyUp(code); out[code] = { d: MAP.turned.map((v, i) => v - t0[i]), seen }; }
    return out;
  }, codes, n);
};
When('{captain} holds/hold the up and down arrows \\(or W and S)', async function (c) {
  this.keys = await holdKeys(['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'], 200).call(this);
});
Then('the map tips toward her and away from her, without stopping', function () {
  const k = this.keys;
  for (const [a, b] of [['ArrowUp', 'ArrowDown'], ['KeyW', 'KeyS']]) {
    assert.ok(k[a].d[0] > Math.PI, `${a} tipped only ${k[a].d[0].toFixed(2)}`); assert.ok(k[b].d[0] < -Math.PI, `${b} tipped only ${k[b].d[0].toFixed(2)}`);
    assert.ok(Math.min(...k[a].seen) < -0.9 && Math.max(...k[a].seen) > 0.9, `${a} stopped short of turning over`);
  }
});
When('{captain} holds/hold the left and right arrows \\(or A and D)', async function (c) {
  this.keys = await holdKeys(['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'], 60).call(this);
});
Then('it turns left and right', function () {
  const k = this.keys;
  for (const [a, b] of [['ArrowLeft', 'ArrowRight'], ['KeyA', 'KeyD']]) { assert.ok(k[a].d[1] > 1); assert.ok(k[b].d[1] < -1); assert.equal(k[a].d[0], 0); }
});
When('{captain} holds/hold Q and E', async function (c) {
  this.roll = await this.play(() => {
    const t = mapXf(), o = stub(G.sys), k = mapK(t, mapData()), R = MAP.R, p = { x: R[0][0] * 5, y: R[0][1] * 5, z: R[0][2] * 5 }; // a point to her right on screen
    const out = {};
    for (const code of ['KeyQ', 'KeyE']) { const b = proj3(p.x, p.y, p.z, k, t.cx, t.cy); for (let i = 0; i < 20; i++) STORY.keyDown(code); STORY.keyUp(code); const a = proj3(p.x, p.y, p.z, k, t.cx, t.cy); out[code] = { dy: a.y - b.y, cx: a.x - t.cx }; }
    return out;
  });
});
Then('it rolls anticlockwise and clockwise about her/his/their own system', function () {
  // Q lifts the point on her right (anticlockwise on screen); E brings it back down
  assert.ok(this.roll.KeyQ.dy < -5, `Q moved it ${this.roll.KeyQ.dy}`);
  assert.ok(this.roll.KeyE.dy > 5, `E moved it ${this.roll.KeyE.dy}`);
});

Given('{captain} has/have turned and rolled the map every which way', function (c) {
  return this.play(DRAG => { const drag = eval(DRAG); drag(130, 40); drag(-20, 170); for (let i = 0; i < 30; i++) STORY.press('KeyQ'); for (let i = 0; i < 40; i++) STORY.press('ArrowLeft'); }, DRAG);
});
When('{captain} presses/press Home', function (c) { return this.play(() => { STORY.press('Home'); STORY.frames(1); }); });
Then('the map is back at its starting view, the galactic plane level below her/him/them', async function () {
  const r = await this.play(() => ({ R: MAP.R, home: mapOrient() }));
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) assert.ok(Math.abs(r.R[i][k] - r.home[i][k]) < 1e-9);
  assert.equal(r.R[0][2], 0); assert.ok(r.R[2][2] > 0.5, 'not looking down on the plane');
});
