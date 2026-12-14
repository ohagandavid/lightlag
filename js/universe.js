'use strict';
// ================= Universe: species, organisations, systems =================
// Everything here is generated on demand from galaxy.js stubs and cached in U.
const DAY_SEC = 20; // real seconds per in-game day while flying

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

// ---------- species ----------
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

// ---------- organisations ----------
function regOrg(o) { if (!U.orgs[o.id]) U.orgs[o.id] = o; return U.orgs[o.id]; }
// Resolves any organisation id, regenerating whatever created it if needed.
function ORG(id) {
  if (U.orgs[id]) return U.orgs[id];
  try {
    if (id.startsWith('g:') && /:(rime|well|elders|hermits)$/.test(id)) SYS(id.slice(2).split(':')[0]);
    else if (id.startsWith('g:')) politics(stub(id.slice(2).split(':')[0]));
    else if (id.startsWith('l:')) SYS(id.split(':')[1]);
    else if (id[0] === 'E') { const [x, y, z] = id.slice(1).split(',').map(Number); empCell(x, y, z); }
    else if (id[0] === 'A') { const [x, y, z] = id.slice(1).split(',').map(Number); allyCell(x, y, z); }
    else if (id[0] === 'R') { const [x, y, z] = id.slice(1).split(':')[0].split(',').map(Number); rgnCell(x, y, z); }
  } catch (e) { }
  return U.orgs[id] || { id, name: 'Unknown', kind: 'company', sp: 'free', law: 'N', moral: 'N', size: 'local', color: '#9aa3b5' };
}
const orgName = id => ORG(id).name, orgColor = id => ORG(id).color;
const isPolity = id => !!id && ['empire', 'govt'].includes(ORG(id).kind);
function rollAlign(r, lawMul = 1, evilMul = 1) {
  const L = U.lawless;
  return { law: r.wpick({ L: 1.2 / L * lawMul, N: 1, C: 0.6 * L / lawMul }), moral: r.wpick({ G: 1, N: 1.3, E: 0.42 * L * evilMul }) };
}
function repDefault(id) {
  if (AUTH[id]) return AUTH[id].rep;
  const o = ORG(id);
  if (o.kind === 'clan' || o.kind === 'pirate') return -100;
  return o.moral === 'G' ? 5 : o.moral === 'E' ? -12 : 0;
}
const rep = id => G.rep[id] != null ? G.rep[id] : repDefault(id);
function addRep(id, d) { if (!id || id === 'fauna') return; G.rep[id] = clamp(rep(id) + d, -100, 100); }
const orgColorFor = (r, sp) => sp && !SP[sp].gen && SP[sp].color ? SP[sp].color : hslHex(r.int(0, 359), r.int(40, 75), r.int(55, 70));

function makeEmpire(id, cap, reach, sp, r, auth) {
  const al = auth ? { law: auth.law, moral: auth.moral } : rollAlign(r);
  const name = auth ? SP[sp].polity : r.pick(EMPNAMES[al.moral]).replace('%N', SP[sp].name);
  return regOrg({
    id, kind: 'empire', name, sp, ...al, reach, x: cap.x, y: cap.y, z: cap.z, cap: cap.id, age: auth ? 0.7 : clamp(U.gal.A.civAge + r.range(-0.2, 0.3), 0, 1),
    color: auth ? SP[sp].color : orgColorFor(r, null), size: 'empire', pinned: !!auth, desc: auth ? SP[sp].desc : `An interstellar ${alignName(al).toLowerCase()} power of the ${SP[sp].name}.`
  });
}
function empCell(ix, iy, iz) {
  const key = ix + ',' + iy + ',' + iz; if (U.emp.has(key)) return U.emp.get(key);
  U.emp.set(key, null);
  const r = RNG(hash32(U.seed, 'e', key)), x = (ix + r.f()) * EMPC, y = (iy + r.f()) * EMPC, z = (iz + r.f()) * EMPC;
  const rg = gatedDensity(posInfo(x, y, z).rho); let E = null;
  if (rg > 3e-5 && r.chance(U.empP)) {
    const count = Math.round(Math.exp(r.range(Math.log(15), Math.log(500)))), reach = Math.min(EMPC, Math.cbrt(3 * count / (4 * Math.PI * rg)));
    const cap = nearestNode(x, y, z, 2, n => !n.rogue);
    if (cap && reach > 6 && !U.pinned.some(P => dist3(P, cap) < P.reach + 4)) E = makeEmpire('E' + key, cap, reach, pickSpecies(cap, r), r);
  }
  U.emp.set(key, E); return E;
}
// Which empire claims a system, if any: the nearest relative to each empire's reach.
function claimOf(a) {
  let best = null, bv = 1;
  const consider = E => { if (!E) return; const d = dist3(a, E), v = E.cap === a.id ? -1 : d / E.reach * (E.pinned ? 0.85 : 1); if ((d < E.reach || v < 0) && v < bv) { bv = v; best = E; } };
  U.pinned.forEach(consider);
  const ix = Math.floor(a.x / EMPC), iy = Math.floor(a.y / EMPC), iz = Math.floor(a.z / EMPC);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) consider(empCell(ix + dx, iy + dy, iz + dz));
  return best;
}
// Small alliances of a few neighbouring independent systems.
function allyCell(ix, iy, iz) {
  const key = ix + ',' + iy + ',' + iz; if (U.ally.has(key)) return U.ally.get(key);
  const r = RNG(hash32(U.seed, 'a', key)), x = (ix + r.f()) * ALC, y = (iy + r.f()) * ALC, z = (iz + r.f()) * ALC;
  const rg = gatedDensity(posInfo(x, y, z).rho); let A = null;
  if (rg > 3e-5 && r.chance(0.55)) {
    const reach = Math.min(ALC * 0.9, Math.cbrt(3 * r.int(2, 5) / (4 * Math.PI * rg))), hub = nearestNode(x, y, z, 1, n => !n.rogue);
    if (hub) A = regOrg({ id: 'A' + key, kind: 'alliance', name: r.pick(['%S Accord', '%S Mutual Pact', 'Cooperative Of %S', '%S Concordance']).replace('%S', sysName(hub)), x: hub.x, y: hub.y, z: hub.z, reach, sp: null, ...rollAlign(r, 1.3, 0.5), color: hslHex(r.int(0, 359), 50, 65), size: 'cluster', desc: 'Neighbouring system governments that share patrols, tariffs, and news.' });
  }
  U.ally.set(key, A); return A;
}
function allianceOf(a) {
  let best = null, bd = Infinity;
  const ix = Math.floor(a.x / ALC), iy = Math.floor(a.y / ALC), iz = Math.floor(a.z / ALC);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const A = allyCell(ix + dx, iy + dy, iz + dz); if (A) { const d = dist3(a, A); if (d < A.reach && d < bd) { bd = d; best = A; } } }
  return best;
}
// Organisations spanning a handful of systems: raider clans, trade leagues, mercenaries...
const RGKIND = {
  clan: { w: 1, names: ['The %A Wake', '%A Lantern Clan', 'Sons Of %N', '%N Reavers', 'The %A Fang'], al: [['C', 'E'], ['N', 'E'], ['C', 'E']] },
  smugglers: { w: 0.5, names: ['The %A Hand', '%N Runners', 'The Quiet %N Trade'], al: [['C', 'N'], ['N', 'E']] },
  league: { w: 0.7, names: ['%N Trade League', '%N Mercantile', 'Guild Of %N Haulers'], al: [['L', 'N'], ['N', 'N'], ['N', 'G']] },
  mercs: { w: 0.4, names: ['%N Free Company', 'The %A Blades', '%N Lances'], al: [['N', 'N'], ['L', 'N'], ['N', 'E']] },
  pilgrims: { w: 0.3, names: ['Pilgrims Of The %A Gate', 'Order Of %N', 'The %A Procession'], al: [['L', 'G'], ['N', 'G'], ['C', 'G']] },
  guild: { w: 0.3, names: ['%N Wayfinders', '%A Cartographers', 'Society Of %N Surveyors'], al: [['N', 'G'], ['C', 'G']] }
};
function rgnCell(ix, iy, iz) {
  const key = ix + ',' + iy + ',' + iz; if (U.rgn.has(key)) return U.rgn.get(key);
  U.rgn.set(key, []);
  const r = RNG(hash32(U.seed, 'r', key)), out = [], L = U.lawless;
  const w = Object.fromEntries(Object.entries(RGKIND).map(([k, v]) => [k, v.w * (k === 'clan' || k === 'smugglers' ? L : 1)]));
  for (let i = r.chance(0.55) ? r.int(1, 2) : 0; i > 0; i--) {
    const x = (ix + r.f()) * RGC, y = (iy + r.f()) * RGC, z = (iz + r.f()) * RGC, rg = gatedDensity(posInfo(x, y, z).rho);
    if (rg < 3e-5) continue;
    const kind = r.wpick(w), K = RGKIND[kind], [law, moral] = r.pick(K.al), home = nearestNode(x, y, z, 2);
    if (!home) continue;
    const reach = Math.min(RGC, Math.cbrt(3 * r.int(3, 12) / (4 * Math.PI * rg)));
    out.push(regOrg({ id: `R${key}:${out.length}`, kind, name: r.pick(K.names).replace('%A', r.pick(ADJ)).replace('%N', genName(r)), law, moral, sp: pickSpecies(home, r), x: home.x, y: home.y, z: home.z, reach, home: home.id, size: 'regional', color: kind === 'clan' ? '#ff5b4f' : hslHex(r.int(0, 359), 45, 65), desc: `${ORGKIND[kind]} working ${reach > 20 ? 'a dozen or so' : 'a few'} systems around ${sysName(home)}.` }));
  }
  U.rgn.set(key, out); return out;
}
function orgsAt(a) {
  const out = [], ix = Math.floor(a.x / RGC), iy = Math.floor(a.y / RGC), iz = Math.floor(a.z / RGC);
  for (const P of U.pinned) if (P.kind !== 'empire' && dist3(a, P) < P.reach) out.push(P);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) for (const o of rgnCell(ix + dx, iy + dy, iz + dz)) if (dist3(a, o) < o.reach) out.push(o);
  return out;
}

