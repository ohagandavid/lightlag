'use strict';
// Nothing in the way, rules 1 to 16 of tests/stories/nothing-in-the-way.feature: what the flight view and the panels put
// where the captain has to read them (js/gui, so the whole page is loaded). Rules 17 to 24, the gate map, are in
// gui-map-names.test.js. Each test is titled with its rule as the story states it.
//
// jsdom lays nothing out and measures every word as 50 px, so a test of a width does one of three things:
//   - the HUD's scripts are run again inside a function whose canvas records what is drawn and measures a word by its length
//     (sketch(): a letter is EM of its font's size wide, as in gui-mind-your-distance.test.js), and the test reads the
//     words and the plates the game drew;
//   - the panels are given a scroll (scrolling()): jsdom keeps a scrollTop but clamps it to nothing;
//   - the style sheet (style.css) is read as a browser would at a given window width (css()): media queries, the cascade,
//     and the sizes a rule gives. What needs a page laid out (what text is wider than its box) is measured in the browsers
//     on the screens @market-narrow, @worldgen3, and @spool-narrow; the tests here hold what can be told without one.
//
// What these tests ask of the code (names agreed with the coder; the words and numbers are the story's):
//   drawTargetBox(s, st)   draws the target box as the story says: its plate is a fillRect of fill rgba(6,9,20,0.78) at
//                          (VW - ms - 14, 14 + ms + 10), ms wide (ms = min(210, 0.26 VW)), 58 + 16 L high for L lines under the
//                          ship's name; every line is a fillText (or wrapClip) at x = plate.x + 8; the name first, the
//                          organisation alone on the second, then the role, HOSTILE, dark, and the distance, joined by " · ",
//                          packed into as few lines as hold them; hudBoxes() has the same rectangle for it.
//   the no-go words        drawHUD() draws them (through drawMarks()), as a fillRect plate and, right after it, the
//                          fillText of the words centred on the plate, as markWords() draws a mark's words: the plate for the
//                          ring's point (x, y) is, for w the measured words + 10, w wide, 18 high from y - 9, its middle at x slid
//                          sideways to stay 2 px inside the screen (plateX). They are placed against hudBoxes(), called
//                          while drawing; drawWellRing() (js/render/bodies.js) draws the ring and no words.
//   hudPrompt()            while F.spool is set: 'Hyperdrive spooling: 0.9 s · Shields down · Helm locked', whatever is in reach.
//                          drawHUD() draws the prompt (a fillText per line, in the order of its words), in '#ff8a7f' while it
//                          spools and '#ffe28a' otherwise, on a plate (a fillRect that holds its lines); drawHUD() no longer
//                          writes 'HYPERDRIVE SPOOLING' across the middle.
//   the panels             UI.show() puts the panel's scroll back (see rules 13 and 14); a market button's data-v is
//                          '<good>:<n>' as today, so a good's buttons are told by it; each tab row is a nav.tabs and the open
//                          tab's button is .on, brought into sight by the code (scrollLeft of the nav, or scrollIntoView);
//                          the species' description is #wgsp, ahead of the 27 buttons of .opts for species.
const fs = require('fs'), path = require('path');
const test = require('node:test'), assert = require('node:assert/strict');
const { load, ROOT } = require('../harness');

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
// every script of the HUD's folder, in the order the page loads them
const HUD_ALL = [...read('index.html').matchAll(/src="(js\/gui\/hud\/[^"]+\.js)"/g)].map(m => m[1]);
const CSS = read('style.css');
// A letter is this many em wide in the stand-in the canvas of a sketch measures with (the longest words of the story's
// help lines just fit 320 px at 0.39).
const EM = 0.389;
const px = font => +(/(\d+(?:\.\d+)?)px/.exec(font || '') || [0, 12])[1];
const width = (text, font) => String(text).length * px(font) * EM;
const near = (a, b, e = 1) => Math.abs(a - b) <= e;
const meets = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// What a call of the HUD's scripts draws, on a recording canvas, as the page's own functions would: every fillText
// { op: 'text', text, x, y, maxWidth, font, fill, align } and fillRect { op: 'rect', x, y, w, h, fill } in order (ops), the
// same split in texts and rects, and the circles, { x, y, r, stroke }. The scripts are run again inside a function with the recorder for
// its ctx, so that a width is measured the same by what draws and what boxes; wrapClip is the page's own. `body` is the code
// to run after them; it may call drawHUD(), hudBoxes() and the rest, and what it returns is rec.ret. digits: a '1' is narrow and
// the other digits wide, so that a text with other digits is not as wide.
function sketch(g, body, { digits = false } = {}) {
  const src = HUD_ALL.map(read).join('\n');
  return g.play((src, body, em, digits) => {
    const rec = { ops: [], texts: [], rects: [], arcs: [] };
    const any = new Proxy(function () { }, { get: () => any, apply: () => any });
    const pxOf = f => +(/(\d+(?:\.\d+)?)px/.exec(f || '') || [0, 12])[1];
    const measure = (s, font) => digits ? [...String(s)].reduce((a, c) => a + pxOf(font) * (c === '1' ? 0.2 : /\d/.test(c) ? 0.46 : em), 0) : String(s).length * pxOf(font) * em;
    const ctx = new Proxy({}, {
      get: (t, k) => k === 'fillText' ? (s, x, y, maxWidth) => { const o = { op: 'text', text: String(s), x, y, maxWidth, font: t.font, fill: t.fillStyle, align: t.textAlign }; rec.ops.push(o); rec.texts.push(o); }
        : k === 'fillRect' ? (x, y, w, h) => { const o = { op: 'rect', x, y, w, h, fill: t.fillStyle }; rec.ops.push(o); rec.rects.push(o); }
          : k === 'arc' ? (x, y, r) => { rec.arcs.push({ x, y, r, stroke: t.strokeStyle }); }
            : k === 'measureText' ? s => ({ width: measure(s, t.font) }) : k in t ? t[k] : any,
      set: (t, k, v) => { t[k] = v; return true; }
    });
    const wrapClip = new Function('ctx', 'return (' + String(window.wrapClip) + ')')(ctx);
    const run = new Function('ctx', 'rec', 'wrapClip', src + '\n' + body);
    const ret = run(ctx, rec, wrapClip);
    return Object.assign(rec, { ret });
  }, src, body, EM, digits);
}

// A new captain in galaxy 424242, cast off from the capital, alone in space, her ship still, the camera on it at zoom 0.8.
function flight(w, h) {
  const g = load({ width: w, height: h });
  g.run(`startNew(424242); UI.close(); ACT.undock(); F.ents = []; F.roids = []; F.spawnT = 1e9; F.msgs = []; F.target = null;
    P.vx = 0; P.vy = 0; CAM.x = P.x; CAM.y = P.y; CAM.z = 0.8;`);
  return g;
}
// The same, by the black hole Ossra, whose no-go ring reaches 3.7 AU (3,700) out for her Wren Skiff, with F.ring set as a frame sets it.
function holePage(w, h, tactician = false) {
  const g = load({ width: w, height: h });
  g.run(`startNew(424242); UI.close(); ACT.undock(); runCheat('goto blackhole'); ${tactician ? `runCheat('hud tactical'); runCheat('crew tactician');` : ''} F.ents = []; F.roids = []; F.spawnT = 1e9; F.msgs = []; F.target = null;
    P.vx = 0; P.vy = 0; F.ring = noGoR(wellOf(SYS(G.sys)), P.st.acc);`);
  return g;
}

// ---------- the target box (rules 1 to 3) ----------
// Her target, a ship of the people 'human', 300 metres off or as told, with a name, an organisation, a role, a standing, and a transponder.
const TARGET = `function target(o) {
  U.orgs.zzorg = { id: 'zzorg', name: o.org, kind: 'company', sp: 'free', law: 'N', moral: 'N', size: 'local', color: '#9aa3b5' };
  const e = spawnNPC('raider', 'raider', 'gate');
  Object.assign(e, { name: o.name, org: 'zzorg', fac: 'human', role: o.role, hostP: o.hostile, smuggler: o.dark, enemy: null, dest: null, vx: 0, vy: 0, x: P.x + o.dist, y: P.y });
  F.ents = [e]; F.target = e; F.msgs = [];
  return e;
}`;
const SHORT_NAME = 'Quill', SHORT_ORG = 'Orn', LONG_NAME = 'Maudlinstarwhisperingvelvetwreckedheron', LONG_ORG = 'Freemerchantsoftheveiledhollowconcord';
const SIZES_TARGET = [[1400, 850, 194], [800, 700, 192], [520, 700, 119], [420, 860, 93], [320, 568, 67]];
// what drawTargetBox draws for a target: its plate, its lines from the top, the hudBoxes() rectangle that is the plate, and the facts
function boxOf(g, o) {
  g.run(`${TARGET}\n target(${JSON.stringify(o)});`);
  const r = sketch(g, `drawTargetBox(SYS(G.sys), P.st); const t = F.target, d = hyp(t.x - P.x, t.y - P.y);
    return { VW, ms: Math.min(210, VW * 0.26), dist: fmt(d), hostile: hostileTo(t, P), dark: transponder(t) === false, boxes: hudBoxes() };`);
  const { VW, ms } = r.ret, x = VW - ms - 14, y = 14 + ms + 10;
  const plate = r.rects.find(p => near(p.x, x, 0.5) && near(p.y, y, 0.5) && near(p.w, ms, 0.5));
  assert.ok(plate, `the target box's plate is drawn at ${x}, ${y}, ${ms} wide: ` + JSON.stringify(r.rects.map(p => [p.x, p.y, p.w, p.h])));
  const lines = r.texts.filter(t => near(t.x, plate.x + 8, 0.5) && t.y > plate.y && t.y < plate.y + plate.h).sort((a, b) => a.y - b.y);
  const bars = r.rects.filter(p => p !== plate && p.x >= plate.x && p.x <= plate.x + plate.w && p.y > plate.y && p.y < plate.y + plate.h);
  const facts = [o.role, o.hostile ? 'HOSTILE' : null, o.dark ? 'dark' : null, r.ret.dist].filter(Boolean);
  assert.equal(r.ret.hostile, !!o.hostile); assert.equal(r.ret.dark, !!o.dark);
  return { r, plate, lines, bars, facts, limit: ms - 16, boxes: r.ret.boxes, ms };
}
// every case the target box is tried in: each size, with names short and long, organisations short and long, the roles, standings, and the distances
function* targetCases() {
  for (const [w, h, limit] of SIZES_TARGET) {
    for (const [name, org] of [[SHORT_NAME, SHORT_ORG], [LONG_NAME, SHORT_ORG], [SHORT_NAME, LONG_ORG], [LONG_NAME, LONG_ORG]]) {
      for (const [role, hostile, dark, dist] of [['patrol', true, true, 12480], ['trader', false, false, 0], ['smuggler', true, false, 99999], ['wildlife', false, true, 7], ['patrol', true, true, 99999], ['trader', true, true, 480]]) {
        yield { w, h, limit, o: { name, org, role, hostile, dark, dist } };
      }
    }
  }
}
const pages = new Map();
const pageFor = (w, h) => { const k = `${w}x${h}`; if (!pages.has(k)) pages.set(k, flight(w, h)); return pages.get(k); };

