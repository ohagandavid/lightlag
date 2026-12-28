'use strict';
// Near the wreck: where the ship is lost, and where its captain wakes (tests/stories/near-the-wreck.feature).
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- getting there ----------
// Crosses the gates of the fastest chain with J, as in play; with the galley kept full, she is given food at each stop.
Given(/^she has travelled gate by gate to ([A-Z][a-z]+), (\d+) jumps? from the capital(, with the galley kept full)?$/, async function (name, n, fed) {
  const r = await this.play((name, fed) => {
    STORY.undock();
    const s = nearSystems(6, 400).find(x => x.name === name); if (!s) return null;
    const c = chain(G.sys, s.id), jumps = hops(G.sys, s.id);
    for (const to of c) {
      if (fed) G.p.cargo.food = Math.min(P.st.cargo, 40);
      F.ents = []; STORY.dice({ chance: () => false }, () => STORY.jumpTo(to)); F.ents = []; F.spawnT = 1e9;
    }
    return { at: SYS(G.sys).name, way: c.length, jumps, dead: F.dead };
  }, name, !!fed);
  assert.ok(r, `no system called ${name} near the capital`);
  assert.equal(r.dead, false, 'she lost the ship on the way'); assert.equal(r.at, name); assert.equal(r.jumps, +n); assert.equal(r.way, +n);
});

// ---------- losing the ship ----------
// A crew at rock bottom takes the ship after the days of it, beside a port (or where it is) if one is named.
function starved(port) {
  return this.play(port => {
    const l = port && settlements(G.sys).find(x => x.sname === port); if (port && !l) throw new Error(`no port called ${port} here`);
    F.ents = []; F.spawnT = 1e9; for (const f of FOODS) delete G.p.cargo[f]; G.p.morale = 10; syncP();
    for (let d = 0; d < MUTINY.days; d++) { G.day += 1; dailyTick(); }
    if (l) STORY.hover(l, 45, 0);
    STORY.framesUntil(() => F.mutiny, 'the mutiny', 30);
  }, port);
}
When('her starved crew take the ship there', function () { return starved.call(this, null); });
When(/^her starved crew take the ship beside ([A-Z][^.]*)$/, function (port) { return starved.call(this, port); });
When(/^her ship is destroyed beside ([A-Z][^.]*)$/, async function (port) {
  assert.ok(await this.play(port => {
    const l = settlements(G.sys).find(x => x.sname === port); if (!l) throw new Error(`no port called ${port} here`);
    STORY.hover(l, 45, 0); damage(P, 1e6, { sm: 1, am: 1 }, null); return F.dead;
  }, port), 'the ship survived');
});

// ---------- the offer, and waking ----------
Then(/^it says she wakes at ([A-Z][^,.]*)(?:, in ([A-Z][a-z]+))?$/, async function (port, sys) {
  const text = await this.play(() => { STORY.mem.lostDay = F.lost.day; return STORY.panelText(); }), m = text.match(/ou wake in the infirmary at ([^.]*)\./);
  assert.ok(m, text); assert.equal(m[1], sys ? `${port}, in ${sys}` : port);
});
When('she reads the offer for a minute', function () { return this.play(() => { STORY.mem.day = G.day; STORY.frames(1200, 50); }); });
Then('no time has passed', async function () { assert.equal(await this.play(() => G.day), await this.play(() => STORY.mem.day)); });
// The pod drifts for two seconds before the offer comes up (a tenth of a day); being carried takes no time.
Then('no days have passed since the ship was lost', async function () {
  const r = await this.play(() => ({ day: G.day, lost: STORY.mem.lostDay }));
  assert.ok(r.day - r.lost < 0.2, `${(r.day - r.lost).toFixed(2)} days passed`);
});
Then('she is docked in the capital\'s system, at the port nearest the gate she entered by', async function () {
  const r = await this.play(() => {
    const cap = U.homeCiv.cap, a = locPos(gateFor(SYS(cap), STORY.mem.to), G.day);
    const by = settlements(cap).map(l => { const p = locPos(l, G.day); return { id: l.id, d: Math.hypot(p.x - a.x, p.y - a.y) }; }).sort((p, q) => p.d - q.d);
    return { sys: G.sys, cap, open: UI.open, at: PORT.loc && PORT.loc.id, want: by[0].id };
  });
  assert.equal(r.open, 'dock'); assert.equal(r.sys, r.cap); assert.equal(r.at, r.want);
});
