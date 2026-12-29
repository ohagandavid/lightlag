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

// A new captain in galaxy 21, cast off, with a Tactical HUD and a Tactician, a window of 1600 by 900 (or as told), and
// the camera on her ship at the zoom of the HUD's start.
function page(width = 1600, height = 900) {
  const g = load({ width, height });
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
// every script of the HUD's folder, in the order the page loads them
const HUD_ALL = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/src="(js\/gui\/hud\/[^"]+\.js)"/g)].map(m => m[1]);
// A letter of the HUD's fonts is this many em wide, in the stand-in the canvas of a test measures with. The feed's own
// font (14 px) then has a letter 5.45 px wide: the longest custom ("Tactician: ..." of the Kiriit, 99 letters) just fits
// 560 px, and 86 letters or more do not fit the 464 px that is 55% of a phone's width.
const EM = 5.45 / 14;
// What a call of the HUD scripts draws on a recording canvas, as the page's own functions would: the text it writes
// ([what, x, y, font] in order), the plates it fills ([x, y, w, h, fill]), the clips of wrapClip ([what, x, y, width]),
// and what `body` returns (it may call drawHUD(), drawMarks(), hudBoxes(), and read rec). The scripts are run again
// inside a function with the recorder for its ctx, so a width is measured the same by what draws and what boxes.
function sketch(g, body) {
  const src = HUD_ALL.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  return g.play((src, body, em) => {
    const rec = { texts: [], rects: [], clips: [] }, any = new Proxy(function () { }, { get: () => any, apply: () => any });
    const px = f => +(/(\d+(?:\.\d+)?)px/.exec(f) || [0, 12])[1];
    const ctx = new Proxy({}, {
      get: (t, k) => k === 'fillText' ? (s, x, y) => rec.texts.push([String(s), x, y, t.font])
        : k === 'fillRect' ? (x, y, w, h) => rec.rects.push([x, y, w, h, t.fillStyle])
        : k === 'measureText' ? s => ({ width: String(s).length * px(t.font) * em }) : k in t ? t[k] : any,
      set: (t, k, v) => { t[k] = v; return true; }
    });
    const run = new Function('ctx', 'rec', 'function wrapClip(t, x, y, w) { rec.clips.push([String(t), x, y, w, ctx.font]); ctx.fillText(t, x, y); }\n' + src + '\n' + body);
    const ret = run(ctx, rec);
    return Object.assign(rec, { ret });
  }, src, body, EM);
}
// the width of a text in the font it was drawn in
const width = (text, font) => text.length * +(/(\d+(?:\.\d+)?)px/.exec(font) || [0, 12])[1] * EM;
// the boxes that hold the point
const at = (boxes, x, y) => boxes.filter(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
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
  assert.equal(main[2], s.y + 40, `40 px under her ship's middle (${s.y}): ${main[2]}`);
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
  assert.equal(sweep.texts[2] && sweep.texts[2][0], 'Do not scan', 'the third text of the row, after its name and its role and distance: ' + JSON.stringify(sweep.texts.map(t => t[0])));
  assert.ok(!plain.texts.some(t => t[0] === 'Do not scan'));
});

// ---------- the HUD's boxes are as big as what is drawn (js/gui/hud/marks.js hudBoxes, js/gui/hud/hud.js drawHUD) ----------
// The words of a mark stand clear of the HUD's own readouts, so a box that is too big hides a mark where nothing is drawn,
// and one too small lets words fall on a readout. Each test draws the HUD on a recording canvas and sets what was written
// against hudBoxes(), measured by the same stand-in.

test('The message feed has one box for each line shown, as wide as its text', () => {
  const g = page();
  const lines = ['Short.', 'A line of middling length for the feed.', 'A long line, the kind a Tactician reads out: always hail before you come within three hundred and eighty metres of them.'];
  g.run(`F.msgs = []; for (const t of ${JSON.stringify(lines)}) F.msgs.push({ text: t, col: '#fff', t: F.t });`);
  const r = sketch(g, 'drawHUD(); return hudBoxes();');
  const feed = r.clips.filter(c => lines.includes(c[0]));
  assert.equal(feed.length, 3, 'the three lines are drawn: ' + JSON.stringify(r.clips.map(c => c[0])));
  feed.forEach(([text, x, y, w, font]) => {
    const tw = Math.min(width(text, font), w), mine = at(r.ret, x + tw / 2, y - 5);
    assert.equal(mine.length, 1, `one box holds the line "${text.slice(0, 20)}"`);
    const b = mine[0];
    assert.ok(b.x <= x && b.x + b.w >= x + tw, `it is as wide as its text: box ${b.x}..${b.x + b.w}, text ${x}..${x + tw}`);
    assert.ok(b.x + b.w <= x + tw + 14, `and no wider: box ends at ${b.x + b.w}, text at ${x + tw}`);
    assert.ok(b.h <= 26, `and one line high: ${b.h}`);
    for (const o of feed) if (o !== feed.find(c => c[0] === text)) assert.ok(!at([b], x, o[2] - 5).length, 'it holds no other line');
  });
});

