'use strict';
// A way back, rules 3 to 10 and 12 of tests/stories/a-way-back.feature: what the gate map shows and lets her pick
// when she is far from home, and the Encyclopedia's box (js/gui, so the whole page is loaded). Rules 1, 2, and 11, of
// the ships, are in way-back.test.js. Each test is titled with its rule as the story states it.
//
// What these tests ask of the GUI (names agreed with the coder; the words and numbers are the story's):
//   mapClear()      the part of the map the side panel leaves clear: { x, y, w, h }
//   MAP.proj        what the mouse and the D-pad pick from, { id, x, y, label }: the systems within 7 jumps and the
//                   visited systems on the view; label is the line drawn beside the dot ("Issen · Home · 75 ly away"),
//                   or '' when no name is drawn; box { x, y, w, h } is the name as drawn, centred at (x, y + 18), 11px
//                   bold, on any of the 4 sides of its dot (rule 17 of nothing-in-the-way, gui-map-names.test.js): the dot of a way back with a label has one
//   MAP.arrows      the arrows drawn in the last frame, { id, text, x, y, box: { x, y, w, h }, marks }: x and y the
//                   arrow's mark, box its label
//   MAP.core        the galactic core's marker as drawn in the last frame, { x, y, box: { x, y, w, h } }
//   MAP.heading     the map's heading as drawn, { x, y, w, h }
//   MAP.scale       the map's scale ("10 light-years" and its bar) as drawn, { x, y, w, h }
//   mapPick(mx, my) the system id a click there picks, the arrow's included, or null
//   the D-pad, the mouse, the wheel, the side panel's buttons, and the box are played as a person plays them
// An arrow's mark is taken as 20 pixels across, centred on its x and y.
// Every page is given real-looking text widths (realText): jsdom measures every string as 50 px, so every label would be 62.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { load, ROOT } = require('../harness');

const PAD_UP = 12, PAD_DOWN = 13, PAD_LEFT = 14, PAD_RIGHT = 15;
const DIRS = { up: [PAD_UP, 0, -1], down: [PAD_DOWN, 0, 1], left: [PAD_LEFT, -1, 0], right: [PAD_RIGHT, 1, 0] };
// a desktop, a narrow window (a column on the right), a phone (a sheet over the bottom), the smallest phone, a phone on its side
// (the sheet leaves 198 px), a wide phone on its side (a column), and a phone on its side of 667 by 375
const SIZES = [[1600, 900], [850, 700], [390, 780], [320, 568], [740, 360], [844, 390], [667, 375]];

