'use strict';
// Strafe engines, forward engines and flip-and-burn; F docks.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Puts the captain in a hull, as the shipyard would, with the engines asked for.
const fly = (world, hull, eng = {}) => world.play((hull, eng) => {
  const p = G.p, h = HULL[hull];
  p.hull = hull; p.pods = 0; p.quarters = 0; p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length); p.cd = []; p.mods = [];
  while (p.weapons.length > h.ws) p.weapons.pop();
  fitHull(hull);
  if ('side' in eng) p.side = eng.side; if ('retro' in eng) p.retro = eng.retro;
  syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; P.energy = P.st.energyMax;
  if (UI.open === 'dock') UI.render();
}, hull, eng);

module.exports = { fly };

// Out in open space, alone, at rest, nose along +x.
const openSpace = world => world.play(() => {
  STORY.undock(); F.ents = []; F.roids = []; F.auto = false; F.flip = null;
  P.x = 4e5; P.y = 4e5; P.vx = 0; P.vy = 0; P.a = 0; STORY.frames(2);
});
// Where the ship is, which way it faces, how it moves.
const pose = world => world.play(() => ({ x: P.x, y: P.y, a: P.a, vx: P.vx, vy: P.vy, speed: Math.hypot(P.vx, P.vy), thr: !!P.thr, flip: F.flip && { t: F.flip.t, burn: F.flip.burn }, vmax: P.st.vmax, last: STORY.lastMsg() }));
const turned = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

// ---------- F docks ----------
When('{captain} undocks/undock and parks/park beside the O\'Neill cylinder', function (c) {
  return this.play(() => { STORY.undock(); F.ents = []; const l = STORY.cylinder(); for (let i = 0; i < 60; i++) { STORY.parkBeside(l); STORY.frames(5); if (STORY.reaches(l)) break; } });
});
Then('{captain} is/are still in flight', async function (c) {
  const s = await this.play(() => STORY.state());
  assert.equal(s.open, null); assert.equal(s.mode, 'fly');
});
Then('{captain} is/are docked at the O\'Neill cylinder', async function (c) {
  const s = await this.play(() => ({ open: UI.open, loc: PORT.loc && PORT.loc.id, cyl: STORY.cylinder().id }));
  assert.equal(s.open, 'dock'); assert.equal(s.loc, s.cyl);
});
Then('the controls list shows {string} for {string} and {string} for {string}', async function (k1, v1, k2, v2) {
  const keys = await this.play(() => { UI.help(); const out = {}; for (const dt of document.querySelectorAll('#panel dl.keys dt')) out[dt.textContent] = dt.nextElementSibling.textContent; UI.close(); return out; });
  assert.equal(keys[k1], v1, JSON.stringify(keys));
  assert.match(keys[k2] || '', new RegExp(v2), JSON.stringify(keys));
  assert.ok(!Object.keys(keys).some(k => k === '[E]'), '[E] is still listed on its own');
});

// ---------- buying engines ----------
When('{captain} buys/buy strafe engines at the outfitter', async function (c) {
  this.draw0 = await this.play(() => powerInfo().draw);
  await this.play(() => { STORY.click('tab', 'outfit'); STORY.click('buythr', 'side'); });
});
When('{captain} buys/buy strafe engines and a forward engine at the outfitter', async function (c) {
  this.draw0 = await this.play(() => powerInfo().draw);
  this.bays0 = await this.play(() => freeBays());
  await this.play(() => { STORY.click('tab', 'outfit'); STORY.click('buythr', 'side'); STORY.click('buythr', 'retro'); });
});
Then('her/his/their captain\'s console shows strafe engines at {int}% of her/his/their main drive', async function (pct) {
  const r = await this.play(() => { STORY.undock(); UI.ship('ship'); const t = document.querySelector('#panel .eng-side').textContent; UI.close(); return { t, side: G.p.side }; });
  assert.equal(r.side, true); assert.equal(r.t, `${pct}% of main drive`);
});
Then('her/his/their ship draws more power than before', async function () {
  assert.ok(await this.play(() => powerInfo().draw) > this.draw0);
});
Then('her/his/their ship draws no more power than before', async function () {
  assert.equal(await this.play(() => powerInfo().draw), this.draw0);
});
Then('each takes one of her/his/their facility bays', async function () {
  const r = await this.play(() => ({ side: G.p.side, retro: G.p.retro, used: thrustBays(), free: freeBays(), shown: document.querySelector('#panel').textContent.match(/Facilities \(([^)]*)\)/)[1] }));
  assert.equal(r.side, true); assert.equal(r.retro, true);
  assert.equal(r.used, 2); assert.equal(r.free, this.bays0 - 2);
  assert.match(r.shown, /2 for engines/);
});

