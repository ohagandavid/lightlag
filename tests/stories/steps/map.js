'use strict';
// The gate map (M): one view at two scales. Close in it shows the gates within seven jumps;
// far out, the whole galaxy, with a captain's travels a speck in it. Tab glides from one end
// to the other; the wheel and + − stop anywhere between.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When('{captain} opens/open the map and plots/plot a route to the Kesh capital', function (c) {
  return this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    MAP.sel = U.homes.kesh; UI.mapSide(); STORY.click('route', U.homes.kesh); STORY.frames(2);
  });
});
// With "Pause on gate exit" on, the far side of the gate holds on a summary of the crossing.
When('{captain} plots/plot a route to the Kesh capital and jumps/jump through the first gate on it', function (c) {
  return this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    MAP.sel = U.homes.kesh; UI.mapSide(); STORY.click('route', U.homes.kesh); STORY.press('KeyM');
    if (!G.route.length) throw new Error('no route to the Kesh capital');
    STORY.jumpTo(G.route[0], true);
    if (UI.open !== 'transit') throw new Error(`no summary on the far side of the gate (${UI.open || 'nothing'} open)`);
  });
});
When('{captain} opens/open the map and glides/glide out to the whole galaxy', function (c) {
  return this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    STORY.press('Tab'); STORY.framesUntil(() => MAP.goal == null, 'the map to stop gliding', 300);
    if (MAP.u !== 0) throw new Error(`Tab glided the map to ${MAP.u} of the way in, not out to the whole galaxy`);
  });
});
// Halfway out, or a little more: the gate network fades as the galaxy appears around it.
When('{captain} opens/open the map and rolls/roll the wheel out until her/his/their gates fade into the galaxy', function (c) {
  return this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    for (let i = 0; MAP.u > 0.55 + 1e-9; i++) {
      if (i === 100) throw new Error(`a hundred notches of the wheel left the map at ${MAP.u} of the way in`);
      STORY.wheel(+1);
    }
    STORY.frames(2);
  });
});
When('{captain} tilts/tilt the map with the down arrow', function (c) {
  return this.play(() => {
    for (let i = 0; MAP.pitch < 0.9; i++) {
      if (i === 60) throw new Error(`sixty presses of the down arrow left the map tilted at ${MAP.pitch.toFixed(2)} radians`);
      STORY.press('ArrowDown');
    }
    STORY.frames(2);
  });
});

Then('the galaxy holds over a thousand gated systems for every one {captain} has visited', async function (c) {
  const r = await this.play(() => ({ total: gatedTotal(), seen: Object.keys(G.visited).length }));
  assert.ok(Number.isFinite(r.total) && r.total > 1000 * r.seen, `about ${Math.round(r.total)} gated systems, and ${r.seen} visited`);
});
Then('counting them again from scratch gives the same number', async function () {
  const r = await this.play(() => { const first = gatedTotal(); U.gatedEst = 0; return { first, again: gatedTotal() }; });
  assert.equal(r.again, r.first);
});
