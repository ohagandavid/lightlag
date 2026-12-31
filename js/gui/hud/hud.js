'use strict';
// GUI: the flight HUD: bars, messages, arrows, and the docking prompt.
// The Power bar's label says when the shields are drawing on it.
const shieldsLabel = () => P.shOff ? 'Shields off' : 'Shields';
const powerLabel = () => P.charging ? 'Power · Shields charging' : 'Power';
// Who is flying: the ship's computer, or the pilot by name.
const helmLabel = () => F.auto ? `AUTOPILOT${helmsman() ? `: ${helmsman().name}` : ''}` : '';
function bar(x, y, w, h, v, max, col, label) {
  ctx.fillStyle = 'rgba(10,14,28,0.7)'; ctx.fillRect(x, y, w, h);
  const fill = w * clamp(v / max, 0, 1);
  if (astra) {
    const tint = ctx.createLinearGradient(x, y, x + w, y);
    tint.addColorStop(0, col + '37'); tint.addColorStop(1, col + '85');
    ctx.fillStyle = tint; ctx.fillRect(x, y, fill, h);
    ctx.fillStyle = col; ctx.fillRect(x, y + h - 2, fill, 2);
    for (let i = 1; i < 10; i++) {
      ctx.fillStyle = '#030711b0'; ctx.fillRect(x + w * i / 10, y + h - 3, 1.5, 3);
    }
  } else { ctx.fillStyle = col; ctx.fillRect(x, y, fill, h); }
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
  if (F.dead) return null;
  if (F.spool) return `Hyperdrive spooling: ${Math.max(0, SPOOL - F.spool.t).toFixed(1)} s · Shields down · Helm locked`;
  const it = nearestInteract();
  if (!it) return null;
  let t;
  if (it.type === 'gate') t = it.links.length > 1 ? `${keyHint('J')} ${it.name}: choose a destination` : `${keyHint('J')} Jump to ${SYS(it.links[0]).name} · link ${gateLine(it.links[0])}`;
  else if (relSpeed(it) > 170) t = `Too fast to ${it.type === 'derelict' ? 'board' : 'dock'} (${Math.round(relSpeed(it))} / 170)`;
  else t = `${keyHint('F')} ${it.type === 'derelict' ? 'Board' : it.settle ? 'Dock at' : groundless(it) ? 'Orbit' : 'Land on'} ${locName(it)}`;
  return t;
}
// Where the prompt stands: at least 8 px right of the bars of shields, hull, and power and 14 px inside the window, in the middle where
// that is clear, and on 2 lines (broken at its spaces) where one is too long for the room. While the hyperdrive spools its plate is
// measured for the widest seconds, so it keeps one width. { lines, x, y, w, h } or null.
const PROMPT_FONT = '800 16px "LL Figures","Alegreya Sans",system-ui,sans-serif';
function promptPlan() {
  const t = hudPrompt(); if (!t) return null;
  const left = 18 + Math.min(280, VW * 0.35) + 8, room = VW - 14 - left, words = t.split(' '), model = (F.spool ? t.replace(/\d+\.\d/, '0.0') : t).split(' ');
  ctx.save(); ctx.font = PROMPT_FONT;
  const wide = s => ctx.measureText(s).width, groups = [[0]];
  if (wide(model.join(' ')) + 30 > room) {
    for (let i = 1; i < words.length; i++) { const g = groups[groups.length - 1]; if (wide(g.concat(i).map(j => model[j]).join(' ')) + 30 <= room) g.push(i); else groups.push([i]); }
  } else for (let i = 1; i < words.length; i++) groups[0].push(i);
  const w = Math.max(...groups.map(g => wide(g.map(j => model[j]).join(' '))), 0) + 30, h = 12 + 20 * groups.length;
  ctx.restore();
  return { lines: groups.map(g => g.map(j => words[j]).join(' ')), x: Math.min(Math.max(VW / 2 - w / 2, left), Math.max(left, VW - 14 - w)), y: VH - 58 - h, w, h };
}
// The lines at the top left, each { t, y, font, col } (the day's line may end in the transponder's word, tail,
// drawn after a gap), and the three under the bars. drawHUD draws them and hudBoxes measures them.
const SYS_FONT = '700 13px "LL Figures","Alegreya Sans",system-ui,sans-serif';
function sysLines(s) {
  const day = `Day ${G.day.toFixed(1)}${G.grav ? '' : `   ·   Gravitic assist disabled ${keyHint('G')}`}`, x = xpdrStatus(), out = [
    { t: s.name, y: 34, font: '800 22px "LL Figures","Alegreya Sans",system-ui,sans-serif', col: '#eef3ff' },
    { t: `${s.owner ? orgName(s.owner) : STATUSN[s.status]}${s.govs.length > 1 ? ` (+${s.govs.length - 1} rival government${s.govs.length > 2 ? 's' : ''})` : ''}${s.capital ? ' · capital' : ''}${s.den ? ' · raider den' : ''} · ${starLabel(s)}${s.nebName ? ' · in the ' + s.nebName : ''}`, y: 54, font: SYS_FONT, col: s.owner ? orgColor(s.owner) : '#9aa3b5' },
    { t: x ? `${day}   ·   ${x}` : day, y: 72, font: SYS_FONT, col: '#9aa3b5', head: day, tail: x }];
  if (G.route.length) out.push({ t: `Route: ${plural(G.route.length, 'jump')}, ${plural(routeDays(), 'day')} to ${SYS(G.route[G.route.length - 1]).name}${G.stops.length > 1 ? `, next stop ${SYS(G.stops[0]).name}` : ''}`, y: 90, font: SYS_FONT, col: '#c9b6ff' });
  else if (G.hyper && G.hyper !== G.sys) out.push({ t: `Hyperdrive: ${SYS(G.hyper).name}, ${plural(hyperDays(G.sys, G.hyper), 'day')}${capOf() ? ` · ${keyHint('J')} Jump away from gates` : ' (capital ships only)'}`, y: 90, font: SYS_FONT, col: '#c9b6ff' });
  return out;
}
// The three keep to this width, and the hints at the lower right (readouts.js) to what they leave.
const readoutWidth = () => Math.min(500, VW * 0.45);
function statLines() {
  const by = VH - 128, L = launcher(), n = magCount(), k = G.p.mag[G.p.msel] ? G.p.msel : MKINDS.find(x => G.p.mag[x]);
  return [
    { t: `${fmt(G.p.credits)} cr   ·   Cargo ${cargoUsed()}/${P.st.cargo}   ·   Crew ${crewCount()}/${P.st.berths} (morale ${Math.round(G.p.morale)})`, y: by + 80, font: SYS_FONT, col: '#dfe6f5' },
    { t: `Speed ${Math.round(hyp(P.vx, P.vy))}${F.auto ? `   ·   ${helmLabel()}` : ''}${INPUT.mouseAim ? '   ·   mouse aim' : ''}${F.flip ? (F.flip.burn ? '   ·   REVERSE BURN' : F.flip.t >= FLIP_HOLD ? '   ·   FLIPPING' : '') : ''}`, y: by + 98, font: SYS_FONT, col: '#dfe6f5' },
    { t: `Missiles ${n}/${L.mag}${k ? `: ${G.p.mag[k]} ${kindName(k)} (${keyHint('X')} Fire salvo · ${keyHint('B')} Choose missile)${F.mcd > 0 ? ' · reloading' : ''}` : ''}${flakCount() ? `   ·   Flak ×${flakCount()}` : ''}`, y: by + 116, font: SYS_FONT, col: n ? '#ffcf8a' : '#7d8597' }];
}
function drawHUD() {
  const st = P.st, s = SYS(G.sys);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const marks = tacMarks();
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
  // Keep the readouts legible when the camera passes over a sun.
  if (astra) {
    ctx.save();
    const veil = ctx.createLinearGradient(0, 0, 0, VH);
    veil.addColorStop(0, '#020615d9'); veil.addColorStop(Math.min(0.46, 122 / VH), 'transparent');
    veil.addColorStop(Math.max(0.54, 1 - 172 / VH), 'transparent'); veil.addColorStop(1, '#020615d9');
    ctx.fillStyle = veil; ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
  }
  drawMarks(marks); // over the veil, under the readouts
  // top-left: system
  ctx.textAlign = 'left';
  for (const l of sysLines(s)) {
    ctx.font = l.font; ctx.fillStyle = l.col; ctx.fillText(l.head || l.t, 18, l.y);
    if (l.tail) { ctx.fillStyle = '#ffb35a'; ctx.fillText(l.tail, 18 + ctx.measureText(l.t.slice(0, l.t.length - l.tail.length)).width, l.y); }
  }
  // messages
  ctx.font = FEED_FONT;
  let y = 124;
  for (const m of F.msgs) { const age = F.t - m.t; if (age > 14) continue; ctx.globalAlpha = clamp(1.6 - age / 10, 0, 1); ctx.fillStyle = 'rgba(4,6,14,0.55)'; ctx.fillRect(14, y - 15, feedLineW(m.text) + 10, 20); ctx.fillStyle = m.col; wrapClip(m.text, 19, y, feedWidth()); y += 22; }
  ctx.globalAlpha = 1;
  // bottom-left bars
  const bx = 18, by = VH - 128, bw = Math.min(280, VW * 0.35);
  bar(bx, by, bw, 18, P.shield, st.maxShield, '#3d8fd6', shieldsLabel());
  bar(bx, by + 22, bw, 18, P.armor, st.maxArmor, '#d6763d', 'Hull');
  bar(bx, by + 44, bw, 18, P.energy, st.energyMax, '#b4c94a', powerLabel());
  for (const l of statLines()) { ctx.font = l.font; ctx.fillStyle = l.col; ctx.fillText(l.t, bx, l.y, readoutWidth()); }
  // prompt
  const pp = promptPlan();
  if (pp) {
    ctx.font = PROMPT_FONT; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(8,12,26,0.8)'; ctx.fillRect(pp.x, pp.y, pp.w, pp.h);
    ctx.fillStyle = F.spool ? '#ff8a7f' : '#ffe28a'; pp.lines.forEach((l, i) => ctx.fillText(l, pp.x + pp.w / 2, pp.y + 22 + 20 * i));
  }
  // minimap: this system, or, out between the suns of a multiple-star group, the whole group
  const fars = s.locs.filter(l => l.type === 'farstar'), crawling = fars.length > 0 && hyp(P.x, P.y) > s.extent;
  F.miniView = crawling ? 'group' : 'system';
  if (crawling) { drawGroupMini(s, fars, st); drawTargetBox(s, st); drawTacLine(marks); return; }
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
  drawTacLine(marks);
}
