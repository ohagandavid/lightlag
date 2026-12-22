'use strict';
// The in-system map generator: planets, moons, and belts.
// Planets: zones scale with the star's luminosity; metallicity sets how many form.
function genBodies(s, r) {
  if (s.deep) return; // deep space: nothing but the cylinder (populate) and its gates
  if (s.rogue) {
    const kind = r.pick(['frozen', 'frozen', 'barren', 'icegiant']), giant = kind === 'icegiant';
    const p = { type: 'planet', kind, rogue: true, name: s.name, radius: giant ? r.range(150, 210) : r.range(60, 110), fixed: { x: 0, y: 0 }, ring: giant && r.chance(0.4), hazard: PK[kind].hz, seed: r.int(1, 1e9), tilt: r.range(0, TAU) };
    s.locs.push(p);
    for (let j = 0; j < (giant ? r.int(1, 3) : r.int(0, 1)); j++) { const mk = r.pick(['barren', 'frozen']); s.locs.push({ type: 'planet', moon: true, kind: mk, name: `${s.name}-${'abc'[j]}`, radius: r.range(16, 30), orbit: { p: 0, r: p.radius + 120 + j * 90, a0: r.range(0, TAU), w: r.range(0.6, 1.2) }, hazard: PK[mk].hz, seed: r.int(1, 1e9) }); }
    if (r.chance(0.3)) s.belts.push({ r: 2600, a0: r.range(0, TAU), n: r.int(1, 3), rich: r.range(0, 1) });
    return;
  }
  const st = s.star, hzc = clamp(2.2 + 1.2 * Math.log10(Math.max(st.L, 1e-4)), 1.2, 6.5) * AU, metal = clamp(1 + s.feh * 1.4, 0.2, 1.6);
  const dead = st.cls === 'WD' || st.cls === 'NS' || st.cls === 'BH', cold = st.cls === 'BD';
  let orbit = st.r + 1100 + r.range(0, 500) + (st.cls === 'RG' ? 900 : 0) + (s.suns.length > 1 ? s.pairSpan : 0);
  if (WELL[st.cls]) orbit = Math.max(orbit, WELL[st.cls].planets); // worlds only beyond the deep pull
  const np = clamp(r.int(st.pl[0], st.pl[1]) + Math.round(s.feh * 2.5), 0, 9), outer = st.cls === 'BH' ? 12500 : 9800;
  for (let i = 0; i < np && orbit < outer; i++) {
    const t = orbit / hzc, zone = cold ? 2 : t < 0.65 ? 0 : t < 1.6 ? 1 : 2;
    const pool = dead ? ['barren', 'barren', 'frozen', 'toxic'] : [['volcanic', 'barren', 'toxic', 'desert', 'barren'], ['temperate', 'ocean', 'desert', 'toxic', 'barren', 'temperate', 'ocean'], ['gas', 'icegiant', 'frozen', 'barren', 'gas', 'frozen']][zone];
    let kind = r.pick(pool);
    if ((kind === 'gas' || kind === 'icegiant') && !r.chance(clamp(metal, 0.15, 1))) kind = 'frozen';
    const giant = kind === 'gas' || kind === 'icegiant';
    const p = {
      type: 'planet', kind, name: `${s.name} ${ROMAN[i]}`, radius: giant ? r.range(150, 240) : r.range(50, 105),
      orbit: { p: -1, r: orbit, a0: r.range(0, TAU), w: 0.32 * Math.pow(1000 / orbit, 1.5) }, ring: giant && r.chance(0.45),
      hazard: PK[kind].hz, seed: r.int(1, 1e9), tilt: r.range(0, TAU)
    };
    const pi = s.locs.length; s.locs.push(p);
    const nm = giant ? r.int(1, 3) : (r.chance(0.35) ? 1 : 0);
    for (let j = 0; j < nm; j++) {
      const mk0 = r.pick(['barren', 'barren', 'frozen', 'volcanic', 'toxic']), mk = dead && mk0 === 'volcanic' ? 'barren' : mk0; // no heat left to melt a cinder's moons
      s.locs.push({ type: 'planet', moon: true, kind: mk, name: `${p.name}-${'abc'[j]}`, radius: r.range(16, 30), orbit: { p: pi, r: p.radius + 110 + j * 85, a0: r.range(0, TAU), w: r.range(0.6, 1.2) * (r.chance(0.5) ? 1 : -1) }, hazard: PK[mk].hz, seed: r.int(1, 1e9) });
    }
    if (r.chance(0.3 * metal) && s.belts.length < 2) { s.belts.push({ r: orbit + 600, a0: r.range(0, TAU), n: r.int(2, 4), rich: clamp(r.range(0, 1) * metal, 0, 1) }); orbit += 600; }
    orbit += r.range(800, 1300);
  }
  if (!s.belts.length && r.chance(0.75 * Math.min(1, metal))) s.belts.push({ r: Math.min(orbit, 7200), a0: r.range(0, TAU), n: r.int(2, 4), rich: clamp(r.range(0, 1) * metal, 0, 1) });
  addHomeWorld(s, r, orbit);
}
// The people a system must hold a world for: whose homeworld it is, or whose capital, when they are
// not a galactic people (galactic ones are at home wherever the sector is).
const homePeople = s => { const H = homeOf(s.id); return H ? H.sp : s.capital && s.owner && !SP[ORG(s.owner).sp].galactic ? ORG(s.owner).sp : null; };
// Adds a world of one of that people's home kinds if the system has none.
function addHomeWorld(s, r, orbit) {
  const sp = homePeople(s); if (!sp || s.locs.some(l => l.type === 'planet' && SP[sp].home.includes(l.kind))) return;
  const kind = r.pick(SP[sp].home), giant = kind === 'gas' || kind === 'icegiant', i = s.locs.filter(l => l.type === 'planet' && !l.moon).length;
  s.locs.push({
    type: 'planet', kind, name: `${s.name} ${ROMAN[i] || i + 1}`, radius: giant ? r.range(150, 240) : r.range(50, 105),
    orbit: { p: -1, r: orbit, a0: r.range(0, TAU), w: 0.32 * Math.pow(1000 / orbit, 1.5) }, ring: giant && r.chance(0.45), hazard: PK[kind].hz, seed: r.int(1, 1e9), tilt: r.range(0, TAU)
  });
}
