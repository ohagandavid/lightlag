'use strict';
// The afterburner: speed kept after letting go, and its power drain.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const clear = () => { F.ents = []; F.roids = []; F.auto = false; P.x = 4e5; P.y = 4e5; P.vx = 0; P.vy = 0; P.a = 0; P.energy = P.st.energyMax; };
When('{captain} holds/hold W and Shift until she/he/they is/are well past her/his/their normal top speed', async function (c) {
  this.ab = await this.play(clear => {
    eval('(' + clear + ')')();
    STORY.keyDown('KeyW'); STORY.keyDown('ShiftLeft');
    // keep the reactor topped up so the burn lasts long enough to build speed
    STORY.framesUntil(() => { P.energy = P.st.energyMax; return Math.hypot(P.vx, P.vy) > P.st.vmax * 1.4; }, 'afterburner speed', 1200);
    return { speed: Math.hypot(P.vx, P.vy), vmax: P.st.vmax };
  }, clear.toString());
});
When('{captain} lets/let go of Shift but keeps/keep holding W for {int} seconds', async function (c, s) {
  this.ab.after = await this.play(s => { STORY.keyUp('ShiftLeft'); STORY.frames(s * 60); return Math.hypot(P.vx, P.vy); }, s);
});
When('{captain} lets/let go of W and coasts/coast for {int} seconds', async function (c, s) {
  this.ab.after = await this.play(s => { STORY.keyUp('KeyW'); STORY.frames(s * 60); return Math.hypot(P.vx, P.vy); }, s);
});
Then('{captain} is/are still going just as fast', function (c) {
  assert.ok(this.ab.speed > this.ab.vmax * 1.4, JSON.stringify(this.ab));
  assert.ok(this.ab.after >= this.ab.speed - 1, `${this.ab.speed} -> ${this.ab.after}`);
});
When('{captain} holds/hold W and Shift for half a second with full power', async function (c) {
  this.drain = await this.play(clear => {
    eval('(' + clear + ')')();
    const e0 = P.energy, regen = P.st.energyRegen;
    STORY.keyDown('KeyW'); STORY.keyDown('ShiftLeft'); STORY.frames(30); STORY.keyUp('ShiftLeft'); STORY.keyUp('KeyW');
    return { spent: e0 - P.energy, regen: regen * 0.5 };
  }, clear.toString());
});
Then('the afterburner has drawn about {int} power', function (n) {
  const drawn = this.drain.spent + this.drain.regen; // what it drew, less what the reactor made meanwhile
  assert.ok(Math.abs(drawn - n) < 2, JSON.stringify(this.drain));
});
