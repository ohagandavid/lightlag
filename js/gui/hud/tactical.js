'use strict';
// GUI: how the tactical and mining HUDs are drawn.
// The status line's warning while the ship flies dark.
const xpdrStatus = () => xpdrOn() ? '' : `Transponder off ${keyHint('P')}`;
const HUD_FONT = w => `${w} 12px "LL Figures","Alegreya Sans",system-ui,sans-serif`;
// Corner brackets round a point on screen.
function hudBracket(x, y, r, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, bx = x + Math.cos(a) * r, by = y + Math.sin(a) * r; ctx.beginPath(); ctx.moveTo(bx - Math.cos(a) * 6, by); ctx.lineTo(bx, by); ctx.lineTo(bx, by - Math.sin(a) * 6); ctx.stroke(); }
}
// The Mining HUD's tags: brackets and names on screen, arrows at the edge for derelicts off it.
function drawMineTags() {
  const tags = mineTags(); if (!tags.length) return;
  ctx.font = HUD_FONT(700); ctx.textAlign = 'center';
  for (const t of tags) {
    const wx = t.roid ? t.roid.x : t.x, wy = t.roid ? t.roid.y : t.y, p = w2s(wx, wy);
    const r = (t.roid ? t.roid.r : (t.loc.radius || 20)) * CAM.z + 7;
    if (p.x < -r || p.y < -r || p.x > VW + r || p.y > VH + r) { if (t.loc) edgeArrow(wx, wy, t.col, t.label); continue; }
    hudBracket(p.x, p.y, r, t.col);
    ctx.fillStyle = t.col; ctx.fillText(t.label, p.x, p.y - r - 5);
  }
  ctx.textAlign = 'left';
}
// A row of the readout: 38 px, and 12 more for each of its intel and manners lines.
const tacRowH = r => 38 + (r.intel ? 12 : 0) + (r.manners ? 12 : 0);
// The Tactical HUD's readout: one block per ship, the target first. Returns its height.
function drawTacBox(tx, ty, w) {
  const rows = tacRows(); if (!rows.length) return 0;
  const room = Math.max(1, Math.floor((VH - ty - 60) / 50));
  const shown = rows.slice(0, room), more = rows.length - shown.length;
  const h = shown.reduce((a, r) => a + tacRowH(r), 0) + (more ? 16 : 0) + 6;
  ctx.fillStyle = 'rgba(6,9,20,0.78)'; ctx.fillRect(tx, ty, w, h);
  let y = ty + 4;
  shown.forEach((r, i) => {
    const e = r.e;
    ctx.fillStyle = r.col; ctx.fillRect(tx, y, 3, tacRowH(r) - 6);
    if (i === 0 && e === F.target) { ctx.strokeStyle = r.col; ctx.lineWidth = 1; ctx.strokeRect(tx + 0.5, y - 1.5, w - 1, tacRowH(r) - 6 + 3); }
    ctx.textAlign = 'left'; ctx.font = HUD_FONT(800); ctx.fillStyle = r.col;
    wrapClip(e.name, tx + 8, y + 12, w * 0.55);
    ctx.textAlign = 'right'; ctx.font = HUD_FONT(700); ctx.fillStyle = '#b9c3d8';
    ctx.fillText(`${r.side === 'wild' ? 'wildlife' : r.dark ? 'transponder off' : e.role} · ${fmt(r.dist)}`, tx + w - 6, y + 12);
    ctx.fillStyle = '#3d8fd6'; ctx.fillRect(tx + 8, y + 18, (w - 16) * clamp(e.shield / (e.maxShield || 1), 0, 1), 4);
    ctx.fillStyle = '#d6763d'; ctx.fillRect(tx + 8, y + 25, (w - 16) * clamp(e.armor / e.maxArmor, 0, 1), 4);
    if (r.intel) {
      const I = r.intel; ctx.textAlign = 'left'; ctx.fillStyle = I.hot ? '#ffb0a0' : '#9aa3b5';
      wrapClip(`Power ${I.power}% · ${I.weapon}, ${I.hot ? 'hot' : 'cold'}${I.missiles ? ` · ${I.missiles} missile${I.missiles > 1 ? 's' : ''}` : ''}`, tx + 8, y + 42, w - 16);
    }
    if (r.manners) { ctx.textAlign = 'left'; ctx.fillStyle = '#ffd28a'; wrapClip(r.manners, tx + 8, y + (r.intel ? 54 : 42), w - 16); }
    y += tacRowH(r);
  });
  if (more) { ctx.textAlign = 'left'; ctx.font = HUD_FONT(700); ctx.fillStyle = '#9aa3b5'; ctx.fillText(`+${more} more`, tx + 8, y + 10); }
  ctx.textAlign = 'left';
  return h;
}
// The HUD keys, once there is something to name: a line above the key strip.
function hudHints() {
  const out = [];
  if (hasHud('tactical')) out.push(`${keyHint('T')} Toggle tactical HUD`);
  if (hasHud('mining')) out.push(`${keyHint('O')} Toggle mining HUD`);
  out.push(`${keyHint('P')} Toggle transponder`);
  return out.join(' · ');
}
