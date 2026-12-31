'use strict';
// Drawing: the whole view of space round the ship.
function drawWorld() {
  const s = SYS(G.sys);
  CAM.x = P.x + (F.shake ? R.range(-F.shake, F.shake) : 0); CAM.y = P.y + (F.shake ? R.range(-F.shake, F.shake) : 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, VW, VH);
  const ng = ctx.createRadialGradient(VW * 0.3, VH * 0.4, 0, VW * 0.3, VH * 0.4, Math.max(VW, VH));
  ng.addColorStop(0, s.neb); ng.addColorStop(1, '#04050b'); ctx.globalAlpha = s.nebName ? 0.95 : s.rogue ? 0.35 : 0.7; ctx.fillStyle = ng; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
  if (astra) astraSky(s); else drawStars();
  // stars: this system's at the centre, and the other suns of a multiple-star group out across
  // the shared map (rogue planets have none)
  const ss = w2s(0, 0);
  const sun = (st, c) => {
    const ss = w2s(c.x, c.y), sr = Math.max(st.r * CAM.z, 1.2), gr = sr * (st.cls === 'NS' ? 9 : st.cls === 'BH' ? 7 : 4);
    if (ss.x < -gr || ss.y < -gr || ss.x > VW + gr || ss.y > VH + gr) return;
    if (astra) return st.cls === 'BH' ? astraHole(ss, sr) : astraSun(st, ss, sr);
    if (st.cls === 'BH') return drawHole(ss, sr);
    const sg = ctx.createRadialGradient(ss.x, ss.y, sr * 0.3, ss.x, ss.y, gr);
    sg.addColorStop(0, st.c); sg.addColorStop(0.25, st.c + '66'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(ss.x, ss.y, gr, 0, TAU); ctx.fill();
    ctx.fillStyle = st.cls === 'BD' ? st.c : '#fffaf0'; ctx.beginPath(); ctx.arc(ss.x, ss.y, sr, 0, TAU); ctx.fill();
    if (st.cls === 'NS') { ctx.save(); ctx.translate(ss.x, ss.y); ctx.rotate(F.t * 4); ctx.strokeStyle = 'rgba(180,240,255,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-sr * 30, 0); ctx.lineTo(sr * 30, 0); ctx.stroke(); ctx.restore(); }
  };
  for (const u of s.suns || []) sun(u.st, sunPos(u, G.day)); // one sun, or the bound suns of a binary or ternary
  for (const l of s.locs) if (l.type === 'farstar' && l.sun) sun(l.sun, l.centre);
  drawWellRing(s);
  // orbits & belts
  ctx.lineWidth = 1;
  for (const l of s.locs) if (l.orbit && l.type === 'planet') {
    const c = l.orbit.p >= 0 ? locPos(s.locs[l.orbit.p], G.day) : { x: 0, y: 0 }, cs = w2s(c.x, c.y);
    ctx.strokeStyle = l.orbit.p >= 0 ? 'rgba(140,160,200,0.08)' : 'rgba(140,160,200,0.13)';
    ctx.beginPath(); ctx.arc(cs.x, cs.y, l.orbit.r * CAM.z, 0, TAU); ctx.stroke();
  }
  for (const b of s.belts) {
    const radius = b.r * CAM.z;
    ctx.strokeStyle = 'rgba(180,160,130,0.06)'; ctx.lineWidth = 500 * CAM.z;
    if (astra) {
      const half = ctx.lineWidth / 2;
      const dust = ctx.createRadialGradient(ss.x, ss.y, Math.max(0, radius - half), ss.x, ss.y, radius + half);
      dust.addColorStop(0, 'transparent'); dust.addColorStop(0.5, '#b4a08214'); dust.addColorStop(1, 'transparent');
      ctx.strokeStyle = dust;
    }
    ctx.beginPath(); ctx.arc(ss.x, ss.y, radius, 0, TAU); ctx.stroke();
  }
  ctx.lineWidth = 1;
  // contrails: each orbiting body's recent path, fading behind it
  F.trails = [];
  s.locs.forEach((l, i) => {
    const t = contrail(l, G.day); if (!t) return;
    const cs = w2s(t.cx, t.cy), rr = t.r * CAM.z; F.trails.push(i);
    ctx.lineWidth = t.width; ctx.lineCap = 'round';
    for (const g of t.segs) { ctx.strokeStyle = `rgba(190,210,255,${g.alpha.toFixed(3)})`; ctx.beginPath(); ctx.arc(cs.x, cs.y, rr, Math.min(g.from, g.to), Math.max(g.from, g.to)); ctx.stroke(); }
  });
  ctx.lineWidth = 1; ctx.lineCap = 'butt';
  // bodies & structures
  const pos = s.locs.map(l => locPos(l, G.day));
  s.locs.forEach((l, i) => { if (l.type === 'planet') drawPlanet(l, pos[i], s.star); });
  s.locs.forEach((l, i) => { if (l.type !== 'planet') drawStructure(l, pos[i]); });
  // asteroids
  for (const r of F.roids) {
    const p = w2s(r.x, r.y), rr = r.r * CAM.z; if (p.x < -rr || p.y < -rr || p.x > VW + rr || p.y > VH + rr) continue;
    if (astra) { astraRock(r, p, rr); continue; }
    ctx.beginPath(); r.shape.forEach((m, i) => { const a = r.a + i / r.shape.length * TAU, X = p.x + Math.cos(a) * rr * m, Y = p.y + Math.sin(a) * rr * m; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath();
    ctx.fillStyle = r.type === 'ore' ? '#5d544b' : r.type === 'ice' ? '#7d97a8' : r.type === 'crystal' ? '#4b3d6e' : '#6e5434'; ctx.fill();
    ctx.strokeStyle = ROID[r.type].col; ctx.lineWidth = 1; ctx.stroke();
  }
  // pickups
  for (const k of F.picks) { const p = w2s(k.x, k.y); ctx.fillStyle = k.g === 'artifact' ? '#ffe28a' : '#bff'; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(F.t * 2); ctx.fillRect(-3, -3, 6, 6); ctx.restore(); }
  // ships
  for (const e of F.ents) drawShip(e);
  if (!F.dead) drawShip(P);
  if (F.dead && F.pod) { // the escape pod after a mutiny, its beacon blinking
    const q = w2s(F.pod.x, F.pod.y), z = Math.max(0.6, CAM.z);
    poly([[1, 0], [0.3, 0.7], [-0.8, 0.5], [-0.8, -0.5], [0.3, -0.7]], q.x, q.y, F.pod.a, 5 * z); ctx.fillStyle = '#e8e2d0'; ctx.fill(); ctx.strokeStyle = '#ff9a5a'; ctx.lineWidth = 1; ctx.stroke();
    if (F.t % 1 < 0.5) { ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(q.x, q.y, 2 * z, 0, TAU); ctx.fill(); }
  }
  // shots
  // missiles: a slim body along their course, a bright flame while they manoeuvre
  for (const m of F.mis) {
    const p = w2s(m.x, m.y); if (p.x < -40 || p.y < -40 || p.x > VW + 40 || p.y > VH + 40) continue;
    const v = hyp(m.vx, m.vy) || 1, ux = m.vx / v, uy = m.vy / v, L = Math.max(5, MSIZE[m.size].len * CAM.z * 1.4);
    if (m.burnT > 0) { ctx.strokeStyle = '#fff2c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - ux * L, p.y - uy * L); ctx.lineTo(p.x - ux * L * 2, p.y - uy * L * 2); ctx.stroke(); }
    ctx.strokeStyle = m.col; ctx.lineWidth = m.size === 'heavy' ? 5 : m.size === 'medium' ? 4 : 3; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - ux * L, p.y - uy * L); ctx.stroke();
    if (sideOf(m.own) !== 'p' && m.tgt === P) { ctx.strokeStyle = 'rgba(255,90,80,0.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, TAU); ctx.stroke(); }
  }
  // flak tracers
  ctx.strokeStyle = 'rgba(255,233,168,0.8)'; ctx.lineWidth = 1;
  for (const t of F.tracers) { const a = w2s(t.x1, t.y1), b = w2s(t.x2, t.y2); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  for (const sh of F.shots) {
    const p = w2s(sh.x, sh.y);
    if (astra) { astraBolt(p, sh); continue; }
    const v = hyp(sh.vx, sh.vy); ctx.strokeStyle = sh.col; ctx.lineWidth = sh.w.homing ? 3 : 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - sh.vx / v * 14, p.y - sh.vy / v * 14); ctx.stroke(); }
  // particles
  for (const q of F.parts) {
    const p = w2s(q.x, q.y); ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
    if (astra && q.ring) astraGlow(p.x, p.y, q.s * CAM.z * 1.4, q.col, 0.55);
    if (q.ring) { ctx.strokeStyle = q.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, q.s * CAM.z * (1 - q.life / q.max) + 2, 0, TAU); ctx.stroke(); }
    else { ctx.fillStyle = q.col; ctx.fillRect(p.x - q.s / 2, p.y - q.s / 2, q.s, q.s); }
  }
  ctx.globalAlpha = 1;
  // labels
  if (astra) { ctx.save(); ctx.shadowColor = '#020410'; ctx.shadowBlur = 4; }
  ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'center';
  s.locs.forEach((l, i) => {
    if (l.moon && !l.settle) return;
    if (l.type === 'gate' && !G.grav) return;
    const p = w2s(pos[i].x, pos[i].y); if (p.x < -50 || p.y < -50 || p.x > VW + 50 || p.y > VH + 50) return;
    const off = (l.radius || 30) * CAM.z * (l.type === 'oneill' ? 1.4 : 1) + (l.type === 'gate' ? 34 : 16);
    ctx.fillStyle = l.settle ? orgColor(l.owner) : l.type === 'gate' ? '#c9b6ff' : 'rgba(210,220,240,0.6)';
    ctx.fillText(locName(l), p.x, p.y + off);
    if (l.type === 'gate') { ctx.fillStyle = 'rgba(201,182,255,0.7)'; ctx.fillText(gateLine(l.links[0]), p.x, p.y + off + 14); }
    if (l.type === 'farstar') { ctx.fillStyle = 'rgba(255,226,170,0.7)'; ctx.fillText(`a crawl of about ${plural(l.days, 'day')}`, p.x, p.y + off + 14); }
    if (l.settle && l.type === 'planet') { ctx.fillStyle = 'rgba(210,220,240,0.5)'; ctx.fillText(l.name, p.x, p.y + off + 14); }
  });
  if (astra) ctx.restore();
  if (F.flash) { ctx.fillStyle = `rgba(200,180,255,${F.flash})`; ctx.fillRect(0, 0, VW, VH); }
}
