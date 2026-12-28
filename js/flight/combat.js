'use strict';
// Flight: guns, damage, wrecks, and what is left floating afterwards.
function fire(src, wid, tgt, slot = 0, nslots = 1) {
  const W = wpn(wid);
  const off = nslots > 1 ? (slot - (nslots - 1) / 2) * 6 : 0;
  const ca = Math.cos(src.a), sa = Math.sin(src.a);
  const x = src.x + ca * src.size - sa * off, y = src.y + sa * src.size + ca * off;
  const spread = (R.f() - 0.5) * 0.04;
  const dm = src === P ? P.st.dmg : (src.role === 'patrol' ? 1.1 : 0.8);
  if (W.homing) launchMissile(src, { size: 'light', wh: 'conv', guided: true, tgt, off, a: src.a + spread, dmg: W.dmg * dm, speed: W.speed, life: W.range / W.speed });
  else F.shots.push({ x, y, vx: Math.cos(src.a + spread) * W.speed + src.vx, vy: Math.sin(src.a + spread) * W.speed + src.vy, life: W.range / W.speed, dmg: W.dmg * dm, w: W, own: src, col: W.col, hom: W.homing ? tgt : null });
  if (src === P && G.cheat && G.cheat.ghost) { G.cheat.ghost = false; msg('Your guns give you away: invisibility off.', '#ffcf7a'); }
  if (src === P) { F.firedT = F.t; sfx(wid === 'seeker' ? 'missile' : wid === 'driver' ? 'thud' : 'zap'); }
  else if (hyp(src.x - P.x, src.y - P.y) < 1400) sfx('ezap');
}
function damage(t, dmg, W, src) {
  if (t.dead) return;
  if (t === P && G.cheat && G.cheat.god) return;
  if (t === P) dmg *= diff().dmgTaken;
  if (t.shield > 0) { const sd = dmg * W.sm; if (t.shield >= sd) { t.shield -= sd; dmg = 0; } else { dmg = (sd - t.shield) / W.sm; t.shield = 0; } }
  t.armor -= dmg * W.am; t.hitT = 0.12;
  if (t === P) { F.shake = Math.min(12, (F.shake || 0) + dmg * 0.3); if (F.auto && src) { F.auto = false; msg('Autopilot disengaged: taking fire.', '#ff9a7a'); } if (P.armor <= 0) playerDie(src); return; }
  if (src === P) provoke(t);
  else if (src && src !== t) t.grudge = src;
  if (t.armor <= 0) kill(t, src);
}
function provoke(e) {
  if (e.fac === 'fauna') { e.angry = 40; return; }
  if (e.fac === 'raider' || e.hostP) return;
  const st = P.st;
  // a stray shot at someone you weren't targeting may be read as an accident
  if (F.target !== e && !e.warned && R.f() < st.xlat * 0.6) { e.warned = true; msgFrom(e, '(translated) Watch your fire, captain. Once is an accident.'); addRep(e.org, -1); return; }
  e.hostP = true; addRep(e.org, -4);
  msgFrom(e, e.fac === 'human' || e.fac === 'free' ? 'You fired on us! Weapons free!' : R.pick(SP[e.fac].offend || ['!']));
  for (const o of F.ents) if (o.org === e.org && o !== e && hyp(o.x - e.x, o.y - e.y) < 2200) o.hostP = true;
}
function kill(e, src) {
  e.dead = true; e.gone = true;
  if (e.escort) { G.p.craft = Math.max(0, (G.p.craft || 0) - 1); msg(`${e.name} is lost.`, '#ff9a7a'); }
  explode(e.x, e.y, e.size, e.fac === 'fauna' ? '#c6f06a' : '#ffb070');
  sfx('boom');
  const drops = e.role === 'trader' ? R.int(2, 5) : e.fac === 'fauna' ? R.int(1, 3) : R.int(0, 3);
  for (let i = 0; i < drops; i++) {
    const g = e.fac === 'fauna' ? R.pick(['protein', 'protein', 'delic', 'artifact']) : e.cargo && R.chance(0.6) ? e.cargo : R.pick(['metal', 'mach', 'elec', 'ore', 'data', 'narc']);
    dropPick(e.x, e.y, g, g === 'artifact' ? 1 : R.int(1, 4));
  }
  if (e.bounty) { const j = G.jobs.find(j => j.id === e.bounty); if (j) { j.left--; if (j.left <= 0) completeJob(j, `Bounty complete in ${SYS(G.sys).name}.`); } }
  if (src !== P) return;
  G.stats.kills++;
  const s = SYS(G.sys);
  if (e.fac === 'raider') {
    addRep(e.org, -5);
    for (const k of new Set([...s.govs, s.ally, ...s.orgs.filter(id => ORG(id).moral !== 'E')])) if (k && k !== e.org) addRep(k, 0.6);
    if (isPolity(s.owner) && !SP[ORG(s.owner).sp].nodock && ORG(s.owner).moral !== 'E') { const b = R.int(120, 380); G.p.credits += b; G.stats.earned += b; msg(`Raider destroyed. ${orgName(s.owner)} bounty: ${b} cr.`, '#ffe28a'); }
    else msg('Raider destroyed.', '#ffe28a');
  } else if (e.fac === 'fauna') { msg(`${e.name} killed.`, '#c6f06a'); }
  else {
    addRep(e.org, -12);
    for (const k of Object.keys(U.orgs)) if (k !== e.org && isPolity(k) && trueWar(k, e.org)) addRep(k, 3);
    msg(`You destroyed a vessel of ${orgName(e.org)}. They will remember.`, '#ff9a7a', true);
  }
}
// Where and when the ship was lost: the hauler that finds the pod starts from here (js/port/wake.js).
function playerDie(src) {
  if (F.dead) return;
  F.lost = { sys: G.sys, x: P.x, y: P.y, day: G.day };
  F.dead = true; F.deadT = 0; P.armor = 0; F.spool = null;
  explode(P.x, P.y, P.size * 2, '#ffd0a0'); sfx('boom');
  msg('Hull breach. Escape pods away.', '#ff6a5a', true);
}