// ---------- the page and the trip ----------
// The panel's size is what style.css says: a column of this width, and below this window width a sheet of this share.
const CSS = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
const COLUMN = +CSS.match(/#side\{[^}]*?\bwidth:(\d+)px/)[1];
const [, SHEET_AT, SHEET] = CSS.match(/@media\(max-width:(\d+)px\)\{[^\n]*#side\{[^}]*height:(\d+)%/).map(Number);
const expectClear = (w, h) => w <= SHEET_AT ? { x: 0, y: 0, w, h: h * (1 - SHEET / 100) } : { x: 0, y: 0, w: w - COLUMN, h };

// In the game: helpers for the trip.
const KIT = `var T = {
  sys: name => [...bfs(G.sys, 16, 3000).keys()].find(i => sysName(stub(i)) === name),
  // jumps by hyperdrive from where she is to system sid, the galley full and the crew paid
  jump(sid) {
    G.p.cargo = { food: 9000 }; G.p.credits = 1e6; G.p.morale = 90;
    const a = stub(G.sys), b = stub(sid); P.a = Math.atan2(b.y - a.y, b.x - a.x); G.hyper = sid;
    if (!startHyper()) throw new Error('the hyperdrive did not start');
    for (let n = 0; F.spool && n < 2000; n++) spoolTick(1 / 60);
    finishTransit(); F.ents = []; F.msgs = []; G.hyper = null;
  },
  // the system within 7 jumps whose way from her own system lies nearest the way to the point pt, other than those named
  parallel(pt, not) {
    const o = stub(G.sys), v = [pt.x - o.x, pt.y - o.y, pt.z - o.z], n = Math.hypot(...v); let best = null, ba = Infinity;
    for (const id of region(G.sys, 7, 450)) {
      if (id === G.sys || not.includes(id)) continue;
      const s = stub(id), w = [s.x - o.x, s.y - o.y, s.z - o.z], c = (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) / (n * Math.hypot(...w));
      if (-c < ba) { ba = -c; best = id; }
    }
    return best;
  },
  // the id of the system within 7 jumps farthest from her own, but those named
  farthest(not) { return region(G.sys, 7, 450).filter(id => !not.includes(id)).sort((a, b) => dist3(stub(G.sys), stub(b)) - dist3(stub(G.sys), stub(a)))[0]; }
};`;

// jsdom's measureText gives 50 for every string. A browser gives about 0.53 of the font's size in px for each character, so
// the page is given that: after loading, its mapTextW is replaced by one that goes by the text's length and its font's size.
const realText = g => g.run(`mapTextW = (font, text) => { const m = /(\\d+(?:\\.\\d+)?)px/.exec(typeof font === 'string' ? font : ''); return text.length * 0.53 * (m ? +m[1] : 11); }; null`);
// (The canvas stand-in gives back no font that was set, so a font that is not a string is taken as the 11 px of the names.)
// The name of her own system, made long (29 characters, about 170 px drawn at 11px) so that its box can be told from a short one.
const LONG_NAME = 'Alpha Centauri Primus Station';

// A new captain in a warship, 2 hyperdrive jumps out (Talgolgol, then Vorak, in galaxy 21; two systems 7 jumps
// apart, in another), the map open. opts: width, height, seed, hops (1 jump straight to the far system, or 2), skiff,
// long (her own system has a long name), fresh (a page of its own, which the test may change as it likes).
// Loading a page and making its jumps is the dear part of a test, so the pages are kept: 1 for each seed and number of
// hops, and each call sets the page back as a new captain's map (no target, nothing else picked, the gate network, her
// own system's name, no layout) and sizes the window as asked, as the game hears of a window being resized.
const RIGS = new Map();
function build(seed, hops, width, height) {
  const g = load({ width, height }); realText(g);
  g.run(`startNew(${seed}); UI.close(); ACT.undock(); runCheat('warship'); G.p.hands = 0; ${KIT}`);
  const r = g.play((seed, hops) => {
    const home = G.sys, out = { home, homeName: sysName(stub(home)) };
    let to;
    if (seed === 21) to = [T.sys('Talgolgol'), T.sys('Vorak')];
    else {
      const far = (from, not) => [...bfs(from, 7, 3000)].filter(([id, h]) => h === 7 && !not.includes(id)).sort((a, b) => dist3(stub(from), stub(b[0])) - dist3(stub(from), stub(a[0])))[0][0];
      const a = far(home, [home]); to = [a, far(a, [home, a])];
    }
    if (hops === 1) to = [to[1]];
    for (const id of to) T.jump(id);
    out.at = G.sys; out.jumpedFrom = to.length > 1 ? to[0] : home; out.via = to; out.atName = sysName(stub(G.sys));
    return out;
  }, seed, hops);
  Object.assign(g, r);
  return g;
}
function trip(opts = {}) {
  const { width = 1600, height = 900, seed = 21, hops = 2 } = opts, k = `${seed}/${hops}`;
  let g = opts.fresh ? null : RIGS.get(k);
  if (!g) { g = build(seed, hops, width, height); if (!opts.fresh) RIGS.set(k, g); }
  g.play((w, h, name) => {
    delete $side.offsetWidth; delete $side.getBoundingClientRect;
    stub(G.sys).name = name; G.hyper = null; MAP.zoom = 1; MAP.goal = null; mapHome();
    innerWidth = w; innerHeight = h; dispatchEvent(new Event('resize')); MAP.clear = null;
    UI.mapOpen(G.sys);
  }, width, height, opts.long ? LONG_NAME : g.atName);
  g.size = [width, height];
  if (opts.skiff) g.run("G.p.hull = 'skiff'; fitHull('skiff'); syncP()");
  g.frames(3);
  assert.equal(g.run('G.mode'), 'map', 'the map is open');
  return g;
}
const key = (g, code) => g.play(code => {
  const make = type => new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true });
  (document.activeElement || document.body).dispatchEvent(make('keydown')); (document.activeElement || document.body).dispatchEvent(make('keyup'));
}, code);
// n notches of the wheel: out for a positive n, in for a negative one
const wheel = (g, notches) => { for (let i = 0; i < Math.abs(notches); i++) g.play(d => { cv.dispatchEvent(new WheelEvent('wheel', { deltaY: d, bubbles: true, cancelable: true })); }, notches > 0 ? 100 : -100); g.frames(2); };
const zoomIn = g => { g.run('mapZoomBy(60, 0.05)'); g.frames(2); };
// A click, as the mouse makes it: the press on the canvas, the release on the window.
const click = (g, x, y) => { g.play((x, y) => {
  cv.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0, bubbles: true }));
  window.dispatchEvent(new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0, bubbles: true }));
}, x, y); g.frames(2); return g.run('MAP.sel'); };
// A stand-in gamepad, noticed by the game before anything is pressed.
function gamepad(g) {
  g.run(`window.__pad = { id: 'pad', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.__pad], configurable: true });`);
  g.frames(3);
}
const padTap = (g, dir) => { for (const v of [1, 0]) { g.play((i, v) => { window.__pad.buttons[i] = { pressed: !!v, value: v }; }, DIRS[dir][0], v); g.frames(1); } return g.run('MAP.sel'); };
const pick = (g, id) => { g.play(id => { MAP.sel = id; UI.mapSide(); }, id); g.frames(2); };
// The map as drawn: its clear part, what it picks from, its arrows, the core's marker, and the heading.
function look(g) {
  const s = g.play(() => { if (!Array.isArray(MAP.arrows)) throw new Error('the map keeps its arrows in MAP.arrows'); return { clear: mapClear(), proj: MAP.proj.map(p => ({ id: p.id, x: p.x, y: p.y, label: p.label, box: p.box })), arrows: MAP.arrows.map(a => ({ id: a.id, text: a.text, x: a.x, y: a.y, box: a.box })), core: MAP.core, heading: MAP.heading, scale: MAP.scale, sel: MAP.sel, own: G.sys }; });
  assert.ok(s.core && s.core.box, 'the map keeps the core\'s marker in MAP.core'); assert.ok(s.heading, 'the map keeps its heading in MAP.heading');
  s.inClear = (x, y, e = 0) => x >= s.clear.x - e && x <= s.clear.x + s.clear.w + e && y >= s.clear.y - e && y <= s.clear.y + s.clear.h + e;
  s.onView = id => { const p = s.proj.find(p => p.id === id); return !!p && s.inClear(p.x, p.y); };
  s.arrowOf = id => s.arrows.filter(a => a.id === id);
  return s;
}
const rect = (x, y, w, h) => ({ x, y, w, h });
const apart = (a, b) => !(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
const mark = a => rect(a.x - 10, a.y - 10, 20, 20);
const ly = (g, a, b) => g.play((a, b) => Math.round(dist3(stub(a), stub(b))), a, b);
const nameOf = (g, id) => g.play(id => sysName(stub(id)), id);
// How far a point lies inside the clear part from its nearest edge.
const fromEdge = (c, x, y) => Math.min(x - c.x, c.x + c.w - x, y - c.y, c.y + c.h - y);
// Whether a rectangle lies wholly in the clear part.
const within = (c, r) => r.x >= c.x - 1 && r.y >= c.y - 1 && r.x + r.w <= c.x + c.w + 1 && r.y + r.h <= c.y + c.h + 1;

test('On the gate network, at any zoom, a system is on the view when its dot lies in the part of the map the side panel leaves clear, her own system stands at the middle of that part, and only a system off the view has an arrow, at the view\'s edge', () => {
  const seen = { on: 0, off: 0 };
  for (const [w, h] of SIZES) {
    const g = trip({ width: w, height: h });
    const ways = [g.home, g.jumpedFrom];
    for (const [how, set] of [['the gate network', () => { }], ['rolled out 2 notches', () => wheel(g, 2)], ['rolled out 3 notches', () => wheel(g, 1)], ['zoomed right in', () => { wheel(g, -6); zoomIn(g); }]]) {
      set(); g.frames(2);
      const at = `${w} by ${h}, ${how}`, s = look(g), c = s.clear, want = expectClear(w, h);
      for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(c[k] - want[k]) <= 1, `${at}: the clear part is ${JSON.stringify(want)} (the panel's size in style.css), not ${JSON.stringify(c)}`);
      const me = s.proj.find(p => p.id === g.at);
      assert.ok(me, `${at}: her own system can be picked`);
      assert.ok(Math.abs(me.x - (c.x + c.w / 2)) <= 1 && Math.abs(me.y - (c.y + c.h / 2)) <= 1, `${at}: her own system is at (${me.x}, ${me.y}), not the middle of the clear part (${c.x + c.w / 2}, ${c.y + c.h / 2})`);
      for (const id of ways) {
        const on = s.onView(id); seen[on ? 'on' : 'off']++;
        assert.equal(s.arrowOf(id).length, on ? 0 : 1, `${at}: ${nameOf(g, id)} is ${on ? 'on' : 'off'} the view, so it has ${on ? 'no arrow' : '1 arrow'}`);
      }
      for (const a of s.arrows) {
        assert.equal(s.onView(a.id), false, `${at}: the arrow "${a.text}" points to a system on the view`);
        assert.ok(s.inClear(a.x, a.y, 1) && fromEdge(c, a.x, a.y) <= 60, `${at}: the arrow "${a.text}" stands at (${a.x}, ${a.y}), not at the edge of the clear part`);
        assert.ok(within(c, a.box), `${at}: the label of "${a.text}" lies wholly in the clear part: ${JSON.stringify(a.box)} in ${JSON.stringify(c)}`);
        assert.ok(within(c, mark(a)), `${at}: the mark of "${a.text}" lies wholly in the clear part: ${JSON.stringify(mark(a))} in ${JSON.stringify(c)}`);
      }
    }
  }
  assert.ok(seen.on > 0 && seen.off > 0, `a way back was seen on the view ${seen.on} times and off it ${seen.off} times`);
  // the longest label (home is home, jumped from, and the target, after 1 jump) is too wide for 1 line of a phone's view: it is
  // written on 2 lines, within the view, with the whole text kept in the arrow's "text"
  for (const w of [320, 360, 390]) {
    const g = trip({ width: w, height: 700, hops: 1 });
    g.play(h => { G.hyper = h; UI.mapSide(); }, g.home); g.frames(2);
    const s = look(g), c = s.clear, arrows = s.arrowOf(g.home), at = `${w} px wide`;
    assert.equal(arrows.length, 1, `${at}: home has 1 arrow`);
    const a = arrows[0], text = `Home, jumped from, hyperdrive target · ${g.homeName} · ${ly(g, g.at, g.home)} ly away`;
    assert.equal(a.text, text, `${at}: the arrow's text is the one string, whole`);
    const wide = g.run(`mapTextW('700 12px sans-serif', ${JSON.stringify(text)})`) + 12;
    assert.ok(wide > c.w, `${at}: the label is ${wide} px on 1 line, too wide for a view of ${c.w}`);
    assert.ok(within(c, a.box) && within(c, mark(a)), `${at}: the label ${JSON.stringify(a.box)} and the mark ${JSON.stringify(mark(a))} lie wholly in the view ${JSON.stringify(c)}`);
    assert.ok(a.box.h > 18, `${at}: the label is written on 2 lines: its box is ${a.box.h} px high, as one of 1 line is 18`);
  }
  // the clear part follows the panel's real place when the page has a layout, and is read once for a window's size
  for (const [w, h, side, want, how] of [
    [1600, 900, { left: 1300, top: 0, width: 300, height: 900 }, { x: 0, y: 0, w: 1300, h: 900 }, 'a column of 300, not 360'],
    [390, 780, { left: 0, top: 420, width: 390, height: 360 }, { x: 0, y: 0, w: 390, h: 420 }, 'a sheet from 420, not 429']]) {
    const g = trip({ width: w, height: h });
    const r = g.play(side => {
      let reads = 0;
      Object.defineProperty($side, 'offsetWidth', { get() { reads++; return side.width; }, configurable: true });
      $side.getBoundingClientRect = () => { reads++; return { left: side.left, top: side.top, width: side.width, height: side.height, right: side.left + side.width, bottom: side.top + side.height, x: side.left, y: side.top }; };
      $side.classList.remove('hide'); MAP.clear = null; reads = 0;
      const first = mapClear(), readFirst = reads; reads = 0;
      const second = mapClear(), readSecond = reads;
      return { first, second, readFirst, readSecond };
    }, side);
    g.frames(2);
    const me = g.play(() => { const p = MAP.proj.find(p => p.id === G.sys); return p && { x: p.x, y: p.y }; });
    for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(r.first[k] - want[k]) <= 1, `${how}: the clear part is ${JSON.stringify(want)}, not ${JSON.stringify(r.first)}`);
    assert.ok(r.readFirst > 0, `${how}: the first call reads the panel's place`);
    assert.deepEqual(r.second, r.first, `${how}: a second call for the same size gives the same`);
    assert.equal(r.readSecond, 0, `${how}: a second call for the same window size does not read the page again (${r.readSecond} reads)`);
    assert.ok(me && Math.abs(me.x - (want.x + want.w / 2)) <= 1 && Math.abs(me.y - (want.y + want.h / 2)) <= 1, `${how}: her own system stands at the middle of the panel's clear part, not at (${me && me.x}, ${me && me.y})`);
  }
});