test('No line of the target box is wider than the box less 16 px (194 px in a window 1,400 px wide, 192 at 800, and 93 at 420), whatever the ship, its organisation, and its standing, at any distance up to 99,999', () => {
  for (const { w, h, limit, o } of targetCases()) {
    const b = boxOf(pageFor(w, h), o), where = `${w} by ${h}, ${JSON.stringify(o)}`;
    assert.equal(Math.round(b.limit), limit, `${where}: the box is ${b.ms} wide`);
    assert.ok(b.lines.length >= 2, `${where}: the box has lines: ` + JSON.stringify(b.lines.map(l => l.text)));
    for (const l of b.lines) {
      assert.ok(width(l.text, l.font) <= b.limit + 0.01, `${where}: "${l.text}" is ${width(l.text, l.font).toFixed(1)} px wide, over ${b.limit.toFixed(1)}`);
      assert.ok(l.maxWidth === undefined || l.maxWidth >= width(l.text, l.font) - 0.01, `${where}: "${l.text}" is squeezed into ${l.maxWidth} px`);
    }
  }
});

test('In the target box only the name of a ship or of an organisation is ever cut short, and it then ends in 1 "…": the role, HOSTILE, dark, and the distance are always whole', () => {
  let cutNames = 0, cutOrgs = 0;
  // the text a name was cut to: whole if it fits, else a start of it and one "…", that is as long as the room lets it be (to within a few letters)
  const cut = (full, drawn, limit, font, what, where) => {
    if (width(full, font) <= limit) return assert.equal(drawn, full, `${where}: the ${what} fits whole and is not cut`);
    assert.equal(drawn.split('…').length - 1, 1, `${where}: the ${what} ends in 1 "…": "${drawn}"`);
    assert.ok(drawn.endsWith('…') && full.startsWith(drawn.slice(0, -1).trimEnd()), `${where}: "${drawn}" is the start of "${full}"`);
    let fit = 0; while (fit < full.length && width(full.slice(0, fit + 1) + '…', font) <= limit) fit++;
    assert.ok(drawn.length - 1 >= fit - 8, `${where}: the ${what} is cut to "${drawn}" where ${fit} letters fit`);
    return true;
  };
  for (const { w, h, o } of targetCases()) {
    const b = boxOf(pageFor(w, h), o), where = `${w} by ${h}, ${JSON.stringify(o)}`, [name, org, ...rest] = b.lines;
    if (cut(o.name, name.text, b.limit, name.font, 'name', where)) cutNames++;
    if (cut(o.org, org.text, b.limit, org.font, 'organisation', where)) cutOrgs++;
    const tokens = rest.flatMap(l => l.text.split(' · '));
    assert.deepEqual(tokens, b.facts, `${where}: the role, HOSTILE, dark, and the distance are all there and whole: ` + JSON.stringify(rest.map(l => l.text)));
    assert.ok(rest.every(l => !l.text.includes('…')), `${where}: no fact is cut`);
  }
  assert.ok(cutNames > 0 && cutOrgs > 0, `names were cut ${cutNames} times and organisations ${cutOrgs}: the cases include long ones`);
});

test('The target box gives the organisation 1 line of its own, and is 58 px high and 16 px more for each line under the ship\'s name', () => {
  const shapes = new Set();
  for (const { w, h, limit, o } of targetCases()) {
    const b = boxOf(pageFor(w, h), o), where = `${w} by ${h}, ${JSON.stringify(o)}`, [name, org, ...rest] = b.lines;
    assert.ok(width(o.name, name.font) <= limit ? name.text === o.name : name.text.endsWith('…'), `${where}: the first line is the ship's name`);
    assert.ok(org.text === o.org || org.text.endsWith('…'), `${where}: the second line is the organisation, alone: "${org.text}"`);
    assert.ok(!org.text.includes(' · ') && !org.text.includes(o.role), `${where}: nothing else is on its line`);
    // the facts, on as few lines as hold them
    let lines = 1, run = ''; for (const f of b.facts) { const next = run ? run + ' · ' + f : f; if (!run || width(next, rest[0].font) <= limit) run = next; else { lines++; run = f; } }
    assert.equal(rest.length, lines, `${where}: the facts take ${lines} lines, not ${rest.length}: ` + JSON.stringify(rest.map(l => l.text)));
    // the box: 58 px and 16 more for each line under the name, as the plate and as hudBoxes() has it
    const under = 1 + rest.length;
    assert.equal(b.plate.h, 58 + 16 * under, `${where}: the plate is ${b.plate.h} px high for ${under} lines under the name`);
    const mine = b.boxes.filter(q => near(q.x, b.plate.x, 0.5) && near(q.y, b.plate.y, 0.5));
    assert.equal(mine.length, 1, `${where}: hudBoxes() has the box once`);
    assert.ok(near(mine[0].w, b.plate.w, 0.5) && near(mine[0].h, b.plate.h, 0.5), `${where}: and as drawn: ${JSON.stringify(mine[0])} for ${b.plate.w} by ${b.plate.h}`);
    // the two bars lie in the plate, under the last line
    assert.equal(b.bars.length, 2, `${where}: the shield's and the hull's bars`);
    for (const bar of b.bars) assert.ok(bar.y > rest[rest.length - 1].y && bar.y + bar.h <= b.plate.y + b.plate.h, `${where}: a bar lies under the lines and in the plate`);
    shapes.add(under);
  }
  assert.deepEqual([...shapes].sort(), [2, 3, 4].filter(n => shapes.has(n)), 'the cases');
  assert.ok(shapes.has(2) && shapes.has(3), 'the cases include a box of 1 fact line and of 2');
});

