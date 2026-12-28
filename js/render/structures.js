'use strict';
// Drawing: gates, stations, cylinders, and everything else that is built.
function drawStructure(l, p) {
  if (l.type === 'farstar') return; // drawn with the suns
  const s = w2s(p.x, p.y), z = CAM.z, R0 = l.radius * z, t = F.t;
  if (s.x < -300 || s.y < -300 || s.x > VW + 300 || s.y > VH + 300) return;
  const col = l.owner ? orgColor(l.owner) : '#aab';
  ctx.save(); ctx.translate(s.x, s.y);
  switch (l.type) {
    case 'station': case 'concourse': {
      if (astra) { astraStation(l, R0, col, t); break; }
      ctx.rotate(t * 0.15 + (l.seed % 10));
      ctx.strokeStyle = '#9aa6b8'; ctx.lineWidth = Math.max(1, 5 * z); ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R0, 0); ctx.stroke(); }
      ctx.fillStyle = '#566173'; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.35, 0, TAU); ctx.fill();
      ctx.fillStyle = col; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i); ctx.fillRect(Math.cos(a) * R0 - 1.5, Math.sin(a) * R0 - 1.5, 3, 3); }
      if (l.type === 'concourse') { ctx.globalAlpha = 0.6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, R0 * 1.25, 0, TAU); ctx.stroke(); }
      break;
    }
    case 'oneill': {
      if (astra) { astraCylinder(l, R0, col, t); break; }
      ctx.rotate((l.seed % 6) + t * 0.01);
      const L = R0 * 2.2, Wd = R0 * 0.55;
      ctx.fillStyle = '#3b4350'; ctx.beginPath(); ctx.roundRect(-L / 2, -Wd / 2, L, Wd, Wd / 2); ctx.fill();
      const ph = (t * 0.6) % 1;
      for (let i = 0; i < 6; i++) { const x = -L / 2 + ((i + ph) / 6) * L; ctx.fillStyle = i % 2 ? '#5aa36f' : 'rgba(170,220,255,0.75)'; ctx.fillRect(x, -Wd * 0.35, L / 12, Wd * 0.7); }
      ctx.strokeStyle = '#c7d1df'; ctx.lineWidth = Math.max(1, 2 * z); ctx.beginPath(); ctx.roundRect(-L / 2, -Wd / 2, L, Wd, Wd / 2); ctx.stroke();
      ctx.fillStyle = 'rgba(200,230,255,0.35)'; for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-L / 2, sgn * Wd / 2); ctx.lineTo(L / 2, sgn * Wd / 2); ctx.lineTo(L / 2.4, sgn * Wd * 1.3); ctx.lineTo(-L / 2.4, sgn * Wd * 1.3); ctx.closePath(); ctx.fill(); }
      break;
    }
    case 'carrier': {
      const v = locVel(l, G.day); ctx.rotate(Math.atan2(v.y, v.x));
      ctx.fillStyle = '#4a4f5c'; poly(SHAPES[['kesh', 'oru', 'thalm'].includes(l.sp) ? l.sp : 'freighter'], 0, 0, 0, R0); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 2 * z); ctx.stroke();
      ctx.fillStyle = col; for (let i = -3; i <= 3; i++) { ctx.globalAlpha = 0.4 + 0.6 * ((Math.sin(t * 2 + i) + 1) / 2); ctx.fillRect(i * R0 * 0.2, -R0 * 0.12, 3, R0 * 0.24); }
      ctx.globalAlpha = 0.7; ctx.fillStyle = '#9cf'; ctx.beginPath(); ctx.arc(-R0 * 1.05, 0, R0 * 0.18 * (1 + 0.2 * Math.sin(t * 9)), 0, TAU); ctx.fill();
      break;
    }
    case 'outpost': {
      ctx.rotate(l.seed % 6); ctx.fillStyle = '#6d6258'; poly(SHAPES.oru, 0, 0, 0, R0); ctx.fill();
      ctx.fillStyle = 'rgba(190,230,255,0.7)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2) * R0 * 0.45, Math.sin(i * 2) * R0 * 0.45, R0 * 0.22, 0, TAU); ctx.fill(); }
      ctx.fillStyle = col; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4); ctx.fillRect(-2, -R0 - 6, 4, 4);
      break;
    }
    case 'derelict': {
      ctx.rotate((l.seed % 6) + t * 0.03); ctx.fillStyle = '#3a3a40'; poly(SHAPES.freighter, 0, 0, 0, R0); ctx.fill();
      ctx.strokeStyle = '#6a6a72'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = '#000'; ctx.lineWidth = R0 * 0.2; ctx.beginPath(); ctx.moveTo(-R0 * 0.2, -R0); ctx.lineTo(R0 * 0.1, R0); ctx.stroke();
      if (G.looted[l.id] == null && Math.sin(t * 5) > 0.6) { ctx.fillStyle = '#ff5040'; ctx.fillRect(R0 * 0.6, -2, 4, 4); }
      break;
    }
    case 'anomaly': {
      if (astra) astraGlow(0, 0, R0 * 1.5, '#bb80ff', 0.58);
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = `hsla(${(t * 40 + i * 70) % 360},90%,70%,${0.5 - i * 0.1})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, R0 * (1 + 0.2 * Math.sin(t * 2 + i)), R0 * 0.5, t * 0.5 + i, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.25, 0, TAU); ctx.fill();
      break;
    }
    case 'node': {
      ctx.rotate(t * 0.2); ctx.fillStyle = '#121216'; poly(SHAPES.quiet, 0, 0, 0, R0 * 1.3); ctx.fill(); ctx.strokeStyle = '#e4e4ea'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.4 * Math.sin(t * 1.3)})`; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.2, 0, TAU); ctx.fill();
      break;
    }
    case 'gatehalf': {
      // half a medium gate: an arc of dark segments, unlit, waiting for its other half
      ctx.rotate(l.seed ? l.seed % 6 : 0.7);
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 12); ctx.fillStyle = '#4a5060'; ctx.fillRect(R0 * 0.85, -R0 * 0.06, R0 * 0.22, R0 * 0.12); }
      ctx.globalAlpha = 0.4; ctx.strokeStyle = '#8c9ab8'; ctx.setLineDash([6, 6]); ctx.lineWidth = Math.max(1, 2 * z); ctx.beginPath(); ctx.arc(0, 0, R0 * 0.8, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      break;
    }
    case 'gate': {
      // Gates are dark rings, nearly invisible to the eye: a faint lensing shimmer.
      // The gravitic-assist HUD (G) picks them out.
      const cond = Math.min(...l.links.map(to => linkCond(linkBetween(G.sys, to).key)));
      ctx.rotate(t * 0.25 / l.cls);
      ctx.globalAlpha = 0.16;
      for (let i = 0; i < 12 + l.cls * 6; i++) { ctx.rotate(TAU / (12 + l.cls * 6)); ctx.fillStyle = '#4a5060'; ctx.fillRect(R0 * 0.85, -R0 * 0.06, R0 * 0.22, R0 * 0.12); }
      ctx.globalAlpha = 0.1 + 0.05 * Math.sin(t * 2); ctx.strokeStyle = '#8c9ab8'; ctx.lineWidth = Math.max(1, 2 * z); ctx.beginPath(); ctx.arc(0, 0, R0 * 0.8, 0, TAU); ctx.stroke();
      if (G.grav) {
        ctx.globalAlpha = 0.85; ctx.rotate(-t * 0.25 / l.cls);
        const gc = cond <= 0.02 ? '#555a66' : cond < 0.3 ? '#ff6a5a' : cond < 0.55 ? '#ffb35a' : '#c9b6ff';
        if (astra) astraGate(R0, gc, 12 + l.cls * 6, t * 0.25 / l.cls, cond > 0.02);
        ctx.strokeStyle = gc; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(0, 0, R0 * 1.05, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, x = Math.cos(a) * R0 * 1.25, y = Math.sin(a) * R0 * 1.25; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 10, y); ctx.lineTo(x, y); ctx.lineTo(x, y - Math.sin(a) * 10); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
  ctx.restore();
}
