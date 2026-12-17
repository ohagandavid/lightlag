'use strict';
// The galaxy creator: the gate network. Every gate is one end of exactly one link.
// Hubs of shared groups reach farther: their neighbours are whole groups, sparser than systems.
const reach = a => Math.min(LINK_MAX, a.cap * (SHARE[a.cls] && !a.rogue ? 1.3 : 1));
// k nearest hubs within this node's reach.
function knn(a) {
  if (a.nn) return a.nn;
  const [cx, cy, cz] = a.cell, found = [], cap = reach(a), maxR = Math.ceil(cap / CELL);
  for (let ring = 0; ring <= maxR; ring++) {
    forShell(cx, cy, cz, ring, b => { if (b.id !== a.id && !b.rogue && isHub(b)) { const d = dist3(a, b); if (d <= cap) found.push([d, b]); } });
    if (ring >= 1) { found.sort((p, q) => p[0] - q[0]); if (found.length >= a.k && found[a.k - 1][0] <= ring * CELL) break; }
  }
  found.sort((p, q) => p[0] - q[0]);
  return (a.nn = found.slice(0, a.k).map(f => f[1]));
}
// Gate pairs between hubs (and rogue planets): a and b pair when they are within both
// nodes' reach and either is among the other's k nearest. Rogue planets only pair with their
// own nearest few, so they stay leaves (or, rarely, small hubs). The rule is symmetric.
function gateLinks(a) {
  if (a.glinks) return a.glinks;
  // A neutron star lost its gates in the supernova; the one or two set down since are its
  // nearest links. Its neighbours keep a link to it only if it is one of those (or it is the
  // only link they have).
  const raw = rawGateLinks(a), keep = b => !gatePoor(b) || keptIds(b).has(a.id);
  let out = raw.filter(e => keep(stub(e.to)));
  if (gatePoor(a)) { const k = keptIds(a); out = out.filter(e => k.has(e.to)); }
  return (a.glinks = out);
}
// Lone neutron stars (not in a multiple-star group) keep only one or two gate links.
const gatePoor = a => !a.rogue && !a.deep && starOf(a) && starOf(a).cls === 'NS' && isHub(a) && members(a).length === 1;
function keptIds(a) {
  if (a.nsKeep) return a.nsKeep;
  const raw = rawGateLinks(a), n = RNG(hash32(a.seed, 'nsgates')).chance(0.6) ? 1 : 2;
  return (a.nsKeep = new Set(raw.filter((e, i) => i < n || rawGateLinks(stub(e.to)).length === 1).map(e => e.to)));
}
function rawGateLinks(a) {
  if (a.rlinks) return a.rlinks;
  if (a.deep || !isHub(a)) return (a.rlinks = []);
  const set = new Map(), cap = reach(a);
  for (const b of knn(a)) if (dist3(a, b) <= reach(b)) set.set(b.id, b);
  if (!a.rogue) for (let ring = 0, maxR = Math.ceil(cap / CELL); ring <= maxR; ring++) forShell(a.cell[0], a.cell[1], a.cell[2], ring, b => {
    if (b.id === a.id || set.has(b.id) || (!b.rogue && !isHub(b))) return;
    const d = dist3(a, b);
    if (d <= cap && d <= reach(b) && knn(b).some(x => x.id === a.id)) set.set(b.id, b);
  });
  return (a.rlinks = [...set.values()].map(b => mkLink(a, b, Math.max(a.cls, b.cls))).sort((p, q) => p.ly - q.ly));
}
// The member of hub h's group whose star faces the far group: the group's gate to it stands there.
// Gates crowd toward the host star: a member gets one only when it lies well toward the far group.
function anchorOf(h, far) {
  const m = h.anch || (h.anch = new Map()); let id = m.get(far); if (id) return id;
  const f = stub(far); let bd = Infinity;
  for (const x of members(h)) { const b = stub(x), d = (dist3(b, f) + dist3(b, h)) * (starOf(b) && starOf(b).cls === 'NS' ? 3 : 1); if (d < bd) { bd = d; id = x; } } // gates were moved away from a neutron star
  m.set(far, id); return id;
}
// System-to-system links: through each gate standing at this star to the one star its far gate
// stands beside, and crawls to the other stars of the group.
function nodeLinks(a) {
  if (a.links) return a.links;
  if (a.deep) return (a.links = []);
  const h = stub(hubOf(a)), out = [];
  for (const id of members(h)) if (id !== a.id) { const L = mkLink(a, stub(id), h.cls); L.days = crawlDays(a.id, id); L.local = L.crawl = true; L.hub = h.id; out.push(L); }
  for (const e of gateLinks(h)) if (anchorOf(h, e.to) === a.id) out.push(Object.assign(mkLink(a, stub(anchorOf(stub(e.to), h.id)), e.cls, e.ring), { hub: h.id, far: e.to }));
  return (a.links = out.sort((p, q) => p.ly - q.ly));
}
// Links the gate graph gains beyond the generated ones: the deep-space cylinder's own gates,
// and gates captains have set down (G.gates). U.xl maps a system id to its extra links.
function links(id) {
  const L = nodeLinks(stub(id)), x = U.xl && U.xl.get(id);
  return x ? L.concat(x) : L;
}
// ring: the size of gate a ship must pass, the smaller of the two systems' rings.
function mkLink(a, b, cls, ring = Math.min(a.cls, b.cls)) {
  const ly = dist3(a, b);
  return { to: b.id, ly, cls, ring, days: Math.round(2 + ly * (cls === 3 ? 1.5 : cls === 2 ? 1.25 : 1.05)), key: a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id };
}
const linkBetween = (a, b) => links(a).find(e => e.to === b);
// The ring a link passes through: the smaller of the two systems' rings, or its own size.
const linkRing = e => e.ring != null ? e.ring : e.cls;