test('A click or the D-pad picks every system she has visited that is on the view, however many jumps away, as well as the systems within 7 jumps', () => {
  const g = trip();
  wheel(g, 2);
  let s = look(g);
  assert.ok(s.onView(g.home), 'rolled out 2 notches, home is on the view');
  assert.equal(g.run(`hops(G.sys, '${g.home}')`) > 7, true, 'and more than 7 jumps away');
  assert.equal(s.arrowOf(g.home).length, 0);
  // a click on the visited system's dot, and on a system within 7 jumps that she has not visited
  const near = s.proj.filter(p => p.id !== g.home && s.inClear(p.x, p.y) && p.id !== g.at && g.run(`G.visited['${p.id}'] == null && hops(G.sys, '${p.id}') <= 7`) &&
    s.proj.every(q => q === p || Math.hypot(q.x - p.x, q.y - p.y) > 20) && s.arrows.every(a => apart(rect(p.x - 8, p.y - 8, 16, 16), a.box) && apart(rect(p.x - 8, p.y - 8, 16, 16), mark(a))))[0];
  assert.ok(near, 'a system within 7 jumps stands clear of the rest');
  const home = s.proj.find(p => p.id === g.home);
  assert.equal(click(g, home.x, home.y), g.home, 'a click on the dot of the visited system picks it');
  pick(g, g.at);
  assert.equal(click(g, near.x, near.y), near.id, 'a click on a system within 7 jumps picks it');
  // the D-pad reaches the visited system from her own, by presses of its 4 directions
  gamepad(g); g.play(() => { UI.mapOpen(G.sys); }); g.frames(2);
  const seen = new Set([g.at]), todo = [g.at]; let presses = 0, found = false;
  while (todo.length && !found && presses < 1500) {
    const from = todo.shift();
    for (const d of Object.keys(DIRS)) {
      pick(g, from); const to = padTap(g, d); presses++;
      if (to != null && !seen.has(to)) { seen.add(to); todo.push(to); if (to === g.home) { found = true; break; } }
    }
  }
  assert.equal(found, true, `the D-pad reaches ${g.homeName} from her own system (${seen.size} systems reached in ${presses} presses)`);
});

