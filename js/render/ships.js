'use strict';
// Drawing: ships.
function drawShip(e) {
  const s = w2s(e.x, e.y), z = CAM.z, sz = e.size * z * 1.5;
  if (s.x < -80 || s.y < -80 || s.x > VW + 80 || s.y > VH + 80) return;
  const h = e.h || HULL[e.hull];
  const col = e === P ? '#ffffff' : SP[e.fac].color;
  if (e.thr) {
    const fl = sz * (e.burn ? 1.6 : 1) * (0.8 + R.f() * 0.5);
    if (astra) astraJet(s.x, s.y, e.a, sz, fl, e.burn);
    else { ctx.fillStyle = e.burn ? '#9fe0ff' : '#ffb35a'; ctx.globalAlpha = 0.85; poly([[-0.7, 0.25], [-0.7 - fl / sz, 0], [-0.7, -0.25]], s.x, s.y, e.a, sz); ctx.fill(); ctx.globalAlpha = 1; }
  }
  const flap = h.shape === 'ray' ? 1 + 0.25 * Math.sin(F.t * 3 + e.x * 0.01) : h.shape === 'worm' ? 1 + 0.15 * Math.sin(F.t * 6) : 1;
  const pods = e === P && h.strafe != null ? enginePods(h, !!P.side, !!P.retro) : null;
  if (pods && (P.sideOn || P.retroOn)) { // strafe and forward engine flames, under the hull
    const fl = (0.5 + R.f() * 0.4) * (0.6 + (h.strafe || 0.5));
    ctx.fillStyle = '#ffb35a'; ctx.globalAlpha = 0.85;
    for (const p of pods.side) if (P.sideOn === -p.sg) { poly([[p.x - p.W * 0.35, p.y], [p.x, p.y + p.sg * fl], [p.x + p.W * 0.35, p.y]], s.x, s.y, e.a, sz); ctx.fill(); }
    if (pods.retro && P.retroOn) { const r = pods.retro; poly([[r.x, -r.W * 0.6], [r.x + fl * (0.6 + h.fwd), 0], [r.x, r.W * 0.6]], s.x, s.y, e.a, sz); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.5 * z);
  if (astra) astraHull(h, s.x, s.y, e.a, sz, flap, col, ctx.lineWidth, e.hitT > 0);
  else {
    poly(SHAPES[h.shape], s.x, s.y, e.a, sz, flap);
    ctx.fillStyle = e.hitT > 0 ? '#fff' : h.col; ctx.fill(); ctx.stroke();
  }
  if (pods) for (const p of [...pods.side, pods.retro].filter(Boolean)) { poly(p.pts, s.x, s.y, e.a, sz); ctx.fillStyle = '#5a6070'; ctx.fill(); ctx.stroke(); }
  if (e.fac === 'fauna') { ctx.globalAlpha = 0.25; ctx.fillStyle = h.col; ctx.beginPath(); ctx.arc(s.x, s.y, sz * 1.4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  if (e.hitT > 0 && e.shield > 0) {
    if (astra) {
      const rad = sz * 1.5, field = ctx.createRadialGradient(s.x, s.y, rad * 0.44, s.x, s.y, rad);
      field.addColorStop(0, 'transparent'); field.addColorStop(1, '#68dbff99');
      ctx.fillStyle = field; ctx.beginPath(); ctx.arc(s.x, s.y, rad, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120,200,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, sz * 1.5, 0, TAU); ctx.stroke(); }
}
