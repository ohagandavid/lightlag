'use strict';
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
let VW = 0, VH = 0, DPR = 1;
const CAM = { x: 0, y: 0, z: 0.8 };
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight; cv.width = VW * DPR; cv.height = VH * DPR; cv.style.width = VW + 'px'; cv.style.height = VH + 'px'; }
addEventListener('resize', resize); resize();
const screenToWorld = (sx, sy) => ({ x: (sx - VW / 2) / CAM.z + CAM.x, y: (sy - VH / 2) / CAM.z + CAM.y });
const w2s = (x, y) => ({ x: (x - CAM.x) * CAM.z + VW / 2, y: (y - CAM.y) * CAM.z + VH / 2 });

// ---------- starfield ----------
const STARL = [0.04, 0.12, 0.25].map((f, li) => { const r = RNG(77 + li); return { f, s: Array.from({ length: 160 }, () => ({ x: r.range(0, 2048), y: r.range(0, 2048), b: r.range(0.3, 1) * (0.5 + li * 0.25), z: r.range(0.6, 1.6) * (li + 1) * 0.6 })) }; });
function drawStars() {
  for (const L of STARL) {
    const ox = (-CAM.x * L.f) % 2048, oy = (-CAM.y * L.f) % 2048;
    for (const s of L.s) {
      let x = (s.x + ox + 4096) % 2048, y = (s.y + oy + 4096) % 2048;
      for (let tx = x; tx < VW; tx += 2048) for (let ty = y; ty < VH; ty += 2048) { ctx.globalAlpha = s.b; ctx.fillStyle = '#dfe8ff'; ctx.fillRect(tx, ty, s.z, s.z); }
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- planet textures (cached) ----------
const TEX = new Map();
function planetTex(l) {
  if (TEX.has(l.id)) return TEX.get(l.id);
  const r = RNG(l.seed), R0 = Math.ceil(l.radius), c = document.createElement('canvas');
  c.width = c.height = R0 * 2; const g = c.getContext('2d');
  const [c0, c1] = PK[l.kind].c;
  g.save(); g.beginPath(); g.arc(R0, R0, R0, 0, TAU); g.clip();
  g.fillStyle = c0; g.fillRect(0, 0, R0 * 2, R0 * 2);
  if (l.kind === 'gas' || l.kind === 'icegiant') {
    for (let y = 0; y < R0 * 2; y += 2) { const v = Math.sin(y * 0.09 + r.range(0, 0.4)) + Math.sin(y * 0.031 + l.seed % 7); g.globalAlpha = 0.18 + 0.18 * Math.abs(v); g.fillStyle = v > 0 ? c1 : '#fff'; g.fillRect(0, y, R0 * 2, 2); }
    if (r.chance(0.6)) { g.globalAlpha = 0.5; g.fillStyle = '#c0583a'; g.beginPath(); g.ellipse(r.range(R0 * 0.6, R0 * 1.4), r.range(R0 * 0.7, R0 * 1.3), R0 * 0.16, R0 * 0.09, 0, 0, TAU); g.fill(); }
  } else {
    const blobs = l.kind === 'temperate' ? 28 : 40;
    for (let i = 0; i < blobs; i++) { g.globalAlpha = r.range(0.25, 0.7); g.fillStyle = l.kind === 'temperate' && i % 3 ? '#3e8a4f' : c1; g.beginPath(); g.arc(r.range(0, R0 * 2), r.range(0, R0 * 2), r.range(R0 * 0.08, R0 * 0.45), 0, TAU); g.fill(); }
    if (l.kind === 'volcanic') for (let i = 0; i < 14; i++) { g.globalAlpha = 0.9; g.strokeStyle = '#ff7a2a'; g.lineWidth = r.range(1, 2.5); g.beginPath(); g.moveTo(r.range(0, R0 * 2), r.range(0, R0 * 2)); g.lineTo(r.range(0, R0 * 2), r.range(0, R0 * 2)); g.stroke(); }
    if (l.kind === 'temperate' || l.kind === 'ocean') for (let i = 0; i < 18; i++) { g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(r.range(0, R0 * 2), r.range(0, R0 * 2), r.range(R0 * 0.1, R0 * 0.4), r.range(2, R0 * 0.07), r.range(-0.3, 0.3), 0, TAU); g.fill(); }
    if (l.kind === 'frozen' || l.kind === 'temperate') { g.globalAlpha = 0.8; g.fillStyle = '#f4fbff'; g.fillRect(0, 0, R0 * 2, R0 * 0.18); g.fillRect(0, R0 * 1.84, R0 * 2, R0 * 0.18); }
  }
  g.restore();
  TEX.set(l.id, c); return c;
}

function drawPlanet(l, p, star) {
  if (!star) return drawRogue(l, p);
  const s = w2s(p.x, p.y), rr = l.radius * CAM.z;
  if (s.x < -rr * 2 || s.y < -rr * 2 || s.x > VW + rr * 2 || s.y > VH + rr * 2) return;
  if (l.ring) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(l.tilt); ctx.strokeStyle = 'rgba(220,200,170,0.35)'; ctx.lineWidth = rr * 0.18; ctx.beginPath(); ctx.ellipse(0, 0, rr * 1.75, rr * 0.5, 0, Math.PI, TAU); ctx.stroke(); ctx.restore(); }
  ctx.drawImage(planetTex(l), s.x - rr, s.y - rr, rr * 2, rr * 2);
  // terminator: shade side away from the star
  const la = Math.atan2(-p.y, -p.x), gx = s.x + Math.cos(la) * rr * 0.6, gy = s.y + Math.sin(la) * rr * 0.6;
  const gr = ctx.createRadialGradient(gx, gy, rr * 0.2, gx, gy, rr * 2.1);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, 'rgba(0,0,8,0.35)'); gr.addColorStop(0.75, 'rgba(0,0,10,0.88)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(s.x, s.y, rr + 0.5, 0, TAU); ctx.fill();
  if (l.kind !== 'barren' && l.kind !== 'volcanic') { ctx.strokeStyle = 'rgba(160,200,255,0.25)'; ctx.lineWidth = Math.max(1, rr * 0.06); ctx.beginPath(); ctx.arc(s.x, s.y, rr + ctx.lineWidth / 2, la - 1.3, la + 1.3); ctx.stroke(); }
  if (l.ring) { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(l.tilt); ctx.strokeStyle = 'rgba(220,200,170,0.45)'; ctx.lineWidth = rr * 0.18; ctx.beginPath(); ctx.ellipse(0, 0, rr * 1.75, rr * 0.5, 0, 0, Math.PI); ctx.stroke(); ctx.restore(); }
  if (l.settle) { // city lights on the night side
    const r = RNG(l.seed + 3); ctx.fillStyle = l.owner ? orgColor(l.owner) : '#ffd'; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 26; i++) { const a = la + Math.PI + r.range(-1.1, 1.1), d = r.range(0.2, 0.9) * rr; ctx.fillRect(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 1.5, 1.5); }
    ctx.globalAlpha = 1;
  }
}

// A starless world: lit only by faint starlight and its own internal heat.
function drawRogue(l, p) {
  const s = w2s(p.x, p.y), rr = l.radius * CAM.z;
  if (s.x < -rr * 2 || s.y < -rr * 2 || s.x > VW + rr * 2 || s.y > VH + rr * 2) return;
  ctx.drawImage(planetTex(l), s.x - rr, s.y - rr, rr * 2, rr * 2);
  ctx.fillStyle = 'rgba(2,3,10,0.82)'; ctx.beginPath(); ctx.arc(s.x, s.y, rr + 0.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(120,150,255,0.25)'; ctx.lineWidth = Math.max(1, rr * 0.05); ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, TAU); ctx.stroke();
  if (l.settle) { const r = RNG(l.seed + 3); ctx.fillStyle = orgColor(l.owner); for (let i = 0; i < 20; i++) { const a = r.range(0, TAU), d = r.range(0.1, 0.9) * rr; ctx.fillRect(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 1.5, 1.5); } }
}

function poly(pts, x, y, a, sc, sx = 1) { ctx.beginPath(); const c = Math.cos(a), s = Math.sin(a); pts.forEach(([px, py], i) => { px *= sc; py *= sc * sx; const X = x + px * c - py * s, Y = y + px * s + py * c; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath(); }

function drawStructure(l, p) {
  if (l.type === 'farstar') return; // drawn with the suns
  const s = w2s(p.x, p.y), z = CAM.z, R0 = l.radius * z, t = F.t;
  if (s.x < -300 || s.y < -300 || s.x > VW + 300 || s.y > VH + 300) return;
  const col = l.owner ? orgColor(l.owner) : '#aab';
  ctx.save(); ctx.translate(s.x, s.y);
  switch (l.type) {
    case 'station': case 'concourse': {
      ctx.rotate(t * 0.15 + (l.seed % 10));
      ctx.strokeStyle = '#9aa6b8'; ctx.lineWidth = Math.max(1, 5 * z); ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R0, 0); ctx.stroke(); }
      ctx.fillStyle = '#566173'; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.35, 0, TAU); ctx.fill();
      ctx.fillStyle = col; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + i); ctx.fillRect(Math.cos(a) * R0 - 1.5, Math.sin(a) * R0 - 1.5, 3, 3); }
      if (l.type === 'concourse') { ctx.globalAlpha = 0.6; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, R0 * 1.25, 0, TAU); ctx.stroke(); }
      break;
    }
    case 'oneill': {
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
      ctx.fillStyle = '#4a4f5c'; poly(SHAPES[l.owner === 'kesh' ? 'kesh' : l.owner === 'oru' ? 'oru' : l.owner === 'thalm' ? 'thalm' : 'freighter'], 0, 0, 0, R0); ctx.fill();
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
        ctx.strokeStyle = gc; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.arc(0, 0, R0 * 1.05, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, x = Math.cos(a) * R0 * 1.25, y = Math.sin(a) * R0 * 1.25; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 10, y); ctx.lineTo(x, y); ctx.lineTo(x, y - Math.sin(a) * 10); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
  ctx.restore();
}

