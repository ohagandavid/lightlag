'use strict';
// Shields draw power: charging costs power from the same store as the guns and the afterburner.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Out of the fight: nothing about, far from the star, not moving, last hit long ago.
const calm = () => { F.ents = []; F.shots = []; F.mis = []; F.roids = []; F.auto = false; P.x = 4e5; P.y = 4e5; P.vx = 0; P.vy = 0; P.a = 0; P.lastHit = -9; F.t = Math.max(F.t, 10); };
const set = (shield, energy) => ({ shield, energy });

Given('her/his/their shield emitters are at the top level', function () {
  return this.play(() => { G.p.lv.shield = 5; syncP(); P.shield = P.st.maxShield; P.energy = P.st.energyMax; });
});
for (const [words, sh, en] of [['down to half and her/his/their power is full', 0.5, 1], ['full and her/his/their power is down to half', 1, 0.5], ['down to nothing and her/his/their power is empty', 0, 0]]) {
  Given(`her/his/their shields are ${words}`, function () {
    return this.play((calm, sh, en) => { eval('(' + calm + ')')(); P.shield = P.st.maxShield * sh; P.energy = P.st.energyMax * en; }, calm.toString(), sh, en);
  });
}
const snap = () => ({ shield: P.shield, energy: P.energy, drawn: F.shieldDraw || 0, regen: P.st.energyRegen, cost: shieldPower(), label: powerLabel(), max: P.st.energyMax });
When('{captain} coasts/coast for {int} seconds out of the fight', async function (c, s) {
  this.coast = await this.play((calm, snap, s) => {
    eval('(' + calm + ')')(); const before = eval('(' + snap + ')')();
    for (let i = 0; i < s * 60; i++) { STORY.frames(1); P.vx = P.vy = 0; }
    return { before, after: eval('(' + snap + ')')(), secs: s };
  }, calm.toString(), snap.toString(), s);
  this.coast.before = this.star ? this.star.before : this.coast.before;
});
Then('her/his/their shields have climbed', function () {
  const { before, after } = this.coast; assert.ok(after.shield > before.shield + 1, JSON.stringify(this.coast));
});
Then('she/he/they has/have spent about {int} power for each point of shield', function (n) {
  const { before, after } = this.coast, per = (after.drawn - before.drawn) / (after.shield - before.shield);
  assert.ok(Math.abs(per - n) < 0.01, `spent ${per} power a point`);
});
Then('her/his/their power has refilled at the reactor\'s full rate', function () {
  const { before, after, secs } = this.coast;
  assert.ok(Math.abs(after.energy - before.energy - after.regen * secs) < 1, JSON.stringify(this.coast));
  assert.equal(after.drawn, before.drawn, 'full shields drew power');
});
Then('her/his/their shields have climbed at about half a point for each power the reactor made', function () {
  const { before, after, secs } = this.coast, made = after.regen * secs, gained = after.shield - before.shield;
  assert.ok(gained > 1, 'shields stayed down');
  assert.ok(Math.abs(gained - made / after.cost) < 1, `gained ${gained} from ${made} power`);
});
Then('her/his/their power is still close to empty', function () {
  assert.ok(this.coast.after.energy < 2, `power ${this.coast.after.energy}`);
});
When('{captain} holds/hold W and Shift until her/his/their power runs out', async function (c) {
  this.burn = await this.play(() => {
    const s0 = P.shield; let burned = 0, rose = 0;
    STORY.keyDown('KeyW'); STORY.keyDown('ShiftLeft');
    for (let i = 0; i < 600 && P.energy > 5; i++) { const s = P.shield; STORY.frames(1); if (P.burn) { burned++; if (P.shield > s) rose += P.shield - s; } }
    STORY.keyUp('ShiftLeft'); STORY.keyUp('KeyW');
    return { s0, burned, rose, energy: P.energy };
  });
});
Then('her/his/their shields have not climbed while the afterburner burned', function () {
  assert.ok(this.burn.burned > 30, JSON.stringify(this.burn)); assert.equal(this.burn.rose, 0, JSON.stringify(this.burn));
});
When('{captain} flies/fly through the edge of the star until her/his/their shields are gone', async function (c) {
  this.star = await this.play(snap => {
    F.ents = []; F.shots = []; F.auto = false; const r = SYS(G.sys).star.r; P.x = r * 1.5; P.y = 0; P.vx = P.vy = 0; P.energy = P.st.energyMax;
    const before = eval('(' + snap + ')')();
    STORY.framesUntil(() => { P.vx = P.vy = 0; return P.shield <= 0; }, 'shields burnt away', 60 * 60);
    return { before, armor: P.armor };
  }, snap.toString());
});
Then('her/his/their power is lower than when she/he/they went in', function () {
  const { before, after } = this.coast; assert.ok(after.energy < before.energy - 10, JSON.stringify(this.coast));
});
Then('the Power bar reads {string}', function (s) {
  assert.ok(this.coast.after.label.includes(s), this.coast.after.label);
});
// The flight clock starts again at nought when the page loads, but the save keeps the moment of
// the last hit by the old clock, so it can lie far in the clock's future.
Given('her/his/their last hit came an hour into a session before she/he/they reloaded the game', function () {
  return this.play(() => { P.lastHit = F.t + 3600; });
});
When('{captain} flies/fly on for {int} seconds with nothing about', async function (c, s) {
  this.coast = await this.play((snap, s) => {
    const before = eval('(' + snap + ')')();
    for (let i = 0; i < s * 60; i++) { STORY.frames(1); P.vx = P.vy = 0; }
    return { before, after: eval('(' + snap + ')')(), secs: s };
  }, snap.toString(), s);
});

