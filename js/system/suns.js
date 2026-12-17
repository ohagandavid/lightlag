'use strict';
// The in-system map generator: suns, and the gravity wells of the heavy ones.
// The suns of a system circle their common centre, the origin of its map: one sun sits still
// there; a binary's close pair wheels round it every few days, the planets circling both; a
// ternary adds a third sun on a wide, slow orbit out beyond the planets. Own random streams,
// so nothing else in the system changes.
function makeSuns(s, a) {
  const st = s.star; if (!st) return [];
  const c = st.comps || []; s.pairSpan = 0;
  if (!c.length) return [{ st, r: 0, a0: 0, w: 0 }];
  const q = RNG(hash32(a.seed, 'sunorb')), b = c[0], D = (st.r + b.r) * q.range(2.2, 3), a0 = q.range(0, TAU), w = q.range(1.2, 1.8) * (q.chance(0.5) ? 1 : -1), M = st.m + b.m;
  s.pairSpan = D + b.r;
  return [{ st, r: D * b.m / M, a0, w }, { st: b, r: D * st.m / M, a0: a0 + Math.PI, w }];
}
function addThirdSun(s, a) {
  const c = s.star && s.star.comps; if (!c || c.length < 2) return;
  const q = RNG(hash32(a.seed, 'sun3')), far = Math.max(0, ...s.locs.filter(l => l.orbit && l.orbit.p < 0).map(l => l.orbit.r + l.radius), ...s.belts.map(b => b.r + 600));
  const r3 = Math.max(6 * AU, far + 2200 + c[1].r);
  s.suns.push({ st: c[1], r: r3, a0: q.range(0, TAU), w: 0.16 * Math.pow(1000 / r3, 1.5) * (q.chance(0.5) ? 1 : -1), far: true });
}
const sunPos = (u, day) => u.r ? { x: Math.cos(u.a0 + u.w * day) * u.r, y: Math.sin(u.a0 + u.w * day) * u.r } : { x: 0, y: 0 };
// The suns named for a panel: "Yellow dwarf", or "Binary: Yellow dwarf and Red dwarf".
function starLabel(s) {
  if (!s.star) return s.deep ? 'Deep space, no star' : 'Rogue planet, no star';
  const n = s.suns.map(u => u.st.name.toLowerCase());
  if (n.length === 2) return `Binary: ${cap(n[0])} and ${n[1]}`;
  if (n.length === 3) return `Ternary: ${cap(n[0])}, ${n[1]}, and ${n[2]}`;
  return s.star.name;
}

const wellOf = s => s && s.star && WELL[s.star.cls] || null;
function wellPull(w, d) { const steep = d < w.deep ? 6 : d < w.deep * 1.15 ? 1 + 5 * (w.deep * 1.15 - d) / (w.deep * 0.15) : 1; return w.gm / Math.max(d * d, 1) * steep; }
const noGoR = (w, acc) => Math.sqrt(w.gm / Math.max(acc, 1));
