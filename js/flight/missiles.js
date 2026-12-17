'use strict';
// Flight: missiles, from the launcher to the blast.
const MLIFE = 5;          // seconds of fuel: then a missile burns out
const MANOEUVRES = 3;     // course corrections a guided missile can make
const MTURN = 3.5;        // how fast a manoeuvre swings a missile round (radians a second)
const ARM_DIST = 300;     // nuclear and antimatter warheads arm this far from the launcher
const WORKS_EVERY = 20;   // seconds the missile works takes over one missile

// A salvo leaves one tube at a time, the size's gap apart (a ripple), each missile pointing
// where the launcher points as it goes: queue the launches, the first at once.
function ripple(src, list, gap) {
  list.forEach((o, i) => { if (i === 0) launchMissile(src, o); else F.launchQ.push({ src, o, t: i * gap }); });
}
// o: { size, wh, guided, tgt, a (heading, default the launcher's nose), aim (head for tgt plus
//      this spread, radians, instead), off (sideways, m),
//      dmg / speed / life (to override the size's own) }
function launchMissile(src, o) {
  const S = MSIZE[o.size], st = missileStats(o.size, o.wh), a = o.aim != null && o.tgt ? Math.atan2(o.tgt.y - src.y, o.tgt.x - src.x) + o.aim : o.a != null ? o.a : src.a, ca = Math.cos(a), sa = Math.sin(a), off = o.off || 0;
  const sp = o.speed || S.speed, x = src.x + ca * (src.size || 10) - sa * off, y = src.y + sa * (src.size || 10) + ca * off;
  const m = {
    x, y, x0: src.x, y0: src.y, vx: ca * sp + (src.vx || 0), vy: sa * sp + (src.vy || 0), own: src, tgt: o.guided ? o.tgt || null : null,
    size: o.size, wh: o.wh, guided: !!o.guided, burns: o.guided ? MANOEUVRES : 0, burnT: 0, hits: S.hits,
    dmg: o.dmg != null ? o.dmg : st.dmg, blast: st.blast, life: o.life || MLIFE, col: WARHEAD[o.wh].col, t0: F.t
  };
  F.mis.push(m);
  return m;
}
// The player's salvo: one missile from each tube, of the chosen kind.
function fireSalvo() {
  if (F.dead || F.spool || G.mode !== 'fly') return 0;
  const p = G.p, L = launcher();
  if (!magCount()) { if (F.t - (F.noMisT || -9) > 2) { F.noMisT = F.t; msg(`Magazine empty. Outfitters sell ${MSIZE[L.size].name.toLowerCase()} missiles${hasWorks() ? '; your missile works builds them from refined metals and machinery' : ''}.`, '#889'); } return 0; }
  if ((F.mcd || 0) > 0) return 0;
  let k = p.msel; if (!p.mag[k]) k = p.msel = MKINDS.find(x => p.mag[x]);
  const { wh, guided } = kindOf(k), n = Math.min(L.tubes, p.mag[k]);
  const tgt = guided ? (F.target && !F.target.dead ? F.target : nearestHostile()) : null;
  const S = MSIZE[L.size];
  ripple(P, Array.from({ length: n }, (_, i) => ({ size: L.size, wh, guided, tgt, off: (i - (n - 1) / 2) * Math.min(14, P.size * 0.6) })), S.gap);
  p.mag[k] -= n; if (!p.mag[k]) delete p.mag[k];
  F.mcd = S.reload + (n - 1) * S.gap; F.firedT = F.t; sfx('missile');
  if (G.cheat && G.cheat.ghost) { G.cheat.ghost = false; msg('Your launch gives you away: invisibility off.', '#ffcf7a'); }
  return n;
}
// B: the next kind of missile in the magazine.
function cycleMissile() {
  const p = G.p, have = MKINDS.filter(k => p.mag[k]);
  if (!have.length) { msg('Magazine empty.', '#889'); return; }
  const i = have.indexOf(p.msel); p.msel = have[(i + 1) % have.length];
  msg(`Missiles: ${kindName(p.msel)} (${p.mag[p.msel]} aboard).`, '#ffcf8a');
}
// Raiders with a launcher fire their few missiles at whoever they are fighting.
function npcMissiles(e, t, d, off, dt) {
  if (!e.mag) return;
  e.mcd = (e.mcd == null ? R.range(1, 3) : e.mcd) - dt;
  if (e.mcd > 0 || d > 1100 || d < 220 || off > 0.6) return;
  launchMissile(e, { size: e.msize || 'light', wh: 'conv', guided: true, tgt: t }); e.mag--; e.mcd = R.range(5, 8);
  if (hyp(e.x - P.x, e.y - P.y) < 1400) sfx('missile');
}

