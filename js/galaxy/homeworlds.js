'use strict';
// The galaxy creator: the homeworld of every major species. A species that is not galactic has
// one, lived on, with its own people the natives there; a galactic species' is somewhere in its
// home sectors, and in one galaxy in two it is lost: an abandoned world, with ruins. The captain's
// own people, if they are not galactic, begin at theirs. A homeworld's system is forced to hold
// them (politics.js, peoples.js, settlements.js read U.homeAt).
const HOME_STARS = ['F', 'G', 'K', 'M'], NEAR_HOMES = 10;
function placeHomeworlds() {
  const r = RNG(hash32(U.seed, 'homeworlds')), s0 = stub(U.start), used = new Set([U.start]), flat = U.gal.cfg.type !== 'elliptical';
  U.homeworld = {}; U.homePos = {}; U.homeAt = new Map();
  const hadCells = new Set(U.cells.keys()), hadNeb = new Set(U.neb.keys());
  const ok = n => !n.rogue && HOME_STARS.includes(starOf(n).cls) && !used.has(n.id);
  const claim = (sp, n, lost) => { used.add(n.id); U.homeworld[sp] = lost ? { id: n.id, lost: true } : { id: n.id }; U.homePos[sp] = n; U.homeAt.set(n.id, { sp, lost }); };
  const pts = sampleGalaxy(U.gal, 400, r);
  const anywhere = (pred = () => true) => {
    for (let t = 0; t < 60; t++) { const q = r.pick(pts), n = nearestNode(q.x, q.y, q.z, 5, n => ok(n) && pred(n)); if (n) return n; }
    return nearestNode(s0.x + r.range(-40, 40), s0.y + r.range(-40, 40), s0.z, 6, ok);
  };
  const others = r.shuffle(MAJOR.filter(k => !SP[k].galactic && k !== U.species));
  if (!SP[U.species].galactic) claim(U.species, s0, false);
  // eight or more of the others lie 18 to 70 light-years from the start; the rest anywhere
  others.forEach((sp, i) => {
    let n = null;
    for (let t = 0; i < NEAR_HOMES && !n && t < 12; t++) {
      const a = r.range(0, TAU), d = r.range(20, 66), z = (flat ? r.range(-0.12, 0.12) : r.range(-0.5, 0.5)) * d;
      n = nearestNode(s0.x + Math.cos(a) * d, s0.y + Math.sin(a) * d, s0.z + z, 4, n => ok(n) && dist3(n, s0) >= 19 && dist3(n, s0) <= 69);
    }
    const at = n || anywhere(); if (at) claim(sp, at, false);
  });
  for (const sp of GALACTIC) {
    const home = U.homeSectors[sp], lost = RNG(hash32(U.seed, 'lost', sp)).chance(0.5);
    claim(sp, anywhere(n => home.includes(sectorOf(n))) || anywhere(), lost);
  }
  forgetFarCells(hadCells, hadNeb);
}
// Looking for homeworlds all over the galaxy generates thousands of cells and nebula samples that
// nothing else needs; they regenerate identically when asked for, so only the cells that hold a
// homeworld (U.homePos keeps those systems) and what was there before are kept.
function forgetFarCells(hadCells, hadNeb) {
  const keep = new Set(Object.values(U.homePos).map(n => n.cell.join('.')));
  for (const k of [...U.cells.keys()]) if (!hadCells.has(k) && !keep.has(k)) U.cells.delete(k);
  for (const k of [...U.neb.keys()]) if (!hadNeb.has(k)) U.neb.delete(k);
}
// What the system with this id is to a species: { sp, lost }, or undefined.
const homeOf = id => U.homeAt ? U.homeAt.get(id) : undefined;
