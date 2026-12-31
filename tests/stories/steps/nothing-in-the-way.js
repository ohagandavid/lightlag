'use strict';
// Nothing in the way (tests/stories/nothing-in-the-way.feature), in flight: the target box, the no-go ring's words, the
// prompt while the hyperdrive spools, and the prompt beside the bars. Each step runs the HUD's scripts again inside the game page with a
// canvas that notes every word and box and measures a word by its letters (0.389 em each: jsdom measures every word as 50 px;
// in a browser the font's own measure is used), so that what the game draws is read, and so that widths mean something.
// The panels and the screens are in nothing-in-the-way-panels.js.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { ROOT } = require('../../harness');

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const HUD_SRC = [...read('index.html').matchAll(/src="(js\/gui\/hud\/[^"]+\.js)"/g)].map(m => read(m[1])).join('\n');
const EM = 0.389, near = (a, b, e = 1) => Math.abs(a - b) <= e;
const meets = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const px = font => +(/(\d+(?:\.\d+)?)px/.exec(font || '') || [0, 12])[1];
// What the HUD's scripts draw while `body` runs: { ops, texts, rects, arcs, ret }, as the page's own functions would.
function RECORD(src, body, em, real) {
  const rec = { ops: [], texts: [], rects: [], arcs: [] };
  const any = new Proxy(function () { }, { get: () => any, apply: () => any });
  const pxOf = f => +(/(\d+(?:\.\d+)?)px/.exec(f || '') || [0, 12])[1], canvas = real ? document.createElement('canvas').getContext('2d') : null;
  const measure = (s, font) => real ? (canvas.font = font, canvas.measureText(String(s)).width) : String(s).length * pxOf(font) * em;
  const ctx = new Proxy({}, {
    get: (t, k) => k === 'fillText' ? (s, x, y, maxWidth) => { const o = { op: 'text', text: String(s), x, y, maxWidth, font: t.font, fill: t.fillStyle, align: t.textAlign }; rec.ops.push(o); rec.texts.push(o); }
      : k === 'fillRect' ? (x, y, w, h) => { const o = { op: 'rect', x, y, w, h, fill: t.fillStyle }; rec.ops.push(o); rec.rects.push(o); }
        : k === 'arc' ? (x, y, r) => { rec.arcs.push({ x, y, r, stroke: t.strokeStyle }); }
          : k === 'measureText' ? s => ({ width: measure(s, t.font) }) : k in t ? t[k] : any,
    set: (t, k, v) => { t[k] = v; return true; }
  });
  const wrapClip = new Function('ctx', 'return (' + String(window.wrapClip) + ')')(ctx);
  rec.ret = new Function('ctx', 'rec', 'wrapClip', src + '\n' + body)(ctx, rec, wrapClip);
  return rec;
}
const sketch = (world, body) => world.play(RECORD, HUD_SRC, body, EM, world.engine.name === 'firefox');
const widthOf = (world, t) => world.engine.name === 'firefox' ? null : t.text.length * px(t.font) * EM; // a browser's own measure is read in the page

