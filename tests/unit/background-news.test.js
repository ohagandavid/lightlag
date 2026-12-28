'use strict';
// Background news is a society rule; load the galaxy and its society without a browser.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

const g = part('society');
g.run("genUniverse({ seed: 21, stars: 1e12 }); G = { day: 0, sys: U.homeCiv.cap, events: [], known: {}, told: {} };");
function reset() {
  g.run("G = { day: 0, sys: U.homeCiv.cap, events: [], known: {}, told: {} }; U.bgNewsC = new Map();");
}
test('a background incident is reproducible even without visiting its source', () => {
  reset();
  const r = g.run(`(() => {
    const sid = U.homeCiv.cap, e = Array.from({ length: 200 }, (_, i) => backgroundEvent(sid, i)).find(Boolean);
    if (!e) return null;
    const epoch = Number(e.id.split(':').pop()), before = JSON.stringify(e);
    G.sys = 'not-the-source'; G.day = 1000000; U.bgNewsC.clear();
    const after = JSON.stringify(backgroundEvent(sid, epoch));
    return { before, after, empty: G.events.length === 0, id: e.id, epoch, valid: !!EVT[e.type] && e.type !== 'gatewear' && e.dur > 0 };
  })()`);
  assert.ok(r, 'no incident in 200 epochs');
  assert.equal(r.before, r.after);
  assert.ok(r.empty && r.valid && r.id.endsWith(':' + r.epoch));
});
test('the history query has bounded sources, epochs, and cache even at day one million', () => {
  reset();
  const r = g.run(`(() => {
    const sid = G.sys, sources = backgroundSources(sid);
    for (let i = 0; i < BG_NEWS.cache + 100; i++) backgroundEvent(sid, i);
    const cache = U.bgNewsC.size;
    G.day = 1000000;
    const first = Math.max(0, Math.floor((G.day - BG_NEWS.horizon) / BG_NEWS.epoch)), last = Math.floor(G.day / BG_NEWS.epoch);
    const original = backgroundEvent; let lookups = 0, n, again;
    backgroundEvent = (...args) => { lookups++; return original(...args); };
    try { n = materializeBackgroundNews(sid); } finally { backgroundEvent = original; }
    again = materializeBackgroundNews(sid);
    return { sources: sources.length, epochs: last - first + 1, cache, n, again, lookups,
      age: G.events.every(e => e.t <= G.day && G.day < e.t + e.dur + 140),
      unique: new Set(G.events.map(e => e.id)).size === G.events.length };
  })()`);
  assert.ok(r.sources >= 1 && r.sources <= 12);
  assert.ok(r.epochs <= 5 && r.cache <= 256 && r.n <= 60 && r.lookups <= 60);
  assert.equal(r.again, 0);
  assert.ok(r.age && r.unique);
});
test('background news uses normal lightlag and can be carried ahead of it', () => {
  reset();
  const r = g.run(`(() => {
    const origin = G.sys, dest = backgroundSources(origin).find(sid => sid !== origin);
    if (!dest) return null;
    const e = Array.from({ length: 200 }, (_, i) => backgroundEvent(origin, i)).find(Boolean);
    if (!e) return null;
    const delay = newsLag(origin, dest);
    G.day = e.t - 0.01; const future = backgroundLocalNews(origin).some(x => x.id === e.id);
    G.day = e.t; materializeBackgroundNews(origin);
    const atOrigin = G.events.some(x => x.id === e.id) && knows(e, origin);
    G.day = e.t + delay - 0.01; const before = knows(e, dest);
    (G.told[dest] = {})[e.id] = G.day; const delivered = knows(e, dest);
    delete G.told[dest]; G.day = e.t + delay; const after = knows(e, dest);
    return { delay, future, atOrigin, before, delivered, after };
  })()`);
  assert.ok(r && r.delay > 0);
  assert.deepEqual([r.future, r.atOrigin, r.before, r.delivered, r.after], [false, true, false, true, true]);
});
test('an active background market incident applies once and expires', () => {
  reset();
  const r = g.run(`(() => {
    const sid = G.sys, e = Array.from({ length: 200 }, (_, i) => backgroundEvent(sid, i)).find(x => x && x.goods);
    if (!e) return null;
    const good = Object.keys(e.goods)[0], l = settlements(sid)[0];
    G.day = e.t;
    const factor = evtFactor(l, good);
    G.events.push(e);
    const seen = evtFactor(l, good);
    G.day = e.t + e.dur; const expired = !evtActive(e);
    G.day = e.t + e.dur + 140; const forgotten = !backgroundLocalNews(sid).some(x => x.id === e.id);
    return { factor, seen, expired, forgotten, expected: e.goods[good] };
  })()`);
  assert.ok(r);
  assert.equal(r.factor, r.expected);
  assert.equal(r.seen, r.factor);
  assert.ok(r.expired && r.forgotten);
});

test('a received report survives a save round trip without saving the cache', () => {
  reset();
  const r = g.run(`(() => {
    const sid = G.sys, e = Array.from({ length: 200 }, (_, i) => backgroundEvent(sid, i)).find(Boolean);
    if (!e) return null;
    G.day = e.t; learnNews(sid);
    const saved = JSON.stringify(G), epoch = Number(e.id.split(':').pop());
    U.bgNewsC.clear(); G = JSON.parse(saved);
    const rebuilt = backgroundEvent(sid, epoch), before = G.events.length;
    materializeBackgroundNews(sid);
    return { retained: G.known[e.id] === G.day && G.events.some(x => x.id === e.id),
      same: JSON.stringify(e) === JSON.stringify(rebuilt), unique: before === G.events.length,
      noCache: !saved.includes('bgNewsC') };
  })()`);
  assert.ok(r && r.retained && r.same && r.unique && r.noCache);
});

test('a report reaches a system by its own lightlag and not a moment sooner', () => {
  reset();
  const r = g.run(`(() => {
    const origin = G.sys;
    for (const dest of backgroundSources(origin).filter(sid => sid !== origin && backgroundSources(sid).includes(origin))) {
      const e = Array.from({ length: 200 }, (_, i) => backgroundEvent(origin, i)).find(Boolean);
      if (!e) return null;
      const delay = newsLag(origin, dest);
      const held = day => { G.events = []; G.known = {}; G.day = day; materializeBackgroundNews(dest); return G.events.some(x => x.id === e.id); };
      return { delay, early: held(e.t + delay - 0.01), onTime: held(e.t + delay) };
    }
    return null;
  })()`);
  assert.ok(r && r.delay > 0, 'no neighbour that hears the origin');
  assert.deepEqual([r.early, r.onTime], [false, true]);
});
test('the sources of a crowded system are capped at the number the design allows', () => {
  const r = g.run(`(() => {
    const sid = '2724.-920.1.0';
    return { near: region(sid, BG_NEWS.hops, 1e6).length, cap: BG_NEWS.sources, sources: backgroundSources(sid).length };
  })()`);
  assert.ok(r.near > r.cap, `the system and its neighbours within two jumps must be more than ${r.cap}, they are ${r.near}`);
  assert.equal(r.sources, r.cap);
});
test('every status with a background rate can have an owner, so its incidents can happen', () => {
  const r = g.run('({ rates: Object.keys(BG_RATE).sort(), inhabited: [...INHABITED].sort() })');
  assert.deepEqual(r.rates, r.inhabited);
});
