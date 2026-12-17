'use strict';
// Contract boards, and a crew's daily upkeep.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- contracts ----------
Given('the contract board at the capital offers a delivery or a courier run', async function () {
  const job = await this.play(() => {
    let j = null;
    for (let d = 0; d <= 60 && !j; d += 5) { G.day = d; j = boardJobs(PORT.loc).find(x => x.type === 'deliver' || x.type === 'courier'); }
    if (j) { STORY.mem.job = j; STORY.click('tab', 'jobs'); }
    return j;
  });
  assert.ok(job, 'the board offered no deliveries in 60 days');
});
When('{captain} accepts/accept it', async function (c) {
  const n = await this.play(() => { STORY.click('accept', STORY.mem.job.id); return G.jobs.length; });
  assert.equal(n, 1);
});
When('{captain} accepts/accept the first contract she/he/they can take on the board', async function (c) {
  await this.play(() => {
    STORY.click('tab', 'jobs');
    const b = document.querySelector('#panel [data-a="accept"]'); if (!b) throw new Error('nothing on the board can be taken');
    b.click(); STORY.mem.job = G.jobs[0];
  });
});
When('{captain} casts/cast off, travels/travel to its destination and docks/dock there', function (c) {
  return this.play(() => { STORY.dockAt(locById(STORY.mem.job.to)); });
});
Then('{captain} is/are paid at least the agreed fee', async function (c) {
  const r = await this.play(() => ({ paid: G.p.credits - STORY.mem.c0, pay: STORY.mem.job.pay }));
  assert.ok(r.paid >= r.pay, `paid ${r.paid} of ${r.pay} credits`);
});
Then('{captain} has/have no contracts left', async function (c) {
  assert.deepEqual(await this.play(() => G.jobs.map(j => j.desc)), []);
});
Then('the contract is gone from the board where she/he/they took it', async function () {
  assert.equal(await this.play(() => boardJobs(locById(STORY.mem.job.from)).some(x => x.id === STORY.mem.job.id)), false);
});
When('its deadline passes', function () {
  return this.play(() => { const j = STORY.mem.job; STORY.mem.rep0 = rep(j.owner); G.day = j.deadline + 0.5; dailyTick(); });
});
Then('whoever posted it thinks less of her/him/them', async function () {
  const r = await this.play(() => ({ before: STORY.mem.rep0, now: rep(STORY.mem.job.owner) }));
  assert.ok(r.now < r.before, `standing ${r.before} -> ${r.now}`);
});

Given('{captain} has/have signed a bounty on {int} raiders in a nearby system', function (c, n) {
  return this.play(n => {
    const s = nearSystems(4, 100).find(x => x.id !== G.sys && x.owner !== 'quiet');
    const j = STORY.mem.job = { id: 'story-bounty', type: 'bounty', sys: s.id, count: n, pay: 1200 + 650 * n, deadline: G.day + lag(G.sys, s.id) + 12, owner: 'human', target: raiderOrg(s), desc: `Destroy ${n} raiders in ${s.name}.` };
    G.jobs.push(j);
  }, n);
});
When('{captain} casts/cast off and travels/travel there', function (c) {
  return this.play(() => { STORY.visit(STORY.mem.job.sys); });
});
Then('{int} marked raiders are waiting for her/him/them', async function (n) {
  assert.equal(await this.play(() => F.ents.filter(e => e.bounty === STORY.mem.job.id && e.fac === 'raider').length), n);
});
When('{captain} destroys/destroy them all', function (c) {
  return this.play(() => { STORY.mem.c0 = G.p.credits; for (const e of F.ents.filter(e => e.bounty === STORY.mem.job.id)) kill(e, P); });
});
Then('the bounty is complete and has paid at least {amount} credits', async function (n) {
  const r = await this.play(() => ({ open: G.jobs.includes(STORY.mem.job), paid: G.p.credits - STORY.mem.c0 }));
  assert.equal(r.open, false, 'the bounty is still open'); assert.ok(r.paid >= n, `paid ${r.paid}`);
});

// ---------- the crew's upkeep ----------
const snapshot = () => ({ credits: G.p.credits, cargo: Object.assign({}, G.p.cargo), morale: G.p.morale });
async function passDay(world, starve) {
  world.before = await world.play(snapshot);
  world.after = await world.play(starve => { if (starve) for (const f of FOODS) delete G.p.cargo[f]; STORY.days(1); return { credits: G.p.credits, cargo: Object.assign({}, G.p.cargo), morale: G.p.morale }; }, starve);
}
When('a day passes', function () { return passDay(this, false); });
When('the food runs out and another day passes', function () { return passDay(this, true); });
Then('the crew have eaten {int} crate(s) of {good}', function (n, g) {
  assert.equal((this.before.cargo[g] || 0) - (this.after.cargo[g] || 0), n);
});
Then('{captain} has/have paid {int} credits in wages', function (c, n) { assert.equal(this.before.credits - this.after.credits, n); });
Then('morale has risen', function () { assert.ok(this.after.morale > this.before.morale, `${this.before.morale} -> ${this.after.morale}`); });
Then('morale has fallen', function () { assert.ok(this.after.morale < this.before.morale, `${this.before.morale} -> ${this.after.morale}`); });
