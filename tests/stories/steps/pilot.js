'use strict';
// A pilot at the helm: a hired pilot flies an engaged autopilot in straight burns and keeps it
// through a gate; the ship's own computer flies as it always has.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// In the page: flies the engaged autopilot, a frame at a time, until it is done (or for so many
// seconds), with nobody else about to interrupt, and keeps a record of the run in STORY.mem.run:
// what the drive and the afterburner did, where the nose pointed, how near the sun it came, and
// everything the captain was told.
function flown(seconds) {
  F.ents = []; F.roids = []; F.spawnT = 1e9;
  const nav = F.nav, st = P.st, bearing = () => { const p = locPos(nav, G.day); return Math.atan2(p.y - P.y, p.x - P.x); };
  const run = { nav: nav.id || null, n: 0, lit: 0, burns: 0, burnPhases: [], phases: [], said: [], nearest: Infinity, vmax: st.vmax, power: st.energyMax,
    offAtStart: Math.abs(angNorm(bearing() - P.a)), dark: 0, offLit: null, letGo: null, coast: 0, coastSpeed: 0, flipLit: 0, brakeLit: 0, moving: 0, askew: 0 };
  let thr = false, burn = false, n = 0;
  const hear = () => { for (const m of F.msgs) if (!run.said.includes(m.text)) run.said.push(m.text); };
  hear();
  while (F.auto && n++ < (seconds ? seconds * 60 : 60 * 400) && !F.dead) {
    const power = P.energy;
    STORY.frames(1); F.ents = [];
    const ph = F.helm ? F.helm.phase : null, sp = Math.hypot(P.vx, P.vy), off = Math.abs(angNorm(bearing() - P.a));
    if (ph && run.phases[run.phases.length - 1] !== ph) run.phases.push(ph);
    if (!run.lit && !P.thr) run.dark++;
    if (P.thr && !thr) { run.lit++; if (run.lit === 1) run.offLit = off; if (ph === 'brake' || ph === 'flip') run.brakeLit++; }
    if (P.burn && !burn) { run.burns++; run.burnPhases.push(ph); }
    if (burn && !P.burn && run.letGo == null) run.letGo = power / st.energyMax;
    if (ph === 'out' && !P.thr && run.lit) { run.coast++; run.coastSpeed = Math.max(run.coastSpeed, sp); }
    if (ph === 'flip' && P.thr) run.flipLit++;
    thr = P.thr; burn = P.burn; run.n++;
    run.nearest = Math.min(run.nearest, Math.hypot(P.x, P.y));
    // the nose against the line of flight, ahead or astern
    if (sp > 30) { run.moving++; const a = Math.abs(angNorm(P.a - Math.atan2(P.vy, P.vx))); if (Math.min(a, Math.PI - a) > 20 * Math.PI / 180) run.askew++; }
    hear();
  }
  const w = wellOf(SYS(G.sys));
  Object.assign(run, { auto: F.auto, lost: !!F.dead, ring: w ? noGoR(w, P.st.acc) : null, reach: (nearestInteract() || {}).id || null, speed: relSpeed(nav), last: STORY.lastMsg() });
  STORY.mem.run = run; STORY.mem.said = run.said;
  return run;
}
const fly = (world, seconds) => world.play(flown, seconds || 0);
const run = world => world.play(() => STORY.mem.run);
const SECONDS = { one: 1, two: 2 };

// ---------- the cantina ----------
// What a cantina step does for any role: finds a candidate of that role (the cantina's faces
// change every five days), shows the cantina, and keeps the candidate in STORY.mem.hire.
const lookingFor = (world, role) => world.play(role => {
  for (let i = 0; i < 80 && !crewCands(PORT.loc).some(c => c.role === role); i++) G.day += 5;
  const c = crewCands(PORT.loc).find(c => c.role === role); if (!c) return null;
  G.p.credits = Math.max(G.p.credits, c.fee);
  STORY.click('tab', 'cantina'); STORY.mem.hire = c;
  return c;
}, role);
// What the cantina says under the candidate's name.
const cantinaSays = world => world.play(() => { const b = STORY.button('hire', STORY.mem.hire.id); return b && b.closest('li').querySelector('small').textContent; });
const signOn = world => world.play(() => STORY.click('hire', STORY.mem.hire.id));
module.exports = { lookingFor, cantinaSays, signOn };

