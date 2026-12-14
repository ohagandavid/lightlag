'use strict';
// ================= HUDs and transponders =================
// Two heads-up displays sold at outfitters, fitted on the console (no facility bay):
// the Tactical HUD turns the target readout into a list of the target, the three nearest
// threats, and every ally running a transponder; the Mining HUD tags valuable asteroids and
// unlooted derelicts. Ships run transponders in normal flight; warships go dark to fight,
// raiders never light theirs, smugglers fly dark, and a dark ship reads as a threat.
const HUDS = {
  tactical: { name: 'Tactical HUD', price: 7500, key: 'T', desc: 'The target readout lists the target, the three nearest enemies, and every ally running a transponder, coloured by side, out to radar range. A Tactician reads enemy power and weapons.' },
  mining: { name: 'Mining HUD', price: 5000, key: 'O', desc: 'Tags isotope-rich and crystal asteroids and unlooted derelicts. With superior sensors (Mk 3 or better) it finds the asteroids hiding xeno-artifacts.' }
};
const TAC = {
  enemies: 3,          // threats listed after the target
  fightDark: 20,       // seconds a warship stays dark after its last fight
  smugglers: 1 / 6,    // share of passing traders who smuggle Dreamspore, dark
  challenge: 1500,     // m: a lawful patrol this close challenges a dark ship
  grace: 10,           // s: dark that long after a challenge, and the patrol opens fire
  col: { enemy: '#ff5b4f', ally: '#6cb6ff', wild: '#c6f06a', art: '#ffd24a' }
};
const hasHud = (k, p = G.p) => (p.huds || []).includes(k);
const hudOn = k => hasHud(k) && !(G.p.hudOff || {})[k];
const xpdrOn = () => G.p.xpdr !== false;
// Superior sensors: Mk 3 or better, counting what the hull carries.
const superiorSensors = () => G.p.lv.sensor + (HULL[G.p.hull].sensor || 0) >= 3;

// A ship's transponder: true (on), false (dark), or null (wildlife carries none).
function transponder(e) {
  if (e === P) return xpdrOn();
  if (e.fac === 'fauna') return null;
  if (e.fac === 'raider' || e.smuggler) return false;
  if (e.role === 'patrol' && e.fightT != null && F.t - e.fightT < TAC.fightDark) return false;
  return true;
}
// The side a ship is on, as the Tactical HUD colours it.
function tacSide(e) {
  if (e.fac === 'fauna') return 'wild';
  return hostileTo(e, P) || transponder(e) === false ? 'enemy' : 'ally';
}
// The rows of the tactical readout: the target first, then the nearest threats, then allies.
function tacRows() {
  const range = P.st.radar, d = e => hyp(e.x - P.x, e.y - P.y);
  const seen = F.ents.filter(e => !e.dead && !e.gone && d(e) < range).sort((a, b) => d(a) - d(b));
  const t = F.target && !F.target.dead ? F.target : null;
  const rows = t ? [t] : [];
  const threat = e => e.fac === 'fauna' ? e.angry > 0 : tacSide(e) === 'enemy';
  rows.push(...seen.filter(e => e !== t && threat(e)).slice(0, TAC.enemies));
  rows.push(...seen.filter(e => e !== t && tacSide(e) === 'ally'));
  return rows.map(e => ({ e, side: tacSide(e), col: TAC.col[tacSide(e)], dark: transponder(e) === false, dist: d(e), intel: tacIntel(e) }));
}
// What the target readout shows: the tactical list, or just the target without the HUD.
function readout() {
  if (hudOn('tactical')) return tacRows();
  const t = F.target && !F.target.dead ? F.target : null;
  return t ? [{ e: t, side: tacSide(t), col: SP[t.fac].color, dark: transponder(t) === false, dist: hyp(t.x - P.x, t.y - P.y), intel: null }] : [];
}
// The status line's warning while the ship flies dark.
const xpdrStatus = () => xpdrOn() ? '' : `TRANSPONDER OFF (${keyName('P')})`;
// What a Tactician reads off an enemy: its power and its weapons.
function tacIntel(e) {
  if (!nRole('tactician') || tacSide(e) !== 'enemy') return null;
  const hot = e.enemy && !e.enemy.dead && F.t - (e.firedT == null ? -99 : e.firedT) < 3;
  return { power: Math.round(e.pw == null ? 100 : e.pw), weapon: wpn(e.weapon).name, hot: !!hot, missiles: e.mag || 0 };
}
// Keeps an NPC's transponder and power current. Called from the AI each frame.
function tacTick(e, dt) {
  if (e.enemy && !e.enemy.dead && e.role === 'patrol') e.fightT = F.t;
  e.pw = Math.min(100, (e.pw == null ? 100 : e.pw) + 14 * dt);
}
// An NPC fired: the shot drains its power.
function tacFired(e, w) { e.firedT = F.t; e.pw = Math.max(0, (e.pw == null ? 100 : e.pw) - (w.energy || 3) * 2.2); }

