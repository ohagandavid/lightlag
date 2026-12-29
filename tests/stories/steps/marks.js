'use strict';
// Mind your distance: what the Tactician marks round other peoples' ships, how it looks, what she says,
// and the words about her elsewhere. Page helpers: tests/stories/page/marks.js (STORY.marks). A step that
// names the ship by its people finds the first of them in the sky; "it" is the last one a Given placed.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const AMBER = '#ffb14a', YELLOW = '#ffe66a', WHITE = '#f4f4f4', RED = '#ff5b4f';
const COLOUR = { amber: AMBER, yellow: YELLOW, white: WHITE, red: RED };
const RINGS = {
  'solid amber': { col: AMBER, width: 2.5, dash: [] }, 'thin amber': { col: AMBER, width: 1, dash: [] },
  'dashed yellow': { col: YELLOW, width: 2.5, dash: [14, 8] }, 'dotted white': { col: WHITE, width: 3.5, dash: [0, 9], cap: 'round' }
};
const sp = name => name.toLowerCase();
// The ship the steps call "it": the last one a Given placed.
const it = () => STORY.mem.ship;
const wasMarked = (world, fac) => world.play(fac => !!STORY.marks.mark(STORY.marks.ship(fac)), fac);

// ---------- placing ships ----------
Given('a human trader is nearer her than it', function () { return this.play(() => { STORY.near('human', 'trader', 300, 150); STORY.marks.hold(); }); });
Given('a(n) {species} trader smuggling Dreamspore, her transponder off, is {int} metres away', function (s, d) {
  return this.play((s, d) => { const e = STORY.mem.ship = STORY.near(s, 'trader', d, 0); smuggle(e); STORY.marks.hold(); }, s, d);
});
Given(/^four (\w+) traders are ([\d, ]+(?:and )?[\d,]+) metres away$/, function (name, list) {
  const ds = list.replace(/and/g, ',').split(/,\s*/).filter(Boolean).reduce((a, x, i, all) => /^\d$/.test(x) && /^\d{3}$/.test(all[i + 1] || '') ? (all[i + 1] = x + all[i + 1], a) : a.concat(+x), []);
  return this.play((s, ds) => { for (const d of ds) STORY.near(s, 'trader', d, 0); STORY.marks.hold(); }, sp(name), ds);
});
Given('three Vashti traders are nearer her than it', function () {
  return this.play(() => { for (const [x, y] of [[250, 100], [300, -100], [350, 150]]) STORY.near('vashti', 'trader', x, y); STORY.marks.hold(); });
});
Given('a {species} trader that would ask her first is {int} metres away', function (s, d) {
  return this.play((s, d) => { const e = STORY.mem.ship = STORY.near(s, 'trader', d, 0); STORY.marks.hold(); STORY.mem.wouldAsk = true; }, s, d);
});
Given('a {species} trader that would let her closeness pass is {int} metres away', function (s, d) {
  return this.play((s, d) => { const e = STORY.mem.ship = STORY.near(s, 'trader', d, 0); STORY.marks.hold(); STORY.marks.stub(e, 'passes', 30); }, s, d);
});
Given('{captain} has/have learnt {species} etiquette in a cantina', function (c, s) { return this.play(s => { G.etiqKnown[s] = 1; }, s); });
When('a second {species} trader comes within radar range', function (s) { return this.play(s => { STORY.near(s, 'trader', 1000, 300); STORY.marks.hold(); }, s); });
When('a(n) {species} trader comes within radar range', function (s) { return this.play(s => { STORY.near(s, 'trader', 1000, -300); STORY.marks.hold(); }, s); });
When('a(n) {species} trader comes within radar range, farther off than all five', function (s) { return this.play(s => { STORY.near(s, 'trader', 2400, 0); STORY.marks.hold(); }, s); });
When('{captain} puts/put her/his/their Tactician ashore', function (c) { return this.play(() => { G.p.crew = G.p.crew.filter(x => x.role !== 'tactician'); syncP(); }); });

