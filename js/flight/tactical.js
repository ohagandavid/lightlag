'use strict';
// Flight: transponders, flying dark, and what the tactical and mining HUDs know.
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
  return rows.map(e => ({ e, side: tacSide(e), col: TAC.col[tacSide(e)], dark: transponder(e) === false, dist: d(e), intel: tacIntel(e), manners: tacWords(e) }));
}
// What the target readout shows: the tactical list, or just the target without the HUD.
function readout() {
  if (hudOn('tactical')) return tacRows();
  const t = F.target && !F.target.dead ? F.target : null;
  return t ? [{ e: t, side: tacSide(t), col: SP[t.fac].color, dark: transponder(t) === false, dist: hyp(t.x - P.x, t.y - P.y), intel: null }] : [];
}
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

// Lawful patrols challenge a dark ship close by, and treat it as hostile if it stays dark.
function lawful(e) { return e.role === 'patrol' && isPolity(e.org) && ORG(e.org).law !== 'C' && !SP[ORG(e.org).sp].nodock; }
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

// What the Mining HUD tags: valuable asteroids in radar range and unlooted derelicts.
const MINE_TAG = { rich: 'Isotopes', crystal: 'Crystal' };
function mineTags() {
  if (!hudOn('mining')) return [];
  const out = [], range = P.st.radar, sup = superiorSensors();
  for (const r of F.roids) {
    if (hyp(r.x - P.x, r.y - P.y) > range) continue;
    if (sup && r.art) out.push({ roid: r, label: 'Artifact', col: TAC.col.art, art: true });
    else if (MINE_TAG[r.type]) out.push({ roid: r, label: MINE_TAG[r.type], col: ROID[r.type].col });
  }
  for (const l of SYS(G.sys).locs) if (l.type === 'derelict' && G.looted[l.id] == null) {
    const p = locPos(l, G.day), d = hyp(p.x - P.x, p.y - P.y);
    out.push({ loc: l, x: p.x, y: p.y, label: `${l.name} · ${fmt(d)} m`, col: '#d8c8a0', dist: d });
  }
  return out;
}
