'use strict';
// The small print, part two: landing parties and drones that come to grief, wrecks that bite,
// and shipyards that won't take the trade.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- landing parties ----------
Given('{captain} flies/fly a Guild Pathfinder fitted to stand hazard {int}', async function (c, n) {
  const env = await this.play(n => {
    G.p.hull = 'pathfinder'; G.p.mods = { 2: [], 3: ['env1'], 4: ['env2'], 5: ['env1', 'env2'] }[n]; syncP(); UI.renderAny();
    return pstats().env;
  }, n);
  assert.equal(env, n);
});
Given('an uninhabited world of hazard {int} lies within eight jumps', async function (hz) {
  const found = await this.play(hz => {
    for (const s of nearSystems(8, 300)) for (const l of s.locs) if (l.type === 'planet' && !l.settle && !l.primitive && l.hazard === hz && PK[l.kind].hz < 5) { STORY.mem.place = l.id; return l.name; }
    return null;
  }, hz);
  assert.ok(found, `no uninhabited world of hazard ${hz} within eight jumps`);
});
When('{captain} sends/send a landing party that meets with the worst of accidents', function (c) {
  return this.play(() => {
    STORY.mem.before = { hands: G.p.hands, morale: G.p.morale };
    STORY.dice({ f: 0, chance: () => true }, () => STORY.click('expedition', STORY.mem.place));
  });
});
Then('the report reads {string}', async function (text) {
  const report = await this.play(() => STORY.report());
  assert.ok(report.includes(text), report.join(' | '));
});
const crewAfter = async function (world, hands, fall) {
  const r = await world.play(() => ({ hands: G.p.hands, fell: STORY.mem.before.morale - G.p.morale, had: STORY.mem.before.hands }));
  assert.equal(r.hands, hands == null ? r.had : hands); assert.ok(Math.abs(r.fell - fall) < 1e-9, `morale fell by ${r.fell}`);
};
Then('{captain} is/are down to {int} deckhand(s), and morale has fallen by {int}', function (c, hands, fall) { return crewAfter(this, hands, fall); });
Then('{captain} still has/have both deckhands, and morale has fallen by {int}', function (c, fall) { return crewAfter(this, null, fall); });

// How often a party comes to grief, read off the dice: with a roll just under the stated risk
// it must, and 21 days later (the site is picked over for 20) with a roll just over it must not.
const risk = (world, pct, drones) => world.play((pct, drones) => {
  const l = locById(STORY.mem.place);
  const go = roll => {
    const was = drones ? dronesAboard() : G.p.morale;
    STORY.dice({ f: roll, chance: () => false }, () => STORY.click(drones ? 'droneexpo' : 'expedition', l.id));
    return (drones ? dronesAboard() : G.p.morale) < was;
  };
  const under = go((pct - 0.5) / 100);
  STORY.undock(); G.day += 21; STORY.dockAt(l);
  return { under, over: go((pct + 0.5) / 100) };
}, pct, drones);
Then('a landing party there comes to grief {int} times in 100', async function (pct) {
  assert.deepEqual(await risk(this, pct, false), { under: true, over: false });
});
Then('drones sent down there are lost {int} times in 100', async function (pct) {
  assert.deepEqual(await risk(this, pct, true), { under: true, over: false });
});

When('{captain} sends/send a landing party, lifts/lift off, and lands/land again', function (c) {
  return this.play(() => {
    const l = locById(STORY.mem.place);
    STORY.dice({ f: 1, chance: () => false }, () => STORY.click('expedition', l.id));
    STORY.undock(); STORY.dockAt(l);
  });
});
Then('{captain} is/are told her/his/their crew already picked the site over', async function (c) {
  const r = await this.play(() => ({ text: STORY.panelText(), party: !!STORY.button('expedition') }));
  assert.match(r.text, /Your crew already picked this site over recently\./); assert.equal(r.party, false);
});
When('{captain} comes/come back {int} days later', function (c, n) {
  return this.play(n => { STORY.undock(); G.day += n; STORY.dockAt(locById(STORY.mem.place)); }, n);
});

// ---------- drones ----------
When('{captain} sends/send the drones down and one goes silent', function (c) {
  return this.play(() => {
    STORY.mem.drones0 = dronesAboard();
    STORY.dice({ f: 0, chance: () => false }, () => STORY.click('droneexpo', STORY.mem.place));
  });
});
Then('{captain} is/are one drone short', async function (c) {
  const r = await this.play(() => ({ now: dronesAboard(), before: STORY.mem.drones0, room: droneCap() }));
  assert.equal(r.before, r.room); assert.equal(r.now, r.before - 1);
});
When('{captain} lifts/lift off and a day passes', function (c) { return this.play(() => { STORY.undock(); STORY.days(1); }); });
Then('the drone factory has built a replacement', async function () {
  const r = await this.play(() => ({ now: dronesAboard(), room: droneCap(), said: STORY.msgs() }));
  assert.equal(r.now, r.room);
  assert.ok(r.said.includes(`The drone factory has built a replacement drone (${r.room}/${r.room}).`), JSON.stringify(r.said));
});