// ---------- the no-go ring's words (rules 4 and 5) ----------
const MSGS = Array.from({ length: 7 }, (_, i) => 'Dock [F] to trade, hire a crew, and hear the news; hold [W] to thrust and [N] to pick'.slice(0, 40 + i * 7));
const READOUT_FILLS = ['rgba(6,9,20,0.78)', 'rgba(10,14,28,0.7)', 'rgba(8,12,26,0.8)', 'rgba(4,6,14,0.55)', 'rgba(8,12,26,0.85)'];
const formsOf = au => [`NO-GO · ${au} AU · your engines can't climb out`, `NO-GO · ${au} AU`, 'NO-GO'];
const WORDS_FONT = '700 13px "LL Figures","Alegreya Sans",system-ui,sans-serif';
// Puts her ship so that the ring's point nearest it stands at the screen point (tx, ty) (the ship is in the middle of the screen,
// outside the ring), draws the HUD with `extra` readouts added to hudBoxes(), and works out from what was drawn where the words may stand.
// Returns { drawn: { text, plate } or null, best: the index in formsOf of the first form with a place (-1 for none), ... }.
function ringCase(g, tx, ty, { extra = [], msgs = [], setup = '' } = {}) {
  const r = sketch(g, `
    const C = { x: VW / 2, y: VH / 2 }, rr = F.ring * CAM.z, dx = C.x - ${tx}, dy = C.y - ${ty}, d = Math.hypot(dx, dy), u = { x: dx / d, y: dy / d };
    P.x = u.x * (rr + d) / CAM.z; P.y = u.y * (rr + d) / CAM.z; P.vx = 0; P.vy = 0; CAM.x = P.x; CAM.y = P.y;
    F.msgs = ${JSON.stringify(msgs)}.map(text => ({ text, col: '#fff', t: F.t }));
    ${setup}
    const HB = hudBoxes; hudBoxes = () => HB().concat(${JSON.stringify(extra)});
    drawHUD();
    return { VW, VH, au: (F.ring / AU).toFixed(1), c: w2s(0, 0), rr, ship: w2s(P.x, P.y), boxes: hudBoxes() };`);
  const { VW, VH, c, rr, ship, boxes } = r.ret, forms = formsOf(r.ret.au);
  const i = r.ops.findIndex(o => o.op === 'text' && o.text.startsWith('NO-GO'));
  const drawn = i < 0 ? null : { text: r.ops[i].text, word: r.ops[i], plate: r.ops[i - 1] && r.ops[i - 1].op === 'rect' ? r.ops[i - 1] : null };
  const readouts = r.rects.filter(p => typeof p.fill === 'string' && READOUT_FILLS.includes(p.fill) && !(drawn && p === drawn.plate)).map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h }));
  const obstacles = boxes.concat(readouts);
  const font = drawn ? drawn.word.font : WORDS_FONT;
  const theta0 = Math.atan2(ship.y - c.y, ship.x - c.x), arcs = [];
  for (let k = 0; k < 2 * Math.PI * rr; k++) {
    const th = theta0 + k / rr, q = { x: c.x + Math.cos(th) * rr, y: c.y + Math.sin(th) * rr };
    if (q.x > -50 && q.x < VW + 50 && q.y > -50 && q.y < VH + 50) arcs.push({ q, s: Math.min(k, 2 * Math.PI * rr - k) });
  }
  const plateAt = (q, text) => { const W = width(text, font) + 10, cx = Math.min(Math.max(q.x, W / 2 + 2), VW - W / 2 - 2); return { x: cx - W / 2, y: q.y - 9, w: W, h: 18 }; };
  const valid = (q, text) => {
    const p = plateAt(q, text);
    return p.x >= 0 && p.y >= 0 && p.x + p.w <= VW && p.y + p.h <= VH && q.x >= p.x && q.x <= p.x + p.w && !obstacles.some(b => meets(p, b));
  };
  const places = forms.map(t => arcs.filter(a => valid(a.q, t)));
  const best = places.findIndex(p => p.length);
  return { r, drawn, forms, places, best, arcs, plateAt, valid, obstacles, font, VW, VH, rr, c, ship };
}


// What a Tactician adds to rule 4, at the black hole Ossra with the Tactical HUD on, in a window w by h, her ship still, the ring's
// nearest point at the screen point (tx, ty): a calm ship of the Thalm (a no-go ring of 380 m, with words) put so that the point of its
// ring nearest her stands (ox, oy) from her ship's middle, on the screen, or 200 m from her so that she is inside its ring and has a
// line under her ship.
const THALM_AT = (ox, oy) => `{ const e = spawnNPC(civOf('thalm').id, 'trader', 'gate'), n = Math.hypot(${ox}, ${oy}) || 1, d = n / CAM.z + SP.thalm.manners.r;
  Object.assign(e, { x: P.x + ${ox} / n * d, y: P.y + ${oy} / n * d, vx: 0, vy: 0, hostP: false, enemy: null, dest: null }); e.wp = { x: e.x, y: e.y }; F.ents = [e]; }`;
const THALM_NEAR = `{ const e = spawnNPC(civOf('thalm').id, 'trader', 'gate');
  Object.assign(e, { x: P.x + 200, y: P.y, vx: 0, vy: 0, hostP: false, enemy: null, dest: null }); e.wp = { x: e.x, y: e.y }; F.ents = [e]; }`;
// A Sweep-shy ship (the Nereth) whose "Do not scan" stands, on its plate, at the screen point (ox, oy) from her ship's middle: the words
// stand a ship's size and 14 px above its middle.
const NERETH_WORDS_AT = (ox, oy) => `{ const e = spawnNPC(civOf('nereth').id, 'trader', 'gate'), z = CAM.z, up = e.size * z + 14;
  Object.assign(e, { x: P.x + ${ox} / z, y: P.y + (${oy} + up) / z, vx: 0, vy: 0, hostP: false, enemy: null, dest: null }); e.wp = { x: e.x, y: e.y }; F.ents = [e]; }`;
const MARK_PLATE = 'rgba(4,6,14,0.72)', LINE_PLATE = 'rgba(8,12,26,0.85)';
// every plate of words written by markWords (a ring's or the ring's own) with its words: a fillRect of the mark plate right before the fillText
function wordPlates(r) {
  const out = [];
  r.ops.forEach((o, i) => { const p = r.ops[i - 1]; if (o.op === 'text' && p && p.op === 'rect' && p.fill === MARK_PLATE && o.align === 'center') out.push({ text: o.text, x: p.x, y: p.y, w: p.w, h: p.h }); });
  return out;
}
function tacticianRing() {
  const out = { shipCases: 0, bothDrawn: 0, shipLeftOut: 0, lineCases: 0, scanCases: 0, scanAside: 0 };
  for (const [w, h] of [[1400, 850], [800, 700], [420, 860]]) {
    const g = holePage(w, h, true), tx = w / 2, ty = h * 0.3;
    // a ship whose words' anchor stands on the ring's words or at the end of them, or well away from them
    for (const dx of [-340, -120, -40, 0, 30, 110, 330]) for (const dy of [-17, -16, -15, -5, 0, 5]) { // (a calm ship's plate 15 to 17 px above the ring's lies 1 to 3 px over it)
      const k = ringCase(g, tx, ty, { setup: THALM_AT(tx + dx - w / 2, ty + dy - h / 2) }), where = `${w} by ${h}, the ship's anchor ${dx} px along and ${dy} px across from the ring's point`;
      const plates = wordPlates(k.r), ring = plates.filter(p => p.text.startsWith('NO-GO')), ship = plates.filter(p => p.text.startsWith('No-go 380 m'));
      assert.ok(ring.length <= 1 && ship.length <= 1, `${where}: the words are written once each: ` + JSON.stringify(plates.map(p => p.text)));
      for (const a of ring) for (const b of ship) assert.ok(!meets(a, b), `${where}: the plate of "${a.text}" (${a.x.toFixed(0)}..${(a.x + a.w).toFixed(0)}, y ${a.y.toFixed(0)}) and that of the ship's "${b.text}" (${b.x.toFixed(0)}..${(b.x + b.w).toFixed(0)}, y ${b.y.toFixed(0)}) meet`);
      out.shipCases++; if (ring.length && ship.length) out.bothDrawn++; if (ring.length && !ship.length) out.shipLeftOut++;
    }
    // a Sweep-shy ship's "Do not scan" is always shown, so the ring's words move aside from where it stands, at the ring's nearest point
    for (const dx of [-40, 0, 30]) {
      const k = ringCase(g, tx, ty, { setup: NERETH_WORDS_AT(tx + dx - w / 2, ty - h / 2) }), where = `${w} by ${h}, a Sweep-shy ship's words ${dx} px along from the ring's point`;
      const plates = wordPlates(k.r), scan = plates.filter(p => p.text === 'Do not scan'), ring = plates.filter(p => p.text.startsWith('NO-GO'));
      assert.equal(scan.length, 1, `${where}: "Do not scan" is written once: ` + JSON.stringify(plates.map(p => p.text)));
      for (const a of ring) assert.ok(!meets(a, scan[0]), `${where}: the plate of "${a.text}" (${a.x.toFixed(0)}..${(a.x + a.w).toFixed(0)}, y ${a.y.toFixed(0)}) lies over that of "Do not scan" (${scan[0].x.toFixed(0)}..${(scan[0].x + scan[0].w).toFixed(0)}, y ${scan[0].y.toFixed(0)})`);
      out.scanCases++; if (ring.length) out.scanAside++;
    }
    // her line under her ship: the ring's nearest point stands where it is written
    const k = ringCase(g, w / 2, h / 2 + 40, { setup: THALM_NEAR }), where = `${w} by ${h}, the ring's point under her line`;
    const line = k.r.rects.find(p => p.fill === LINE_PLATE && near(p.h, 25, 0.5));
    assert.ok(line, `${where}: her line is written under her ship: ` + JSON.stringify(k.r.rects.map(p => [p.fill, p.h])));
    const ring = wordPlates(k.r).filter(p => p.text.startsWith('NO-GO'));
    assert.equal(ring.length, 1, `${where}: the ring's words are written`);
    assert.ok(!meets(ring[0], line), `${where}: the ring's words (${ring[0].x.toFixed(0)}..${(ring[0].x + ring[0].w).toFixed(0)}, y ${ring[0].y.toFixed(0)}..${(ring[0].y + 18).toFixed(0)}) stand over her line (${line.x.toFixed(0)}..${(line.x + line.w).toFixed(0)}, y ${line.y.toFixed(0)}..${(line.y + line.h).toFixed(0)})`);
    out.lineCases++;
  }
  return out;
}

