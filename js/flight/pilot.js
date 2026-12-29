'use strict';
// Flight: the autopilot's switch, and a hired pilot at the helm. With a pilot on the crew an
// engaged autopilot is flown by hand, in straight burns: the ship turns onto its course, burns
// out along its nose (with the afterburner on a long run), coasts with the drive dark, flips,
// and brakes in one burn. In a gravity well the pilot leans the nose into the pull and keeps
// the drive lit. When nobody aboard is a pilot the ship's computer flies, on its manoeuvring
// jets (update.js).
//   aim: how near its burn the nose must be before the drive is lit, in radians
//   far: the afterburner is for runs longer than this; light and reserve: the shares of the
//     reactor's power it is lit with, and let go at
//   margin: the share of its thrust the ship is counted on to stop with; slack: seconds allowed
//     over the half turn of the flip
//   berth: how many of the no-go ring's radii to keep from a black hole or a neutron star
//   polite, room: the speed to be down to, and how near, when passing a peaceful Vashti ship
//   trim: how hard a drift across the course is corrected, in m/s² for each m/s of it
const PILOT = { aim: 0.15, far: 2500, light: 0.5, reserve: 0.25, margin: 0.85, slack: 0.3, berth: 2, polite: 150, room: 700, trim: 2 };
// The crew member who flies the autopilot: the first pilot signed on, or nobody.
const helmsman = () => G.p.crew.find(c => c.role === 'pilot') || null;
// How far from the middle of its nav target the autopilot brings the ship to rest.
const stopShort = l => (l.radius || 40) + (l.type === 'gate' ? 60 : 70);

// Z: the autopilot on or off. It needs somewhere to go.
function toggleAutopilot() {
  if (!F.nav) return msg(`Choose a destination with ${keyHint('N')} or plot a route on the gate map ${keyHint('M')}.`, '#889');
  F.auto = !F.auto; F.helm = null; F.watch = null;
  const h = helmsman();
  msg(F.auto ? `Autopilot: ${locName(F.nav)}${h ? `. ${h.name} has the helm.` : ''}` : 'Autopilot off.', '#9cf');
}
// The autopilot's work is done: the ship lies at its nav target.
function autopilotArrived() {
  F.auto = false;
  msg(`Arrived: ${locName(F.nav)}. ${F.nav.type === 'gate' ? `Press ${keyHint('J')} to jump.` : F.nav.type === 'waypoint' ? '' : `Press ${keyHint('F')} to dock.`}`, '#9cf');
}
// A pilot keeps the autopilot through a gate: if it brought the ship to this gate (or is still
// bringing it), it is engaged again on the far side. Asked as the ship goes in.
function keepsWatch(g) { const kept = !!helmsman() && (F.watch === g || (F.auto && F.nav === g)); F.watch = null; return kept; }
// Out of the gate: the pilot takes the ship on, if the route has somewhere further to go.
function resumeWatch() {
  const h = helmsman(); if (!h || !F.nav) return;
  F.auto = true; msg(`${h.name} has the helm: making for ${locName(F.nav)}.`, '#9cf');
}

// Must she be polite now? A peaceful Speed-shy ship is nearer than PILOT.room, or, when the two are
// closing, nearer than PILOT.room plus the way she goes while she comes down to PILOT.polite from
// speed v (turn seconds to turn about first, then braking at stop), plus the way that ship comes
// towards her meanwhile. The ship's computer needs no turn and always counts its top speed; a pilot
// counts his own speed until he has slowed.
function politeNow(v, stop, turn) {
  const t = turn + Math.max(0, v - PILOT.polite) / stop, shed = v > PILOT.polite ? v * turn + (v * v - PILOT.polite * PILOT.polite) / (2 * stop) : 0;
  return F.ents.some(e => {
    if (SP[e.fac].etiq !== 'speed' || e.hostP) return false;
    const ex = e.x - P.x, ey = e.y - P.y, d = hyp(ex, ey) || 1, closing = ex * (P.vx - (e.vx || 0)) + ey * (P.vy - (e.vy || 0)) > 0;
    const toward = Math.max(0, -(ex * (e.vx || 0) + ey * (e.vy || 0)) / d);
    return d < PILOT.room + (closing ? shed + t * toward : 0);
  });
}

