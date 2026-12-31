'use strict';
// Nothing in the way, rules 17 to 24: where the names on the gate map stand, its help lines, scale, core's marker, and the
// message over it. The steps play the map as a person does (keys, a click on the canvas) and read what it drew in its last
// frame: MAP.proj (with the kind, rank, side, and box of each name), MAP.arrows, MAP.heading, MAP.core, MAP.scale
// (js/gui/map/names.js and arrows.js). The unit tests (tests/unit/gui-map-names.test.js) hold the rules; these play the stories.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Steps run inside the page, so the helpers they share are put there once, in STORY.mem.nm.
function helpers() {
  const E = 1e-6, apart = (a, b) => a.x + a.w <= b.x + E || b.x + b.w <= a.x + E || a.y + a.h <= b.y + E || b.y + b.h <= a.y + E;
  const within = (c, r) => r.x >= c.x - 0.01 && r.y >= c.y - 0.01 && r.x + r.w <= c.x + c.w + 0.01 && r.y + r.h <= c.y + c.h + 0.01;
  const SIDES = ['below', 'above', 'right', 'left'];
  // the last frame: the clear part, what was placed first, the arrows, and the names with a kind on the view
  const look = () => {
    const c = mapClear();
    return { c, fixed: [MAP.heading, MAP.core.box, MAP.scale], arrows: MAP.arrows.flatMap(a => [{ x: a.x - 10, y: a.y - 10, w: 20, h: 20 }, a.box]),
      on: MAP.proj.filter(p => p.kind && p.size && p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) };
  };
  const before = (L, p) => [...L.fixed, ...(p.kind >= 4 ? L.arrows : []), ...L.on.filter(q => q.box && q.rank < p.rank).map(q => q.box)];
  const free = (L, p, i) => { const s = mapNameSpots(p.x, p.y, p.size.w, p.size.h)[i]; return within(L.c, s) && before(L, p).every(r => apart(s, r)); };
  const forced = (L, p) => p.kind <= 3 && SIDES.every((_, i) => !free(L, p, i));
  const nm = STORY.mem.nm = { look, free, forced, SIDES, apart, sides: new Map(), crowded: [], hopped: [], kept: 0, frames: 0, gap: Infinity, lay: [] };
  // names that lie over what was placed before them, save one that is always written and has no place clear
  nm.crowd = () => {
    const L = look(), out = [];
    for (const p of L.on) if (p.box && !forced(L, p)) {
      if (!within(L.c, p.box)) out.push(`the name at (${p.x | 0}, ${p.y | 0}) leaves the clear part`);
      for (const r of before(L, p)) if (!apart(p.box, r)) out.push(`the name of kind ${p.kind} at (${p.x | 0}, ${p.y | 0}) lies over ${JSON.stringify(r)}`);
    }
    return out;
  };
  // one frame of a turn: which names changed side, and whether the side they left was clear
  nm.step = () => {
    const L = look(), now = new Map();
    nm.frames++; nm.crowded.push(...nm.crowd());
    for (const p of L.on) if (p.side) {
      now.set(p.id, p.side);
      const old = nm.sides.get(p.id);
      if (old && old !== p.side) { if (free(L, p, SIDES.indexOf(old))) nm.hopped.push(`the name at (${p.x | 0}, ${p.y | 0}) went from ${old} to ${p.side}, and ${old} was clear`); }
      else if (old) nm.kept++;
    }
    nm.sides = now;
  };
  // a letter of the map's help is 0.39 of the font's size, as in a browser, for the length of a frame
  nm.measured = fn => {
    const was = mapTextW; mapTextW = (font, text) => text.length * 0.39 * (+(/(\d+(?:\.\d+)?)px/.exec(font) || [0, 11])[1]); MAP_TW.clear(); MAP.clear = null;
    try { return fn(); } finally { mapTextW = was; MAP_TW.clear(); MAP.clear = null; }
  };
  nm.click = (x, y) => {
    const cv = document.getElementById('cv');
    cv.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0, bubbles: true }));
    window.dispatchEvent(new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0, bubbles: true }));
    STORY.frames(2);
  };
}
const play = (world, fn, ...a) => world.play(helpers).then(() => world.play(fn, ...a));

