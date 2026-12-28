'use strict';
// Flight: a capital ship's works, residents, marines, and drones.
function capitalDaily(p) {
  const h = HULL[p.hull]; if (!h.cap) return;
  const w = h.works || [], free = () => pstats().cargo - cargoUsed();
  // a missile works keeps the metals back while it has machinery to build with and room in
  // the magazine; with no machinery aboard, the factory makes some
  const keep = w.includes('missiles') && (p.cargo.mach || 0) >= 1 ? 2 * Math.max(0, launcher(h).mag - magCount(p)) : 0, metal = Math.max(0, (p.cargo.metal || 0) - keep);
  if (w.includes('factory') && metal >= 2) { const n = Math.min(Math.floor(metal / 2), 10); p.cargo.metal -= n * 2; p.cargo.mach = (p.cargo.mach || 0) + n; if (!p.cargo.metal) delete p.cargo.metal; }
  if (w.includes('farm')) { const n = Math.max(0, Math.min(h.cap === 3 ? 30 : 8, free())); if (n) p.cargo.food = (p.cargo.food || 0) + n; }
  peopleDaily(p);
}
// p.folk pairs each Habitat and Barracks module with the people living in it:
// { k: 'habitat' | 'barracks', sp } (sp null: standing empty). Kept in step with p.mods.
function folk(p = G.p) {
  p.folk = p.folk || [];
  for (const k of ['habitat', 'barracks']) {
    const n = p.mods.filter(m => m === k).length, mine = p.folk.filter(f => f.k === k);
    for (let i = mine.length; i > n; i--) p.folk.splice(p.folk.lastIndexOf(mine[i - 1]), 1);
    for (let i = mine.length; i < n; i++) p.folk.push({ k, sp: null });
  }
  return p.folk;
}
// Everyone living aboard who could pay rent: habitats, and a worldship's city (Guild humans).
function residents(p = G.p) {
  const out = folk(p).filter(f => f.k === 'habitat' && f.sp).map(f => ({ sp: f.sp, n: FAC.habitat.people, k: 'habitat' }));
  if ((HULL[p.hull].works || []).includes('city')) out.unshift({ sp: 'human', n: HULL[p.hull].city, k: 'city' });
  return out;
}
const marineUnits = (p = G.p) => folk(p).filter(f => f.k === 'barracks' && f.sp);
const marines = (p = G.p) => marineUnits(p).length * FAC.barracks.people;
const rentDue = (p = G.p) => residents(p).reduce((a, r) => a + r.n / 1000 * rentOf(r.sp), 0);
const marinePay = (p = G.p) => marineUnits(p).reduce((a, f) => a + (rentOf(f.sp) ? FAC.barracks.people * MARINE_PAY : 0), 0);
const droneCap = (p = G.p) => p.mods.filter(m => m === 'drones').length * FAC.drones.drones;
const dronesAboard = (p = G.p) => { if (p.drones == null || p.drones > droneCap(p)) p.drones = droneCap(p); return p.drones; };
// Each day: residents pay rent, marines draw pay (or walk off), the drone factories rebuild.
function peopleDaily(p) {
  const rent = Math.round(rentDue(p));
  if (rent) { p.credits += rent; G.stats.earned += rent; }
  p.rentPaid = (p.rentPaid || 0) + rent;
  const pay = marinePay(p);
  if (pay) {
    if (p.credits >= pay) { p.credits -= pay; p.marinePaid = (p.marinePaid || 0) + pay; }
    else { for (const f of marineUnits(p)) if (rentOf(f.sp)) f.sp = null; if (!F.quiet) msg('Payday missed: the marines have quit. The barracks stand empty until you recruit at an outfitter.', '#ff9a7a', true); }
  }
  const cap = droneCap(p);
  if (dronesAboard(p) < cap) { p.drones++; if (G.mode === 'fly' && !F.quiet) msg(`The drone factory has built a replacement drone (${p.drones}/${cap}).`, '#9cf'); }
}
// Orders from the captain's console: cargo over the side, and crew put ashore.
// Jettisoned crates are pushed clear astern. The ship's own tractor never draws them back, and
// its scoop leaves them alone for JETTISON.wait seconds; after that, flying over them takes
// them aboard again, until they are lost like any loose cargo.
const JETTISON = { push: 240, wait: 10 };
function jettison(g) {
  const q = G.p.cargo[g]; delete G.p.cargo[g]; if (G.mode !== 'fly' || !q) return;
  const ax = -Math.cos(P.a), ay = -Math.sin(P.a), k = dropPick(P.x + ax * (P.size + 30), P.y + ay * (P.size + 30), g, q);
  k.vx = P.vx + ax * JETTISON.push; k.vy = P.vy + ay * JETTISON.push; k.dumped = true; k.wait = JETTISON.wait;
}
function dismissCrew(i) { G.p.crew.splice(i, 1); syncP(); }
function dismissHand() { if (G.p.hands) { G.p.hands--; G.p.handSpecies.splice(G.p.hands); } }