// ---------- start and the hand-written empires ----------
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

// ---------- system politics (cheap: no planets needed) ----------
// status: core (empire capital), settled, colony (newly settled), claimed (held but
// uninhabited), abandoned, primitive (pre-spaceflight natives), outpost (rogue planet
// hideaway) or wild (nobody).
function politics(a) {
  if (a.pol) return a.pol;
  const r = RNG(hash32(a.seed, 'pol')), st = starOf(a), feh = fehOf(a);
  // life crowds toward the gates: town stars of a multiple-star group fill up, far stars stay country
  const tc = townOf(a), townK = tc === 'town' ? 1.5 : tc === 'country' ? 0.35 : 1;
  const civP = Math.min(0.95, U.civP * (st ? STARHAB[st.cls] : 0.4) * (feh < -0.8 ? 0.65 : feh < -0.4 ? 0.85 : 1) * townK);
  const pol = { status: 'wild', owner: null, govs: [], ally: null, civAge: clamp(U.gal.A.civAge + r.range(-0.3, 0.3), 0, 1) };
  const E = claimOf(a);
  if (E) {
    if (E.cap === a.id) pol.status = 'core';
    else if (a.rogue) pol.status = r.chance(0.25) ? 'claimed' : 'wild';
    else pol.status = r.wpick({ settled: 62 * civP, colony: 8 + 16 * (1 - E.age), claimed: 12 / townK, abandoned: 3 + 12 * E.age * U.gal.A.oldMul });
    if (pol.status !== 'wild') { pol.owner = E.id; pol.govs = [E.id]; }
    pol.civAge = E.age;
  } else if (a.rogue) pol.status = r.chance(0.05 + 0.12 * U.lawless) ? 'outpost' : 'wild';
  else if (r.chance(civP)) {
    pol.status = 'settled';
    const n = r.chance(0.08 + 0.5 * (1 - pol.civAge)) ? +r.wpick({ 2: 5, 3: 2, 4: 1 }) : 1, al = allianceOf(a), base = pickSpecies(a, r), names = new Set();
    for (let i = 0; i < n; i++) {
      const sp = i === 0 || r.chance(0.45) ? base : pickSpecies(a, r), ag = rollAlign(r);
      let name = r.pick(GOVNAMES[ag.law + ag.moral]).replace('%S', sysName(a)); if (names.has(name)) name = `${SP[sp].name} ${name}`; names.add(name);
      pol.govs.push(regOrg({ id: 'g:' + a.id + (i ? ':' + i : ''), kind: 'govt', name, sp, ...ag, home: a.id, ally: al ? al.id : null, size: 'local', color: orgColorFor(r, n === 1 ? sp : null), desc: n > 1 ? `One of ${n} rival governments sharing the ${sysName(a)} system.` : `The government of the ${sysName(a)} system.` }).id);
    }
    pol.owner = pol.govs[0]; pol.ally = al ? al.id : null;
  } else pol.status = r.wpick({ wild: 4, abandoned: 2 + 3 * U.gal.A.oldMul, primitive: 3 });
  // no world evolves life round a stellar cinder, and few settle beside a black hole
  if (st && (st.cls === 'BH' || st.cls === 'NS') && pol.status === 'primitive') pol.status = 'abandoned';
  if (st && st.cls === 'BH' && pol.status !== 'core' && INHABITED.includes(pol.status) && RNG(hash32(a.seed, 'holepol')).chance(0.8)) {
    pol.status = 'abandoned'; if (!E) { pol.owner = null; pol.govs = []; }
  }
  return (a.pol = pol);
}
const polOf = id => politics(stub(id));
// Systems within maxH jumps of the captain (or the start), nearest first.
const nearSystems = (maxH = 8, capN = 300, from = G ? G.sys : U.start) => region(from, maxH, capN).map(SYS);
const INHABITED = ['core', 'settled', 'colony'];

// ---------- full systems ----------
function SYS(id) {
  let s = U.sys.get(id); if (s) return s;
  s = genSystem(stub(id));
  if (U.sys.size > 4000) { for (const k of U.sys.keys()) { if (k !== G?.sys) { U.sys.delete(k); break; } } }
  U.sys.set(id, s); return s;
}
function genSystem(a) {
  const r = RNG(a.seed), inf = info(a), pol = politics(a);
  const s = {
    id: a.id, x: a.x, y: a.y, z: a.z, rogue: a.rogue, deep: !!a.deep, cls: a.cls, rho: inf.rho, name: sysName(a), star: starOf(a), feh: fehOf(a),
    town: townOf(a), locs: [], belts: [], status: pol.status, owner: pol.owner, govs: pol.govs.slice(), ally: pol.ally, civAge: pol.civAge, capital: pol.status === 'core', peoples: [], orgs: []
  };
  s.nebName = inf.neb ? inf.neb.n.n : null;
  s.neb = inf.neb ? hslHex(inf.neb.n.hue, 60, 12 + 8 * inf.neb.f01) : hslHex(r.int(180, 330), 55, r.int(8, 14));
  s.suns = makeSuns(s, a);
  genBodies(s, r);
  addThirdSun(s, a);
  computePeoples(s, r);
  s.orgs = orgsAt(a).map(o => o.id);
  s.clan = s.orgs.find(id => ORG(id).kind === 'clan') || null;
  makeLocals(s, r);
  const own = s.owner ? ORG(s.owner) : null;
  let pir = { wild: r.range(0.3, 0.7), abandoned: r.range(0.35, 0.7), primitive: r.range(0.2, 0.5), claimed: r.range(0.2, 0.45), colony: r.range(0.12, 0.3), settled: r.range(0.06, 0.25), core: 0.05, outpost: r.range(0.3, 0.6) }[s.status];
  if (own) pir *= own.law === 'L' ? 0.6 : own.law === 'C' ? 1.5 : 1;
  if (s.clan) pir += 0.2;
  s.pirate = own && own.sp === 'quiet' ? 0.05 : clamp(pir * U.lawless, 0, 0.95);
  s.den = !!(s.clan && ORG(s.clan).home === s.id); if (s.den) s.pirate = 1;
  s.fauna = INHABITED.includes(s.status) ? r.range(0, 0.2) : r.range(0.2, 0.9);
  populate(s, r);
  if (s.town) for (const l of s.locs) if (l.settle && !l.giant) l.pop = Math.max(10, Math.round(l.pop * (s.town === 'town' ? 1.8 : 0.35)));
  addRimehold(s);
  addStellarExtras(s);
  placeGates(s);
  s.locs.forEach((l, i) => { l.id = s.id + ':' + i; l.sys = s.id; l.idx = i; });
  return s;
}

