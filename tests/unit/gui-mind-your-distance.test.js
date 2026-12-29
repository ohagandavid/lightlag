'use strict';
// Mind your distance, the rules of tests/stories/mind-your-distance.feature about where things stand on
// the screen (js/gui/hud/marks.js and the target readout in js/gui/hud/tactical.js, so the whole page
// is loaded): how a ring's line is drawn, where its words stand, which words are left out, where the
// Tactician's line is, and the third line of the readout's row. The other rules are in
// mind-your-distance.test.js. A rule with a part in each file is titled with the rule where most of it
// is, and its other part has a plain title here.
// The canvas of a page in jsdom draws nothing and remembers nothing, so a test that must read what a
// function draws runs that function's own script again with a recording canvas in its place (drawn()).
const fs = require('fs'), path = require('path');
const test = require('node:test'), assert = require('node:assert/strict');
const { load, ROOT } = require('../harness');

// A new captain in galaxy 21, cast off, with a Tactical HUD and a Tactician, a 1600 by 900 window, and
// the camera on her ship at the zoom of the HUD's start.
function page() {
  const g = load({ width: 1600, height: 900 });
  g.run('startNew(21); UI.close(); ACT.undock(); runCheat("hud tactical"); runCheat("crew tactician");');
  g.run(`var T = {
    clear() { F.ents = []; F.roids = []; F.spawnT = 1e9; F.msgs = []; F.target = null; P.vx = 0; P.vy = 0; CAM.x = P.x; CAM.y = P.y; CAM.z = 0.8; },
    // a calm ship of a people (its own name for a trader), dx and dy metres from the captain
    ship(fac, dx, dy = 0) {
      const e = spawnNPC(civOf(fac).id, 'trader', 'gate');
      e.x = P.x + dx; e.y = P.y + dy; e.vx = 0; e.vy = 0; e.hostP = false; e.enemy = null; e.dest = null; e.wp = { x: e.x, y: e.y };
      return e;
    },
    // the ship whose ring's point nearest the captain stands ox, oy pixels from her on the screen
    at(fac, ox, oy) {
      const d = Math.hypot(ox, oy) / CAM.z + SP[fac].manners.r;
      return T.ship(fac, ox / Math.hypot(ox, oy) * d, oy / Math.hypot(ox, oy) * d);
    },
    // where the layout puts a ship's mark
    layout(e) {
      const l = markLayout().find(l => l.m.e === e);
      return l ? { x: l.x, y: l.y, r: l.r, text: l.text, tx: l.tx, ty: l.ty, words: l.m.words, kind: l.m.kind } : null;
    },
    centre() { return w2s(P.x, P.y); }
  };`);
  g.run('T.clear()');
  return g;
}
// What a function of the page's HUD scripts draws on a recording canvas: its text, [what, x, y] in order,
// and what it returns. The scripts are run again inside a function that has the recorder for its ctx.
function drawn(g, files, fn, ...args) {
  const src = files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  return g.play((src, fn, args) => {
    const texts = [], any = new Proxy(function () { }, { get: () => any, apply: () => any });
    const ctx = new Proxy({}, {
      get: (t, k) => k === 'fillText' ? (s, x, y) => texts.push([String(s), x, y]) : k === 'measureText' ? () => ({ width: 50 }) : k in t ? t[k] : any,
      set: (t, k, v) => { t[k] = v; return true; }
    });
    const run = new Function('ctx', 'args', 'function wrapClip(t, x, y) { ctx.fillText(t, x, y); }\n' + src + '\nreturn ' + fn + '(...args);');
    const ret = run(ctx, args);
    return { texts, ret };
  }, src, fn, args);
}
const HUD = ['js/gui/hud/tactical.js', 'js/gui/hud/marks.js'];
// a rectangle of hudBoxes() as [left, top, right, bottom], whatever it calls its sides
const rect = b => { const x = b.x ?? b.left, y = b.y ?? b.top; return [x, y, x + (b.w ?? b.width ?? b.right - x), y + (b.h ?? b.height ?? b.bottom - y)]; };
const under = (boxes, x, y) => boxes.some(b => { const [l, t, r, d] = rect(b); return x >= l && x <= r && y >= t && y <= d; });

