'use strict';
// Flight: the pull of black holes and neutron stars, touching a sun, and the autopilot's
// detour.
// The pull at the ship's position (in-system units a second, squared), and the no-go ring for
// this ship: where the pull equals its own thrust without the afterburner.
function wellHere() { const s = SYS(G.sys), w = wellOf(s); return w ? { w, ring: noGoR(w, P.st.acc), cls: s.star.cls } : null; }
function gravityTick(dt) {
  const h = wellHere(); if (!h) return;
  const d = hyp(P.x, P.y), g = wellPull(h.w, d);
  P.vx -= P.x / (d || 1) * g * dt; P.vy -= P.y / (d || 1) * g * dt;
}
// Touching a sun: a black hole swallows the ship, a neutron star's neutronium destroys it in a
// flash (no cheat saves either), a white dwarf's degenerate matter tears the hull through the
// shields, and any sun's heat drains the shields and then the hull.
function sunContact(dt) {
  const s = SYS(G.sys), god = G.cheat && G.cheat.god;
  for (const u of s.suns || []) {
    const c = sunPos(u, G.day), d = hyp(P.x - c.x, P.y - c.y), st = u.st, touch = st.r + P.size * 0.5;
    if (st.cls === 'BH') { if (d < touch) { msg('The ship slides through the event horizon. Nothing more is heard from it.', '#ff6a5a', true); swallowed(c, '#000'); return; } continue; }
    if (st.cls === 'NS') { if (d < touch) { msg('Contact with the neutronium: the ship vanishes in a blinding flash.', '#ff6a5a', true); swallowed(c, '#e8fbff'); return; } continue; }
    if (st.cls === 'WD' && d < touch && !god) {
      P.armor -= 60 * dt; P.hitT = 0.2;
      if (F.t % 1 < dt) msg('Degenerate matter tearing at the hull!', '#ff6a5a');
      if (P.armor <= 0) { playerDie(null); return; }
    }
    if (d < st.r * 1.7) {
      P.shield = Math.max(0, P.shield - 30 * dt); if (P.shield <= 0) P.armor -= 12 * dt;
      if (F.t % 1 < dt) msg('Hull temperature critical!', '#ff6a5a');
      if (P.armor <= 0) { playerDie(null); return; }
    }
  }
}
function swallowed(c, col) {
  if (F.dead) return;
  explode(P.x, P.y, P.size * 4, col === '#000' ? '#ffb070' : col); burst(c.x, c.y, '#fff', 40, 500, 0.8);
  F.shake = 12; F.pod = null; playerDie(null);
}

// Where the autopilot should head for target p: p itself, or, if the straight line would cross
// the no-go ring (with a margin), the point where the ship's path grazes the ring on the side
// nearer the target. Inside the margin it climbs out first. The ship's computer keeps 1.3 of
// the ring's radii from the star. A pilot asks for a wider berth, and from inside that berth
// works outward on the way round instead of climbing straight out.
function avoidWell(p, berth) {
  const h = wellHere(); if (!h) return p;
  const dP = hyp(P.x, P.y), near = Math.max(h.ring * 1.04, hyp(p.x, p.y) - 300);
  const K = berth ? Math.min(h.ring * berth, near, Math.max(h.ring * 1.04, dP / 1.02 - 1)) : Math.min(h.ring * 1.3, near);
  const ex = p.x - P.x, ey = p.y - P.y, L2 = ex * ex + ey * ey || 1, t = clamp(-(P.x * ex + P.y * ey) / L2, 0, 1);
  if (hyp(P.x + ex * t, P.y + ey * t) >= K) return p;
  const aP = Math.atan2(P.y, P.x), side = angNorm(Math.atan2(p.y, p.x) - aP) >= 0 ? 1 : -1;
  if (dP < K * 1.02) return polar(K * 1.3, aP + side * 0.4);
  return polar(K * 1.08, aP + side * (Math.acos(K / dP) + 0.08));
}