// ---------- the target box ----------
When('{captain} targets/target a raider running dark {amount} away, with a name and an organisation of {int} letters each', function (c, away, n) {
  return this.play((away, n) => {
    U.orgs.zzorg = { id: 'zzorg', name: 'Velvethollow'.repeat(4).slice(0, n), kind: 'company', sp: 'free', law: 'N', moral: 'N', size: 'local', color: '#9aa3b5' };
    const e = spawnNPC('raider', 'raider', 'gate');
    Object.assign(e, { name: 'Starwhisper'.repeat(4).slice(0, n), org: 'zzorg', fac: 'human', role: 'patrol', hostP: true, smuggler: true, enemy: null, dest: null, vx: 0, vy: 0, x: P.x + away, y: P.y });
    F.ents = [e]; F.target = e; F.msgs = [];
  }, away, n);
});
// The target box as drawn: its plate, its lines under the plate's top, and the target's name, organisation, and distance.
async function targetBox(world) {
  const r = await sketch(world, `drawTargetBox(SYS(G.sys), P.st); const t = F.target;
    return { VW, ms: Math.min(210, VW * 0.26), name: t.name, org: orgName(t.org), dist: fmt(hyp(t.x - P.x, t.y - P.y)) };`);
  const { VW, ms } = r.ret, x = VW - ms - 14, y = 14 + ms + 10;
  const plate = r.rects.find(p => near(p.x, x, 0.5) && near(p.y, y, 0.5) && near(p.w, ms, 0.5));
  assert.ok(plate, 'the target box is drawn under the minimap');
  const lines = r.texts.filter(t => near(t.x, plate.x + 8, 0.5) && t.y > plate.y && t.y < plate.y + plate.h).sort((a, b) => a.y - b.y);
  world.box = { ...r.ret, plate, lines, limit: ms - 16 };
  return world.box;
}
const facts = b => b.lines.slice(2).flatMap(l => l.text.split(' · '));
Then('the target box gives the raider\'s name, and its organisation on a line of its own', async function () {
  const b = await targetBox(this);
  assert.ok(b.lines.length >= 3, `the box has ${b.lines.map(l => l.text)}`);
  assert.equal(b.lines[0].text, b.name, 'the first line is the raider\'s name');
  assert.equal(b.lines[1].text, b.org, 'the second is its organisation, alone');
});
Then('under them it says {string} and the distance to the raider, both whole', function (word) {
  const b = this.box, got = facts(b);
  assert.ok(got.includes(word) && got.includes(b.dist), `under the organisation: ${got}`);
  assert.ok(b.lines.slice(2).every(l => !l.text.includes('…')), 'none of it is cut');
});
Then('no line of the target box is wider than the box', function () {
  const b = this.box;
  for (const l of b.lines) assert.ok(widthOf(this, l) <= b.limit + 0.01 && (l.maxWidth === undefined || l.maxWidth >= widthOf(this, l) - 0.01), `"${l.text}" is wider than the ${b.limit} px of the box`);
});
Then('the raider\'s name and its organisation each end in {string}', async function (dots) {
  const b = await targetBox(this);
  assert.ok(b.lines[0].text.endsWith(dots) && b.lines[1].text.endsWith(dots), `the name and organisation read "${b.lines[0].text}" and "${b.lines[1].text}"`);
  assert.equal(b.lines[0].text.split(dots).length - 1, 1); assert.equal(b.lines[1].text.split(dots).length - 1, 1);
});
Then('under them the target box says {string}, {string}, and {string}, all whole', function (a, b2, d) {
  const got = facts(this.box);
  for (const w of [a, b2, d]) assert.ok(got.includes(w), `"${w}" is among ${got}`);
  assert.ok(this.box.lines.slice(2).every(l => !l.text.includes('…')), 'none of it is cut');
});