// ---------- strafing ----------
When('{captain} undocks, comes to rest and holds {key} for {int} seconds', async function (c, k, s) {
  await openSpace(this); this.p0 = await pose(this);
  await this.play((k, s) => STORY.hold(k, s), k, s); this.p1 = await pose(this);
});
When('{captain} comes/come to rest and holds/hold {key} for {int} seconds', async function (c, k, s) {
  await openSpace(this); this.p0 = await pose(this);
  await this.play((k, s) => STORY.hold(k, s), k, s); this.p1 = await pose(this);
});
When('{captain} turns/turn mouse aim on, comes/come to rest and holds/hold {key} for {int} seconds', async function (c, k, s) {
  await openSpace(this); await this.play(() => { STORY.press('KeyV'); INPUT.mx = null; });
  this.p0 = await pose(this);
  await this.play((k, s) => STORY.hold(k, s), k, s); this.p1 = await pose(this);
  await this.play(() => { INPUT.mouseAim = false; });
});
// Movement in the ship's own frame: forward along the nose, right to starboard.
const moved = (p0, p1) => { const dx = p1.x - p0.x, dy = p1.y - p0.y, c = Math.cos(p0.a), s = Math.sin(p0.a); return { fwd: dx * c + dy * s, right: -dx * s + dy * c }; };
Then('{captain} drifts/drift to her/his/their {word} without turning', function (c, side) {
  const m = moved(this.p0, this.p1), want = side === 'left' ? -1 : 1;
  assert.ok(m.right * want > 40, `moved ${JSON.stringify(m)}`);
  assert.ok(Math.abs(m.fwd) < 2, `moved forward ${m.fwd}`);
  assert.ok(Math.abs(turned(this.p0.a, this.p1.a)) < 1e-6, 'the ship turned');
});
Then('{captain} moves/move backwards along her/his/their nose without turning, at once', async function (c) {
  const m = moved(this.p0, this.p1);
  assert.ok(m.fwd < -100, `moved ${JSON.stringify(m)}`);
  assert.ok(Math.abs(m.right) < 2);
  assert.ok(Math.abs(turned(this.p0.a, this.p1.a)) < 1e-6, 'the ship turned');
  await openSpace(this);
  const quick = await this.play(() => { STORY.keyDown('KeyS'); STORY.frames(6); const v = P.vx * Math.cos(P.a) + P.vy * Math.sin(P.a); STORY.keyUp('KeyS'); return v; });
  assert.ok(quick < -5, `after a tenth of a second: ${quick}`);
});

// ---------- hulls without mounts ----------
Given('{captain} flies/fly a(n) {hull}, a trading ship', function (c, hull) { return fly(this, hull); });
Then('the outfitter offers no strafe engines for her/his/their hull', async function () {
  const r = await this.play(() => { STORY.click('tab', 'outfit'); const li = document.querySelector('#panel li[data-thrust="side"]'); return { muted: li.classList.contains('muted'), btn: !!li.querySelector('button'), text: li.textContent }; });
  assert.equal(r.muted, true); assert.equal(r.btn, false); assert.match(r.text, /No mount/);
});
When('{captain} undocks/undock and holds/hold Q', async function (c) {
  await openSpace(this); this.p0 = await pose(this);
  await this.play(() => STORY.hold('KeyQ', 1)); this.p1 = await pose(this);
});
Then('{captain} is/are told her/his/their hull has no strafe engines', async function (c) {
  const msgs = await this.play(() => STORY.msgs());
  assert.ok(msgs.some(m => /no strafe engines/.test(m)), JSON.stringify(msgs.slice(0, 4)));
});
Then('{captain} does/do not move sideways', function (c) {
  const m = moved(this.p0, this.p1);
  assert.ok(Math.abs(m.right) < 0.5 && Math.abs(m.fwd) < 0.5, JSON.stringify(m));
});