// ---- the afterburner comes first, even sputtering ----
Given('her/his/their shields are down to nothing and her/his/their power is full', function () {
  return this.play(calm => { eval('(' + calm + ')')(); P.shield = 0; P.energy = P.st.energyMax; }, calm.toString());
});
When('{captain} holds/hold W and Shift for {int} seconds', async function (c, s) {
  this.burn = await this.play(s => {
    const s0 = P.shield; let rose = 0, fires = 0, was = true, lows = [];
    STORY.keyDown('KeyW'); STORY.keyDown('ShiftLeft');
    for (let i = 0; i < s * 60; i++) {
      const sh = P.shield, e = P.energy; STORY.frames(1);
      if (P.shield > sh) rose += P.shield - sh;
      if (P.burn && !was) { fires++; lows.push(e); }
      was = P.burn;
    }
    STORY.keyUp('ShiftLeft'); STORY.keyUp('KeyW');
    return { s0, rose, fires, lows };
  }, s);
});
Then('her/his/their shields have not climbed while she/he/they held the afterburner', function () {
  assert.equal(this.burn.rose, 0, JSON.stringify(this.burn));
});
Then('the afterburner fires again each time the reactor has made {int} power', function (n) {
  assert.ok(this.burn.fires >= 3, `fired again only ${this.burn.fires} times`);
  for (const e of this.burn.lows) assert.ok(e > n && e < n + 1, `fired again at ${e} power`);
});

// ---- the shield switch ----
Given('her/his/their shields are switched off and her/his/their power is {word}', function (amt) {
  return this.play((calm, amt) => {
    eval('(' + calm + ')')(); P.energy = P.st.energyMax; STORY.press('KeyK'); STORY.frames(1);
    P.energy = amt === 'full' ? P.st.energyMax : +amt; STORY.mem.e0 = P.energy;
  }, calm.toString(), amt);
});
Given('her/his/their shields are switched off and her/his/their power is down to {int}', function (n) {
  return this.play((calm, n) => {
    eval('(' + calm + ')')(); P.energy = P.st.energyMax; STORY.press('KeyK'); STORY.frames(1); P.energy = n; STORY.mem.e0 = n;
  }, calm.toString(), n);
});
Then('her/his/their shields are at nothing and switched off', async function () {
  const r = await this.play(() => ({ shield: P.shield, off: !!P.shOff }));
  assert.deepEqual(r, { shield: 0, off: true });
});
Then('her/his/their shields have drawn no power', function () {
  const { before, after } = this.coast; assert.equal(after.drawn, before.drawn);
  assert.ok(Math.abs(after.energy - Math.min(after.max, before.energy + after.regen * this.coast.secs)) < 1, JSON.stringify(this.coast));
});
Then('the Shields bar reads {string}', async function (s) {
  assert.equal(await this.play(() => shieldsLabel()), s);
});
Then('her/his/their shields are switched on', async function () {
  assert.equal(await this.play(() => !!P.shOff), false);
});
Then('starting them has cost {int} power', async function (n) {
  const r = await this.play(() => ({ e0: STORY.mem.e0, e1: P.energy })); assert.ok(Math.abs(r.e0 - r.e1 - n) < 1e-9, JSON.stringify(r));
});
Then('her/his/their power is still {int}', async function (n) {
  assert.equal(await this.play(() => P.energy), n);
});
Then('she/he/they is/are told the shields need {int} power to start', async function (n) {
  const m = await this.play(() => STORY.lastMsg()); assert.match(m, new RegExp(`need ${n} power to start`));
});
Then('her/his/their shields are switched on and full', async function () {
  const r = await this.play(() => ({ off: !!P.shOff, full: P.shield === P.st.maxShield })); assert.deepEqual(r, { off: false, full: true });
});