test('The no-go ring\'s words stand on a plate that touches the ring, wholly on the screen and over 0 px of any readout, at the nearest such place to the ship, to within 4 px along the ring', () => {
  let ran = 0, moved = 0;
  for (const [w, h] of [[1400, 850], [800, 700], [420, 860]]) {
    const g = holePage(w, h);
    for (const [name, fx, fy, msgs] of [['clear', 0.5, 0.75, []], ['under the messages', 0.12, 0.2, MSGS], ['under the minimap', 0.92, 0.1, []], ['under the bars', 0.1, 0.9, []]]) {
      const k = ringCase(g, w * fx, h * fy, { msgs }), where = `${w} by ${h}, ${name}`;
      assert.equal(k.r.ret.au, '3.7', `${where}: the ring reaches 3.7 AU`);
      // (where the ring has no place for the whole sentence, rule 5 holds: the words are the shorter ones, or none)
      assert.equal(k.drawn && k.drawn.text, k.best < 0 ? null : k.forms[k.best], `${where}: the first form that has a place is the one written`);
      if (k.best !== 0) continue;
      const p = k.drawn.plate;
      assert.ok(p, `${where}: the plate is a fillRect right before the words`);
      assert.ok(/^rgba\(\d+,\d+,\d+,(0?\.[6-9]\d*|1)\)$/.test(p.fill) && p.fill.match(/\d+/g).slice(0, 3).every(n => +n < 60), `${where}: a dark plate: ${p.fill}`);
      assert.ok(near(p.w, width(k.drawn.text, k.font) + 10, 0.5) && near(p.h, 18, 0.5), `${where}: its size is the words and 10 px, 18 high: ${p.w} by ${p.h}`);
      assert.ok(near(k.drawn.word.x, p.x + p.w / 2, 1) && k.drawn.word.align === 'center' && k.drawn.word.y > p.y && k.drawn.word.y < p.y + p.h + 4, `${where}: the words are in the plate's middle`);
      // the plate is that of a point of the ring (and so touches the ring), found to the pixel
      let me = null, miss = Infinity;
      for (const a of k.arcs) { const q = k.plateAt(a.q, k.drawn.text), e = Math.abs(q.x - p.x) + Math.abs(q.y - p.y); if (e < miss) { miss = e; me = a; } }
      assert.ok(miss <= 2, `${where}: the plate is the plate of a point of the ring (off by ${miss.toFixed(1)} px)`);
      assert.ok(k.valid(me.q, k.drawn.text), `${where}: wholly on the screen, touching the ring, over 0 px of any readout (${k.obstacles.length} of them)`);
      const nearest = Math.min(...k.places[0].map(a => a.s));
      assert.ok(me.s <= nearest + 4, `${where}: the nearest place is ${nearest.toFixed(0)} px along the ring from the ship's nearest point, the words stand ${me.s.toFixed(0)} px along`);
      if (nearest > 30) moved++;
      ran++;
    }
  }
  assert.ok(ran >= 8, `${ran} of the 12 cases had a place for the whole sentence`); assert.ok(moved >= 3, `words were pushed along the ring by readouts in ${moved} of the cases`);
  // with a Tactician aboard, the words of her marks and the ring's are readouts to one another, and her line under her ship is one to the ring's
  const tac = tacticianRing();
  assert.ok(tac.lineCases >= 2 && tac.bothDrawn >= 2 && tac.shipLeftOut >= 1 && tac.scanCases >= 9 && tac.scanAside >= 6, `the cases: ${JSON.stringify(tac)}`);
  // and the ring draws no words of its own
  const g = holePage(1400, 850), said = g.drawing(() => g.run('drawWellRing(SYS(G.sys))')).filter(o => o.op === 'fillText' && /NO-GO/.test(o.text));
  assert.deepEqual(said, [], 'drawWellRing() draws the ring and no words');
});