Given('a pilot is looking for a berth in the capital\'s cantina', async function () {
  assert.ok(await lookingFor(this, 'pilot'), 'no pilot came looking for a berth at the capital in 400 days');
});
Then('the cantina describes the Pilot as {string}', async function (text) {
  const shown = await cantinaSays(this);
  assert.ok(shown, 'the cantina shows no pilot for hire');
  assert.ok(shown.startsWith(`${text}. Fee `), shown);
});
When('{captain} signs/sign the pilot on', function (c) { return signOn(this); });
Then('her/his/their crew includes a Pilot drawing {int} credits a day', async function (n) {
  const r = await this.play(() => ({ wages: G.p.crew.filter(c => c.role === 'pilot').map(c => ROLES[c.role].wage), name: G.p.crew.map(c => c.name), hired: STORY.mem.hire.name, helm: helmsman() && helmsman().name }));
  assert.deepEqual(r.wages, [n]);
  assert.equal(r.helm, r.hired, 'the pilot who would take the helm');
});
Given(/^a pilot, (.+), has signed on$/, function (name) {
  return this.play(name => { G.p.crew.push(crewMember(name, 'human', 'pilot')); syncP(); UI.renderAny(); }, name);
});

// ---------- a run across the system ----------
const farPort = () => { const l = SYS(G.sys).locs.filter(l => l.settle && l.dock).map(l => { const p = locPos(l, G.day); return [Math.hypot(p.x - P.x, p.y - P.y), l]; }).sort((a, b) => b[0] - a[0])[0][1]; F.nav = l; STORY.mem.port = l.id; STORY.press('KeyZ'); };
When('{captain} sets/set course for the port farthest from her/him/them and engages/engage the autopilot', async function (c) {
  await this.play(farPort); await fly(this);
});
When('{captain} sets/set course for the port farthest from her/him/them and engages/engage the autopilot for {word} second(s)', async function (c, n) {
  assert.ok(SECONDS[n], `"${n}" seconds`);
  await this.play(farPort); await fly(this, SECONDS[n]);
});
Then('{captain} is/are told that {} has the helm', async function (c, name) {
  const said = await this.play(() => STORY.mem.said || STORY.msgs());
  assert.ok(said.some(t => t.includes(`${name} has the helm`)), said.join(' / '));
});
Then('the ship turned onto its course before the drive was lit', async function () {
  // The course is the bearing of the port; the pilot's burn leans a little off it to kill the
  // drift the ship cast off with (the unit test holds the 0.15 radians against that burn).
  const r = await run(this), deg = a => Math.round(a * 180 / Math.PI), near = 20 * Math.PI / 180;
  assert.ok(r.offLit != null && r.offLit < near, `the drive was lit ${deg(r.offLit)} degrees off its course`);
  assert.ok(r.offAtStart > 2 * near, `the ship began only ${deg(r.offAtStart)} degrees off its course: this run shows nothing`);
  assert.ok(r.dark >= 10, `began ${deg(r.offAtStart)} degrees off its course, and the drive was lit after ${r.dark} frames`);
});
Then('the afterburner was lit once, on the way out, and let go with a quarter of the reactor\'s power left', async function () {
  const r = await run(this);
  assert.deepEqual([r.burns, r.burnPhases], [1, ['out']]);
  assert.ok(r.letGo <= 0.25 && r.letGo > 0.22, `let go with ${Math.round(r.letGo * 100)}% of the power left`);
});
Then('the ship coasted with its drive dark, faster than its engines alone can push it', async function () {
  const r = await run(this);
  assert.ok(r.coast > 60, `coasted for ${r.coast} frames`);
  assert.ok(r.coastSpeed > r.vmax * 1.1, `coasted at ${Math.round(r.coastSpeed)} m/s; its engines alone make ${Math.round(r.vmax)}`);
});
Then('it flipped and braked in one burn', async function () {
  const r = await run(this);
  assert.deepEqual(r.phases, ['out', 'flip', 'brake']);
  assert.deepEqual([r.flipLit, r.brakeLit], [0, 1], 'frames lit during the flip, and burns to brake');
});
Then('the drive was lit twice and no more', async function () { assert.equal((await run(this)).lit, 2); });
Then('the drive was lit dozens of times', async function () { const r = await run(this); assert.ok(r.lit >= 24, `lit ${r.lit} times`); assert.deepEqual(r.phases, [], 'a pilot\'s hand on the helm'); });
Then('the drive was lit hundreds of times', async function () { const r = await run(this); assert.ok(r.lit >= 200, `lit ${r.lit} times`); });
Then('the drive was lit no more than {int} times', async function (n) { const r = await run(this); assert.ok(r.lit >= 2 && r.lit <= n, `lit ${r.lit} times`); });
Then('the afterburner was never lit', async function () { assert.equal((await run(this)).burns, 0); });
Then('{captain} arrives/arrive at the port, ready to dock', async function (c) {
  const r = await this.play(() => Object.assign({}, STORY.mem.run, { port: STORY.mem.port, name: locName(locById(STORY.mem.port)) }));
  assert.ok(!r.lost && !r.auto, r.last);
  assert.ok(r.said.includes(`Arrived: ${r.name}. Press [F] to dock.`), r.said.join(' / '));
  assert.equal(r.reach, r.port, 'the place F would reach');
  assert.ok(r.speed < 170, `still doing ${Math.round(r.speed)} m/s past the port: too fast to dock`);
});