// The heading that meets the target, flying at speed sp from (x, y).
function interceptHeading(m, t, sp) {
  const rx = t.x - m.x, ry = t.y - m.y, vx = t.vx || 0, vy = t.vy || 0;
  const a = vx * vx + vy * vy - sp * sp, b = 2 * (rx * vx + ry * vy), c = rx * rx + ry * ry;
  let T = 0;
  if (Math.abs(a) < 1e-6) T = b < 0 ? -c / b : 0;
  else { const D = b * b - 4 * a * c; if (D >= 0) { const r1 = (-b - Math.sqrt(D)) / (2 * a), r2 = (-b + Math.sqrt(D)) / (2 * a); T = Math.min(...[r1, r2].filter(x => x > 0).concat([1e9])); if (T === 1e9) T = 0; } }
  return Math.atan2(ry + vy * T, rx + vx * T);
}
function steer(m, dt) {
  const t = m.tgt;
  if (!t || t.dead || t.gone || (t === P && F.dead)) { m.burnT = 0; return; }
  const sp = hyp(m.vx, m.vy), cur = Math.atan2(m.vy, m.vx), err = angNorm(interceptHeading(m, t, sp) - cur);
  if (m.burnT > 0) {
    m.burnT -= dt;
    const na = cur + clamp(err, -MTURN * dt, MTURN * dt);
    m.vx = Math.cos(na) * sp; m.vy = Math.sin(na) * sp;
    if (Math.abs(err) < 0.01) m.burnT = 0;
  } else if (m.burns > 0 && Math.abs(err) > 0.06) { m.burns--; m.burnT = 0.6; }
}

const MW = { sm: 1, am: 1 };
const sideOf = s => s === P || (s && s.escort) ? 'p' : s;
// Can this shooter's fire bring down this missile? The player and escorts shoot at missiles
// that aren't theirs; nobody else aims at missiles.
const shootsAt = (shooter, m) => sideOf(shooter) === 'p' && sideOf(m.own) !== 'p';
function hitMissile(m, n = 1) {
  if (m.life <= 0) return false;
  m.hits -= n;
  if (m.hits > 0) { burst(m.x, m.y, '#ffd28a', 3, 80, 0.25); return false; }
  m.life = 0; m.down = true; burst(m.x, m.y, '#ffd28a', 10, 140, 0.5); burst(m.x, m.y, '#888', 6, 60, 0.6);
  return true;
}
// A shot that meets a missile spends itself on it.
function shotHitsMissile(s) {
  for (const m of F.mis) {
    if (m.life <= 0 || !shootsAt(s.own, m)) continue;
    const r = 8 + MSIZES.indexOf(m.size) * 4;
    if (Math.abs(m.x - s.x) < r && Math.abs(m.y - s.y) < r && hyp(m.x - s.x, m.y - s.y) < r) { s.life = 0; hitMissile(m); return true; }
  }
  return false;
}
function detonate(m, hit) {
  m.life = 0;
  const armed = hyp(m.x - m.x0, m.y - m.y0) >= (m.blast ? ARM_DIST : 60);
  if (!armed) { burst(m.x, m.y, '#bbb', 8, 90, 0.4); m.dud = true; if (hit === P || m.own === P) msg('The missile hadn\'t armed: it broke up harmlessly.', '#889'); return; }
  const src = m.own && !m.own.dead ? m.own : null;
  if (hit) damage(hit, m.dmg, MW, src);
  if (m.blast) {
    for (const t of [P, ...F.ents]) {
      if (t === hit || t.dead || (t === P && (F.dead || G.mode !== 'fly'))) continue;
      const d = hyp(t.x - m.x, t.y - m.y); if (d >= m.blast) continue;
      damage(t, m.dmg * (1 - 0.7 * d / m.blast), MW, t === src ? null : src);
      if (t === P) P.lastHit = F.t;
    }
    explode(m.x, m.y, m.blast / 2.5, m.col); F.parts.push({ x: m.x, y: m.y, vx: 0, vy: 0, life: 0.8, max: 0.8, col: m.col, s: m.blast / 2.5, ring: true });
    if (hyp(m.x - P.x, m.y - P.y) < m.blast * 4) F.flash = Math.max(F.flash || 0, m.wh === 'anti' ? 0.6 : 0.4);
    sfx('boom');
  } else { burst(m.x, m.y, m.col, 16, 160, 0.5); if (hit === P) sfx('hit'); }
}