function drawShip(e) {
  const s = w2s(e.x, e.y), z = CAM.z, sz = e.size * z * 1.5;
  if (s.x < -80 || s.y < -80 || s.x > VW + 80 || s.y > VH + 80) return;
  const h = e.h || HULL[e.hull];
  const col = e === P ? '#ffffff' : SP[e.fac].color;
  if (e.thr) { const fl = sz * (e.burn ? 1.6 : 1) * (0.8 + R.f() * 0.5); ctx.fillStyle = e.burn ? '#9fe0ff' : '#ffb35a'; ctx.globalAlpha = 0.85; poly([[-0.7, 0.25], [-0.7 - fl / sz, 0], [-0.7, -0.25]], s.x, s.y, e.a, sz); ctx.fill(); ctx.globalAlpha = 1; }
  const flap = h.shape === 'ray' ? 1 + 0.25 * Math.sin(F.t * 3 + e.x * 0.01) : h.shape === 'worm' ? 1 + 0.15 * Math.sin(F.t * 6) : 1;
  const pods = e === P && h.strafe != null ? enginePods(h, !!P.side, !!P.retro) : null;
  if (pods && (P.sideOn || P.retroOn)) { // strafe and forward engine flames, under the hull
    const fl = (0.5 + R.f() * 0.4) * (0.6 + (h.strafe || 0.5));
    ctx.fillStyle = '#ffb35a'; ctx.globalAlpha = 0.85;
    for (const p of pods.side) if (P.sideOn === -p.sg) { poly([[p.x - p.W * 0.35, p.y], [p.x, p.y + p.sg * fl], [p.x + p.W * 0.35, p.y]], s.x, s.y, e.a, sz); ctx.fill(); }
    if (pods.retro && P.retroOn) { const r = pods.retro; poly([[r.x, -r.W * 0.6], [r.x + fl * (0.6 + h.fwd), 0], [r.x, r.W * 0.6]], s.x, s.y, e.a, sz); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  poly(SHAPES[h.shape], s.x, s.y, e.a, sz, flap);
  ctx.fillStyle = e.hitT > 0 ? '#fff' : h.col; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.5 * z); ctx.stroke();
  if (pods) for (const p of [...pods.side, pods.retro].filter(Boolean)) { poly(p.pts, s.x, s.y, e.a, sz); ctx.fillStyle = '#5a6070'; ctx.fill(); ctx.stroke(); }
  if (e.fac === 'fauna') { ctx.globalAlpha = 0.25; ctx.fillStyle = h.col; ctx.beginPath(); ctx.arc(s.x, s.y, sz * 1.4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  if (e.hitT > 0 && e.shield > 0) { ctx.strokeStyle = 'rgba(120,200,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, sz * 1.5, 0, TAU); ctx.stroke(); }
}

// ---------- world ----------
function drawWorld() {
  const s = SYS(G.sys);
  CAM.x = P.x + (F.shake ? R.range(-F.shake, F.shake) : 0); CAM.y = P.y + (F.shake ? R.range(-F.shake, F.shake) : 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, VW, VH);
  const ng = ctx.createRadialGradient(VW * 0.3, VH * 0.4, 0, VW * 0.3, VH * 0.4, Math.max(VW, VH));
  ng.addColorStop(0, s.neb); ng.addColorStop(1, '#04050b'); ctx.globalAlpha = s.nebName ? 0.95 : s.rogue ? 0.35 : 0.7; ctx.fillStyle = ng; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1;
  drawStars();
  // stars: this system's at the centre, and the other suns of a multiple-star group out across
  // the shared map (rogue planets have none)
  const ss = w2s(0, 0);
  const sun = (st, c) => {
    const ss = w2s(c.x, c.y), sr = Math.max(st.r * CAM.z, 1.2), gr = sr * (st.cls === 'NS' ? 9 : st.cls === 'BH' ? 7 : 4);
    if (ss.x < -gr || ss.y < -gr || ss.x > VW + gr || ss.y > VH + gr) return;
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
  for (const b of s.belts) { ctx.strokeStyle = 'rgba(180,160,130,0.06)'; ctx.lineWidth = 500 * CAM.z; ctx.beginPath(); ctx.arc(ss.x, ss.y, b.r * CAM.z, 0, TAU); ctx.stroke(); }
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
    ctx.beginPath(); r.shape.forEach((m, i) => { const a = r.a + i / r.shape.length * TAU, X = p.x + Math.cos(a) * rr * m, Y = p.y + Math.sin(a) * rr * m; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath();
    ctx.fillStyle = r.type === 'ore' ? '#5d544b' : r.type === 'ice' ? '#7d97a8' : r.type === 'crystal' ? '#4b3d6e' : '#6e5434'; ctx.fill();
    ctx.strokeStyle = ROIDC[r.type]; ctx.lineWidth = 1; ctx.stroke();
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
  for (const sh of F.shots) { const p = w2s(sh.x, sh.y), v = hyp(sh.vx, sh.vy); ctx.strokeStyle = sh.col; ctx.lineWidth = sh.w.homing ? 3 : 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - sh.vx / v * 14, p.y - sh.vy / v * 14); ctx.stroke(); }
  // particles
  for (const q of F.parts) {
    const p = w2s(q.x, q.y); ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
    if (q.ring) { ctx.strokeStyle = q.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, q.s * CAM.z * (1 - q.life / q.max) + 2, 0, TAU); ctx.stroke(); }
    else { ctx.fillStyle = q.col; ctx.fillRect(p.x - q.s / 2, p.y - q.s / 2, q.s, q.s); }
  }
  ctx.globalAlpha = 1;
  // labels
  ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'center';
  s.locs.forEach((l, i) => {
    if (l.moon && !l.settle) return;
    if (l.type === 'gate' && !G.grav) return;
    const p = w2s(pos[i].x, pos[i].y); if (p.x < -50 || p.y < -50 || p.x > VW + 50 || p.y > VH + 50) return;
    const off = (l.radius || 30) * CAM.z * (l.type === 'oneill' ? 1.4 : 1) + (l.type === 'gate' ? 34 : 16);
    ctx.fillStyle = l.settle ? orgColor(l.owner) : l.type === 'gate' ? '#c9b6ff' : 'rgba(210,220,240,0.6)';
    ctx.fillText(locName(l), p.x, p.y + off);
    if (l.type === 'gate') { ctx.fillStyle = 'rgba(201,182,255,0.7)'; ctx.fillText(gateLine(l.links[0]), p.x, p.y + off + 14); }
    if (l.type === 'farstar') { ctx.fillStyle = 'rgba(255,226,170,0.7)'; ctx.fillText(`a crawl of about ${l.days} days`, p.x, p.y + off + 14); }
    if (l.settle && l.type === 'planet') { ctx.fillStyle = 'rgba(210,220,240,0.5)'; ctx.fillText(l.name, p.x, p.y + off + 14); }
  });
  if (F.flash) { ctx.fillStyle = `rgba(200,180,255,${F.flash})`; ctx.fillRect(0, 0, VW, VH); }
}

// ---------- HUD ----------
// A black hole: its accretion disc, the dark of the event horizon and its thin photon ring.
function drawHole(ss, sr) {
  const t = F.t, dr = sr * 7;
  // a faint halo of lensed light, then the tilted disc
  const h = ctx.createRadialGradient(ss.x, ss.y, sr, ss.x, ss.y, sr * 4);
  h.addColorStop(0, 'rgba(255,190,120,0.35)'); h.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = h; ctx.beginPath(); ctx.arc(ss.x, ss.y, sr * 4, 0, TAU); ctx.fill();
  ctx.save(); ctx.translate(ss.x, ss.y); ctx.rotate(0.35); ctx.scale(1, 0.32);
  const g = ctx.createRadialGradient(0, 0, sr, 0, 0, dr);
  g.addColorStop(0, 'rgba(255,230,180,0.95)'); g.addColorStop(0.15, 'rgba(255,160,80,0.8)'); g.addColorStop(0.5, 'rgba(200,80,40,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, dr, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,190,0.35)'; ctx.lineWidth = Math.max(1, sr * 0.12);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, sr * (1.8 + i * 1.1), t * (0.9 - i * 0.2), t * (0.9 - i * 0.2) + 2.2); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(ss.x, ss.y, sr, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,205,0.85)'; ctx.lineWidth = Math.max(1, sr * 0.08); ctx.beginPath(); ctx.arc(ss.x, ss.y, sr * 1.08, 0, TAU); ctx.stroke(); ctx.lineWidth = 1;
}
// The gravitic-assist HUD's no-go ring round a black hole or neutron star: where the pull beats
// this ship's own engines without the afterburner. F.ring holds its radius while it is shown.
function drawWellRing(s) {
  const w = wellOf(s); F.ring = null;
  if (!w || !G.grav || !P.st) return;
  const r = noGoR(w, P.st.acc), c = w2s(0, 0), rr = r * CAM.z; F.ring = r;
  ctx.strokeStyle = 'rgba(255,90,80,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.arc(c.x, c.y, rr, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,90,80,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(c.x, c.y, w.deep * CAM.z, 0, TAU); ctx.stroke();
  // the label sits on the ring where it is nearest the ship
  const a = Math.atan2(P.y, P.x), lx = c.x + Math.cos(a) * rr, ly = c.y + Math.sin(a) * rr;
  if (lx > -40 && ly > -20 && lx < VW + 40 && ly < VH + 20) {
    ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,140,120,0.9)';
    ctx.fillText(`NO-GO · ${(r / AU).toFixed(1)} AU · your engines can't climb out`, lx, ly - 8);
  }
}
// The minimap while crawling between the suns of a multiple-star group: every sun of the group,
// the ship out between them, and where the autopilot is taking it.
function drawGroupMini(s, fars, st) {
  const ms = Math.min(210, VW * 0.26), mx = VW - ms - 14, my = 14, pts = [{ x: 0, y: 0, st: s.star, n: s.name }].concat(fars.map(l => ({ x: l.centre.x, y: l.centre.y, st: l.sun, n: l.name })));
  const xs = pts.map(p => p.x).concat(P.x), ys = pts.map(p => p.y).concat(P.y), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 6 * AU, sc = ms / (span * 2.1);
  const mc = (x, y) => [mx + ms / 2 + (x - cx) * sc, my + ms / 2 + (y - cy) * sc];
  ctx.fillStyle = 'rgba(6,9,20,0.78)'; ctx.fillRect(mx, my, ms, ms); ctx.strokeStyle = 'rgba(255,226,170,0.45)'; ctx.strokeRect(mx, my, ms, ms);
  ctx.save(); ctx.beginPath(); ctx.rect(mx, my, ms, ms); ctx.clip();
  ctx.font = '700 10px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'center';
  for (const p of pts) {
    const [a, b] = mc(p.x, p.y); ctx.strokeStyle = 'rgba(150,170,210,0.18)'; ctx.beginPath(); ctx.arc(a, b, s.gateR * sc, 0, TAU); ctx.stroke();
    ctx.fillStyle = p.st ? p.st.c : '#556'; ctx.beginPath(); ctx.arc(a, b, 3.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(220,228,245,0.8)'; ctx.fillText(p.n, a, b + 14);
  }
  if (F.nav) { const q = locPos(F.nav, G.day), c = F.nav.type === 'farstar' ? F.nav.centre : q, [a, b] = mc(c.x, c.y), [pa, pb] = mc(P.x, P.y); ctx.strokeStyle = 'rgba(153,204,255,0.6)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(pa, pb); ctx.lineTo(a, b); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(a, b, 7, 0, TAU); ctx.stroke(); }
  const [a, b] = mc(P.x, P.y); ctx.fillStyle = '#fff'; poly([[1, 0], [-0.7, 0.6], [-0.7, -0.6]], a, b, P.a, 5); ctx.fill();
  ctx.fillStyle = '#ffe2aa'; ctx.textAlign = 'left'; ctx.fillText('Between the stars', mx + 6, my + ms - 6);
  ctx.restore();
}
// The Power bar's label says when the shields are drawing on it.
const shieldsLabel = () => P.shOff ? 'Shields off' : 'Shields';
const powerLabel = () => P.charging ? 'Power · Shields charging' : 'Power';
function bar(x, y, w, h, v, max, col, label) {
  ctx.fillStyle = 'rgba(10,14,28,0.7)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(v / max, 0, 1), h);
  ctx.fillStyle = '#e8eefc'; ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`${label}  ${Math.round(v)}/${Math.round(max)}`, x + 6, y + h - 4);
}
function edgeArrow(wx, wy, col, label) {
  const s = w2s(wx, wy), m = 40;
  if (s.x > m && s.y > m && s.x < VW - m && s.y < VH - m) return false;
  const cx = VW / 2, cy = VH / 2, a = Math.atan2(s.y - cy, s.x - cx);
  const k = Math.min((VW / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (VH / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
  const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
  ctx.fillStyle = col; poly([[1, 0], [-0.6, 0.6], [-0.6, -0.6]], x, y, a, 10); ctx.fill();
  if (label) { ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, x - Math.cos(a) * 30, y - Math.sin(a) * 24); }
  return true;
}
// The prompt under the ship for the nearest place in reach: what F (or J, or the gamepad's A) does.
function hudPrompt() {
  const it = nearestInteract();
  if (!it || F.dead) return null;
  let t;
  if (it.type === 'gate') t = it.links.length > 1 ? `[${keyName('J')}] ${it.name}: choose a destination` : `[${keyName('J')}] Jump to ${SYS(it.links[0]).name} · link ${gateLine(it.links[0])}`;
  else if (relSpeed(it) > 170) t = `Too fast to ${it.type === 'derelict' ? 'board' : 'dock'} (${Math.round(relSpeed(it))} / 170)`;
  else t = `[${keyName('F')}] ${it.type === 'derelict' ? 'Board' : it.settle ? 'Dock at' : 'Land on'} ${locName(it)}`;
  return t;
}
function drawHUD() {
  const st = P.st, s = SYS(G.sys);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // target bracket
  if (F.target && !F.target.dead) {
    const t = F.target, p = w2s(t.x, t.y), r = t.size * CAM.z + 10;
    ctx.strokeStyle = hostileTo(t, P) ? '#ff6a5a' : SP[t.fac].color; ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 8, y); ctx.lineTo(x, y); ctx.lineTo(x, y - Math.sin(a) * 8); ctx.stroke(); }
    edgeArrow(t.x, t.y, ctx.strokeStyle, t.name);
  }
  drawMineTags();
  // hostile edge markers
  for (const e of F.ents) if (e !== F.target && hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < st.radar) edgeArrow(e.x, e.y, '#ff5b4f', '');
  // nav
  if (F.nav) {
    const p = locPos(F.nav, G.day), d = hyp(p.x - P.x, p.y - P.y);
    if (!edgeArrow(p.x, p.y, '#9cf', `${locName(F.nav)} · ${fmt(d)}`)) { const sp = w2s(p.x, p.y), r = (F.nav.radius || 30) * CAM.z + 18; ctx.strokeStyle = 'rgba(150,200,255,0.6)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  }
  // scan ring
  if (F.scan) { const p = w2s(P.x, P.y); ctx.strokeStyle = '#7ff6ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 34, -Math.PI / 2, -Math.PI / 2 + TAU * F.scan.t / F.scan.need); ctx.stroke(); }
  // top-left: system
  ctx.textAlign = 'left'; ctx.fillStyle = '#eef3ff'; ctx.font = '800 22px "LL Figures","Alegreya Sans",system-ui,sans-serif';
  ctx.fillText(s.name, 18, 34);
  ctx.font = '700 13px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = s.owner ? orgColor(s.owner) : '#9aa3b5';
  ctx.fillText(`${s.owner ? orgName(s.owner) : STATUSN[s.status]}${s.govs.length > 1 ? ` (+${s.govs.length - 1} rival government${s.govs.length > 2 ? 's' : ''})` : ''}${s.capital ? ' · capital' : ''}${s.den ? ' · raider den' : ''} · ${starLabel(s)}${s.nebName ? ' · in the ' + s.nebName : ''}`, 18, 54);
  ctx.fillStyle = '#9aa3b5'; ctx.fillText(`Day ${G.day.toFixed(1)}${G.grav ? '' : '   ·   gravitic assist OFF (G)'}`, 18, 72);
  if (xpdrStatus()) { const x = 18 + ctx.measureText(`Day ${G.day.toFixed(1)}${G.grav ? '' : '   ·   gravitic assist OFF (G)'}   ·   `).width; ctx.fillStyle = '#ffb35a'; ctx.fillText(xpdrStatus(), x, 72); }
  if (G.route.length) { ctx.fillStyle = '#c9b6ff'; ctx.fillText(`Route: ${G.route.length} jump${G.route.length > 1 ? 's' : ''}, ${routeDays()} days to ${SYS(G.route[G.route.length - 1]).name}`, 18, 90); }
  else if (G.hyper && G.hyper !== G.sys) { ctx.fillStyle = '#c9b6ff'; ctx.fillText(`Hyperdrive: ${SYS(G.hyper).name}, ${hyperDays(G.sys, G.hyper)} days${capOf() ? ' (J away from gates)' : ' (capital ships only)'}`, 18, 90); }
  if (F.spool) { ctx.textAlign = 'center'; ctx.font = '800 22px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = '#c9b6ff'; ctx.fillText(`HYPERDRIVE SPOOLING ${Math.max(0, SPOOL - F.spool.t).toFixed(1)} s · SHIELDS DOWN · HELM LOCKED`, VW / 2, VH * 0.36); ctx.textAlign = 'left'; }
  // messages
  ctx.font = '700 14px "LL Figures","Alegreya Sans",system-ui,sans-serif';
  let y = 124;
  for (const m of F.msgs) { const age = F.t - m.t; if (age > 14) continue; ctx.globalAlpha = clamp(1.6 - age / 10, 0, 1); ctx.fillStyle = 'rgba(4,6,14,0.55)'; const w = Math.min(ctx.measureText(m.text).width, VW * 0.55); ctx.fillRect(14, y - 15, w + 10, 20); ctx.fillStyle = m.col; wrapClip(m.text, 19, y, VW * 0.55); y += 22; }
  ctx.globalAlpha = 1;
  // bottom-left bars
  const bx = 18, by = VH - 128, bw = Math.min(280, VW * 0.35);
  bar(bx, by, bw, 18, P.shield, st.maxShield, '#3d8fd6', shieldsLabel());
  bar(bx, by + 22, bw, 18, P.armor, st.maxArmor, '#d6763d', 'Hull');
  bar(bx, by + 44, bw, 18, P.energy, st.energyMax, '#b4c94a', powerLabel());
  ctx.fillStyle = '#dfe6f5'; ctx.font = '700 13px "LL Figures","Alegreya Sans",system-ui,sans-serif';
  ctx.fillText(`${fmt(G.p.credits)} cr   ·   Cargo ${cargoUsed()}/${st.cargo}   ·   Crew ${crewCount()}/${st.berths} (morale ${Math.round(G.p.morale)})`, bx, by + 80);
  { const L = launcher(), n = magCount(), k = G.p.mag[G.p.msel] ? G.p.msel : MKINDS.find(x => G.p.mag[x]);
    ctx.fillStyle = n ? '#ffcf8a' : '#7d8597';
    ctx.fillText(`Missiles ${n}/${L.mag}${k ? `: ${G.p.mag[k]} ${kindName(k)} (${keyName('X')} fire, ${keyName('B')} choose)${F.mcd > 0 ? ' · reloading' : ''}` : ''}${flakCount() ? `   ·   Flak ×${flakCount()}` : ''}`, bx, by + 116);
    ctx.fillStyle = '#dfe6f5'; }
  ctx.fillText(`Speed ${Math.round(hyp(P.vx, P.vy))}${F.auto ? '   ·   AUTOPILOT' : ''}${INPUT.mouseAim ? '   ·   mouse aim' : ''}${F.flip ? (F.flip.burn ? '   ·   REVERSE BURN' : F.flip.t >= FLIP_HOLD ? '   ·   FLIPPING' : '') : ''}`, bx, by + 98);
  // prompt
  const t = hudPrompt();
  if (t) {
    ctx.font = '800 16px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(t).width + 30; ctx.fillStyle = 'rgba(8,12,26,0.8)'; ctx.fillRect(VW / 2 - w / 2, VH - 90, w, 32);
    ctx.fillStyle = '#ffe28a'; ctx.fillText(t, VW / 2, VH - 68);
  }
  // minimap: this system, or, out between the suns of a multiple-star group, the whole group
  const fars = s.locs.filter(l => l.type === 'farstar'), crawling = fars.length > 0 && hyp(P.x, P.y) > s.extent;
  F.miniView = crawling ? 'group' : 'system';
  if (crawling) { drawGroupMini(s, fars, st); return drawTargetBox(s, st); }
  const ms = Math.min(210, VW * 0.26), mx = VW - ms - 14, my = 14, sc = ms / (s.extent * 2.1);
  ctx.fillStyle = 'rgba(6,9,20,0.78)'; ctx.fillRect(mx, my, ms, ms); ctx.strokeStyle = 'rgba(150,170,210,0.3)'; ctx.strokeRect(mx, my, ms, ms);
  const mc = (x, y) => [mx + ms / 2 + x * sc, my + ms / 2 + y * sc];
  ctx.save(); ctx.beginPath(); ctx.rect(mx, my, ms, ms); ctx.clip();
  let [a, b] = mc(0, 0);
  if (s.star) for (const u of s.suns) { const c = sunPos(u, G.day);[a, b] = mc(c.x, c.y); ctx.fillStyle = u.st.cls === 'BH' ? '#ffb070' : u.st.c; ctx.beginPath(); ctx.arc(a, b, s.suns.length > 1 ? 2.2 : 3, 0, TAU); ctx.fill(); }
  else { ctx.fillStyle = '#556'; ctx.beginPath(); ctx.arc(a, b, 3, 0, TAU); ctx.fill(); }
  [a, b] = mc(0, 0);
  if (F.ring) { ctx.strokeStyle = 'rgba(255,90,80,0.7)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(a, b, Math.max(2, F.ring * sc), 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  ctx.strokeStyle = 'rgba(150,170,210,0.25)'; ctx.beginPath(); ctx.arc(a, b, st.radar * sc, 0, TAU); [a, b] = mc(P.x, P.y); ctx.moveTo(a + st.radar * sc, b); ctx.arc(a, b, st.radar * sc, 0, TAU); ctx.stroke();
  for (const l of s.locs) {
    if (l.type === 'gate' && !G.grav) continue;
    const p = locPos(l, G.day);[a, b] = mc(p.x, p.y);
    if (l.type === 'farstar') { // beyond the minimap's edge: marked on the edge, toward it
      const d = hyp(l.centre.x, l.centre.y), k = Math.min(1, s.extent * 0.98 / d); [a, b] = mc(l.centre.x * k, l.centre.y * k); ctx.fillStyle = l.sun ? l.sun.c : '#556'; ctx.beginPath(); ctx.arc(a, b, 3, 0, TAU); ctx.fill(); if (l === F.nav) { ctx.strokeStyle = '#9cf'; ctx.beginPath(); ctx.arc(a, b, 6, 0, TAU); ctx.stroke(); } continue; }
    ctx.fillStyle = l.type === 'gate' ? '#c9b6ff' : l.settle ? orgColor(l.owner) : l.type === 'derelict' ? '#888' : l.type === 'anomaly' ? '#f6f' : l.type === 'planet' ? (G.surveyed[l.id] != null ? '#8a9' : '#567') : '#aaa';
    const r = l.type === 'gate' ? 3 : l.type === 'planet' && !l.moon ? 2.5 : 1.8;
    if (l.type === 'gate') ctx.fillRect(a - r, b - r, r * 2, r * 2); else { ctx.beginPath(); ctx.arc(a, b, r, 0, TAU); ctx.fill(); }
    if (l === F.nav) { ctx.strokeStyle = '#9cf'; ctx.beginPath(); ctx.arc(a, b, 6, 0, TAU); ctx.stroke(); }
  }
  for (const r of F.roids) { if (R.f() < 0.5) continue;[a, b] = mc(r.x, r.y); ctx.fillStyle = '#6a6055'; ctx.fillRect(a, b, 1, 1); }
  for (const e of F.ents) { if (hyp(e.x - P.x, e.y - P.y) > st.radar) continue;[a, b] = mc(e.x, e.y); ctx.fillStyle = e.bounty ? '#ff2a2a' : hostileTo(e, P) ? '#ff5b4f' : SP[e.fac].color; ctx.fillRect(a - 1.5, b - 1.5, 3, 3); }
  [a, b] = mc(P.x, P.y); ctx.fillStyle = '#fff'; poly([[1, 0], [-0.7, 0.6], [-0.7, -0.6]], a, b, P.a, 5); ctx.fill();
  ctx.restore();
  drawTargetBox(s, st);
}
// The target box under the minimap, the key strip and the gravitic gate arrows.
function drawTargetBox(s, st) {
  const ms = Math.min(210, VW * 0.26), my = 14;
  if (hudOn('tactical')) { const w = nRole('tactician') ? Math.max(ms, Math.min(280, VW * 0.4)) : ms; drawTacBox(VW - w - 14, my + ms + 10, w); }
  else if (F.target && !F.target.dead) {
    const t = F.target, tx = VW - ms - 14, ty = my + ms + 10;
    ctx.fillStyle = 'rgba(6,9,20,0.78)'; ctx.fillRect(tx, ty, ms, 74);
    ctx.textAlign = 'left'; ctx.fillStyle = SP[t.fac].color; ctx.font = '800 13px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillText(t.name.slice(0, 28), tx + 8, ty + 18);
    ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = '#b9c3d8';
    ctx.fillText(`${orgName(t.org).slice(0, 26)} · ${t.role}${hostileTo(t, P) ? ' · HOSTILE' : ''}${transponder(t) === false ? ' · dark' : ''} · ${fmt(hyp(t.x - P.x, t.y - P.y))}`, tx + 8, ty + 34);
    ctx.fillStyle = '#3d8fd6'; ctx.fillRect(tx + 8, ty + 44, (ms - 16) * clamp(t.shield / (t.maxShield || 1), 0, 1), 6);
    ctx.fillStyle = '#d6763d'; ctx.fillRect(tx + 8, ty + 56, (ms - 16) * clamp(t.armor / t.maxArmor, 0, 1), 6);
  }
  ctx.textAlign = 'right'; ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = 'rgba(200,210,230,0.55)';
  ctx.fillText(hudHints(), VW - 14, VH - 30);
  ctx.fillText(PAD.last ? 'View map · L3 ship · D-pad: ↑ autopilot ↓ nav ← missile → scan · B hail · Y target · Menu' : 'M map · I ship · N nav · Z autopilot · H hail · C scan · G gravitic HUD · Tab target · Esc menu', VW - 14, VH - 14);
  // gravitic assist: gates are invisible to the eye, so mark them off-screen too
  if (G.grav) for (const l of s.locs) if (l.type === 'gate' && l !== F.nav) { const p = locPos(l, G.day); if (hyp(p.x - P.x, p.y - P.y) < st.radar * 2.2) edgeArrow(p.x, p.y, 'rgba(201,182,255,0.55)', ''); }
}
function gateLine(to) { const l = linkBetween(G.sys, to), c = linkCond(l.key); return `${condLabel(c)} ${Math.round(c * 100)}%`; }
function wrapClip(t, x, y, w) { if (ctx.measureText(t).width <= w) { ctx.fillText(t, x, y); return; } let s = t; while (s.length > 4 && ctx.measureText(s + '…').width > w) s = s.slice(0, -4); ctx.fillText(s + '…', x, y); }

// ---------- galaxy map ----------
// One view at two scales, always centred on your own system and turning about it. Far out
// (MAP.u = 0) you see the whole galaxy with your gate network as a speck in it; close in
// (MAP.u = 1) you see the gate network itself. Between them the two cross-fade, so the
// network stays connected to the galaxy it sits in. Wheel or + − moves along the scale;
// Tab glides to either end. Past the Gate Network the wheel and + − keep zooming in (MAP.zoom,
// a quarter closer a notch) until the view reaches a quarter beyond your farthest gate
// neighbour, never closer than 5 ly round you: a limit in light-years, so it is the same
// neighbourhood on every screen.
// sens: radians turned per pixel dragged (halved from 0.008 so a sliver view turns slowly).
// R: the map's orientation, a rotation matrix whose rows are the screen's right, down and
// toward-the-viewer axes in galaxy coordinates. It turns freely about the captain's own system.
const MAP = { sel: null, hover: null, u: 1, zoom: 1, goal: null, R: null, turned: [0, 0, 0], drag: null, proj: [], cache: null, sens: 0.002 };
// The starting view: turned half a radian, tipped 0.75 radians from straight down on the galactic plane.
function mapOrient(yaw = -0.5, pitch = 0.75) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [[c, -s, 0], [s * cp, c * cp, -sp], [s * sp, c * sp, cp]];
}
MAP.R = mapOrient();
const mapHome = () => { MAP.R = mapOrient(); MAP.turned = [0, 0, 0]; };
// Turns the map about one of the screen's own axes, like a trackball: ax 0 tips it (positive:
// the near side swings down), ax 1 turns it (positive: the near side swings right), ax 2 rolls
// it (positive: anticlockwise). No stops: it can go right over and upside down.
function mapTurn(ax, ang) {
  if (!ang) return;
  const R = MAP.R, c = Math.cos(ang), s = Math.sin(ang), [i, j] = ax === 0 ? [1, 2] : ax === 1 ? [0, 2] : [0, 1];
  const a = R[i], b = R[j];
  R[i] = a.map((v, k) => c * v + s * b[k]); R[j] = b.map((v, k) => -s * a[k] + c * v);
  // keep it a true rotation as small errors build up (Gram-Schmidt, third row the cross product)
  const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const r0 = n(R[0]), d = dot(r0, R[1]), r1 = n(R[1].map((v, k) => v - d * r0[k]));
  MAP.R = [r0, r1, [r0[1] * r1[2] - r0[2] * r1[1], r0[2] * r1[0] - r0[0] * r1[2], r0[0] * r1[1] - r0[1] * r1[0]]];
  MAP.turned[ax] += ang;
}
const MAP_HOPS = 7;
function mapData() {
  const c = MAP.cache;
  if (c && c.sys === G.sys && c.u === U) return c;
  const nodes = region(G.sys, MAP_HOPS, 450), o = stub(G.sys);
  let maxD = 8; for (const id of nodes) maxD = Math.max(maxD, dist3(stub(id), o));
  const near = new Set(Object.keys(G.visited)); for (const v of Object.keys(G.visited)) for (const e of links(v)) near.add(e.to);
  // background stars without gates, from the same density model
  const field = [], R0 = Math.min(60, maxD * 1.1), n = Math.ceil(R0 / CELL);
  const ox = Math.floor(o.x / CELL), oy = Math.floor(o.y / CELL), oz = Math.floor(o.z / CELL);
  for (let dx = -n; dx <= n; dx++) for (let dy = -n; dy <= n; dy++) for (let dz = -n; dz <= n; dz++) {
    const cx = ox + dx, cy = oy + dy, cz = oz + dz, r = RNG(hash32(U.seed, 'f', cx, cy, cz)), rho = posInfo((cx + 0.5) * CELL, (cy + 0.5) * CELL, (cz + 0.5) * CELL).rho;
    for (let k = Math.min(3, poisson(r, rho * CELL ** 3 * 0.02)); k > 0; k--) field.push({ x: (cx + r.f()) * CELL, y: (cy + r.f()) * CELL, z: (cz + r.f()) * CELL, b: r.range(0.15, 0.5) });
  }
  if (!U.galPts) U.galPts = sampleGalaxy(U.gal, 9000, RNG(hash32(U.seed, 'pts')));
  let nbD = 0; for (const e of links(G.sys)) nbD = Math.max(nbD, dist3(stub(e.to), o));
  return (MAP.cache = { sys: G.sys, u: U, nodes, set: new Set(nodes), maxD, nbD, near, field });
}
const isNear = sid => mapData().near.has(sid) || sid === G.sys;
function mapXf() {
  const side = VW > 900 ? 360 : 0, w = VW - side, h = VH;
  return { cx: w / 2, cy: h / 2 + 20, s: Math.min(w, h) * 0.42 };
}
function proj3(dx, dy, dz, k, cx, cy) {
  const [a, b, c] = MAP.R;
  return { x: cx + (a[0] * dx + a[1] * dy + a[2] * dz) * k, y: cy + (b[0] * dx + b[1] * dy + b[2] * dz) * k, d: c[0] * dx + c[1] * dy + c[2] * dz };
}
const mapSmooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// Pixels per light-year, interpolated on a log scale from the whole galaxy (u = 0) to the gate network (u = 1).
function mapK(t, D) { const kG = t.s / (U.gal.R * 1.15), kL = t.s / D.maxD; return kG * Math.pow(kL / kG, MAP.u) * MAP.zoom; }
// How much closer than the Gate Network the map may zoom: until it shows a quarter beyond
// your farthest gate neighbour, and never closer than 5 ly round you.
const MAP_STEP = 1.25;
function mapZoomMax(D = mapData()) { return Math.max(1, D.maxD / Math.max(5, D.nbD * 1.25)); }
// One notch of the wheel or one press of + −: dir +1 in, -1 out; du, the step along the scale
// from the galaxy to the Gate Network. In from the Gate Network zooms closer; out from close
// in comes back to the Gate Network before it fades out to the galaxy.
function mapZoomStep(dir, du) { mapZoomBy(dir, du); }
// The same, by part of a notch (n notches, + in), for a stick held over several frames.
function mapZoomBy(n, du) {
  MAP.goal = null;
  if (n > 0 && MAP.u >= 1) MAP.zoom = Math.min(mapZoomMax(), MAP.zoom * Math.pow(MAP_STEP, n));
  else if (n < 0 && MAP.zoom > 1) { MAP.zoom /= Math.pow(MAP_STEP, -n); if (MAP.zoom < 1 + 1e-6) MAP.zoom = 1; }
  else MAP.u = clamp(MAP.u + n * du, 0, 1);
}
// The view the map is in, or gliding to: 1 the Gate Network, 0 the Whole Galaxy. Tab turns
// back from where the map is heading, so a quick second press reverses the glide.
function mapView() { return MAP.goal != null ? MAP.goal : MAP.u > 0.5 ? 1 : 0; }
function mapToggle() { MAP.goal = 1 - mapView(); }
// A round length of light-years, close to the target length in ly.
function niceLy(raw) { const p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 2 ? 1 : f < 5 ? 2 : 5) * p; }
// Orange-style crosshair mark, used for the galactic core.
function mapCross(x, y, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 15, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 15, y); ctx.moveTo(x, y - 15); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 15); ctx.stroke();
}
// Edge arrow pointing at an off-screen map point. The map is drawn left of the side panel,
// so the arrow is kept inside that area, centred where mapXf centres it. Returns false if the
// point is inside the area (the caller then draws it in place).
function mapEdge(sx, sy, col, label, cross = false) {
  const m = 40, side = VW > 900 ? 360 : 0, W = VW - side, cx = W / 2, cy = VH / 2 + 20;
  const x0 = m, x1 = W - m, y0 = m, y1 = VH - m;
  if (sx > x0 && sx < x1 && sy > y0 && sy < y1) return false;
  const dx = sx - cx, dy = sy - cy, L = Math.hypot(dx, dy) || 1e-6, ux = dx / L, uy = dy / L;
  const tx = ux > 1e-9 ? (x1 - cx) / ux : ux < -1e-9 ? (x0 - cx) / ux : Infinity;
  const ty = uy > 1e-9 ? (y1 - cy) / uy : uy < -1e-9 ? (y0 - cy) / uy : Infinity;
  const k = Math.min(tx, ty), x = cx + ux * k, y = cy + uy * k, a = Math.atan2(uy, ux);
  ctx.fillStyle = col;
  if (cross) mapCross(x, y, col); else { poly([[1, 0], [-0.6, 0.6], [-0.6, -0.6]], x, y, a, 10); ctx.fill(); }
  if (label) { // label set inward from the marker, so it stays on screen
    ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif';
    ctx.textAlign = ux < -0.5 ? 'left' : ux > 0.5 ? 'right' : 'center';
    ctx.fillText(label, ux < -0.5 ? x + 24 : ux > 0.5 ? x - 24 : x, Math.abs(ux) > 0.5 ? y + 4 : y + (uy > 0 ? -18 : 18));
  }
  return true;
}
// Gate links: degraded ones by condition (red, orange); the rest by gate class, so the dense
// core's great gates (class 3, violet) stand out. The stars of a multiple-star group hang off
// their host star on dotted spokes.
function mapLinkStyle(e, c, local) {
  if (local) return { col: 'rgba(201,182,255,0.4)', w: 1, dash: [2, 3] };
  if (c <= 0.02) return { col: 'rgba(90,90,100,0.3)', w: 1, dash: [3, 4] };
  if (c < 0.3) return { col: 'rgba(255,106,90,0.6)', w: 1.2, dash: [4, 4] };
  if (c < 0.55) return { col: 'rgba(255,179,90,0.5)', w: 1.2, dash: [] };
  if (e.cls === 3) return { col: 'rgba(201,182,255,0.7)', w: 2.4, dash: [] };
  if (e.cls === 2) return { col: 'rgba(150,160,200,0.38)', w: 1.4, dash: [] };
  return { col: 'rgba(150,160,200,0.2)', w: 1, dash: [] };
}
function drawMap() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, VW, VH);
  UI.mapViewButton();
  // a glide either way starts from the whole Gate Network, so any extra zoom eases off with it
  if (MAP.goal != null) { MAP.u += (MAP.goal - MAP.u) * 0.12; MAP.zoom = 1 + (MAP.zoom - 1) * 0.8; if (Math.abs(MAP.goal - MAP.u) < 0.003) { MAP.u = MAP.goal; MAP.zoom = 1; MAP.goal = null; } }
  const D = mapData();
  MAP.zoom = clamp(MAP.zoom, 1, mapZoomMax(D)); // a new system may have nearer neighbours
  const t = mapXf(), o = stub(G.sys), k = mapK(t, D);
  const P3 = p => proj3(p.x - o.x, p.y - o.y, p.z - o.z, k, t.cx, t.cy);
  const cloudA = 1 - mapSmooth((MAP.u - 0.5) / 0.4), netA = mapSmooth((MAP.u - 0.3) / 0.4);
  MAP.proj = [];
  // the galaxy: its stars, the empires' homeworlds, and the core it turns about
  if (cloudA > 0.01) {
    for (const p of U.galPts) { const q = P3(p); ctx.globalAlpha = p.b * 0.55 * cloudA; ctx.fillStyle = p.c; ctx.fillRect(q.x, q.y, 1.3, 1.3); }
    for (const sp of EMPIRES) if (U.homes[sp] && G.codex[sp]) { const q = P3(stub(U.homes[sp])); ctx.globalAlpha = cloudA; ctx.fillStyle = SP[sp].color; ctx.fillRect(q.x - 2, q.y - 2, 4, 4); }
    ctx.globalAlpha = 1;
  }
  // the core's glow, under everything else; its crosshair is drawn last, further down
  const C = P3({ x: 0, y: 0, z: 0 }), coreLy = dist3(o, { x: 0, y: 0, z: 0 }), gl = Math.max(6, U.gal.R * 0.07 * k);
  if (cloudA > 0.01) { const g = ctx.createRadialGradient(C.x, C.y, 0, C.x, C.y, gl * 2.2); g.addColorStop(0, `rgba(255,220,170,${0.5 * cloudA})`); g.addColorStop(1, 'rgba(255,200,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(C.x, C.y, gl * 2.2, 0, TAU); ctx.fill(); }
  // visited systems: always visible, so the explored patch shows against the whole galaxy
  ctx.globalAlpha = 1; ctx.fillStyle = '#7ff6ff';
  for (const v of Object.keys(G.visited)) { const q = P3(stub(v)); ctx.fillRect(q.x - 1, q.y - 1, 2, 2); }
  // your network's own extent, as a halo, so it shows even when too small to draw node by node
  const halo = Math.max(8, Math.min(D.maxD * k, 400));
  if (netA < 0.99) { const g = ctx.createRadialGradient(t.cx, t.cy, 0, t.cx, t.cy, halo); g.addColorStop(0, `rgba(201,182,255,${0.45 * (1 - netA)})`); g.addColorStop(1, 'rgba(201,182,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.cx, t.cy, halo, 0, TAU); ctx.fill(); }
  // the gate network
  if (netA > 0.01) {
    for (const f of D.field) { const p = P3(f); ctx.globalAlpha = f.b * netA; ctx.fillStyle = '#c8d2ee'; ctx.fillRect(p.x, p.y, 1.2, 1.2); }
    const pts = new Map(); for (const id of D.nodes) { const s = stub(id), p = P3(s); p.id = id; p.s = s; pts.set(id, p); }
    ctx.globalAlpha = netA;
    for (const id of D.nodes) for (const e of links(id)) {
      if (e.to < id || !D.set.has(e.to)) continue;
      // a multiple-star group: a dotted spoke from each star to its host star, not every crawl
      if (e.crawl && !(id === e.hub || e.to === e.hub)) continue;
      const a = pts.get(id), b = pts.get(e.to), known = D.near.has(id) || D.near.has(e.to), st = mapLinkStyle(e, known ? linkCond(e.key) : 1, e.local);
      ctx.strokeStyle = st.col; ctx.lineWidth = st.w; ctx.setLineDash(st.dash);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
    }
    if (G.route.length) { ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = 3; ctx.beginPath(); let p = pts.get(G.sys); ctx.moveTo(p.x, p.y); for (const id of G.route) { const q = pts.get(id); if (!q) break; ctx.lineTo(q.x, q.y); } ctx.stroke(); }
    const jobSys = new Set(G.jobs.map(j => j.sys != null ? j.sys : j.to ? j.to.slice(0, j.to.lastIndexOf(':')) : null));
    const evSys = new Set(G.events.filter(e => G.known[e.id] != null && (evtActive(e) || e.type === 'war')).map(e => e.sys));
    const order = [...pts.values()].sort((a, b) => a.d - b.d), depthK = 1 / (D.maxD * 2);
    ctx.textAlign = 'center';
    for (const p of order) {
      const id = p.id, vis = G.visited[id] != null, near = D.near.has(id), pol = polOf(id), f = clamp(0.75 + p.d * depthK, 0.4, 1.2);
      // drop-line to your plane shows height above or below it
      const base = proj3(p.s.x - o.x, p.s.y - o.y, 0, k, t.cx, t.cy);
      ctx.globalAlpha = netA; ctx.strokeStyle = 'rgba(120,140,190,0.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(base.x, base.y); ctx.stroke();
      const col = pol.owner && (vis || near) ? orgColor(pol.owner) : '#8d95a8';
      if (pol.owner && (vis || near)) { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16 * f); g.addColorStop(0, col + '40'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = netA; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 16 * f, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = clamp(f, 0.35, 1) * netA; ctx.fillStyle = vis ? col : '#05060d'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      const r0 = (pol.status === 'core' && (vis || near) ? 6 : 4.2) * f;
      if (p.s.rogue) { poly([[1, 0], [0, 1], [-1, 0], [0, -1]], p.x, p.y, 0, r0); ctx.fill(); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, r0, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.globalAlpha = netA;
      if (evSys.has(id)) { ctx.fillStyle = '#ffcf5a'; ctx.font = '800 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillText('!', p.x + 9, p.y - 5); }
      if (jobSys.has(id)) { ctx.strokeStyle = '#ffe28a'; poly([[1, 0], [0, 1], [-1, 0], [0, -1]], p.x, p.y, 0, 10); ctx.stroke(); }
      if (vis && SYS(id).locs.some(l => G.hints[l.id] && G.looted[l.id] == null)) { ctx.fillStyle = '#bbb'; ctx.fillRect(p.x - 12, p.y + 4, 4, 4); }
      if (id === G.sys) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 10 + 3 * Math.sin(performance.now() / 300), 0, TAU); ctx.stroke(); }
      if (MAP.sel === id || MAP.hover === id) { ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, TAU); ctx.stroke(); }
      if (netA > 0.5 && (vis || near || MAP.hover === id || MAP.sel === id)) { ctx.font = (vis ? '700 ' : '500 ') + '11px "LL Figures", "Alegreya Sans", sans-serif'; ctx.fillStyle = vis ? '#dfe6f5' : 'rgba(170,180,200,0.6)'; ctx.fillText(sysName(p.s), p.x, p.y + 18); }
      if (netA > 0.5) MAP.proj.push(p);
    }
    ctx.globalAlpha = 1;
  }
  // you, at the centre, while the galaxy is in view
  if (netA < 0.6) { const pulse = 10 + 4 * Math.sin(performance.now() / 300); ctx.globalAlpha = 1 - netA; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(t.cx, t.cy, pulse, 0, TAU); ctx.moveTo(t.cx - 22, t.cy); ctx.lineTo(t.cx - 6, t.cy); ctx.moveTo(t.cx + 6, t.cy); ctx.lineTo(t.cx + 22, t.cy); ctx.stroke(); ctx.globalAlpha = 1; }
  // The galactic core, marked in both views, in front of your own system or behind it: an orange
  // crosshair on its true spot when on screen, otherwise on the map's edge in its direction.
  // Drawn after the gate network, so no system or link covers it.
  const coreTxt = `Galactic core · ${fmt(coreLy)} ly away`, pa = 0.75 + 0.2 * Math.sin(performance.now() / 400), mk = `rgba(255,150,50,${pa})`;
  ctx.globalAlpha = 1; ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif';
  if (!mapEdge(C.x, C.y, mk, coreTxt, true)) {
    mapCross(C.x, C.y, mk);
    ctx.fillStyle = 'rgba(255,190,120,0.95)'; ctx.textAlign = 'center'; ctx.fillText(coreTxt, C.x, C.y + 28);
  }
  // scale bar, about 110 px long
  const ly = niceLy(110 / k), w = ly * k;
  ctx.globalAlpha = 1; ctx.strokeStyle = '#9aa3b5'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(24, VH - 30); ctx.lineTo(24 + w, VH - 30); ctx.stroke();
  ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#9aa3b5'; ctx.fillText(`${fmt(ly)} light-years`, 24, VH - 38);
  if (MAP.u > 0.5) {
    mapTitle('Gate Network', `${D.nodes.length} gated systems within ${MAP_HOPS} jumps. Drag or arrows to turn, Q/E to roll, Home to level; click a system, wheel in to look closer or out to see the galaxy.`, 'Violet lines: great gates. Dotted spokes: stars sharing one map, a crawl apart. Orange and red: degraded links.');
  } else {
    const g = U.gal, total = gatedTotal(), seen = Math.max(1, Object.keys(G.visited).length);
    mapTitle(`${GALTYPE[g.cfg.type].n} galaxy · ${fmtBig(g.N)} stars`, `About ${fmtBig(total)} gated systems. You have visited ${seen}: one in ${fmtBig(total / seen)}.`, `About ${fmt(g.R * 2)} light-years across, and you are ${fmt(coreLy)} ly from its core. Drag to turn about your own system.`);
  }
}
function mapTitle(a, b, c) {
  ctx.textAlign = 'left'; ctx.font = '800 22px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = '#eef3ff'; ctx.fillText(a, 20, 34);
  const w = VW - (VW > 900 ? 400 : 40);
  ctx.font = '700 13px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = '#9aa3b5'; wrapClip(b, 20, 54, w);
  if (c) { ctx.fillStyle = 'rgba(201,182,255,0.75)'; wrapClip(c, 20, 72, w); }
}
function mapPick(mx, my) { let b = null, bd = 18; for (const p of MAP.proj) { const d = hyp(p.x - mx, p.y - my); if (d < bd) { bd = d; b = p.id; } } return b; }
// ---------- gate transit ----------
// Drawn over the world while F.transit runs: a flash as the ship enters the ring, the throat of
// the gate (rings rushing past, the day counter climbing through the crossing), then a fade
// out onto the new system.
const TUNNEL_STREAKS = (() => { const r = RNG(4242); return Array.from({ length: 110 }, () => ({ a: r.range(0, TAU), p: r.range(0, 1), v: r.range(0.6, 1.4), w: r.range(0.6, 2.2), c: r.chance(0.3) })); })();
function drawTransit() {
  const tr = F.transit; if (!tr) return;
  const { IN, TUN, OUT } = TRANSIT, t = tr.t;
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const a = t < IN ? smooth((t / IN - 0.45) / 0.55) : t < IN + TUN ? 1 : 1 - smooth((t - IN - TUN) / OUT);
  const prog = smooth((t - IN) / (TUN * 0.8)); // the count finishes with a beat left to read it
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (a > 0) {
    const cx = VW / 2, cy = VH / 2, M = hyp(VW, VH) / 2, tt = t * (0.9 + 1.6 * Math.sin(Math.PI * clamp((t - IN) / TUN, 0, 1)));
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = '#04030c'; ctx.fillRect(0, 0, VW, VH);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, M * 0.6);
    glow.addColorStop(0, 'rgba(235,225,255,0.85)'); glow.addColorStop(0.08, tr.col + '88'); glow.addColorStop(0.45, 'rgba(90,60,160,0.18)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, VW, VH);
    // rings of the throat rushing past
    for (let i = 0; i < 16; i++) {
      const z = ((i / 16) + tt * 0.9) % 1, r = Math.pow(z, 2.6) * M * 1.25 + 4;
      ctx.strokeStyle = i % 3 ? 'rgba(201,182,255,' + (z * 0.55).toFixed(3) + ')' : tr.col; ctx.globalAlpha = a * (i % 3 ? 1 : z * 0.7);
      ctx.lineWidth = 1 + z * 4; ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.92, 0, 0, TAU); ctx.stroke();
    }
    // streaks
    ctx.globalAlpha = a; ctx.lineCap = 'round';
    for (const s of TUNNEL_STREAKS) {
      const z = (s.p + tt * 0.55 * s.v) % 1, r1 = Math.pow(z, 2.2) * M, r2 = r1 * (1.08 + 0.35 * z);
      ctx.strokeStyle = s.c ? tr.col : 'rgba(225,215,255,' + (0.25 + z * 0.6).toFixed(3) + ')'; ctx.lineWidth = s.w * (0.4 + z * 1.6);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1); ctx.lineTo(cx + Math.cos(s.a) * r2, cy + Math.sin(s.a) * r2); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    // the ship, holding still while the gate does the work
    const h = HULL[P.hull], sz = Math.max(14, P.size * 1.6);
    const fl = sz * (0.9 + R.f() * 0.5); ctx.fillStyle = '#9fe0ff'; ctx.globalAlpha = a * 0.85; poly([[-0.7, 0.25], [-0.7 - fl / sz, 0], [-0.7, -0.25]], cx, cy + 70, -Math.PI / 2, sz); ctx.fill();
    ctx.globalAlpha = a; poly(SHAPES[h.shape], cx, cy + 70, -Math.PI / 2, sz); ctx.fillStyle = h.col; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    // readout: day counter, route, progress and arrival day
    const day = tr.d0 + tr.days * prog, inside = Math.min(tr.days, Math.floor(tr.days * prog + 1e-6));
    // soft elliptical backing so the text reads over the rings (a squashed circle: no hard edges)
    const back = ctx.createRadialGradient(0, 0, 0, 0, 0, 280); back.addColorStop(0, 'rgba(4,3,12,0.78)'); back.addColorStop(0.6, 'rgba(4,3,12,0.45)'); back.addColorStop(1, 'rgba(4,3,12,0)');
    ctx.save(); ctx.translate(cx, cy - 76); ctx.scale(1, 0.56); ctx.fillStyle = back; ctx.beginPath(); ctx.arc(0, 0, 280, 0, TAU); ctx.fill(); ctx.restore();
    ctx.globalAlpha = a * smooth((t - IN * 0.6) / (IN * 0.6));
    ctx.textAlign = 'center'; ctx.fillStyle = '#c9b6ff'; ctx.font = '700 17px "LL Figures","Alegreya Sans",system-ui,sans-serif';
    ctx.fillText(`${SYS(tr.from).name}  →  ${SYS(tr.to).name}`, cx, cy - 128);
    ctx.fillStyle = '#f2eeff'; ctx.font = '800 46px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillText(`Day ${Math.floor(day)}`, cx, cy - 80);
    const bw = 260, bx = cx - bw / 2, by = cy - 62;
    ctx.fillStyle = 'rgba(201,182,255,0.2)'; ctx.fillRect(bx, by, bw, 4); ctx.fillStyle = tr.col; ctx.fillRect(bx, by, bw * prog, 4);
    ctx.font = '700 15px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = 'rgba(220,214,245,0.85)';
    ctx.fillText(`${tr.hyper ? 'In hyperspace, at hyperlight' : 'In the throat of the gate'} · day ${Math.max(1, inside)} of ${tr.days}`, cx, cy - 36);
    ctx.fillText(`Left day ${tr.d0.toFixed(1)} · arriving day ${(tr.d0 + tr.days).toFixed(1)}`, cx, cy - 16);
    ctx.restore();
  }
  // white flash at the moments of entry and exit
  const fl = Math.max(0, 1 - Math.abs(t - IN) / 0.16) * 0.9 + Math.max(0, 1 - Math.abs(t - IN - TUN) / 0.2) * 0.6;
  if (fl > 0) { ctx.fillStyle = `rgba(235,228,255,${clamp(fl, 0, 1)})`; ctx.fillRect(0, 0, VW, VH); }
}