// Cold company: some frozen rogue planets, with no sun to warm them, are home to a
// cold-loving people living under the ice. Their own random stream keeps the rest of the
// system exactly as it would be without them.
const RIME_CHANCE = 0.5;
const coldLoving = k => SP[k].home.includes('frozen') && SP[k].hab >= 2 && !SP[k].nodock;
function addRimehold(s) {
  if (!s.rogue || INHABITED.includes(s.status)) return;
  const p = s.locs[0];
  if (!p || !p.rogue || !['frozen', 'icegiant'].includes(p.kind)) return;
  const r = RNG(hash32(stub(s.id).seed, 'rime'));
  if (!r.chance(RIME_CHANCE)) return;
  const sp = pickSpecies(stub(s.id), r, coldLoving);
  if (!coldLoving(sp)) return;
  const ag = rollAlign(r, 1.2, 0.5);
  const org = regOrg({ id: 'g:' + s.id + ':rime', kind: 'govt', name: `${r.pick(['Deep Hold', 'Still Assembly', 'Rime Council', 'Long Night Moot'])} Of ${s.name}`, sp, ...ag, home: s.id, size: 'local', color: orgColorFor(r, sp), desc: `The cold-loving people living under the ice of the rogue planet ${s.name}.` });
  mkSettle(p, org.id, sp, r, 'rimehold', r.pick(['research', 'mining']), { name: `${s.name} Ice-hold`, pop: r.int(2000, 90000), pops: [{ sp, share: 1, origin: 'natives' }] });
  p.cold = true; s.orgs.push(org.id);
}

// ---------- suns ----------
// The suns of a system circle their common centre, the origin of its map: one sun sits still
// there; a binary's close pair wheels round it every few days, the planets circling both; a
// ternary adds a third sun on a wide, slow orbit out beyond the planets. Own random streams,
// so nothing else in the system changes.
function makeSuns(s, a) {
  const st = s.star; if (!st) return [];
  const c = st.comps || []; s.pairSpan = 0;
  if (!c.length) return [{ st, r: 0, a0: 0, w: 0 }];
  const q = RNG(hash32(a.seed, 'sunorb')), b = c[0], D = (st.r + b.r) * q.range(2.2, 3), a0 = q.range(0, TAU), w = q.range(1.2, 1.8) * (q.chance(0.5) ? 1 : -1), M = st.m + b.m;
  s.pairSpan = D + b.r;
  return [{ st, r: D * b.m / M, a0, w }, { st: b, r: D * st.m / M, a0: a0 + Math.PI, w }];
}
function addThirdSun(s, a) {
  const c = s.star && s.star.comps; if (!c || c.length < 2) return;
  const q = RNG(hash32(a.seed, 'sun3')), far = Math.max(0, ...s.locs.filter(l => l.orbit && l.orbit.p < 0).map(l => l.orbit.r + l.radius), ...s.belts.map(b => b.r + 600));
  const r3 = Math.max(6 * AU, far + 2200 + c[1].r);
  s.suns.push({ st: c[1], r: r3, a0: q.range(0, TAU), w: 0.16 * Math.pow(1000 / r3, 1.5) * (q.chance(0.5) ? 1 : -1), far: true });
}
const sunPos = (u, day) => u.r ? { x: Math.cos(u.a0 + u.w * day) * u.r, y: Math.sin(u.a0 + u.w * day) * u.r } : { x: 0, y: 0 };
// The suns named for a panel: "Yellow dwarf", or "Binary: Yellow dwarf and Red dwarf".
function starLabel(s) {
  if (!s.star) return s.deep ? 'Deep space, no star' : 'Rogue planet, no star';
  const n = s.suns.map(u => u.st.n.toLowerCase());
  if (n.length === 2) return `Binary: ${cap(n[0])} and ${n[1]}`;
  if (n.length === 3) return `Ternary: ${cap(n[0])}, ${n[1]}, and ${n[2]}`;
  return s.star.n;
}

// ---------- gravity wells ----------
// Black holes and neutron stars pull hard enough to matter in flight (flight.js, gravity()).
// The pull is GM/r²: the no-go ring for a ship is where it equals the ship's own thrust, so a
// Wren Skiff's ring is 3.7 AU round a black hole and 1.3 AU round a neutron star. Inside the
// deep well (2 AU, 0.5 AU) the pull steepens past anything a ship can make, afterburner and all.
// planets: where worlds begin; clear: where nothing else is left fixed or orbiting; gate: the
// nearest a gate stands.
const WELL = {
  BH: { gm: 230 * 3700 * 3700, deep: 2 * AU, planets: 7600, clear: 6200, gate: 12 * AU },
  NS: { gm: 230 * 1300 * 1300, deep: 0.5 * AU, planets: 2600, clear: 2200, gate: 5.5 * AU }
};
const wellOf = s => s && s.star && WELL[s.star.cls] || null;
function wellPull(w, d) { const steep = d < w.deep ? 6 : d < w.deep * 1.15 ? 1 + 5 * (w.deep * 1.15 - d) / (w.deep * 0.15) : 1; return w.gm / Math.max(d * d, 1) * steep; }
const noGoR = (w, acc) => Math.sqrt(w.gm / Math.max(acc, 1));

// ---------- black holes, neutron stars, white dwarfs ----------
// A black hole sometimes has a research station in a wide orbit; a neutron star system was
// scoured by its supernova, often has a derelict adrift close in, and now and then a hermitage
// of people come for the quiet; some white dwarfs shelter the ancient Vesperi.
function addStellarExtras(s) {
  const st = s.star, w = wellOf(s); if (!st) return;
  const q = RNG(hash32(stub(s.id).seed, 'cinder'));
  if (w) for (const l of s.locs) {
    if (l.orbit && l.orbit.p < 0 && l.type !== 'planet' && l.orbit.r < w.clear) l.orbit.r = w.clear + q.range(0, 600);
    if (l.fixed && l.type !== 'planet') { const d = hyp(l.fixed.x, l.fixed.y); if (d < w.clear) { const k = (w.clear + q.range(0, 900)) / (d || 1); l.fixed = { x: l.fixed.x * k || w.clear, y: l.fixed.y * k }; } }
  }
  if (st.cls === 'BH') {
    s.lore = `A black hole, the collapsed heart of a giant star. Nothing crosses it: inside ${(w.deep / AU).toFixed(0)} AU not even the fastest ship climbs back out.`;
    if (RNG(hash32(stub(s.id).seed, 'horizon')).chance(0.7)) {
      const ag = rollAlign(q, 1.4, 0.4), sp = pickSpecies(stub(s.id), q, k => SP[k].hab <= 1);
      const org = regOrg({ id: 'g:' + s.id + ':well', kind: 'govt', name: `${s.name} Deep-Well Institute`, sp, ...ag, home: s.id, size: 'local', color: '#ffb070', desc: `Researchers studying the black hole at ${s.name} from a station in a wide orbit.` });
      const l = { type: 'station', radius: 34, seed: q.int(1, 1e9), orbit: { p: -1, r: q.range(6400, 7000), a0: q.range(0, TAU), w: 0.05 }, well: true };
      mkSettle(l, org.id, sp, q, 'station', 'research', { name: `${s.name} Horizon Station`, outfit: true, pop: q.int(40, 600), hazard: 0 });
      l.name = l.sname; s.locs.push(l); s.orgs.push(org.id);
    }
  } else if (st.cls === 'NS') {
    s.lore = 'A neutron star, the cinder of a sun that went supernova. The blast scoured its worlds and wrecked the old gates; the few set down since stand wherever was handy.';
    if (q.chance(0.75)) {
      const ang = q.range(0, TAU);
      s.locs.push({ type: 'derelict', name: `Derelict ${q.pick(['survey tender', 'ore barge', 'pilgrim liner', 'courier'])}`, fixed: polar(q.range(2000, 2300), ang), radius: 40, seed: q.int(1, 1e9), tier: 3, drift: true });
    }
    if (!INHABITED.includes(s.status) && q.chance(0.3)) {
      const host = s.locs.findIndex(l => l.type === 'planet' && !l.moon);
      const l = { type: 'outpost', radius: 40, seed: q.int(1, 1e9), orbit: host >= 0 ? { p: host, r: s.locs[host].radius + q.range(140, 220), a0: q.range(0, TAU), w: 0.7 } : { p: -1, r: q.range(3000, 5000), a0: q.range(0, TAU), w: 0.05 } };
      const org = regOrg({ id: 'g:' + s.id + ':hermits', kind: 'govt', name: `The Stillwater Hermits of ${s.name}`, sp: 'free', law: 'N', moral: 'G', home: s.id, size: 'local', color: '#a8c8d8', desc: `People of every kind who resettled the scorched ${s.name} system, braving its radiation for some peace and quiet.` });
      mkSettle(l, org.id, 'free', q, 'outpost', 'frontier', { name: `${s.name} Stillwater Hermitage`, pop: q.int(30, 800), hazard: 0 });
      l.name = l.sname; l.hermit = true; s.locs.push(l); s.orgs.push(org.id);
    }
  } else if (st.cls === 'WD') {
    s.lore = 'A white dwarf, the cooling core of an old sun, shining dim and white.';
    if (q.chance(ELDER_CHANCE)) {
      const org = regOrg({ id: 'g:' + s.id + ':elders', kind: 'govt', name: `The Vesper Remnant of ${s.name}`, sp: 'vesper', law: 'L', moral: 'G', home: s.id, size: 'local', color: SP.vesper.color, desc: `The ancient Vesperi who live on in the waning light of ${s.name}.` });
      const l = { type: 'station', radius: 46, seed: q.int(1, 1e9), orbit: { p: -1, r: q.range(700, 900), a0: q.range(0, TAU), w: 0.4 } };
      mkSettle(l, org.id, 'vesper', q, 'elderhold', 'research', { name: `${s.name} Ember Hall`, pop: q.int(3000, 40000), pops: [{ sp: 'vesper', share: 1, origin: 'natives' }] });
      l.name = l.sname; s.locs.push(l); s.orgs.push(org.id); s.elders = true;
      s.lore += ' The ancient Vesperi live on here, close to its last warmth.';
    }
  }
}
const ELDER_CHANCE = 0.12;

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
}

