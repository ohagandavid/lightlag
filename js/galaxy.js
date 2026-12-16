'use strict';
// ================= Galaxy model and gate network =================
// A galaxy can hold up to trillions of stars, so nothing is generated up front.
// Space is cut into cubic cells; each cell's gated systems, their gate links and
// everything built on them are generated on demand, deterministically from the
// settings, and cached. Positions are in light-years, with the galaxy centred on
// the origin and its disc in the x-y plane. The player flies in 2D inside a
// system, but the systems themselves sit in this 3D galaxy.
let U = null; // generated universe: settings and caches
let G = null; // dynamic game state (saved)
const CELL = 10, LINK_MAX = 25, RING = 3; // ly. Gate links never exceed LINK_MAX; RING * CELL >= LINK_MAX.
const RHO_SAT = 0.006;  // gated systems per ly³ never exceed this: where gravity wells crowd, gates thin out
const AU = 1000;        // in-system units per astronomical unit
const LAG_MAX = 60;     // days of lightlag computed exactly over the gate graph; farther, news goes by hyperlight
const EMPC = 60, ALC = 20, RGC = 40; // cell sizes (ly) for empire, alliance, and regional-organisation seeds

function hash32() {
  let h = 2166136261;
  for (let k = 0; k < arguments.length; k++) { const s = String(arguments[k]); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 47; h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return h >>> 0;
}
const gauss = r => Math.sqrt(-2 * Math.log(1 - r.f())) * Math.cos(TAU * r.f());
function poisson(r, lam) {
  if (lam <= 0) return 0;
  if (lam > 40) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss(r)));
  const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= r.f(); } while (p > L); return k - 1;
}
const dist3 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz); };
function hslHex(h, s, l) {
  s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
}
function fmtBig(n) {
  const u = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
  for (const [v, w] of u) if (n >= v) { const x = n / v; return `${x >= 100 ? Math.round(x) : x >= 10 ? x.toFixed(0) : +x.toFixed(1)} ${w}`; }
  return String(Math.round(n));
}

