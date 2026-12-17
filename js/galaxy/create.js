'use strict';
// The galaxy creator: makes a galaxy from its settings, and picks where a career starts.
function genUniverse(cfgOrSeed) {
  const cfg = Object.assign({}, GEN_DEFAULT, typeof cfgOrSeed === 'object' ? cfgOrSeed : { seed: cfgOrSeed });
  cfg.stars = clamp(Math.round(+cfg.stars || GEN_DEFAULT.stars), 1e4, 1e12);
  const opt = k => GENOPT[k][1][cfg[k]] ? GENOPT[k][1][cfg[k]][1] : GENOPT[k][1].normal[1];
  U = {
    cfg, seed: cfg.seed >>> 0, cells: new Map(), neb: new Map(), sys: new Map(), emp: new Map(), ally: new Map(), rgn: new Map(), bfsC: new Map(), lagC: new Map(),
    orgs: {}, pinned: [], homes: {}, gateFrac: 0.9, rogueFrac: 0.012,
    civP: opt('civ'), empP: opt('empires'), decay: opt('upkeep'), lawless: opt('lawless')
  };
  U.gal = makeGalaxy(cfg);
  const r = RNG(hash32(U.seed, 'universe'));
  makeSpecies(r);
  U.start = findStart(r).id;
  pinEmpires(r);
  placeSpeciesOrigins(r);
  placeDeep(RNG(hash32(U.seed, 'deep'))); // capital.js: the giant cylinder in the dark
  rebuildLinks([]);
  return U;
}
function findStart(r) {
  const g = U.gal, R = g.R, ok = n => !n.rogue && ['F', 'G', 'K', 'M'].includes(starOf(n).cls);
  const pts = sampleGalaxy(g, 60, r);
  let best = null, bestN = -1;
  for (let t = 0; t < 30; t++) {
    let p;
    if (t < 20 && g.cfg.type !== 'elliptical' && g.cfg.type !== 'irregular') { const a = r.range(0, TAU), rad = R * r.range(0.3, 0.55); p = [Math.cos(a) * rad, Math.sin(a) * rad, 0]; }
    else if (t < 20 && g.cfg.type === 'elliptical') { const a = r.range(0, TAU), rad = R * r.range(0.12, 0.3); p = [Math.cos(a) * rad, Math.sin(a) * rad, r.range(-0.1, 0.1) * R]; }
    else { const q = r.pick(pts); p = [q.x, q.y, q.z]; }
    const n = nearestNode(p[0], p[1], p[2], 4, ok); if (!n) continue;
    const reach = bfs(n.id, 5).size;
    if (reach > bestN) { bestN = reach; best = n; }
    if (reach >= 40) break;
  }
  for (let t = 0; !best && t < 200; t++) { const q = r.pick(pts); best = nearestNode(q.x, q.y, q.z, 6, n => !n.rogue); }
  if (!best) throw new Error('galaxy too sparse to start in');
  return best;
}
function pinEmpires(r) {
  const s0 = stub(U.start), rg0 = Math.max(gatedDensity(info(s0).rho), 2e-4), reachFor = n => Math.min(EMPC, Math.cbrt(3 * n / (4 * Math.PI * rg0)));
  const flat = U.gal.cfg.type !== 'elliptical', taken = new Set([s0.id]), near = bfs(U.start, 9, 1200);
  const pin = (sp, cap) => { const E = makeEmpire(sp, cap, reachFor(AUTH[sp].n), sp, r, AUTH[sp]); U.pinned.push(E); U.homes[sp] = cap.id; taken.add(cap.id); };
  pin('human', s0);
  const hr = reachFor(AUTH.human.n), others = EMPIRES.filter(k => k !== 'human');
  let ang = r.range(0, TAU);
  for (const sp of others) {
    ang += TAU / others.length * r.range(0.75, 1.25);
    const d = hr * 0.8 + reachFor(AUTH[sp].n) * 0.85 + r.range(1, 6), z = (flat ? r.range(-0.12, 0.12) : r.range(-0.5, 0.5)) * d;
    const x = s0.x + Math.cos(ang) * d, y = s0.y + Math.sin(ang) * d;
    const cap = nearestNode(x, y, s0.z + z, 3, n => !n.rogue && !taken.has(n.id) && near.has(n.id)) || nearestNode(x, y, s0.z + z, 5, n => !n.rogue && !taken.has(n.id));
    if (cap) pin(sp, cap);
  }
  // the Ashen Wake: a raider clan that works the space just outside human territory
  const a = r.range(0, TAU), d = hr * 1.1, den = nearestNode(s0.x + Math.cos(a) * d, s0.y + Math.sin(a) * d, s0.z, 3, n => !taken.has(n.id) && !n.rogue);
  if (den) U.pinned.push(regOrg({ id: 'wake', kind: 'clan', name: 'The Ashen Wake', law: 'C', moral: 'E', sp: 'human', x: den.x, y: den.y, z: den.z, reach: hr * 0.9, home: den.id, size: 'regional', color: '#ff5b4f', desc: SP.raider.desc }));
  else regOrg({ id: 'wake', kind: 'clan', name: 'The Ashen Wake', law: 'C', moral: 'E', sp: 'human', x: 0, y: 0, z: 0, reach: 0, size: 'regional', color: '#ff5b4f', desc: SP.raider.desc });
  regOrg({ id: 'fauna', kind: 'fauna', name: 'Void fauna', law: 'N', moral: 'N', sp: 'fauna', color: SP.fauna.color, size: 'lone', desc: SP.fauna.desc });
}
