'use strict';
// The galaxy creator: the shape of a galaxy, as a density of stars.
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