// ---------- the no-go ring ----------
// Draws the HUD with the readouts the story adds to hudBoxes() (this.readouts), and works out from what was drawn where the words may stand.
async function ring(world) {
  const r = await sketch(world, `const HB = hudBoxes; hudBoxes = () => HB().concat(${JSON.stringify(world.readouts || [])}); drawHUD();
    return { VW, VH, au: (F.ring / AU).toFixed(1), c: w2s(0, 0), rr: F.ring * CAM.z, ship: w2s(P.x, P.y), boxes: hudBoxes() };`);
  const { VW, VH, c, rr, ship } = r.ret, i = r.ops.findIndex(o => o.op === 'text' && o.text.startsWith('NO-GO'));
  const drawn = i < 0 ? null : { word: r.ops[i], plate: r.ops[i - 1] && r.ops[i - 1].op === 'rect' ? r.ops[i - 1] : null };
  const fills = ['rgba(6,9,20,0.78)', 'rgba(10,14,28,0.7)', 'rgba(8,12,26,0.8)', 'rgba(4,6,14,0.55)', 'rgba(8,12,26,0.85)'];
  const obstacles = r.ret.boxes.concat(r.rects.filter(p => typeof p.fill === 'string' && fills.includes(p.fill) && !(drawn && p === drawn.plate)));
  world.ring = { r, drawn, VW, VH, c, rr, ship, obstacles, font: drawn ? drawn.word.font : r.ret && '700 13px "LL Figures"', au: r.ret.au };
  return world.ring;
}
// The ring's points a pixel apart from the one nearest her ship, as far along the ring: where a plate for `text` may stand.
function spots(k, text, width) {
  const { c, rr, ship, VW, VH, obstacles } = k, th0 = Math.atan2(ship.y - c.y, ship.x - c.x), out = [];
  const W = width(text) + 10;
  for (let n = 0; n < 2 * Math.PI * rr; n++) {
    const q = { x: c.x + Math.cos(th0 + n / rr) * rr, y: c.y + Math.sin(th0 + n / rr) * rr };
    if (q.x < -50 || q.x > VW + 50 || q.y < -50 || q.y > VH + 50) continue;
    const cx = Math.min(Math.max(q.x, W / 2 + 2), VW - W / 2 - 2), p = { x: cx - W / 2, y: q.y - 9, w: W, h: 18 };
    if (p.x >= 0 && p.y >= 0 && p.x + p.w <= VW && p.y + p.h <= VH && q.x >= p.x && q.x <= p.x + p.w && !obstacles.some(b => meets(p, b))) out.push({ s: Math.min(n, 2 * Math.PI * rr - n), p });
  }
  return out;
}
const measureOf = (world, k) => world.engine.name === 'firefox' ? null : t => t.length * px(k.drawn.word.font) * EM;
Then('the words {string} stand on the no-go ring', async function (words) {
  const k = await ring(this);
  assert.ok(k.drawn, `no words stand on the no-go ring (${k.obstacles.length} readouts)`);
  assert.equal(k.drawn.word.text, words); assert.ok(k.drawn.plate, 'on a plate');
  const p = k.drawn.plate, y = p.y + 9, hits = [];
  for (let x = Math.floor(p.x); x <= p.x + p.w; x++) hits.push(Math.abs(Math.hypot(x - k.c.x, y - k.c.y) - k.rr));
  assert.ok(Math.min(...hits) <= 1.5, `the plate touches the ring (off by ${Math.min(...hits).toFixed(1)} px)`);
});
Then('they are clear of every readout, at the nearest such place to her ship', function () {
  const k = this.ring, p = k.drawn.plate, measure = measureOf(this, k);
  assert.ok(!k.obstacles.some(b => meets(p, b)), 'the plate lies over a readout');
  assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= k.VW && p.y + p.h <= k.VH, 'the plate is not wholly on the screen');
  if (!measure) return; // (a browser's measure is not the stand-in's: the nearest place is checked in jsdom)
  const all = spots(k, k.drawn.word.text, measure), best = Math.min(...all.map(o => o.s));
  // how far along the ring the drawn plate stands: the ring point whose plate is the drawn one, within 2 px
  const mine = all.filter(o => near(o.p.x, p.x, 2) && near(o.p.y, p.y, 2) && near(o.p.w, p.w, 2)).map(o => o.s);
  assert.ok(mine.length, 'the plate stands at no point of the ring that is clear');
  assert.ok(Math.min(...mine) <= best + 4, `the nearest place is ${best.toFixed(0)} px along the ring, the words stand ${Math.min(...mine).toFixed(0)} px along`);
});
// Readouts over the whole screen but a hole 24 px high round the point of the ring where the words stand now, just wide enough for `words`.
When('readouts leave room on the ring for {string} and no more', async function (words) {
  this.readouts = [];
  const k = await ring(this), p = k.drawn && k.drawn.plate; assert.ok(p, 'the words stand somewhere to begin with');
  const hw = (words.length * px(k.drawn.word.font) * EM + 10) / 2 + 0.5, x = p.x + p.w / 2, y = p.y + 9, VW = k.VW, VH = k.VH;
  assert.ok(this.engine.name === 'jsdom', 'the hole is made to the stand-in measure');
  this.readouts = [{ x: 0, y: 0, w: VW, h: y - 12 }, { x: 0, y: y + 12, w: VW, h: VH - y - 12 }, { x: 0, y: y - 12, w: x - hw, h: 24 }, { x: x + hw, y: y - 12, w: VW - x - hw, h: 24 }];
});
When('readouts leave no room on the ring', async function () {
  const k = await ring(this); this.readouts = [{ x: 0, y: 0, w: k.VW, h: k.VH }];
});
Then('no words stand on the no-go ring', async function () {
  const k = await ring(this); assert.equal(k.drawn, null, `"${k.drawn && k.drawn.word.text}" stands on the ring`);
});
Then('the ring is still drawn, in the view and in red on the minimap', function () {
  const k = this.ring;
  assert.ok(k.rr > 0, 'the ring is drawn in the view (the world sets F.ring as it draws it)');
  assert.ok(k.r.arcs.some(a => /^rgba\(255,90,80/.test(a.stroke)), 'the minimap has the ring in red');
});

// ---------- the prompt ----------
// The prompt as drawn: its lines (the texts in its colour above the foot), the plate that holds them, and the three bars.
async function prompt(world, spoolLeft) {
  const r = await sketch(world, `drawHUD(); return { VW, VH, prompt: hudPrompt(), msgs: F.msgs.map(m => m.text) };`);
  const colour = r.ret.prompt && /^Hyperdrive spooling/.test(r.ret.prompt) ? '#ff8a7f' : '#ffe28a';
  const lines = r.texts.filter(t => t.fill === colour && t.y > r.ret.VH - 130 && t.align === 'center' && t.text.length > 8).sort((a, b) => a.y - b.y);
  const w = t => world.engine.name === 'firefox' ? t.w : t.text.length * px(t.font) * EM;
  const plate = r.rects.filter(p => lines.length && lines.every(t => p.y <= t.y - 12 && p.y + p.h >= t.y && p.x <= t.x && p.x + p.w >= t.x)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  world.said = { r, lines, plate, colour, bars: r.rects.filter(p => p.fill === 'rgba(10,14,28,0.7)') };
  return world.said;
}
When(/^(?:she|he|they) parks? beside (.+), a port in the capital's system$/, function (name) {
  return this.play(name => {
    const l = SYS(G.sys).locs.find(l => l.sname === name); if (!l) throw new Error(`no port named ${name} in the capital's system`);
    STORY.parkBeside(l); STORY.frames(3);
  }, name);
});
Then('it gives the seconds left, and ends {string}', async function (tail) {
  const t = await this.play(() => hudPrompt());
  assert.match(t, /^Hyperdrive spooling: \d\.\d s /); assert.ok(t.endsWith(tail), `the prompt reads "${t}"`);
});
Then('it is in light red, and offers no key', async function () {
  const d = await prompt(this), t = d.r.ret.prompt;
  assert.ok(!/[\[\]]/.test(t), `the prompt names a key: ${t}`);
  assert.equal(d.lines.map(l => l.text).join(' '), t, 'it is drawn in #ff8a7f');
});
Then('the only other words about the spool are among the messages', async function () {
  const d = await prompt(this), words = /spool|shields down|helm locked|hyperdrive(?!:)/i, own = d.lines.map(l => l.text);
  const others = d.r.texts.filter(t => words.test(t.text) && !own.includes(t.text));
  assert.ok(others.length >= 1 && others.every(t => d.r.ret.msgs.some(m => m.startsWith(t.text.replace(/…$/, '')))), `other words: ${JSON.stringify(others.map(t => t.text))}`);
  assert.ok(!d.r.texts.some(t => /HYPERDRIVE SPOOLING/.test(t.text)), 'no line of capitals across the screen');
});
Then('the prompt begins {int} pixels or more to the right of the {count} bars', async function (gap, n) {
  const d = await prompt(this); assert.equal(d.bars.length, n, 'the bars');
  assert.ok(d.plate, 'the prompt has a plate');
  const right = Math.max(...d.bars.map(b => b.x + b.w));
  assert.ok(d.plate.x >= right + gap - 0.01, `the prompt begins ${(d.plate.x - right).toFixed(1)} px right of the bars`);
});
Then('it ends {int} pixels or more inside the window, with none of its words cut or squeezed', function (gap) {
  const d = this.said, VW = d.r.ret.VW;
  assert.ok(d.plate.x + d.plate.w <= VW - gap + 0.01, `the prompt ends ${(VW - d.plate.x - d.plate.w).toFixed(1)} px inside the window`);
  assert.equal(d.lines.map(l => l.text).join(' '), d.r.ret.prompt, 'the whole prompt is written, in order');
  for (const l of d.lines) assert.ok(!l.text.includes('…') && (l.maxWidth === undefined || l.maxWidth >= widthOf(this, l) - 0.01), `"${l.text}" is cut or squeezed`);
});
