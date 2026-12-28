'use strict';
// Loose ends: day-0 news, where a career begins, stations around moons, and remembered prices.
const { Given, Then, When, defineParameterType } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

defineParameterType({ name: 'difficulty', regexp: /Easy|Medium|Hard/, transformer: s => s.toLowerCase() });

// ---------- the news she starts with ----------
Then('it is day {int}', async function (d) {
  assert.equal(await this.play(() => G.day), d);
});
const readNews = world => world.play(() => {
  if (UI.open === 'dock') STORY.undock();
  STORY.press('KeyI'); STORY.click('stab', 'news');
  const r = { items: [...document.querySelectorAll('#panel ul.gossip > li')].map(li => [...li.childNodes].filter(n => n.nodeName !== 'SMALL').map(n => n.textContent).join('')),
    known: G.events.filter(e => e.id in G.known).sort((a, b) => b.t - a.t).slice(0, 30).map(e => e.text) };
  STORY.press('Escape'); return r;
});
Then('everything she/he/they know(s) about is listed in the console\'s News tab', async function () {
  const r = this.news = await readNews(this);
  const missing = r.known.filter(t => !r.items.includes(t));
  assert.deepEqual(missing, [], `${missing.length} of ${r.known.length} known pieces of news are not in the News tab`);
});
Then('at least one piece of news is listed there', function () {
  assert.ok(this.news.items.length >= 1, 'the News tab is empty');
});

// ---------- where a career begins ----------
Then('{captain} is/are docked, aboard the station and not on a cargo tether', async function (c) {
  const r = await this.play(() => ({ open: UI.open, tether: PORT.tether, settle: !!(PORT.loc && PORT.loc.settle), name: PORT.loc && PORT.loc.sname, hazard: PORT.loc && PORT.loc.hazard, env: P.st.env }));
  assert.equal(r.open, 'dock');
  assert.ok(r.settle, 'not docked at a settlement');
  assert.equal(r.tether, false, `${r.name} has hazard ${r.hazard}, more than the ship's tolerance of ${r.env}: only a cargo tether`);
});

// ---------- stations around moons ----------
Given('the galaxies {int}, {int} and {int}', function (a, b, c) { this.seeds = [a, b, c]; });
Then('no settlement circling a moon, within eight jumps of the start, ever swings inside its planet', async function () {
  const r = await this.play(seeds => {
    const out = [];
    for (const seed of seeds) {
      genUniverse({ seed }); let around = 0;
      for (const s of nearSystems(8, 300, U.start)) for (const l of s.locs) {
        if (!l.settle || !l.orbit || l.orbit.p < 0) continue;
        const m = s.locs[l.orbit.p]; if (!m.moon || !m.orbit || m.orbit.p < 0) continue;
        around++;
        const planet = s.locs[m.orbit.p], closest = m.orbit.r - l.orbit.r - (l.radius || 30);
        if (closest <= planet.radius) out.push(`${l.sname} in ${s.name} (galaxy ${seed}) comes within ${Math.round(closest)} of a planet of radius ${Math.round(planet.radius)}`);
      }
      if (!around) out.push(`galaxy ${seed} has no settlements around moons to check`);
    }
    return out;
  }, this.seeds);
  assert.deepEqual(r.slice(0, 5), [], `${r.length} problems`);
});

// ---------- remembered prices ----------
Given('the difficulty is {difficulty}', function (d) {
  return this.play(d => setDifficulty(d), d);
});
Given('{captain} has/have seen the price of a good at another station', async function (c) {
  this.seen = await this.play(() => {
    const here = PORT.loc, have = goodsAt(here);
    const other = nearSystems(3, 40).flatMap(s => settlements(s.id)).find(l => l.id !== here.id && goodsAt(l).some(g => have.includes(g) && !GOOD[g].illegal));
    if (!other) throw new Error('no other station within three jumps');
    const g = goodsAt(other).find(g => have.includes(g) && !GOOD[g].illegal);
    for (const id in G.seen) if (id !== here.id) delete G.seen[id];
    rememberPrices(other);
    return { g, id: other.id, name: GOOD[g].name };
  });
});
When('{captain} opens/open the market', function (c) {
  return this.play(() => STORY.click('tab', 'market'));
});
Then('the best price seen elsewhere for that good is what selling it there would pay on {difficulty}', async function (d) {
  const r = await this.play((s, d) => {
    const row = [...document.querySelectorAll('#panel tr')].find(tr => tr.cells[0] && tr.cells[0].textContent.startsWith(s.name));
    if (!row) throw new Error(`no market row for ${s.name}`);
    return { shown: row.querySelector('td.best').textContent, would: fmt(sellPrice(locById(s.id), s.g)), where: locById(s.id).sname, diff: difficulty };
  }, this.seen, d);
  assert.equal(r.diff, d);
  assert.ok(r.shown.startsWith(`${r.would} at ${r.where}`), `shown "${r.shown}", but selling there would pay ${r.would}`);
});
