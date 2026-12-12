'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

const TRANSIT_IN_MAX = 1;
function game() { const g = load(); g.run('startNew(11); ACT.undock()'); return g; }

test('news reaches each system only after its lightlag delay', () => {
  const g = game();
  const r = g.run(`(() => { const far = U.sys.reduce((b, s) => U.nd[G.sys][s.id] > U.nd[G.sys][b.id] ? s : b, U.sys[0]);
    const e = { id: 'tl', type: 'famine', sys: G.sys, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(e);
    const lag = U.nd[G.sys][far.id], here = knows(e, G.sys), before = knows(e, far.id);
    G.day += lag - 0.01; const almost = knows(e, far.id); G.day += 0.02; const after = knows(e, far.id);
    return { lag, here, before, almost, after }; })()`);
  assert.ok(r.lag > 10); assert.equal(r.here, true); assert.equal(r.before, false); assert.equal(r.almost, false); assert.equal(r.after, true);
});

test('telling a system the news makes it known there early and pays', () => {
  const g = load(); g.run('startNew(11)');
  const r = g.run(`(() => { const far = U.sys.find(s => U.nd[G.sys][s.id] > 20);
    const e = { id: 'ts', type: 'festival', sys: far.id, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(e); G.known.ts = G.day;
    const before = knows(e, G.sys), c0 = G.p.credits; ACT.share('ts'); return { before, after: knows(e, G.sys), paid: G.p.credits - c0 }; })()`);
  assert.equal(r.before, false); assert.equal(r.after, true); assert.ok(r.paid >= 100);
});

