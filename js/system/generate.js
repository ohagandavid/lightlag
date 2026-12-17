'use strict';
// The in-system map generator: one system, from its star to its gates.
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
// Organisations that exist only inside one system: its special settlements' keepers, and its locals.
ORG_SOURCES.unshift(
  id => { if (!(id.startsWith('g:') && /:(rime|well|elders|hermits)$/.test(id))) return false; SYS(id.slice(2).split(':')[0]); return true; },
  id => { if (!id.startsWith('l:')) return false; SYS(id.split(':')[1]); return true; });
// Systems within maxH jumps of the captain (or the start), nearest first.
const nearSystems = (maxH = 8, capN = 300, from = G ? G.sys : U.start) => region(from, maxH, capN).map(SYS);