// ---------- the names ----------
Then('every name on the map is clear of the others, the heading, the core\'s marker, and the scale, save one that is always written and has no side clear', function () {
  return play(this, () => {
    STORY.frames(2); const nm = STORY.mem.nm, L = nm.look();
    return { named: L.on.filter(p => p.box).length, wrong: nm.crowd() };
  }).then(r => { assert.ok(r.named >= 3, `${r.named} names are written`); assert.deepEqual(r.wrong, []); });
});
Then('her own system\'s name is written', async function () {
  const own = await this.play(() => { const p = MAP.proj.find(q => q.id === G.sys); return p && { label: p.label, box: p.box, kind: p.kind }; });
  assert.ok(own && own.label && own.box && own.kind === 1, `her own system's name: ${JSON.stringify(own)}`);
});
// 1 degree at a time, round once about the screen's axis: 1 turns the map right and left, 2 rolls it
const turnRound = (axis) => function () {
  return play(this, axis => {
    STORY.frames(2); const nm = STORY.mem.nm; nm.sides = new Map(); nm.step();
    for (let deg = 0; deg < 360; deg++) {
      mapTurn(axis, Math.PI / 180); STORY.frames(1);
      if (axis === 2) { const c = MAP.core, h = MAP.heading; nm.gap = Math.min(nm.gap, c.y - (h.y + h.h)); nm.lay.push(nm.apart(c.box, h) && nm.apart(c.box, MAP.scale)); }
      nm.step();
    }
  }, axis);
};
When('{captain} turns/turn it right round, a degree at a time', function (c) { return turnRound(1).call(this); });
When('{captain} rolls/roll it right round, a degree at a time', function (c) { return turnRound(2).call(this); });
Then('a name changed its side of the dot only when that side was no longer clear', async function () {
  const r = await this.play(() => ({ hopped: STORY.mem.nm.hopped, kept: STORY.mem.nm.kept, frames: STORY.mem.nm.frames }));
  assert.deepEqual(r.hopped.slice(0, 5), []);
  assert.ok(r.kept > 500, `${r.kept} names were seen to stay on their sides over ${r.frames} frames`);
});
Then('at no degree did one name lie over another, unless it was always to be written', async function () {
  const r = await this.play(() => STORY.mem.nm.crowded);
  assert.deepEqual(r.slice(0, 5), []);
});
When('{captain} taps/tap a dot whose name was left out', function (c) {
  return play(this, () => {
    STORY.frames(2); const nm = STORY.mem.nm, p = nm.look().on.find(q => q.kind >= 6 && !q.box);
    if (!p) throw new Error('every name that has a kind was written: no name was left out');
    STORY.mem.left = p.id; nm.click(p.x, p.y);
    if (MAP.sel !== p.id) throw new Error('the tap did not pick the dot');
  });
});
Then('that system\'s name is written', async function () {
  const p = await this.play(() => { const q = MAP.proj.find(x => x.id === STORY.mem.left); return q && { label: q.label, box: q.box, kind: q.kind }; });
  assert.ok(p && p.label && p.box && p.kind === 3, `the name of the system tapped: ${JSON.stringify(p)}`);
});

// ---------- the help, the scale, the core's marker ----------
Then('no help line under the map\'s title is cut short', function () {
  return play(this, () => {
    const nm = STORY.mem.nm, lines = nm.measured(() => { STORY.frames(1); return MAP.help.slice(); }), room = mapClear().w - 40;
    return { lines, room };
  }).then(({ lines, room }) => {
    assert.ok(lines.length >= 2, `the help has ${lines.length} lines`);
    // the lines about the galaxy are written in the first of their forms that fits: the story's short forms at 320 px wide
    const long = [/^About [\d,.]+(?: \w+)? light-years across, and you are [\d,]+ ly from its core\.$/, /^About [\d,.]+(?: \w+)? gated systems\. You have visited \d+: one in [\d,.]+(?: \w+)?\.$/];
    const short = [/^[\d,]+ ly across\. You are [\d,]+ ly from its core\.$/, /^About [\d,.]+(?: \w+)? gated systems\. Visited: \d+\.$/];
    for (const l of lines) {
      assert.ok(!l.includes('…'), `"${l}" is cut short`); assert.ok(l.length * 13 * 0.39 <= room + 0.5, `"${l}" is wider than ${room} px`);
      if (long.some(re => re.test(l))) assert.ok(l.length * 13 * 0.39 <= room + 0.5, `"${l}" is a long form that does not fit`);
      else if (/ across|gated systems\. /.test(l)) assert.ok(short.some(re => re.test(l)), `"${l}" is not one of the story's forms`);
    }
  });
});
Then('the map\'s scale stands {int} pixels above the side panel', async function (n) {
  const r = await this.play(() => { STORY.frames(1); const c = mapClear(); return { foot: c.y + c.h, bar: MAP.scale.y + 21, scale: MAP.scale, vh: innerHeight }; });
  assert.ok(Math.abs(r.bar - (r.foot - n)) <= 0.5, `the bar is at ${r.bar}, the side panel leaves ${r.foot}, and ${n} px above it is ${r.foot - n}`);
  assert.ok(r.foot < r.vh, 'the side panel covers the foot of the window, so the scale is above it');
});
Then('the core\'s marker was never less than {int} pixels below the map\'s heading', async function (n) {
  const r = await this.play(() => ({ gap: STORY.mem.nm.gap, frames: STORY.mem.nm.frames }));
  assert.ok(r.frames >= 360 && r.gap >= n - 0.5, `the closest the marker came to the heading was ${r.gap} px`);
});
Then('its words never lay over the heading', async function () {
  const r = await this.play(() => STORY.mem.nm.lay);
  assert.ok(r.length >= 360 && r.every(Boolean), 'the core\'s marker lay over the heading or the scale at some degree');
});

