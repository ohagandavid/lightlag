'use strict';
// The gate map (M): one view at two scales. Close in it shows the gates within seven jumps;
// far out, the whole galaxy, with a captain's travels a speck in it. Tab glides from one end
// to the other; the wheel and + − stop anywhere between.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

When('{captain} opens/open the map and plots/plot a route to the neighbouring capital', function (c) {
  return this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    MAP.sel = STORY.neighbourCap(); UI.mapSide(); STORY.click('route', STORY.neighbourCap()); STORY.frames(2);
  });
});
// With "Pause on gate exit" on, the far side of the gate holds on a summary of the crossing.
When('{captain} plots/plot a route to the neighbouring capital and jumps/jump through the first gate on it', function (c) {
  return this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    MAP.sel = STORY.neighbourCap(); UI.mapSide(); STORY.click('route', STORY.neighbourCap()); STORY.press('KeyM');
    if (!G.route.length) throw new Error('no route to the neighbouring capital');
    STORY.jumpTo(G.route[0], true);
    if (UI.open !== 'transit') throw new Error(`no summary on the far side of the gate (${UI.open || 'nothing'} open)`);
  });
});
// The same, through a worn link that shakes the hull on the way.
When('{captain} plots/plot a route to the neighbouring capital and jumps/jump through the first gate on it, a rough link', function (c) {
  return this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    MAP.sel = STORY.neighbourCap(); UI.mapSide(); STORY.click('route', STORY.neighbourCap()); STORY.press('KeyM');
    if (!G.route.length) throw new Error('no route to the neighbouring capital');
    const to = G.route[0], key = linkBetween(G.sys, to).key, L = linkInfo(key);
    G.wear[key] = L.base - L.decay * Math.max(0, G.day) - 0.4;
    STORY.lineUpFor(to);
    const chance = R.chance; let i = 0; R.chance = () => i++ > 0; // no loss, then damage
    try { STORY.press('KeyJ'); } finally { R.chance = chance; }
    STORY.crossing(600, true);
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
    for (let i = 0; MAP.turned[0] > -0.15; i++) {
      if (i === 60) throw new Error(`sixty presses of the down arrow left the map tilted by ${MAP.turned[0].toFixed(2)} radians`);
      STORY.press('ArrowDown');
    }
    STORY.frames(2);
  });
});

// A full turn with the right arrow, once in the gate network view and once out at the whole
// galaxy. Between presses the step watches one frame of the map: where the core's crosshair
// was drawn, and whether the core lay in front of the captain's own system (nearer the viewer)
// or behind it.
When('{captain} opens/open the map and turns/turn it right round, close in and then far out', async function (c) {
  this.coreTurns = await this.play(() => {
    STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open');
    if (MAP.u !== 1) throw new Error(`the map opened ${MAP.u} of the way in, not close in on the gate network`);
    const draw = mapCross; let marks = [];
    mapCross = (x, y, col) => { marks.push({ x, y }); return draw(x, y, col); };
    try {
      const turns = [];
      for (const view of ['close in', 'far out']) {
        if (view === 'far out') {
          STORY.press('Tab'); STORY.framesUntil(() => MAP.goal == null, 'the map to stop gliding', 300);
          if (MAP.u !== 0) throw new Error(`Tab glided the map to ${MAP.u} of the way in, not out to the whole galaxy`);
        }
        const o = stub(G.sys), start = MAP.turned[1], steps = [], W = VW - (VW > 900 ? 360 : 0);
        while (start - MAP.turned[1] < TAU) {
          for (let i = 0; i < 6; i++) STORY.press('ArrowRight');
          marks = []; STORY.frames(1);
          steps.push({
            yaw: start - MAP.turned[1], front: proj3(-o.x, -o.y, -o.z, 1, 0, 0).d > 0,
            marks: marks.length, onMap: marks.every(m => m.x > 0 && m.x < W && m.y > 0 && m.y < VH)
          });
        }
        turns.push({ view, steps });
      }
      return turns;
    } finally { mapCross = draw; }
  });
});

Then('the galactic core keeps its orange crosshair all the way round, close in and far out', function () {
  for (const { view, steps } of this.coreTurns) {
    assert.ok(steps.length >= 12, `${view}: a full turn took only ${steps.length} looks at the map`);
    for (const s of steps) {
      const where = `${view}, turned ${s.yaw.toFixed(2)} radians with the core ${s.front ? 'in front' : 'behind'}`;
      assert.ok(s.marks > 0, `${where}: no crosshair marked the core`);
      assert.ok(s.onMap, `${where}: the crosshair was drawn off the map`);
    }
  }
});
Then('on each turn the core passes both in front of her/his/their own system and behind it', function () {
  for (const { view, steps } of this.coreTurns) {
    const front = steps.filter(s => s.front).length;
    assert.ok(front > 0 && front < steps.length, `${view}: the core lay in front for ${front} of ${steps.length} looks`);
  }
});

Then('the galaxy holds over a thousand gated systems for every one {captain} has visited', async function (c) {
  const r = await this.play(() => ({ total: gatedTotal(), seen: Object.keys(G.visited).length }));
  assert.ok(Number.isFinite(r.total) && r.total > 1000 * r.seen, `about ${Math.round(r.total)} gated systems, and ${r.seen} visited`);
});
Then('counting them again from scratch gives the same number', async function () {
  const r = await this.play(() => { const first = gatedTotal(); U.gatedEst = 0; return { first, again: gatedTotal() }; });
  assert.equal(r.again, r.first);
});
