'use strict';
// Orbit contrails: every orbiting body trails a fading arc along its orbit, behind its motion.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When('{captain} casts/cast off and looks/look around', function (c) {
  return this.play(() => { STORY.undock(); STORY.frames(3); });
});
When('{captain} casts/cast off and flies/fly for a day', async function (c) {
  this.before = await this.play(() => { STORY.undock(); STORY.frames(2); return { day: G.day, pos: STORY.here().locs.map(l => locPos(l, G.day)) }; });
  await this.play(d0 => { STORY.framesUntil(() => G.day >= d0 + 1, 'a day to pass', 1500); STORY.frames(1); }, this.before.day);
});

// Everything the last frame drew a contrail for, with the geometry checks done in the page.
const look = world => world.play(() => {
  const s = STORY.here(), drawn = new Set(F.trails || []);
  return s.locs.map((l, i) => {
    if (!l.orbit || l.fixed) return null;
    const t = contrail(l, G.day), p = locPos(l, G.day), host = l.orbit.p >= 0 ? s.locs[l.orbit.p] : null;
    const at = a => ({ x: t.cx + Math.cos(a) * t.r, y: t.cy + Math.sin(a) * t.r });
    // The trail is drawn around the host where it is now, so the wake is compared with where
    // the body was relative to its host a moment ago.
    const dt = 0.02, then = G.day - dt, hostThen = host ? locPos(host, then) : { x: 0, y: 0 }, was = locPos(l, then);
    const head = at(t.head), back = at(t.head - t.dir * Math.abs(l.orbit.w) * dt), earlier = { x: was.x - hostThen.x + t.cx, y: was.y - hostThen.y + t.cy };
    return { i, name: locName(l), kind: l.type === 'planet' ? (l.moon ? 'moon' : 'planet') : 'station', host: host ? (host.moon ? 'moon' : 'planet') : 'star',
      drawn: drawn.has(i), headOff: Math.hypot(head.x - p.x, head.y - p.y), backOff: Math.hypot(back.x - earlier.x, back.y - earlier.y),
      onOrbit: Math.abs(t.r - l.orbit.r), span: t.span, segs: t.segs.length,
      alphas: t.segs.map(g => g.alpha), contiguous: t.segs.every((g, k) => k === 0 ? Math.abs(g.from - t.head) < 1e-9 : Math.abs(g.from - t.segs[k - 1].to) < 1e-9) && Math.abs(t.segs[t.segs.length - 1].to - t.tail) < 1e-9 };
  }).filter(Boolean);
});

Then('every moon and every station circling a planet or moon in her/his/their system trails a contrail', async function () {
  const all = this.trails = await look(this);
  const want = all.filter(t => t.kind === 'moon' || (t.kind === 'station' && t.host !== 'star'));
  assert.ok(want.length >= 1, 'no moons or stations around worlds in this system');
  const missing = want.filter(t => !t.drawn).map(t => t.name);
  assert.deepEqual(missing, [], 'drawn without a contrail');
});
Then('each contrail lies on its orbit, starts at the body and runs back against its motion', function () {
  const bad = this.trails.filter(t => t.onOrbit > 1e-6 || t.headOff > 0.5 || t.backOff > 0.5 || !t.contiguous).map(t => `${t.name}: off orbit ${t.onOrbit}, off body ${t.headOff.toFixed(2)}, off its wake ${t.backOff.toFixed(2)}`);
  assert.deepEqual(bad, []);
});
Then('each contrail fades from the body to nothing at its tail', function () {
  const bad = this.trails.filter(t => !t.alphas.every((a, k) => k === 0 || a < t.alphas[k - 1]) || t.alphas[0] < 0.2 || t.alphas[t.alphas.length - 1] > 0.01).map(t => `${t.name}: ${t.alphas.map(a => a.toFixed(2)).join(' ')}`);
  assert.deepEqual(bad, []);
});

Then('every planet in her/his/their system has moved along its orbit round the star', async function () {
  const r = await this.play(before => {
    const s = STORY.here();
    return s.locs.map((l, i) => {
      if (l.type !== 'planet' || l.moon || l.fixed) return null;
      const a = before.pos[i], b = locPos(l, G.day), turned = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);
      return { name: l.name, moved: Math.hypot(b.x - a.x, b.y - a.y), turned, w: l.orbit.w, days: G.day - before.day };
    }).filter(Boolean);
  }, this.before);
  assert.ok(r.length >= 1, 'no planets circle the star here');
  const bad = r.filter(p => p.moved < 1 || Math.sign(p.turned) !== Math.sign(p.w) || Math.abs(p.turned - p.w * p.days) > 1e-6).map(p => `${p.name} moved ${p.moved.toFixed(1)} and turned ${p.turned.toFixed(4)} rad in ${p.days.toFixed(2)} days`);
  assert.deepEqual(bad, []);
});
Then('every planet and every station circling the star trails a contrail along its orbit, behind its motion', async function () {
  const all = this.trails = await look(this);
  const want = all.filter(t => t.host === 'star');
  assert.ok(want.some(t => t.kind === 'planet'), 'no planets circle the star here');
  assert.ok(want.some(t => t.kind === 'station'), 'no stations circle the star here');
  const bad = want.filter(t => !t.drawn || t.onOrbit > 1e-6 || t.headOff > 0.5 || t.backOff > 0.5).map(t => `${t.name}: drawn ${t.drawn}, off body ${t.headOff.toFixed(2)}, off its wake ${t.backOff.toFixed(2)}`);
  assert.deepEqual(bad, []);
});
Then('no contrail is longer than a quarter of its orbit', function () {
  const bad = this.trails.filter(t => t.span > Math.PI / 2 + 1e-9).map(t => `${t.name}: ${(t.span / Math.PI * 180).toFixed(0)} degrees`);
  assert.deepEqual(bad, []);
});
Then('every contrail still starts at its body', async function () {
  const all = await look(this);
  const bad = all.filter(t => !t.drawn || t.headOff > 0.5).map(t => `${t.name}: drawn ${t.drawn}, ${t.headOff.toFixed(2)} from its body`);
  assert.ok(all.length >= 1);
  assert.deepEqual(bad, []);
});