// Who lives here: natives that evolved on these worlds, the government's people,
// settlers, conquerors and peaceful migrants.
const ORIGIN = { natives: 'evolved here', settlers: 'settled here', migrants: 'migrated here peacefully', conquerors: 'arrived as conquerors', subjugated: 'natives, under conquest', refugees: 'arrived as refugees', citizens: 'natives, joined peacefully' };
function computePeoples(s, r) {
  if (!INHABITED.includes(s.status)) return;
  const kinds = new Set(s.locs.filter(l => l.type === 'planet').map(l => l.kind)), gov = ORG(s.owner), D = gov.sp, a = stub(s.id);
  const nativeFit = k => SP[k].home.some(h => kinds.has(h));
  const native = kinds.size && r.chance(0.75) ? pickSpecies(a, r, nativeFit) : null, out = [];
  if (D === 'quiet') { s.peoples = [{ sp: 'quiet', share: 1, origin: 'settlers' }]; return; }
  if (native && native !== D && nativeFit(native)) {
    const conquered = gov.kind === 'empire' && (gov.moral === 'E' || (gov.law === 'L' && r.chance(0.3)));
    out.push({ sp: D, share: r.range(0.3, 0.7), origin: conquered ? 'conquerors' : gov.kind === 'empire' ? 'settlers' : 'migrants' });
    out.push({ sp: native, share: r.range(0.2, 0.6), origin: conquered ? 'subjugated' : gov.kind === 'empire' ? 'citizens' : 'natives' });
  } else out.push({ sp: D, share: 1, origin: native === D || (nativeFit(D) && gov.kind === 'govt' && r.chance(0.7)) ? 'natives' : 'settlers' });
  for (const g of s.govs.slice(1)) { const sp = ORG(g).sp; if (!out.some(p => p.sp === sp)) out.push({ sp, share: r.range(0.2, 0.5), origin: r.pick(['migrants', 'settlers', 'conquerors']) }); }
  for (let i = r.int(0, 2) + (s.capital ? 1 : 0); i > 0; i--) { const sp = pickSpecies(a, r); if (!out.some(p => p.sp === sp) && sp !== 'quiet') out.push({ sp, share: r.range(0.03, 0.15), origin: r.pick(['migrants', 'migrants', 'refugees']) }); }
  const t = out.reduce((x, p) => x + p.share, 0); out.forEach(p => p.share /= t);
  s.peoples = out.sort((p, q) => q.share - p.share);
}
// A world's own mix: can have two co-dominant species.
function planetPops(res, r) {
  const out = res.map(p => ({ sp: p.sp, origin: p.origin, share: p.share * r.range(0.5, 1.5) }));
  if (out.length >= 2 && r.chance(0.4)) { out[0].share = r.range(0.42, 0.5); out[1].share = r.range(0.36, 0.48); }
  const t = out.reduce((x, p) => x + p.share, 0); out.forEach(p => p.share /= t);
  return out.sort((p, q) => q.share - p.share);
}
function makeLocals(s, r) {
  const mk = (kind, size, name, law, moral, sp, beat) => { const id = `l:${s.id}:${s.orgs.length}`; regOrg({ id, kind, size, name, law, moral, sp, home: s.id, beat, color: kind === 'pirate' ? '#ff7a5c' : hslHex(r.int(0, 359), 35, 70), desc: `${ORGKIND[kind]}: ${ORGSIZE[size].toLowerCase()} (${s.name}).` }); s.orgs.push(id); return id; };
  const sp = () => s.peoples.length ? r.pick(s.peoples).sp : pickSpecies(stub(s.id), r);
  const beat = () => { const ps = s.locs.filter(l => l.type === 'planet' && !l.moon); return ps.length && r.chance(0.6) ? r.pick(ps).name : s.belts.length ? 'the belt' : 'the outer system'; };
  const inh = INHABITED.includes(s.status);
  if (inh && s.peoples[0].sp === 'quiet') return;
  if (inh) {
    const n = r.int(0, 2); for (let i = 0; i < n; i++) { const k = r.pick(['Mining Co-op', 'Haulage', 'Salvage', 'Shipping', 'Couriers']); mk('company', 'local', `${genName(r)} ${k}`, r.pick(['L', 'N', 'N', 'C']), r.pick(['G', 'N', 'N', 'E']), sp()); }
    if (r.chance(0.6)) { const who = sp(), b = beat(); mk('lone', 'lone', `${SP[who].crewNames.length ? r.pick(SP[who].crewNames) : 'Captain ' + genName(r)}, trading around ${b}`, r.pick(['N', 'C']), r.pick(['G', 'N', 'N']), who, b); }
  } else if (r.chance(0.4)) { const b = beat(); mk('lone', 'lone', `Prospector ${genName(r)} of ${b}`, 'C', r.pick(['G', 'N']), 'free', b); }
  if (!s.clan && r.chance(0.3 * U.lawless)) { const b = beat(); mk('pirate', 'lone', `The ${r.pick(ADJ)} ${r.pick(['Kite', 'Jackal', 'Knife', 'Debt', 'Moth'])}`, 'C', r.pick(['E', 'E', 'N']), sp(), b); }
}