test('A ring\'s line is measured on the screen, the same at every zoom: solid 2.5 px, dashes of 14 px with gaps of 8, or dots of 3.5 px, 9 px apart, over a dark underlay, and 5 px when red', () => {
  const g = page();
  const looks = g.play(() => {
    const out = {};
    for (const z of [0.3, 0.8, 2]) {
      CAM.z = z;
      out[z] = ['proximity', 'hail', 'speed', 'weapons'].flatMap(kind => ['calm', 'red'].map(state => [kind + ' ' + state, markLook({ kind, state, r: 300 })]));
    }
    return out;
  });
  assert.deepEqual(looks[0.3], looks[0.8], 'the same at zoom 0.3 and 0.8'); assert.deepEqual(looks[2], looks[0.8], 'and at 2');
  const by = Object.fromEntries(looks[0.8]);
  const solid = by['proximity calm'], dashed = by['speed calm'], dotted = by['weapons calm'];
  assert.equal(solid.width, 2.5); assert.deepEqual(solid.dash || [], []); assert.deepEqual(by['hail calm'], solid, 'a no-go zone is solid either way');
  assert.equal(dashed.width, 2.5); assert.deepEqual(dashed.dash, [14, 8]);
  assert.equal(dotted.width, 3.5); assert.equal(dotted.cap, 'round');
  // dots 9 px apart, middle to middle: a zero-length dash with round caps, 9 px to the pattern
  assert.deepEqual(dotted.dash, [0, 9], 'dots 9 px apart');
  for (const kind of ['proximity', 'speed', 'weapons']) {
    const calm = by[kind + ' calm'], red = by[kind + ' red'];
    assert.equal(red.width, 5, kind + ' red is 5 px'); assert.deepEqual(red.dash, calm.dash, 'with the kind\'s own pattern'); assert.equal(red.cap, calm.cap);
  }
});

test('A calm mark\'s words stand on its ring at the point nearest the captain\'s ship, and are left out where that point is off the screen or under one of the HUD\'s boxes', () => {
  const g = page();
  const r = g.play(() => {
    const out = {};
    const s = T.centre(); out.centre = [s.x, s.y];
    T.clear(); out.east = T.layout(T.at('quiet', 200, 0));
    T.clear(); out.diag = T.layout(T.at('quiet', -150, -100));
    T.clear(); out.off = T.layout(T.at('quiet', 1200, 0));
    out.boxes = hudBoxes();
    return out;
  });
  assert.equal(r.east.text, r.east.words, 'the words the mark carries');
  assert.ok(Math.abs(r.east.tx - (r.centre[0] + 200)) < 1 && Math.abs(r.east.ty - r.centre[1]) < 1, 'on the ring, on the line to her ship: ' + JSON.stringify(r.east));
  assert.ok(Math.abs(r.diag.tx - (r.centre[0] - 150)) < 1 && Math.abs(r.diag.ty - (r.centre[1] - 100)) < 1, 'and so from any side');
  assert.equal(r.off.text, null, 'off the screen');
  assert.ok(Number.isFinite(r.off.r) && r.off.r > 0);
  assert.ok(r.boxes.length > 0, 'the HUD has boxes');
  // one ship for each box, its words' point at the box's middle
  for (const b of r.boxes) {
    const [l, t, rt, d] = rect(b), mx = (l + rt) / 2, my = (d + t) / 2;
    const w = g.play((mx, my) => { T.clear(); const c = T.centre(); return T.layout(T.at('quiet', mx - c.x, my - c.y)); }, mx, my);
    assert.equal(w.text, null, `under the box at ${l},${t}`);
  }
  // and where nothing stands the words are shown
  const free = g.play(() => { T.clear(); const l = T.layout(T.at('quiet', 200, 0)); return { text: l.text, boxes: hudBoxes() }; });
  assert.ok(free.text && !under(free.boxes, r.centre[0] + 200, r.centre[1]), 'a free spot has its words');
});

