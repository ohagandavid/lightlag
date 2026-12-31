'use strict';
// Nothing in the way, rules 17 to 24 of tests/stories/nothing-in-the-way.feature: where the names on the gate map stand,
// and what keeps clear of what (js/gui/map, so the whole page is loaded). Rules 1 to 16 are in
// gui-nothing-in-the-way.test.js. Each test is titled with its rule as the story states it.
//
// What these tests ask of the GUI (names agreed with the coder; the words and numbers are the story's). Everything of
// gui-way-back.test.js (MAP.proj, MAP.arrows, MAP.core, MAP.heading, MAP.scale, mapClear()) stays as it is, with these added:
//   mapNameSpots(x, y, w, h)   the 4 places for a name w by h pixels, for a dot at (x, y), in the order of rule 17:
//                              [{ side: 'below', x, y, w, h }, { side: 'above', ... }, { side: 'right', ... }, { side: 'left', ... }].
//                              Each touches the dot: its nearest edge or corner stands 2 to 16 px from it. Below and above are
//                              centred on x; right and left are centred on y. The places are the same for every name of that size.
//   MAP.proj[i]                gains, for each system whose dot is on the view and that has a name to write (any of the 7 kinds of
//                              rule 18, whether or not it is written):
//       kind    1 her own system, 2 a way back, 3 the system picked or pointed at, 4 on her route (G.route or G.stops),
//               5 where a contract or an offer is bound (UI.mapMarks), 6 visited, 7 one gate from a visited system (nearSet());
//               a system with none of these has no kind (undefined or 0) and no name: label '' and box null
//       rank    the order the names are placed in: 0, 1, 2 ... over those with a kind; unique in a frame
//       size    { w, h }: the box the name needs, whether it is written or not
//       box     where the name is written, one of the 4 places of mapNameSpots for its size, or null when it is not written
//       side    'below' | 'above' | 'right' | 'left' when written, else null
//       label   the name's words when written, else ''
//   The names' memory (which side each stands on, rule 20) is forgotten when the map is opened (UI.mapOpen), and kept while it is open.
//   Names are measured with mapTextW(font, text), which each page is given real-looking widths for (realText).
//   A message over the map: UI.toast(text) while the map is open stands where style.css or the page's own style puts #toast:
//   the style the test reads is the cascade of style.css (media queries by the window's width) and the inline style, as it is
//   with the map open and as it is with the map shut. Its middle is `left` (with transform translateX(-50%)), its foot is
//   `bottom`, and its width at most `max-width` of #toast or of the message in it, as px, %, vw, vh, or calc of them.
// A system's dot is taken as a square of 10 px, and a decision is judged only when it is the same for a square of 6 and of 16.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { load, ROOT } = require('../harness');

// ---------- the page, and a map with every kind of name on it ----------
// jsdom measures every string as 50 px, so every name would be 62. A browser gives about 0.53 of the font's size in px for
// each character, so mapTextW is replaced by one that goes by the text's length and its font's size.
const realText = g => g.run(`mapTextW = (font, text) => { const m = /(\\d+(?:\\.\\d+)?)px/.exec(typeof font === 'string' ? font : ''); return text.length * 0.53 * (m ? +m[1] : 11); }; null`);
const KIT = `var T = {
  // jumps by hyperdrive from where she is to system sid, the galley full and the crew paid
  jump(sid) {
    G.p.cargo = { food: 9000 }; G.p.credits = 1e6; G.p.morale = 90;
    const a = stub(G.sys), b = stub(sid); P.a = Math.atan2(b.y - a.y, b.x - a.x); G.hyper = sid;
    if (!startHyper()) throw new Error('the hyperdrive did not start');
    for (let n = 0; F.spool && n < 2000; n++) spoolTick(1 / 60);
    finishTransit(); F.ents = []; F.msgs = []; G.hyper = null;
  }
};`;
const LONG = 'W'.repeat(90); // 90 letters: about 520 px at 11px, wider than the view of any window here

