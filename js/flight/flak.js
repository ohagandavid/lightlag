'use strict';
// Flight: flak turrets, which fire on their own at hostile missiles.
const FLAK_RANGE = 450, FLAK_RATE = 0.15, FLAK_POWER = 3, FLAK_PUFF = 30;
// The missiles that endanger a ship: aimed at it, or fired by someone hostile to it.
function threatens(m, e) {
  if (m.life <= 0 || m.own === e) return false;
  if (e === P) return sideOf(m.own) !== 'p' && (m.tgt === P || (m.own !== P && hostileTo(m.own, P)));
  return m.tgt === e || (sideOf(m.own) === 'p' ? e.hostP || e.fac === 'raider' : m.own.dead ? false : hostileTo(m.own, e));
}
function flakFrom(src, cds, n, dt, power) {
  const taken = new Set();
  for (let i = 0; i < n; i++) {
    cds[i] = (cds[i] || 0) - dt; if (cds[i] > 0) continue;
    let best = null, bd = FLAK_RANGE;
    for (const m of F.mis) { if (taken.has(m) || !threatens(m, src)) continue; const d = hyp(m.x - src.x, m.y - src.y); if (d < bd) { bd = d; best = m; } }
    if (!best) continue;
    if (power && P.energy < FLAK_POWER) continue;
    if (power) { P.energy -= FLAK_POWER; F.flak.power += FLAK_POWER; F.flak.bursts++; }
    taken.add(best); cds[i] = FLAK_RATE;
    F.tracers.push({ x1: src.x, y1: src.y, x2: best.x, y2: best.y, life: 0.12 });
    if (R.f() < (bd < 300 ? 0.9 : 0.7)) {
      F.parts.push({ x: best.x, y: best.y, vx: 0, vy: 0, life: 0.3, max: 0.3, col: '#ffe9a8', s: FLAK_PUFF, ring: true });
      for (const m of F.mis) if (m.life > 0 && threatens(m, src) && hyp(m.x - best.x, m.y - best.y) < FLAK_PUFF) hitMissile(m);
    }
  }
}
