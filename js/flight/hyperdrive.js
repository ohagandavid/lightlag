'use strict';
// Flight: a capital ship's hyperdrive, and its hangar escorts.
const SPOOL = 2; // seconds of hyperdrive spool-up
function hyperTarget(sid) {
  if (sid === G.sys) return;
  G.hyper = sid;
  const d = dist3(stub(G.sys), stub(sid));
  msg(capOf() ? `Hyperdrive target: ${SYS(sid).name}, ${d.toFixed(1)} ly, ${plural(hyperDays(G.sys, sid), 'day')}. Away from the gates, press ${keyHint('J')} to jump.` : `Target set: ${SYS(sid).name}. Only capital ships have a hyperdrive.`, '#c9b6ff');
  const warn = capOf() ? galleyWarning('the jump', hyperDays(G.sys, sid)) : '';
  if (warn) msg(warn, '#ffcf7a');
}
function startHyper() {
  if (F.spool || F.transit || F.dead || !G.hyper) return false;
  if (!capOf()) { msg(`Only capital ships have a hyperdrive. Your ${HULL[G.p.hull].name} can only use the gates.`, '#ffcf7a'); return false; }
  if (G.hyper === G.sys) { G.hyper = null; return false; }
  const a = stub(G.sys), b = stub(G.hyper);
  F.spool = { t: 0, to: G.hyper, ang: Math.atan2(b.y - a.y, b.x - a.x), shield: P.shield };
  F.auto = false; INPUT.k = {}; INPUT.mdown = false;
  P.shield = 0;
  for (const e of F.ents) if (e.escort) e.recall = true;
  msg(`Hyperdrive spooling: ${SPOOL} seconds. Shields down, helm locked.`, '#c9b6ff');
  sfx('jump');
  return true;
}
// One frame of spool-up: no steering, shields held at zero, the ship forced round to face the
// jump in time, whatever it has to turn through.
function spoolTick(dt) {
  const sp = F.spool; sp.t += dt;
  P.shield = 0; P.thr = false; P.burn = false;
  const left = Math.max(SPOOL * 0.9 - sp.t, dt), off = Math.abs(angNorm(sp.ang - P.a)), a0 = P.a;
  turnTo(P, sp.ang, dt, Math.max(P.st.turn, off / left * 1.02));
  sp.turned = (sp.turned || 0) + Math.abs(angNorm(P.a - a0));
  P.x += P.vx * dt; P.y += P.vy * dt;
  if (R.chance(0.5)) F.parts.push({ x: P.x + R.range(-1, 1) * P.size, y: P.y + R.range(-1, 1) * P.size, vx: Math.cos(sp.ang) * 60, vy: Math.sin(sp.ang) * 60, life: 0.5, max: 0.5, col: '#c9b6ff', s: 3 });
  if (sp.t >= SPOOL) hyperLaunch();
}
// Swinging a capital ship round faster than its helm ever could wrenches the hull: up to
// STRAIN of its hull for a full about-face.
const STRAIN = 0.08;
function hyperLaunch() {
  const sp = F.spool, to = sp.to, from = G.sys, days = hyperDays(from, to);
  F.spool = null;
  const wrench = sp.turned > 0.3 && !(G.cheat && G.cheat.god) ? P.st.maxArmor * STRAIN * Math.min(1, sp.turned / Math.PI) : 0;
  if (wrench) { P.armor -= wrench; if (P.armor <= 0) return playerDie(null); msg(`The forced turn wrenched the hull (−${Math.round(wrench)}).`, '#ffcf7a'); }
  // escorts back aboard come along; the rest are left behind
  let lost = 0;
  for (const e of F.ents) if (e.escort && !e.gone) { e.gone = true; lost++; }
  if (lost) { G.p.craft = Math.max(0, (G.p.craft || 0) - lost); msg(`${lost} escort${lost > 1 ? 's' : ''} didn't make it back aboard and ${lost > 1 ? 'were' : 'was'} left behind.`, '#ffcf7a', true); }
  const dest = SYS(to), gx = P.x + Math.cos(sp.ang) * 900, gy = P.y + Math.sin(sp.ang) * 900;
  F.transit = { t: 0, hyper: true, from, to, days, d0: G.day, gx, gy, sx: P.x, sy: P.y, crossed: false, col: dest.owner ? orgColor(dest.owner) : '#8899aa', c: 1, cls: 1, fail: false, rough: false };
  G.hyper = null;
}

function launchEscorts() {
  const h = HULL[G.p.hull], n = G.p.craft || 0, out = F.ents.filter(e => e.escort).length;
  if (!h.hangar || n - out <= 0) return 0;
  const C = CRAFT[h.hangar[0]], H = HULL[C.hull];
  for (let i = 0; i < n - out; i++) {
    const a = P.a + Math.PI + (i - (n - out - 1) / 2) * 0.5;
    const e = { kind: 'npc', fac: 'human', org: 'escort', role: 'escort', escort: true, h: H, name: `${C.name} ${i + 1}`, size: H.size,
      x: P.x + Math.cos(a) * (P.size + 40), y: P.y + Math.sin(a) * (P.size + 40), vx: P.vx, vy: P.vy, a: P.a, maxArmor: H.armor, maxShield: H.shield,
      acc: H.acc, turn: H.turn, vmax: H.vmax, cd: R.range(0, 0.5), think: 0, offT: 0, weapon: h.cap === 3 ? 'plasma' : 'pulse', cargo: null };
    e.armor = e.maxArmor; e.shield = e.maxShield;
    F.ents.push(e);
  }
  msg(`Hangar doors open: ${n - out} ${C.name.toLowerCase()}${n - out > 1 ? 's' : ''} launched.`, '#9cf');
  return n - out;
}
// Each frame: launch against hostiles, call escorts home when it's quiet.
function escortTick(dt) {
  if (!capOf() || F.dead) return;
  const hostile = F.ents.some(e => !e.escort && hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < 1600);
  if (hostile && !F.spool) { F.calmT = 0; if (!F.ents.some(e => e.escort)) launchEscorts(); }
  else { F.calmT = (F.calmT || 0) + dt; if (F.calmT > 6) for (const e of F.ents) if (e.escort) e.recall = true; }
}
// Escort AI when it isn't fighting: keep station on the ship, or come home and land.
// Recalled craft burn hard for home, and the hangar's tractors reel them in from P.size + 160.
function escortFly(e, dt) {
  const acc = e.acc, vm = e.vmax;
  if (e.recall) { e.acc = acc * 4; e.vmax = vm * 1.8; }
  const st = e.recall ? 0 : P.size + 50, d = goTo(e, P.x - Math.cos(P.a) * st, P.y - Math.sin(P.a) * st, dt, !e.recall);
  e.acc = acc; e.vmax = vm;
  if (e.recall && hyp(e.x - P.x, e.y - P.y) < P.size + 160) { e.gone = true; burst(e.x, e.y, '#9cf', 6, 50); }
  return d;
}
