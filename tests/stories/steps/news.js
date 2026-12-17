'use strict';
// News, lightlag and the days spent crossing gates.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- news spreading at the speed of ships ----------
When('a famine breaks out in her/his/their home system', async function () {
  await this.play(() => { STORY.mem.event = STORY.breakNews('famine', G.sys); });
});
Then('the home system knows of it at once', async function () {
  assert.ok(await this.play(() => knows(STORY.mem.event, U.homes.human)));
});
Then('the system with the longest lightlag within six jumps, more than ten days away, has not heard', async function () {
  const r = await this.play(() => {
    const e = STORY.mem.event, far = nearSystems(6, 300).reduce((b, s) => newsLag(e.sys, s.id) > newsLag(e.sys, b.id) ? s : b);
    STORY.mem.far = far.id;
    return { lag: newsLag(e.sys, far.id), knows: knows(e, far.id) };
  });
  assert.ok(r.lag > 10, `lightlag only ${r.lag} days`); assert.equal(r.knows, false);
});
Then('that system hears of the famine the moment the lightlag has passed, and not before', async function () {
  const r = await this.play(() => {
    const e = STORY.mem.event, L = newsLag(e.sys, STORY.mem.far);
    G.day = e.t + L - 0.01; const before = knows(e, STORY.mem.far);
    G.day = e.t + L + 0.01; return { before, after: knows(e, STORY.mem.far) };
  });
  assert.deepEqual(r, { before: false, after: true });
});

Given('a festival began a week ago in a system more than {int} days of lightlag away', async function (days) {
  const ok = await this.play(days => {
    const far = nearSystems(6, 300).find(s => newsLag(G.sys, s.id) > days);
    if (far) { STORY.mem.event = STORY.breakNews('festival', far.id); STORY.days(7); }
    return !!far;
  }, days);
  assert.ok(ok, `no system within six jumps is ${days} days of lightlag away`);
});
Given('{captain} carries/carry word of it', function (c) {
  return this.play(() => { G.known[STORY.mem.event.id] = G.day; });
});
When('{captain} docks/dock at the capital\'s O\'Neill cylinder and tells/tell the news in its cantina', async function (c) {
  this.paid = await this.play(() => {
    STORY.dockAt(STORY.cylinder());
    const c0 = G.p.credits;
    STORY.click('tab', 'cantina'); STORY.click('share', STORY.mem.event.id);
    return G.p.credits - c0;
  });
});
Then('the capital knows about the festival', async function () {
  assert.ok(await this.play(() => knows(STORY.mem.event, PORT.loc.sys)));
});
Then('{captain} is/are paid at least {amount} credits for it', function (c, n) {
  assert.ok(this.paid >= n, `paid ${this.paid} credits`);
});

// ---------- war and peace ----------
Given('two governments share a border near the capital', async function () {
  const r = await this.play(() => {
    G.events = G.events.filter(e => e.type !== 'war' && e.type !== 'peace');
    const b = borders(region(G.sys, 6, 300))[0]; if (!b) return null;
    const [a, , A, B] = b, far = nearSystems(8, 400).reduce((x, s) => newsLag(a, s.id) > newsLag(a, x.id) ? s : x).id;
    STORY.mem.border = { a, A, B, far };
    return STORY.mem.border;
  });
  assert.ok(r, 'no border between two governments within six jumps');
});
const war = (type) => function () {
  return this.play(type => {
    const { a, A, B } = STORY.mem.border;
    STORY.breakNews(type, a, { a: A, b: B, text: `${type === 'war' ? 'War' : 'Peace'} between the ${orgName(A)} and the ${orgName(B)}.` });
  }, type);
};
When('war breaks out on that border', war('war'));
When('a peace treaty is signed on the border', war('peace'));
const believes = where => function () {
  return this.play(where => { const { a, A, B, far } = STORY.mem.border; return warState(A, B, where === 'border' ? a : far); }, where);
};
Then('the border system is at war at once', async function () {
  assert.equal(await believes('border').call(this), true);
  assert.equal(await this.play(() => trueWar(STORY.mem.border.A, STORY.mem.border.B)), true, 'the war is real');
});
Then('a far-off system still believes in the peace', async function () { assert.equal(await believes('far').call(this), false); });
Then('the far-off system goes to war once the lightlag has passed', async function () {
  await this.play(() => { const { a, far } = STORY.mem.border; G.day += newsLag(a, far) + 1; });
  assert.equal(await believes('far').call(this), true);
});
Then('the border system is at peace', async function () { assert.equal(await believes('border').call(this), false); });
Then('the far-off system fights on', async function () { assert.equal(await believes('far').call(this), true); });
When('a captain brings the far-off system word of the treaty', function () {
  return this.play(() => {
    const { far } = STORY.mem.border, peace = G.events.filter(e => e.type === 'peace').pop();
    (G.told[far] = G.told[far] || {})[peace.id] = G.day;
  });
});
Then('the far-off system is at peace too', async function () { assert.equal(await believes('far').call(this), false); });