// ---------- the galaxy's shape ----------
// The density is a sum of components (disc, bulge, bar, star-forming knots, halo),
// each normalised to integrate to 1 in units of the galaxy radius R.
function makeGalaxy(cfg) {
  const T = GALTYPE[cfg.type] || GALTYPE.spiral, A = GALAGE[cfg.age] || GALAGE.mature, r = RNG(hash32('galaxy', cfg.seed, cfg.type));
  const R = 50000 * Math.cbrt(cfg.stars / 2e11) * T.size, hz = Math.max(0.018, 6 / R);
  const g = { cfg, T, A, R, N: cfg.stars, comps: [], arm: null, armNorm: 1 };
  const add = c => (g.comps.push(c), c);
  const disk = (w, hr, k) => add({ k: 'disk', w, hr, hz: hz * k, nrm: 1 / (4 * Math.PI * hr * hr * hz * k) });
  const plum = (w, a, q1 = 1, q2 = 1, role = 'bulge') => add({ k: 'plum', w, a, q1, q2, role, nrm: 3 / (4 * Math.PI * a ** 3 * q1 * q2) });
  const gau = (w, x, y, z, sx, sy, sz, rot, sf) => add({ k: 'gau', w, x, y, z, sx, sy, sz, c: Math.cos(rot), s: Math.sin(rot), sf, nrm: 1 / (Math.pow(TAU, 1.5) * sx * sy * sz) });
  switch (cfg.type) {
    case 'barred': {
      const rot = r.range(0, TAU), bl = r.range(0.16, 0.26);
      disk(0.7, 0.28, 1); plum(0.12, 0.06); gau(0.15, 0, 0, 0, bl * 0.55, 0.05, 0.035, rot, false);
      g.arm = { m: 2, pitch: r.range(0.2, 0.3), ph: rot, r0: bl, w: 0.05 }; break;
    }
    case 'elliptical': plum(0.97, r.range(0.16, 0.24), r.range(0.65, 0.95), r.range(0.45, 0.8)); break;
    case 'lenticular': disk(0.55, 0.24, 2.2); plum(0.42, 0.1, 1, 0.8); break;
    case 'irregular': {
      disk(0.34, 0.33, 3); const n = r.int(5, 9);
      for (let i = 0; i < n; i++) { const a = r.range(0, TAU), d = r.range(0, 0.55); gau(0.63 / n, Math.cos(a) * d, Math.sin(a) * d, r.range(-0.06, 0.06), r.range(0.05, 0.16), r.range(0.05, 0.16), r.range(0.03, 0.08), r.range(0, TAU), true); }
      break;
    }
    default: disk(0.8, 0.28, 1); plum(0.15, 0.07); g.arm = { m: r.int(2, 4), pitch: r.range(0.2, 0.36), ph: r.range(0, TAU), r0: 0.06, w: 0.045 };
  }
  plum(0.03, 0.45, 1, 1, 'halo');
  if (g.arm) { const q = RNG(7); let m = 0; for (let i = 0; i < 3000; i++) { const p = sampleComp(g.comps[0], q); m += 0.25 + 3 * armF(g, p[0], p[1]); } g.armNorm = m / 3000; }
  g.nc = clamp(R * 0.05, 25, 400); // nebula cell size
  return g;
}
function armF(g, x, y) {
  const A = g.arm; if (!A) return 0;
  const rc = Math.hypot(x, y); if (rc < A.r0 * 0.8) return 0;
  const th = Math.atan2(y, x), wind = Math.log(rc / A.r0) / Math.tan(A.pitch);
  let best = 0;
  for (let i = 0; i < A.m; i++) { const d = angNorm(th - (A.ph + i * TAU / A.m + wind)), v = Math.exp(-(((d * rc) / A.w) ** 2)); if (v > best) best = v; }
  return best * Math.min(1, (rc - A.r0 * 0.8) / (A.r0 * 0.5 + 0.02));
}
function compAt(g, x, y, z) {
  const o = { tot: 0, disk: 0, bulge: 0, halo: 0, sf: 0, arm: 0 };
  for (const c of g.comps) {
    let v;
    if (c.k === 'disk') {
      const ch = Math.cosh(Math.min(Math.abs(z / c.hz), 30)); v = c.nrm * Math.exp(-Math.hypot(x, y) / c.hr) / (ch * ch);
      if (g.arm) { o.arm = armF(g, x, y); v *= (0.25 + 3 * o.arm) / g.armNorm; }
      o.disk += c.w * v;
    } else if (c.k === 'plum') { v = c.nrm * Math.pow(1 + (x / c.a) ** 2 + (y / (c.a * c.q1)) ** 2 + (z / (c.a * c.q2)) ** 2, -2.5); o[c.role] += c.w * v; }
    else {
      const dx = x - c.x, dy = y - c.y, X = dx * c.c + dy * c.s, Y = -dx * c.s + dy * c.c, Z = z - c.z;
      v = c.nrm * Math.exp(-0.5 * ((X / c.sx) ** 2 + (Y / c.sy) ** 2 + (Z / c.sz) ** 2));
      if (c.sf) o.sf += c.w * v; else o.bulge += c.w * v;
    }
    o.tot += c.w * v;
  }
  return o;
}
// Draws one point (in units of R) from a component's distribution.
function sampleComp(c, r) {
  if (c.k === 'disk') { const rad = -c.hr * Math.log(Math.max(1e-12, r.f() * r.f())), a = r.range(0, TAU), z = c.hz * Math.atanh(clamp(2 * r.f() - 1, -0.999999, 0.999999)); return [Math.cos(a) * rad, Math.sin(a) * rad, z]; }
  if (c.k === 'plum') {
    const rad = Math.min(3, c.a / Math.sqrt(Math.pow(Math.max(1e-9, r.f()), -2 / 3) - 1)), u = 2 * r.f() - 1, p = r.range(0, TAU), s = Math.sqrt(1 - u * u);
    return [Math.cos(p) * s * rad, Math.sin(p) * s * rad * c.q1, u * rad * c.q2];
  }
  const X = gauss(r) * c.sx, Y = gauss(r) * c.sy;
  return [c.x + X * c.c - Y * c.s, c.y + X * c.s + Y * c.c, c.z + gauss(r) * c.sz];
}
// Points for drawing the galaxy, coloured by stellar population. Positions in ly.
function sampleGalaxy(g, n, r) {
  const out = [], tw = g.comps.reduce((a, c) => a + c.w, 0);
  let guard = 0;
  while (out.length < n && guard++ < n * 20) {
    let x = r.f() * tw, c = g.comps[0]; for (const k of g.comps) { x -= k.w; if (x <= 0) { c = k; break; } }
    let p = sampleComp(c, r), col, b = r.range(0.35, 1);
    if (c.k === 'disk') {
      // arms: resample within the disc so it keeps its full share of the stars
      let af = g.arm ? armF(g, p[0], p[1]) : 0, tries = 0;
      while (g.arm && !r.chance((0.25 + 3 * af) / 3.25) && tries++ < 40) { p = sampleComp(c, r); af = armF(g, p[0], p[1]); }
      col = af > 0.45 || (g.A.young > 0.3 && r.chance(0.4)) ? '#a9c4ff' : '#ffe6bd';
    } else if (c.k === 'gau') col = c.sf ? (r.chance(0.6) ? '#9fbcff' : '#ffb0c8') : '#ffc888';
    else if (c.role === 'halo') { col = '#c89080'; b *= 0.6; }
    else col = r.chance(0.7) ? '#ffc070' : '#ffe0a8';
    out.push({ x: p[0] * g.R, y: p[1] * g.R, z: p[2] * g.R, c: col, b });
  }
  return out;
}