function stationName(sp, r, base) {
  const n = base || genName(r);
  const T = {
    human: [`Port ${n}`, `${n} Station`, `New ${n}`, `${n} Ring`, `${n} Landing`, `Fort ${n}`],
    kesh: [`Hive ${n}`, `${n}-Brood Market`, `Ledger-Hall ${n}`],
    vashti: [`${n} Lattice`, `Spire of ${n}`, `${n} Resonance`],
    thalm: [`${n} Shoal`, `Choir of ${n}`, `${n} Deeps`],
    oru: [`${n} Reef`, `Drift ${n}`, `${n} Bloom`],
    free: [`Freeport ${n}`, `${n}'s Rest`, `Rusty ${n}`, `${n} Freehold`],
    quiet: [`Node ${r.int(10, 999)}`]
  };
  return r.pick(T[sp] || [`${n} Station`, `${n} Hold`, `${n} Haven`, `${n} Spire`, `${n} Exchange`, `${n} Roost`]);
}
function mkSettle(loc, org, sp, r, type, econ, opt = {}) {
  loc.settle = true; loc.stype = type; loc.owner = org; loc.sp = sp;
  loc.sname = opt.name || stationName(sp, r);
  loc.pop = opt.pop || Math.round(r.range(0.02, 4) * (type === 'oneill' ? 8 : type === 'city' ? 20 : 1) * 1e5);
  loc.econ = econ;
  loc.hazard = opt.hazard != null ? opt.hazard : SP[sp].hab;
  loc.yard = !!opt.yard; loc.outfit = !!opt.outfit;
  loc.dock = !SP[sp].nodock;
  if (opt.pops) loc.pops = opt.pops;
}
const govFor = (s, sp, r) => { const g = s.govs.filter(id => ORG(id).sp === sp); return g.length ? r.pick(g) : s.govs.length ? r.pick(s.govs) : s.owner; };
const pickPeople = (s, r) => s.peoples.length ? r.wpick(Object.fromEntries(s.peoples.filter(p => !SP[p.sp].nodock).map(p => [p.sp, p.share]).concat([[s.peoples[0].sp, 0.001]]))) : 'free';
function populate(s, r) {
  const st = s.status, planets = s.locs.filter(l => l.type === 'planet');
  const add = (org, sp, type, econ, opt = {}) => {
    const host = opt.host != null ? opt.host : (planets.length ? s.locs.indexOf(r.pick(planets)) : -1);
    const hr = host >= 0 ? s.locs[host].radius : 0;
    const l = {
      type, radius: type === 'oneill' ? 70 : type === 'carrier' ? 90 : type === 'outpost' ? 40 : 34, seed: r.int(1, 1e9),
      orbit: host >= 0 && type !== 'carrier' ? { p: host, r: hr + r.range(140, 240), a0: r.range(0, TAU), w: r.range(0.5, 0.9) * (r.chance(0.5) ? 1 : -1) } : { p: -1, r: opt.orbitR || r.range(2200, 6500), a0: r.range(0, TAU), w: type === 'carrier' ? 0.12 : 0.05 }
    };
    // A station circling a moon must keep clear of the planet the moon circles: if its orbit
    // would swing it into the planet, the moon (and the moons beyond it) move out to make room.
    const m = host >= 0 && type !== 'carrier' ? s.locs[host] : null;
    if (m && m.moon && m.orbit && m.orbit.p >= 0) {
      const push = s.locs[m.orbit.p].radius + l.orbit.r + l.radius + 40 - m.orbit.r;
      if (push > 0) for (const o of s.locs) if (o.moon && o.orbit && o.orbit.p === m.orbit.p && o.orbit.r >= m.orbit.r) o.orbit.r += push;
    }
    mkSettle(l, org, sp, r, type, econ, opt); l.name = l.sname; s.locs.push(l); return l;
  };
  const mix = () => s.peoples.slice(0, 3);
  if (s.deep) { const l = add(s.owner, 'human', 'oneill', 'luxury', { yard: true, outfit: true, name: stub(s.id).cylName, host: -1, pop: 4.2e7, pops: mix() }); l.orbit = null; l.fixed = { x: 0, y: 0 }; l.radius = 230; l.giant = true; return; }
  if (INHABITED.includes(st)) {
    const colony = st === 'colony', D = s.peoples[0].sp;
    if (D === 'quiet') { for (let i = 0; i < r.int(1, 3); i++) add(s.owner, 'quiet', 'node', 'hightech', { name: `Node ${r.int(10, 999)}` }); }
    else {
      let n = 0;
      for (const p of planets) {
        const res = s.peoples.filter(q => SP[q.sp].home.includes(p.kind));
        if (res.length && (p.moon ? r.chance(0.3) : r.chance((colony ? 0.4 : 0.85) * (s.town === 'country' ? 0.55 : 1)))) {
          const pops = planetPops(res, r), sp = pops[0].sp;
          const econ = { temperate: 'agri', ocean: 'agri', desert: r.pick(['industrial', 'mining']), frozen: r.pick(['mining', 'research']), volcanic: r.pick(['industrial', 'refinery']), gas: r.pick(['luxury', 'refinery', 'agri']), icegiant: 'research', toxic: r.pick(['research', 'refinery']), barren: 'mining' }[p.kind] || 'frontier';
          mkSettle(p, govFor(s, sp, r), sp, r, p.moon ? 'colony' : SP[sp].reef ? 'reef' : 'city', econ, { name: stationName(sp, r, p.name.split(' ')[0]), outfit: s.capital && n === 0, yard: s.capital && n === 0, pop: colony ? r.int(800, 60000) : null, pops });
          n++;
        } else if (p.moon && !colony && ['human', 'kesh'].concat(SP[D].gen && ['synthetic', 'mammal', 'saurian'].includes(SP[D].arch) ? [D] : []).includes(D) && r.chance(0.35)) {
          mkSettle(p, govFor(s, D, r), D, r, 'colony', r.pick(['mining', 'research', 'refinery']), { name: stationName(D, r) });
          n++;
        }
      }
      const ns = s.town === 'country' ? r.int(0, colony ? 0 : 1) : (colony ? r.int(0, 1) : r.int(1, 2) + (s.capital ? 1 : 0)) + (s.town === 'town' ? 1 : 0);
      for (let i = 0; i < ns; i++) { const sp = pickPeople(s, r); add(govFor(s, sp, r), sp, 'station', r.pick(['industrial', 'hightech', 'research', 'refinery', 'luxury']), { outfit: r.chance(0.6) || s.capital, yard: s.capital || r.chance(0.25), pops: mix() }); }
      if (s.capital) {
        const o = s.owner;
        if (D === 'human') add(o, D, 'oneill', 'luxury', { yard: true, outfit: true, name: `${genName(r)} Cylinder`, host: -1, orbitR: r.range(3000, 5000), pop: 9e6 });
        else if (D === 'thalm') add(o, D, 'oneill', 'hightech', { yard: true, outfit: true, name: `Great Choir-Cylinder ${s.name}`, host: -1, orbitR: 4200, pop: 6e6 });
        else if (D === 'kesh') add(o, D, 'carrier', 'industrial', { yard: true, outfit: true, name: `Brood-Carrier ${genName(r)}`, orbitR: 5200 });
        else if (D === 'oru') add(o, D, 'carrier', 'luxury', { yard: true, outfit: true, name: `The Great Drift`, orbitR: 4600 });
        else if (D !== 'vashti') add(o, D, r.chance(0.5) ? 'oneill' : 'carrier', r.pick(['luxury', 'hightech']), { yard: true, outfit: true, name: `${genName(r)} ${r.pick(['Ark', 'Cylinder', 'Throne-Ship'])}`, host: -1, orbitR: r.range(3000, 5200), pop: 4e6 });
      } else if (!colony && r.chance(0.3) && D !== 'vashti') {
        const sp = pickPeople(s, r); add(govFor(s, sp, r), sp, 'carrier', r.pick(['luxury', 'industrial', 'frontier']), { name: `${r.pick(['Gen-ship', 'Wanderer', 'Ark'])} ${genName(r)}`, orbitR: r.range(3000, 6500), outfit: true });
      }
      if (SP[D].hab > 0 && !colony && (s.capital || r.chance(0.4))) add(s.owner, D, 'concourse', s.capital ? 'hightech' : 'frontier', { hazard: 0, outfit: true, yard: s.capital, name: `${s.name} ${s.capital ? 'Visitor' : 'Trade'} Concourse` });
      for (const b of s.belts) if (r.chance(colony ? 0.3 : 0.55)) { const sp = pickPeople(s, r); addOutpost(s, r, b, govFor(s, sp, r), sp); }
      if (!s.locs.some(l => l.settle && l.dock)) add(s.owner, D, 'station', 'frontier', { outfit: true, name: `${s.name} ${colony ? 'Colony Hub' : 'Station'}`, pops: mix() });
    }
  } else if (st === 'claimed') {
    const sp = ORG(s.owner).sp;
    if (s.belts.length && sp !== 'quiet') addOutpost(s, r, s.belts[0], s.owner, sp, { name: `${s.name} Claim Station`, pop: r.int(20, 400) });
    else if (sp !== 'quiet') add(s.owner, sp, 'outpost', 'frontier', { name: `${s.name} Claim Beacon`, pop: r.int(10, 200) });
  } else if (st === 'abandoned') {
    const was = pickSpecies(stub(s.id), r); s.formerly = was;
    for (let i = r.int(1, 3); i > 0; i--) s.locs.push({ type: 'derelict', ruin: true, name: `Ruins of ${stationName(was, r)}`, fixed: polar(r.range(2200, 7000), r.range(0, TAU)), radius: 44, seed: r.int(1, 1e9), tier: r.int(2, 3) });
  } else if (st === 'primitive') {
    const cands = planets.filter(p => !p.moon && pickable().some(k => SP[k].home.includes(p.kind)));
    if (cands.length) { const p = r.pick(cands), sp = pickSpecies(stub(s.id), r, k => SP[k].home.includes(p.kind)); p.primitive = { sp, era: r.pick(['stone-age', 'bronze-age', 'iron-age', 'early industrial', 'atomic-age']) }; s.primitive = sp; }
    else s.status = 'wild';
  } else if (st === 'outpost' || (st === 'wild' && r.chance(0.3 * U.lawless))) {
    const o = s.orgs.find(id => ORG(id).kind === 'pirate') || s.orgs.find(id => ORG(id).kind === 'lone') || s.clan;
    if (o) { const b = s.belts[0]; if (b) addOutpost(s, r, b, o, 'free'); else add(o, 'free', 'outpost', r.pick(['frontier', 'research']), { host: planets.length ? 0 : -1, name: `${genName(r)} ${r.pick(['Hideaway', 'Hermitage', 'Listening Post'])}`, outfit: r.chance(0.5), pop: r.int(20, 900) }); }
  }
  const empty = !INHABITED.includes(s.status);
  if (r.chance(empty ? 0.45 : 0.15)) s.locs.push({ type: 'derelict', name: `Derelict ${r.pick(['hauler', 'gen-ship', 'warship', 'probe', 'liner', 'brood-pod'])}`, fixed: polar(r.range(2500, 7500), r.range(0, TAU)), radius: 40, seed: r.int(1, 1e9), tier: r.int(1, 3) });
  if (r.chance(empty ? 0.4 : 0.1) || (s.nebName && r.chance(0.3))) s.locs.push({ type: 'anomaly', name: r.pick(['Gravitic lens', 'Singing void', 'Frozen light', 'Chronal eddy', 'Ghost signal', 'Dark filament']), fixed: polar(r.range(2000, 7800), r.range(0, TAU)), radius: 60, seed: r.int(1, 1e9) });
}
function polar(rad, a) { return { x: Math.cos(a) * rad, y: Math.sin(a) * rad }; }
function addOutpost(s, r, b, org, sp, opt = {}) {
  const a = b.a0 + r.range(-0.3, 0.3);
  const l = { type: 'outpost', radius: 40, fixed: polar(b.r, a), seed: r.int(1, 1e9) };
  mkSettle(l, org, sp, r, 'outpost', r.pick(['mining', 'frontier', 'refinery']), { name: opt.name || `${genName(r)} ${r.pick(['Rock', 'Dig', 'Claim', 'Hollow'])}`, hazard: Math.min(SP[sp].hab, 1), outfit: r.chance(0.3), pop: opt.pop || r.int(200, 9000) });
  l.name = l.sname; s.locs.push(l);
}