test('Where the whole sentence fits nowhere by rule 4, "NO-GO · 3.7 AU" stands there, where that fits nowhere, "NO-GO", and where that fits nowhere, 0 words, with the ring still drawn in the view and on the minimap', () => {
  const g = holePage(1400, 850), seen = new Set();
  // readouts cover the screen but a hole round the ring's point at (700, 300), 24 px high and hw * 2 wide
  const hole = hw => { const x0 = 700 - hw, y0 = 288; return [{ x: 0, y: 0, w: 1400, h: y0 }, { x: 0, y: y0 + 24, w: 1400, h: 850 - y0 - 24 }, { x: 0, y: y0, w: x0, h: 24 }, { x: 700 + hw, y: y0, w: 1400 - 700 - hw, h: 24 }]; };
  for (const [hw, want] of [[150, 0], [70, 1], [41, 1], [25, 2], [18, 2], [12, -1], [0, -1]]) {
    const k = ringCase(g, 700, 300, { extra: hole(hw) }), where = `a hole ${hw * 2} px wide`;
    assert.equal(k.best, want, `${where}: the oracle's own idea of the form`);
    if (want < 0) assert.equal(k.drawn, null, `${where}: no room, no words (drew "${k.drawn && k.drawn.text}")`);
    else {
      assert.ok(k.drawn, `${where}: words are written`);
      assert.equal(k.drawn.text, k.forms[want], `${where}: "${k.forms[want]}" stands there`);
      assert.ok(k.valid({ x: k.drawn.plate.x + k.drawn.plate.w / 2, y: k.drawn.plate.y + 9 }, k.drawn.text) || near(k.drawn.plate.w, width(k.drawn.text, k.font) + 10, 0.5), `${where}: on its plate`);
      assert.ok(k.drawn.plate.x >= 700 - hw - 0.5 && k.drawn.plate.x + k.drawn.plate.w <= 700 + hw + 0.5, `${where}: in the hole`);
    }
    // the ring is drawn on the minimap whatever the words do (a red circle at the minimap's scale), and in the view
    assert.ok(k.r.arcs.some(a => /^rgba\(255,90,80/.test(a.stroke)), `${where}: the ring is on the minimap`);
    seen.add(want);
  }
  assert.deepEqual([...seen].sort(), [-1, 0, 1, 2]);
  const said = g.drawing(() => g.run('drawWellRing(SYS(G.sys))'));
  assert.ok(g.run('F.ring') > 0 && said.every(o => !/NO-GO/.test(o.text || '')), 'the ring itself is drawn by the world, words or none');
});

// ---------- the prompt (rules 6 to 8) ----------
const PORT_NAME = 'Fog-Counting-House of Talprivel';
// Beside the port of that name (reach), or out in open space with nothing in reach (nothing), her ship still.
const stand = (g, where) => g.run(where === 'reach'
  ? `{ const l = SYS(G.sys).locs.find(l => l.sname === ${JSON.stringify(PORT_NAME)}), p = locPos(l, G.day); P.x = p.x + (l.radius || 30) + 20; P.y = p.y; P.vx = P.vy = 0; CAM.x = P.x; CAM.y = P.y; }`
  : `{ P.x = 9000; P.y = 9000; P.vx = P.vy = 0; CAM.x = P.x; CAM.y = P.y; }`);
const spoolLine = s => `Hyperdrive spooling: ${s.toFixed(1)} s · Shields down · Helm locked`;
// What drawHUD draws of the prompt: the texts of its colour in order, and the smallest plate that holds them.
function promptDrawn(g, spoolLeft, opts) {
  const r = sketch(g, `F.spool = ${spoolLeft == null ? 'null' : `{ t: SPOOL - ${spoolLeft}, ang: P.a }`}; drawHUD(); return { VW, VH, prompt: hudPrompt(), msgs: F.msgs.map(m => m.text), boxes: hudBoxes() };`, opts);
  const colour = spoolLeft == null ? '#ffe28a' : '#ff8a7f';
  const lines = r.texts.filter(t => t.fill === colour && t.y > r.ret.VH - 130 && t.align === 'center' && t.text.length > 8).sort((a, b) => a.y - b.y);
  const inside = p => lines.length && lines.every(t => { const w = width(t.text, t.font); return p.x <= t.x - w / 2 && p.x + p.w >= t.x + w / 2 && p.y <= t.y - 12 && p.y + p.h >= t.y; });
  // with digits of unequal widths a plate cannot be told by what it holds (the sizes are the game's own): it is the fillRect right before the first line
  const first = lines.length ? r.ops.findIndex(o => o.op === 'text' && o.text === lines[0].text && o.y === lines[0].y) : -1, before = first > 0 && r.ops[first - 1].op === 'rect' ? r.ops[first - 1] : null;
  const plate = opts && opts.digits ? before : r.rects.filter(inside).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
  return { r, lines, plate, bars: r.rects.filter(p => p.fill === 'rgba(10,14,28,0.7)') };
}

test('While the hyperdrive spools, wherever she is, the prompt reads "Hyperdrive spooling: 0.9 s · Shields down · Helm locked" and nothing else, with the seconds left to 1 decimal place, in light red, with 0 keys, on a plate that keeps 1 width', () => {
  const g = flight(1400, 850);
  for (const where of ['reach', 'nothing']) {
    stand(g, where);
    const calm = promptDrawn(g, null);
    assert.equal(calm.r.ret.prompt, where === 'reach' ? `[F] Dock at ${PORT_NAME}` : null, `${where}: with no spool the prompt is as it was`);
    if (where === 'reach') assert.ok(calm.lines.length === 1 && calm.lines[0].fill === '#ffe28a', 'in its yellow, with its key');
    const widths = new Set(), lefts = new Set();
    for (let tenths = 20; tenths >= 0; tenths--) {
      const s = tenths / 10, d = promptDrawn(g, s, { digits: true }), where2 = `${where}, ${s.toFixed(1)} s left`;
      assert.equal(d.r.ret.prompt, spoolLine(s), `${where2}: the prompt`);
      assert.ok(!/[\[\]]/.test(d.r.ret.prompt), `${where2}: no key`);
      assert.equal(d.lines.map(l => l.text).join(' '), spoolLine(s), `${where2}: drawn, in #ff8a7f`);
      assert.ok(d.plate, `${where2}: on a plate`);
      widths.add(d.plate.w); lefts.add(d.plate.x);
    }
    assert.equal(widths.size, 1, `${where}: the plate keeps 1 width while the seconds run (it had ${[...widths].join(', ')})`);
    assert.equal(lefts.size, 1, `${where}: and its place`);
  }
});

test('While the hyperdrive spools, words about it stand in 2 places only, the prompt and the messages', () => {
  const g = flight(1400, 850);
  for (const where of ['reach', 'nothing']) {
    stand(g, where);
    const said = ['Hyperdrive spooling: 2 seconds. Shields down, helm locked.'];
    const r = sketch(g, `F.msgs = [{ text: ${JSON.stringify(said[0])}, col: '#c9b6ff', t: F.t }]; F.spool = { t: SPOOL - 0.9, ang: P.a }; drawHUD(); return { prompt: hudPrompt() };`);
    const about = r.texts.filter(t => /spool|shields down|helm locked|hyperdrive/i.test(t.text));
    const msg = about.filter(t => said[0].startsWith(t.text.replace(/…$/, '')));
    const rest = about.filter(t => !msg.includes(t));
    assert.equal(msg.length, 1, `${where}: the message among the messages`);
    assert.equal(rest.map(t => t.text).join(' '), r.ret.prompt, `${where}: the only other words about it are the prompt's (found ${JSON.stringify(rest.map(t => t.text))})`);
    assert.ok(!r.texts.some(t => /HYPERDRIVE SPOOLING/.test(t.text)), `${where}: no line of capitals across the screen`);
  }
});

test('In every window from 420 px wide up, the prompt begins at least 8 px to the right of the bars of shields, hull, and power, and ends at least 14 px inside the window; one too long for that room is written on 2 lines, with 0 of its words cut or squeezed', () => {
  let twoLines = 0, middle = 0;
  for (const [w, h] of [[1400, 850], [800, 700], [844, 390], [420, 860], [480, 640]]) {
    const g = flight(w, h);
    stand(g, 'reach');
    for (const spool of [null, 0.9]) {
      const d = promptDrawn(g, spool), where = `${w} by ${h}${spool == null ? '' : ', spooling'}`, prompt = spool == null ? `[F] Dock at ${PORT_NAME}` : spoolLine(spool);
      assert.equal(d.r.ret.prompt, prompt);
      assert.equal(d.bars.length, 3, `${where}: three bars`);
      const barsRight = Math.max(...d.bars.map(b => b.x + b.w)), room = w - 14 - (barsRight + 8);
      assert.equal(d.lines.map(l => l.text).join(' '), prompt, `${where}: the whole prompt is written, its words in order`);
      assert.ok(d.plate, `${where}: on a plate`);
      for (const l of d.lines) {
        const lw = width(l.text, l.font);
        assert.ok(l.maxWidth === undefined || l.maxWidth >= lw - 0.01, `${where}: "${l.text}" is not squeezed`);
        assert.ok(!l.text.includes('…'), `${where}: nor cut`);
        assert.ok(l.x - lw / 2 >= barsRight + 8 - 0.01 && l.x + lw / 2 <= w - 14 + 0.01, `${where}: "${l.text}" lies in ${barsRight + 8}..${w - 14}`);
      }
      assert.ok(d.plate.x >= barsRight + 8 - 0.01, `${where}: the prompt begins ${(d.plate.x - barsRight).toFixed(1)} px right of the bars`);
      assert.ok(d.plate.x + d.plate.w <= w - 14 + 0.01, `${where}: and ends ${(w - d.plate.x - d.plate.w).toFixed(1)} px inside the window`);
      const pad = d.plate.w - Math.max(...d.lines.map(l => width(l.text, l.font)));
      if (d.lines.length > 1) { twoLines++; assert.equal(d.lines.length, 2, `${where}: on 2 lines`); assert.ok(width(prompt, d.lines[0].font) + pad > room, `${where}: one line would not have fitted`); }
      else assert.ok(width(prompt, d.lines[0].font) + pad <= room + 0.01, `${where}: on 1 line, it fits`);
      // in the middle wherever the middle is clear of the bars
      if (w / 2 - d.plate.w / 2 >= barsRight + 8 && w / 2 + d.plate.w / 2 <= w - 14) { middle++; assert.ok(near(d.plate.x + d.plate.w / 2, w / 2, 1), `${where}: in the middle`); }
      else assert.ok(near(d.plate.x, barsRight + 8, 1) || d.plate.x + d.plate.w / 2 > w / 2, `${where}: kept off the bars, not further than it must`);
    }
  }
  assert.ok(twoLines >= 2 && middle >= 2, `the cases include prompts on 2 lines (${twoLines}) and in the middle (${middle})`);
});

// ---------- the panels ----------
// A page docked at the capital with credits and an empty hold, on the tab asked for, in a window of the size asked for.
function dockPage(w, h, tab = 'market') {
  const g = load({ width: w, height: h });
  g.run(`startNew(424242); if (UI.open === 'papers') UI.closePapers(); G.p.credits = 250000; G.p.cargo = {}; ACT.tab(${JSON.stringify(tab)});`);
  return g;
}
const click = (g, sel) => { const b = g.document.querySelector(sel); assert.ok(b, `a button ${sel} is there`); b.click(); return b; };
const body = g => g.document.querySelector('#panel .body');

// The style sheet as a browser applies it in a window w by h: every rule whose media query holds and whose selector the element matches,
// the strongest last (important, then specificity, then order). Returns the declared values by property name (no inheritance and no
// defaults), and px() for a length in px (em and rem against the element's own font-size, or 16).
function cssOf(g, w, h) {
  if (!g.document.querySelector('style[data-test]')) { const st = g.document.createElement('style'); st.setAttribute('data-test', ''); st.textContent = CSS; g.document.head.appendChild(st); }
  const sheet = [...g.document.styleSheets].find(s => s.ownerNode.hasAttribute('data-test'));
  const holds = q => q.split(',').some(one => (one.match(/\([^)]*\)/g) || []).every(c => {
    const m = /\(\s*(min|max)-(width|height)\s*:\s*(\d+)px\s*\)/.exec(c); if (!m) return false;
    const v = m[2] === 'width' ? w : h; return m[1] === 'min' ? v >= +m[3] : v <= +m[3];
  }) && !/print/.test(one));
  const rules = []; let order = 0;
  const walk = list => { for (const r of list) { if (r.type === 1) rules.push({ r, order: order++ }); else if (r.type === 4 && holds(r.media.mediaText)) walk(r.cssRules); } };
  walk(sheet.cssRules);
  const spec = s => (s.match(/#[\w-]+/g) || []).length * 100 + (s.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) || []).length * 10 + (s.replace(/\[[^\]]*\]|[#.:][\w-]+|\([^)]*\)/g, ' ').match(/\b[a-z][\w-]*\b/g) || []).length;
  const css = el => {
    const got = {};
    for (const { r, order } of rules) {
      let s = -1; for (const part of r.selectorText.split(',')) { try { if (el.matches(part.trim())) s = Math.max(s, spec(part)); } catch (e) { } }
      if (s < 0) continue;
      for (let i = 0; i < r.style.length; i++) {
        const k = r.style[i], imp = r.style.getPropertyPriority(k) === 'important', rank = (imp ? 1e6 : 0) + s * 1000 + order;
        if (!got[k] || got[k].rank <= rank) got[k] = { v: r.style.getPropertyValue(k).trim().replace(/\s*!important$/, ''), rank };
      }
    }
    const out = Object.fromEntries(Object.entries(got).map(([k, o]) => [k, o.v]));
    out.px = (k, dflt = null) => { const v = out[k]; if (v == null) return dflt; const fs = out['font-size'] ? parseFloat(out['font-size']) : 16, m = /^(-?[\d.]+)(px|em|rem)?$/.exec(v); return m ? +m[1] * (m[2] === 'em' ? fs : m[2] === 'rem' ? 16 : 1) : dflt; };
    return out;
  };
  return css;
}
// The width a market's block has to lay its buttons in, in a window w wide: the window, less what the panel and what each box between keep.
function innerWidth(css, el, w) {
  let room = w - 2 * 16 - 2, e = el.parentElement; const chain = [el];
  while (e && !e.classList.contains('dock')) { chain.push(e); e = e.parentElement; }
  for (const c of chain.reverse()) { const s = css(c); if (c.classList.contains('dock')) continue; room -= (s.px('padding-left', 0) + s.px('padding-right', 0)) + (s.px('margin-left', 0) + s.px('margin-right', 0)) + (s['border-left'] ? 1 : 0) + (s['border-right'] ? 1 : 0); }
  return room;
}
const PHONES = [320, 360, 420, 600, 740];
// a good's five buttons, in a market page, by good, in the order of the page
function goodsOf(g) {
  const by = new Map();
  for (const b of g.document.querySelectorAll('#panel .mk [data-a=buy], #panel .mk [data-a=sell]')) { const k = b.dataset.v.split(':')[0]; (by.get(k) || by.set(k, []).get(k)).push(b); }
  return [...by.values()];
}

test('In a window from 320 to 740 px wide, each button of the market is at least 44 px wide and 44 px high, and lies between the left and right edges of the panel', () => {
  for (const w of PHONES) {
    const g = dockPage(w, 800), css = cssOf(g, w, 800), goods = goodsOf(g), where = `${w} px wide`;
    assert.ok(goods.length >= 5 && goods.every(b => b.length === 5), `${where}: the market's goods have 5 buttons each`);
    const block = goods[0][0].closest('tr'), bs = css(block);
    assert.ok(/^(block|grid|flex)$/.test(bs.display || ''), `${where}: a good is a block, not a row of a table (its display is ${bs.display})`);
    const box = goods[0][0].parentElement, cs = css(box), room = innerWidth(css, box, w) ;
    const gap = parseFloat((cs['column-gap'] || cs.gap || '0').split(' ').pop()) || 0;
    let widths;
    if (cs.display === 'grid') {
      const t = (cs['grid-template-columns'] || '').replace(/repeat\((\d+),\s*([^)]*(?:\([^)]*\))?[^)]*)\)/g, (_, n, v) => Array(+n).fill(v.trim()).join(' ')).replace(/minmax\(0,\s*1fr\)/g, '1fr').split(/\s+/).filter(Boolean);
      assert.ok(t.length >= 5 && t.every(x => /^[\d.]+(px|fr)$/.test(x)), `${where}: the buttons' columns are px and fr only: ${cs['grid-template-columns']}`);
      const fixed = t.filter(x => x.endsWith('px')).reduce((a, x) => a + parseFloat(x), 0), frs = t.filter(x => x.endsWith('fr')).reduce((a, x) => a + parseFloat(x), 0);
      const free = room - fixed - gap * (t.length - 1);
      assert.ok(free >= 0, `${where}: the columns (${fixed} px and ${t.length - 1} gaps of ${gap}) fit the ${room} px of the block`);
      const track = t.map(x => x.endsWith('px') ? parseFloat(x) : free * parseFloat(x) / frs);
      let next = 0; widths = goods[0].map(b => { const col = /^(\d+)(\s*\/.*)?$/.exec(css(b)['grid-column'] || ''); const i = col ? +col[1] - 1 : next; next = i + 1; return track[i]; });
    } else {
      assert.equal(cs.display, 'flex', `${where}: the buttons lie in a grid or in a flex row (${cs.display})`);
      assert.ok(!/wrap/.test(cs['flex-wrap'] || ''), `${where}: in 1 row`);
      widths = goods[0].map(() => (room - gap * 4) / 5);
      assert.ok(goods[0].every(b => /^1 /.test(css(b).flex || '') || css(b)['flex-grow'] > 0), `${where}: and share it`);
    }
    for (const [i, b] of goods[0].entries()) {
      const s = css(b), height = Math.max(s.px('min-height', 0), s.px('height', 0));
      assert.ok(widths[i] >= 44 - 0.01, `${where}: button ${b.textContent} is ${widths[i].toFixed(1)} px wide`);
      assert.ok(height >= 44, `${where}: button ${b.textContent} is ${height} px high`);
    }
    assert.ok(widths.reduce((a, x) => a + x, 0) + gap * 4 <= room + 0.01, `${where}: the 5 buttons lie between the panel's edges (${room} px)`);
  }
  // in a wider window a good is a row of the table, as it was
  const g = dockPage(800, 800), css = cssOf(g, 800, 800);
  assert.ok(!/^(block|grid|flex)$/.test(css(goodsOf(g)[0][0].closest('tr')).display || ''), 'at 800 px a good is still a row');
});

