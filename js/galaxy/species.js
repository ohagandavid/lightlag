'use strict';
// The galaxy creator: the peoples of a galaxy and where each arose.
function makeSpecies(r) {
  for (const k of Object.keys(SP)) if (SP[k].gen) delete SP[k];
  const n = Math.round(10 + 2.2 * Math.log10(U.cfg.stars)), arches = r.shuffle(Object.keys(ARCH));
  const used = new Set(Object.values(SP).map(s => s.name));
  for (let i = 0; i < n; i++) {
    const arch = arches[i % arches.length], A = ARCH[arch];
    let name; do { name = genName(r).slice(0, 7) + r.pick(SPECNAMES); } while (used.has(name)); used.add(name);
    const N = s => s.replace(/%N/g, name), etiq = r.pick(['speed', 'weapons', 'scan', 'hail', 'proximity', null, null]);
    SP['x' + i] = {
      gen: true, arch, name, polity: name, color: hslHex(r.int(0, 359), r.int(45, 80), r.int(58, 72)), reach: 0, home: A.home.slice(), hab: A.hab, reef: !!A.reef,
      hazText: r.pick(A.haz), etiq, temper: r.range(0.2, 0.7), etiqText: etiq ? N(ETIQGEN[etiq][0]) : null, desc: N(A.desc) + ` (${A.label})`,
      greet: A.greet, offend: etiq ? ETIQGEN[etiq][1] : ['Hostile act logged!'], forgive: ['We will assume that was an accident. Once.'], calm: ['Very well. We stand down.', 'Misunderstanding noted.'],
      names: Array.from({ length: 6 }, () => `${r.pick(ADJ)} ${genName(r)}`), crewNames: Array.from({ length: 6 }, () => genName(r) + ' ' + genName(r)),
      food: A.food, drink: A.drink, likes: A.likes, corps: ['halvorsen', 'guild'], hulls: A.hulls, origins: []
    };
  }
}
// Natives evolve near their species' origin points; generated species get a few
// origins near the start so a new captain meets more than the hand-written five.
function placeSpeciesOrigins(r) {
  for (const k of EMPIRES) SP[k].origins = U.homes[k] ? [stub(U.homes[k])] : [];
  const s0 = stub(U.start), pts = sampleGalaxy(U.gal, 200, r);
  Object.keys(SP).filter(k => SP[k].gen).forEach((k, i) => {
    const o = [];
    if (i < 7) { const a = r.range(0, TAU), d = r.range(18, 70); o.push({ x: s0.x + Math.cos(a) * d, y: s0.y + Math.sin(a) * d, z: s0.z + r.range(-8, 8) }); }
    for (let j = r.int(1, 2); j > 0; j--) o.push(r.pick(pts));
    SP[k].origins = o;
  });
}
const pickable = () => Object.keys(SP).filter(k => !SP[k].nopick);
// Picks a species weighted by closeness to its origins; fit() can require a home world type.
function pickSpecies(a, r, fit = null) {
  const w = {};
  for (const k of pickable()) {
    if (fit && !fit(k)) continue;
    let near = 0; for (const o of SP[k].origins || []) near = Math.max(near, 1 / (1 + (dist3(a, o) / 35) ** 2));
    w[k] = 0.004 + near;
  }
  return Object.keys(w).length ? r.wpick(w) : 'human';
}
