'use strict';
// The galaxy creator: the giant cylinder in the dark, and the links captains add by setting
// down gates.
// It hangs 22 to 32 ly from the start in a pocket of empty space DEEP_GAP ly across: no gated
// system lies that close (the generator leaves the pocket dark). Its ten gates reach the ten
// nearest systems beyond, at least one of them within six jumps of the start. No capital,
// den or start system is ever swallowed by the dark.
const DEEP_GAP = 12;
function nodesNear(p, R) {
  const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), cz = Math.floor(p.z / CELL), out = [];
  for (let ring = 0; ring <= Math.ceil(R / CELL); ring++) forShell(cx, cy, cz, ring, b => { const d = dist3(p, b); if (d <= R) out.push([d, b]); });
  return out.sort((a, b) => a[0] - b[0]);
}
function placeDeep(r) {
  U.deep = {}; U.deepId = null; U.void = null;
  regOrg({ id: 'escort', kind: 'lone', name: 'Your hangar', law: 'N', moral: 'N', sp: 'human', color: '#ffffff', size: 'lone', desc: 'Escort craft from your own hangar.' });
  const s0 = stub(U.start), keep = new Set([U.start, ...Object.values(U.homes), ORG('wake').home].filter(Boolean)), near = bfs(U.start, 5, 1500);
  for (let t = 0; t < 200; t++) {
    const d = r.range(22, 32), ang = r.range(0, TAU), p = { x: s0.x + Math.cos(ang) * d, y: s0.y + Math.sin(ang) * d, z: s0.z + r.range(-1.5, 1.5) };
    const inside = nodesNear(p, DEEP_GAP).map(x => x[1]);
    if (inside.some(n => keep.has(n.id))) continue;
    const beyond = nodesNear(p, DEEP_GAP + 26).filter(x => x[0] >= DEEP_GAP && !x[1].rogue).slice(0, 10).map(x => x[1]);
    if (beyond.length < 10 || !beyond.some(b => near.has(b.id))) continue;
    // carve the dark: those systems were never there
    U.void = { x: p.x, y: p.y, z: p.z, R: DEEP_GAP };
    for (const n of inside) n.voided = true;
    for (const c of U.cells.values()) for (const n of c) { for (const k of ['nn', 'links', 'glinks', 'rlinks', 'nsKeep', 'sn', 'isH', 'hubId', 'mem', 'anch', 'lay']) delete n[k]; }
    U.bfsC.clear(); U.lagC.clear(); U.newsC = null; U.sys.clear();
    const id = 'deep.0', name = genName(r) + ' Deep';
    const a = { id, deep: true, x: p.x, y: p.y, z: p.z, cell: null, rogue: false, cls: 1, cap: DEEP_GAP + 26, k: 10, seed: r.int(1, 2e9), star: null, name, cylName: `${genName(r)} Cylinder`, halfAng: r.range(0, TAU), ten: beyond.map(b => b.id) };
    const gov = regOrg({ id: 'g:' + id, kind: 'govt', name: `The ${name} Commonwealth`, sp: 'human', law: 'L', moral: 'G', home: id, size: 'local', color: '#9fe6c8', desc: `The people of the giant O'Neill cylinder in the dark at ${name}, far from any star.` });
    a.pol = { status: 'settled', owner: gov.id, govs: [gov.id], ally: null, civAge: 0.6 };
    U.deep[id] = a; U.deepId = id;
    return a;
  }
  return null;
}
const deepNode = () => U.deepId ? U.deep[U.deepId] : null;
// Extra gate links: the cylinder's ten, and gates captains have set down (G.gates entries:
// { a, b, ring, half, at: { sysId: [x, y] }, built }).
function rebuildLinks(gates) {
  const xl = new Map(), add = (a, b, ring, o = {}) => {
    const A = stub(a), B = stub(b);
    for (const [p, q] of [[A, B], [B, A]]) { if (!xl.has(p.id)) xl.set(p.id, []); xl.get(p.id).push(Object.assign(mkLink(p, q, ring), { ring, extra: true }, o)); }
  };
  const d = deepNode(); if (d) for (const b of d.ten) add(d.id, b, 1);
  for (const g of gates || []) add(g.a, g.b, g.ring, { half: !!g.half, at: g.at, built: g.built });
  const touched = new Set([...(U.xl ? U.xl.keys() : []), ...xl.keys()]);
  U.xl = xl;
  U.bfsC.clear(); U.lagC.clear(); U.newsC = null;
  for (const id of touched) if (!G || id !== G.sys) U.sys.delete(id);
  if (typeof MAP !== 'undefined') MAP.cache = null;
}
const deepHalfDone = a => ((U.xl && U.xl.get(a.id)) || []).some(e => e.half);
