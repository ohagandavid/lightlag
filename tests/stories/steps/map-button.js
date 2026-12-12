'use strict';
// The map's view button names the view Tab will take the captain to: "Whole Galaxy (Tab)"
// close in, "Gate Network (Tab)" far out. These steps read the button as drawn in the side
// panel and the map's heading as drawn on the canvas, after real frames of the game.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Steps run inside the page, so the helpers they share are put there once, in STORY.mem.
function helpers() {
  STORY.mem.glide = () => STORY.framesUntil(() => MAP.goal == null, 'the map to stop gliding', 300);
  STORY.mem.openMap = () => { STORY.press('KeyM'); if (G.mode !== 'map') throw new Error('the map did not open'); STORY.frames(1); };
  STORY.mem.closeMap = () => { STORY.press('KeyM'); if (G.mode === 'map') throw new Error('the map did not close'); };
}
const play = (world, fn) => world.play(helpers).then(() => world.play(fn));

When('{captain} opens/open the map', function (c) { return play(this, () => STORY.mem.openMap()); });
When('{captain} opens/open the map again', function (c) { return play(this, () => STORY.mem.openMap()); });
When('{captain} glides/glide out to the whole galaxy with Tab', function (c) {
  return play(this, () => { STORY.press('Tab'); STORY.mem.glide(); if (MAP.u !== 0) throw new Error(`the map stopped ${MAP.u} of the way in`); STORY.frames(1); });
});
When('{captain} glides/glide back in with the button', function (c) {
  return play(this, () => { STORY.click('mapview'); STORY.mem.glide(); if (MAP.u !== 1) throw new Error(`the map stopped ${MAP.u} of the way in`); STORY.frames(1); });
});
When('{captain} presses/press Tab twice, two frames apart', function (c) {
  return play(this, () => { STORY.press('Tab'); STORY.frames(2); STORY.press('Tab'); });
});
Then('the map glides back in to the Gate Network', async function () {
  const u = await play(this, () => { STORY.mem.glide(); STORY.frames(1); return MAP.u; });
  assert.equal(u, 1, `the second Tab did not turn the glide back: the map stopped ${u} of the way in`);
});
When('{captain} opens/open the map and rolls/roll the wheel out past halfway', function (c) {
  return play(this, () => {
    STORY.mem.openMap();
    for (let i = 0; MAP.u >= 0.5; i++) { if (i === 100) throw new Error(`a hundred notches left the map at ${MAP.u}`); STORY.wheel(+1); }
    STORY.frames(1);
  });
});
When('{captain} rolls/roll the wheel back in to the Gate Network', function (c) {
  return play(this, () => {
    for (let i = 0; MAP.u < 1; i++) { if (i === 100) throw new Error(`a hundred notches left the map at ${MAP.u}`); STORY.wheel(-1); }
    STORY.frames(1);
  });
});
When('{captain} presses/press Tab and, halfway out, rolls/roll the wheel one notch', function (c) {
  return play(this, () => {
    STORY.press('Tab'); STORY.framesUntil(() => MAP.u < 0.55, 'the map to glide halfway out', 300);
    STORY.wheel(+1); STORY.frames(1);
  });
});
When('{captain} opens/open the map, presses/press Tab and closes/close the map before the glide ends', function (c) {
  return play(this, () => { STORY.mem.openMap(); STORY.press('Tab'); STORY.frames(3); if (MAP.goal == null) throw new Error('the glide had already ended'); STORY.mem.closeMap(); });
});
When('{captain} closes/close the map, loads/load the last save from the menu and opens/open the map again', function (c) {
  return play(this, () => {
    STORY.mem.closeMap(); STORY.press('Escape'); STORY.click('loadgame');
    if (UI.open) throw new Error(`the ${UI.open} panel stayed open after loading`);
    STORY.mem.openMap();
  });
});

// The heading the map draws in its top-left corner, caught on one frame.
Then('the map\'s heading reads {string}', async function (want) {
  const got = await this.play(() => {
    const draw = mapTitle; let head = null;
    mapTitle = (a, b, cc) => { head = a; return draw(a, b, cc); };
    try { STORY.frames(1); } finally { mapTitle = draw; }
    return head;
  });
  assert.equal(got, want);
});
const button = world => world.play(() => {
  const b = document.querySelector('#side [data-a="mapview"]');
  return { text: b ? b.textContent.trim() : null, u: MAP.u, goal: MAP.goal };
});
Then('the view button reads {string}', async function (want) {
  const b = await button(this);
  assert.equal(b.text, want, `the map is ${b.u} of the way in${b.goal != null ? `, gliding to ${b.goal}` : ''}`);
});
// The other view from where the map is heading: gliding, the glide's end; stopped, the side of halfway it is on.
const other = b => (b.goal != null ? b.goal : b.u > 0.5 ? 1 : 0) === 1 ? 'Whole Galaxy (Tab)' : 'Gate Network (Tab)';
Then('the view button names the other view from where the map stopped', async function () {
  const b = await button(this);
  assert.equal(b.goal, null, 'the wheel did not stop the glide');
  assert.equal(b.text, other(b), `the map stopped ${b.u} of the way in`);
});
Then('the view button names the view Tab will take her/him/them to', async function () {
  const b = await button(this);
  assert.equal(b.text, other(b), `the map is ${b.u} of the way in${b.goal != null ? `, gliding to ${b.goal}` : ''}`);
  const after = await this.play(() => { STORY.press('Tab'); STORY.framesUntil(() => MAP.goal == null, 'the map to stop gliding', 300); return MAP.u; });
  assert.equal(after, b.text.startsWith('Whole Galaxy') ? 0 : 1, `"${b.text}" but Tab took the map to ${after}`);
});
