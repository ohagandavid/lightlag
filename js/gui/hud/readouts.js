'use strict';
// GUI: HUD readouts: the target box, and the map of a multiple-star group.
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
// The three rows of hints at the lower right, and their width: they leave room for the ship's readouts on the left
// and for the prompt above.
const hintWidth = () => VW - readoutWidth() - 46;
function hintRows() {
  const grav = PAD.last ? '' : ` · ${keyHint('G')} Toggle gravitic assist`;
  return [hudHints(),
    `${keyHint('M')} Gate map · ${keyHint('I')} Captain’s console · ${keyHint('N')} Cycle destination · ${keyHint('Z')} Toggle autopilot`,
    `${keyHint('H')} Hail · ${keyHint('C')} Scan${grav} · ${keyHint('Tab')} Cycle target · ${keyHint('Esc')} Menu`];
}
// The target box's plate and lines: under the ship's name, its organisation alone, then its role, HOSTILE, dark, and the distance
// packed into as few lines as fit (only a name is ever cut short, when it is drawn). 58 px high, and 16 more for each line under the name.
function targetPlan(t, ms) {
  const room = ms - 16, rows = [];
  const facts = [t.role, hostileTo(t, P) ? 'HOSTILE' : '', transponder(t) === false ? 'dark' : '', fmt(hyp(t.x - P.x, t.y - P.y))].filter(Boolean);
  ctx.save(); ctx.font = HUD_FONT(700);
  for (const f of facts) { const i = rows.length - 1, s = i >= 0 ? `${rows[i]} · ${f}` : f; if (i >= 0 && ctx.measureText(s).width <= room) rows[i] = s; else rows.push(f); }
  ctx.restore();
  return { x: VW - ms - 14, y: 14 + ms + 10, w: ms, h: 58 + 16 * (1 + rows.length), rows, room };
}
// The target box under the minimap, the key strip and the gravitic gate arrows.
function drawTargetBox(s, st) {
  const ms = Math.min(210, VW * 0.26), my = 14;
  if (hudOn('tactical')) { const w = nRole('tactician') ? Math.max(ms, Math.min(280, VW * 0.4)) : ms; drawTacBox(VW - w - 14, my + ms + 10, w); }
  else if (F.target && !F.target.dead) {
    const t = F.target, b = targetPlan(t, ms), x = b.x + 8, bars = b.y + 28 + 16 * (1 + b.rows.length);
    ctx.fillStyle = 'rgba(6,9,20,0.78)'; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.textAlign = 'left'; ctx.fillStyle = SP[t.fac].color; ctx.font = '800 13px "LL Figures","Alegreya Sans",system-ui,sans-serif'; wrapClip(t.name, x, b.y + 18, b.room);
    ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = '#b9c3d8'; wrapClip(orgName(t.org), x, b.y + 34, b.room);
    b.rows.forEach((r, i) => ctx.fillText(r, x, b.y + 50 + 16 * i));
    ctx.fillStyle = '#3d8fd6'; ctx.fillRect(x, bars, b.room * clamp(t.shield / (t.maxShield || 1), 0, 1), 6);
    ctx.fillStyle = '#d6763d'; ctx.fillRect(x, bars + 12, b.room * clamp(t.armor / t.maxArmor, 0, 1), 6);
  }
  ctx.textAlign = 'right'; ctx.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; ctx.fillStyle = 'rgba(200,210,230,0.55)';
  hintRows().forEach((t, i) => ctx.fillText(t, VW - 14, VH - 46 + 16 * i, hintWidth()));
  // gravitic assist: gates are invisible to the eye, so mark them off-screen too
  if (G.grav) for (const l of s.locs) if (l.type === 'gate' && l !== F.nav) { const p = locPos(l, G.day); if (hyp(p.x - P.x, p.y - P.y) < st.radar * 2.2) edgeArrow(p.x, p.y, 'rgba(201,182,255,0.55)', ''); }
}
