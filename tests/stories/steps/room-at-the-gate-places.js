'use strict';
// Room at the gate: where she is. Out of a gate, up to a gate, out in open space, her first seconds after the
// hyperdrive, and a loaded career. The ships and the words are in room-at-the-gate.js; tests/gate-scene.js sets the scenes.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const scene = require('../../gate-scene');

const rg = (w, fn, ...a) => w.play(scene).then(() => w.play(fn, ...a));

// ---------- a civilisation within reach ----------
// The nearest system held by a civilisation of a people, by the gates her ship fits through.
Given('a system held by a {species} civilisation lies within {count} jumps', async function (sp, n) {
  const r = await rg(this, (sp, n) => {
    const R = STORY.mem.rg, prev = new Map([[G.sys, null]]); let front = [G.sys], found = null;
    for (let h = 1; h <= n && !found; h++) {
      const next = [];
      for (const u of front) for (const e of links(u)) {
        if (prev.has(e.to) || !fitsRing(linkRing(e)) || !gateFor(SYS(u), e.to)) continue;
        prev.set(e.to, u); next.push(e.to);
        const o = SYS(e.to).owner; if (!found && o && ORG(o).kind === 'empire' && ORG(o).sp === sp) found = e.to;
      }
      front = next;
    }
    if (!found) return null;
    const path = [found]; while (prev.get(path[0]) != null) path.unshift(prev.get(path[0]));
    R.target = found; R.path = path; R.civ = SYS(found).owner; R.r0[R.civ] = rep(R.civ);
    return path.length;
  }, sp, n);
  assert.ok(r, `no ${sp} civilisation within ${n} jumps`);
});
const standing = (w, n) => rg(w, n => { const R = STORY.mem.rg; G.rep[R.civ] = n; R.r0[R.civ] = n; }, n);
Given('that civilisation counts her/him/them a friend, with a standing of {int}', function (n) { return standing(this, n); });
Given(/^that civilisation neither likes nor dislikes (?:her|him|them), with a standing of (-?\d+)$/, function (n) { return standing(this, +n); });

// ---------- out of a gate ----------
When('{captain} travels/travel gate by gate to the last gate before it', async function (c) {
  const r = await rg(this, () => {
    const R = STORY.mem.rg, p = R.path; G.p.wards = Math.max(G.p.wards || 0, 20); G.p.cargo.food = Math.max(G.p.cargo.food || 0, 400);
    for (let i = 1; i < p.length - 1; i++) { STORY.jumpTo(p[i]); if (F.dead) throw new Error('the ship was lost'); }
    F.ents = []; STORY.lineUpFor(R.target); return G.sys === p[p.length - 2];
  });
  assert.ok(r, 'she is not in the system before it');
});
When('{captain} goes/go through that gate, to where a trader of that civilisation holds station {int} metres from the way out', async function (c, d) {
  const r = await rg(this, d => {
    const R = STORY.mem.rg, from = G.sys; STORY.press('KeyJ');
    if (!F.transit) throw new Error(`J at the gate did nothing: ${STORY.lastMsg()}`);
    STORY.crossing(600, true);
    const gp = locPos(gateFor(SYS(G.sys), from), G.day), h = Math.hypot(P.x - gp.x, P.y - gp.y) || 1;
    R.stage(R.civ, gp.x + (P.x - gp.x) / h * d, gp.y + (P.y - gp.y) / h * d);
    return { sys: G.sys, open: UI.open, near: Math.hypot(STORY.mem.ship.x - P.x, STORY.mem.ship.y - P.y) };
  }, d);
  assert.equal(r.open, 'transit', 'the Gate Transit window did not come up'); assert.ok(r.near < 380, `the ship is ${r.near} from her`);
});
When('{captain} closes/close the Gate Transit window, and a second passes', function (c) {
  return this.play(() => { if (UI.open !== 'transit') throw new Error(`${UI.open} is open`); STORY.press('Enter'); if (UI.open) throw new Error('the window stayed open'); STORY.frames(60); });
});
When('{captain} reads/read the Gate Transit window for a minute before closing it', function (c) {
  return this.play(() => { if (UI.open !== 'transit') throw new Error(`${UI.open} is open`); STORY.frames(3600); STORY.press('Enter'); if (UI.open) throw new Error('the window stayed open'); });
});
When('{captain} opens/open the captain\'s console for a minute and closes/close it', function (c) {
  return this.play(() => { STORY.press('KeyI'); if (!UI.open) throw new Error('the console did not open'); STORY.frames(3600); STORY.press('KeyI'); if (UI.open) throw new Error(`${UI.open} stayed open`); });
});