test('Of two rings whose words would overlap, only the nearer carries them', () => {
  const g = page();
  const r = g.play(() => {
    T.clear(); const a = T.at('quiet', 144, 0), b = T.at('quiet', 160, 0);
    const near = { a: T.layout(a).text, b: T.layout(b).text };
    T.clear(); const b2 = T.at('quiet', 160, 0), a2 = T.at('quiet', 144, 0);
    const swapped = { a: T.layout(a2).text, b: T.layout(b2).text };
    T.clear(); const e = T.at('quiet', 144, 0), w = T.at('quiet', -144, 0);
    return { near, swapped, apart: [T.layout(e).text, T.layout(w).text] };
  });
  assert.ok(r.near.a && r.near.b === null, 'the nearer ring keeps its words: ' + JSON.stringify(r.near));
  assert.ok(r.swapped.a && r.swapped.b === null, 'whichever was made first');
  assert.ok(r.apart[0] && r.apart[1], 'rings on opposite sides both keep theirs');
});

test('A passing mark\'s ring is 1 px thin, in its kind\'s own colour and pattern', () => {
  const g = page();
  const r = g.play(() => Object.fromEntries(['proximity', 'speed', 'weapons'].map(kind => [kind, { calm: markLook({ kind, state: 'calm' }), passes: markLook({ kind, state: 'passes' }) }])));
  for (const kind of ['proximity', 'speed', 'weapons']) {
    assert.equal(r[kind].passes.width, 1, kind);
    assert.equal(r[kind].passes.col, r[kind].calm.col); assert.deepEqual(r[kind].passes.dash, r[kind].calm.dash); assert.equal(r[kind].passes.cap, r[kind].calm.cap);
  }
});

test('The Tactician\'s line is drawn 40 px under the captain\'s ship and counts the other marks after it, on a dark plate', () => {
  const g = page();
  g.run('T.clear(); T.ship("quiet", 200); T.ship("vashti", 300); T.ship("vashti", 350, 10);');
  const r = drawn(g, HUD, 'drawTacLine'), s = g.run('T.centre()'), line = g.run('tacLine().text');
  const main = r.texts.find(t => t[0].includes(line));
  assert.ok(main, `the line "${line}" is drawn: ` + JSON.stringify(r.texts));
  assert.ok(Math.abs(main[2] - (s.y + 40)) <= 12, `40 px under her ship's middle (${s.y}): ${main[2]}`);
  assert.ok(r.texts.some(t => t[0].includes('+2 more')), 'the others are counted');
  g.run('T.clear()');
  assert.deepEqual(drawn(g, HUD, 'drawTacLine').texts, [], 'with nothing to say, nothing is drawn');
});

test('The target readout\'s row for a Sweep-shy ship is taller, and has "Do not scan" as its third line', () => {
  const g = page();
  g.run('T.clear(); var oru = T.ship("oru", 900), human = T.ship("human", 600); F.target = human;');
  const plain = drawn(g, HUD.slice(0, 1), 'drawTacBox', 0, 0, 280);
  g.run('F.target = oru;');
  const sweep = drawn(g, HUD.slice(0, 1), 'drawTacBox', 0, 0, 280);
  assert.ok(sweep.ret > plain.ret, `the box is taller with the third line: ${sweep.ret} against ${plain.ret}`);
  assert.ok(sweep.texts.some(t => t[0] === 'Do not scan'), 'the third line: ' + JSON.stringify(sweep.texts.map(t => t[0])));
  assert.ok(!plain.texts.some(t => t[0] === 'Do not scan'));
});