// A new captain in galaxy 424242 who has jumped by hyperdrive 4 jumps from home, so that home and the system she jumped from
// are ways back on the view; 20 of the systems around her are visited, so that the map is crowded; a route to a system she
// has not seen, a contract bound for another, and the board's offer for a third, so that every kind of name has some.
// The picked system (kind 3) is one of those she has not seen, so it is named only by being picked.
function build(w, h) {
  const g = load({ width: w, height: h }); realText(g);
  g.run(`startNew(424242); UI.close(); ACT.undock(); runCheat('warship'); G.p.hands = 0; ${KIT}`);
  Object.assign(g, g.play(() => {
    const home = G.sys, o = stub(home);
    const ring = [...bfs(home, 4, 3000)].filter(([, hh]) => hh === 4).sort((a, b) => dist3(o, stub(a[0])) - dist3(o, stub(b[0])));
    T.jump(ring[0][0]);
    const here = stub(G.sys);
    const around = [...bfs(G.sys, 4, 3000).keys()].filter(i => i !== G.sys).sort((a, b) => dist3(here, stub(a)) - dist3(here, stub(b)));
    for (const i of around.slice(0, 20)) G.visited[i] = G.day;
    const unseen = [...bfs(G.sys, 5, 3000)].filter(([id, hh]) => hh >= 3 && G.visited[id] == null && !nearSet().has(id)).map(x => x[0]);
    plotRoute(unseen[0]);
    G.jobs.push({ sys: unseen[1], desc: 'A courier run', pay: 100, deadline: 99 });
    const gate = [...links(G.sys)].map(e => e.to).find(id => G.visited[id] == null);
    return { home, unseen: unseen.slice(0, 4), visited: around.slice(0, 20), offer: unseen[2], picked: unseen[3], gate };
  }));
  return g;
}
const RIGS = new Map();
const rig = (w, h) => { const k = w + 'x' + h; if (!RIGS.has(k)) RIGS.set(k, build(w, h)); return RIGS.get(k); };
// Opens the map afresh, as a person does: turned as asked (a list of [axis, radians]), zoomed, with a system picked, and the
// board's offer on it. Names she has not seen have no names today: only being picked, visited, on her route, or bound for makes one.
function reopen(g, o = {}) {
  const { turn = [], zoom = 1, sel = g.picked, u = 1, dock = false } = o;
  g.play((turn, zoom, sel, u, w, h, offer, dock) => {
    delete $side.offsetWidth; delete $side.getBoundingClientRect;
    UI.mapFrom = null; PORT.tether = false;
    if (G.mode === 'map') UI.mapClose();
    innerWidth = w; innerHeight = h; dispatchEvent(new Event('resize')); MAP.clear = null;
    mapHome(); for (const [ax, a] of turn) mapTurn(ax, a);
    MAP.zoom = zoom; MAP.goal = null; MAP.hover = null;
    UI.mapOpen(G.sys); MAP.u = u; MAP.goal = null; MAP.sel = sel; MAP.offers = new Map([[offer, []]]); MAP.cache = null;
    // opened from the dock, the heading has a third help line ("Dotted diamonds: ..."); what the dock was is not needed here
    if (dock) UI.mapFrom = { open: null, scroll: 0, pad: {} };
  }, turn, zoom, sel, u, g.size[0], g.size[1], g.offer, dock);
  g.frames(2);
  return g;
}
const sized = (w, h) => { const g = rig(w, h); g.size = [w, h]; return g; };
const frame = (g, n = 1) => { g.frames(n); return look(g); };

