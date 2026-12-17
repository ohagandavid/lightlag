'use strict';
// The toolbox: hashes and seeded random numbers, so a seed always makes the same galaxy.
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function hash32() {
  let h = 2166136261;
  for (let k = 0; k < arguments.length; k++) { const s = String(arguments[k]); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 47; h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return h >>> 0;
}
function RNG(seed) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return {
    f, range: (x, y) => x + (y - x) * f(), int: (x, y) => Math.floor(x + (y - x + 1) * f()),
    pick: a => a[Math.floor(f() * a.length)], chance: p => f() < p,
    shuffle: a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    wpick: (obj) => { let t = 0; for (const k in obj) t += obj[k]; let x = f() * t; for (const k in obj) { x -= obj[k]; if (x <= 0) return k; } return Object.keys(obj)[0]; }
  };
}
const R = RNG((Date.now() ^ (Math.random() * 1e9)) >>> 0);
const gauss = r => Math.sqrt(-2 * Math.log(1 - r.f())) * Math.cos(TAU * r.f());
function poisson(r, lam) {
  if (lam <= 0) return 0;
  if (lam > 40) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss(r)));
  const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= r.f(); } while (p > L); return k - 1;
}