function missileTick(dt) {
  F.mcd = (F.mcd || 0) - dt;
  // tubes still to fire in a ripple: the launcher must still be there, and in flight
  for (const q of F.launchQ) { q.t -= dt; if (q.t <= 0 && !q.src.dead && !q.src.gone && !(q.src === P && (F.dead || F.spool))) launchMissile(q.src, q.o); }
  F.launchQ = F.launchQ.filter(q => q.t > 0);
  // the missile works (Ironside, Concord): one heavy missile every 20 s from the hold
  if (hasWorks() && !F.dead) {
    const p = G.p, L = launcher();
    F.mwT = Math.min(WORKS_EVERY, (F.mwT || 0) + dt);
    if (F.mwT >= WORKS_EVERY && magCount() < L.mag) {
      if ((p.cargo.metal || 0) >= 2 && (p.cargo.mach || 0) >= 1) {
        p.cargo.metal -= 2; p.cargo.mach -= 1; for (const g of ['metal', 'mach']) if (!p.cargo[g]) delete p.cargo[g];
        p.mag['conv-g'] = (p.mag['conv-g'] || 0) + 1; p.magSize = L.size; F.mwT = 0; F.mwLack = false;
        msg(`Missile works: a heavy guided missile is ready (${magCount()}/${L.mag}).`, '#ffcf8a');
      } else if (!F.mwLack) { F.mwLack = true; msg(`Missile works idle: it needs 2 refined metals and 1 machinery in the hold for each missile.`, '#889'); }
    }
  }
  // flak: the player's turrets draw on the reactor, a patrol's don't trouble us
  if (!F.dead && G.mode === 'fly') flakFrom(P, P.flakCD || (P.flakCD = []), flakCount(), dt, true);
  for (const e of F.ents) if (e.flak && !e.dead) flakFrom(e, e.flakCD || (e.flakCD = []), e.flak, dt, false);
  for (const t of F.tracers) t.life -= dt;
  F.tracers = F.tracers.filter(t => t.life > 0);
  // flight
  for (const m of F.mis) {
    if (m.life <= 0) continue;
    if (m.guided) steer(m, dt);
    m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt;
    if (R.chance(m.burnT > 0 ? 1 : 0.4)) F.parts.push({ x: m.x, y: m.y, vx: -m.vx * 0.1, vy: -m.vy * 0.1, life: m.burnT > 0 ? 0.5 : 0.3, max: 0.5, col: m.burnT > 0 ? '#fff2c0' : '#aaa', s: m.burnT > 0 ? 3 : 1.5 });
    if (m.life <= 0) { m.burnt = true; burst(m.x, m.y, '#999', 5, 40, 0.5); continue; }
    const targets = sideOf(m.own) === 'p' ? F.ents.filter(t => !t.escort) : F.ents.concat(F.dead || G.mode !== 'fly' ? [] : [P]);
    for (const t of targets) {
      // a guided missile with a live target strikes only that; anything else, any ship in its way
      if (t === m.own || t.dead || (m.tgt && !m.tgt.dead && !m.tgt.gone && t !== m.tgt)) continue;
      if (hyp(t.x - m.x, t.y - m.y) < t.size * 1.3 + 6) { detonate(m, t); break; }
    }
  }
  F.mis = F.mis.filter(m => m.life > 0);
}
