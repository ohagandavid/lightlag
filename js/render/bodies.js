'use strict';
// Drawing: planets, rogue planets, and black holes.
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
  if (!star && !astra) return drawRogue(l, p);
  const s = w2s(p.x, p.y), rr = l.radius * CAM.z;
  if (s.x < -rr * 2 || s.y < -rr * 2 || s.x > VW + rr * 2 || s.y > VH + rr * 2) return;
  if (astra) return astraOrb(l, s.x, s.y, rr, Math.atan2(-p.y, -p.x), !star);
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
