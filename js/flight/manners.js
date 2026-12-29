'use strict';
// Flight: what a ship's people expect of the captain (mannersOf), when a ship takes offence at a
// slip of etiquette (offend), and the check that finds the slip (etiquette).
// mannersOf(e) is null for a people with no custom and for a ship that is an enemy already; else
// { kind, r, speed, hail, settled, now, left }. Today a slip is always an offence (now 'offence')
// and no ship is letting one pass (left null); every reader asks mannersOf and decides nothing itself.
function mannersOf(e) {
  const m = SP[e.fac] && SP[e.fac].manners;
  if (!m || hostileTo(e, P)) return null;
  return { kind: m.kind, r: m.r, speed: m.speed, hail: m.kind === 'hail', settled: m.kind === 'hail' && !!e.hailed, now: 'offence', left: null };
}
function offend(e, byScan = false) {
  if (e.hostP || e.offT > 0) return;
  e.offT = 8;
  const sp = SP[e.fac];
  const ch = P.st.xlat * (e.warned ? 0.35 : 1);
  if (R.f() < ch) { e.warned = true; msgFrom(e, '(translated) ' + R.pick(sp.forgive)); addRep(e.org, -1); }
  else {
    e.hostP = true; addRep(e.org, -3); msgFrom(e, R.pick(sp.offend)); sfx('alarm');
    for (const o of F.ents) if (o.org === e.org && o !== e && hyp(o.x - e.x, o.y - e.y) < 1400 && R.chance(0.6)) o.hostP = true;
  }
  if (!G.etiqKnown[e.fac]) { G.etiqKnown[e.fac] = 1; msg(`Encyclopedia: ${sp.etiqText}`, '#ffe28a', true); }
}
function etiquette() {
  const sp = hyp(P.vx, P.vy);
  for (const e of F.ents) {
    if (e.offT > 0 || e.dead) continue;
    const m = mannersOf(e); if (!m) continue;
    const d = hyp(e.x - P.x, e.y - P.y);
    switch (m.kind) {
      case 'speed': if (d < m.r && sp > m.speed) offend(e); break;
      case 'weapons': if (d < m.r && F.t - F.firedT < 0.3) offend(e); break;
      case 'hail': if (d < m.r && !m.settled) offend(e); break;
      case 'proximity': if (d < m.r) offend(e); break;
    }
  }
}