test('wars start and end per system as the news arrives', () => {
  const g = game();
  const r = g.run(`(() => { G.events = G.events.filter(e => e.type !== 'war' && e.type !== 'peace');
    const [a, b] = U.edges.find(([a, b]) => U.sys[a].owner && U.sys[b].owner && U.sys[a].owner !== U.sys[b].owner && EMPIRES.includes(U.sys[a].owner) && EMPIRES.includes(U.sys[b].owner));
    const A = U.sys[a].owner, B = U.sys[b].owner, far = U.sys.reduce((x, s) => U.nd[a][s.id] > U.nd[a][x.id] ? s : x, U.sys[0]).id;
    G.events.push({ id: 'w1', type: 'war', a: A, b: B, sys: a, t: G.day, text: 'w' });
    const r = { origin: warState(A, B, a), farEarly: warState(A, B, far), truth: trueWar(A, B) };
    G.day += U.nd[a][far] + 1; r.farLate = warState(A, B, far);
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
  const r = g.run(`(() => { G.p.cargo = { food: 40 }; G.p.credits = 5000; const e = U.adj[G.sys][0], d0 = G.day, c0 = G.p.credits;
    const gate = U.sys[G.sys].locs.find(l => l.gateTo === e.to); jump(gate); finishTransit();
    return { days: e.days, elapsed: G.day - d0, there: G.sys === e.to, wages: c0 - G.p.credits, food: 40 - (G.p.cargo.food || 0),
      logged: G.log.some(x => x.kind === 'transit') }; })()`);
  assert.equal(r.there, true);
  assert.ok(Math.abs(r.elapsed - r.days) < 1e-9, `elapsed ${r.elapsed} for a ${r.days}-day gate`);
  assert.equal(r.wages, r.days * 5, 'one deckhand paid for every day of the crossing');
  assert.equal(r.food, r.days, 'one ration a day for a small crew');
  assert.equal(r.logged, true);
});

test('a captain who leaves at once arrives ahead of the news', () => {
  const g = game();
  const r = g.run(`(() => { let best = null;
    for (const a of U.sys) for (const e of U.adj[a.id]) if (!best || U.nd[a.id][e.to] - e.days > best.gap) best = { from: a.id, to: e.to, gap: U.nd[a.id][e.to] - e.days };
    enterSystem(best.from); const ev = { id: 'race', type: 'festival', sys: best.from, t: G.day, dur: 400, goods: {}, text: 'x' }; G.events.push(ev); G.known.race = G.day;
    jump(U.sys[G.sys].locs.find(l => l.gateTo === best.to)); finishTransit();
    const atArrival = knows(ev, G.sys); G.day += best.gap + 0.01; const later = knows(ev, G.sys);
    let slower = 0; for (const a of U.sys) for (const e of U.adj[a.id]) if (U.nd[a.id][e.to] < e.days) slower++;
    return { gap: best.gap, atArrival, later, slower }; })()`);
  assert.ok(r.gap > 0); assert.equal(r.atArrival, false); assert.equal(r.later, true);
  assert.equal(r.slower, 0, 'news is never faster than a ship');
});

test('the transit animation runs in real frames, then hands control back', () => {
  const g = game();
  const r = g.run(`(() => { const s0 = G.sys, gate = U.sys[G.sys].locs.find(l => l.type === 'gate'); jump(gate);
    const started = !!F.transit, again = (jump(gate), F.transit.t); let frames = 0, crossedAt = -1;
    while (F.transit && frames < 600) { updateFlight(1 / 60); drawWorld(); drawHUD(); drawTransit(); frames++; if (crossedAt < 0 && G.sys !== s0) crossedAt = frames; }
    return { started, again, frames, crossedAt, there: G.sys === gate.gateTo, total: TRANSIT.IN + TRANSIT.TUN + TRANSIT.OUT, tun: TRANSIT.TUN,
      instant: (() => { const s1 = G.sys, g2 = U.sys[G.sys].locs.find(l => l.type === 'gate'); jump(g2); finishTransit(); return !F.transit && G.sys === g2.gateTo && G.sys !== s1; })() }; })()`);
  assert.equal(r.started, true); assert.equal(r.again, 0, 'a second jump during transit is ignored');
  assert.equal(r.there, true);
  assert.ok(r.total >= 5 && r.total <= 6, `animation lasts ${r.total}s: slow enough to read`);
  assert.ok(r.tun >= 3, `tunnel lasts ${r.tun}s, long enough to read the readout`);
  assert.ok(Math.abs(r.frames / 60 - r.total) < 0.05, `took ${r.frames} frames`);
  assert.ok(r.crossedAt > 0 && r.crossedAt / 60 <= TRANSIT_IN_MAX, 'the system changes early, hidden behind the tunnel');
  assert.equal(r.instant, true, 'finishTransit still completes a jump at once');
});

test('each gate transit leaves a full entry in the captain\'s log, kept through save and load', () => {
  const g = game();
  const r = g.run(`(() => { G.p.cargo = { food: 40 }; G.p.credits = 5000; const e = U.adj[G.sys][0], from = G.sys, d0 = G.day, n0 = G.log.length;
    jump(U.sys[G.sys].locs.find(l => l.gateTo === e.to)); finishTransit();
    const t = G.log.find(x => x.kind === 'transit'), arrive = G.day;
    autosave(); G.log = []; loadGame(); const back = G.log.find(x => x.kind === 'transit');
    UI.ship('log'); const html = $panel.innerHTML;
    return { e, from, d0, arrive, added: G.log.filter(x => x.kind === 'transit').length, t, back, names: [U.sys[from].name, U.sys[e.to].name], html }; })()`);
  const t = r.t;
  assert.equal(r.added, 1, 'one log entry per crossing');
  assert.equal(t.kind, 'transit');
  assert.equal(t.from, r.from); assert.equal(t.to, r.e.to); assert.equal(t.days, r.e.days);
  assert.ok(Math.abs(t.d0 - r.d0) < 1e-9); assert.ok(Math.abs(t.d - r.arrive) < 1e-9);
  assert.equal(t.wages, r.e.days * 5); assert.equal(t.food, r.e.days);
  assert.ok(t.text.includes(`${r.names[0]} → ${r.names[1]}`), t.text);
  assert.ok(t.text.includes(`${r.e.days} day`) && t.text.includes(`day ${r.arrive.toFixed(1)}`) && /Wages/.test(t.text) && /Rations eaten/.test(t.text), t.text);
  assert.deepEqual(r.back, t, 'the entry survives save and load');
  assert.ok(r.html.includes('class="transit"') && r.html.includes(r.names[1]), 'shown in the console Log tab');
});

test('old saves without a log, or with plain log entries, still load and show the Log tab', () => {
  const g = game();
  const r = g.run(`(() => { const s = JSON.parse(JSON.stringify(G)); delete s.log; applySave(s); const a = Array.isArray(G.log);
    G.log = [{ d: 3, text: 'Bought a thing.' }]; autosave(); loadGame(); let ok = true; try { UI.ship('log'); } catch (e) { ok = false; }
    return { a, ok, n: G.log.length }; })()`);
  assert.equal(r.a, true); assert.equal(r.ok, true); assert.equal(r.n, 1);
});
