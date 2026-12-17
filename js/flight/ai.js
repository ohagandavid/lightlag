'use strict';
// Flight: who is hostile to whom, and how the other ships fly.
function hostileTo(e, t) {
  if (e.escort) return t !== P && !t.escort && !t.dead && hostileTo(t, P);
  if (t === P) {
    if (e.hostP || e.fac === 'raider') return true;
    if (e.fac === 'fauna') return e.angry > 0;
    return e.fac !== 'fauna' && rep(e.org) < -30;
  }
  if (t.dead || t.org === e.org) return false;
  if (e.grudge === t) return true;
  if (e.fac === 'fauna' || t.fac === 'fauna') return false;
  if (e.fac === 'raider' || t.fac === 'raider') return e.org !== t.org;
  if (e.org !== t.org && isPolity(e.org) && isPolity(t.org)) return warState(e.org, t.org, G.sys);
  return false;
}
function pickEnemy(e) {
  const range = e.fac === 'fauna' ? 900 : e.role === 'trader' ? 900 : 2000;
  let best = null, bd = range;
  if (!F.dead && G.mode === 'fly' && !(G.cheat && G.cheat.ghost) && hostileTo(e, P)) { const d = hyp(P.x - e.x, P.y - e.y); if (d < bd * (e.hostP || e.bounty ? 2 : 1) * (xpdrOn() || e.darkHost ? 1 : 0.5)) { bd = d; best = P; } }
  for (const t of F.ents) { if (t === e) continue; const d = hyp(t.x - e.x, t.y - e.y); if (d < bd && hostileTo(e, t)) { bd = d; best = t; } }
  return best;
}

function turnTo(e, want, dt, turn) { const d = angNorm(want - e.a), m = turn * dt; e.a += Math.abs(d) < m ? d : Math.sign(d) * m; return Math.abs(d); }
function seekVel(e, dvx, dvy, dt) {
  const ax = dvx - e.vx, ay = dvy - e.vy, d = hyp(ax, ay), m = e.acc * dt;
  if (d < m) { e.vx = dvx; e.vy = dvy; } else { e.vx += ax / d * m; e.vy += ay / d * m; }
  e.thr = d > 5;
}
function goTo(e, tx, ty, dt, stop = true) {
  const dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy) || 1;
  const v = stop ? Math.min(e.vmax, Math.sqrt(2 * e.acc * 0.7 * Math.max(0, d - 40))) : e.vmax;
  seekVel(e, dx / d * v, dy / d * v, dt);
  if (d > 60) turnTo(e, Math.atan2(dy, dx), dt, e.turn);
  return d;
}

function aiNPC(e, dt) {
  e.cd -= dt; e.think -= dt; e.offT -= dt; if (e.angry) e.angry -= dt;
  if (e.think <= 0) { e.think = 0.4 + R.f() * 0.4; e.enemy = pickEnemy(e); }
  tacTick(e, dt); darkTick(e);
  const t = e.recall ? null : e.enemy;
  if (e.escort && !t) { escortFly(e, dt); return; }
  if (t && !t.dead && !(t === P && (F.dead || G.mode !== 'fly'))) {
    const dx = t.x - e.x, dy = t.y - e.y, d = hyp(dx, dy);
    const W = wpn(e.weapon);
    if (e.role === 'trader' && e.armor < e.maxArmor * 0.6) { seekVel(e, -dx / d * e.vmax, -dy / d * e.vmax, dt); turnTo(e, Math.atan2(-dy, -dx), dt, e.turn); return; }
    const lt = d / W.speed, ax = t.x + (t.vx - e.vx) * lt, ay = t.y + (t.vy - e.vy) * lt;
    const aim = Math.atan2(ay - e.y, ax - e.x);
    const off = turnTo(e, aim, dt, e.turn);
    const want = W.range * 0.55;
    // circle-strafe a bit
    const side = (e.x * 7 + e.y) % 2 > 1 ? 1 : -1;
    const k = d > want ? 1 : d < want * 0.5 ? -0.6 : 0;
    seekVel(e, (dx / d * k + (-dy / d) * side * 0.5) * e.vmax, (dy / d * k + (dx / d) * side * 0.5) * e.vmax, dt);
    npcMissiles(e, t, d, off, dt);
    if (off < 0.18 && d < W.range && e.cd <= 0) { fire(e, e.weapon, t); tacFired(e, W); e.cd = W.rate * (e.fac === 'fauna' ? 1.2 : 1.6) * R.range(0.9, 1.4); }
    return;
  }
  if (e.role === 'trader' && e.dest) {
    const p = locPos(e.dest, G.day), d = goTo(e, p.x, p.y, dt, true);
    if (d < (e.dest.radius || 40) + 40) { e.gone = true; burst(e.x, e.y, '#9cf', 8, 60); }
  } else {
    if (!e.wp || hyp(e.wp.x - e.x, e.wp.y - e.y) < 150) pickGoal(e);
    const sp = e.role === 'fauna' ? 0.35 : 0.6; const vm = e.vmax; e.vmax = vm * sp; goTo(e, e.wp.x, e.wp.y, dt, false); e.vmax = vm;
    if (e.role === 'fauna' && !F.dead && hyp(P.x - e.x, P.y - e.y) < 320 && G.mode === 'fly') { e.angry = 25; }
  }
}
