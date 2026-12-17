'use strict';
// The galaxy creator: which star, or stars, a system has, and its name.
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