test('A visited system picked beyond 7 jumps has the side panel of any other, and with a hyperdrive 1 of its buttons is "Set hyperdrive target"', () => {
  const g = trip();
  wheel(g, 2);
  const s = look(g), home = s.proj.find(p => p.id === g.home);
  assert.ok(home && s.inClear(home.x, home.y), 'home is on the view');
  const panel = () => g.play(() => ({
    name: document.querySelector('#side h2').textContent.trim(), buttons: [...document.querySelectorAll('#side .mapbtns button')].map(b => b.textContent.trim()),
    facts: [...document.querySelectorAll('#side dl dt')].map(d => d.textContent.trim()), hops: [...document.querySelectorAll('#side dl dt')].find(d => d.textContent === 'Jumps from here').nextElementSibling.textContent.trim()
  }));
  const was = g.run('MAP.sel');
  assert.equal(click(g, home.x, home.y), g.home, 'a click on its dot picks it');
  const far = panel();
  const other = s.proj.find(p => p.id !== g.home && p.id !== g.at && s.inClear(p.x, p.y) && g.run(`G.visited['${p.id}'] != null`) === false && s.proj.every(q => q === p || Math.hypot(q.x - p.x, q.y - p.y) > 20) && s.arrows.every(a => apart(rect(p.x - 8, p.y - 8, 16, 16), a.box)));
  assert.ok(other, 'a system within 7 jumps to compare it with'); assert.notEqual(was, g.home);
  assert.equal(click(g, other.x, other.y), other.id);
  const near = panel();
  assert.equal(far.name, g.homeName, 'the panel is about the system picked');
  assert.equal(Number(far.hops) > 7, true, `13 jumps away: ${far.hops}`);
  assert.deepEqual(far.buttons, ['Plot route here', 'Add to route', 'Set hyperdrive target'], 'its buttons');
  assert.deepEqual(far.buttons, near.buttons, 'the same as those of a system within 7 jumps');
  assert.ok(near.facts.length > 3);
  // what the captain has seen of a system (Visited, Status) is shown only of one she has visited or knows near: the same as today
  const seen = f => f !== 'Visited' && f !== 'Status';
  assert.deepEqual(far.facts.filter(seen), near.facts.filter(seen), 'and the same facts');
  assert.ok(far.facts.includes('Visited'), 'she has visited it');
  assert.equal(click(g, home.x, home.y), g.home);
  g.play(() => [...document.querySelectorAll('#side .mapbtns button')].find(b => b.textContent.trim() === 'Set hyperdrive target').click());
  assert.equal(g.run('G.hyper'), g.home, 'the button sets it as her hyperdrive target');
  assert.deepEqual(panel().buttons, ['Plot route here', 'Add to route', 'Hyperdrive target'], 'and then shows it');
});

test('A way back on the view is marked "Home" or "Jumped from" beside its name, with its distance when it is more than 7 jumps away, and one off the view has 1 arrow with its mark, its name, and its distance in whole light-years', () => {
  // 2 jumps out: home is off the view, with 1 arrow; the system she jumped from is on it, marked
  const g = trip();
  let s = look(g);
  assert.equal(s.onView(g.home), false, 'home is off the view');
  assert.deepEqual(s.arrowOf(g.home).map(a => a.text), [`Home · ${g.homeName} · ${ly(g, g.at, g.home)} ly away`], 'home has 1 arrow, with its mark, its name, and its distance in whole light-years');
  const jn = nameOf(g, g.jumpedFrom), jumps = g.run(`hops(G.sys, '${g.jumpedFrom}')`);
  assert.ok(s.onView(g.jumpedFrom), `${jn} is on the view`);
  assert.equal(s.proj.find(p => p.id === g.jumpedFrom).label, jumps > 7 ? `${jn} · Jumped from · ${ly(g, g.at, g.jumpedFrom)} ly away` : `${jn} · Jumped from`, `${jn}, ${jumps} jumps away, is marked beside its name`);
  assert.equal(s.arrowOf(g.jumpedFrom).length, 0);
  // rolled out, home is on the view: its dot reads its mark and its distance, and it has no arrow
  wheel(g, 2); s = look(g);
  assert.ok(s.onView(g.home)); assert.equal(s.arrowOf(g.home).length, 0);
  assert.equal(s.proj.find(p => p.id === g.home).label, `${g.homeName} · Home · ${ly(g, g.at, g.home)} ly away`, 'a way back on the view more than 7 jumps away');
  // rolled in, the system she jumped from is off the view and has the arrow
  zoomIn(g); zoomIn(g); s = look(g); // the first brings the map back to the gate network, the second closer
  assert.equal(s.onView(g.jumpedFrom), false);
  assert.deepEqual(s.arrowOf(g.jumpedFrom).map(a => a.text), [`Jumped from · ${jn} · ${ly(g, g.at, g.jumpedFrom)} ly away`]);
  // a way back that is both: 1 mark and 1 arrow
  const one = trip({ hops: 1 }); s = look(one);
  assert.deepEqual(s.arrowOf(one.home).map(a => a.text), [`Home, jumped from · ${one.homeName} · ${ly(one, one.at, one.home)} ly away`]);
  // at 7 jumps the distance is not given, at 8 it is: the system she jumped from, 7 and 8 jumps from where she is
  for (const hopsAway of [7, 8]) {
    const c = load({ width: 1600, height: 900 }); realText(c);
    c.run(`startNew(21); UI.close(); ACT.undock(); runCheat('warship'); G.p.hands = 0; ${KIT}`);
    const r = c.play(want => {
      const home = G.sys, out = {};
      const pairs = [];
      for (const j of region(home, 3, 400)) for (const [x, h] of bfs(j, 9, 3000)) if (h === want && x !== home && j !== home && dist3(stub(j), stub(x)) < 20) pairs.push([dist3(stub(j), stub(x)), j, x]);
      pairs.sort((a, b) => a[0] - b[0]);
      for (const [, j, x] of pairs.slice(0, 12)) { out.tried = (out.tried || 0) + 1; T.jump(j); T.jump(x); if (hops(x, j) === want) { out.j = j; out.x = x; out.name = sysName(stub(j)); out.ly = Math.round(dist3(stub(j), stub(x))); return out; } }
      return out;
    }, hopsAway);
    assert.ok(r.j, `a pair of systems ${hopsAway} jumps apart (${r.tried || 0} tried)`);
    key(c, 'KeyM'); c.frames(3);
    const t = look(c), label = (t.proj.find(p => p.id === r.j) || {}).label;
    assert.ok(t.onView(r.j), `the system she jumped from, ${hopsAway} jumps away, is on the view`);
    assert.equal(label, hopsAway > 7 ? `${r.name} · Jumped from · ${r.ly} ly away` : `${r.name} · Jumped from`, `${hopsAway} jumps away`);
    c.window.close();
  }
});