// ---------- local conditions ----------
function nebCell(ix, iy, iz) {
  const key = ix + ',' + iy + ',' + iz; if (U.neb.has(key)) return U.neb.get(key);
  const g = U.gal, nc = g.nc, r = RNG(hash32(U.seed, 'n', key));
  const x = (ix + r.f()) * nc, y = (iy + r.f()) * nc, z = (iz + r.f()) * nc;
  const c = compAt(g, x / g.R, y / g.R, z / g.R), rho = g.N / g.R ** 3 * c.tot, sf = (c.sf + c.disk * c.arm) / (c.tot || 1e-30);
  const p = rho < 2e-5 ? 0 : Math.min(0.55, g.T.neb * (0.04 + 0.5 * sf) * (0.5 + g.A.young * 3));
  let n = null;
  if (r.chance(p)) n = { x, y, z, r: nc * r.range(0.15, 0.42), boost: r.range(3, 20), hue: r.pick([350, 5, 330, 210, 195, 280]), n: genName(r) + ' Nebula' };
  U.neb.set(key, n); return n;
}
function nebAt(x, y, z) {
  const nc = U.gal.nc, ix = Math.floor(x / nc), iy = Math.floor(y / nc), iz = Math.floor(z / nc);
  let best = null, bf = 1;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
    const n = nebCell(ix + dx, iy + dy, iz + dz); if (!n) continue;
    const d = Math.hypot(x - n.x, y - n.y, z - n.z);
    if (d < n.r) { const f = 1 + (n.boost - 1) * (1 - (d / n.r) ** 2); if (f > bf) { bf = f; best = n; } }
  }
  return best ? { n: best, boost: bf, f01: (bf - 1) / (best.boost - 1) } : null;
}
// Stellar density (stars per ly³), share of young stars and metallicity at a point.
function posInfo(x, y, z) {
  const g = U.gal, R = g.R, c = compAt(g, x / R, y / R, z / R), neb = nebAt(x, y, z), tot = c.tot || 1e-30;
  const sfShare = (c.sf + c.disk * c.arm * 0.8) / tot, diskShare = (c.disk + c.sf) / tot, halo = c.halo / tot, bulge = c.bulge / tot;
  const young = clamp(g.A.young * diskShare + g.T.sf * 0.5 * sfShare + (neb ? 0.5 * neb.f01 : 0), 0, 0.92);
  const grad = g.cfg.type === 'elliptical' ? 0.25 - 0.5 * Math.hypot(x, y, z) / R : 0.2 - 0.6 * Math.hypot(x, y) / R;
  return { rho: g.N / (R * R * R) * c.tot * (neb ? neb.boost : 1), young, feh: g.A.feh + grad + 0.1 * bulge - 0.9 * halo + (neb ? 0.05 : 0), neb, halo };
}
const gatedDensity = rho => U.gateFrac * rho / (1 + rho / RHO_SAT);
const gateClass = rho => rho < 0.012 ? 1 : rho < 0.07 ? 2 : 3;
// Estimated number of gated systems in the whole galaxy: the integral of gatedDensity over
// the galaxy, by importance sampling from the stars' own distribution (arms ignored in the
// sampling proposal, so the estimate is a little rough but cheap and deterministic).
function gatedTotal() {
  if (U.gatedEst) return U.gatedEst;
  const g = U.gal, gu = Object.assign({}, g, { arm: null }), tw = g.comps.reduce((a, c) => a + c.w, 0), r = RNG(hash32(U.seed, 'gated-total'));
  const M = 4000, lyCube = g.R ** 3; let sum = 0;
  for (let i = 0; i < M; i++) {
    let x = r.f() * tw, c = g.comps[0]; for (const k of g.comps) { x -= k.w; if (x <= 0) { c = k; break; } }
    const p = sampleComp(c, r), q = compAt(gu, p[0], p[1], p[2]).tot / tw;
    if (!(q > 0)) continue;
    const rho = g.N / lyCube * compAt(g, p[0], p[1], p[2]).tot; // stars per ly³ at that point
    sum += gatedDensity(rho) / q;
  }
  return (U.gatedEst = lyCube * sum / M);
}

