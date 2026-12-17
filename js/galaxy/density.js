'use strict';
// The galaxy creator: nebulae and local conditions, and how many systems have gates.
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
const info = a => a.inf || (a.inf = posInfo(a.x, a.y, a.z));
const RHO_SAT = 0.006;  // gated systems per ly³ never exceed this: where gravity wells crowd, gates thin out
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