test('With a hyperdrive her target has an arrow when it is off the view, and so has the system picked; a system that is several of home, jumped from, and hyperdrive target has 1 arrow that says each, and one that is only picked says "Picked"', () => {
  const g = trip({ fresh: true }); zoomIn(g);
  const own = g.at;
  const [far, second] = g.play(() => { const far = T.farthest([G.sys]); return [far, T.farthest([G.sys, far])]; });
  const said = (id, what) => `${what} · ${nameOf(g, id)} · ${ly(g, own, id)} ly away`;
  const arrows = id => look(g).arrowOf(id).map(a => a.text);
  const set = (hyper, sel) => { g.play((h, s) => { G.hyper = h; MAP.sel = s; UI.mapSide(); }, hyper, sel); g.frames(2); };
  assert.equal(look(g).onView(far), false, 'the farthest system within 7 jumps is off the view, zoomed right in');
  set(null, own);
  assert.deepEqual(look(g).arrows.map(a => a.text).sort(), [said(g.home, 'Home'), said(g.jumpedFrom, 'Jumped from')].sort(), 'with no target and nothing picked: the 2 ways back');
  set(far, own); assert.deepEqual(arrows(far), [said(far, 'Hyperdrive target')], 'her target has an arrow');
  set(null, far); assert.deepEqual(arrows(far), [said(far, 'Picked')], 'so has the system picked, and one that is only picked says "Picked"');
  set(far, far); assert.deepEqual(arrows(far), [said(far, 'Hyperdrive target')], 'picked and the target: 1 arrow, which does not say "Picked"');
  set(second, far); assert.deepEqual([arrows(far), arrows(second)], [[said(far, 'Picked')], [said(second, 'Hyperdrive target')]], 'the target and another system picked: 2 arrows');
  set(g.home, own); assert.deepEqual(arrows(g.home), [said(g.home, 'Home, hyperdrive target')], 'home and the target');
  set(g.jumpedFrom, own); assert.deepEqual(arrows(g.jumpedFrom), [said(g.jumpedFrom, 'Jumped from, hyperdrive target')], 'jumped from and the target');
  set(null, g.home); assert.deepEqual(arrows(g.home), [said(g.home, 'Home')], 'home picked: it says Home, not Picked');
  assert.equal(look(g).arrows.filter(a => a.id === g.home).length, 1);
  // on the view, the target has no arrow
  g.run('MAP.zoom = 1; MAP.u = 1'); g.frames(2);
  const s = look(g), onView = s.proj.find(p => p.id !== own && s.inClear(p.x, p.y) && p.id !== g.home && p.id !== g.jumpedFrom);
  assert.ok(onView, 'a system on the view');
  set(onView.id, own); assert.deepEqual(arrows(onView.id), [], 'a target on the view has no arrow');
  // with no hyperdrive her target has none
  zoomIn(g); set(far, own); assert.equal(arrows(far).length, 1);
  g.run("G.p.hull = 'skiff'; fitHull('skiff'); syncP()"); g.frames(2);
  assert.equal(g.run('G.hyper'), far, 'the target stands');
  assert.deepEqual(arrows(far), [], 'but a ship with no hyperdrive has no arrow for it');
  // 1 jump straight from home: home, jumped from, and the target are 1 system
  const one = trip({ hops: 1 });
  one.play(h => { G.hyper = h; }, one.home); one.frames(2);
  assert.deepEqual(look(one).arrowOf(one.home).map(a => a.text), [`Home, jumped from, hyperdrive target · ${one.homeName} · ${ly(one, one.at, one.home)} ly away`]);
});