// ---------- the news cycle ----------
When('{int} days pass', function (n) { return this.play(n => STORY.days(n), n); });
Then('more than {int} and fewer than {int} pieces of news are going around', async function (lo, hi) {
  const n = await this.play(() => G.events.length);
  assert.ok(n > lo && n < hi, `${n} pieces of news`);
});
Then('nothing older than {int} days is still talked about', async function (days) {
  const age = await this.play(() => G.day - Math.min(...G.events.filter(e => e.dur).map(e => e.t)));
  assert.ok(age < days, `the oldest news is ${Math.round(age)} days old`);
});
Then('{captain} remembers/remember little news that is no longer going around', async function (c) {
  const n = await this.play(() => Object.keys(G.known).filter(k => !G.events.some(e => e.id === k)).length);
  assert.ok(n < 60, `${n} remembered items are no longer going around`);
});
When('the galaxy makes {int} pieces of news', async function (n) {
  this.made = await this.play(n => {
    const near = new Set(region(G.sys, NEWS_HOPS, 400)); let far = 0, wars = 0, bad = 0;
    for (let i = 0; i < n; i++) {
      const e = makeEvent(G.day); if (!e) continue; if (!near.has(e.sys)) far++;
      if (e.type === 'war' || e.type === 'peace') { wars++; if (!isPolity(e.a) || !isPolity(e.b) || e.a === e.b) bad++; }
    }
    return { far, wars, bad, hops: NEWS_HOPS };
  }, n);
});
Then('all of it happens within six jumps of {captain}', function (_0) {
  assert.equal(this.made.hops, 6); assert.equal(this.made.far, 0, `${this.made.far} pieces of news happened out of reach`);
});
Then('every war and treaty is between two different governments', function () { assert.equal(this.made.bad, 0); });
Then('at least one war breaks out', function () { assert.ok(this.made.wars > 0, 'no wars'); });
Then('more than {int} systems lie within ten jumps', async function (n) {
  this.reach = await this.play(() => {
    let bad = 0, n = 0;
    for (const s of nearSystems(10, 400)) { n++; if (s.id !== G.sys && newsLag(G.sys, s.id) <= lag(G.sys, s.id)) bad++; }
    return { bad, n };
  });
  assert.ok(this.reach.n > n, `only ${this.reach.n} systems`);
});
Then('news reaches every one of them later than a ship could', function () {
  assert.equal(this.reach.bad, 0, `news beats a ship to ${this.reach.bad} systems`);
});

// ---------- crossing gates ----------
Given('{captain} is/are lined up at the gate to the first neighbouring system', function (c) {
  return this.play(() => { STORY.mem.to = links(G.sys)[0].to; STORY.lineUpFor(STORY.mem.to); });
});
When('{captain} jump(s) through the gate to the first neighbouring system', async function (c) {
  this.trip = await this.play(() => {
    const e = links(G.sys)[0], p = G.p, food = () => FOODS.reduce((a, f) => a + (p.cargo[f] || 0), 0);
    const before = { from: G.sys, to: e.to, days: e.days, day: G.day, credits: p.credits, food: food() };
    STORY.jumpTo(e.to);
    return { ...before, now: { sys: G.sys, day: G.day, credits: p.credits, food: food() } };
  });
});
Then('{captain} arrives/arrive after exactly the days the link takes', function (c) {
  const t = this.trip;
  assert.equal(t.now.sys, t.to, 'arrived somewhere else');
  assert.ok(Math.abs(t.now.day - t.day - t.days) < 1e-9, `${t.now.day - t.day} days passed on a ${t.days}-day link`);
});
Then('her/his/their deckhand was paid {int} credits for each of those days', function (wage) {
  assert.equal(this.trip.credits - this.trip.now.credits, this.trip.days * wage);
});
Then('the crew ate one crate of food a day', function () { assert.equal(this.trip.food - this.trip.now.food, this.trip.days); });
// The captain's log gets one full entry per crossing (kept for the steps in careers.js).
Then('the captain\'s log has one entry for the crossing, giving both systems, the days, the arrival day, the wages and the rations eaten', async function () {
  const t = this.trip, r = await this.play(t => ({ entries: G.log.filter(x => x.kind === 'transit'), names: [SYS(t.from).name, SYS(t.to).name] }), t);
  assert.equal(r.entries.length, 1, 'one log entry per crossing');
  const e = this.logEntry = r.entries[0], arrive = t.now.day;
  assert.deepEqual([e.from, e.to, e.days, e.wages, e.food], [t.from, t.to, t.days, t.credits - t.now.credits, t.food - t.now.food]);
  assert.ok(Math.abs(e.d0 - t.day) < 1e-9 && Math.abs(e.d - arrive) < 1e-9, `logged from day ${e.d0} to ${e.d}`);
  for (const s of [`${r.names[0]} → ${r.names[1]}`, `${t.days} day`, `day ${arrive.toFixed(1)}`, 'Wages', 'Rations eaten']) assert.ok(e.text.includes(s), `"${s}" missing from: ${e.text}`);
});