// ---------- cells of gated systems ----------
// Each cell holds a Poisson number of gated systems drawn from the local density,
// plus (rarely) gated rogue planets. Ids are "cx.cy.cz.i".
function cellNodes(cx, cy, cz) {
  const key = cx + '.' + cy + '.' + cz; let c = U.cells.get(key); if (c) return c;
  const rho = posInfo((cx + 0.5) * CELL, (cy + 0.5) * CELL, (cz + 0.5) * CELL).rho, gd = gatedDensity(rho), V = CELL ** 3;
  const r = RNG(hash32(U.seed, 'c', key)), n = Math.min(40, poisson(r, gd * V)), nr = poisson(r, gd * U.rogueFrac * V), cls = gateClass(rho);
  const lcap = clamp(2.4 * Math.pow(Math.max(gd, 1e-9), -1 / 3), 6, LINK_MAX); // links stay short where systems crowd
  c = [];
  for (let i = 0; i < n + nr; i++) {
    const rogue = i >= n;
    c.push({ id: key + '.' + i, cell: [cx, cy, cz], x: (cx + r.f()) * CELL, y: (cy + r.f()) * CELL, z: (cz + r.f()) * CELL, rogue, rho, cls: rogue ? Math.min(cls, 2) : cls, seed: r.int(1, 2e9), cap: lcap, sp: Math.pow(Math.max(gd, 1e-9), -1 / 3),
      k: rogue ? (r.chance(0.07) ? r.int(4, 6) : r.int(1, 2)) : cls === 3 ? r.int(5, 6) : cls === 2 ? 4 : r.chance(0.3) ? 2 : 3 });
  }
  if (U.void) for (const n of c) if (dist3(n, U.void) < U.void.R) n.voided = true; // the dark round the deep cylinder (capital.js)
  if (U.cells.size > 60000) U.cells.clear(); // stubs keep their own data; cells regenerate identically
  U.cells.set(key, c); return c;
}
function stub(id) {
  if (id[0] === 'd') { const n = U.deep && U.deep[id]; if (!n) throw new Error('no such system ' + id); return n; }
  const p = id.split('.'), c = cellNodes(+p[0], +p[1], +p[2]), n = c[+p[3]];
  if (!n) throw new Error('no such system ' + id);
  return n;
}
const SHELLS = Array.from({ length: 7 }, (_, ring) => { const o = []; for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) for (let dz = -ring; dz <= ring; dz++) if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) === ring) o.push(dx, dy, dz); return o; });
function forShell(cx, cy, cz, ring, fn) {
  const o = SHELLS[ring];
  for (let i = 0; i < o.length; i += 3) { const c = cellNodes(cx + o[i], cy + o[i + 1], cz + o[i + 2]); for (let j = 0; j < c.length; j++) if (!c[j].voided) fn(c[j]); }
}
// ---------- multiple-star groups ----------
// Every gate is one end of exactly one link, standing in one system. Where systems crowd
// (heavy clusters, the core), neighbouring stars are bound into multiple-star groups that
// share one big map: the group gathers round a host star (its hub), keeps one gate for each
// neighbouring group, and stands that gate beside the member star facing the far group.
// Ships crawl between a group's stars on their own engines (crawl links). Thin regions: every
// system is its own group.
const SHARE = { 2: 0.7, 3: 0.9 }; // sharing reach, in units of the local spacing of gated systems
const shareR = a => a.rogue || a.deep || !SHARE[a.cls] ? 0 : SHARE[a.cls] * a.sp;
function shareNbrs(a) {
  if (a.sn) return a.sn;
  const R = shareR(a), out = [];
  if (R > 0) for (let ring = 0, maxR = Math.ceil(R / CELL); ring <= maxR; ring++) forShell(a.cell[0], a.cell[1], a.cell[2], ring, b => {
    if (b.id !== a.id && !b.rogue && dist3(a, b) < Math.min(R, shareR(b))) out.push(b);
  });
  return (a.sn = out);
}
// Hubs: a system is a hub unless a neighbour that ranks before it is one (a deterministic
// maximal independent set, so every non-hub has a hub within reach and hubs never share).
const ranksBefore = (b, a) => b.seed < a.seed || (b.seed === a.seed && b.id < a.id);
function isHub(a) {
  if (a.isH === undefined) a.isH = !shareNbrs(a).some(b => ranksBefore(b, a) && isHub(b));
  return a.isH;
}
function hubOf(a) {
  if (a.hubId) return a.hubId;
  if (isHub(a)) return (a.hubId = a.id);
  let best = null, bd = Infinity;
  for (const b of shareNbrs(a)) if (isHub(b)) { const d = dist3(a, b); if (d < bd) { bd = d; best = b; } }
  return (a.hubId = best.id);
}
// The systems a hub's gates serve, the hub first.
function members(h) {
  if (h.mem) return h.mem;
  return (h.mem = [h.id, ...shareNbrs(h).filter(b => !isHub(b) && hubOf(b) === h.id).sort((p, q) => dist3(h, p) - dist3(h, q)).map(b => b.id)]);
}
const groupOf = id => members(stub(hubOf(stub(id))));
// Hubs of shared groups reach farther: their neighbours are whole groups, sparser than systems.
const reach = a => Math.min(LINK_MAX, a.cap * (SHARE[a.cls] && !a.rogue ? 1.3 : 1));
// k nearest hubs within this node's reach.
function knn(a) {
  if (a.nn) return a.nn;
  const [cx, cy, cz] = a.cell, found = [], cap = reach(a), maxR = Math.ceil(cap / CELL);
  for (let ring = 0; ring <= maxR; ring++) {
    forShell(cx, cy, cz, ring, b => { if (b.id !== a.id && !b.rogue && isHub(b)) { const d = dist3(a, b); if (d <= cap) found.push([d, b]); } });
    if (ring >= 1) { found.sort((p, q) => p[0] - q[0]); if (found.length >= a.k && found[a.k - 1][0] <= ring * CELL) break; }
  }
  found.sort((p, q) => p[0] - q[0]);
  return (a.nn = found.slice(0, a.k).map(f => f[1]));
}
// Gate pairs between hubs (and rogue planets): a and b pair when they are within both
// nodes' reach and either is among the other's k nearest. Rogue planets only pair with their
// own nearest few, so they stay leaves (or, rarely, small hubs). The rule is symmetric.
function gateLinks(a) {
  if (a.glinks) return a.glinks;
  // A neutron star lost its gates in the supernova; the one or two set down since are its
  // nearest links. Its neighbours keep a link to it only if it is one of those (or it is the
  // only link they have).
  const raw = rawGateLinks(a), keep = b => !gatePoor(b) || keptIds(b).has(a.id);
  let out = raw.filter(e => keep(stub(e.to)));
  if (gatePoor(a)) { const k = keptIds(a); out = out.filter(e => k.has(e.to)); }
  return (a.glinks = out);
}
// Lone neutron stars (not in a multiple-star group) keep only one or two gate links.
const gatePoor = a => !a.rogue && !a.deep && starOf(a) && starOf(a).cls === 'NS' && isHub(a) && members(a).length === 1;
function keptIds(a) {
  if (a.nsKeep) return a.nsKeep;
  const raw = rawGateLinks(a), n = RNG(hash32(a.seed, 'nsgates')).chance(0.6) ? 1 : 2;
  return (a.nsKeep = new Set(raw.filter((e, i) => i < n || rawGateLinks(stub(e.to)).length === 1).map(e => e.to)));
}
function rawGateLinks(a) {
  if (a.rlinks) return a.rlinks;
  if (a.deep || !isHub(a)) return (a.rlinks = []);
  const set = new Map(), cap = reach(a);
  for (const b of knn(a)) if (dist3(a, b) <= reach(b)) set.set(b.id, b);
  if (!a.rogue) for (let ring = 0, maxR = Math.ceil(cap / CELL); ring <= maxR; ring++) forShell(a.cell[0], a.cell[1], a.cell[2], ring, b => {
    if (b.id === a.id || set.has(b.id) || (!b.rogue && !isHub(b))) return;
    const d = dist3(a, b);
    if (d <= cap && d <= reach(b) && knn(b).some(x => x.id === a.id)) set.set(b.id, b);
  });
  return (a.rlinks = [...set.values()].map(b => mkLink(a, b, Math.max(a.cls, b.cls))).sort((p, q) => p.ly - q.ly));
}
// The member of hub h's group whose star faces the far group: the group's gate to it stands there.
// Gates crowd toward the host star: a member gets one only when it lies well toward the far group.
function anchorOf(h, far) {
  const m = h.anch || (h.anch = new Map()); let id = m.get(far); if (id) return id;
  const f = stub(far); let bd = Infinity;
  for (const x of members(h)) { const b = stub(x), d = (dist3(b, f) + dist3(b, h)) * (starOf(b) && starOf(b).cls === 'NS' ? 3 : 1); if (d < bd) { bd = d; id = x; } } // gates were moved away from a neutron star
  m.set(far, id); return id;
}
// Where a group's stars lie in its shared map, in-system units from the hub's star: toward
// their true direction, some 30 to 40 AU out, at least CRAWL_GAP apart. The gap keeps every
// star's gates (16 AU out at most) on its own side of the midpoint, where a crawl changes system.
const CRAWL_GAP = 36 * AU, CRAWL_AU_DAY = 7; // AU a ship crawls in a game day, near enough
function groupLayout(h) {
  if (h.lay) return h.lay;
  const lay = new Map([[h.id, { x: 0, y: 0 }]]);
  for (const id of members(h).slice(1)) {
    const b = stub(id), R = Math.max(36, 22.5 + 3 * dist3(h, b)) * AU; let ang = Math.atan2(b.y - h.y, b.x - h.x), p;
    for (let k = 0; k < 40; k++) { p = { x: Math.cos(ang) * R, y: Math.sin(ang) * R }; if ([...lay.values()].every(q => hyp(q.x - p.x, q.y - p.y) >= CRAWL_GAP)) break; ang += 0.29; }
    lay.set(id, p);
  }
  return (h.lay = lay);
}
// The vector from star a to star b of the same group, in a's map.
function starOffset(a, b) { const L = groupLayout(stub(hubOf(stub(a)))), p = L.get(a), q = L.get(b); return { x: q.x - p.x, y: q.y - p.y }; }
const crawlDays = (a, b) => { const o = starOffset(a, b); return 1 + Math.round(hyp(o.x, o.y) / AU / CRAWL_AU_DAY); };
// Town and country: in a multiple-star group, a star with a gate of its own is a town, and a star
// a crawl from any gate is countryside. Null for a lone system.
const townOf = a => a.deep || a.rogue || members(stub(hubOf(a))).length < 2 ? null : nodeLinks(a).some(e => !e.crawl) ? 'town' : 'country';
// System-to-system links: through each gate standing at this star to the one star its far gate
// stands beside, and crawls to the other stars of the group.
function nodeLinks(a) {
  if (a.links) return a.links;
  if (a.deep) return (a.links = []);
  const h = stub(hubOf(a)), out = [];
  for (const id of members(h)) if (id !== a.id) { const L = mkLink(a, stub(id), h.cls); L.days = crawlDays(a.id, id); L.local = L.crawl = true; L.hub = h.id; out.push(L); }
  for (const e of gateLinks(h)) if (anchorOf(h, e.to) === a.id) out.push(Object.assign(mkLink(a, stub(anchorOf(stub(e.to), h.id)), e.cls, e.ring), { hub: h.id, far: e.to }));
  return (a.links = out.sort((p, q) => p.ly - q.ly));
}
// Links the gate graph gains beyond the generated ones: the deep-space cylinder's own gates,
// and gates captains have set down (G.gates). U.xl maps a system id to its extra links.
function links(id) {
  const L = nodeLinks(stub(id)), x = U.xl && U.xl.get(id);
  return x ? L.concat(x) : L;
}
// ring: the size of gate a ship must pass, the smaller of the two systems' rings.
function mkLink(a, b, cls, ring = Math.min(a.cls, b.cls)) {
  const ly = dist3(a, b);
  return { to: b.id, ly, cls, ring, days: Math.round(2 + ly * (cls === 3 ? 1.5 : cls === 2 ? 1.25 : 1.05)), key: a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id };
}
const linkBetween = (a, b) => links(a).find(e => e.to === b);
function nearestNode(x, y, z, maxRing, pred = () => true) {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL), p = { x, y, z };
  let best = null, bd = Infinity;
  for (let ring = 0; ring <= maxRing; ring++) {
    forShell(cx, cy, cz, ring, b => { const d = dist3(p, b); if (d < bd && pred(b)) { bd = d; best = b; } });
    if (best && bd <= ring * CELL) break;
  }
  return best;
}
const info = a => a.inf || (a.inf = posInfo(a.x, a.y, a.z));
function starOf(a) {
  if (a.star !== undefined) return a.star;
  if (a.rogue) return (a.star = null);
  const inf = info(a), r = RNG(hash32(a.seed, 'star')), A = U.gal.A, w = {};
  for (const k in STARCLASS) { const S = STARCLASS[k]; w[k] = S.w * (k === 'RG' || k === 'WD' || k === 'NS' ? A.oldMul : 1) * (1 - inf.young) + S.wy * inf.young; }
  let cls = r.wpick(w);
  // Each roll below has its own random stream, so no other star or system changes with it.
  if (cls === 'NS' && RNG(hash32(a.seed, 'hole')).chance(BH_SHARE)) cls = 'BH';
  const st = Object.assign({ cls }, STARCLASS[cls]);
  // bound companions: a second sun (a binary), or a second and a third (a ternary), each no
  // heavier than the primary
  if (ORDINARY.includes(cls) && !a.deep) {
    const q = RNG(hash32(a.seed, 'suns')), u = q.f(), n = u < TERNARY_P ? 2 : u < TERNARY_P + BINARY_P ? 1 : 0;
    if (n) {
      const cw = {}; for (const k of ['F', 'G', 'K', 'M', 'WD', 'BD']) if (STARCLASS[k].m <= st.m) cw[k] = { F: 1, G: 2, K: 3, M: 6, WD: 1.5, BD: 1 }[k];
      st.comps = Array.from({ length: n }, () => { const k = q.wpick(cw); return Object.assign({ cls: k }, STARCLASS[k]); });
    }
  }
  return (a.star = st);
}
// Multiple suns: about one ordinary star in seven has a bound companion, one in thirty two.
const BINARY_P = 1 / 7, TERNARY_P = 1 / 30, ORDINARY = ['O', 'A', 'F', 'G', 'K', 'M'];
const BH_SHARE = 0.3; // of the neutron-star picks: black holes are the rarer cinders
const sunCount = a => { const st = starOf(a); return st ? 1 + (st.comps ? st.comps.length : 0) : 0; };
const fehOf = a => a.feh != null ? a.feh : (a.feh = info(a).feh + gauss(RNG(hash32(a.seed, 'feh'))) * 0.15);
const sysName = a => a.name || (a.name = genName(RNG(hash32(a.seed, 'name'))));