test('No arrow or its label overlaps another arrow, the marked name of a way back on the view, her own system\'s name, the map\'s scale, the galactic core\'s marker, or the map\'s heading (the names and the scale give way in a small view, less than 360 px wide or 250 px high): one that would is moved along the edge until it is clear, in the order home, jumped from, hyperdrive target, picked', () => {
  let arrows = 0, crowded = 0, near = 0;
  const check = (g, at) => {
    const s = look(g), c = s.clear;
    // the marked name of each way back on the view: drawn in a box about its label, at least 40 px wide
    // A view less than 360 px wide or 250 px high may have no place clear of these names (her own and the marked ones) and the
    // scale: there only the heading, the core's marker, and the other arrows are kept clear of.
    const roomy = c.w >= 360 && c.h >= 250;
    const names = [g.home, g.jumpedFrom].filter((id, i, all) => all.indexOf(id) === i && s.onView(id)).map(id => s.proj.find(p => p.id === id)).filter(p => p.label);
    for (const p of names) {
      assert.ok(p.box && p.box.w >= 40, `${at}: the marked name of ${nameOf(g, p.id)} has a box at least 40 px wide: ${JSON.stringify(p.box)}`);
      // rule 17 of nothing-in-the-way: the name may stand on any of the 4 sides of its dot, touching it (2 to 16 px away)
      const gap = Math.hypot(Math.max(p.box.x - p.x, 0, p.x - (p.box.x + p.box.w)), Math.max(p.box.y - p.y, 0, p.y - (p.box.y + p.box.h)));
      assert.ok(gap >= 2 && gap <= 16, `${at}: the box of the name of ${nameOf(g, p.id)} stands beside its dot (${p.x}, ${p.y}), ${gap.toFixed(1)} px from it: ${JSON.stringify(p.box)}`);
      if (roomy) for (const a of s.arrows) for (const r of [mark(a), a.box]) assert.ok(apart(r, p.box), `${at}: the arrow "${a.text}" overlaps the marked name of ${nameOf(g, p.id)}: ${JSON.stringify(r)} and ${JSON.stringify(p.box)}`);
    }
    // her own system's name as drawn (long: 29 characters), at the middle of the view
    const me = s.proj.find(p => p.id === s.own);
    if (roomy) {
      assert.ok(me && me.box && me.box.w > 120, `${at}: her own system's drawn name has a box, about 170 px wide for its 29 characters: ${JSON.stringify(me && me.box)}`);
      for (const a of s.arrows) for (const r of [mark(a), a.box]) assert.ok(apart(r, me.box), `${at}: the arrow "${a.text}" overlaps her own system's name: ${JSON.stringify(r)} and ${JSON.stringify(me.box)}`);
    }
    // the map's scale, where it lies in the view
    if (roomy) {
      const sc = s.scale;
      assert.ok(sc && sc.w > 0 && sc.h > 0, `${at}: the map keeps its scale in MAP.scale, { x, y, w, h }: ${JSON.stringify(sc)}`);
      for (const a of s.arrows) for (const r of [mark(a), a.box]) assert.ok(apart(r, sc), `${at}: the arrow "${a.text}" overlaps the map's scale: ${JSON.stringify(r)} and ${JSON.stringify(sc)}`);
    }
    if (roomy && names.length && s.arrows.length) near++;
    const items = s.arrows.map(a => ({ what: `the arrow "${a.text}"`, rs: [mark(a), a.box], a }));
    items.push({ what: 'the core\'s marker', rs: [s.core.box] }, { what: 'the heading', rs: [s.heading] });
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      for (const a of items[i].rs) for (const b of items[j].rs) assert.ok(apart(a, b), `${at}: ${items[i].what} overlaps ${items[j].what}: ${JSON.stringify(a)} and ${JSON.stringify(b)}`);
    }
    for (const a of s.arrows) assert.ok(s.inClear(a.x, a.y, 1) && fromEdge(c, a.x, a.y) <= 60, `${at}: "${a.text}" is moved along the edge, and stays on it: (${a.x}, ${a.y})`);
    arrows += s.arrows.length; if (s.arrows.length > 2) crowded++;
    return s;
  };
  // every window size in galaxy 21; the other 2 galaxies at the desktop, the phone, and the phone on its side
  for (const [seed, w, h] of [21, 5, 77].flatMap(seed => SIZES.filter(([w]) => seed === 21 || [1600, 390, 740].includes(w)).map(([w, h]) => [seed, w, h]))) {
    const g = trip({ seed, width: w, height: h, long: true });
    // the target is a system in the way of the core's marker, the system picked in the way of home
    const [t, p] = g.play(() => { const o = stub(G.sys), core = { x: 0, y: 0, z: 0 }, t = T.parallel(core, [G.sys, U.homeCiv.cap]); return [t, T.parallel(stub(U.homeCiv.cap), [G.sys, t])]; });
    g.play((t, p) => { G.hyper = t; MAP.sel = p; UI.mapSide(); }, t, p);
    for (const zoom of ['in', 'right in']) {
      if (zoom === 'right in') zoomIn(g);
      for (const tip of [0, 1, 2]) for (let k = 0; k < 12; k++) {
        g.play((tip, k) => { mapHome(); mapTurn(0, tip * 0.9); mapTurn(2, k * Math.PI / 6); }, tip, k); g.frames(1);
        check(g, `galaxy ${seed}, ${w} by ${h}, zoomed ${zoom}, turned ${tip}/${k}`);
      }
    }
  }
  assert.ok(arrows > 100 && crowded > 20, `${arrows} arrows were checked, ${crowded} frames of them crowded`);
  assert.ok(near >= 1, `${near} frames had a marked name on the view and an arrow`);
  // the phone of the gap: home picked, no turning, the arrow of home at the left edge lay over "Talgolgol · Jumped from"
  {
    const g = trip({ seed: 21, width: 390, height: 780, hops: 2, long: true });
    pick(g, g.home); g.frames(2);
    const before = near, s = check(g, 'galaxy 21, 390 by 780, 2 jumps, home picked, not turned');
    assert.ok(near === before + 1 && s.onView(g.jumpedFrom) && s.arrowOf(g.home).length, `${nameOf(g, g.jumpedFrom)} is on the view with the arrow of home beside it`);
  }
  // the order: an arrow stays where it would stand alone however many that come after it want the same place
  // (the label's box and its lines, as its height tells them, as well as the mark)
  const posOf = s => Object.fromEntries(s.arrows.map(a => [a.id, [a.x, a.y, a.box.x, a.box.y, a.box.w, a.box.h]]));
  for (const [w, h] of [[1600, 900], [390, 780], [740, 360]]) for (const hops of [1, 2]) {
    const g = trip({ hops, long: true, width: w, height: h }); zoomIn(g);
    const ways = hops === 1 ? [g.home] : [g.home, g.jumpedFrom];
    const rivals = g.play(ways => { const a = T.parallel(stub(ways[ways.length - 1]), [G.sys].concat(ways)), b = T.parallel(stub(ways[ways.length - 1]), [G.sys, a].concat(ways)); return [a, b]; }, ways);
    const [target, picked] = rivals;
    const set = (t, p) => { g.play((t, p) => { G.hyper = t; MAP.sel = p; UI.mapSide(); }, t, p); g.frames(2); return look(g); };
    let both_arrows = 0;
    for (let k = 0; k < 14; k++) {
      g.play(k => { mapHome(); mapTurn(2, k * Math.PI / 7); }, k); g.frames(1);
      const base = set(null, g.at), withT = set(target, g.at), withP = set(null, picked), both = set(target, picked);
      const tag = `${w} by ${h}, ${hops} jump${hops > 1 ? 's' : ''}, turned ${k}`;
      for (const id of ways) for (const v of [withT, withP, both]) assert.deepEqual(posOf(v)[id], posOf(base)[id], `${tag}: the arrow of ${nameOf(g, id)}, its label and its lines, stay where they are without the arrows after it`);
      // only a turn in which the target and the system picked are both off the view has the arrows to compare
      if (posOf(withT)[target] && posOf(withP)[picked]) {
        both_arrows++;
        assert.deepEqual(posOf(both)[target], posOf(withT)[target], `${tag}: the target's arrow, its label and its lines, stay where they are without the picked one`);
      }
      check(g, `${tag}, all 4`);
    }
    assert.ok(both_arrows >= 2, `${w} by ${h}, ${hops} jump${hops > 1 ? 's' : ''}: ${both_arrows} turns had arrows for both the target and the system picked, at least 2 are needed`);
  }
});

