'use strict';
// The in-system map generator: the asteroids of a belt.
function genRoids(s) {
  const roids = [];
  const r = RNG(hashStr('roid' + s.id + ':' + Math.floor(G.day / 8)));
  for (const b of s.belts) for (let c = 0; c < b.n; c++) {
    const a = b.a0 + c * TAU / b.n + r.range(-0.3, 0.3), rr = b.r + r.range(-200, 200);
    const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr;
    for (let k = r.int(14, 26); k > 0; k--) {
      const rad = r.range(10, 46);
      const type = r.wpick({ ore: 6, ice: 2, crystal: 0.8 + b.rich, rich: 0.3 + b.rich * 0.8 });
      roids.push(mkRoid(cx + r.range(-650, 650), cy + r.range(-650, 650), rad, type, r));
    }
  }
  return roids;
}
function mkRoid(x, y, rad, type, r = R) {
  const o = { x, y, vx: r.range(-6, 6), vy: r.range(-6, 6), r: rad, a: r.range(0, TAU), va: r.range(-0.4, 0.4), type, hp: rad * 2.2, shape: Array.from({ length: 9 }, () => r.range(0.72, 1.12)) };
  // one asteroid in 25, other than plain ore, hides a xeno-artifact (read off its shape, so
  // a belt's random draws, and so its layout, stay as they were)
  o.art = type !== 'ore' && Math.floor(o.shape[0] * 1e6) % 25 === 0;
  return o;
}