// Loose cargo: it drifts for 90 seconds, and a ship that comes close scoops it up.
function dropPick(x, y, g, q) { const k = { x, y, vx: R.range(-60, 60), vy: R.range(-60, 60), g, q, life: 90 }; F.picks.push(k); return k; }
function burst(x, y, col, n, sp, life = 0.6) { for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = R.range(0.2, 1) * sp; F.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * R.range(0.5, 1.2), max: life, col, s: R.range(1, 3) }); } }
function explode(x, y, size, col) { burst(x, y, col, 30 + size, 220, 1.1); burst(x, y, '#fff', 10, 90, 0.4); F.parts.push({ x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, col: '#fff', s: size * 2.5, ring: true }); }
function nearestHostile() { let b = null, bd = 1500; for (const e of F.ents) { const d = hyp(e.x - P.x, e.y - P.y); if (d < bd && hostileTo(e, P)) { bd = d; b = e; } } return b; }
function breakRoid(r, byP) {
  burst(r.x, r.y, ROID[r.type].col, 14, 150, 0.7); sfx('crack');
  if (r.r > 22) for (let i = 0; i < 2; i++) { const n = mkRoid(r.x + R.range(-8, 8), r.y + R.range(-8, 8), r.r * 0.55, r.type); n.art = false; n.vx = R.range(-40, 40); n.vy = R.range(-40, 40); F.roids.push(n); }
  const q = Math.max(1, Math.round(r.r / 12 * (r.type === 'rich' || r.type === 'crystal' ? 0.6 : 1)));
  dropPick(r.x, r.y, ROID[r.type].gives, q);
  if (r.art) { r.art = false; dropPick(r.x, r.y, 'artifact', 1); if (byP) msg('Something odd was embedded in that rock...', '#ffe28a'); }
}
