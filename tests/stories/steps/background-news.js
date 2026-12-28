'use strict';
// Background news stories use the game's real society functions.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When("an unvisited system's background incident is reconstructed", async function () {
  this.background = await this.play(() => {
    const original = G.sys, count = G.events.length, day = G.day;
    const candidates = region(original, 3, 80).filter(id => G.visited[id] == null);
    for (const sid of candidates) for (let epoch = 0; epoch < 100; epoch++) {
      const e = backgroundEvent(sid, epoch); if (!e) continue;
      const first = JSON.stringify(e);
      G.sys = sid; G.day = e.t + 1; U.bgNewsC.clear();
      const second = JSON.stringify(backgroundEvent(sid, epoch));
      G.sys = original; G.day = day;
      return { first, second, before: count, after: G.events.length };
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
});
When('the background news feed is refreshed on day {int}', async function (day) {
  this.background = await this.play(day => {
    G.day = day; G.events = []; G.known = {}; G.told = {};
    const sources = backgroundSources(G.sys).length;
    const epochs = Math.floor(day / BG_NEWS.epoch) - Math.max(0, Math.floor((day - BG_NEWS.horizon) / BG_NEWS.epoch)) + 1;
    const first = materializeBackgroundNews(G.sys), second = materializeBackgroundNews(G.sys);
    return { sources, epochs, first, second, cache: U.bgNewsC.size, length: G.events.length,
      unique: new Set(G.events.map(e => e.id)).size };
  }, day);
});
Then('the background news feed stays within its source, epoch, and cache limits', function () {
  const { sources, epochs, first, cache } = this.background;
  assert.ok(sources <= 12 && epochs <= 5 && first <= 60 && cache <= 256);
});
Then('refreshing the background news feed again adds no duplicate reports', function () {
  assert.equal(this.background.second, 0);
  assert.equal(this.background.unique, this.background.length);
});