// ---------- engine sizes ----------
Then('the shipyards list these strafe and forward engines:', async function (table) {
  const r = await this.play(() => {
    STORY.click('tab', 'yard');
    const shown = Object.fromEntries([...document.querySelectorAll('#panel .ships article')].map(a => [a.querySelector('h3').textContent, (a.querySelector('.eng') || {}).textContent]));
    return { shown, hulls: Object.fromEntries(HULLS.map(h => [h.name, { strafe: h.strafe, fwd: h.fwd, stock: h.stock, text: engineStats(h).replace(/<[^>]+>/g, '') }])) };
  });
  const pc = s => s === 'none' ? 0 : +s.replace('%', '') / 100;
  let listed = 0;
  for (const row of table.hashes()) {
    const h = r.hulls[row.hull]; assert.ok(h, `no hull ${row.hull}`);
    assert.equal(h.strafe, pc(row.strafe), `${row.hull} strafe`); assert.equal(h.fwd, pc(row.forward), `${row.hull} forward`);
    assert.equal(h.stock, row.fitted === 'yes', `${row.hull} fitted`);
    const want = `Strafe engines ${row.strafe} · forward engine ${row.forward}${row.fitted === 'yes' ? ' · fitted' : ''}`;
    assert.equal(h.text, want);
    if (r.shown[row.hull] !== undefined) { assert.equal(r.shown[row.hull], want, `${row.hull} at the yard`); listed++; }
  }
  assert.ok(listed >= 4, `only ${listed} of these hulls at the capital's yard`);
});
Then('{captain} can strafe at once, nearly as hard as she/he/they can thrust', async function (c) {
  const r = await this.play(() => ({ side: G.p.side, share: P.st.side }));
  assert.equal(r.side, true); assert.ok(r.share >= 0.85, `strafe at ${r.share}`);
  await openSpace(this); this.p0 = await pose(this);
  await this.play(() => STORY.hold('KeyE', 1)); this.p1 = await pose(this);
  assert.ok(moved(this.p0, this.p1).right > 80);
});

