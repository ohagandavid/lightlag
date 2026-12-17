'use strict';
// The galaxy creator: multiple-star groups that share one big map.
// Every gate is one end of exactly one link, standing in one system. Where systems crowd
// (heavy clusters, the core), neighbouring stars are bound into multiple-star groups that
// share one big map: the group gathers round a host star (its hub), keeps one gate for each
// neighbouring group, and stands that gate beside the member star facing the far group.
// Ships crawl between a group's stars on their own engines (crawl links). Thin regions: every
// system is its own group.
const SHARE = { 2: 0.7, 3: 0.9 }; // sharing reach, in units of the local spacing of gated systems
const shareR = a => a.rogue || a.deep || !SHARE[a.cls] ? 0 : SHARE[a.cls] * a.sp;
function shareNbrs(a) {
  if (a.sn) return a.sn;
  const R = shareR(a), out = [];
  if (R > 0) for (let ring = 0, maxR = Math.ceil(R / CELL); ring <= maxR; ring++) forShell(a.cell[0], a.cell[1], a.cell[2], ring, b => {
    if (b.id !== a.id && !b.rogue && dist3(a, b) < Math.min(R, shareR(b))) out.push(b);
  });
  return (a.sn = out);
}
// Hubs: a system is a hub unless a neighbour that ranks before it is one (a deterministic
// maximal independent set, so every non-hub has a hub within reach and hubs never share).
const ranksBefore = (b, a) => b.seed < a.seed || (b.seed === a.seed && b.id < a.id);
function isHub(a) {
  if (a.isH === undefined) a.isH = !shareNbrs(a).some(b => ranksBefore(b, a) && isHub(b));
  return a.isH;
}
function hubOf(a) {
  if (a.hubId) return a.hubId;
  if (isHub(a)) return (a.hubId = a.id);
  let best = null, bd = Infinity;
  for (const b of shareNbrs(a)) if (isHub(b)) { const d = dist3(a, b); if (d < bd) { bd = d; best = b; } }
  return (a.hubId = best.id);
}
// The systems a hub's gates serve, the hub first.
function members(h) {
  if (h.mem) return h.mem;
  return (h.mem = [h.id, ...shareNbrs(h).filter(b => !isHub(b) && hubOf(b) === h.id).sort((p, q) => dist3(h, p) - dist3(h, q)).map(b => b.id)]);
}
const groupOf = id => members(stub(hubOf(stub(id))));
// Where a group's stars lie in its shared map, in-system units from the hub's star: toward
// their true direction, some 30 to 40 AU out, at least CRAWL_GAP apart. The gap keeps every
// star's gates (16 AU out at most) on its own side of the midpoint, where a crawl changes system.
const CRAWL_GAP = 36 * AU, CRAWL_AU_DAY = 7; // AU a ship crawls in a game day, near enough
function groupLayout(h) {
  if (h.lay) return h.lay;
  const lay = new Map([[h.id, { x: 0, y: 0 }]]);
  for (const id of members(h).slice(1)) {
    const b = stub(id), R = Math.max(36, 22.5 + 3 * dist3(h, b)) * AU; let ang = Math.atan2(b.y - h.y, b.x - h.x), p;
    for (let k = 0; k < 40; k++) { p = { x: Math.cos(ang) * R, y: Math.sin(ang) * R }; if ([...lay.values()].every(q => hyp(q.x - p.x, q.y - p.y) >= CRAWL_GAP)) break; ang += 0.29; }
    lay.set(id, p);
  }
  return (h.lay = lay);
}
// The vector from star a to star b of the same group, in a's map.
function starOffset(a, b) { const L = groupLayout(stub(hubOf(stub(a)))), p = L.get(a), q = L.get(b); return { x: q.x - p.x, y: q.y - p.y }; }
const crawlDays = (a, b) => { const o = starOffset(a, b); return 1 + Math.round(hyp(o.x, o.y) / AU / CRAWL_AU_DAY); };
// Town and country: in a multiple-star group, a star with a gate of its own is a town, and a star
// a crawl from any gate is countryside. Null for a lone system.
const townOf = a => a.deep || a.rogue || members(stub(hubOf(a))).length < 2 ? null : nodeLinks(a).some(e => !e.crawl) ? 'town' : 'country';