// ---------- what she does ----------
const aim = (world, who, v) => world.play((who, v) => { const e = who ? STORY.marks.ship(who) : STORY.mem.ship; STORY.marks.fly(e, v); }, who, v);
When('{captain} closes/close on it at {int} metres a second', function (c, v) { return aim(this, null, v); });
When('{captain} closes/close on the {species} ship at {int} metres a second', function (c, s, v) { return aim(this, s, v); });
When('{captain} closes/close on the {species} trader at {int} metres a second', function (c, s, v) { return this.play(() => STORY.frames(1)).then(() => aim(this, s, v)).then(() => this.play(() => STORY.frames(1))); });
When('{captain} turns/turn away', function (c) { return aim(this, null, -250); });
When('{captain} stops and the {species} ship closes on her at {int} metres a second', function (c, s, v) {
  return this.play((s, v) => { const e = STORY.marks.ship(s); P.vx = 0; P.vy = 0; const u = STORY.marks.toward(e); e.vx = -u.x * v; e.vy = -u.y * v; }, s, v);
});
When('{captain} drifts/drift inside its zone and it lets/let her/him/them off with a warning', function (c) {
  return this.play(() => {
    const e = STORY.mem.ship; STORY.marks.stand(e, 200, 0);
    const x = P.st.xlat; P.st.xlat = 1; STORY.dice({ f: 0 }, () => offend(e)); P.st.xlat = x;
    if (!e.warned || e.hostP) throw new Error('the warning was not given');
  });
});
When('{captain} drifts/drift inside its zone at {int} metres a second', function (c, v) { return this.play(v => STORY.marks.stand(STORY.mem.ship, 300, v), v); });
When('{captain} stops and zooms right in', function (c) { return this.play(() => { P.vx = 0; P.vy = 0; }); });
When('{captain} stops {int} metres from it and zooms right in', function (c, d) {
  return this.play(d => { STORY.marks.stand(STORY.mem.ship, d, 0); for (let i = 0; i < 20; i++) STORY.press('Equal'); STORY.frames(3); }, d);
});
When('{captain} backs/back off, sets/set course past the {species} ship, and engages/engage the autopilot', function (c, s) {
  return this.play(s => {
    const v = STORY.marks.ship(s), L = SYS(G.sys).locs.filter(l => l.type !== 'farstar' && l.type !== 'anomaly').map(l => ({ l, p: locPos(l, G.day) }))
      .map(o => ({ l: o.l, p: o.p, d: hyp(o.p.x - P.x, o.p.y - P.y) })).filter(o => o.d > 2200).sort((a, b) => a.d - b.d)[0];
    if (!L) throw new Error('no place beyond 2,200 m to fly to');
    const ux = (L.p.x - P.x) / L.d, uy = (L.p.y - P.y) / L.d;
    P.vx = 0; P.vy = 0; v.x = P.x + ux * 1300 - uy * 100; v.y = P.y + uy * 1300 + ux * 100; STORY.marks.hold();
    F.nav = L.l; F.target = null; STORY.press('KeyZ');
    if (!F.auto) throw new Error('the autopilot did not engage');
    const run = STORY.mem.past = { reds: 0, near: Infinity, frames: 0, states: [] };
    for (let i = 0; i < 2400; i++) {
      STORY.frames(1); v.vx = 0; v.vy = 0;
      const m = STORY.marks.mark(v); run.frames++;
      if (m) { run.near = Math.min(run.near, m.dist); if (m.state === 'red') run.reds++; }
      if (run.near < 300 && m && m.dist > run.near + 250) break;
      if (!F.auto) break;
    }
  }, s);
});
const aimAt = world => world;
When('{captain} targets/target it', function (c) {
  return this.play(() => { const e = STORY.mem.ship; for (let i = 0; i < 30 && F.target !== e; i++) STORY.press('Tab'); if (F.target !== e) throw new Error('Tab never reached it'); });
});
When('{captain} targets/target the {species} ship', function (c, s) {
  return this.play(s => { const e = STORY.marks.ship(s); for (let i = 0; i < 30 && F.target !== e; i++) STORY.press('Tab'); if (F.target !== e) throw new Error('Tab never reached the ship'); }, s);
});
When('{captain} hails/hail', function (c) { return this.play(() => { F.hailCD = 0; STORY.press('KeyH'); }); });
When('the {species} ship moves off', function (s) {
  return this.play(s => { const e = STORY.marks.ship(s); STORY.frames(2); STORY.mem.ringX = STORY.marks.layout(e).x; e.x += 150; STORY.marks.hold(); }, s);
});
When('the {species} ship turns hostile to her', function (s) { return this.play(s => { STORY.marks.ship(s).hostP = true; }, s); });
When('she comes inside its zone and it asks her to mind her distance', function () {
  return this.play(() => { const e = STORY.mem.ship; STORY.marks.stand(e, 300, 0); STORY.marks.stub(e, 'asks', 10); F.target = e; });
});
When('its pass has {int} seconds left to run', function (n) { return this.play(n => STORY.marks.rest(STORY.mem.ship, n), n); });
When('she is inside its zone and its pass has {int} seconds left to run', function (n) {
  return this.play(n => { const e = STORY.mem.ship; STORY.marks.stand(e, 200, 0); STORY.marks.rest(e, n); }, n);
});

