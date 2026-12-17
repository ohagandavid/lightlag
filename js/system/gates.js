'use strict';
// The in-system map generator: where the gates stand.
// Gates sit a couple of AU or more clear of every gravity well (the star, and the
// orbits of its planets). Every gate pairs with exactly one far gate; in crowded regions
// neighbouring systems share bigger gates sited farther out (js/galaxy/gates.js, shared gates).
function placeGates(s) {
  const a = stub(s.id);
  const well = s.rogue || !s.star ? 1.6 * AU : Math.min(11 * AU, 2 * AU * Math.max(1, Math.sqrt(s.star.m)) * (s.cls === 3 ? 1.8 : s.cls === 2 ? 1.3 : 1) + s.star.r);
  const orbs = s.locs.filter(l => l.type === 'planet' && l.orbit && l.orbit.p < 0).map(l => [l.orbit.r, l.radius > 140 ? 1.1 * AU : 0.55 * AU]);
  const wl = wellOf(s);
  let R0 = Math.max(well, wl ? wl.gate : 0, s.suns && s.suns[2] ? s.suns[2].r + s.suns[2].st.r + 2.5 * AU : 0); while (R0 < 16 * AU && !orbs.every(([o, c]) => Math.abs(R0 - o) >= c)) R0 += 100;
  s.gateR = R0;
  // the gates standing at this star: one for each neighbouring group this star faces, one far gate each
  const placed = [], fixedLocs = s.locs.filter(l => l.fixed), clash = (ang, R) => placed.some(p => Math.abs(angNorm(p - ang)) < 0.3) || fixedLocs.some(l => hyp(l.fixed.x - Math.cos(ang) * R, l.fixed.y - Math.sin(ang) * R) < 1500);
  const items = nodeLinks(a).filter(e => !e.crawl).map(e => { const t = stub(e.to); return { e, t, ang: Math.atan2(t.y - a.y, t.x - a.x) }; }).sort((p, q) => p.ang - q.ang);
  for (const { e, t, ang: a0 } of items) {
    let ang = a0, guard = 0;
    while (clash(ang, R0) && guard++ < 20) ang += 0.31;
    placed.push(ang);
    const big = e.ring > 1 ? ` ${GATECLS[e.ring].gate}` : ' gate';
    s.locs.push({ type: 'gate', name: `${sysName(t)}${big}`, farName: `${sysName(a)}${big}`, pair: e.key, far: e.to, serves: [s.id], links: [e.to], fixed: polar(R0, ang), radius: GATECLS[e.ring].size, cls: e.ring });
  }
  // the other stars of a multiple-star group, a crawl away across the shared map: each marked
  // where a ship arrives among that star's worlds, a few AU short of it on this side
  for (const e of nodeLinks(a).filter(e => e.crawl)) {
    const o = starOffset(s.id, e.to), d = hyp(o.x, o.y), k = (d - 4 * AU) / d;
    s.locs.push({ type: 'farstar', name: `${sysName(stub(e.to))}`, to: e.to, sun: starOf(stub(e.to)), centre: o, fixed: { x: o.x * k, y: o.y * k }, radius: 60, days: e.days });
  }
  // gates beyond the generated network (the deep cylinder's, and gates captains set down): one
  // ring each, of its own size, where the captain left it or spread round the well
  for (const e of (U.xl && U.xl.get(s.id)) || []) {
    const t = stub(e.to); let ang = Math.atan2(t.y - a.y, t.x - a.x), guard = 0;
    while (clash(ang, R0) && guard++ < 20) ang += 0.31;
    placed.push(ang);
    const at = e.at && e.at[s.id];
    s.locs.push({ type: 'gate', name: `${sysName(t)} ${GATECLS[e.ring].sz} gate`, farName: `${sysName(a)} ${GATECLS[e.ring].sz} gate`, pair: e.key, far: e.to, serves: [s.id], links: [e.to], fixed: at ? { x: at[0], y: at[1] } : polar(R0, ang), radius: GATECLS[e.ring].size, cls: e.ring, built: !!e.built });
  }
  if (a.deep && !deepHalfDone(a)) { const ang = a.halfAng; s.locs.push({ type: 'gatehalf', name: 'Unfinished medium gate', fixed: polar(R0 * 1.2, ang), radius: GATECLS[2].size, cls: 2 }); }
  s.extent = Math.max(R0, ...(s.suns || []).map(u => u.r), ...s.locs.filter(l => l.orbit && l.orbit.p < 0).map(l => l.orbit.r), ...s.belts.map(b => b.r)) + 1400;
}
const gateFor = (s, to) => s.locs.find(l => l.type === 'gate' && l.links.includes(to));
// Where the autopilot heads for the next step of a route: the gate, or the star a crawl away.
const navFor = (s, to) => gateFor(s, to) || s.locs.find(l => l.type === 'farstar' && l.to === to) || null;