// Gates sit a couple of AU or more clear of every gravity well (the star, and the
// orbits of its planets). Every gate pairs with exactly one far gate; in crowded regions
// neighbouring systems share bigger gates sited farther out (galaxy.js, shared gates).
function placeGates(s) {
  const a = stub(s.id);
  const well = s.rogue || !s.star ? 1.6 * AU : Math.min(11 * AU, 2 * AU * Math.max(1, Math.sqrt(s.star.m)) * (s.cls === 3 ? 1.8 : s.cls === 2 ? 1.3 : 1) + s.star.r);
  const orbs = s.locs.filter(l => l.type === 'planet' && l.orbit && l.orbit.p < 0).map(l => [l.orbit.r, l.radius > 140 ? 1.1 * AU : 0.55 * AU]);
  const wl = wellOf(s);
  let R0 = Math.max(well, wl ? wl.gate : 0, s.suns && s.suns[2] ? s.suns[2].r + s.suns[2].st.r + 2.5 * AU : 0); while (R0 < 16 * AU && !orbs.every(([o, c]) => Math.abs(R0 - o) >= c)) R0 += 100;
  s.gateR = R0;
  // the gates standing at this star: one for each neighbouring group this star faces, one far gate each
  const placed = [], fixedLocs = s.locs.filter(l => l.fixed), clash = (ang, R) => placed.some(p => Math.abs(angNorm(p - ang)) < 0.3) || fixedLocs.some(l => hyp(l.fixed.x - Math.cos(ang) * R, l.fixed.y - Math.sin(ang) * R) < 1500);
  const items = nodeLinks(a).filter(e => !e.crawl).map(e => { const t = stub(e.to); return { e, t, ang: Math.atan2(t.y - a.y, t.x - a.x) }; }).sort((p, q) => p.ang - q.ang);
  for (const { e, t, ang: a0 } of items) {
    let ang = a0, guard = 0;
    while (clash(ang, R0) && guard++ < 20) ang += 0.31;
    placed.push(ang);
    const big = e.ring > 1 ? ` ${GATECLS[e.ring].gate}` : ' gate';
    s.locs.push({ type: 'gate', name: `${sysName(t)}${big}`, farName: `${sysName(a)}${big}`, pair: e.key, far: e.to, serves: [s.id], links: [e.to], fixed: polar(R0, ang), radius: GATECLS[e.ring].size, cls: e.ring });
  }
  // the other stars of a multiple-star group, a crawl away across the shared map: each marked
  // where a ship arrives among that star's worlds, a few AU short of it on this side
  for (const e of nodeLinks(a).filter(e => e.crawl)) {
    const o = starOffset(s.id, e.to), d = hyp(o.x, o.y), k = (d - 4 * AU) / d;
    s.locs.push({ type: 'farstar', name: `${sysName(stub(e.to))}`, to: e.to, sun: starOf(stub(e.to)), centre: o, fixed: { x: o.x * k, y: o.y * k }, radius: 60, days: e.days });
  }
  // gates beyond the generated network (the deep cylinder's, and gates captains set down): one
  // ring each, of its own size, where the captain left it or spread round the well
  for (const e of (U.xl && U.xl.get(s.id)) || []) {
    const t = stub(e.to); let ang = Math.atan2(t.y - a.y, t.x - a.x), guard = 0;
    while (clash(ang, R0) && guard++ < 20) ang += 0.31;
    placed.push(ang);
    const at = e.at && e.at[s.id];
    s.locs.push({ type: 'gate', name: `${sysName(t)} ${GATECLS[e.ring].sz} gate`, farName: `${sysName(a)} ${GATECLS[e.ring].sz} gate`, pair: e.key, far: e.to, serves: [s.id], links: [e.to], fixed: at ? { x: at[0], y: at[1] } : polar(R0, ang), radius: GATECLS[e.ring].size, cls: e.ring, built: !!e.built });
  }
  if (a.deep && !deepHalfDone(a)) { const ang = a.halfAng; s.locs.push({ type: 'gatehalf', name: 'Unfinished medium gate', fixed: polar(R0 * 1.2, ang), radius: GATECLS[2].size, cls: 2 }); }
  s.extent = Math.max(R0, ...(s.suns || []).map(u => u.r), ...s.locs.filter(l => l.orbit && l.orbit.p < 0).map(l => l.orbit.r), ...s.belts.map(b => b.r)) + 1400;
}
const gateFor = (s, to) => s.locs.find(l => l.type === 'gate' && l.links.includes(to));
// Where the autopilot heads for the next step of a route: the gate, or the star a crawl away.
const navFor = (s, to) => gateFor(s, to) || s.locs.find(l => l.type === 'farstar' && l.to === to) || null;

// ---------- gate link condition ----------
// Links are kept safe by the civilisations at either end. Unmaintained links start
// worse and keep degrading; great gates need the most upkeep.
function upkeepOf(id) { const p = polOf(id); return { core: 1, settled: 0.95, colony: 0.6, claimed: 0.35, outpost: 0.15 }[p.status] || 0; }
function linkInfo(key) {
  const c = U.linkC || (U.linkC = new Map()); let L = c.get(key); if (L) return L;
  const [a, b] = key.split('|'), e = linkBetween(a, b), r = RNG(hash32(U.seed, 'link', key));
  if (e.crawl) { L = { a, b, cls: e.cls, m: 1, base: 1, decay: 0 }; c.set(key, L); return L; } // open space never wears out
  let ma = upkeepOf(a), mb = upkeepOf(b); if (e.cls === 3) { ma *= polOf(a).status === 'core' ? 1 : 0.75; mb *= polOf(b).status === 'core' ? 1 : 0.75; }
  const m = Math.max(ma, mb) * 0.7 + Math.min(ma, mb) * 0.3, up = U.decay;
  L = { a, b, cls: e.cls, m, base: clamp(0.22 + 0.78 * m + r.range(-0.08, 0.08) - (up - 1) * 0.12, 0.05, 1), decay: m >= 0.9 ? 0 : (1 - m) * 0.0025 * up * (e.cls === 3 ? 1.8 : e.cls === 2 ? 1.3 : 1) };
  c.set(key, L); return L;
}
function linkCond(key, day = G ? G.day : 0) {
  const L = linkInfo(key), wear = G && G.wear ? G.wear[key] || 0 : 0;
  return clamp(L.base - L.decay * Math.max(0, day) - wear, 0, 1);
}
const condLabel = c => c <= 0.02 ? 'collapsed' : c < 0.3 ? 'failing' : c < 0.55 ? 'unstable' : c < 0.8 ? 'worn' : 'sound';