// ---------- up to a gate, and out in open space ----------
Given('{captain} has/have flown for a minute, to hold still {int} from the middle of a gate and 3,000 from any port', async function (c, d) {
  await rg(this, d => { const R = STORY.mem.rg; R.minute(); const s = R.byGate(d), v = locVel(s.g, G.day); R.hold(s.x, s.y, v); }, d);
});
Given('{captain} has/have flown a minute out into open space, 3,000 from any port or gate', async function (c) {
  await rg(this, () => { const R = STORY.mem.rg; R.minute(); const s = R.open(); R.hold(s.x, s.y); });
});

// ---------- the hyperdrive, and a loaded career ----------
Given('{captain} flies/fly a Concord Fleet Carrier with a hyperdrive', function (c) {
  return this.play(() => {
    const p = G.p, h = HULL.concord;
    p.hull = 'concord'; p.pods = 0; p.quarters = 0; p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length); p.cd = [];
    fitHull('concord'); syncP(); p.cargo.food = 400;
  });
});
// where she would come out, as enterSystem puts her: 260 in from the ring on the side she came from, with no gate to her old system
Given('a system held by a {species} civilisation lies within reach of it, one where she will come out 3,000 or more from any port or gate', async function (sp) {
  const r = await rg(this, sp => {
    const R = STORY.mem.rg, from = G.sys;
    for (const id of region(G.sys, 4, 200)) {
      const s = SYS(id), o = s.owner;
      if (id === from || !o || ORG(o).kind !== 'empire' || ORG(o).sp !== sp || gateFor(s, from)) continue;
      const fa = stub(from), sa = stub(id), gp = polar(s.gateR, Math.atan2(fa.y - sa.y, fa.x - sa.x)), d = Math.hypot(gp.x, gp.y) || 1;
      const x = gp.x - gp.x / d * 260, y = gp.y - gp.y / d * 260, day = G.day + hyperDays(from, id) + 1;
      if (s.locs.every(l => { if (l.type !== 'gate' && !l.settle) return true; const q = locPos(l, day); return Math.hypot(q.x - x, q.y - y) >= 3300; })) { R.target = id; R.civ = o; R.r0[o] = rep(o); return id; }
    }
    return null;
  }, sp);
  assert.ok(r, `no ${sp} system within reach where she would come out in open space`);
});
When('{captain} jumps/jump there by hyperdrive', async function (c) {
  const r = await rg(this, () => {
    const R = STORY.mem.rg, to = R.target, a = stub(G.sys), b = stub(to);
    while (nearestInteract() && nearestInteract().type === 'gate') P.x += 800;
    P.a = Math.atan2(b.y - a.y, b.x - a.x); P.vx = P.vy = 0; F.ents = []; G.hyper = to;
    STORY.press('KeyJ'); STORY.framesUntil(() => F.transit || F.dead, 'the jump', 300); if (F.dead) throw new Error('the ship was lost');
    STORY.crossing();
    const near = SYS(G.sys).locs.filter(l => l.type === 'gate' || l.settle).map(l => { const q = locPos(l, G.day); return Math.hypot(q.x - P.x, q.y - P.y); });
    return { sys: G.sys === to, min: Math.min(...near) };
  });
  assert.ok(r.sys, 'she did not come out in the system'); assert.ok(r.min >= 3000, `she came out ${Math.round(r.min)} from a port or gate`);
});
Given('{captain} is/are in a career saved 3,000 or more from any port or gate', async function (c) {
  const r = await rg(this, () => {
    const R = STORY.mem.rg; R.minute(); const s = R.open(); R.hold(s.x, s.y);
    STORY.press('Escape'); STORY.click('save'); STORY.press('Escape'); return UI.open;
  });
  assert.equal(r, null);
});
When('a trader of that civilisation comes to hold station {int} metres away', function (d) {
  return rg(this, d => { const R = STORY.mem.rg; R.beside(R.civ, d); STORY.frames(15); }, d);
});
