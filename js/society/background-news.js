'use strict';
// The living galaxy: implicit, aggregated news history, independent of the captain.
// A sector/epoch supplies a shared theme; each inhabited system has at most one incident.
const BG_NEWS = { sector: 100, epoch: 60, horizon: 200, sources: 12, hops: 2, cache: 256, themeChance: 0.25 };
const BG_RATE = { core: 0.20, settled: 0.12, colony: 0.09, outpost: 0.06 };
// Persistent wars and gate damage need a causal ledger; they stay in the detailed layer.
const BG_TYPES = Object.fromEntries(Object.entries(EVT).filter(([k, v]) => v.dur && k !== 'gatewear').map(([k, v]) => [k, v.w]));
function backgroundTheme(a, epoch) {
  const sector = [a.x, a.y, a.z].map(v => Math.floor(v / BG_NEWS.sector)).join(',');
  return RNG(hash32(U.seed, 'bg-theme-v1', sector, epoch)).wpick(BG_TYPES);
}
// A pure, reproducible incident. Only the bounded cache (on U, not G) changes.
function backgroundEvent(sid, epoch) {
  if (!Number.isSafeInteger(epoch) || epoch < 0) return null;
  const key = sid + ':' + epoch, c = U.bgNewsC || (U.bgNewsC = new Map());
  if (c.has(key)) return c.get(key);
  const r = RNG(hash32(U.seed, 'bg-news-v1', sid, epoch));
  let e = null;
  const draw = r.f();
  // Avoid generating political or planetary detail on the common no-event path.
  if (draw < BG_RATE.core) {
    const p = polOf(sid);
    if (draw < (BG_RATE[p.status] || 0) && p.owner && !SP[ORG(p.owner).sp].nodock) {
      const s = SYS(sid), ports = settlements(sid);
      if (ports.length) {
        const type = r.chance(BG_NEWS.themeChance) ? backgroundTheme(stub(sid), epoch) : r.wpick(BG_TYPES);
        const v = EVT[type], l = r.pick(ports);
        const t = epoch * BG_NEWS.epoch + r.int(1, BG_NEWS.epoch) - 0.5;
        e = { id: 'bg:' + key, sys: sid, type, t, dur: v.dur, goods: v.goods || null,
          text: v.t.replace('%L', l.sname).replace('%S', s.name).replace('%C', cap(orgName(s.clan || 'wake'))) };
      }
    }
  }
  if (c.size >= BG_NEWS.cache) c.delete(c.keys().next().value);
  c.set(key, e);
  return e;
}
// Return only events that have happened and have not yet aged out of the normal news ledger.
// The loop is bounded by the retention window, even on the millionth day of a career.
function backgroundLocalNews(sid, day = G.day) {
  const out = [], last = Math.floor(day / BG_NEWS.epoch);
  if (!Number.isSafeInteger(last) || day < 0) return out;
  const first = Math.max(0, Math.floor((day - BG_NEWS.horizon) / BG_NEWS.epoch));
  for (let epoch = first; epoch <= last; epoch++) {
    const e = backgroundEvent(sid, epoch);
    if (e && e.t <= day && day < e.t + e.dur + 140) out.push(e);
  }
  return out;
}
function backgroundSources(sid) { return region(sid, BG_NEWS.hops, BG_NEWS.sources); }
// Import arrived reports only. The ordinary event list remains the source for known news,
// sharing, the log, and the dock and map panels; unobserved history is never saved.
function materializeBackgroundNews(sid) {
  const ids = new Set(G.events.map(e => e.id));
  let added = 0;
  for (const source of backgroundSources(sid)) for (const e of backgroundLocalNews(source)) {
    if (ids.has(e.id) || !knows(e, sid)) continue;
    G.events.push(e); ids.add(e.id); added++;
  }
  return added;
}