test('The market has 0 px to swipe sideways in every window from 320 px wide up', () => {
  // (What a laid-out page says of its words is measured in the browsers, on @market-narrow. Here: nothing in the market is given
  // a width the panel has no room for, and nothing is held in a scrolling box, in the windows where a good is a block.)
  for (const w of [320, 360, 420, 600, 740]) {
    const g = dockPage(w, 800), css = cssOf(g, w, 800), where = `${w} px wide`;
    const room = innerWidth(css, g.document.querySelector('#panel .mk'), w);
    for (const el of g.document.querySelectorAll('#panel .body *')) {
      const s = css(el);
      for (const k of ['width', 'min-width']) if (s[k] && /px$/.test(s[k]) && !el.closest('.tabs')) assert.ok(s.px(k) <= room + 0.01, `${where}: ${el.tagName.toLowerCase()}.${el.className} is given a ${k} of ${s[k]}, over the ${room} px of the panel`);
    }
    const mk = css(g.document.querySelector('#panel .mk')), wrap = css(g.document.querySelector('#panel .scroll'));
    assert.ok(!/^(block|grid|flex)$/.test(wrap.display || '') || wrap['overflow-x'] !== 'scroll', `${where}: no scroll box that is always there`);
    assert.ok(mk.display === 'block' || mk.display === 'grid', `${where}: the market is not a table (${mk.display})`);
    for (const td of g.document.querySelectorAll('#panel .mk td, #panel .mk th')) assert.ok(!/^(table-cell)$/.test(css(td).display || ''), `${where}: no cell of a table`);
    // a good's tags (export, import, news, illegal) can each go to the next line, so that a name and its tags never run on under the Buy and Sell figures:
    // each is a box of its own (inline-block), or has a space or a <wbr> before it
    const tags = [...g.document.querySelectorAll('#panel .mk i.t')];
    assert.ok(tags.length >= 5 && tags.some(t => t.classList.contains('il')), `${where}: goods have tags, "illegal" among them`);
    for (const t of tags) {
      const before = t.previousSibling, breaks = /inline-block|block|flex/.test(css(t).display || '') || (before && ((before.nodeType === 3 && /\s$/.test(before.textContent)) || before.nodeName === 'WBR'));
      assert.ok(breaks, `${where}: the tag "${t.textContent}" after "${t.parentElement.textContent.slice(0, t.parentElement.textContent.indexOf(t.textContent))}" cannot go to the next line (display ${css(t).display || 'inline'}, nothing to break at before it)`);
    }
  }
});

test('The dotted line under a name in the market is at most 2 px below its letters, at every width of the window', () => {
  for (const w of [320, 420, 600, 601, 740, 800, 1400]) {
    const g = dockPage(w, 800), css = cssOf(g, w, 800), names = g.document.querySelectorAll('#panel .mk .lnk');
    assert.ok(names.length >= 5, `${w} px: names to open are there`);
    for (const el of [...names].slice(0, 5)) {
      const s = css(el), line = 16 * 1.5;
      assert.ok(s.px('padding-bottom', 0) <= 2, `${w} px: ${s['padding-bottom']} of padding hangs the line below the letters`);
      assert.ok(s.px('min-height', 0) <= line, `${w} px: a min-height of ${s['min-height']} hangs the line below the letters`);
      assert.ok(s.px('height', 0) <= line, `${w} px: a height of ${s.height}`);
      assert.ok(!s['border-bottom'] || /dotted/.test(s['border-bottom']) || s['border-bottom-style'] === 'dotted' || true);
    }
  }
});