// ---------- round a black hole ----------
When('{captain} sets/set course for the gate on the far side of the black hole and engages/engage the autopilot', async function (c) {
  await this.play(() => {
    const s = SYS(G.sys), a = Math.atan2(P.y, P.x), opp = l => { const p = locPos(l, G.day); return Math.abs(angNorm(Math.atan2(p.y, p.x) - a)); };
    let far = s.locs.filter(l => l.type === 'gate').sort((x, y) => opp(y) - opp(x))[0];
    // no gate over there: she starts from the far side of the hole from her own gate instead
    if (opp(far) < 1.6) { far = s.locs.find(l => l.type === 'gate'); const p = locPos(far, G.day), d = Math.hypot(p.x, p.y); P.x = -p.x / d * (d - 260); P.y = -p.y / d * (d - 260); P.vx = 0; P.vy = 0; }
    STORY.mem.far = far.id; F.nav = far; STORY.press('KeyZ');
  });
  await fly(this);
});
Then('the ship kept twice the no-go ring\'s radius from the black hole', async function () {
  const r = await run(this);
  assert.ok(r.nearest >= r.ring * 1.97, `came within ${(r.nearest / r.ring).toFixed(2)} ring radii of the hole`);
});
Then('the ship skimmed the no-go ring at about 1.3 times its radius', async function () {
  const r = await run(this);
  assert.ok(r.nearest > r.ring * 1.25 && r.nearest < r.ring * 1.4, `came within ${(r.nearest / r.ring).toFixed(2)} ring radii of the hole`);
});
Then('for nine tenths of the crossing its nose was within 20 degrees of its line of flight, ahead or astern', async function () {
  const r = await run(this);
  assert.ok(r.moving > 600 && r.askew <= r.moving * 0.1, `more than 20 degrees off for ${Math.round(100 * r.askew / r.moving)}% of the crossing`);
});
Then('for most of the crossing its nose was more than 20 degrees off its line of flight', async function () {
  const r = await run(this);
  assert.ok(r.askew > r.moving * 0.5, `more than 20 degrees off for ${Math.round(100 * r.askew / r.moving)}% of the crossing`);
});

