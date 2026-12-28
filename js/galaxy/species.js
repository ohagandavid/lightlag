'use strict';
// The galaxy creator: where the peoples live. The 26 major species are the same in every galaxy;
// a galaxy only chooses where they are at home. The galaxy is cut into SECTORS wedges round its
// core, and each galactic species is at home in half of them; every other species has one
// homeworld and is met near it.
const SECTORS = 12, HOME_SECTORS = 6;
// The wedge of the galaxy a point is in, 0 to 11, by its angle round the core (0, 0).
const sectorOf = p => Math.floor(((Math.atan2(p.y, p.x) % TAU) + TAU) % TAU / TAU * SECTORS + 1e-9) % SECTORS;
// The captain's people: the one the settings name, or one drawn from the seed.
function captainSpecies(cfg) {
  if (cfg.species === 'random') return RNG(hash32(U.seed, 'captain')).pick(MAJOR);
  return MAJOR.includes(cfg.species) ? cfg.species : GEN_DEFAULT.species;
}
// The sectors each galactic species is at home in, from the seed: 6 apiece, every sector home
// to at least 2 of them, and the captain's people at home where her career starts.
function chooseSectors() {
  const here = sectorOf(stub(U.start)), all = Array.from({ length: SECTORS }, (_, i) => i);
  for (let t = 0; t < 500; t++) {
    const r = RNG(hash32(U.seed, 'sectors', t)), out = {}, count = all.map(() => 0);
    for (const sp of GALACTIC) {
      const s = r.shuffle(all.slice()).slice(0, HOME_SECTORS);
      if (sp === U.species && !s.includes(here)) s[0] = here;
      out[sp] = s.sort((a, b) => a - b); for (const x of s) count[x]++;
    }
    if (count.every(n => n >= 2)) return out;
  }
  return Object.fromEntries(GALACTIC.map((sp, i) => [sp, all.map(s => (s + 2 * i) % SECTORS).filter(s => (s - 2 * i + SECTORS) % SECTORS < HOME_SECTORS).sort((a, b) => a - b)]));
}
// How likely a people is to turn up at a place: a galactic species inside its home sectors,
// anyone else near its homeworld, and either one only now and then anywhere else.
function speciesWeight(k, a) {
  if (SP[k].galactic) return U.homeSectors[k].includes(sectorOf(a)) ? 0.55 : 0.006;
  return 0.004 + (U.homePos[k] ? 1 / (1 + (dist3(a, U.homePos[k]) / 35) ** 2) : 0);
}
const pickable = () => MAJOR.filter(k => !SP[k].nopick);
// Picks a species by where it is at home; fit() can require a home world type.
function pickSpecies(a, r, fit = null) {
  const w = {};
  for (const k of pickable()) if (!fit || fit(k)) w[k] = speciesWeight(k, a);
  return Object.keys(w).length ? r.wpick(w) : 'human';
}
// The people that founds a civilisation with its capital at a: a galactic species at home in
// the capital's sector, or a species whose homeworld lies within 70 light-years. Any major species
// founds one, the Quiet too (they are kept out only of the migrants and residents pickable() picks).
function founderFor(a, r) {
  const w = {}, sec = sectorOf(a);
  for (const k of MAJOR) {
    if (SP[k].galactic) { if (U.homeSectors[k].includes(sec)) w[k] = 1; }
    else if (U.homePos[k]) { const d = dist3(a, U.homePos[k]); if (d <= 70) w[k] = 1 + 2 * (1 - d / 70); }
  }
  return Object.keys(w).length ? r.wpick(w) : r.pick(GALACTIC);
}
