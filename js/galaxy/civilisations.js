'use strict';
// The galaxy creator: the civilisations that stand round the start. Eight to ten of them, the
// captain's own among them, with capitals within CIV_LY light-years of the start; the captain's
// is sized for 45 systems and the rest for 12 to 120. Each is founded by a major species: a
// galactic one at home in its capital's sector, or one whose homeworld is within 70 light-years.
const CIV_LY = 45, OWN_SIZE = 45;
function pinCivs() {
  const s0 = stub(U.start), near = bfs(U.start, 9, 1200), rg0 = Math.max(gatedDensity(info(s0).rho), 2e-4);
  const reachFor = n => Math.min(EMPC, Math.cbrt(3 * n / (4 * Math.PI * rg0))), flat = U.gal.cfg.type !== 'elliptical';
  const homes = id => homeOf(id);
  let best = null;
  for (let attempt = 0; attempt < 40 && !(best && best.score === 2); attempt++) {
    const r = RNG(hash32(U.seed, 'civs', attempt)), K = r.int(8, 10), taken = new Set([U.start]), caps = [{ n: s0, sp: U.species }];
    // civilisations at the homeworlds near the start, of the species that live there
    const close = r.shuffle(MAJOR.filter(k => !SP[k].galactic && k !== U.species && !SP[k].nopick && dist3(U.homePos[k], s0) <= CIV_LY - 1));
    for (const sp of close.slice(0, Math.ceil((K - 1) / 2))) { caps.push({ n: U.homePos[sp], sp }); taken.add(U.homePos[sp].id); }
    // the rest are placed round the start, each founded by a people that fits where it stands
    let ang = r.range(0, TAU);
    for (let i = caps.length; i < K; i++) {
      ang += TAU / (K - 1) * r.range(0.7, 1.3);
      let cap = null;
      for (let t = 0; t < 6 && !cap; t++) {
        const d = r.range(10, 40), z = (flat ? r.range(-0.12, 0.12) : r.range(-0.5, 0.5)) * d, x = s0.x + Math.cos(ang) * d, y = s0.y + Math.sin(ang) * d;
        const fit = n => !n.rogue && !taken.has(n.id) && !homes(n.id) && dist3(n, s0) <= CIV_LY - 0.5 && caps.every(c => dist3(c.n, n) >= 6);
        cap = nearestNode(x, y, s0.z + z, 3, n => fit(n) && near.has(n.id)) || nearestNode(x, y, s0.z + z, 3, fit);
        if (!cap) ang += 0.4;
      }
      if (!cap) continue;
      taken.add(cap.id);
      const used = new Set(caps.map(c => c.sp)), w = {};
      for (const k of pickable()) {
        if (SP[k].galactic) { if (U.homeSectors[k].includes(sectorOf(cap))) w[k] = used.has(k) ? 0.9 : 1.6; }
        else if (U.homePos[k] && dist3(cap, U.homePos[k]) <= 70) w[k] = used.has(k) ? 0.25 : 2.5;
      }
      caps.push({ n: cap, sp: Object.keys(w).length ? r.wpick(w) : r.pick(GALACTIC) });
    }
    const species = new Set(caps.map(c => c.sp)), enough = caps.length >= 8 && species.size >= 5, score = enough ? (caps.length > species.size ? 2 : 1) : 0;
    if (!best || score > best.score) best = { r, caps, score };
  }
  // sizes, names, and colours
  const plan = best, r = plan.r, others = plan.caps.slice(1), sizes = others.map(() => Math.round(Math.exp(r.range(Math.log(12), Math.log(120)))));
  const big = r.int(0, others.length - 1); sizes[big] = r.int(100, 120);
  let small = r.int(0, others.length - 1); if (small === big) small = (small + 1) % others.length; sizes[small] = r.int(12, 20);
  const hue0 = r.int(0, 359), names = new Set(), colours = new Set([SP[U.species].color.toLowerCase()]);
  plan.caps.forEach((c, i) => {
    const own = i === 0, n = own ? OWN_SIZE : sizes[i - 1];
    let color = own ? SP[c.sp].color : hslHex((hue0 + Math.round(i * 137.508)) % 360, 62, 64 + (i % 2) * 4);
    for (let t = 0; colours.has(color.toLowerCase()); t++) color = hslHex((hue0 + i * 137 + 7 * (t + 1)) % 360, 62, 64);
    colours.add(color.toLowerCase());
    const E = makeEmpire('civ' + i, c.n, reachFor(n), c.sp, r, { n, color, names });
    U.pinned.push(E); if (own) U.homeCiv = E;
  });
  return plan.caps.map(c => c.n);
}