// ---------- graph distances ----------
function bfs(src, maxH, capN = 2500) {
  const key = src + '#' + maxH + '#' + capN; let m = U.bfsC.get(key); if (m) return m;
  m = new Map([[src, 0]]); let front = [src];
  for (let h = 1; h <= maxH && front.length && m.size < capN; h++) { const nx = []; for (const u of front) for (const e of links(u)) if (!m.has(e.to) && m.size < capN) { m.set(e.to, h); nx.push(e.to); } front = nx; }
  if (U.bfsC.size > 300) U.bfsC.delete(U.bfsC.keys().next().value);
  U.bfsC.set(key, m); return m;
}
const region = (src, maxH, capN = 400) => [...bfs(src, maxH, capN).keys()];
function hops(a, b) {
  if (a === b) return 0;
  const m = bfs(a, 10); if (m.has(b)) return m.get(b);
  return Math.max(11, Math.round(dist3(stub(a), stub(b)) / 6));
}
// Gate days along the cheapest route (lagFrom), and the news delay (lagFrom(src, true)):
// news rides ordinary ships, so at every system on the way it waits for the next departure
// (newsWait, in universe.js). A captain who leaves at once skips those waits.
function lagFrom(src, news) {
  const C = news ? (U.newsC || (U.newsC = new Map())) : U.lagC;
  let m = C.get(src); if (m) return m;
  m = new Map(); const done = new Set(), heap = [[0, src]];
  const push = it => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let s = i; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === i) break; [heap[s], heap[i]] = [heap[i], heap[s]]; i = s; } } return top; };
  while (heap.length) {
    const [d, u] = pop(); if (done.has(u)) continue; done.add(u); m.set(u, d);
    const w = news ? newsWait(u) : 0;
    for (const e of links(u)) { const nd = d + w + e.days; if (nd <= LAG_MAX && !done.has(e.to)) push([nd, e.to]); }
  }
  if (C.size > 200) C.delete(C.keys().next().value);
  C.set(src, m); return m;
}
function lag(a, b) {
  if (a === b) return 0;
  const m = lagFrom(a); if (m.has(b)) return m.get(b);
  return Math.max(LAG_MAX + 1, Math.round(dist3(stub(a), stub(b)) * 1.7 + 4));
}
// Hyperlight: every settled system beams its news out at HYPERLIGHT days a light-year. Far
// slower than a ship crossing gates, but it never stops, so news reaches every system in the
// end. Ships carry news only within LAG_MAX days over the gate graph; beyond that only the
// hyperlight signal gets there. Capital ships' hyperdrives cross space at the same speed.
const HYPERLIGHT = 10; // days per light-year
const hyperDays = (a, b) => a === b ? 0 : Math.max(1, Math.round(dist3(stub(a), stub(b)) * HYPERLIGHT));
// By ship, or null when no ship carries the news there within LAG_MAX days.
function shipNewsLag(a, b) { if (a === b) return 0; const m = lagFrom(a, true); return m.has(b) ? m.get(b) : null; }
function newsLag(a, b) {
  if (a === b) return 0;
  const s = shipNewsLag(a, b), h = hyperDays(a, b);
  return s == null ? h : Math.min(s, h);
}