// ---------- flying dark ----------
// Lawful patrols challenge a dark ship close by, and treat it as hostile if it stays dark.
function lawful(e) { return e.role === 'patrol' && isPolity(e.org) && ORG(e.org).law !== 'C' && ORG(e.org).sp !== 'quiet'; }
function darkTick(e) {
  if (!lawful(e) || F.dead || G.mode !== 'fly') return;
  if (xpdrOn()) { e.chal = null; return; }
  if (e.darkHost || hostileTo(e, P)) return;
  if (hyp(P.x - e.x, P.y - e.y) > TAC.challenge) return;
  if (e.chal == null) { e.chal = F.t; msgFrom(e, `Unidentified ship, light your transponder or be fired upon. You have ${TAC.grace} seconds.`); return; }
  if (F.t - e.chal >= TAC.grace) { e.hostP = true; e.darkHost = true; e.enemy = P; msgFrom(e, 'Still dark. Weapons free.'); }
}
function setTransponder(on) {
  G.p.xpdr = on;
  if (on) for (const e of F.ents) if (e.darkHost) { e.darkHost = false; e.hostP = false; e.chal = null; e.enemy = null; msgFrom(e, 'Transponder confirmed. Standing down.'); }
  msg(on ? 'Transponder on: you are flying under your own name.' : 'Transponder off: you are flying dark. Hostiles will be slower to notice you; patrols will not like it.', on ? '#9cf' : '#ffcf7a');
}
function toggleHud(k) {
  if (!hasHud(k)) { msg(`No ${HUDS[k].name} fitted. Outfitters sell them.`, '#889'); return; }
  const off = G.p.hudOff = G.p.hudOff || {};
  off[k] = !off[k];
  msg(`${HUDS[k].name} ${off[k] ? 'off' : 'on'}.`, '#9cf');
}

// ---------- mining ----------
// What the Mining HUD tags: valuable asteroids in radar range and unlooted derelicts.
const MINE_TAG = { rich: 'Isotopes', crystal: 'Crystal' };
function mineTags() {
  if (!hudOn('mining')) return [];
  const out = [], range = P.st.radar, sup = superiorSensors();
  for (const r of F.roids) {
    if (hyp(r.x - P.x, r.y - P.y) > range) continue;
    if (sup && r.art) out.push({ roid: r, label: 'Artifact', col: TAC.col.art, art: true });
    else if (MINE_TAG[r.type]) out.push({ roid: r, label: MINE_TAG[r.type], col: ROIDC[r.type] });
  }
  for (const l of SYS(G.sys).locs) if (l.type === 'derelict' && G.looted[l.id] == null) {
    const p = locPos(l, G.day), d = hyp(p.x - P.x, p.y - P.y);
    out.push({ loc: l, x: p.x, y: p.y, label: `${l.name} · ${fmt(d)} m`, col: '#d8c8a0', dist: d });
  }
  return out;
}

// ---------- drawing ----------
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
// The Tactical HUD's readout: one block per ship, the target first. Returns its height.
function drawTacBox(tx, ty, w) {
  const rows = tacRows(); if (!rows.length) return 0;
  const room = Math.max(1, Math.floor((VH - ty - 60) / 50));
  const shown = rows.slice(0, room), more = rows.length - shown.length;
  const h = shown.reduce((a, r) => a + (r.intel ? 50 : 38), 0) + (more ? 16 : 0) + 6;
  ctx.fillStyle = 'rgba(6,9,20,0.78)'; ctx.fillRect(tx, ty, w, h);
  let y = ty + 4;
  shown.forEach((r, i) => {
    const e = r.e;
    ctx.fillStyle = r.col; ctx.fillRect(tx, y, 3, r.intel ? 44 : 32);
    if (i === 0 && e === F.target) { ctx.strokeStyle = r.col; ctx.lineWidth = 1; ctx.strokeRect(tx + 0.5, y - 1.5, w - 1, (r.intel ? 44 : 32) + 3); }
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
    y += r.intel ? 50 : 38;
  });
  if (more) { ctx.textAlign = 'left'; ctx.font = HUD_FONT(700); ctx.fillStyle = '#9aa3b5'; ctx.fillText(`+${more} more`, tx + 8, y + 10); }
  ctx.textAlign = 'left';
  return h;
}
// The HUD keys, once there is something to name: a line above the key strip.
function hudHints() {
  const out = [];
  if (hasHud('tactical')) out.push(`${keyName('T')} tactical HUD`);
  if (hasHud('mining')) out.push(`${keyName('O')} mining HUD`);
  out.push(`${keyName('P')} transponder`);
  return out.join(' · ');
}