// ---------- what the marks are ----------
Then(/^the (\w+) ship is ringed by a (solid amber|dashed yellow|dotted white|thin amber) ring, (\d+) metres out$/, async function (name, ring, r) {
  const m = await this.play(s => { const k = STORY.marks.mark(STORY.marks.ship(s)); return k && { r: k.r, look: markLook(k) }; }, sp(name));
  assert.ok(m, `the ${name} ship is not marked`);
  const want = RINGS[ring];
  assert.equal(m.r, +r, 'its radius');
  assert.deepEqual([m.look.col, m.look.width, m.look.dash, m.look.cap === 'round' ? 'round' : undefined], [want.col, want.width, want.dash, want.cap], `its ${ring} look`);
});
Then(/^the (\w+) ship has no ring$/, async function (name) {
  const m = await this.play(s => { const k = STORY.marks.mark(STORY.marks.ship(s)); return k && { r: k.r, kind: k.kind }; }, sp(name));
  assert.deepEqual(m, { r: null, kind: 'scan' });
});
Then('the ring\'s words read {string}', async function (words) {
  assert.equal(await this.play(() => { const k = STORY.marks.mark(STORY.mem.ship); return k ? k.words : 'not marked'; }), words);
});
Then('the words at the {species} ship read {string}', async function (s, words) {
  assert.equal(await this.play(s => { const k = STORY.marks.mark(STORY.marks.ship(s)); return k ? k.words : 'not marked'; }, s), words);
});
Then('the words stand on the ring at the point nearest her ship', async function () {
  const l = await this.play(() => { STORY.frames(2); const e = STORY.mem.ship, l = STORY.marks.layout(e), me = w2s(P.x, P.y); return { x: l.x, y: l.y, r: l.r, tx: l.tx, ty: l.ty, text: l.text, words: l.m.words, me }; });
  assert.equal(l.text, l.words, 'the words are shown');
  const d = Math.hypot(l.me.x - l.x, l.me.y - l.y);
  assert.ok(Math.abs(Math.hypot(l.tx - l.x, l.ty - l.y) - l.r) < 1, 'on the ring');
  assert.ok(Math.abs(l.tx - (l.x + (l.me.x - l.x) / d * l.r)) < 1 && Math.abs(l.ty - (l.y + (l.me.y - l.y) / d * l.r)) < 1, 'at the point nearest her ship');
});
Then('the ring moves with it', async function () {
  const r = await this.play(() => { STORY.frames(2); const l = STORY.marks.layout(STORY.marks.ship(STORY.mem.ship.fac)), c = w2s(STORY.mem.ship.x, STORY.mem.ship.y); return { x0: STORY.mem.ringX, x: l.x, cx: c.x }; });
  assert.ok(r.x > r.x0 + 50, `the ring moved right: ${r.x0} to ${r.x}`); assert.ok(Math.abs(r.x - r.cx) < 1, 'and is centred on the ship');
});
Then(/^the (\w+) ship's ring is (amber|yellow|white|red)(?:, with a line ([\d.]+) pixels wide)?$/, async function (name, col, width) {
  const m = await this.play(s => { const k = STORY.marks.mark(STORY.marks.ship(s)); return k && markLook(k); }, sp(name));
  assert.ok(m, `the ${name} ship is not marked`); assert.equal(m.col, COLOUR[col]);
  if (width) assert.equal(m.width, +width);
});
Then('the ring carries no words', async function () { assert.equal(await this.play(() => STORY.marks.mark(STORY.mem.ship).words), null); });
Then('the Tactician\'s line reads {string}', async function (text) { assert.equal(await this.play(() => { const l = tacLine(); return l && l.text; }), text); });
Then('the line counts {string}', async function (text) { assert.equal(await this.play(() => { const l = tacLine(); return l && `+${l.more} more`; }), text); });
Then('no part of the {species} ship\'s ring is on the screen', async function (s) {
  const r = await this.play(s => { const l = STORY.marks.layout(STORY.marks.ship(s)); return { shown: markRingShown(l), z: CAM.z, r: l.r, vw: VW, vh: VH }; }, s);
  assert.equal(r.shown, false, JSON.stringify(r));
});
Then(/^the (\w+) ship is (not )?marked$/, async function (name, not) { assert.equal(await wasMarked(this, sp(name)), !not); });
Then('the human trader is not marked', async function () { assert.equal(await this.play(() => !!STORY.marks.mark(STORY.mem.ships['human trader'][0])), false); });
Then('no ship is marked', async function () { assert.deepEqual(await this.play(() => tacMarks().length), 0); });
Then(/^the Quiet ships (\d+) and (\d+) metres away carry the words "(.+)"$/, async function (a, b, words) {
  const r = await this.play(ds => ds.map(d => { const e = F.ents.find(e => e.fac === 'quiet' && Math.round(hyp(e.x - P.x, e.y - P.y)) === d); return e && STORY.marks.mark(e).words; }), [+a, +b]);
  assert.deepEqual(r, [words, words]);
});
Then(/^the Kesh ship, whose ring is (\d+) metres from her, carries the words "(.+)"$/, async function (edge, words) {
  const k = await this.play(() => STORY.marks.mark(STORY.marks.ship('kesh')));
  assert.equal(Math.round(k.edge), +edge); assert.equal(k.words, words);
});
Then('the other two Quiet ships keep their rings, with no words', async function () {
  const r = await this.play(() => F.ents.filter(e => e.fac === 'quiet').map(e => STORY.marks.mark(e)).filter(m => m.dist > 650).map(m => [m.r, m.words]));
  assert.deepEqual(r, [[320, null], [320, null]]);
});
Then('the third line of its row in the target readout reads {string}', async function (text) {
  const r = await this.play(() => { const row = tacRows()[0]; return { who: row.e === STORY.mem.ship, line: row.manners }; });
  assert.deepEqual(r, { who: true, line: text });
});

