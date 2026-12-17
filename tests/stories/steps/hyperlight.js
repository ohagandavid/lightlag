'use strict';
// Hyperlight: the slow faster-than-light news signal that reaches where ships don't, and news
// that grows too old to be worth anything.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

Given('a system that ships reach more than {int} days after news breaks at the capital', async function (days) {
  const r = await this.play(days => {
    const home = U.homes.human, a = stub(home);
    // walk outward until no ship carries news there within the search
    for (let d = 10; d < 200; d += 4) for (let k = 0; k < 8; k++) {
      const ang = k / 8 * TAU, b = nearestNode(a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d, a.z, 2, n => !n.rogue);
      if (!b) continue;
      const s = shipNewsLag(home, b.id);
      if ((s == null || s > days) && hyperDays(home, b.id) < (s == null ? Infinity : s)) { STORY.mem.far = b.id; return { ship: s, hyper: hyperDays(home, b.id), ly: dist3(a, b) }; }
    }
    return null;
  }, days);
  assert.ok(r, `no system where ships take more than ${days} days and hyperlight is faster`);
  this.far = r;
});
When('a famine breaks out at the capital', async function () {
  await this.play(() => { STORY.mem.event = STORY.breakNews('famine', U.homes.human); });
});
Then('that system has not heard of it before the hyperlight days have passed', async function () {
  const r = await this.play(() => { const e = STORY.mem.event; G.day = e.t + hyperDays(e.sys, STORY.mem.far) - 0.01; return knows(e, STORY.mem.far); });
  assert.equal(r, false);
});
Then('it hears of it once {int} days a light-year have passed, though no ship has carried it', async function (perLy) {
  const r = await this.play(() => {
    const e = STORY.mem.event, d = dist3(stub(e.sys), stub(STORY.mem.far));
    G.day = e.t + hyperDays(e.sys, STORY.mem.far) + 0.01;
    return { knows: knows(e, STORY.mem.far), days: hyperDays(e.sys, STORY.mem.far), d, told: !!G.told[STORY.mem.far], HYPERLIGHT };
  });
  assert.equal(r.HYPERLIGHT, perLy);
  assert.equal(r.days, Math.round(r.d * perLy));
  assert.equal(r.told, false, 'a ship carried it');
  assert.equal(r.knows, true);
});

Then('within ten jumps of the capital, news by ship arrives sooner than by hyperlight', async function () {
  const r = await this.play(() => {
    const home = U.homes.human, out = { n: 0, slower: [] };
    for (const id of region(home, 10, 500)) { if (id === home) continue; const s = shipNewsLag(home, id); if (s == null) continue; out.n++; if (s >= hyperDays(home, id)) out.slower.push(SYS(id).name); }
    return out;
  });
  assert.ok(r.n > 50, `only ${r.n} systems`);
  assert.deepEqual(r.slower, [], 'hyperlight beat ships to these');
});
Then('a captain who leaves at once arrives sooner than both', async function () {
  const bad = await this.play(() => {
    const home = U.homes.human; return region(home, 10, 500).filter(id => id !== home && lag(home, id) >= newsLag(home, id)).map(id => SYS(id).name);
  });
  assert.deepEqual(bad, []);
});

When('{captain} tells/tell the news in the capital\'s cantina', async function (c) {
  this.paid = await this.play(() => {
    STORY.dockAt(STORY.cylinder());
    const c0 = G.p.credits; STORY.click('tab', 'cantina'); STORY.click('share', STORY.mem.event.id);
    return G.p.credits - c0;
  });
});
Given('a festival began {int} days ago in a system more than {int} days of lightlag away', async function (ago, days) {
  const ok = await this.play((ago, days) => {
    const a = stub(G.sys);
    for (let d = 20; d < 400; d += 5) for (let k = 0; k < 8; k++) {
      const ang = k / 8 * TAU, b = nearestNode(a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d, a.z, 2, n => !n.rogue);
      if (b && newsLag(b.id, G.sys) > days && settlements(b.id).length) { STORY.mem.event = STORY.breakNews('festival', b.id, { t: G.day - ago }); return true; }
    }
    return false;
  }, ago, days);
  assert.ok(ok, `no settled system ${days} days of lightlag away`);
});
Then('the cantina will not buy it, because the news is too old to be worth anything', async function () {
  const r = await this.play(() => {
    const c0 = G.p.credits; STORY.click('tab', 'cantina');
    const id = STORY.mem.event.id, btn = document.getElementById('panel').querySelector(`[data-a="share"][data-v="${id}"]`);
    if (btn) btn.click();
    return { btn: !!btn, paid: G.p.credits - c0, text: STORY.panelText(), knows: knows(STORY.mem.event, PORT.loc.sys) };
  });
  assert.equal(r.btn, false, 'the cantina offers to buy it');
  assert.equal(r.paid, 0);
  assert.match(r.text, /too stale to be worth anything/);
  assert.equal(r.knows, false, 'the cantina has already heard');
});