test('The system\'s name and the lines under it have a box as wide as the longest of them, and so do the bars and the lines under them', () => {
  const g = page();
  g.run('F.msgs = [];');
  const r = sketch(g, 'drawHUD(); return hudBoxes();');
  const group = (inGroup, where) => {
    const lines = r.texts.filter(t => t[1] === 18 && inGroup(t[2])), edge = Math.max(...lines.map(t => 18 + width(t[0], t[3])));
    assert.ok(lines.length >= 3, `${where}: its lines are drawn`);
    const mine = at(r.ret, 18, lines[0][2] - 4);
    assert.equal(mine.length, 1, `${where}: one box holds its first line`);
    const b = mine[0];
    for (const t of lines) assert.ok(b.x <= 18 && b.x + b.w >= 18 + width(t[0], t[3]) && b.y <= t[2] - 8 && b.y + b.h >= t[2], `${where}: it holds "${t[0].slice(0, 24)}"`);
    assert.ok(b.x + b.w <= edge + 24, `${where}: as wide as the longest line, not wider: box ends at ${b.x + b.w}, the line at ${edge}`);
    return b;
  };
  group(y => y < 100, 'the system');
  const bars = r.rects.filter(p => p[4] === 'rgba(10,14,28,0.7)');
  assert.equal(bars.length, 3, 'three bars');
  const b = group(y => y >= bars[0][1] + 20, 'the bars');
  assert.ok(b.x + b.w >= bars[0][0] + bars[0][2], 'and the bars themselves');
});

test('At 844 by 390 the message feed is wide enough for every people\'s custom to be drawn whole, and its boxes follow', () => {
  const g = page(844, 390);
  const said = g.play(() => MAJOR.filter(k => SP[k].etiqText).map(k => `Tactician: ${SP[k].etiqText}`));
  assert.equal(said.length, 10);
  g.run(`F.msgs = []; for (const t of ${JSON.stringify(said)}) F.msgs.push({ text: t, col: '#ffe28a', t: F.t });`);
  const r = sketch(g, 'drawHUD(); return hudBoxes();');
  const feed = r.clips.filter(c => said.includes(c[0]));
  assert.equal(feed.length, 10);
  const cut = feed.filter(([text, , , w, font]) => width(text, font) > w).map(c => c[0].slice(11, 40));
  assert.deepEqual(cut, [], 'no custom is cut short');
  // and the boxes follow: the longest line's box is as wide as that line
  const [text, x, y, w, font] = feed.find(c => c[0].length === 99);
  const b = at(r.ret, x + 10, y - 5)[0];
  assert.ok(b && b.x + b.w >= x + width(text, font) && b.x + b.w <= x + width(text, font) + 14, `its box fits it: ${b && b.x + b.w}`);
});