test('A click on an arrow or its label picks the arrow\'s system, whatever lies under it, and elsewhere a click picks as today', () => {
  let grid = 0, hidden = 0, frames = 0, elsewhere = 0, beyond = 0;
  const ARROW_SIZES = [[390, 780], [860, 700], [1600, 900]]; // the phone, a narrow window, a wide one
  const inRects = (s, x, y) => s.arrows.some(a => [mark(a), a.box].some(r => x >= r.x - 1 && x <= r.x + r.w + 1 && y >= r.y - 1 && y <= r.y + r.h + 1));
  // the phone, a narrow window, and a wide one in galaxy 21; the phone and the wide one in galaxy 5; the narrow one in galaxy 77
  for (const [seed, w, h] of [[21, ...ARROW_SIZES[0]], [21, ...ARROW_SIZES[1]], [21, ...ARROW_SIZES[2]], [5, ...ARROW_SIZES[0]], [5, ...ARROW_SIZES[2]], [77, ...ARROW_SIZES[1]]]) {
    const g = trip({ seed, width: w, height: h });
    // a target in the way of the core and a system picked in the way of home: 2 arrows besides home's, and the rest
    const [t, p] = g.play(() => { const t = T.parallel({ x: 0, y: 0, z: 0 }, [G.sys, U.homeCiv.cap]); return [t, T.parallel(stub(U.homeCiv.cap), [G.sys, t])]; });
    g.play((t, p) => { G.hyper = t; MAP.sel = p; UI.mapSide(); }, t, p);
    for (const zoom of ['in', 'right in']) {
      if (zoom === 'right in') zoomIn(g);
      for (const tip of [0, 1, 2, 3]) for (let k = 0; k < 24; k++) {
        g.play((tip, k) => { mapHome(); mapTurn(0, tip * 0.6); mapTurn(2, k * Math.PI / 12); }, tip, k); g.frames(1);
        const s = look(g), at = `galaxy ${seed}, ${w} by ${h}, zoomed ${zoom}, turned ${tip}/${k}`; frames++;
        // every point of a grid over each arrow's mark and label picks the arrow's system, and so does each dot under them
        const pts = [];
        for (const a of s.arrows) {
          for (const r of [mark(a), a.box]) {
            const nx = Math.max(1, Math.ceil(r.w / 4)), ny = Math.max(1, Math.ceil(r.h / 4));
            for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) pts.push({ x: r.x + r.w * (i / nx), y: r.y + r.h * (j / ny), id: a.id, what: 'grid' });
          }
          for (const q of s.proj) if (q.id !== a.id && s.inClear(q.x, q.y) && [mark(a), a.box].some(r => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h)) { pts.push({ x: q.x, y: q.y, id: a.id, what: `the dot of ${nameOf(g, q.id)}` }); hidden++; }
        }
        if (!pts.length) continue;
        const got = g.play(pts => pts.map(q => mapPick(q.x, q.y)), pts);
        pts.forEach((q, i) => assert.equal(got[i], q.id, `${at}: a click at (${q.x}, ${q.y}), ${q.what}, picks the arrow's system`));
        grid += pts.length;
        // elsewhere: the nearest dot within 18 pixels, and nothing beyond
        const asks = [];
        for (const q of s.proj) {
          if (!s.inClear(q.x, q.y) || s.proj.some(o => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 60)) continue;
          for (const [dx, dy, want] of [[3, 0, q.id], [-8, 5, q.id], [0, 14, q.id], [22, 0, null], [0, -30, null]]) {
            const x = q.x + dx, y = q.y + dy;
            if (inRects(s, x, y) || s.proj.some(o => o !== q && Math.hypot(o.x - x, o.y - y) < 30)) continue;
            asks.push({ x, y, want });
          }
        }
        const back = g.play(asks => asks.map(q => mapPick(q.x, q.y)), asks);
        asks.forEach((q, i) => { assert.equal(back[i], q.want, `${at}: a click at (${q.x}, ${q.y}) ${q.want == null ? 'picks nothing' : 'picks the nearest dot'}`); if (q.want == null) beyond++; else elsewhere++; });
      }
    }
    // a real click, as the mouse makes it, on the arrow and on the far end of its label
    const s = look(g), a = s.arrows[0];
    if (a) {
      pick(g, s.own);
      assert.equal(click(g, a.x, a.y), a.id, 'a click on the arrow itself picks its system');
      pick(g, s.own);
      assert.equal(click(g, a.box.x + a.box.w - 2, a.box.y + a.box.h / 2), a.id, 'a click at the far end of the label picks its system');
    }
  }
  assert.ok(grid > 1000 && frames > 100, `${grid} points of ${frames} frames were checked`);
  assert.ok(hidden >= 1, `${hidden} dots under a label were met: the test cannot pass empty`);
  assert.ok(elsewhere > 20 && beyond > 20, `${elsewhere} clicks near a dot and ${beyond} clicks on nothing were checked`);
});