// ---------- wrecks ----------
// A wreck's finds come off its own dice, seeded by the wreck. This loads those dice so that
// boarding springs the trap the story names; nothing else about the wreck changes.
const trapped = trap => function () {
  return this.play(trap => {
    const d = locById(STORY.mem.place), real = window.RNG, m = STORY.mem;
    m.tier = d.tier || 1;
    window.RNG = seed => {
      const r = real(seed); if (seed !== d.seed) return r;
      if (G.looted[d.id] != null && m.raiders0 == null) m.raiders0 = F.ents.filter(e => e.fac === 'raider').length; // the moment of boarding
      const chance = r.chance;
      r.chance = p => p === 0.3 ? (chance(p), trap === 'bait') : p === 0.25 ? (chance(p), trap === 'nest') : chance(p);
      return r;
    };
  }, trap);
};
Given('something has made its nest in that wreck', trapped('nest'));
Given('raiders have left that wreck as bait', trapped('bait'));
Then('the boarding report warns {string}', async function (text) {
  assert.equal(await this.play(() => { const b = document.querySelector('#panel p.bad'); return b && b.textContent; }), text);
});
Then('two angry creatures are loose within {int} of her/his/their ship', async function (n) {
  const far = await this.play(() => F.ents.filter(e => e.fac === 'fauna' && e.angry > 0).map(e => Math.round(hyp(e.x - P.x, e.y - P.y))));
  assert.equal(far.length, 2, `${far.length} angry creatures`);
  for (const d of far) assert.ok(d <= n, `a creature woke ${d} from the ship`);
});
Then('both creatures turn on her/him/them', async function () {
  assert.deepEqual(await this.play(() => F.ents.filter(e => e.fac === 'fauna' && e.angry > 0).map(e => pickEnemy(e) === P)), [true, true]);
});
Then('two raiders, and one more for each tier of the wreck, are closing in', async function () {
  const r = await this.play(() => {
    const raiders = F.ents.filter(e => e.fac === 'raider');
    return { came: raiders.length - STORY.mem.raiders0, tier: STORY.mem.tier, hostile: raiders.every(e => hostileTo(e, P)) };
  });
  assert.equal(r.came, 2 + r.tier, `${r.came} raiders came to a tier ${r.tier} wreck`); assert.equal(r.hostile, true);
});

// ---------- the shipyard ----------
const contract = (world, job) => world.play(job => {
  const l = PORT.loc;
  G.jobs.push(Object.assign({ id: `story-${job.type}`, from: l.id, to: l.id, owner: l.owner, pay: 800, deadline: G.day + 60, desc: 'A contract signed for the story.' }, job));
  UI.render();
}, job);
Given('{captain} holds/hold a contract to haul {int} sealed crates', function (c, n) { return contract(this, { type: 'deliver', good: 'mach', qty: n }); });
Given('{captain} holds/hold a contract to carry {int} passengers', function (c, n) { return contract(this, { type: 'passenger', pax: n }); });
When('{captain} tries/try to buy a(n) {hull}', function (c, hull) {
  return this.play(hull => { STORY.mem.c0 = G.p.credits; STORY.click('tab', 'yard'); STORY.click('buyship', hull); }, hull);
});
Then('a note says {string}', async function (text) {
  const notes = await this.play(() => STORY.notes());
  assert.ok(notes.includes(text), notes.join(' | '));
});
Then('the yard has charged her/him/them nothing', async function () {
  assert.equal(await this.play(() => STORY.mem.c0 - G.p.credits), 0);
});
When('{captain} mounts/mount a mass driver and a plasma lance beside her/his/their pulse laser', async function (c) {
  const fits = await this.play(() => { G.p.weapons = ['pulse', 'driver', 'plasma']; syncP(); UI.render(); return HULL[G.p.hull].ws >= 3; });
  assert.ok(fits, 'her hull has fewer than three hardpoints');
});
Then('her/his/their {hull} carries only the pulse laser', async function (hull) {
  assert.deepEqual(await this.play(() => ({ hull: G.p.hull, weapons: G.p.weapons })), { hull, weapons: ['pulse'] });
});
Then('the yard has paid her/him/them {amount} credits for the two guns, on top of the trade-in', async function (n) {
  const b = this.buy0, now = await this.play(() => G.p.credits);
  assert.equal(now - b.credits, b.trade - b.price + n, `she had ${b.credits}, traded a hull worth ${b.trade} for one at ${b.price}, and has ${now}`);
});