// One frame of the pilot's flying, toward the nav target. F.helm holds what the pilot is doing:
//   phase: 'out' (the burn out and the coast), 'flip', or 'brake'; lit: the drive is wanted;
//   ab: the afterburner is lit; abUsed: it has been, on this run; polite: a Vashti ship is near;
//   shed: turned about to slow down for it
// Returns whether the main drive and the afterburner fired.
function pilotHelm(dt, st) {
  let f = F.helm; if (!f || f.nav !== F.nav) f = F.helm = { nav: F.nav, phase: 'out', lit: false, ab: false, abUsed: false, polite: false, shed: false };
  const p0 = locPos(F.nav, G.day), stopAt = stopShort(F.nav), d0 = hyp(p0.x - P.x, p0.y - P.y) || 1, run = d0 - stopAt;
  const p = f.phase === 'out' ? avoidWell(p0, PILOT.berth) : p0, detour = p !== p0, vt = detour ? { x: 0, y: 0 } : locVel(F.nav, G.day);
  const wx = P.vx - vt.x, wy = P.vy - vt.y, w = hyp(wx, wy), sp = hyp(P.vx, P.vy); // speed past the target, and through space
  const h = wellHere(), r = hyp(P.x, P.y) || 1, g = h ? wellPull(h.w, r) : 0, gx = -P.x / r * g, gy = -P.y / r * g; // the pull
  const about = Math.PI / st.turn + PILOT.slack, stop = Math.max(0.15 * st.acc, PILOT.margin * st.acc - g);
  const out = { thr: false, burn: false };
  const push = a => { P.vx += Math.cos(P.a) * a * dt; P.vy += Math.sin(P.a) * a * dt; out.thr = true; };
  if (!detour && run < 20 && w < 30) { autopilotArrived(); F.helm = null; if (F.nav.type === 'gate') F.watch = F.nav; return out; }
  // time to turn about? The room left is what the flip and the stop will take. Not while she is
  // still shedding speed for a Vashti ship: that burn points the same way, at full thrust
  if (f.phase === 'out' && !f.shed && !detour && w > 30 && run <= w * about + w * w / (2 * stop)) { f.phase = 'flip'; f.lit = f.ab = f.shed = false; }
  if (f.phase === 'out') {
    const dx = p.x - P.x, dy = p.y - P.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d; // the course
    // Vashti manners: down to a polite speed before coming near, so closing on one the pilot
    // allows the room it takes to shed the rest (and, once slowed, to shed full speed again)
    const near = f.polite = politeNow(f.polite ? Math.max(sp, st.vmax) : sp, stop, about);
    const top = near ? PILOT.polite : st.vmax * (f.ab ? 1.6 : 1);
    f.shed = near && sp > (f.shed ? top : top + 2);
    if (f.shed) { f.ab = false; if (turnTo(P, Math.atan2(-P.vy, -P.vx), dt, st.turn) < PILOT.aim) push(Math.min(st.acc, (sp - top) / dt)); return out; }
    // the push across the course that kills the drift and holds off the pull (to port is positive)
    const want = -PILOT.trim * (wy * ux - wx * uy) - (gy * ux - gx * uy);
    const slow = sp < (f.lit ? 0.995 : 0.95) * top || wx * ux + wy * uy < 0.5 * sp;
    f.lit = slow || Math.abs(want) > (f.lit ? 0.01 : 0.1) * st.acc;
    if (f.lit && slow && !near && !f.abUsed && run > PILOT.far && P.energy >= PILOT.light * st.energyMax) f.ab = f.abUsed = true;
    if (f.ab && (!slow || near || P.energy <= PILOT.reserve * st.energyMax)) f.ab = false;
    // nose on the course, leant into the pull. At full speed the speed limit takes whatever push
    // is left over, and a lit drive only swings the line of flight toward the nose: lean from that
    const a = st.acc * (f.ab ? 1.8 : 1), line = slow ? Math.atan2(uy, ux) : Math.atan2(P.vy, P.vx);
    if (turnTo(P, line + Math.asin(clamp(want / a, -0.94, 0.94)), dt, st.turn) < PILOT.aim && f.lit) {
      push(a); out.burn = f.ab;
      const s = hyp(P.vx, P.vy), lim = Math.max(top, sp); if (near && s > lim) { P.vx *= lim / s; P.vy *= lim / s; } // no louder, near the Vashti
    }
    return out;
  }
  // the flip, and the burn that brings the ship to rest at its stopping place. A peaceful Speed-shy
  // ship near and her speed over the polite one: back to shedding it, before anything else
  if (sp > PILOT.polite + 2 && (f.polite = politeNow(sp, stop, about))) { f.phase = 'out'; f.lit = f.ab = false; f.shed = true; return pilotHelm(dt, st); }
  const sx = (p0.x - P.x) / d0 * run, sy = (p0.y - P.y) / d0 * run;
  let ax = -wx / 0.4 - gx, ay = -wy / 0.4 - gy; // past it, or on top of it: just stop
  if (sx * wx + sy * wy > 0 && run >= 2) { const t = Math.max(0.2, 2 * run / Math.max(w, 20)); ax = 6 * sx / (t * t) - 4 * wx / t - gx; ay = 6 * sy / (t * t) - 4 * wy / t - gy; }
  const off = turnTo(P, Math.atan2(ay, ax), dt, st.turn);
  if (f.phase === 'flip' && off < PILOT.aim) f.phase = 'brake';
  if (f.phase === 'brake') {
    if (off < 0.5) push(Math.min(st.acc, hyp(ax, ay)));
    if (w < 25 && run > 20) { f.phase = 'out'; f.lit = false; } // stopped short: one more hop
  }
  return out;
}
