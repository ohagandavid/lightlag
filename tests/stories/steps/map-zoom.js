'use strict';
// Zooming in close on the Gate Network: past the view of all seven jumps, the wheel and + −
// keep zooming in until the map shows a quarter beyond the captain's farthest gate neighbour.
// These steps roll the real wheel and press the real keys, then read the map as drawn.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Inside the page: the helpers the steps share, kept in STORY.mem.
function helpers() {
  STORY.mem.openMap = () => { STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open'); STORY.frames(1); };
  STORY.mem.glide = () => STORY.framesUntil(() => MAP.goal == null, 'the map to stop gliding', 300);
  // Light-years from her own system to the edge of the map (the map's radius), as drawn now.
  STORY.mem.view = () => {
    const D = mapData(), t = mapXf(), k = mapK(t, D), o = stub(G.sys);
    const nb = links(G.sys).map(e => { const s = stub(e.to), p = proj3(s.x - o.x, s.y - o.y, s.z - o.z, k, t.cx, t.cy); return { id: e.to, ly: dist3(s, o), x: p.x, y: p.y, px: Math.hypot(p.x - t.cx, p.y - t.cy) }; });
    const me = MAP.proj.find(p => p.id === G.sys);
    return { u: MAP.u, zoom: MAP.zoom, max: mapZoomMax(D), radius: t.s / k, maxD: D.maxD, nbD: D.nbD, k, cx: t.cx, cy: t.cy, w: VW - (VW > 900 ? 360 : 0), h: VH, nb, me: me ? { x: me.x, y: me.y } : null, scale: niceLy(110 / k) };
  };
  // Rolls the wheel in (or presses +) until the map stops zooming; returns the notches it took.
  STORY.mem.zoomAllIn = (key) => {
    let n = 0, last = -1;
    while (MAP.u < 1 || MAP.zoom !== last) {
      if (n === 200) throw new Error(`two hundred notches left the map at zoom ${MAP.zoom}`);
      last = MAP.u < 1 ? -1 : MAP.zoom; key ? STORY.press(key) : STORY.wheel(-1); n++;
    }
    STORY.frames(1);
    return n;
  };
}
const play = (world, fn, ...args) => world.play(helpers).then(() => world.play(fn, ...args));

When('{captain} rolls/roll the wheel in until the map stops zooming', async function (c) {
  this.gateView = await play(this, () => STORY.mem.view());
  this.zoomed = await play(this, () => { STORY.mem.zoomAllIn(); return STORY.mem.view(); });
});
Given('{captain} has/have zoomed the map all the way in', async function (c) {
  this.zoomed = await play(this, () => { STORY.mem.openMap(); STORY.mem.zoomAllIn(); return STORY.mem.view(); });
  assert.ok(this.zoomed.zoom > 1.5, `full zoom is only ${this.zoomed.zoom.toFixed(2)} times the Gate Network`);
});
When('{captain} opens/open the map and zooms/zoom it all the way in', function (c) {
  return play(this, () => { STORY.mem.openMap(); STORY.mem.zoomAllIn(); STORY.frames(2); });
});

Then('the map shows a quarter beyond her/his/their farthest gate neighbour round her/his/their own system', function () {
  const v = this.zoomed, want = Math.max(5, v.nbD * 1.25);
  assert.equal(v.u, 1, 'the map left the Gate Network');
  assert.ok(Math.abs(v.radius - want) < 0.01 * want, `the map shows ${v.radius.toFixed(2)} ly round her system, not ${want.toFixed(2)} (farthest neighbour ${v.nbD.toFixed(2)} ly)`);
  assert.ok(v.zoom > 1.5, `full zoom is only ${v.zoom.toFixed(2)} times the Gate Network`);
});
Then('every system she/he/they can reach through one gate is on the map, the farthest near its edge', function () {
  const v = this.zoomed, m = 40;
  assert.ok(v.nb.length > 0, 'she has no gate neighbours');
  for (const n of v.nb) assert.ok(n.x > m && n.x < v.w - m && n.y > m && n.y < v.h - m, `${n.id}, ${n.ly.toFixed(1)} ly away, is off the map at ${n.x.toFixed(0)}, ${n.y.toFixed(0)}`);
  const far = Math.max(...v.nb.map(n => n.px)), s = v.radius * v.k;
  assert.ok(far > 0.6 * s, `the farthest neighbour sits only ${far.toFixed(0)} px out, in a map ${s.toFixed(0)} px round`);
});
Then('the scale bar reads fewer light-years than in the Gate Network view', function () {
  assert.ok(this.zoomed.scale < this.gateView.scale, `the scale bar reads ${this.zoomed.scale} ly close in, ${this.gateView.scale} ly in the Gate Network`);
});
Then('her/his/their own system is still at the centre of the map', function () {
  const v = this.zoomed;
  assert.ok(v.me, 'her own system was not drawn');
  assert.ok(Math.hypot(v.me.x - v.cx, v.me.y - v.cy) < 0.5, `her system is at ${v.me.x}, ${v.me.y}, not the centre ${v.cx}, ${v.cy}`);
});
Then('clicking one of her/his/their gate neighbours selects it in the side panel', async function () {
  const n = this.zoomed.nb[0];
  const r = await play(this, (x, y) => {
    const cv = document.getElementById('cv'), ev = (type, on) => on.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
    ev('mousedown', cv); ev('mouseup', window); STORY.frames(1);
    return { sel: MAP.sel, side: document.getElementById('side').textContent };
  }, n.x, n.y);
  assert.equal(r.sel, n.id, `the click selected ${r.sel}, not her neighbour ${n.id}`);
});

When('{captain} zooms/zoom the map all the way in on a {int} by {int} window and on a {int} by {int} window', async function (c, w1, h1, w2, h2) {
  this.sizes = [];
  for (const [w, h] of [[w1, h1], [w2, h2]]) {
    await this.engine.resize(w, h);
    this.sizes.push(await play(this, () => { STORY.mem.openMap(); STORY.mem.zoomAllIn(); const v = STORY.mem.view(); STORY.press('KeyM'); MAP.zoom = 1; return v; }));
  }
});
Then('both show the same light-years round her/his/their own system', function () {
  const [a, b] = this.sizes;
  assert.ok(Math.abs(a.radius - b.radius) < 1e-6 * a.radius, `${a.radius} ly on the small window, ${b.radius} ly on the large`);
});
Then('on the larger window her/his/their neighbours sit twice as far apart on the screen', function () {
  const [a, b] = this.sizes, ra = b.nb[0].px / a.nb[0].px;
  assert.ok(ra > 1.8 && ra < 2.2, `her nearest-listed neighbour is ${ra.toFixed(2)} times as far out on the large window`);
});

When('{captain} opens/open the map and presses/press + until the map stops zooming', async function (c) {
  this.zoomed = await play(this, () => { STORY.mem.openMap(); STORY.mem.zoomAllIn('Equal'); return STORY.mem.view(); });
});
Then('the map is at full zoom, as with the wheel', function () {
  const v = this.zoomed;
  assert.equal(v.u, 1); assert.equal(v.zoom, v.max, `+ stopped at zoom ${v.zoom}, short of ${v.max}`);
});
When('{captain} presses/press − once', async function (c) {
  this.after = await play(this, () => { STORY.press('Minus'); STORY.frames(1); return STORY.mem.view(); });
});
Then('the map zooms out a step, still in the Gate Network', function () {
  const a = this.zoomed, b = this.after;
  assert.equal(b.u, 1, `− left the Gate Network for ${b.u} of the way in`);
  assert.ok(Math.abs(a.zoom / b.zoom - 1.25) < 1e-9, `− zoomed from ${a.zoom} to ${b.zoom}`);
});

When('{captain} rolls/roll the wheel out, notch by notch', async function (c) {
  this.notches = await play(this, () => {
    const out = [];
    for (let i = 0; MAP.u > 0; i++) { if (i === 200) throw new Error(`two hundred notches left the map at ${MAP.u}`); STORY.wheel(+1); STORY.frames(1); out.push({ u: MAP.u, zoom: MAP.zoom }); }
    return out;
  });
});
Then('the map comes back out to the whole Gate Network first', function () {
  const n = this.notches, first = n.findIndex(s => s.u < 1);
  assert.ok(first > 0, 'the first notch out left the Gate Network');
  assert.equal(n[first - 1].zoom, 1, `the map left the Gate Network still zoomed in ${n[first - 1].zoom} times`);
  for (let i = 1; i < first; i++) assert.ok(n[i].zoom < n[i - 1].zoom, 'a notch out did not zoom out');
});
Then('then fades out to the whole galaxy, as before', function () {
  const n = this.notches, rest = n.filter(s => s.u < 1);
  assert.ok(rest.every(s => s.zoom === 1), 'the map was zoomed in while fading to the galaxy');
  assert.equal(rest[rest.length - 1].u, 0, 'the map never reached the whole galaxy');
});

When('{captain} presses/press Tab again', function (c) { return play(this, () => { STORY.press('Tab'); }); });
Then('the map glides out to the whole galaxy', async function () {
  const v = await play(this, () => { STORY.mem.glide(); STORY.frames(1); return { u: MAP.u, zoom: MAP.zoom }; });
  assert.deepEqual(v, { u: 0, zoom: 1 });
});
Then('the map glides back in to the whole Gate Network, not zoomed in', async function () {
  const v = await play(this, () => { STORY.mem.glide(); STORY.frames(1); return { u: MAP.u, zoom: MAP.zoom }; });
  assert.deepEqual(v, { u: 1, zoom: 1 });
});

When('{captain} closes/close the map and opens/open it again', function (c) {
  return play(this, () => { STORY.press('KeyM'); if (G.mode === 'map') throw new Error('the map did not close'); STORY.frames(1); STORY.mem.openMap(); });
});
Then('it is still at full zoom', async function () {
  const v = await play(this, () => STORY.mem.view());
  assert.equal(v.u, 1); assert.equal(v.zoom, this.zoomed.zoom);
});