test('The plate under a mark\'s words slides sideways to stay on the screen, in the box and in the drawing, while the ring\'s point stays where it was', () => {
  const g = page();
  const r = g.play(() => {
    const out = {}, c = T.centre();
    for (const [side, ox] of [['right', 785], ['left', -785], ['middle', 200]]) {
      T.clear(); const e = T.at('quiet', ox, 0), l = markLayout().find(l => l.m.e === e);
      out[side] = { tx: l.tx - c.x, ty: l.ty - c.y, text: l.text, box: l.box };
    }
    return out;
  });
  const W = 1600;
  for (const side of ['right', 'left']) assert.ok(r[side].text && r[side].box, `${side}: the words are kept: ` + JSON.stringify(r[side]));
  assert.equal(r.right.tx, 785); assert.equal(r.left.tx, -785); assert.equal(r.right.ty, 0, 'the ring\'s point is not moved');
  assert.equal(r.right.box.x + r.right.box.w, W - 2, 'the plate ends 2 px from the right edge');
  assert.equal(r.left.box.x, 2, 'and 2 px from the left');
  assert.equal(r.middle.box.x + r.middle.box.w / 2, 800 + 200, 'a plate on the screen is centred on the point as ever');
  // and the drawing puts its plate where the box has it
  for (const [side, ox] of [['right', 785], ['left', -785]]) {
    g.run('T.clear(); T.at("quiet", ' + ox + ', 0);');
    const d = sketch(g, 'drawMarks(); return null;');
    const words = d.texts.find(t => /^No-go 320 m$/.test(t[0])), plate = d.rects.filter(p => p[4] === 'rgba(4,6,14,0.72)').pop();
    assert.ok(words && plate, `${side}: the words and their plate are drawn: ` + JSON.stringify(d.texts));
    assert.ok(plate[0] >= 2 - 1e-6 && plate[0] + plate[2] <= W - 2 + 1e-6, `${side}: the plate stays on the screen: ${plate[0]}..${plate[0] + plate[2]}`);
    assert.ok(Math.abs(plate[0] + plate[2] / 2 - words[1]) < 1e-6, `${side}: and the words are in its middle`);
  }
});

test('The 3 rows of hints at the lower right have 1 box that holds each of them as drawn and is no more than 14 px bigger on any side, at 1600 by 900 and at 844 by 390, and where they are squeezed (700 by 390)', () => {
  for (const [w, h] of [[1600, 900], [844, 390], [700, 390]]) {
    const g = page(w, h);
    g.run('runCheat("hud mining");');
    const r = sketch(g, 'drawHUD(); return { boxes: hudBoxes(), rows: hintRows(), hw: hintWidth() };');
    const where = `at ${w} by ${h}`;
    assert.equal(r.ret.rows.length, 3, `${where}: three rows`);
    // each row is drawn right-aligned at VW - 14, squeezed to hintWidth(), its baseline 16 px under the one before
    const drawn = r.ret.rows.map(text => {
      const t = r.texts.find(t => t[0] === text);
      assert.ok(t, `${where}: the row "${text.slice(0, 20)}" is drawn`);
      const dw = Math.min(width(text, t[3]), r.ret.hw);
      return [t[1] - dw, t[2] - 12, t[1], t[2] + 3];
    });
    const need = [Math.min(...drawn.map(d => d[0])), Math.min(...drawn.map(d => d[1])), Math.max(...drawn.map(d => d[2])), Math.max(...drawn.map(d => d[3]))];
    const holds = r.ret.boxes.filter(b => { const [l, t, rt, d] = rect(b); return l <= need[0] && t <= need[1] && rt >= need[2] && d >= need[3]; });
    assert.equal(holds.length, 1, `${where}: one box holds all 3 rows as drawn (${need.map(Math.round)}): ` + JSON.stringify(r.ret.boxes.map(rect)));
    const [l, t, rt, d] = rect(holds[0]);
    assert.ok(need[0] - l <= 14 && need[1] - t <= 14 && rt - need[2] <= 14 && d - need[3] <= 14, `${where}: no more than 14 px bigger on any side: box ${[l, t, rt, d].map(Math.round)}, rows ${need.map(Math.round)}`);
  }
});

test('A line under the bars that is squeezed to readoutWidth() has a box that ends there, not at the text\'s full width', () => {
  const g = page(480, 390);
  const r = sketch(g, 'drawHUD(); return { boxes: hudBoxes(), rw: readoutWidth(), stat: statLines() };');
  const squeezed = r.ret.stat.filter(l => width(l.t, l.font) > r.ret.rw);
  assert.ok(squeezed.length > 0, 'a line under the bars is wider than readoutWidth() (' + r.ret.rw + '): ' + JSON.stringify(r.ret.stat.map(l => width(l.t, l.font))));
  const full = Math.max(...squeezed.map(l => width(l.t, l.font))), line = squeezed[0];
  const mine = at(r.ret.boxes, 18, line.y - 4);
  assert.equal(mine.length, 1, 'one box holds the squeezed line');
  const end = mine[0].x + mine[0].w;
  assert.ok(end >= 18 + r.ret.rw, `it holds the line as drawn: ends at ${end}, the line at ${18 + r.ret.rw}`);
  assert.ok(end <= 18 + r.ret.rw + 24, `and ends within 24 px of readoutWidth(): ${end} against ${18 + r.ret.rw}`);
  assert.ok(end < 18 + full, `not at the text's full width: ${end} against ${18 + full}`);
});