test('Pointing at a dot does not change what a click there picks: the arrows, laid out afresh round the name of the system pointed at, keep clear of its dot', () => {
  let looked = 0, beside = 0, bad = [];
  const POINTS = [[0, 0], [14, 0], [-13, 6], [3, -15], [-9, -12], [11, 11]]; // the dot's middle, and 6 places beside it
  // the phone, and two narrow windows, in the galaxies the test above uses: the arrows are many and the dots crowd
  for (const [seed, w, h] of [[21, 420, 860], [21, 600, 800], [5, 420, 860]]) {
    const g = trip({ seed, width: w, height: h });
    // a far hyperdrive target and a system picked in the way of home, so that there are arrows to move
    const [t, p] = g.play(() => { const t = T.parallel({ x: 0, y: 0, z: 0 }, [G.sys, U.homeCiv.cap]); return [t, T.parallel(stub(U.homeCiv.cap), [G.sys, t])]; });
    g.play((t, p) => { G.hyper = t; MAP.sel = p; UI.mapSide(); }, t, p);
    zoomIn(g);
    for (const tip of [0, 1, 2, 3]) for (let k = 0; k < 6; k++) {
      g.play((tip, k) => { mapHome(); MAP.hover = null; mapTurn(0, tip * 0.6); mapTurn(2, k * Math.PI / 3); }, tip, k); g.frames(1);
      const s = look(g);
      for (const q of s.proj) {
        if (!s.inClear(q.x, q.y)) continue;
        // as the mouse does it: the pointer moves onto the dot, or beside it (a dot is picked from up to 18 px away) when that still picks it
        // (the map is drawn again), and then a click there picks
        for (const [dx, dy] of POINTS) {
          const px = q.x + dx, py = q.y + dy; if (!s.inClear(px, py)) continue;
          g.play(() => { MAP.hover = null; }); g.frames(1); // the map as it is with the pointer elsewhere
          const before = g.play((x, y) => { const b = mapPick(x, y); cv.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true })); return b; }, px, py);
          if (dx || dy) { if (before !== q.id) continue; beside++; }
          g.frames(1);
          const after = g.play((x, y) => mapPick(x, y), px, py); looked++;
          if (after !== before) bad.push(`${seed}, ${w} by ${h}, turned ${tip}/${k}: at (${px.toFixed(0)}, ${py.toFixed(0)}), ${dx} and ${dy} px from its dot, a click picked ${nameOf(g, before)} before the pointer came and ${nameOf(g, after)} after`);
        }
      }
      g.frames(1);
    }
  }
  assert.ok(looked > 2000 && beside > 2000, `${looked} dots were pointed at, ${beside} of them from beside`);
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} of ${looked} dots picked another system once pointed at`);
});

test('The D-pad moves among the systems on the view, and with 0 of them further the way pressed it picks the nearest arrow lying further that way, at any angle', () => {
  let arrowPicks = 0, systemPicks = 0, stays = 0;
  for (const [seed, w, h] of [[21, 1600, 900], [21, 390, 780], [5, 390, 780]]) {
    const g = trip({ seed, width: w, height: h }); gamepad(g);
    g.play(() => { G.hyper = T.parallel({ x: 0, y: 0, z: 0 }, [G.sys]); });
    for (const zoom of ['in', 'right in']) {
      if (zoom === 'right in') zoomIn(g);
      for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
        g.play(k => { mapHome(); mapTurn(2, k * Math.PI / 4 + 0.3); mapTurn(0, k * 0.2); }, k); pick(g, g.at); // nothing else picked, so no arrow of a system picked before
        const s = look(g), on = s.proj.filter(p => s.inClear(p.x, p.y));
        for (const [dir, [, vx, vy]] of Object.entries(DIRS)) {
          const at = `galaxy ${seed}, ${w} by ${h}, zoomed ${zoom}, turned ${k}, ${dir}`;
          // from her own system: another system on the view when one lies that way
          const me = s.proj.find(p => p.id === s.own);
          const ahead = on.filter(q => q.id !== me.id && (q.x - me.x) * vx + (q.y - me.y) * vy >= 4 && Math.abs((q.x - me.x) * vy - (q.y - me.y) * vx) <= (q.x - me.x) * vx + (q.y - me.y) * vy);
          pick(g, s.own); const to = padTap(g, dir);
          if (ahead.length) { assert.ok(on.some(q => q.id === to) && to !== s.own, `${at}: from her own system the D-pad picks a system on the view`); systemPicks++; }
          // from the system furthest that way: the nearest arrow lying further that way
          const end = on.reduce((m, q) => (q.x * vx + q.y * vy > m.x * vx + m.y * vy ? q : m));
          pick(g, end.id); // the arrows are laid out afresh around the name the pick brings (rule 18), so they are read after it
          const beyond = look(g).arrows.filter(a => (a.x - end.x) * vx + (a.y - end.y) * vy > 0).sort((a, b) => Math.hypot(a.x - end.x, a.y - end.y) - Math.hypot(b.x - end.x, b.y - end.y));
          if (beyond.length > 1 && Math.abs(Math.hypot(beyond[0].x - end.x, beyond[0].y - end.y) - Math.hypot(beyond[1].x - end.x, beyond[1].y - end.y)) < 1) continue;
          const got = padTap(g, dir);
          if (beyond.length) { assert.equal(got, beyond[0].id, `${at}: from the system furthest that way the D-pad picks the nearest arrow lying further that way ("${beyond[0].text}")`); arrowPicks++; }
          else { assert.equal(got, end.id, `${at}: with nothing further that way the pick stays`); stays++; }
        }
      }
    }
  }
  assert.ok(arrowPicks > 10 && systemPicks > 10 && stays > 0, `${arrowPicks} arrows, ${systemPicks} systems, ${stays} stays were checked`);
});

test('Leaving the encyclopedia\'s box does not redraw the names it has found, so 1 click on a found name opens its entry', () => {
  const g = trip(); key(g, 'KeyM'); g.frames(2);
  key(g, 'KeyI'); g.play(() => { document.querySelector('#panel [data-a="stab"][data-v="enc"]').click(); });
  const box = g.play(() => { const b = document.getElementById('encbox'); b.focus(); b.value = 'Sars'; b.dispatchEvent(new Event('input', { bubbles: true })); return { ref: [...document.querySelectorAll('#encfound [data-a="enc"]')].map(x => x.dataset.v + '|' + x.textContent) }; });
  const row = box.ref.map(r => r.split('|')).find(([ref, label]) => ref.startsWith('system:') && label.startsWith('Sarsarmi'));
  assert.ok(row, `the box lists Sarsarmi: ${box.ref.join(', ')}`);
  const r = g.play(ref => {
    const find = () => [...document.querySelectorAll('#encfound [data-a="enc"]')].find(x => x.dataset.v === ref), list = document.getElementById('encfound');
    const pressed = find(), first = list.firstChild; let clicks = 0;
    pressed.addEventListener('click', () => clicks++);
    pressed.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    // the press takes the pointer out of the box: it loses the focus, and says it has changed
    const b = document.getElementById('encbox'); b.dispatchEvent(new Event('change', { bubbles: true })); b.blur();
    const released = find();
    released.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }));
    // a browser clicks only where the press and the release were on the same element
    const same = released === pressed && pressed.isConnected;
    if (same) pressed.click();
    return { same, kept: list.firstChild === first, here: ENC.here(), open: UI.open, sub: UI.sub };
  }, row[0]);
  assert.equal(r.kept, true, 'the names are not drawn afresh as the box is left');
  assert.equal(r.same, true, 'the name pressed is the name released');
  assert.equal(r.here, row[0], '1 click opens the entry');
});
