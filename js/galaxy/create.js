'use strict';
// The galaxy creator: makes a galaxy from its settings, and picks where a career starts.
function genUniverse(cfgOrSeed) {
  const cfg = Object.assign({}, GEN_DEFAULT, typeof cfgOrSeed === 'object' ? cfgOrSeed : { seed: cfgOrSeed });
  cfg.stars = clamp(Math.round(+cfg.stars || GEN_DEFAULT.stars), 1e4, 1e12);
  const opt = k => GENOPT[k][1][cfg[k]] ? GENOPT[k][1][cfg[k]][1] : GENOPT[k][1].normal[1];
  U = {
    cfg, seed: cfg.seed >>> 0, cells: new Map(), neb: new Map(), sys: new Map(), emp: new Map(), ally: new Map(), rgn: new Map(), bfsC: new Map(), lagC: new Map(),
    orgs: {}, pinned: [], homeCiv: null, homeworld: {}, homePos: {}, homeAt: new Map(), homeSectors: {}, gateFrac: 0.9, rogueFrac: 0.012,
    civP: opt('civ'), empP: opt('empires'), decay: opt('upkeep'), lawless: opt('lawless')
  };
  U.gal = makeGalaxy(cfg);
  const r = RNG(hash32(U.seed, 'universe'));
  U.species = captainSpecies(cfg);
  spendOldDraws(r);
  U.start = findStart(r).id;
  U.homeSectors = chooseSectors();
  placeHomeworlds();
  const caps = pinCivs();
  placeRaiders(U.homeCiv, new Set(caps.map(n => n.id)));
  placeDeep(RNG(hash32(U.seed, 'deep'))); // deep.js: the giant cylinder in the dark
  rebuildLinks([]);
  return U;
}
// Every seed keeps the start it has always had. The creator used to spend its first draws inventing
// peoples (about ten of them, a name, a colour, and a crew's names apiece); the start is drawn from
// what follows, so those draws are spent here, unused, to leave the stream where it was.
function spendOldDraws(r) {
  r.shuffle(Array(9).fill(0));
  for (let i = Math.round(10 + 2.2 * Math.log10(U.cfg.stars)); i > 0; i--) {
    genName(r); r.f(); r.f(); r.int(0, 1); r.int(0, 1); r.int(0, 1); r.f(); r.f();
    for (let j = 0; j < 6; j++) { r.f(); genName(r); }
    for (let j = 0; j < 6; j++) { genName(r); genName(r); }
  }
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
// The raider clan that works the space just outside the captain's own civilisation, and the
// creatures of the void.
function placeRaiders(own, taken) {
  const s0 = stub(U.start), r = RNG(hash32(U.seed, 'raiders')), a = r.range(0, TAU), d = own.reach * 1.1;
  const den = nearestNode(s0.x + Math.cos(a) * d, s0.y + Math.sin(a) * d, s0.z, 3, n => !taken.has(n.id) && !n.rogue && !U.homeAt.has(n.id));
  const wake = { id: 'wake', kind: 'clan', name: 'The Ashen Wake', law: 'C', moral: 'E', sp: 'human', size: 'regional', color: '#ff5b4f', desc: SP.raider.desc };
  if (den) U.pinned.push(regOrg({ ...wake, x: den.x, y: den.y, z: den.z, reach: own.reach * 0.9, home: den.id }));
  else regOrg({ ...wake, x: 0, y: 0, z: 0, reach: 0 });
  regOrg({ id: 'fauna', kind: 'fauna', name: 'Void fauna', law: 'N', moral: 'N', sp: 'fauna', color: SP.fauna.color, size: 'lone', desc: SP.fauna.desc });
}