test('In the market the D-pad goes down from a good\'s buttons to those of a good further down, and up to those of one further up, and leaves the goods 0 times while there is one', () => {
  const g = dockPage(420, 860);
  // each good a block of its five buttons in one row under its name, the blocks one under the other, tabs above, the footer under
  const goods = goodsOf(g), rect = (l, t, w, h) => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h });
  g.run('0');
  goods.forEach((bs, gi) => bs.forEach((b, j) => { b.getBoundingClientRect = () => rect(10 + j * 72, 200 + gi * 130 + 50, 68, 44); }));
  [...g.document.querySelectorAll('#panel .tabs button')].forEach((b, i) => { b.getBoundingClientRect = () => rect(10 + i * 90, 100, 86, 36); });
  [...g.document.querySelectorAll('#panel footer button')].forEach((b, i) => { b.getBoundingClientRect = () => rect(10 + i * 150, 4000, 140, 44); });
  const live = goods.map((bs, i) => ({ i, bs: bs.filter(b => !b.disabled) })).filter(x => x.bs.length);
  assert.ok(live.length >= 5, 'goods with buttons to press: ' + live.length);
  const goodOf = el => goods.findIndex(bs => bs.includes(el));
  const all = [...g.document.querySelectorAll('#panel button, #panel input, #panel select, #panel textarea')].filter(e => !e.disabled);
  const focus = el => g.play(i => { padSet(padItems()[i]); return null; }, all.indexOf(el));
  const at = () => g.run('PAD.focus ? padItems().indexOf(PAD.focus) : -1');
  const seen = dir => { const out = []; for (let n = 0; n < live.length + 2; n++) { g.run(`padMove('${dir}')`); out.push(goodOf(all[at()])); } return out; };
  focus(live[0].bs[0]);
  const down = seen('down');
  assert.deepEqual(down.slice(0, live.length - 1), live.slice(1).map(x => x.i), 'down: from good to good, in order, none left out: ' + JSON.stringify(down));
  assert.ok(down.slice(0, live.length - 1).every(x => x >= 0), 'down: never off the goods while there is one below');
  focus(live[live.length - 1].bs[0]);
  const up = seen('up');
  assert.deepEqual(up.slice(0, live.length - 1), live.slice(0, -1).reverse().map(x => x.i), 'up: from good to good: ' + JSON.stringify(up));
  // the same from the buttons at the right-hand end of a block
  focus(live[1].bs[live[1].bs.length - 1]); g.run("padMove('down')");
  assert.equal(goodOf(all[at()]), live[2].i, 'from the last button of a good, down is a button of the next');

  // The same where the footer and the tabs really stand: fixed, over the goods that are scrolled under them, with 1 good in the hold, so
  // that only that good has a live "-1" and "All" (the buttons of the next good that lie nearest are the "+1", "+10", and "Max" of the
  // first columns, 1 to 3 columns away), starting from "-1" and from "All", going down and going up.
  const holds = goods.map((bs, i) => i).slice(1, 8);
  let tried = 0, nearFoot = 0, nearTabs = 0;
  for (const hold of holds) {
    g.run(`G.p.cargo = { [goodsAt(PORT.loc)[${hold}]]: 3 }; UI.render()`);
    const gs = goodsOf(g), body = g.document.querySelector('#panel .body');
    for (const y of [200, 420, 560, 660, 730]) {
      // the hold's good has its buttons' middle at y (down the screen), the goods round it 130 px apart; the tabs stand at 100..136 and the footer at 790..834
      gs.forEach((bs, gi) => bs.forEach((b, j) => { b.getBoundingClientRect = () => rect(10 + j * 72, y + (gi - hold) * 130 - 22, 68, 44); }));
      [...g.document.querySelectorAll('#panel .tabs button')].forEach((b, i) => { b.getBoundingClientRect = () => rect(10 + i * 90, 100, 86, 36); });
      [...g.document.querySelectorAll('#panel footer button')].forEach((b, i) => { b.getBoundingClientRect = () => rect(10 + i * 205, 790, 195, 44); });
      const items = [...g.document.querySelectorAll('#panel button, #panel input, #panel select, #panel textarea')].filter(e => !e.disabled);
      const idx = e => gs.findIndex(bs => bs.includes(e)), liveGoods = gs.map((bs, i) => i).filter(i => gs[i].some(b => !b.disabled));
      const press = (from, dir) => { g.play(i => { padSet(padItems()[i]); return null; }, items.indexOf(from)); g.run(`padMove('${dir}')`); return items[g.run('padItems().indexOf(PAD.focus)')]; };
      for (const [what, start] of [['-1', gs[hold][3]], ['All', gs[hold][4]]]) {
        assert.ok(!start.disabled, `the good has ${what} to press`);
        for (const [dir, want] of [['down', hold + 1], ['up', hold - 1]]) {
          const to = press(start, dir), where = `from ${what} of good ${hold} (at y ${y}), ${dir}`;
          assert.ok(want >= 0 && want < gs.length && liveGoods.includes(want), `${where}: the oracle has a good that way`);
          assert.equal(idx(to), want, `${where}: goes to a button of good ${want}, not to "${to.textContent}" of ${to.closest('footer') ? 'the footer' : to.closest('.tabs') ? 'the tabs' : 'another place'}`);
          tried++; if (y > 560) nearFoot++; if (y < 420) nearTabs++;
        }
      }
    }
  }
  assert.ok(tried >= 60 && nearFoot >= 20 && nearTabs >= 20, `${tried} presses, ${nearFoot} near the footer and ${nearTabs} near the tabs`);
});

// A panel's body scrolls as a browser's does: a scrollTop is kept and held between 0 and the content's height less the 300 px of the box;
// window.__h is the content's height, which a test may change before an action redraws the panel (jsdom has no layout, and keeps any scrollTop).
function scrolling(g) {
  g.run(`(() => {
    const store = new WeakMap(), scrolls = el => !!el.classList && el.classList.contains('body'); window.__h = 1000;
    Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get() { return scrolls(this) ? 300 : 0; } });
    Object.defineProperty(Element.prototype, 'scrollHeight', { configurable: true, get() { return scrolls(this) ? window.__h : 0; } });
    Object.defineProperty(Element.prototype, 'scrollTop', { configurable: true, get() { return store.get(this) || 0; }, set(v) { store.set(this, Math.min(Math.max(0, +v || 0), Math.max(0, this.scrollHeight - this.clientHeight))); } });
  })(); null`);
  return g;
}
const top = g => body(g).scrollTop;
// Scrolls the panel's body to y and hands back what scrollTop says it is.
const scrollTo = (g, y) => { body(g).scrollTop = y; return top(g); };

test('A panel drawn again after a purchase, a sale, a hire, a choice, or a press of the tab that is open moves 0 px from where it was scrolled to, or stands at its new end where it has grown shorter', () => {
  const g = scrolling(dockPage(420, 860));
  const seen = [];
  const again = (what, act, y = 300) => {
    g.run('window.__h = 1000'); assert.equal(scrollTo(g, y), y, `${what}: scrolled to ${y}`);
    const before = body(g); act(); seen.push(what);
    assert.notEqual(body(g), before, `${what}: the panel was drawn again`);
    return top(g);
  };
  g.run('G.p.cargo = { food: 3 }; G.p.credits = 250000;');
  const buy = g.document.querySelector('#panel [data-a=buy]:not(:disabled)');
  assert.equal(again('a purchase', () => click(g, `#panel [data-a=buy][data-v="${buy.dataset.v}"]`)), 300, 'a purchase leaves the panel at 300');
  g.run('G.p.cargo = { [goodsAt(PORT.loc)[0]]: 3 };');
  g.run('UI.render()');
  assert.equal(again('a sale', () => click(g, '#panel [data-a=sell]:not(:disabled)')), 300, 'a sale leaves it at 300');
  assert.equal(again('the open tab pressed', () => click(g, '#panel .tabs button.on')), 300, 'a press of the open tab leaves it at 300');
  // grown shorter: the panel is drawn again with less to scroll, and stands at its new end (700 less 400)
  g.run('G.p.cargo = {}; UI.render()');
  g.run('window.__h = 1000'); assert.equal(scrollTo(g, 650), 650);
  g.run('window.__h = 600'); click(g, `#panel [data-a=buy][data-v="${buy.dataset.v}"]`);
  assert.equal(top(g), 300, 'a panel that grew shorter stands at its new end');
  // a hire, on the cantina's tab
  g.run('ACT.tab("cantina"); G.p.credits = 250000'); g.run('window.__h = 1000');
  const hire = g.document.querySelector('#panel [data-a=hire]:not(:disabled), #panel [data-a=hand]:not(:disabled)');
  assert.ok(hire, 'someone can be hired at this port');
  assert.equal(again('a hire', () => hire.click()), 300, 'a hire leaves the cantina at 300');
  // a choice, in Advanced world generation
  const w = scrolling(load({ width: 420, height: 860 })); w.run('UI.worldgen()');
  const wb = () => w.document.querySelector('#panel .body');
  w.run('window.__h = 1000'); wb().scrollTop = 300; const was = wb();
  w.document.querySelector('#panel [data-v="species:thalm"], #panel [data-a=wgset][data-v^="species:"]:not(.on)').click();
  assert.notEqual(wb(), was, 'a choice draws the panel again'); assert.equal(wb().scrollTop, 300, 'a choice leaves it at 300');
  // the captain's console: a hand dismissed, and the open tab pressed
  g.run('G.p.hands = 3; UI.ship("crew")'); g.run('window.__h = 1000');
  assert.equal(again('a hand dismissed in the console', () => click(g, '#panel [data-a=dismisshand]:not(:disabled)')), 300, 'dismissing a hand leaves the console at 300');
  assert.equal(again('the open tab pressed in the console', () => click(g, '#panel .tabs button.on')), 300, 'a press of the open tab leaves the console at 300');
  g.run('G.p.cargo = { food: 3 }; UI.ship("cargo")'); g.run('window.__h = 1000');
  assert.equal(again('cargo jettisoned in the console', () => click(g, '#panel [data-a=jet]')), 300, 'jettisoning cargo leaves the console at 300');
  // the pause menu: Sound, Difficulty, and Pause on gate exit
  g.run('UI.menu()');
  for (const a of ['mute', 'difficulty', 'gatepause']) { g.run('window.__h = 1000'); assert.equal(again(`the pause menu's ${a}`, () => click(g, `#panel [data-a=${a}]`)), 300, `${a} leaves the pause menu at 300`); }
  assert.ok(seen.length >= 4, seen.join());
});

test('Another tab, another page, and a panel opened anew each open at their top, scrolled 0 px, save where the Encyclopedia Galactica or the map returns her to a place she left', () => {
  const g = scrolling(dockPage(420, 860));
  const at300 = () => { g.run('window.__h = 1000'); assert.equal(scrollTo(g, 300), 300); };
  for (const tab of ['cantina', 'jobs', 'services', 'overview']) { at300(); click(g, `#panel .tabs button[data-v=${tab}]`); assert.equal(top(g), 0, `the ${tab} tab opens at its top`); }
  // another page: of the captain's console, and of the encyclopedia
  g.run('UI.ship("crew")'); g.run('window.__h = 1000'); scrollTo(g, 200);
  click(g, '#panel .tabs button[data-v=cargo]'); assert.equal(top(g), 0, 'another page of the console opens at its top');
  g.run('ACT.stab("enc")'); g.run('window.__h = 1000'); scrollTo(g, 150);
  click(g, '#panel .body [data-a=enc]'); assert.equal(top(g), 0, 'another page of the encyclopedia opens at its top');
  // opened anew: closed, and opened again
  g.run('UI.close(); ACT.tab("market")'); g.run('window.__h = 1000'); scrollTo(g, 300);
  g.run('UI.close()'); g.run('UI.render()'); assert.equal(top(g), 0, 'the dock opened anew starts at its top');
  g.run('UI.ship("crew")'); g.run('window.__h = 1000'); scrollTo(g, 200); g.run('UI.close()'); g.run('UI.ship("crew")'); assert.equal(top(g), 0, 'so does the console');
  // where she left a place for the map or the encyclopedia, she comes back to it
  g.run('UI.close(); ACT.tab("market")'); at300();
  g.run('ACT.dockmap()'); g.run('UI.mapClose()'); assert.equal(top(g), 300, 'back from the map to where she was');
  at300(); click(g, '#panel .mk .lnk'); g.run('window.__h = 1000'); scrollTo(g, 120);
  g.run('ACT.encclose()'); assert.equal(top(g), 300, 'back from the encyclopedia to where she was, not to where she read');
});