// ---------- a message over the map ----------
Then('a message stands over the map, clear of its heading, its scale, and the side panel', async function () {
  const r = await this.play(() => {
    STORY.frames(2);
    const toast = document.getElementById('toast'), msg = toast.firstElementChild, c = mapClear();
    if (!msg) throw new Error('there is no message');
    const b = msg.getBoundingClientRect(), side = document.getElementById('side').getBoundingClientRect();
    return { text: msg.textContent, laid: b.width > 0, b: { x: b.left, y: b.top, w: b.width, h: b.height }, side: { x: side.left, y: side.top, w: side.width, h: side.height }, c, heading: MAP.heading, scale: MAP.scale };
  });
  assert.match(r.text, /route/i, `the message reads "${r.text}"`);
  if (!r.laid) return; // a page with no layout (the quick run): the unit tests read the style instead
  const apart = (a, b) => a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5;
  assert.ok(Math.abs(r.b.x + r.b.w / 2 - (r.c.x + r.c.w / 2)) <= 1.5, `the message is not in the middle of the clear part: ${JSON.stringify(r.b)}`);
  assert.ok(Math.abs(r.b.y + r.b.h - (r.c.y + r.c.h - 64)) <= 1.5, `its foot is not 64 px above the clear part's: ${JSON.stringify(r.b)}`);
  assert.ok(r.b.w <= r.c.w - 40 + 1, `it is wider than the clear part less 40 px: ${r.b.w}`);
  for (const [what, o] of [['heading', r.heading], ['scale', r.scale], ['side panel', r.side]]) assert.ok(apart(r.b, o), `the message lies over the ${what}: ${JSON.stringify(r.b)} and ${JSON.stringify(o)}`);
  // the same page in a window turned on its side (667 by 375), the message still up: below the heading, and clear of the side panel
  const was = this.window;
  await this.engine.resize(667, 375);
  const w = await this.play(() => {
    STORY.frames(2);
    const msg = document.getElementById('toast').firstElementChild;
    if (!msg) return null;
    const b = msg.getBoundingClientRect(), side = document.getElementById('side').getBoundingClientRect(), h = MAP.heading;
    return { b: { x: b.left, y: b.top, w: b.width, h: b.height }, side: { x: side.left, y: side.top, w: side.width, h: side.height }, foot: h.y + h.h };
  });
  await this.engine.resize(was.width, was.height);
  await this.play(() => STORY.frames(2));
  assert.ok(w, 'the message was gone in the window of 667 by 375');
  assert.ok(w.b.y >= w.foot - 0.5, `at 667 by 375 the message's top (${w.b.y}) is not below the heading's foot (${w.foot})`);
  assert.ok(apart(w.b, w.side), `at 667 by 375 the message lies over the side panel: ${JSON.stringify(w.b)} and ${JSON.stringify(w.side)}`);
});
Then('a click on the message goes through it to the map', async function () {
  const r = await this.play(() => {
    const toast = document.getElementById('toast'), msg = toast.firstElementChild, b = msg.getBoundingClientRect();
    const at = b.width > 0 && document.elementFromPoint ? document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) : null;
    return { events: getComputedStyle(toast).pointerEvents, over: at && at.id };
  });
  const css = require('fs').readFileSync(require('path').join(__dirname, '../../../style.css'), 'utf8');
  assert.match(css, /#toast\{[^}]*pointer-events:none/, 'style.css gives the message no clicks');
  if (r.over != null) assert.equal(r.events, 'none', 'the message takes no clicks');
  if (r.over != null) assert.ok(r.over !== 'toast' && !/toast/.test(r.over), `a click on the message lands on ${r.over}`);
});