// ---------- what she says ----------
Then('the message feed reads {string}', async function (text) {
  const msgs = await this.play(() => { STORY.marks.hold(); STORY.frames(15); return STORY.msgs(); });
  assert.ok(msgs.includes(text), msgs.join(' | '));
});
Then('the Tactician does not say it again', async function () {
  assert.equal(await this.play(() => { STORY.frames(15); return G.log.filter(e => e.text.startsWith('Tactician: ')).length; }), 1);
});
Then('the Tactician says nothing of the {species}', async function (s) {
  assert.equal(await this.play(s => { STORY.frames(15); return G.log.filter(e => e.text.includes(SP[s].etiqText)).length; }, s), 0);
});

// ---------- words elsewhere ----------
Then('the Tactical HUD\'s description ends {string}', async function (end) { assert.ok((await this.play(() => HUDS.tactical.desc)).endsWith(end)); });
Then('the Tactician\'s description reads {string}', async function (text) { assert.equal(await this.play(() => ROLES.tactician.desc), text); });
Then('the outfitter, the cantina, and the encyclopedia show those words', async function () {
  const r = await this.play(() => {
    const hud = HUDS.tactical.desc, role = ROLES.tactician.desc, out = {};
    STORY.dockAt(STORY.cylinder()); STORY.click('tab', 'outfit'); out.outfit = STORY.panelText().includes(hud);
    const was = crewCands; crewCands = l => [{ id: 'story', name: 'Tess Hale', sp: 'human', role: 'tactician', fee: ROLES.tactician.fee, wage: ROLES.tactician.wage }];
    try { STORY.click('tab', 'cantina'); out.cantina = STORY.panelText().includes(role); } finally { crewCands = was; }
    out.enc = [JSON.stringify(ENC.get(ENC.ref.hud('tactical'))).includes(JSON.stringify(hud).slice(1, -1)), JSON.stringify(ENC.get(ENC.ref.role('tactician'))).includes(role)];
    return out;
  });
  assert.deepEqual(r, { outfit: true, cantina: true, enc: [true, true] });
});
Then('a custom she has not learnt reads {string}', async function (text) {
  const e = await this.play(() => { delete G.etiqKnown.thalm; G.codex.thalm = 1; return JSON.stringify(ENC.get(ENC.ref.species('thalm'))); });
  assert.ok(e.includes(text), e);
});
const howTo = async (world, texts) => {
  const t = await world.play(() => { UI.help(); const t = STORY.panelText(); UI.close(); return t; });
  for (const x of texts) assert.ok(t.includes(x), `How to play lacks "${x}"`);
};
Then('How to play says a Tactician marks the zones, and names her marks as a way to learn the customs', function () { return howTo(this, ['Tactician', 'marks the zones other peoples keep round their ships', 'her marks are a way to learn the customs']); });
Then('How to play says the autopilot slows for a slow zone and does not steer round a no-go zone', function () { return howTo(this, ['The autopilot slows for a slow zone, and does not steer round a no-go zone']); });
Then('the Tactical HUD still costs {amount} credits, and a Tactician {int} to hire and {int} a day', async function (price, fee, wage) {
  assert.deepEqual(await this.play(() => [HUDS.tactical.price, ROLES.tactician.fee, ROLES.tactician.wage]), [price, fee, wage]);
});

// ---------- the cheat ----------
Then('a(n) {species} trader appears {int} metres away', async function (s, d) {
  const r = await this.play(s => { const e = F.ents[F.ents.length - 1]; return { fac: e.fac, role: e.role, d: hyp(e.x - P.x, e.y - P.y) }; }, s);
  assert.deepEqual([r.fac, r.role], [s, 'trader']); assert.ok(Math.abs(r.d - d) < 5, `${r.d} m away`);
});
Then('it is not hostile to her', async function () { assert.equal(await this.play(() => { const e = F.ents[F.ents.length - 1]; return hostileTo(e, P) || !!e.hostP; }), false); });
Then('the list of known codes names {string}', async function (code) { assert.ok((await this.play(() => runCheat('no such code').text)).includes(code)); });
Then('it is an unknown code', function () { assert.ok(this.cheatOut.includes(`Unknown cheat code "${this.cheatCode}"`), this.cheatOut); });

Then('the {species} ship\'s ring is never red on the way past', async function (s) {
  const r = await this.play(() => STORY.mem.past);
  assert.ok(r.near < 450, `she never came inside its zone (nearest ${Math.round(r.near)} m in ${r.frames} frames)`);
  assert.equal(r.reds, 0, 'frames with a red ring');
});