// ---------- the map as drawn ----------
const rect = (x, y, w, h) => ({ x, y, w, h });
const mark = a => rect(a.x - 10, a.y - 10, 20, 20);
const E = 1e-6;
// two rectangles lie over 0 px of each other (touching is not lying over)
const apart = (a, b) => a.x + a.w <= b.x + E || b.x + b.w <= a.x + E || a.y + a.h <= b.y + E || b.y + b.h <= a.y + E;
const within = (c, r) => r.x >= c.x - 0.01 && r.y >= c.y - 0.01 && r.x + r.w <= c.x + c.w + 0.01 && r.y + r.h <= c.y + c.h + 0.01;
const same = (a, b) => ['x', 'y', 'w', 'h'].every(k => Math.abs(a[k] - b[k]) < 0.5);
const SIDES = ['below', 'above', 'right', 'left'];
function look(g) {
  const s = g.play(() => {
    const marks = UI.mapMarks(), mk = new Set([...marks.solid, ...marks.dotted]), ways = new Set(waysBack().map(w => w.sys)), near = nearSet(), net = mapData().set;
    // only the first 3 kinds may be outside the gate network: no system gains a name it does not have today
    const kindOf = id => id === G.sys ? 1 : ways.has(id) ? 2 : (MAP.sel === id || MAP.hover === id) ? 3 : !net.has(id) ? 0 : (G.route.includes(id) || G.stops.includes(id)) ? 4 : mk.has(id) ? 5 : G.visited[id] != null ? 6 : near.has(id) ? 7 : 0;
    return { clear: mapClear(), own: G.sys, heading: MAP.heading, core: MAP.core, scale: MAP.scale, sel: MAP.sel,
      proj: MAP.proj.map(p => ({ id: p.id, x: p.x, y: p.y, d: p.d, label: p.label, box: p.box || null, side: p.side || null, kind: p.kind || 0, rank: p.rank, size: p.size, want: kindOf(p.id) })),
      arrows: MAP.arrows.map(a => ({ id: a.id, text: a.text, x: a.x, y: a.y, box: a.box })) };
  });
  s.inClear = (x, y) => x >= s.clear.x && x <= s.clear.x + s.clear.w && y >= s.clear.y && y <= s.clear.y + s.clear.h;
  s.on = s.proj.filter(p => s.inClear(p.x, p.y));
  s.cand = s.on.filter(p => p.want).sort((a, b) => a.want - b.want || b.d - a.d);
  s.fixed = [s.heading, s.core.box, s.scale];
  s.arrowRects = s.arrows.flatMap(a => [mark(a), a.box]);
  return s;
}
// The 4 places for a name of p's size (the game's own, checked to touch the dot and to differ), in the page.
function spotsOf(g, p) {
  assert.ok(p.size && p.size.w > 0 && p.size.h > 0, `the system at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}), kind ${p.want}, has the size of its name in MAP.proj[i].size`);
  const sp = g.play((x, y, w, h) => { if (typeof mapNameSpots !== 'function') throw new Error('the map has no mapNameSpots(x, y, w, h)'); return mapNameSpots(x, y, w, h); }, p.x, p.y, p.size.w, p.size.h);
  assert.deepEqual(sp.map(q => q.side), SIDES, 'mapNameSpots gives below, above, right, and left, in that order');
  for (const q of sp) {
    assert.ok(Math.abs(q.w - p.size.w) < 0.01 && Math.abs(q.h - p.size.h) < 0.01, `the ${q.side} place is the size of the name: ${JSON.stringify(q)}`);
    const dx = Math.max(q.x - p.x, 0, p.x - (q.x + q.w)), dy = Math.max(q.y - p.y, 0, p.y - (q.y + q.h)), gap = Math.hypot(dx, dy);
    assert.ok(gap >= 2 && gap <= 16, `the ${q.side} place touches its dot, 2 to 16 px from it: ${gap.toFixed(1)}`);
  }
  assert.ok(Math.abs(sp[0].x + sp[0].w / 2 - p.x) < 0.5 && Math.abs(sp[1].x + sp[1].w / 2 - p.x) < 0.5 && sp[0].y > p.y && sp[1].y + sp[1].h < p.y, 'below and above are centred on the dot, on either side');
  assert.ok(Math.abs(sp[2].y + sp[2].h / 2 - p.y) < 0.5 && Math.abs(sp[3].y + sp[3].h / 2 - p.y) < 0.5 && sp[2].x > p.x && sp[3].x + sp[3].w < p.x, 'right and left are centred on the dot, on either side');
  return sp;
}
// What was placed before p: the heading, the core's marker, and the scale; for a name of kind 4 or more, the arrows too;
// and the names written before it.
const before = (s, p) => [...s.fixed, ...(p.want >= 4 ? s.arrowRects : []), ...s.cand.filter(q => q.box && q.rank < p.rank).map(q => q.box)];
const dotsClearOf = (s, p, spot, r) => s.on.every(q => q.id === p.id || apart(spot, rect(q.x - r, q.y - r, 2 * r, 2 * r)));
// What rule 17, 19 should do with p, by the places the game itself offers: { idx, ok, strict, ambiguous }, idx the place taken
// (0 to 3), or -1 for none, or -2 for the one forced below (kinds 1 to 3, no place).
function oracle(g, s, p) {
  const sp = spotsOf(g, p), prior = before(s, p), free = sp.map(q => within(s.clear, q) && prior.every(r => apart(q, r)));
  const dotty = r => sp.map(q => dotsClearOf(s, p, q, r));
  const [d3, d5, d8] = [dotty(3), dotty(5), dotty(8)];
  const strictAt = i => free[i] && d5[i];
  const ambiguous = sp.some((_, i) => free[i] && (d3[i] !== d8[i]));
  const firstStrict = SIDES.findIndex((_, i) => strictAt(i)), firstFree = free.indexOf(true);
  const idx = firstStrict >= 0 ? firstStrict : firstFree >= 0 ? firstFree : p.want <= 3 ? -2 : -1;
  return { sp, free, idx, ambiguous, firstStrict, firstFree, dotChoice: firstStrict >= 0 && firstStrict !== firstFree };
}
const expectBox = (o) => o.idx >= 0 ? o.sp[o.idx] : o.idx === -2 ? o.sp[0] : null;

// Some turns of the map, the same for the tests of rules 17 to 19: [axis, radians] lists.
const D2R = Math.PI / 180;
const VIEWS = [[], [[2, 40 * D2R]], [[0, 25 * D2R], [2, 130 * D2R]], [[0, -50 * D2R], [1, 20 * D2R]], [[2, 200 * D2R], [0, 70 * D2R]], [[1, 80 * D2R], [2, -75 * D2R]]];
const WINDOWS = [[1400, 850], [900, 700], [420, 860], [320, 568]];

