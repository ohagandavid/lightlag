'use strict';
// The galaxy creator: distances over the gate network, lightlag, and hyperlight.
function bfs(src, maxH, capN = 2500) {
  const key = src + '#' + maxH + '#' + capN; let m = U.bfsC.get(key); if (m) return m;
  m = new Map([[src, 0]]); let front = [src];
  for (let h = 1; h <= maxH && front.length && m.size < capN; h++) { const nx = []; for (const u of front) for (const e of links(u)) if (!m.has(e.to) && m.size < capN) { m.set(e.to, h); nx.push(e.to); } front = nx; }
  if (U.bfsC.size > 300) U.bfsC.delete(U.bfsC.keys().next().value);
  U.bfsC.set(key, m); return m;
}
const region = (src, maxH, capN = 400) => [...bfs(src, maxH, capN).keys()];
function hops(a, b) {
  if (a === b) return 0;
  const m = bfs(a, 10); if (m.has(b)) return m.get(b);
  return Math.max(11, Math.round(dist3(stub(a), stub(b)) / 6));
}
const LAG_MAX = 60;     // days of lightlag computed exactly over the gate graph; farther, news goes by hyperlight
// Days news sits in a system before a ship carries it on: short in busy, settled space, long where few ships go.
function newsWait(sid) { const p = polOf(sid); return p.owner && SP[ORG(p.owner).sp].nodock ? 3 : p.status === 'core' ? 0.5 : p.status === 'settled' ? 1.5 : p.status === 'colony' || p.status === 'outpost' ? 2.5 : 4; }
// Gate days along the cheapest route (lagFrom), and the news delay (lagFrom(src, true)):
// news rides ordinary ships, so at every system on the way it waits for the next departure
// (newsWait, above). A captain who leaves at once skips those waits.
function lagFrom(src, news) {
  const C = news ? (U.newsC || (U.newsC = new Map())) : U.lagC;
  let m = C.get(src); if (m) return m;
  m = new Map(); const done = new Set(), heap = [[0, src]];
  const push = it => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let s = i; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === i) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return top; };
  while (heap.length) {
    const [d, u] = pop(); if (done.has(u)) continue; done.add(u); m.set(u, d);
    const w = news ? newsWait(u) : 0;
    for (const e of links(u)) { const nd = d + w + e.days; if (nd <= LAG_MAX && !done.has(e.to)) push([nd, e.to]); }
  }
  if (C.size > 200) C.delete(C.keys().next().value);
  C.set(src, m); return m;
}
function lag(a, b) {
  if (a === b) return 0;
  const m = lagFrom(a); if (m.has(b)) return m.get(b);
  return Math.max(LAG_MAX + 1, Math.round(dist3(stub(a), stub(b)) * 1.7 + 4));
}
// Hyperlight: every settled system beams its news out at HYPERLIGHT days a light-year. Far
// slower than a ship crossing gates, but it never stops, so news reaches every system in the
// end. Ships carry news only within LAG_MAX days over the gate graph; beyond that only the
// hyperlight signal gets there. Capital ships' hyperdrives cross space at the same speed.
const HYPERLIGHT = 10; // days per light-year
const hyperDays = (a, b) => a === b ? 0 : Math.max(1, Math.round(dist3(stub(a), stub(b)) * HYPERLIGHT));
// By ship, or null when no ship carries the news there within LAG_MAX days.
function shipNewsLag(a, b) { if (a === b) return 0; const m = lagFrom(a, true); return m.has(b) ? m.get(b) : null; }
function newsLag(a, b) {
  if (a === b) return 0;
  const s = shipNewsLag(a, b), h = hyperDays(a, b);
  return s == null ? h : Math.min(s, h);
}
