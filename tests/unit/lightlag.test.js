'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

function game() { const g = load(); g.run('startNew(11); ACT.undock()'); return g; }

test('news reaches each system only after its lightlag delay', () => {
  const g = game();
  const r = g.run(`(() => { const far = nearSystems(6, 300).reduce((b, s) => newsLag(G.sys, s.id) > newsLag(G.sys, b.id) ? s : b);
    const e = { id: 'tl', type: 'famine', sys: G.sys, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(e);
    const L = newsLag(G.sys, far.id), here = knows(e, G.sys), before = knows(e, far.id);
    G.day += L - 0.01; const almost = knows(e, far.id); G.day += 0.02; const after = knows(e, far.id);
    return { lag: L, here, before, almost, after }; })()`);
  assert.ok(r.lag > 10); assert.equal(r.here, true); assert.equal(r.before, false); assert.equal(r.almost, false); assert.equal(r.after, true);
});

test('telling a system the news makes it known there early and pays', () => {
  const g = load(); g.run('startNew(11)');
  const r = g.run(`(() => { const far = nearSystems(6, 300).find(s => newsLag(G.sys, s.id) > 20);
    const e = { id: 'ts', type: 'festival', sys: far.id, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(e); G.known.ts = G.day;
    const before = knows(e, G.sys), c0 = G.p.credits; ACT.share('ts'); return { before, after: knows(e, G.sys), paid: G.p.credits - c0 }; })()`);
  assert.equal(r.before, false); assert.equal(r.after, true); assert.ok(r.paid >= 100);
});

test('wars start and end per system as the news arrives', () => {
  const g = game();
  const r = g.run(`(() => { G.events = G.events.filter(e => e.type !== 'war' && e.type !== 'peace');
    const [a, b, A, B] = borders(region(G.sys, 6, 300))[0];
    const far = nearSystems(8, 400).reduce((x, s) => newsLag(a, s.id) > newsLag(a, x.id) ? s : x).id;
    G.events.push({ id: 'w1', type: 'war', a: A, b: B, sys: a, t: G.day, text: 'w' });
    const r = { origin: warState(A, B, a), farEarly: warState(A, B, far), truth: trueWar(A, B) };
    G.day += newsLag(a, far) + 1; r.farLate = warState(A, B, far);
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

test('a gate crossing takes its days for the player too, with upkeep for each day', () => {
  const g = game();
  const r = g.run(`(() => { G.p.cargo = { food: 40 }; G.p.credits = 5000; G.p.wards = 3; const e = links(G.sys)[0], d0 = G.day, c0 = G.p.credits;
    const gate = gateFor(SYS(G.sys), e.to); jump(gate, e.to); finishTransit();
    return { days: e.days, elapsed: G.day - d0, there: G.sys === e.to, wages: c0 - G.p.credits, food: 40 - (G.p.cargo.food || 0),
      logged: G.log.some(x => /Gate transit from/.test(x.text)) }; })()`);
  assert.equal(r.there, true);
  assert.ok(Math.abs(r.elapsed - r.days) < 1e-9, `elapsed ${r.elapsed} for a ${r.days}-day gate`);
  assert.equal(r.wages, r.days * 5, 'one deckhand paid for every day of the crossing');
  assert.equal(r.food, r.days, 'one ration a day for a small crew');
  assert.equal(r.logged, true);
});

test('a captain who leaves at once arrives ahead of the news', () => {
  const g = game();
  const r = g.run(`(() => { let best = null; G.p.wards = 3; G.p.cargo.food = 200; const ids = region(G.sys, 4, 120);
    for (const a of ids) for (const e of links(a)) if (linkCond(e.key) > 0.55 && (!best || newsLag(a, e.to) - e.days > best.gap)) best = { from: a, to: e.to, gap: newsLag(a, e.to) - e.days };
    enterSystem(best.from); const ev = { id: 'race', type: 'festival', sys: best.from, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(ev); G.known.race = G.day;
    jump(gateFor(SYS(G.sys), best.to), best.to); finishTransit();
    const atArrival = knows(ev, G.sys); G.day += best.gap + 0.01; const later = knows(ev, G.sys);
    let slower = 0; for (const a of ids) for (const e of links(a)) if (newsLag(a, e.to) < e.days) slower++;
    return { gap: best.gap, atArrival, later, slower, there: G.sys === best.to }; })()`);
  assert.equal(r.there, true); assert.ok(r.gap > 0); assert.equal(r.atArrival, false); assert.equal(r.later, true);
  assert.equal(r.slower, 0, 'news is never faster than a ship');
});

test('the transit animation runs in real frames, then hands control back', () => {
  const g = game();
  const r = g.run(`(() => { G.p.wards = 3; const s0 = G.sys, gate = SYS(G.sys).locs.find(l => l.type === 'gate'), to = gate.links[0]; jump(gate, to);
    const started = !!F.transit, again = (jump(gate, to), F.transit.t); let frames = 0, crossedAt = -1;
    while (F.transit && frames < 400) { updateFlight(1 / 60); drawWorld(); drawHUD(); drawTransit(); frames++; if (crossedAt < 0 && G.sys !== s0) crossedAt = frames; }
    return { started, again, frames, crossedAt, there: G.sys === to, total: TRANSIT.IN + TRANSIT.TUN + TRANSIT.OUT }; })()`);
  assert.equal(r.started, true); assert.equal(r.again, 0, 'a second jump during transit is ignored');
  assert.equal(r.there, true);
  assert.ok(r.total >= 1.5 && r.total <= 2.6, `animation lasts ${r.total}s`);
  assert.ok(Math.abs(r.frames / 60 - r.total) < 0.05, `took ${r.frames} frames`);
  assert.ok(r.crossedAt > 0 && r.crossedAt / 60 < 0.6, 'the system changes early, hidden behind the tunnel');
});

test('news only happens in reach, and war is declared between neighbouring governments', () => {
  const g = game();
  const r = g.run(`(() => { const near = new Set(region(G.sys, NEWS_HOPS, 400)); let far = 0, wars = 0, bad = 0;
    for (let i = 0; i < 300; i++) { const e = makeEvent(G.day); if (!e) continue; if (!near.has(e.sys)) far++;
      if (e.type === 'war' || e.type === 'peace') { wars++; if (!isPolity(e.a) || !isPolity(e.b) || e.a === e.b) bad++; } }
    return { far, wars, bad }; })()`);
  assert.equal(r.far, 0); assert.equal(r.bad, 0); assert.ok(r.wars > 0, 'no wars in 300 events');
});

test('news is slower than the ship even beyond the exact search range', () => {
  const g = game();
  const r = g.run(`(() => { let bad = 0, n = 0; for (const s of nearSystems(10, 400)) { n++; if (s.id !== G.sys && newsLag(G.sys, s.id) <= lag(G.sys, s.id)) bad++; } return { bad, n }; })()`);
  assert.ok(r.n > 50); assert.equal(r.bad, 0);
});