// ---------- the tests ----------
test('On the gate map a name is first written in the first of 4 places round its dot, below, above, right, and left, that lies wholly in the clear part of the map and over 0 px of what was placed before it, one that is clear of other dots too being taken first', () => {
  let named = 0, moved = 0, dotChoices = 0, sides = new Set();
  for (const [w, h] of WINDOWS) for (const turn of VIEWS) for (const zoom of [1, 3]) {
    const g = reopen(sized(w, h), { turn, zoom }), s = frame(g);
    for (const p of s.cand) {
      const o = oracle(g, s, p);
      if (o.ambiguous) continue;
      if (p.box) {
        const i = o.sp.findIndex(q => same(q, p.box));
        assert.ok(i >= 0, `${w} by ${h}: the name at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) stands in one of the 4 places: ${JSON.stringify(p.box)}`);
        assert.equal(p.side, SIDES[i], `${w} by ${h}: the side it says is the place it stands in`);
      }
      const want = expectBox(o);
      if (want === null) continue; // rule 19's
      if (o.idx >= 0) {
        assert.ok(p.box, `${w} by ${h}: kind ${p.want} at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) has a place ${SIDES[o.idx]} and is written`);
        assert.ok(same(p.box, want), `${w} by ${h}: kind ${p.want} at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) is written ${p.side}, and the first place is ${SIDES[o.idx]}${o.dotChoice ? ' (the first clear of other dots too)' : ''}`);
        named++; sides.add(p.side); if (o.idx > 0) moved++; if (o.dotChoice) dotChoices++;
      }
    }
  }
  assert.ok(named > 400 && moved > 40, `${named} names were judged, ${moved} of them in a place after the first`);
  assert.ok(['below', 'above', 'right', 'left'].every(x => sides.has(x)), `names were written on every side: ${[...sides]}`);
  assert.ok(dotChoices >= 3, `${dotChoices} names took a place clear of other dots over an earlier one that was not`);
});

test('The heading, the core\'s marker, and the scale are placed first, and then the names in 7 kinds: her own system, her ways back, the system picked or pointed at, and, after the arrows at the edge, her route, contracts and offers, systems visited, and systems one gate away, with the nearer to the viewer first of 2 alike', () => {
  const written = new Set();
  for (const [w, h] of WINDOWS) for (const turn of VIEWS) {
    const g = reopen(sized(w, h), { turn }), s = frame(g), at = `${w} by ${h}, view ${JSON.stringify(turn)}`;
    for (const p of s.on) {
      assert.equal(p.kind, p.want, `${at}: the kind of the system at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) is ${p.want}`);
      if (!p.want) { assert.equal(p.label, '', `${at}: a system of no kind has no name`); assert.equal(p.box, null); }
    }
    // the order of placing: by kind, and the nearer to the viewer (the greater d) first of 2 of a kind
    const byRank = s.cand.slice().sort((a, b) => a.rank - b.rank);
    assert.equal(new Set(byRank.map(p => p.rank)).size, byRank.length, `${at}: no 2 names have 1 rank`);
    for (let i = 1; i < byRank.length; i++) {
      const a = byRank[i - 1], b = byRank[i];
      assert.ok(a.want < b.want || (a.want === b.want && a.d >= b.d), `${at}: kind ${a.want} (d ${a.d.toFixed(1)}) is placed before kind ${b.want} (d ${b.d.toFixed(1)})`);
    }
    // the heading, the core's marker, and the scale first: no name that has a place lies over them, and the arrows come before
    // the names of the kinds 4 to 7 and after those of 1 to 3
    for (const p of s.cand) {
      if (!p.box) continue;
      written.add(p.want);
      const forced = p.want <= 3 && !oracle(g, s, p).free.some(Boolean);
      if (!forced) for (const r of s.fixed) assert.ok(apart(p.box, r), `${at}: the name of kind ${p.want} at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) lies over ${JSON.stringify(r)}`);
      if (p.want >= 4) for (const r of s.arrowRects) assert.ok(apart(p.box, r), `${at}: the name of kind ${p.want} lies over an arrow: ${JSON.stringify(p.box)} and ${JSON.stringify(r)}`);
    }
    if (s.clear.w >= 360 && s.clear.h >= 250) for (const p of s.cand.filter(p => p.want <= 3 && p.box)) for (const r of s.arrowRects) assert.ok(apart(p.box, r), `${at}: an arrow lies over the name of kind ${p.want}: ${JSON.stringify(p.box)} and ${JSON.stringify(r)}`);
  }
  assert.deepEqual([...written].sort(), [1, 2, 3, 4, 5, 6, 7], 'a name of each of the 7 kinds was written in some view');
});

