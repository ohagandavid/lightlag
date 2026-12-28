'use strict';
// Background news stories use the game's real society functions.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When("an unvisited system's background incident is reconstructed", async function () {
  this.background = await this.play(() => {
    const original = G.sys, count = G.events.length, day = G.day;
    // A report from a neighbour of sid, on a day when it has happened but its lightlag has not run out:
    // the feed must not hand it to the captain's news. At the full lightlag (control) it must.
    const heldReport = sid => {
      const keep = { day: G.day, events: G.events, known: G.known, told: G.told };
      try {
        for (const source of backgroundSources(sid)) {
          const lag = newsLag(source, sid); if (source === sid || !(lag > 0) || lag > BG_NEWS.horizon / 2) continue;
          for (let epoch = 0; epoch < 40; epoch++) {
            const e = backgroundEvent(source, epoch); if (!e) continue;
            const heard = day => { G.day = day; G.events = []; G.known = {}; G.told = {}; materializeBackgroundNews(sid); return G.events.some(x => x.id === e.id); };
            return { early: heard(e.t + lag / 2), onTime: heard(e.t + lag) };
          }
        }
        return null;
      } finally { Object.assign(G, keep); }
    };
    const candidates = region(original, 3, 80).filter(id => G.visited[id] == null);
    for (const sid of candidates) for (let epoch = 0; epoch < 100; epoch++) {
      const e = backgroundEvent(sid, epoch); if (!e) continue;
      const first = JSON.stringify(e);
      G.sys = sid; G.day = e.t + 1; U.bgNewsC.clear();
      const second = JSON.stringify(backgroundEvent(sid, epoch));
      G.sys = original; G.day = day;
      return { first, second, before: count, after: G.events.length, held: heldReport(original) };
    }
    return null;
  });
  assert.ok(this.background, 'no background incident found in an unvisited system');
});
Then("its background incident is unchanged when the captain and the cache change", function () {
  assert.equal(this.background.first, this.background.second);
});
Then("no unobserved background report was added to the captain's news", function () {
  assert.equal(this.background.before, this.background.after);
  const held = this.background.held;
  assert.ok(held, 'no report found that is still on its way to the captain');
  assert.deepEqual(held, { early: false, onTime: true });
});
When('the background news feed is refreshed on day {int}', async function (from) {
  this.background = await this.play((from, span) => {
    // The first day from `from` on which the feed brings in a report; every real lookup of an incident is counted.
    const keep = { day: G.day, events: G.events, known: G.known, told: G.told };
    try { for (let day = from; day < from + span; day++) {
      G.day = day; G.events = []; G.known = {}; G.told = {}; U.bgNewsC = null;
      const original = backgroundEvent; let lookups = 0, first;
      backgroundEvent = (...args) => { lookups++; return original(...args); };
      try { first = materializeBackgroundNews(G.sys); } finally { backgroundEvent = original; }
      if (!first) continue;
      const second = materializeBackgroundNews(G.sys);
      return { day, sources: backgroundSources(G.sys).length, lookups, first, second, cache: U.bgNewsC.size,
        length: G.events.length, unique: new Set(G.events.map(e => e.id)).size };
    }
    return null; } finally { Object.assign(G, keep); }
  }, from, 400);
  assert.ok(this.background, 'no report arrived on any day searched');
});
Then('the background news feed stays within its source, epoch, and cache limits', async function () {
  const n = await this.play(() => ({ ...BG_NEWS }));
  const { sources, lookups, first, cache } = this.background;
  const epochs = Math.floor(n.horizon / n.epoch) + 2;
  assert.ok(sources <= n.sources, `${sources} sources`);
  assert.ok(lookups <= n.sources * epochs, `${lookups} lookups`);
  assert.ok(first <= n.sources * epochs, `${first} reports`);
  assert.ok(cache <= n.cache, `${cache} cached`);
});
Then('refreshing the background news feed again adds no duplicate reports', function () {
  assert.equal(this.background.second, 0);
  assert.equal(this.background.unique, this.background.length);
});