// ---------- forward engine and flip-and-burn ----------
Given('{captain} flies/fly a(n) {hull} with a forward engine', function (c, hull) { return fly(this, hull, { retro: true }); });
Given('{captain} flies/fly a(n) {hull} with no forward engine', function (c, hull) { return fly(this, hull, { retro: false }); });
Given('{captain} flies/fly a(n) {hull} with strafe engines', function (c, hull) { return fly(this, hull, { side: true }); });
When('{captain} undocks/undock and thrusts/thrust forward to speed {int}', async function (c, v) {
  await openSpace(this);
  await this.play(v => { STORY.keyDown('KeyW'); STORY.framesUntil(() => Math.hypot(P.vx, P.vy) >= v, 'speed', 1200); STORY.keyUp('KeyW'); const s = Math.hypot(P.vx, P.vy); P.vx *= v / s; P.vy *= v / s; STORY.frames(1); }, v);
  this.p0 = await pose(this);
});
When('{captain} holds/hold S', function (c) { return this.play(() => STORY.keyDown('KeyS')); });
Then('for the first second nothing happens', async function () {
  await this.play(() => STORY.frames(54)); // 0.9 s
  const p = await pose(this);
  assert.equal(p.a, this.p0.a); assert.ok(Math.abs(p.speed - this.p0.speed) < 0.01, `speed ${p.speed}`); assert.equal(p.thr, false);
});
Then('she/he/they swings/swing round to face 180 degrees from where she/he/they started', async function () {
  await this.play(() => STORY.framesUntil(() => F.flip && F.flip.burn, 'the reverse burn', 600));
  const p = await pose(this);
  assert.ok(Math.abs(Math.abs(turned(this.p0.a, p.a)) - Math.PI) < 1e-3, `turned ${turned(this.p0.a, p.a)}`);
  assert.ok(Math.abs(p.speed - this.p0.speed) < 5, `speed changed during the flip: ${p.speed}`); // the burn's first frame at most
});
Then('her/his/their main drive fires and slows her/him/them', async function () {
  await this.play(() => STORY.frames(15));
  const p = await pose(this);
  assert.equal(p.thr, true); assert.ok(p.speed < this.p0.speed - 20, `speed ${p.speed}`);
});
When('{captain} keeps/keep holding S', async function (c) {
  this.track = await this.play((a0) => {
    const along = () => P.vx * Math.cos(a0) + P.vy * Math.sin(a0);
    let min = Infinity, stopped = false;
    for (let i = 0; i < 60 * 8; i++) { STORY.frames(1); const s = Math.hypot(P.vx, P.vy); if (s < 15) stopped = true; min = Math.min(min, along()); }
    STORY.keyUp('KeyS');
    return { stopped, along: along(), speed: Math.hypot(P.vx, P.vy), vmax: P.st.vmax };
  }, this.p0.a);
});
Then('she/he/they slows/slow to a stop and speeds/speed up the other way, up to her/his/their top speed', function () {
  const t = this.track;
  assert.ok(t.stopped, 'never came to a stop');
  assert.ok(t.along < -0.97 * t.vmax, `going ${t.along} the other way, top speed ${t.vmax}`);
  assert.ok(t.speed <= t.vmax + 1);
});
When('a Wren Skiff and an Atlas Freighter each flip and burn', async function () {
  this.flipT = {};
  for (const h of ['skiff', 'atlas']) {
    await fly(this, h, { retro: false });
    await openSpace(this);
    this.flipT[h] = await this.play(() => { P.vx = 150; STORY.keyDown('KeyS'); let n = 0; while (!(F.flip && F.flip.burn) && n < 1200) { STORY.frames(1); n++; } STORY.keyUp('KeyS'); return n / 60; });
  }
});
Then('the Skiff\'s main drive fires well before the Freighter\'s', function () {
  const { skiff, atlas } = this.flipT;
  assert.ok(skiff >= 1 && atlas >= 1, JSON.stringify(this.flipT));
  assert.ok(skiff < atlas * 0.8, JSON.stringify(this.flipT));
});
When('{captain} holds/hold S until she/he/they is/are halfway round, then lets/let go', async function (c) {
  await this.play(a0 => { STORY.keyDown('KeyS'); STORY.framesUntil(() => Math.abs(P.a - a0) >= Math.PI / 2, 'halfway round', 600); STORY.keyUp('KeyS'); }, this.p0.a);
  this.p1 = await pose(this);
  await this.play(() => STORY.frames(60)); this.p2 = await pose(this);
});
Then('she/he/they stays/stay facing about {int} degrees from where she/he/they started', function (deg) {
  const d = Math.abs(turned(this.p0.a, this.p2.a)) * 180 / Math.PI;
  assert.ok(Math.abs(d - deg) < 6, `facing ${d} degrees round`);
  assert.equal(this.p2.a, this.p1.a, 'kept turning after letting go');
});
Then('her/his/their speed and course are unchanged', function () {
  assert.ok(Math.abs(this.p2.vx - this.p0.vx) < 0.01 && Math.abs(this.p2.vy - this.p0.vy) < 0.01, `${this.p0.vx},${this.p0.vy} -> ${this.p2.vx},${this.p2.vy}`);
});
When('{captain} holds/hold S until the burn has fired, then lets/let go at speed {int}', async function (c, v) {
  await this.play(v => { STORY.keyDown('KeyS'); STORY.framesUntil(() => F.flip && F.flip.burn && Math.hypot(P.vx, P.vy) <= v, 'the burn', 900); STORY.keyUp('KeyS'); }, v);
  this.p1 = await pose(this);
  await this.play(() => STORY.frames(60)); this.p2 = await pose(this);
});
Then('her/his/their thrust stops and she/he/they keeps/keep speed {int}', function (v) {
  assert.equal(this.p2.thr, false);
  assert.ok(Math.abs(this.p2.speed - v) < 5, `speed ${this.p2.speed}`);
  assert.ok(Math.abs(this.p2.speed - this.p1.speed) < 0.01, 'speed changed after letting go');
});
When('{captain} holds/hold W', async function (c) {
  await this.play(() => STORY.hold('KeyW', 0.3)); this.p3 = await pose(this);
});
Then('she/he/they slows/slow further, thrusting the way she/he/they now faces/face', function () {
  assert.ok(this.p3.speed < this.p2.speed - 20, `${this.p2.speed} -> ${this.p3.speed}`);
  assert.equal(this.p3.a, this.p2.a);
});