Given('{captain} waits/wait at the gate where a ship most outruns the news within four jumps', async function (c) {
  const best = await this.play(() => {
    let best = null;
    for (const a of region(G.sys, 4, 120)) for (const e of links(a)) if (linkCond(e.key) > 0.55 && (!best || newsLag(a, e.to) - e.days > best.gap)) best = { from: a, to: e.to, gap: newsLag(a, e.to) - e.days };
    STORY.mem.best = best; STORY.visit(best.from); STORY.lineUpFor(best.to);
    return best;
  });
  assert.ok(best.gap > 0, 'news always beats the ship');
});
When('news breaks there and {captain} jumps/jump at once', async function (_0) {
  const s = await this.play(() => {
    const e = STORY.mem.ev = STORY.breakNews('festival', G.sys); G.known[e.id] = G.day;
    STORY.press('KeyJ'); STORY.crossing(); return STORY.state();
  });
  assert.equal(s.dead, false, 'lost in the gate');
});
Then('{captain} arrives/arrive before the news does', async function (c) {
  const r = await this.play(() => ({ there: G.sys === STORY.mem.best.to, knows: knows(STORY.mem.ev, G.sys) }));
  assert.deepEqual(r, { there: true, knows: false });
});
Then('the news catches up with {captain} only once the gap has passed', async function (_0) {
  const r = await this.play(() => {
    const e = STORY.mem.ev, L = newsLag(e.sys, G.sys);
    G.day = e.t + L - 0.01; const before = knows(e, G.sys); G.day = e.t + L + 0.01;
    return { before, after: knows(e, G.sys) };
  });
  assert.deepEqual(r, { before: false, after: true });
});
Then('nowhere within four jumps does news travel faster than a ship', async function () {
  const n = await this.play(() => { let n = 0; for (const a of region(U.homes.human, 4, 120)) for (const e of links(a)) if (newsLag(a, e.to) < e.days) n++; return n; });
  assert.equal(n, 0, `news is faster than a ship over ${n} links`);
});

Then('{captain} is/are in the throat of the gate', async function (c) {
  assert.ok(await this.play(() => !!F.transit), 'not in transit');
});
Then('pressing J again changes nothing', async function () {
  const r = await this.play(() => { const t = F.transit.t, to = F.transit.to; STORY.press('KeyJ'); return { same: F.transit.t === t && F.transit.to === to }; });
  assert.ok(r.same);
});
When('the crossing plays out', async function () {
  this.crossing = await this.play(() => ({ ...STORY.crossing(600, true), total: TRANSIT.IN + TRANSIT.TUN + TRANSIT.OUT, tun: TRANSIT.TUN }));
});
Then('the new system appeared behind the tunnel within {float} second(s)', function (s) {
  const c = this.crossing;
  assert.ok(c.crossedAt > 0 && c.crossedAt / 60 <= s, `the system changed after ${c.crossedAt} frames`);
});
Then('the tunnel alone lasted at least {float} seconds, long enough to read the readout', function (s) {
  assert.ok(this.crossing.tun >= s, `the tunnel lasts ${this.crossing.tun} s`);
});
// "Pause on gate exit", on by default: the world holds still until the captain continues.
Then('a summary of the crossing waits on the far side, with the world held still', async function () {
  const r = await this.play(() => {
    const open = UI.open, text = STORY.panelText(), slips = STORY.slips(), day = G.day, x = P.x, y = P.y;
    STORY.frames(120);
    return { open, text, slips, still: G.day === day && P.x === x && P.y === y };
  });
  assert.equal(r.open, 'transit', 'no summary after the crossing');
  for (const s of ['Gate transit', 'In transit', 'Arrived', 'Wages paid', 'Rations eaten']) assert.ok(r.text.includes(s), `"${s}" missing from the summary`);
  assert.deepEqual(r.slips, []);
  assert.ok(r.still, 'the world moved on while the summary was open');
});
Then('the crossing took between {float} and {float} seconds of frames, as long as the animation', function (lo, hi) {
  const c = this.crossing;
  assert.ok(c.total >= lo && c.total <= hi, `the animation lasts ${c.total} s`);
  assert.ok(Math.abs(c.frames / 60 - c.total) < 0.05, `took ${c.frames} frames`);
});
Then('{captain} is/are flying in the new system', async function (c) {
  const s = await this.play(() => ({ ...STORY.state(), to: STORY.mem.to }));
  assert.equal(s.sys, s.to); assert.equal(s.mode, 'fly'); assert.equal(s.open, null); assert.equal(s.transit, false);
});