// ================= positions =================
function locPos(l, day) {
  if (l.fixed) return l.fixed;
  let cx = 0, cy = 0;
  if (l.orbit.p >= 0) { const p = locPos(SYS(l.sys).locs[l.orbit.p], day); cx = p.x; cy = p.y; }
  const a = l.orbit.a0 + l.orbit.w * day;
  return { x: cx + Math.cos(a) * l.orbit.r, y: cy + Math.sin(a) * l.orbit.r };
}
// ================= contrails =================
// Everything that orbits trails a faint arc along its orbit: brightest at the body, fading to
// nothing behind it. The arc covers the ground the body crossed in the last CONTRAIL_DAYS,
// but never less than CONTRAIL_MIN (so slow outer planets still show which way they go) and
// never more than a quarter of the orbit.
const CONTRAIL_DAYS = 0.8, CONTRAIL_MIN = 0.4, CONTRAIL_MAX = Math.PI / 2, CONTRAIL_SEGS = 14;
function contrail(l, day) {
  if (!l.orbit || l.fixed || !l.orbit.w) return null;
  const c = l.orbit.p >= 0 ? locPos(SYS(l.sys).locs[l.orbit.p], day) : { x: 0, y: 0 };
  const head = l.orbit.a0 + l.orbit.w * day, dir = Math.sign(l.orbit.w);
  const span = clamp(Math.abs(l.orbit.w) * CONTRAIL_DAYS, CONTRAIL_MIN, CONTRAIL_MAX), tail = head - dir * span;
  const planet = l.type === 'planet' && !l.moon, a0 = planet ? 0.5 : 0.7;
  // segments from the body backwards, each a little fainter; the last fades to nothing
  const segs = [];
  for (let i = 0; i < CONTRAIL_SEGS; i++) segs.push({ from: head - dir * span * i / CONTRAIL_SEGS, to: head - dir * span * (i + 1) / CONTRAIL_SEGS, alpha: a0 * Math.pow(1 - (i + 1) / CONTRAIL_SEGS, 1.4) });
  return { cx: c.x, cy: c.y, r: l.orbit.r, head, tail, dir, span, width: planet ? 3 : 2, segs };
}
function locVel(l, day) { const a = locPos(l, day), b = locPos(l, day + 0.01); return { x: (b.x - a.x) / (0.01 * DAY_SEC), y: (b.y - a.y) / (0.01 * DAY_SEC) }; }
const locName = l => l.settle ? l.sname : l.name;
const locType = l => l.giant ? 'Giant O\'Neill cylinder' : l.settle ? LOCT[l.stype] : l.type === 'planet' ? (l.moon ? 'Moon' : l.rogue ? 'Rogue planet' : PK[l.kind].n) : l.ruin ? LOCT.ruin : l.type === 'gate' ? GATECLS[l.cls].n : LOCT[l.type];
const locById = id => { const i = id.lastIndexOf(':'); return SYS(id.slice(0, i)).locs[+id.slice(i + 1)]; };
const settlements = sid => SYS(sid).locs.filter(l => l.settle && l.dock);
const STATUSN = { core: 'Capital', settled: 'Inhabited', colony: 'New colony', claimed: 'Claimed, uninhabited', abandoned: 'Abandoned', primitive: 'Pre-spaceflight world', outpost: 'Hideaway', wild: 'Unclaimed' };

// ================= news & lightlag =================
// Days news sits in a system before a ship carries it on: short in busy, settled space, long where few ships go.
function newsWait(sid) { const p = polOf(sid); return p.owner === 'quiet' ? 3 : p.status === 'core' ? 0.5 : p.status === 'settled' ? 1.5 : p.status === 'colony' || p.status === 'outpost' ? 2.5 : 4; }
function knows(e, sid) { return G.day >= e.t + newsLag(e.sys, sid) || !!(G.told[sid] && G.told[sid][e.id] != null); }
function learnNews(sid) {
  let n = 0;
  for (const e of G.events) if (G.known[e.id] == null && knows(e, sid)) { G.known[e.id] = G.day; n++; }
  return n;
}
function evtActive(e) { return e.dur && G.day >= e.t && G.day < e.t + e.dur; }
function warState(a, b, sid) { // what system sid believes about a vs b
  if (a === b) return false;
  let st = false, t = -Infinity;
  for (const e of G.events) if ((e.type === 'war' || e.type === 'peace') && ((e.a === a && e.b === b) || (e.a === b && e.b === a)) && e.t > t && knows(e, sid)) { t = e.t; st = e.type === 'war'; }
  return st;
}
function trueWar(a, b) { let st = false, t = -Infinity; for (const e of G.events) if ((e.type === 'war' || e.type === 'peace') && ((e.a === a && e.b === b) || (e.a === b && e.b === a)) && e.t > t) { t = e.t; st = e.type === 'war'; } return st; }
// News happens in the neighbourhood the captain can reach; the galaxy beyond is too far to matter.
const NEWS_HOPS = 6;
function borders(sids) {
  const out = [];
  for (const a of sids) {
    const oa = polOf(a).owner; if (!isPolity(oa)) continue;
    for (const e of links(a)) { const ob = polOf(e.to).owner; if (isPolity(ob) && ob !== oa && (ORG(oa).sp !== 'quiet' && ORG(ob).sp !== 'quiet' || R.chance(0.2))) out.push([a, e.to, oa, ob]); }
  }
  return out;
}
function makeEvent(t) {
  const near = region(G.sys, NEWS_HOPS), inhabited = near.filter(id => INHABITED.includes(polOf(id).status) && ORG(polOf(id).owner).sp !== 'quiet' && settlements(id).length);
  let type = R.wpick(Object.fromEntries(Object.entries(EVT).map(([k, v]) => [k, v.w])));
  const e = { id: 'e' + (G.evSeq++), type, t };
  if (type === 'war') {
    const bs = borders(near).filter(([, , a, b]) => { const A = ORG(a), B = ORG(b); return R.chance(0.35 + (A.moral === 'E' || B.moral === 'E' ? 0.4 : 0) + (A.law === 'C' || B.law === 'C' ? 0.15 : 0)); });
    if (!bs.length) return null;
    const [a, , A, B] = R.pick(bs);
    e.a = A; e.b = B; e.sys = a;
    if (trueWar(A, B)) { e.type = 'peace'; e.text = `Treaty signed at ${sysName(stub(a))}: ${orgName(A)} and ${orgName(B)} have ended their war.`; }
    else e.text = `Border incident at ${sysName(stub(a))}. ${orgName(A)} and ${orgName(B)} are at war.`;
    return e;
  }
  if (!inhabited.length) return null;
  let sid = R.pick(inhabited);
  if (type === 'gatewear') { const c = near.filter(id => polOf(id).status !== 'core' && links(id).some(l => !l.crawl)); if (!c.length) return null; sid = R.pick(c); }
  const s = SYS(sid); e.sys = sid;
  const L = R.pick(settlements(sid)) || null;
  Object.assign(e, { dur: EVT[type].dur, goods: EVT[type].goods || null });
  e.text = EVT[type].t.replace('%L', L ? L.sname : s.name).replace('%S', s.name).replace('%C', cap(orgName(s.clan || 'wake')));
  if (type === 'gatewear') for (const l of links(sid)) if (!l.crawl) G.wear[l.key] = Math.min(0.6, (G.wear[l.key] || 0) + R.range(0.08, 0.2));
  return e;
}
function pushEvent(t) { const e = makeEvent(t); if (e) G.events.push(e); return e; }

