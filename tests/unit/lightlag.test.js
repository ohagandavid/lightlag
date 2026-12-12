'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

function game() { const g = load(); g.run('startNew(11); ACT.undock()'); return g; }

test('news reaches each system only after its lightlag delay', () => {
  const g = game();
  const r = g.run(`(() => { const far = U.sys.reduce((b, s) => U.dd[G.sys][s.id] > U.dd[G.sys][b.id] ? s : b, U.sys[0]);
    const e = { id: 'tl', type: 'famine', sys: G.sys, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(e);
    const lag = U.dd[G.sys][far.id], here = knows(e, G.sys), before = knows(e, far.id);
    G.day += lag - 0.01; const almost = knows(e, far.id); G.day += 0.02; const after = knows(e, far.id);
    return { lag, here, before, almost, after }; })()`);
  assert.ok(r.lag > 10); assert.equal(r.here, true); assert.equal(r.before, false); assert.equal(r.almost, false); assert.equal(r.after, true);
});

test('telling a system the news makes it known there early and pays', () => {
  const g = load(); g.run('startNew(11)');
  const r = g.run(`(() => { const far = U.sys.find(s => U.dd[G.sys][s.id] > 20);
    const e = { id: 'ts', type: 'festival', sys: far.id, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(e); G.known.ts = G.day;
    const before = knows(e, G.sys), c0 = G.p.credits; ACT.share('ts'); return { before, after: knows(e, G.sys), paid: G.p.credits - c0 }; })()`);
  assert.equal(r.before, false); assert.equal(r.after, true); assert.ok(r.paid >= 100);
});

test('wars start and end per system as the news arrives', () => {
  const g = game();
  const r = g.run(`(() => { G.events = G.events.filter(e => e.type !== 'war' && e.type !== 'peace');
    const [a, b] = U.edges.find(([a, b]) => U.sys[a].owner && U.sys[b].owner && U.sys[a].owner !== U.sys[b].owner && EMPIRES.includes(U.sys[a].owner) && EMPIRES.includes(U.sys[b].owner));
    const A = U.sys[a].owner, B = U.sys[b].owner, far = U.sys.reduce((x, s) => U.dd[a][s.id] > U.dd[a][x.id] ? s : x, U.sys[0]).id;
    G.events.push({ id: 'w1', type: 'war', a: A, b: B, sys: a, t: G.day, text: 'w' });
    const r = { origin: warState(A, B, a), farEarly: warState(A, B, far), truth: trueWar(A, B) };
    G.day += U.dd[a][far] + 1; r.farLate = warState(A, B, far);
    G.events.push({ id: 'p1', type: 'peace', a: A, b: B, sys: a, t: G.day, text: 'p' });
    r.originPeace = warState(A, B, a); r.farStillFighting = warState(A, B, far);
    (G.told[far] = {}).p1 = G.day; r.farToldPeace = warState(A, B, far);
    return r; })()`);
  assert.deepEqual(r, { origin: true, farEarly: false, truth: true, farLate: true, originPeace: false, farStillFighting: true, farToldPeace: false });
});

test('events keep generating and old ones are pruned', () => {
  const g = game();
  const r = g.run(`(() => { const n0 = G.events.length; for (let d = 0; d < 400; d++) { G.day += 1; dailyTick(); }
    return { n0, n1: G.events.length, oldest: Math.min(...G.events.filter(e => e.dur).map(e => e.t)), day: G.day,
      knownDangling: Object.keys(G.known).filter(k => !G.events.some(e => e.id === k)).length }; })()`);
  assert.ok(r.n1 > 20 && r.n1 < 400, `event count ${r.n1}`);
  assert.ok(r.day - r.oldest < 250, 'stale events not pruned');
  assert.ok(r.knownDangling < 60);
});