// ---------- changing hulls ----------
Then('her/his/their strafe engines came with her/him/them', async function () {
  const r = await this.play(() => ({ hull: G.p.hull, side: G.p.side, share: P.st.side }));
  assert.equal(r.hull, 'kestrel'); assert.equal(r.side, true); assert.equal(r.share, 0.5);
});
Then('her/his/their strafe engines were sold for half their price', async function () {
  const r = await this.play(b => ({ hull: G.p.hull, side: G.p.side, credits: G.p.credits, half: thrustPrice('side', b.was) / 2 }), this.buy0);
  assert.equal(r.hull, 'pelican'); assert.equal(r.side, false);
  assert.equal(r.credits, this.buy0.credits - (this.buy0.price - this.buy0.trade) + r.half);
});

// ---------- the screen ----------
When('{captain} zooms/zoom right in and holds/hold Q and S together', function (c) {
  return this.play(() => { F.ents = []; CAM.z = 1.6; P.a = -Math.PI / 2; STORY.keyDown('KeyQ'); STORY.keyDown('KeyS'); STORY.frames(20); }); // keys stay down for the picture
});

// ---------- no nagging (a key let go is false, one never pressed undefined) ----------
const noSideCount = () => STORY.msgs().filter(m => /no strafe engines/.test(m)).length;
When('{captain} undocks, turns mouse aim on and taps A once', async function (c) {
  await openSpace(this);
  await this.play(() => { F.msgs.length = 0; STORY.press('KeyV'); INPUT.mx = null; STORY.press('KeyA'); STORY.frames(1); P.vx = P.vy = 0; F.msgs.length = 0; });
  this.p0 = await pose(this);
});
When('{captain} flies/fly on with mouse aim for {int} seconds, touching nothing', async function (c, s) {
  this.nags = await this.play(s => { STORY.frames(s * 60); return STORY.msgs().filter(m => /no strafe engines/.test(m)).length; }, s);
  this.p1 = await pose(this);
});
Then('{captain} is/are never told her/his/their hull has no strafe engines', function (c) { assert.equal(this.nags, 0); });
Then('{captain} does/do not drift sideways', function (c) {
  const m = moved(this.p0, this.p1);
  assert.ok(Math.abs(m.right) < 0.5 && Math.abs(m.fwd) < 0.5, JSON.stringify(m));
});
When('{captain} holds/hold Q for {int} seconds', async function (c, s) {
  this.nags = await this.play(s => { F.msgs.length = 0; STORY.hold('KeyQ', s); return STORY.msgs().filter(m => /no strafe engines/.test(m)).length; }, s);
});
Then('{captain} is/are told once that her/his/their hull has no strafe engines', function (c) { assert.equal(this.nags, 1); });