// ---------- through a gate ----------
Given('{captain} has/have plotted a route to a system two jumps away', async function (c) {
  const r = await this.play(() => {
    G.p.wards = Math.max(G.p.wards, 3);
    for (const [to, h] of bfs(G.sys, 2, 400)) {
      if (h !== 2) continue;
      plotRoute(to);
      let a = G.sys, sound = G.route.length === 2;
      for (const b of G.route) { sound = sound && !!gateFor(SYS(a), b) && linkCond(linkBetween(a, b).key) >= 0.55; a = b; }
      if (sound) { STORY.mem.route = G.route.slice(); return { route: G.route.length, nav: F.nav && F.nav.type }; }
    }
    return null;
  });
  assert.ok(r, 'no system two sound jumps from here');
  assert.deepEqual(r, { route: 2, nav: 'gate' });
});
const toGate = async world => {
  const r = await fly(world);
  assert.ok(!r.auto && !r.lost && /^Arrived: .+ gate\. Press \[J\] to jump\.$/.test(r.last), r.last);
};
When('{captain} engages/engage the autopilot and it brings her/him/them to the first gate of her/his/their route', async function (c) {
  await this.play(() => { STORY.mem.gate = F.nav.id; STORY.press('KeyZ'); });
  await toGate(this);
  assert.equal((await run(this)).reach, await this.play(() => STORY.mem.gate), 'the place J would reach');
});
When('{captain} flies/fly to the first gate of her/his/their route by hand', function (c) {
  return this.play(() => { F.ents = []; F.spawnT = 1e9; STORY.hold('KeyW', 0.2); STORY.lineUpFor(G.route[0]); STORY.frames(2); });
});
const jumped = world => world.play(() => {
  const from = G.sys; F.msgs = []; STORY.mem.said = null;
  STORY.press('KeyJ'); if (!F.transit) throw new Error(`pressing J did nothing: "${STORY.lastMsg()}"`);
  STORY.crossing();
  return { from, sys: G.sys };
});
When('{captain} presses/press J and comes/come out of the gate', async function (c) {
  const r = await jumped(this); assert.notEqual(r.sys, r.from);
});
When('the autopilot brings her/him/them to that gate, and she/he/they presses/press J and comes/come out of the gate', async function () {
  await toGate(this);
  const r = await jumped(this); assert.notEqual(r.sys, r.from);
});
const helm = world => world.play(() => { const next = G.route.length ? navFor(SYS(G.sys), G.route[0]) : null; return { auto: F.auto, nav: F.nav ? F.nav.id : null, next: next ? next.id : null, type: next ? next.type : null, left: G.route.length, label: helmLabel(), last: STORY.lastMsg() }; });
Then('the autopilot is engaged again, making for the next gate of her/his/their route', async function () {
  const r = await helm(this);
  assert.deepEqual([r.auto, r.left, r.type], [true, 1, 'gate'], r.last);
  assert.equal(r.nav, r.next);
});
Then('the autopilot is off, and the next gate of her/his/their route is still her/his/their destination', async function () {
  const r = await helm(this);
  assert.deepEqual([r.auto, r.left, r.type], [false, 1, 'gate'], r.last);
  assert.equal(r.nav, r.next);
});
Then('the autopilot is off, because her/his/their route ends there', async function () {
  const r = await helm(this);
  assert.deepEqual([r.auto, r.left, r.nav], [false, 0, null], r.last);
});

// ---------- whose hand is on the helm ----------
Then('the HUD reads {string}', async function (text) { assert.equal((await helm(this)).label, text); });
When('{captain} holds/hold W for a moment', function (c) { return this.play(() => STORY.hold('KeyW', 0.1)); });
Then('the autopilot is off', async function () {
  const r = await this.play(() => ({ auto: F.auto, said: STORY.msgs() }));
  assert.equal(r.auto, false); assert.ok(r.said.includes('Autopilot off.'), r.said.join(' / '));
});
Then('the HUD no longer names a pilot', async function () { assert.equal((await helm(this)).label, ''); });