test('A name with none of the 4 places of rule 17 is not written, unless it is of the first 3 kinds, when it stands below its dot', () => {
  let omitted = 0, forced = 0, back = 0;
  for (const [w, h] of [[900, 700], [420, 860]]) {
    // a page of its own: 3 names are made too long for any place (her own system's, the picked system's, and a visited system's)
    const g = build(w, h); g.size = [w, h];
    g.play((own, sel, vis) => { for (const id of [own, sel, vis]) stub(id).name = 'W'.repeat(90); }, g.run('G.sys'), g.picked, g.visited[0]);
    for (const turn of VIEWS.slice(0, 3)) {
      reopen(g, { turn }); const s = frame(g);
      for (const p of s.cand) {
        const o = oracle(g, s, p);
        if (o.idx >= 0) continue;
        if (p.want <= 3) {
          assert.ok(p.box && same(p.box, o.sp[0]) && p.side === 'below', `${w} by ${h}: the name of kind ${p.want} with no place stands below its dot: ${JSON.stringify(p.box)}`);
          assert.notEqual(p.label, '', 'and its words are written'); forced++;
        } else {
          assert.equal(p.box, null, `${w} by ${h}: the name of kind ${p.want} at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) has no place and is not written`);
          assert.equal(p.label, '', 'it has no label'); omitted++;
        }
      }
      for (const p of s.cand.filter(p => p.want === 2 && p.box)) back++;
    }
    // a name left out comes back when she taps its dot: it is then picked, of the 3rd kind
    reopen(g, {}); const s = frame(g), left = s.cand.find(p => p.want === 6 && !p.box);
    assert.ok(left, `${w} by ${h}: a name of a visited system was left out`);
    const picked = g.play((x, y) => { cv.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0, bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup', { clientX: x, clientY: y, button: 0, bubbles: true })); return MAP.sel; }, left.x, left.y);
    assert.equal(picked, left.id, 'the tap picks it');
    const t = frame(g, 2), now = t.proj.find(p => p.id === left.id);
    assert.ok(now.box && now.label !== '' && now.kind === 3, `${w} by ${h}: the name of the system tapped is written, of the 3rd kind: ${JSON.stringify(now)}`);
  }
  assert.ok(omitted >= 4 && forced >= 8 && back >= 1, `${omitted} names were left out, ${forced} forced below their dots, and ${back} ways back seen`);
});

test('While the map is open, a name whose side of its dot is still clear by rule 17, other dots aside, changes side 0 times, however the map is turned or zoomed', () => {
  let kept = 0, hopped = 0, frames = 0;
  const SWEEP = [['roll', 2, 1], ['tip', 0, 1]];
  for (const [w, h] of [[900, 700], [420, 860]]) {
    const g = reopen(sized(w, h), {});
    let prev = frame(g);
    const step = (what) => {
      g.frames(1);
      const s = look(g); frames++;
      const was = new Map(prev.cand.filter(p => p.side).map(p => [p.id, p.side]));
      for (const p of s.cand) {
        const old = was.get(p.id);
        if (!old) continue;
        const o = oracle(g, s, p), i = SIDES.indexOf(old);
        if (o.free[i]) {
          assert.equal(p.side, old, `${w} by ${h}, ${what}: the name of kind ${p.want} at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) was ${old}, is still clear there, and is now ${p.side}`);
          kept++;
        } else if (p.side && p.side !== old) hopped++;
      }
      prev = s;
    };
    for (const [name, ax] of SWEEP.map(([n, a]) => [n, a])) for (let deg = 1; deg <= (name === 'roll' ? 360 : 90); deg++) { g.run(`mapTurn(${ax}, ${D2R})`); step(`${name} ${deg} degrees`); }
    for (let n = 1; n <= 8; n++) { g.run('mapZoomBy(1, 0.05)'); step(`zoomed in ${n} notches`); }
    for (let n = 1; n <= 8; n++) { g.run('mapZoomBy(-1, 0.05)'); step(`zoomed out ${n} notches`); }
  }
  assert.ok(kept > 3000, `${kept} names were seen to stay where they were, over ${frames} frames`);
  assert.ok(hopped >= 5, `${hopped} names changed side because their sides were no longer clear: the test is no empty one`);
});

// What the gate network names today (3cfab5e): the systems of the gate network, and, outside it, only her own system, a way back,
// and the system picked or pointed at. A visited system outside the network, however many she has seen, has no name, so that the
// names written (and the cost of placing them) grow with the network and not with the length of her career.
test('No system gains a name it does not have today: outside the gate network only her own system, her ways back, and the system picked or pointed at are named', () => {
  let far = 0;
  for (const [w, h] of [[1400, 850], [900, 700], [420, 860]]) {
    const g = build(w, h); g.size = [w, h];
    // 300 visited systems: the 300 nearest to her own by the light-year among those she can reach by gates, the network's and those beyond it
    g.play(() => { const here = stub(G.sys), ids = [...bfs(G.sys, 20, 3000).keys()].sort((a, b) => dist3(here, stub(a)) - dist3(here, stub(b))); for (const i of ids.slice(0, 300)) G.visited[i] = G.day; });
    for (const turn of VIEWS.slice(0, 4)) for (const zoom of [1, 3]) {
      reopen(g, { turn, zoom }); const s = frame(g, 3), at = `${w} by ${h}, view ${JSON.stringify(turn)}, zoomed ${zoom}`;
      const net = new Set(g.play(() => [...mapData().set]));
      for (const p of s.on) {
        if (net.has(p.id)) continue;
        if (p.id === s.own || p.want === 2 || p.want === 3) continue;
        far++;
        assert.equal(p.kind, 0, `${at}: the system at (${p.x.toFixed(0)}, ${p.y.toFixed(0)}) lies outside the gate network and is no way back or pick, so has no kind (it has ${p.kind})`);
        assert.ok(p.box === null && p.label === '', `${at}: and no name: "${p.label}"`);
      }
    }
  }
  assert.ok(far > 100, `${far} dots of visited systems outside the gate network were looked at`);
});

// ---------- what is drawn on a canvas that measures ----------
// jsdom's canvas measures every word as 50 px, so a line would never be cut. The map's own scripts are run again inside a
// function that has a recording canvas for its ctx, one that measures a letter as `em` of the font's size, and the page's own
// wrapClip (the one the game draws the heading with), and drawMap() is run there. Returns what was written and the lines drawn.
const INDEX = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const MAP_SCRIPTS = [...INDEX.matchAll(/src="(js\/gui\/map\/[^"]+\.js)"/g)].map(m => m[1]).filter(f => !/\/(view|over)\.js$/.test(f));
function sketch(g, em, body = '') {
  const src = MAP_SCRIPTS.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  return g.play((src, em, body) => {
    const rec = { texts: [], segs: [] }, any = new Proxy(function () { }, { get: () => any, apply: () => any });
    const px = f => +(/(\d+(?:\.\d+)?)px/.exec(String(f)) || [0, 12])[1];
    let cur = null;
    const ctx = new Proxy({}, {
      get: (t, k) => k === 'fillText' ? (s, x, y) => rec.texts.push({ s: String(s), x, y, font: String(t.font) })
        : k === 'moveTo' ? (x, y) => { cur = [x, y]; }
        : k === 'lineTo' ? (x, y) => { if (cur) rec.segs.push({ x0: cur[0], y0: cur[1], x1: x, y1: y }); cur = [x, y]; }
        : k === 'measureText' ? s => ({ width: String(s).length * px(t.font) * em })
        : k in t ? t[k] : any,
      set: (t, k, v) => { t[k] = v; return true; }
    });
    const run = new Function('ctx', 'rec', `const wrapClip = ${wrapClip.toString()};\n` + src + '\ndrawMap();\n' + body);
    rec.ret = run(ctx, rec);
    return rec;
  }, src, em, body);
}
// A letter of the map's help (13 px bold) is this many em wide in the stand-in: the longest line of the story fits at 320 px.
const EM = 0.39;

test('Each help line under the map\'s title is written whole, with 0 "…", in every window from 320 px wide up', () => {
  let seen = 0, shortened = 0, kept = 0;
  const gate = n => [`${n} gated systems within 7 jumps. Drag or use [←] [→] [↑] [↓] to turn, [Q]/[E] to roll, [Home] to level. Click a system. [Wheel] zooms.`, `${n} gated systems within 7 jumps. Drag or use [←] [→] [↑] [↓] to turn, [Q]/[E] to roll, [Home] to level.`, `${n} gated systems within 7 jumps. Drag to turn.`];
  const legend = ['Violet lines: great gates. Dotted spokes: stars sharing one map, a crawl apart. Orange and red: degraded links.', 'Violet: great gates. Dotted: crawl. Orange, red: worn.'];
  // a line is written in the first of its forms that fits the room, else in the last (the story's short words)
  const first = (forms, room) => forms.find(f => f.length * 13 * EM <= room) || forms[forms.length - 1];
  // every width from 320 to 1400 in steps of 4, so that a line a few px too wide for its room is met: one page for each view
  for (const u of [1, 0]) {
    const g = reopen(sized(1400, 800), { u });
    for (let w = 320; w <= 1400; w += 4) {
      g.play((w, h) => { delete $side.offsetWidth; delete $side.getBoundingClientRect; innerWidth = w; innerHeight = h; dispatchEvent(new Event('resize')); MAP.clear = null; }, w, 800);
      const r = sketch(g, EM, `const g0 = U.gal, core = dist3(stub(G.sys), { x: 0, y: 0, z: 0 }), total = gatedTotal(), seen = Math.max(1, Object.keys(G.visited).length);
        return { clear: mapClear(), n: mapData().nodes.length, gal: { total: fmtBig(total), seen, ratio: fmtBig(total / seen), across: fmt(g0.R * 2), core: fmt(core) } };`);
      const room = r.ret.clear.w - 40, at = `${w} px wide, ${u ? 'gate network' : 'whole galaxy'}`, gl = r.ret.gal;
      const lines = r.texts.filter(t => /\b13px\b/.test(t.font) && t.x === 20);
      assert.ok(lines.length >= 2, `${at}: the title has its help lines, ${lines.length} written`);
      for (const l of lines) {
        assert.ok(!l.s.includes('…'), `${at}: "${l.s}" is cut short`);
        assert.ok(l.s.length * 13 * EM <= room + 0.5, `${at}: "${l.s}" is ${(l.s.length * 13 * EM).toFixed(0)} px, in a room of ${room}`);
        seen++;
      }
      // the words: the full ones when they fit, else the story's shorter ones
      const forms = u ? [[/gated systems/, gate(r.ret.n)], [/^Violet/, legend]]
        : [[/gated systems/, [`About ${gl.total} gated systems. You have visited ${gl.seen}: one in ${gl.ratio}.`, `About ${gl.total} gated systems. Visited: ${gl.seen}.`]],
          [/across/, [`About ${gl.across} light-years across, and you are ${gl.core} ly from its core.`, `${gl.across} ly across. You are ${gl.core} ly from its core.`]]];
      for (const [re, fs] of forms) {
        const l = lines.find(t => re.test(t.s));
        assert.ok(l, `${at}: the line of ${re} is written`);
        assert.equal(l.s, first(fs, room), `${at}: the line is in the first of its forms that fits ${room} px`);
        if (l.s === fs[fs.length - 1] && fs.length > 1) shortened++; else kept++;
      }
    }
  }
  assert.ok(seen >= 1000 && shortened >= 100 && kept >= 100, `${seen} lines were read, ${shortened} in their short words and ${kept} in their full ones`);
});

test('The map\'s scale stands 30 px above the bottom of the part of the map that the side panel leaves clear, in every window', () => {
  for (const [w, h] of [[1400, 850], [900, 700], [420, 860], [320, 568], [740, 360], [844, 390]]) {
    const g = reopen(sized(w, h), {});
    const r = sketch(g, EM, 'return { clear: mapClear(), scale: MAP.scale };');
    const { clear, scale } = r.ret, foot = clear.y + clear.h, at = `${w} by ${h}`;
    const words = r.texts.find(t => /light-years$/.test(t.s));
    assert.ok(words, `${at}: the scale's words are written`);
    const bar = r.segs.find(s => s.y0 === s.y1 && Math.abs(s.x0 - words.x) <= 1 && s.y0 >= words.y && s.y0 <= words.y + 20);
    assert.ok(bar, `${at}: the scale's bar is drawn under its words`);
    assert.ok(Math.abs(bar.y0 - (foot - 30)) <= 0.5, `${at}: the bar is at ${bar.y0}, 30 px above the foot of the clear part (${foot}), which is ${foot - 30}`);
    assert.ok(words.y < bar.y0 && words.y > bar.y0 - 20, `${at}: the words stand just above the bar`);
    assert.ok(scale.y <= words.y - 11 && scale.y + scale.h >= bar.y0 && scale.x <= bar.x0 && scale.x + scale.w >= bar.x1, `${at}: MAP.scale holds the words and the bar: ${JSON.stringify(scale)}`);
  }
});

// ---------- a message over the map ----------
// jsdom lays nothing out, so the style of #toast is worked out from style.css and the page's own style: the rules whose
// selector matches #toast (or the message in it) as the page is, media queries by the window's width, the more specific
// and the later of two rules winning, and the inline style over all.
const CSS = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
function specificity(sel) {
  const s = sel.replace(/:not\(([^)]*)\)/g, ' $1 ');
  return (s.match(/#[\w-]+/g) || []).length * 10000 + (s.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g) || []).length * 100 + (s.replace(/#[\w-]+|\.[\w-]+|\[[^\]]*\]|:[\w-]+/g, ' ').match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length;
}
function styleOf(g, el, w) {
  const doc = g.document, st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
  const found = [];
  const media = text => { const m = [...text.matchAll(/\((max|min)-width:\s*(\d+)px\)/g)]; return m.length > 0 && m.every(([, k, n]) => k === 'max' ? w <= +n : w >= +n) && !/(height|orientation|prefers|hover|pointer)/.test(text); };
  const walk = (rules, ok) => { for (const r of rules) {
    if (r.cssRules && r.media) { walk(r.cssRules, ok && media(r.media.mediaText)); continue; }
    if (!r.selectorText || !ok) continue;
    for (const sel of r.selectorText.split(',').map(x => x.trim())) { let hit = false; try { hit = el.matches(sel); } catch (e) { /* a selector jsdom cannot read */ }
      if (hit) for (let i = 0; i < r.style.length; i++) found.push({ name: r.style[i], value: r.style.getPropertyValue(r.style[i]), spec: specificity(sel), at: found.length }); }
  } };
  walk(st.sheet.cssRules, true); st.remove();
  const out = {};
  for (const f of found.sort((a, b) => a.spec - b.spec || a.at - b.at)) out[f.name] = f.value;
  for (let i = 0; i < el.style.length; i++) out[el.style[i]] = el.style.getPropertyValue(el.style[i]);
  return out;
}
// A length of the style as px, from px, %, vw, vh, and calc of them; basis is what a percentage is of.
function px(v, basis, w, h) {
  if (v == null || v === '' || v === 'auto' || v === 'none') return null;
  const e = String(v).replace(/calc/g, '').replace(/(-?\d*\.?\d+)\s*(px|%|vw|vh)/g, (_, n, u) => `(${u === 'px' ? +n : u === '%' ? +n * basis / 100 : u === 'vw' ? +n * w / 100 : +n * h / 100})`);
  if (!/^[\d\s.+\-*/()e]+$/.test(e)) throw new Error(`the test cannot read the length "${v}": it reads px, %, vw, vh, and calc of them`);
  return Function(`return (${e})`)();
}
function toastBox(g, w, h) {
  const toast = g.document.getElementById('toast'), msg = toast.firstElementChild;
  const a = styleOf(g, toast, w), b = styleOf(g, msg, w);
  assert.match((a.transform || '').replace(/\s/g, ''), /translate(X)?\(-50%(,0)?\)/, 'a message is centred on `left` by translateX(-50%)');
  const widths = [px(a['max-width'], w, w, h), px(b['max-width'], w, w, h)].filter(x => x != null);
  return { width: (a.width || 'auto').trim(), cx: px(a.left, w, w, h), bottom: px(a.bottom, h, w, h), top: px(a.top, h, w, h), maxw: widths.length ? Math.min(...widths) : Infinity };
}

test('A message over the gate map stands in the middle of that clear part, its foot 64 px above the bottom, and is no wider than the part less 40 px', () => {
  for (const [w, h] of [[1400, 850], [900, 700], [801, 700], [740, 360], [420, 860], [320, 568], [844, 390]]) {
    const g = reopen(sized(w, h), {}), at = `${w} by ${h}`;
    g.play(() => UI.toast('Route to Vecotal: 3 jumps, 9 days.')); g.frames(1);
    const c = g.run('mapClear()'), box = toastBox(g, w, h);
    assert.ok(box.cx != null && box.bottom != null, `${at}: over the map the message has its middle (left) and its foot (bottom): ${JSON.stringify(box)}`);
    assert.ok(Math.abs(box.cx - (c.x + c.w / 2)) <= 0.5, `${at}: its middle is ${box.cx}, the middle of the clear part is ${c.x + c.w / 2}`);
    assert.ok(Math.abs((h - box.bottom) - (c.y + c.h - 64)) <= 0.5, `${at}: its foot is ${h - box.bottom}, 64 px above the bottom of the clear part (${c.y + c.h - 64})`);
    assert.ok(box.maxw <= c.w - 40 + 0.5, `${at}: it is at most ${box.maxw} px wide, the part is ${c.w} wide, less 40 is ${c.w - 40}`);
    // a box set by `left` with an automatic width is never wider than the window less `left`, that is, than half of it, whatever max-width allows:
    // so it is as wide as its words (max-content), and max-width alone holds it in
    assert.equal(box.width, 'max-content', `${at}: the message is as wide as its words, up to max-width, not squeezed to the room right of its left edge (its width is ${box.width})`);
    assert.ok(box.maxw >= Math.min(c.w - 40, 200) - 0.5, `${at}: it may be as wide as the room allows, up to 200 px (a guard against a message squeezed to nothing): ${box.maxw}`);
    // the case beside it: with the map shut the message is where it always was, at the top
    g.play(() => { UI.mapClose(); UI.toast('Game saved.'); }); g.frames(1);
    const shut = toastBox(g, w, h);
    assert.ok(shut.bottom == null && shut.top === 18, `${at}: with the map shut the message stands at the top, 18 px down: ${JSON.stringify(shut)}`);
    assert.ok(Math.abs(shut.cx - w / 2) <= 0.5 && shut.maxw === Infinity, `${at}: and in the middle of the window, as wide as it likes: ${JSON.stringify(shut)}`);
  }
});

test('The mark of the galactic core stands at least 20 px below the map\'s heading, and its words lie over 0 px of the heading', () => {
  let looked = 0, inPlace = 0, onEdge = 0, beside = 0;
  // (667 by 375 is tried from the dock too, whose heading is a line longer, and its whole galaxy: there the core's words may meet
  // the scale, never the heading)
  for (const [w, h, dock] of [[1400, 850], [900, 700], [420, 860], [320, 568], [667, 375], [667, 375, true]]) for (const u of [1, 0]) {
    const g = reopen(sized(w, h), { u, dock });
    const turns = [];
    for (let deg = 0; deg < 360; deg += 3) turns.push([2, 3 * D2R]);
    for (const [i, [ax, a]] of turns.entries()) {
      g.play((ax, a) => mapTurn(ax, a), ax, a); g.frames(1);
      const s = look(g), c = s.core, hd = s.heading, at = `${w} by ${h}${dock ? ' from the dock' : ''}, ${u ? 'gate network' : 'whole galaxy'}, rolled ${3 * (i + 1)} degrees`;
      assert.ok(c.y >= hd.y + hd.h + 20 - 0.5, `${at}: the mark (y ${c.y.toFixed(1)}) is at least 20 px below the heading's foot (${(hd.y + hd.h).toFixed(1)})`);
      assert.ok(apart(c.box, hd), `${at}: the core's words ${JSON.stringify(c.box)} lie over the heading ${JSON.stringify(hd)}`);
      // the scale (rule 22) is placed beside the core's marker (rule 18): where it lies in the view, neither the core's words nor its
      // cross-hair lie over its words or bar. Windows smaller than these are not tried: rule 24 comes first there.
      if (u && h >= 560 && !apart(s.scale, s.clear, 0)) {
        assert.ok(apart(c.box, s.scale), `${at}: the core's words ${JSON.stringify(c.box)} lie over the scale ${JSON.stringify(s.scale)}`);
        assert.ok(apart(mark(c), s.scale), `${at}: the core's cross-hair (${c.x.toFixed(0)}, ${c.y.toFixed(0)}) lies over the scale ${JSON.stringify(s.scale)}`);
        beside++;
      }
      looked++; if (s.inClear(c.x, c.y) && c.box.h >= 40) inPlace++; else onEdge++;
    }
  }
  assert.ok(looked >= 900 && inPlace >= 20 && onEdge >= 20, `${looked} views were looked at, the core in place in ${inPlace} and on the edge in ${onEdge}`);
  assert.ok(beside >= 300, `${beside} views had the scale in sight beside the core`);
});