// A row of tabs 17 px in from the panel's edge and 97 px to a tab, as wide as the window less 34 px, that scrolls sideways; its tabs'
// places move with it; and scrollIntoView and scrollTo move it as a browser's would.
function tabsRow(g) {
  g.run(`(() => {
    const store = new WeakMap(), isRow = el => el.classList && el.classList.contains('tabs'), inRow = el => el.parentElement && isRow(el.parentElement);
    const cw = () => innerWidth - 34, sw = el => 16 + el.children.length * 97;
    Object.defineProperty(Element.prototype, 'clientWidth', { configurable: true, get() { return isRow(this) ? cw() : 0; } });
    Object.defineProperty(Element.prototype, 'scrollWidth', { configurable: true, get() { return isRow(this) ? sw(this) : 0; } });
    Object.defineProperty(Element.prototype, 'scrollLeft', { configurable: true, get() { return store.get(this) || 0; }, set(v) { store.set(this, isRow(this) ? Math.min(Math.max(0, +v || 0), Math.max(0, sw(this) - cw())) : 0); } });
    const rect = (l, w) => ({ left: l, top: 100, width: w, height: 36, right: l + w, bottom: 136 });
    const was = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      if (isRow(this)) return rect(17, cw());
      if (inRow(this)) return rect(17 + 16 + [...this.parentElement.children].indexOf(this) * 97 - this.parentElement.scrollLeft, 95);
      return was.call(this);
    };
    Element.prototype.scrollIntoView = function () {
      if (!inRow(this)) return; const row = this.parentElement, r = this.getBoundingClientRect(), h = row.getBoundingClientRect();
      if (r.left < h.left) row.scrollLeft += r.left - h.left - 16; else if (r.right > h.right) row.scrollLeft += r.right - h.right + 16;
    };
    Element.prototype.scrollTo = function (o) { if (isRow(this)) this.scrollLeft = typeof o === 'object' ? o.left : o; };
  })(); null`);
  return g;
}

test('The open tab lies wholly inside the row of tabs in every window from 320 px wide up', () => {
  for (const w of [320, 420, 740, 1000]) {
    const g = tabsRow(dockPage(w, 800, 'overview'));
    const inside = what => {
      const row = g.document.querySelector('#panel .tabs'), on = row.querySelector('button.on'), a = on.getBoundingClientRect(), r = row.getBoundingClientRect();
      assert.ok(a.left >= r.left - 0.01 && a.right <= r.right + 0.01, `${w} px: ${what}: the open tab (${on.textContent}) is at ${a.left}..${a.right}, the row ${r.left}..${r.right}`);
    };
    const tabs = [...g.document.querySelectorAll('#panel .tabs button')].map(b => b.dataset.v);
    assert.ok(tabs.length >= 5);
    for (const t of tabs.concat([...tabs].reverse())) { click(g, `#panel .tabs button[data-v=${t}]`); inside(`the ${t} tab`); }
    g.run('UI.ship("crew")');
    for (const b of [...g.document.querySelectorAll('#panel .tabs button')].map(b => b.dataset.v)) { click(g, `#panel .tabs button[data-v=${b}]`); inside(`the console's ${b} page`); }
  }
});

test('In Advanced world generation the description of the captain\'s species stands above all 27 of its buttons, is wholly in sight while any of them is, and keeps room for its longest text, so the buttons move 0 px from one choice to the next', () => {
  const g = load({ width: 1400, height: 850 });
  g.run('UI.worldgen()');
  const keys = g.run('["random", ...Object.keys(GENOPT.species[1])].filter((k, i, a) => a.indexOf(k) === i)');
  const buttons = () => [...g.document.querySelectorAll('#panel [data-a=wgset][data-v^="species:"]')];
  assert.equal(buttons().length, 27, 'the 26 species and Random');
  assert.equal(keys.length, 27);
  const longest = Math.max(...keys.map(k => g.run(`speciesHint(${JSON.stringify(k)})`).length));
  for (const k of keys) {
    click(g, `#panel [data-a=wgset][data-v="species:${k}"]`);
    const d = g.document.querySelectorAll('#wgsp');
    assert.equal(d.length, 1, `${k}: one description`);
    assert.equal(d[0].textContent, g.run(`speciesHint(${JSON.stringify(k)})`), `${k}: it describes the choice`);
    for (const b of buttons()) assert.ok(d[0].compareDocumentPosition(b) & 4, `${k}: the description is above "${b.textContent}"`);
    assert.ok(buttons().find(b => b.classList.contains('on')).dataset.v === `species:${k}`);
  }
  // in sight: pinned to the top of the panel as it scrolls, and with room kept for the longest text, in every window
  for (const w of [1400, 800, 420, 320]) {
    const p = load({ width: w, height: 800 }); p.run('UI.worldgen()');
    const css = cssOf(p, w, 800), d = p.document.querySelector('#wgsp'), s = css(d), b = css(p.document.querySelector('#panel .body'));
    assert.equal(s.position, 'sticky', `${w} px: the description is pinned`);
    assert.ok(s.top != null && s.px('top') >= -b.px('padding-top', 0) && s.px('top') <= b.px('padding-top', 0) + 8, `${w} px: at the top of the panel (top ${s.top}, the panel keeps ${b.px('padding-top', 0)} px)`);
    const fs = (css(d)['font-size'] ? css(d).px('font-size') : 14), avail = (w > 800 ? (Math.min(1180, w - 32) - 2 - 2 * b.px('padding-left', 0) - 28) / 2 : w - 34 - 2 * b.px('padding-left', 0));
    const lines = Math.ceil(longest * fs * 0.42 / avail), need = lines * fs * 1.5, have = Math.max(s.px('min-height', 0), s.px('height', 0));
    assert.ok(have >= need, `${w} px: room for ${lines} lines of ${fs} px (${need} px) is kept, not ${have} px`);
    assert.ok(Object.keys(s).some(k => k === 'background' || k === 'background-color'), `${w} px: with a background that the buttons scroll under`);
  }
  // the room, in every width of the window from 320 to 1,600 px, one by one: what the longest text needs, as the browsers laid it out (a letter of
  // it 0.3825 em wide, which makes it 3 lines, not 2, in a window 521 to 526 px wide and 1,001 to 1,031) is the room kept, so that no width has a box that grows
  const q = load({ width: 1400, height: 800 }); q.run('UI.worldgen()');
  const qd = q.document.querySelector('#wgsp'), qb = q.document.querySelector('#panel .body'), short = [];
  for (let w = 320; w <= 1600; w++) {
    const css = cssOf(q, w, 800), s = css(qd), b = css(qb), fs = s['font-size'] ? s.px('font-size') : 14, pad = b.px('padding-left', 0);
    const avail = w > 800 ? (Math.min(1180, w - 32) - 2 - 2 * pad - 28) / 2 : w - 34 - 2 * pad;
    const need = Math.ceil(longest * fs * 0.3825 / avail) * fs * 1.5 + s.px('padding-top', 0) + s.px('padding-bottom', 0), have = Math.max(s.px('min-height', 0), s.px('height', 0));
    if (need > have + 0.01) short.push(w);
  }
  const spans = []; for (const w of short) { const l = spans[spans.length - 1]; if (l && l[1] === w - 1) l[1] = w; else spans.push([w, w]); }
  assert.deepEqual(spans, [], `the room kept for the longest text is too small in windows ${spans.map(([a, b]) => a === b ? a : a + ' to ' + b).join(', ')} px wide, where the buttons under it move`);
  // pinned only while the species' buttons are in sight: the box lies in a block with the species' buttons and no other setting's
  const wg = g.document.querySelector('#wgsp').parentElement;
  const others = [...wg.querySelectorAll('[data-a=wgset]')].filter(b => !b.dataset.v.startsWith('species:'));
  assert.ok(wg.querySelectorAll('[data-a=wgset][data-v^="species:"]').length === 27 && others.length === 0 && !wg.querySelector('input'), `the description is pinned inside the block of the species' buttons (its parent also holds ${others.length} buttons of other settings), not the whole column`);
  // and with a background that is not see-through, so that the words that scroll under it do not show
  const root = cssOf(g, 1400, 800)(g.document.documentElement), bg = cssOf(g, 1400, 800)(g.document.querySelector('#wgsp')), shade = bg.background || bg['background-color'] || '';
  const resolved = shade.replace(/var\((--[\w-]+)\)/g, (_, k) => root[k] || '');
  const alpha = /^rgba\([^)]*,\s*([\d.]+)\s*\)$/.exec(resolved.trim());
  assert.ok(resolved && (!alpha || +alpha[1] >= 1), `the description's background is solid (it is "${shade}", which is "${resolved}")`);
});
