'use strict';
// The living galaxy: gate links wear out unless somebody keeps them up.
// Links are kept safe by the civilisations at either end. Unmaintained links start
// worse and keep degrading; great gates need the most upkeep.
function upkeepOf(id) { const p = polOf(id); return { core: 1, settled: 0.95, colony: 0.6, claimed: 0.35, outpost: 0.15 }[p.status] || 0; }
function linkInfo(key) {
  const c = U.linkC || (U.linkC = new Map()); let L = c.get(key); if (L) return L;
  const [a, b] = key.split('|'), e = linkBetween(a, b), r = RNG(hash32(U.seed, 'link', key));
  if (e.crawl) { L = { a, b, cls: e.cls, m: 1, base: 1, decay: 0 }; c.set(key, L); return L; } // open space never wears out
  let ma = upkeepOf(a), mb = upkeepOf(b); if (e.cls === 3) { ma *= polOf(a).status === 'core' ? 1 : 0.75; mb *= polOf(b).status === 'core' ? 1 : 0.75; }
  const m = Math.max(ma, mb) * 0.7 + Math.min(ma, mb) * 0.3, up = U.decay;
  L = { a, b, cls: e.cls, m, base: clamp(0.22 + 0.78 * m + r.range(-0.08, 0.08) - (up - 1) * 0.12, 0.05, 1), decay: m >= 0.9 ? 0 : (1 - m) * 0.0025 * up * (e.cls === 3 ? 1.8 : e.cls === 2 ? 1.3 : 1) };
  c.set(key, L); return L;
}
function linkCond(key, day = G ? G.day : 0) {
  const L = linkInfo(key), wear = G && G.wear ? G.wear[key] || 0 : 0;
  return clamp(L.base - L.decay * Math.max(0, day) - wear, 0, 1);
}
const condLabel = c => c <= 0.02 ? 'collapsed' : c < 0.3 ? 'failing' : c < 0.55 ? 'unstable' : c < 0.8 ? 'worn' : 'sound';
// A link's condition in words, from this system: 'worn 62%'.
function gateLine(to) { const l = linkBetween(G.sys, to), c = linkCond(l.key); return `${condLabel(c)} ${Math.round(c * 100)}%`; }
