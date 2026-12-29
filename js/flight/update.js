'use strict';
// Flight: one frame of flying.
function updateFlight(dt) {
  F.t += dt; F.hailCD -= dt;
  if (F.transit) {
    transitTick(dt);
    for (const q of F.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    F.parts = F.parts.filter(q => q.life > 0);
    return;
  }
  F.sysT += dt; // her seconds in this system: flight only, not the tunnel's, and not a berth's
  const prevDay = Math.floor(G.day);
  G.day += dt / DAY_SEC;
  if (Math.floor(G.day) !== prevDay) dailyTick();
  const st = P.st, sp0 = hyp(P.vx, P.vy);
  // ---- player control (none while the hyperdrive spools) ----
  if (!F.dead && !F.spool && (G.p.grumble || 0) >= MUTINY.days && crewCount() > 0) mutiny();
  if (F.spool && !F.dead) spoolTick(dt);
  else if (!F.dead) {
    const K = INPUT.k;
    const pad = INPUT.pad || {};
    let burn = (K.ShiftLeft || K.ShiftRight || pad.burn) && P.energy > 5;
    const manual = K.KeyW || K.ArrowUp || K.KeyS || K.ArrowDown || K.KeyA || K.KeyD || K.ArrowLeft || K.ArrowRight || K.KeyQ || K.KeyE || pad.turn || pad.thrust || pad.back || pad.strafe;
    P.sideOn = 0; P.retroOn = false;
    if (manual) F.watch = null; // the captain's hand on the helm: no pilot keeps the autopilot through a gate
    if (manual && F.auto) { F.auto = false; msg('Autopilot off.', '#9cf'); }
    let thr = false;
    const flown = F.auto && F.nav; // the autopilot has the ship this frame
    if (flown && helmsman()) { const o = pilotHelm(dt, st); thr = o.thr; burn = o.burn; } // a pilot flies it (pilot.js)
    else if (flown) {
      const p0 = locPos(F.nav, G.day), p = avoidWell(p0), detour = p !== p0, v = detour ? { x: 0, y: 0 } : locVel(F.nav, G.day);
      const dx = p.x - P.x, dy = p.y - P.y, d = hyp(dx, dy), d0 = hyp(p0.x - P.x, p0.y - P.y), stopAt = stopShort(F.nav);
      const vd = Math.min(st.vmax, Math.sqrt(2 * st.acc * 0.55 * Math.max(0, d0 - stopAt))); // the detour round a black hole doesn't stop at its waypoints
      const nearV = F.ents.some(e => SP[e.fac].etiq === 'speed' && !e.hostP && hyp(e.x - P.x, e.y - P.y) < 700);
      const vlim = nearV ? Math.min(vd, 150) : vd;
      const wvx = v.x + dx / (d || 1) * vlim, wvy = v.y + dy / (d || 1) * vlim;
      const ex = wvx - P.vx, ey = wvy - P.vy, ed = hyp(ex, ey);
      turnTo(P, Math.atan2(ey, ex), dt, st.turn);
      if (ed > 8) { const m = Math.min(ed, st.acc * dt); P.vx += ex / ed * m; P.vy += ey / ed * m; thr = true; }
      if (d0 < stopAt + 20 && ed < 30 && !detour) autopilotArrived();
    } else {
      F.helm = null;
      // S: a forward engine backs the ship off along its nose; without one, flip and burn
      const back = K.KeyS || K.ArrowDown || pad.back;
      if (!back) F.flip = null;
      else if (st.retro) { const a = st.acc * st.retro; P.vx -= Math.cos(P.a) * a * dt; P.vy -= Math.sin(P.a) * a * dt; P.retroOn = true; }
      else flipTick(dt, st);
      const flipping = F.flip && F.flip.t >= FLIP_HOLD; // the helm belongs to the flip
      if (!flipping && INPUT.mouseAim && INPUT.mx != null) { const w = INPUT.aimAt(); turnTo(P, Math.atan2(w.y - P.y, w.x - P.x), dt, st.turn); }
      // with mouse aim the mouse turns the ship, so A and D strafe like Q and E
      const left = !!(K.KeyQ || (INPUT.mouseAim && K.KeyA) || pad.strafe < 0), right = !!(K.KeyE || (INPUT.mouseAim && K.KeyD) || pad.strafe > 0); // !!: a key never pressed is undefined, one let go is false
      if (!flipping && pad.turn) P.a += st.turn * pad.turn * dt; // the stick: turns as fast as the keys, pushed all the way
      if (!flipping && !INPUT.mouseAim) {
        if (K.KeyA || K.ArrowLeft) P.a -= st.turn * dt;
        if (K.KeyD || K.ArrowRight) P.a += st.turn * dt;
      } else if (!flipping) {
        if (K.ArrowLeft) P.a -= st.turn * dt;
        if (K.ArrowRight) P.a += st.turn * dt;
      }
      if (left === right) F.noSide = false; // the no-strafe-engines note: once per press, not on repeat
      if (left !== right) {
        if (st.side) { const a = st.acc * st.side, d = P.a + (left ? -1 : 1) * Math.PI / 2; P.vx += Math.cos(d) * a * dt; P.vy += Math.sin(d) * a * dt; P.sideOn = left ? -1 : 1; }
        else if (!F.noSide) { F.noSide = true; msg(`Your ${HULL[P.hull].name} has no strafe engines${HULL[P.hull].strafe ? ': an outfitter can fit them' : ': its hull has nowhere to put them'}.`, '#889'); }
      }
      const push = K.KeyW || K.ArrowUp ? 1 : pad.thrust || 0; // the stick pushes harder the further it goes
      if (push) { const a = st.acc * (burn ? 1.8 : 1) * push; P.vx += Math.cos(P.a) * a * dt; P.vy += Math.sin(P.a) * a * dt; thr = true; }
      if (F.flip && F.flip.burn) { P.vx += Math.cos(P.a) * st.acc * dt; P.vy += Math.sin(P.a) * st.acc * dt; thr = true; }
    }
    if (flown && F.ents.some(e => hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < 1100)) { F.auto = false; msg('Autopilot off: hostile contact.', '#ff9a7a'); }
    gravityTick(dt); // a black hole's or neutron star's pull
    P.thr = thr; P.burn = burn && thr;
    P.burnHeld = !!(K.ShiftLeft || K.ShiftRight || pad.burn) && thr;
    if (P.burn) P.energy -= AFTERBURN_DRAIN * dt;
    // top speed: thrust can't push past it, but speed the afterburner already built up is kept
    // after letting go (never above the afterburner's own limit), and only thrust sheds it
    const vcap = st.vmax * (P.burn ? 1.6 : 1), sp = hyp(P.vx, P.vy), lim = Math.max(vcap, Math.min(sp0, st.vmax * 1.6));
    if (sp > lim) { P.vx *= lim / sp; P.vy *= lim / sp; }
    P.x += P.vx * dt; P.y += P.vy * dt;
    // weapons
    if (K.Space || INPUT.mdown || pad.fire) {
      P.weapons.forEach((w, i) => {
        const W = WEAPONS[w];
        if ((P.cd[i] || 0) <= 0 && P.energy >= W.energy) {
          P.energy -= W.energy; P.cd[i] = W.rate;
          fire(P, w, F.target && !F.target.dead ? F.target : nearestHostile(), i, P.weapons.length);
        }
      });
    }
    for (let i = 0; i < P.weapons.length; i++) P.cd[i] = (P.cd[i] || 0) - dt;
    P.energy = Math.min(st.energyMax, P.energy + st.energyRegen * dt);
    chargeShields(dt, st);
    if (P.hull === 'sclerite') P.armor = Math.min(st.maxArmor, P.armor + 0.8 * dt);
    // the suns: heat, degenerate matter, neutronium, and event horizons (gravity.js)
    const ds = hyp(P.x, P.y);
    sunContact(dt); tourTick();
    // crawling across a multiple-star group's shared map: nearer another sun than this one, the
    // ship is in that star's system now
    for (const l of SYS(G.sys).locs) if (l.type === 'farstar' && hyp(P.x - l.centre.x, P.y - l.centre.y) < ds) { crawlInto(l.to, l.centre); break; }
    scanTick(dt);
    F.etiqT -= dt; if (F.etiqT <= 0) { F.etiqT = 0.2; teachManners(); etiquette(); }
  } else {
    F.deadT += dt;
    if (F.pod) { F.pod.x += F.pod.vx * dt; F.pod.y += F.pod.vy * dt; F.pod.a += 0.6 * dt; P.x = F.pod.x; P.y = F.pod.y; P.vx = F.pod.vx; P.vy = F.pod.vy; }
    if (F.deadT > 2.2) announce('ship-lost');
  }
  if (P.hitT) P.hitT -= dt;
  if (F.transit) return; // the hyperdrive just fired
  escortTick(dt);
  // ---- NPCs ----
  for (const e of F.ents) {
    aiNPC(e, dt);
    const sp = hyp(e.vx, e.vy), cap = e.vmax * (e.recall ? 1.8 : 1) * 1.1; if (sp > cap) { e.vx *= cap / sp; e.vy *= cap / sp; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.hitT) e.hitT -= dt;
    if (e.maxShield) e.shield = Math.min(e.maxShield, e.shield + e.maxShield * 0.03 * dt);
  }
  F.ents = F.ents.filter(e => !e.gone);
  if (F.target && F.target.gone) F.target = null;
  // ---- traffic ----
  F.spawnT -= dt;
  if (F.spawnT <= 0) {
    F.spawnT = R.range(10, 22);
    const s = SYS(G.sys), civ = INHABITED.includes(s.status) ? R.pick(s.govs) : null;
    if (civ && !SP[ORG(civ).sp].nodock && F.ents.filter(e => s.govs.includes(e.org)).length < 3 + settlements(G.sys).length) { const e = spawnNPC(civ, R.chance(0.7) ? 'trader' : 'patrol', 'gate'); if (e.role === 'trader' && R.chance(TAC.smugglers)) smuggle(e); }
    if (R.chance(s.pirate * 0.25 * diff().raiders) && F.ents.filter(e => e.fac === 'raider').length < 4) { spawnNPC('raider', 'raider', 'gate'); }
  }
  // ---- shots ----
  for (const s of F.shots) {
    if (s.hom && !s.hom.dead) { const a = Math.atan2(s.hom.y - s.y, s.hom.x - s.x), ca = Math.atan2(s.vy, s.vx), na = ca + clamp(angNorm(a - ca), -3 * dt, 3 * dt), v = s.w.speed; s.vx = Math.cos(na) * v; s.vy = Math.sin(na) * v; if (R.chance(0.5)) F.parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, life: 0.4, max: 0.4, col: '#aaa', s: 2 }); }
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.life <= 0) continue;
    if (F.mis.length && shotHitsMissile(s)) continue;
    // hit ships
    const targets = s.own === P ? F.ents : F.ents.concat(F.dead || G.mode !== 'fly' ? [] : [P]);
    for (const t of targets) {
      if (t === s.own || t.dead) continue;
      if ((s.own === P && t.escort) || (s.own.escort && (t === P || t.escort))) continue;
      if (hyp(t.x - s.x, t.y - s.y) < t.size * 1.3 + 4) {
        s.life = 0; damage(t, s.dmg, s.w, s.own); burst(s.x, s.y, s.col, 5, 120, 0.3);
        if (t === P) { P.lastHit = F.t; sfx('hit'); }
        break;
      }
    }
    if (s.life <= 0) continue;
    for (const r of F.roids) {
      if (Math.abs(r.x - s.x) > r.r + 4 || Math.abs(r.y - s.y) > r.r + 4) continue;
      if (hyp(r.x - s.x, r.y - s.y) < r.r) { s.life = 0; r.hp -= s.dmg * (s.w.mine || 1); burst(s.x, s.y, ROID[r.type].col, 4, 90, 0.3); if (r.hp <= 0) breakRoid(r, s.own === P); break; }
    }
  }
  F.shots = F.shots.filter(s => s.life > 0);
  missileTick(dt);
  // ---- asteroids ----
  for (const r of F.roids) {
    r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.va * dt;
    if (!F.dead && Math.abs(r.x - P.x) < r.r + P.size && Math.abs(r.y - P.y) < r.r + P.size) {
      const d = hyp(r.x - P.x, r.y - P.y), m = r.r + P.size * 0.8;
      if (d < m) {
        const nx = (P.x - r.x) / d, ny = (P.y - r.y) / d, rel = (P.vx - r.vx) * nx + (P.vy - r.vy) * ny;
        if (rel < 0) { P.vx -= 1.6 * rel * nx; P.vy -= 1.6 * rel * ny; if (-rel > 80) { damage(P, -rel * 0.08, { sm: 1, am: 1 }, null); sfx('thud'); } }
        P.x = r.x + nx * m; P.y = r.y + ny * m;
      }
    }
  }
  F.roids = F.roids.filter(r => r.hp > 0);
  // ---- pickups ----
  for (const k of F.picks) {
    k.life -= dt; k.x += k.vx * dt; k.y += k.vy * dt; k.vx *= 0.99; k.vy *= 0.99;
    if (F.dead) continue;
    if (k.wait > 0) { k.wait -= dt; continue; } // just put over the side: the scoop leaves it alone
    const d = hyp(P.x - k.x, P.y - k.y);
    if (!k.dumped && d < st.reach * 2.5) { k.vx += (P.x - k.x) / d * 500 * dt; k.vy += (P.y - k.y) / d * 500 * dt; }
    if (d < P.size + 10) {
      const free = st.cargo - cargoUsed();
      if (free <= 0) { if (!k.warned) { msg('Cargo hold full.', '#ffcf7a'); k.warned = true; } continue; }
      const q = Math.min(free, k.q); G.p.cargo[k.g] = (G.p.cargo[k.g] || 0) + q; k.q -= q;
      msg(`+${q} ${GOOD[k.g].name}`, '#bfe'); sfx('pick');
      if (k.q <= 0) k.life = 0;
    }
  }
  F.picks = F.picks.filter(k => k.life > 0);
  // ---- particles ----
  for (const q of F.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  F.parts = F.parts.filter(q => q.life > 0);
  if (F.parts.length > 900) F.parts.splice(0, F.parts.length - 900);
  if (F.flash) F.flash = Math.max(0, F.flash - dt * 2);
  if (F.shake) F.shake = Math.max(0, F.shake - dt * 20);
}