// ================= markets =================
function goodsAt(l) {
  const o = ORG(l.owner), lax = o.law === 'C' || o.moral === 'E' || l.stype === 'outpost';
  return GOODS.filter(g => !g.illegal || lax).map(g => g.id);
}
function econFactor(l, g) {
  const E = ECON[l.econ]; let f = 1;
  if (E.prod.includes(g)) f *= 0.62; else if (E.cons.includes(g)) f *= 1.45;
  if ((SP[l.sp].likes || []).includes(g)) f *= 1.25;
  if (g === 'artifact' && l.econ !== 'research') f *= 0.85;
  return f;
}
function eqStock(l, g) { const E = ECON[l.econ]; if (g === 'artifact') return 4; if (g === 'narc') return 25; return E.prod.includes(g) ? 260 : E.cons.includes(g) ? 40 : 110; }
function evtFactor(l, g) { let f = 1; for (const e of G.events) if (e.sys === l.sys && e.goods && e.goods[g] && evtActive(e)) f *= e.goods[g]; return f; }
function market(l) {
  let m = G.markets[l.id];
  if (!m) { m = { t: G.day, s: {} }; for (const g of goodsAt(l)) m.s[g] = Math.round(eqStock(l, g) * R.range(0.6, 1.3)); G.markets[l.id] = m; }
  const dt = G.day - m.t;
  if (dt > 0.05) { const k = 1 - Math.pow(0.92, dt); for (const g in m.s) m.s[g] += (eqStock(l, g) - m.s[g]) * k; m.t = G.day; }
  return m;
}
function priceOf(l, g, delta = 0) {
  const m = market(l), eq = eqStock(l, g), st = Math.max(1, (m.s[g] || 0) - delta);
  const p = GOOD[g].base * econFactor(l, g) * evtFactor(l, g) * clamp(Math.pow(eq / st, 0.3), 0.6, 2.3);
  return Math.max(1, Math.round(p));
}
const sellPrice = (l, g, delta = 0) => Math.max(1, Math.round(priceOf(l, g, -delta) * diff().sellRatio));
function rememberPrices(l) { const p = {}; for (const g of goodsAt(l)) p[g] = priceOf(l, g); G.seen[l.id] = { t: G.day, p }; }

// ================= jobs =================
function boardJobs(l) {
  const bucket = Math.floor(G.day / 5);
  const r = RNG(hashStr(l.id + '/' + bucket + '/' + U.seed));
  const jobs = [];
  const n = r.int(3, 5), reach = bfs(l.sys, 6, 400);
  const near = (min, max, pred) => [...reach].filter(([id, h]) => h >= min && h <= max && pred(SYS(id))).map(([id]) => SYS(id));
  for (let i = 0; i < n; i++) {
    const id = `${l.id}/${bucket}/${i}`;
    if (G.taken[id]) continue;
    const type = r.wpick({ deliver: 3, courier: 2.2, bounty: 1.4, mining: l.econ === 'industrial' || l.econ === 'refinery' || l.econ === 'hightech' ? 1.5 : 0.4, survey: 1, passenger: 1.2 });
    const j = { id, type, from: l.id, owner: l.owner };
    if (type === 'deliver' || type === 'courier' || type === 'passenger') {
      const cands = near(type === 'courier' ? 2 : 1, type === 'courier' ? 6 : 4, s => settlements(s.id).some(x => x.sp !== 'quiet'));
      if (!cands.length) continue;
      const ts = r.pick(cands), tl = r.pick(settlements(ts.id)), h = hops(l.sys, ts.id);
      j.to = tl.id; j.hops = h; j.lag = newsLag(l.sys, ts.id); j.days = lag(l.sys, ts.id);
      if (type === 'deliver') { j.good = r.pick(['mach', 'food', 'meds', 'textile', 'elec', 'metal', 'data']); j.qty = r.int(4, 25); j.pay = 140 * h + j.qty * GOOD[j.good].base * 0.25 + 150; j.deadline = G.day + j.days + h * 2.5 + 4; j.desc = `Haul ${j.qty} crates of sealed ${GOOD[j.good].name.toLowerCase()} to ${tl.sname} (${ts.name}).`; }
      if (type === 'courier') { j.pay = 300 + 170 * h + j.lag * 12; j.deadline = G.day + j.days + h * 1.8 + 3; j.desc = `Carry a sealed message to ${tl.sname} (${ts.name}). Waiting for the mail runs it would take ${Math.round(j.lag)} days; leave now and it gets there about ${Math.max(1, Math.round(j.lag - j.days))} days sooner.`; }
      if (type === 'passenger') { j.pax = r.int(1, 4); j.pay = 260 * j.pax * h + 200; j.deadline = G.day + j.days + h * 2.5 + 4; const who = r.pick(['pilgrims', 'refugees', 'surveyors', 'a touring choir', 'brood-auditors', 'honeymooners', 'a very quiet diplomat']); j.desc = `Transport ${j.pax} passenger${j.pax > 1 ? 's' : ''} (${who}) to ${tl.sname} (${ts.name}). Needs ${j.pax} free berth${j.pax > 1 ? 's' : ''}.`; }
    } else if (type === 'bounty') {
      const cands = near(0, 3, s => s.pirate > 0.2 && !(s.owner && ORG(s.owner).sp === 'quiet'));
      if (!cands.length) continue;
      const ts = r.pick(cands); j.sys = ts.id; j.count = r.int(2, 5); j.pay = 1200 + 650 * j.count; j.deadline = G.day + lag(l.sys, ts.id) + 12; j.target = raiderOrg(ts);
      j.desc = `Destroy a pack of ${j.count} raiders from ${orgName(j.target)} operating in ${ts.name}. They'll find you when you arrive.`;
    } else if (type === 'mining') {
      j.good = r.pick(['ore', 'ore', 'water', 'crystal', 'iso']); j.qty = j.good === 'iso' || j.good === 'crystal' ? r.int(3, 8) : r.int(10, 30);
      j.pay = Math.round(j.qty * GOOD[j.good].base * 1.9); j.deadline = G.day + 15; j.to = l.id;
      j.desc = `Deliver ${j.qty} units of ${GOOD[j.good].name.toLowerCase()} here. Mining it yourself is encouraged.`;
    } else if (type === 'survey') {
      const cands = near(1, 4, s => !(s.owner && ORG(s.owner).sp === 'quiet') && s.locs.filter(p => p.type === 'planet' && G.surveyed[p.id] == null).length >= 2);
      if (!cands.length) continue;
      const ts = r.pick(cands); j.sys = ts.id; j.need = Math.min(3, ts.locs.filter(p => p.type === 'planet' && G.surveyed[p.id] == null).length);
      j.pay = 700 + 420 * j.need + (ts.owner ? 0 : 500); j.deadline = G.day + lag(l.sys, ts.id) + 16; j.done = 0;
      j.desc = `Survey ${j.need} unscanned worlds in ${ts.name}${ts.owner ? '' : ' (unclaimed space)'}. Scan with C.`;
    }
    j.pay = Math.round(j.pay / 10) * 10;
    jobs.push(j);
  }
  const q = questJob(l, bucket, reach); if (q) jobs.push(q); // stellar.js
  return jobs;
}
// The raiders that work a system: its clan, a local pirate crew, or the Ashen Wake.
const raiderOrg = s => s.clan || s.orgs.find(id => ORG(id).kind === 'pirate') || 'wake';

// ================= new game state =================
function newGame(cfgOrSeed) {
  genUniverse(cfgOrSeed);
  const home = U.homes.human;
  G = {
    v: 2, gen: U.cfg, seed: U.cfg.seed, day: 0, sys: home, evSeq: 1, events: [], known: {}, markets: {}, seen: {}, visited: {}, surveyed: {}, looted: {}, scanned: {}, hints: {}, taken: {}, told: {}, wear: {}, mode: 'fly',
    jobs: [], route: [], rep: {}, grav: true, gates: [], hyper: null,
    codex: { human: 1 }, met: {}, etiqKnown: {}, log: [], expo: {}, stats: { kills: 0, jobs: 0, systems: 0, surveys: 0, earned: 0, news: 0 }, nextEvt: 1, lastFood: 0,
    p: {
      credits: 3000, hull: 'skiff', lv: { armor: 0, shield: 0, reactor: 0, engine: 0, sensor: 0 }, pods: 0, quarters: 0, weapons: ['pulse'], mods: [], wards: 0,
      mag: {}, magSize: 'light', msel: 'conv-u', cargo: { food: 12 }, crew: [], hands: 1, craft: 0, gatekits: [], morale: 70, armor: null, shield: null, energy: 100, x: 0, y: 0, vx: 0, vy: 0, a: 0, lastDock: null
    }
  };
  rebuildLinks([]);
  // history of news already in flight across the network
  for (let t = -70; t < 0; t += R.range(1.5, 3.5)) pushEvent(t);
  // Start somewhere the crew can step aboard: a dockable settlement whose interior the starting
  // hull's environment tolerance can take, a station if there is one.
  const env = HULL[G.p.hull].env, board = l => l.settle && l.dock && l.hazard <= env, setl = settlements(home);
  const st = setl.find(l => board(l) && l.stype === 'station') || setl.find(board) || SYS(home).locs.find(l => l.settle && l.stype === 'station') || setl[0];
  G.p.lastDock = st.id;
  learnNews(home);
  G.visited[home] = 0; G.stats.systems = 1;
  return st;
}
