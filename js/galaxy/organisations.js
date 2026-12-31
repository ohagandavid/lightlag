'use strict';
// The galaxy creator: empires, alliances, and the smaller organisations of each region.
function regOrg(o) { if (!U.orgs[o.id]) U.orgs[o.id] = o; return U.orgs[o.id]; }
// How to regenerate whatever created an organisation, from its id: each takes the id and says
// whether it was its kind. The in-system map generator puts its own first (system/generate.js),
// for the organisations that exist only inside one system.
const ORG_SOURCES = [
  id => { if (!id.startsWith('g:')) return false; politics(stub(id.slice(2).split(':')[0])); return true; },
  id => { if (id[0] !== 'E') return false; const [x, y, z] = id.slice(1).split(',').map(Number); empCell(x, y, z); return true; },
  id => { if (id[0] !== 'A') return false; const [x, y, z] = id.slice(1).split(',').map(Number); allyCell(x, y, z); return true; },
  id => { if (id[0] !== 'R') return false; const [x, y, z] = id.slice(1).split(':')[0].split(',').map(Number); rgnCell(x, y, z); return true; }
];
// Resolves any organisation id, regenerating whatever created it if needed.
function ORG(id) {
  if (U.orgs[id]) return U.orgs[id];
  try { ORG_SOURCES.some(source => source(id)); } catch (e) { }
  return U.orgs[id] || { id, name: 'Unknown', kind: 'company', sp: 'free', law: 'N', moral: 'N', size: 'local', color: '#9aa3b5' };
}
const orgName = id => ORG(id).name, orgColor = id => ORG(id).color;
const isPolity = id => !!id && ['empire', 'govt'].includes(ORG(id).kind);
function rollAlign(r, lawMul = 1, evilMul = 1) {
  const L = U.lawless;
  return { law: r.wpick({ L: 1.2 / L * lawMul, N: 1, C: 0.6 * L / lawMul }), moral: r.wpick({ G: 1, N: 1.3, E: 0.42 * L * evilMul }) };
}
const orgColorFor = (r, sp) => sp && SP[sp].color ? SP[sp].color : hslHex(r.int(0, 359), r.int(40, 75), r.int(55, 70));
// A civilisation of the people sp, with its capital at cap: named for the capital's system, and
// sized for o.n systems. o.names, when given, holds the names already taken.
function makeEmpire(id, cap, reach, sp, r, o = {}) {
  const al = rollAlign(r), tag = sysName(cap), tpl = r.pick(EMPNAMES[al.moral]);
  let name = tpl.replace('%S', tag).replace('%N', peopleAdj(sp));
  if (o.names) { while (o.names.has(name)) name = `${r.pick(ADJ)} ${name}`; o.names.add(name); }
  return regOrg({
    id, kind: 'empire', name, sp, ...al, reach, n: o.n, x: cap.x, y: cap.y, z: cap.z, cap: cap.id, age: clamp(U.gal.A.civAge + r.range(-0.2, 0.3), 0, 1),
    color: o.color || orgColorFor(r, null), size: 'empire', pinned: !!o.color, desc: `An interstellar ${alignName(al).toLowerCase()} power of the ${SP[sp].name}.`
  });
}
const EMPC = 60, ALC = 20, RGC = 40; // cell sizes (ly) for empire, alliance, and regional-organisation seeds
function empCell(ix, iy, iz) {
  const key = ix + ',' + iy + ',' + iz; if (U.emp.has(key)) return U.emp.get(key);
  U.emp.set(key, null);
  const r = RNG(hash32(U.seed, 'e', key)), x = (ix + r.f()) * EMPC, y = (iy + r.f()) * EMPC, z = (iz + r.f()) * EMPC;
  const rg = gatedDensity(posInfo(x, y, z).rho); let E = null;
  if (rg > 3e-5 && r.chance(U.empP)) {
    const count = Math.round(Math.exp(r.range(Math.log(15), Math.log(500)))), reach = Math.min(EMPC, Math.cbrt(3 * count / (4 * Math.PI * rg)));
    const cap = nearestNode(x, y, z, 2, n => !n.rogue && !(homeOf(n.id) || {}).lost);
    if (cap && reach > 6 && !U.pinned.some(P => dist3(P, cap) < P.reach + 4)) E = makeEmpire('E' + key, cap, reach, founderFor(cap, r), r, { n: count });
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
    if (hub) A = regOrg({ id: 'A' + key, kind: 'alliance', name: r.pick(['%S Accord', '%S Mutual Pact', 'Cooperative of %S', '%S Concordance']).replace('%S', sysName(hub)), x: hub.x, y: hub.y, z: hub.z, reach, sp: null, ...rollAlign(r, 1.3, 0.5), color: hslHex(r.int(0, 359), 50, 65), size: 'cluster', desc: 'Neighbouring system governments that share patrols, tariffs, and news.' });
  }
  U.ally.set(key, A); return A;
}
function allianceOf(a) {
  let best = null, bd = Infinity;
  const ix = Math.floor(a.x / ALC), iy = Math.floor(a.y / ALC), iz = Math.floor(a.z / ALC);
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const A = allyCell(ix + dx, iy + dy, iz + dz); if (A) { const d = dist3(a, A); if (d < A.reach && d < bd) { bd = d; best = A; } } }
  return best;
}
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
// The raiders that work a system: its clan, a local pirate crew, or the Ashen Wake.
const raiderOrg = s => s.clan || s.orgs.find(id => ORG(id).kind === 'pirate') || 'wake';
