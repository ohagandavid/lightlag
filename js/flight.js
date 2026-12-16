'use strict';
// ================= player ship stats =================
function crewCount() { return G.p.crew.length + G.p.hands; }
function paxCount() { return G.jobs.filter(j => j.pax).reduce((a, j) => a + j.pax, 0); }
function nRole(r) { return G.p.crew.filter(c => c.role === r).length; }
function hasFac(f) { return G.p.mods.includes(f) || (HULL[G.p.hull].works || []).includes(f); }
function cargoUsed() { let n = 0; for (const k in G.p.cargo) n += G.p.cargo[k]; for (const j of G.jobs) if (j.type === 'deliver') n += j.qty; return n; }
function powerInfo(p = G.p) {
  const out = 10 + p.lv.reactor * 5 + (HULL[p.hull].power || 0);
  const draw = 4 + p.lv.shield * 1.5 + p.lv.engine * 1.2 + p.lv.sensor * 0.6 + p.weapons.reduce((a, w) => a + WEAPONS[w].energy * 0.5, 0) + p.mods.length * 0.8
    + (HULL[p.hull].cap ? 0 : (p.side ? 1.5 : 0) + (p.retro ? 1.2 : 0)); // capital ships have power to spare for them
  return { out, draw, eff: Math.min(1, out / draw) };
}
function pstats() {
  const p = G.p, h = HULL[p.hull], lv = p.lv, pw = powerInfo();
  const short = crewCount() + 1 < h.minCrew ? 0.7 : 1; // the captain counts
  const mf = (p.morale < 25 ? 0.82 : p.morale > 80 ? 1.05 : 1) * short;
  const eng = 1 + 0.15 * Math.min(3, nRole('engineer')), pil = 1 + 0.08 * Math.min(3, nRole('pilot'));
  return {
    maxArmor: h.armor * (1 + 0.35 * lv.armor), maxShield: h.shield * (1 + 0.4 * lv.shield),
    shieldRegen: (4 + lv.shield * 2.5 + h.shield * 0.02) * eng * pw.eff * mf,
    energyMax: 100 + lv.reactor * 40, energyRegen: (18 + lv.reactor * 9) * eng * pw.eff * mf,
    acc: h.acc * (1 + 0.12 * lv.engine) * pil * mf, vmax: h.vmax * (1 + 0.12 * lv.engine) * (0.95 + 0.05 * pil),
    turn: h.turn * pil, size: h.size,
    side: p.side ? h.strafe : 0, retro: p.retro ? h.fwd : 0, // shares of acc
    radar: 2600 + (lv.sensor + (h.sensor || 0)) * 700, scan: 380 + (lv.sensor + (h.sensor || 0)) * 160,
    reach: (45 + lv.sensor * 12) * (hasFac('tractor') ? 3 : 1),
    cargo: h.cargo + p.pods * 10, berths: h.crew + p.quarters * 2,
    env: h.env + (hasFac('env1') ? 1 : 0) + (hasFac('env2') ? 2 : 0),
    dmg: (1 + 0.12 * Math.min(4, nRole('gunner'))) * mf,
    xlat: clamp(0.25 + (hasFac('xlat') ? 0.25 : 0) + 0.12 * nRole('linguist'), 0, 0.9),
    medic: hasFac('medbay') || nRole('medic') > 0
  };
}

// ================= flight state =================
const F = { ents: [], shots: [], mis: [], launchQ: [], tracers: [], flak: { bursts: 0, power: 0 }, parts: [], picks: [], roids: [], msgs: [], t: 0, firedT: -9, scan: null, nav: null, auto: false, spawnT: 0, target: null, dead: false, etiqT: 0, hailCD: 0, deadT: 0 };
let P = null; // player entity view
const NPCH = {
  quiet: { size: 17, shape: 'quiet', col: '#e4e4ea', armor: 220, shield: 280, acc: 260, turn: 3, vmax: 420 },
  ray: { size: 34, shape: 'ray', col: '#c6f06a', armor: 170, shield: 0, acc: 150, turn: 2.0, vmax: 250 },
  worm: { size: 24, shape: 'worm', col: '#c2a878', armor: 120, shield: 0, acc: 210, turn: 2.8, vmax: 300 }
};
const NPCW = { spit: { name: 'Spit', dmg: 10, rate: 0.7, speed: 520, range: 520, energy: 0, col: '#c6f06a', sm: 1, am: 1 } };
const wpn = id => WEAPONS[id] || NPCW[id];

function msg(text, col = '#cfe8ff', log = false) {
  if (G && G.mode === 'dock' && typeof UI !== 'undefined' && UI.loc) UI.notes.push(text);
  F.msgs.push({ text, col, t: F.t });
  if (F.msgs.length > 7) F.msgs.shift();
  if (log) logAdd({ d: G.day, text });
}
// The captain's log (console, Log tab): newest first, capped so saves stay small.
function logAdd(e) { G.log.unshift(e); if (G.log.length > 80) G.log.pop(); }
function msgFrom(e, text) { msg(`${e.name} (${e.fac === 'raider' || e.fac === 'fauna' ? orgName(e.org) : SP[e.fac].name}): ${text}`, e.fac === 'raider' ? SP.raider.color : SP[e.fac].color); }

function syncP() {
  const st = pstats();
  P = G.p; P.fac = 'player'; P.size = st.size; P.st = st;
  if (P.armor == null || P.armor > st.maxArmor) P.armor = st.maxArmor;
  if (P.shield == null || P.shield > st.maxShield) P.shield = st.maxShield;
  P.maxArmor = st.maxArmor; P.maxShield = st.maxShield;
  if (!P.cd) P.cd = [];
}

// ================= systems =================
function enterSystem(sid, from) {
  G.sys = sid; const s = SYS(sid);
  F.ents = []; F.shots = []; F.mis = []; F.launchQ = []; F.tracers = []; F.flak = { bursts: 0, power: 0 }; F.parts = []; F.picks = []; F.nav = null; F.auto = false; F.target = null; F.scan = null; F.gateWarn = null; F.spool = null; F.calmT = 0; F.flip = null;
  syncP();
  if (from != null) {
    // by gate, out of the ring; by hyperdrive, out of the dark on the side it came from
    const g = gateFor(s, from), fa = stub(from), sa = stub(sid);
    const gp = g ? locPos(g, G.day) : polar(s.gateR, Math.atan2(fa.y - sa.y, fa.x - sa.x)), d = hyp(gp.x, gp.y) || 1;
    P.x = gp.x - gp.x / d * 260; P.y = gp.y - gp.y / d * 260; P.vx = -gp.x / d * 120; P.vy = -gp.y / d * 120; P.a = Math.atan2(-gp.y, -gp.x);
  }
  genRoids(s);
  if (G.visited[sid] == null) {
    G.visited[sid] = G.day; G.stats.systems++;
    const v = Math.round((INHABITED.includes(s.status) ? 200 : s.rogue ? 900 : 600) * (hasFac('lab') ? 1.5 : 1));
    G.p.data = (G.p.data || 0) + v;
    msg(`New system charted: ${s.name}${s.rogue ? ' (rogue planet)' : ''}. Exploration data +${v} cr.`, '#ffe28a', true);
  }
  if (s.owner && !G.codex[s.owner]) { G.codex[s.owner] = 1; msg(`First contact logged: ${orgName(s.owner)} (${alignName(ORG(s.owner))}). See the codex (${keyName('I')}).`, orgColor(s.owner), true); }
  for (const p of s.peoples) if (!G.codex[p.sp]) { G.codex[p.sp] = 1; if (SP[p.sp].gen) msg(`New species logged: the ${SP[p.sp].name}.`, SP[p.sp].color, true); }
  const n = learnNews(sid); if (n) msg(`${n} news item${n > 1 ? 's' : ''} received from local channels.`, '#9fd');
  tourEnter(sid, from);
  if (G.route.length && G.route[0] === sid) G.route.shift();
  if (G.route.length) { const g = navFor(s, G.route[0]); if (g) F.nav = g; } else G.route = [];
  // traffic: governments, local companies and lone captains, raiders, fauna
  const inh = INHABITED.includes(s.status), nSet = settlements(sid).length;
  if (inh) for (let i = 0; i < Math.min(9, 2 + nSet * 1.3); i++) spawnNPC(R.pick(s.govs), R.chance(0.65) ? 'trader' : 'patrol', i < 3 ? 'scatter' : 'gate');
  for (const id of s.orgs) { const o = ORG(id); if (o.kind === 'company' || o.kind === 'lone' || o.kind === 'league' || (o.kind === 'mercs' && R.chance(0.4)) || (o.kind === 'pilgrims' && R.chance(0.4))) spawnNPC(id, o.kind === 'mercs' ? 'patrol' : 'trader', o.beat ? 'beat' : 'scatter'); }
  if (!inh && R.chance(0.35)) { const nb = links(sid).map(e => polOf(e.to).owner).filter(isPolity); if (nb.length) spawnNPC(R.pick(nb), 'trader', 'gate'); }
  const pir = (s.pirate + (G.events.some(e => e.type === 'pirates' && e.sys === sid && evtActive(e)) ? 0.6 : 0)) * diff().raiders;
  if (R.chance(pir)) for (let i = 0; i < R.int(1, s.den ? 5 : 3); i++) spawnNPC('raider', 'raider', 'scatter');
  if (R.chance(s.fauna)) for (let i = 0; i < R.int(1, 3); i++) spawnNPC('fauna', 'fauna', 'belt');
  if (isPolity(s.owner) && !s.capital) {
    const foes = new Set(); for (const e of links(sid)) { const o = polOf(e.to).owner; if (isPolity(o) && o !== s.owner && warState(s.owner, o, sid)) foes.add(o); }
    for (const o of foes) { for (let i = 0; i < R.int(1, 3); i++) spawnNPC(o, 'patrol', 'gate'); msg(`Warning: ${orgName(o)} warships active. This system is at war with them.`, '#ff9a7a'); }
  }
  for (const j of G.jobs) if (j.type === 'bounty' && j.sys === sid && !j.spawned) {
    j.spawned = true; j.left = j.count;
    const a = R.range(0, TAU), rr = R.range(2500, 5000);
    for (let i = 0; i < j.count; i++) { const e = spawnNPC(j.target || 'raider', 'raider', { x: Math.cos(a) * rr + R.range(-300, 300), y: Math.sin(a) * rr + R.range(-300, 300) }); e.bounty = j.id; e.name = `${e.name} [bounty]`; }
    msg(`Bounty target located in ${s.name}. Marked red on radar.`, '#ff9a7a');
  }
  autosave();
}

function genRoids(s) {
  F.roids = [];
  const r = RNG(hashStr('roid' + s.id + ':' + Math.floor(G.day / 8)));
  for (const b of s.belts) for (let c = 0; c < b.n; c++) {
    const a = b.a0 + c * TAU / b.n + r.range(-0.3, 0.3), rr = b.r + r.range(-200, 200);
    const cx = Math.cos(a) * rr, cy = Math.sin(a) * rr;
    for (let k = r.int(14, 26); k > 0; k--) {
      const rad = r.range(10, 46);
      const type = r.wpick({ ore: 6, ice: 2, crystal: 0.8 + b.rich, rich: 0.3 + b.rich * 0.8 });
      F.roids.push(mkRoid(cx + r.range(-650, 650), cy + r.range(-650, 650), rad, type, r));
    }
  }
}
function mkRoid(x, y, rad, type, r = R) {
  const o = { x, y, vx: r.range(-6, 6), vy: r.range(-6, 6), r: rad, a: r.range(0, TAU), va: r.range(-0.4, 0.4), type, hp: rad * 2.2, shape: Array.from({ length: 9 }, () => r.range(0.72, 1.12)) };
  // one asteroid in 25, other than plain ore, hides a xeno-artifact (read off its shape, so
  // a belt's random draws, and so its layout, stay as they were)
  o.art = type !== 'ore' && Math.floor(o.shape[0] * 1e6) % 25 === 0;
  return o;
}
// A trader turned smuggler: Dreamspore in the hold, transponder off.
function smuggle(e) { e.smuggler = true; e.cargo = 'narc'; return e; }
const ROIDC = { ore: '#8b7d6e', ice: '#b8d8e8', crystal: '#b48cff', rich: '#d8a050' };
const ROIDG = { ore: 'ore', ice: 'water', crystal: 'crystal', rich: 'iso' };

function npcHull(fac, role) {
  if (fac === 'quiet') return NPCH.quiet;
  if (fac === 'fauna') return R.chance(0.5) ? NPCH.ray : NPCH.worm;
  const pool = {
    human: role === 'trader' ? ['skiff', 'pelican', 'pelican', 'atlas'] : ['kestrel', 'kestrel', 'pelican'],
    kesh: ['sclerite'], vashti: ['lancer'], thalm: ['tidecaller'], oru: ['drifter'],
    free: ['skiff', 'pelican', 'corsair', 'pathfinder'], raider: ['corsair', 'corsair', 'kestrel', 'skiff']
  }[fac] || SP[fac].hulls || ['skiff', 'pelican'];
  return HULL[R.pick(pool)];
}
// org: an organisation id, or 'raider' (the local raiders) or 'fauna'.
function spawnNPC(org, role, where) {
  const s = SYS(G.sys);
  if (org === 'raider') org = raiderOrg(s);
  if (org === 'fauna') role = 'fauna';
  const o = ORG(org), fac = role === 'raider' ? 'raider' : role === 'fauna' ? 'fauna' : o.sp && SP[o.sp] ? o.sp : 'free', h = npcHull(fac, role);
  const mult = role === 'patrol' ? 1.3 : role === 'raider' ? 0.9 + Math.min(0.8, G.stats.kills * 0.01) : 1;
  const e = {
    kind: 'npc', fac, org, role, h, name: R.pick(SP[fac].names || ['Unknown']), size: h.size,
    x: 0, y: 0, vx: 0, vy: 0, a: R.range(0, TAU), maxArmor: h.armor * mult, maxShield: h.shield * mult,
    acc: h.acc * 0.9, turn: h.turn * 0.9, vmax: h.vmax * (role === 'trader' ? 0.7 : 0.9), cd: R.range(0, 1), think: 0, offT: 0,
    weapon: fac === 'fauna' ? 'spit' : fac === 'quiet' ? 'ion' : role === 'trader' ? 'pulse' : R.pick(role === 'raider' ? ['pulse', 'driver', 'ion', 'pulse', 'seeker'] : ['driver', 'plasma', 'pulse']),
    cargo: role === 'trader' ? R.pick(GOODS.filter(g => !g.illegal)).id : null
  };
  if (fac === 'fauna') e.name = e.h === NPCH.ray ? 'Void-ray' : 'Lithovore';
  e.armor = e.maxArmor; e.shield = e.maxShield;
  if (role === 'raider' && R.chance(0.3)) e.mag = 2; // a light launcher with two guided missiles
  if (role === 'patrol') e.flak = 1;
  let pos;
  if (where && where.x != null) pos = where;
  else if (where === 'gate') { const g = R.pick(s.locs.filter(l => l.type === 'gate')); pos = g ? locPos(g, G.day) : polar(6000, R.range(0, TAU)); }
  else if (where === 'belt' && s.belts.length) { const b = R.pick(s.belts); pos = polar(b.r, b.a0 + R.range(0, TAU)); }
  else if (where === 'beat' && o.beat) { const l = s.locs.find(x => x.name === o.beat) || (s.belts.length ? null : null); pos = l ? locPos(l, G.day) : s.belts.length ? polar(s.belts[0].r, s.belts[0].a0 + R.range(0, TAU)) : polar(R.range(1800, 7000), R.range(0, TAU)); e.beat = l || null; }
  else pos = polar(R.range(1800, 7000), R.range(0, TAU));
  e.x = pos.x + R.range(-200, 200); e.y = pos.y + R.range(-200, 200);
  // keep fresh spawns away from the player
  if (hyp(e.x - P.x, e.y - P.y) < 900 && role !== 'trader') { e.x += 1200; }
  pickGoal(e);
  F.ents.push(e);
  return e;
}
function pickGoal(e) {
  const s = SYS(G.sys);
  if (e.role === 'trader') { const near = e.beat && R.chance(0.7) ? s.locs.filter(l => l.settle && l.dock && l.orbit && s.locs[l.orbit.p] === e.beat) : []; const opts = near.length ? near : s.locs.filter(l => (l.settle && l.dock) || l.type === 'gate'); e.dest = R.pick(opts); e.wp = null; if (!e.dest) { e.role = 'patrol'; pickGoal(e); } }
  else if (e.role === 'fauna') e.wp = { x: e.x + R.range(-1500, 1500), y: e.y + R.range(-1500, 1500) };
  else { const l = R.pick(s.locs); const p = locPos(l, G.day); e.wp = { x: p.x + R.range(-600, 600), y: p.y + R.range(-600, 600) }; e.dest = null; }
}

// ================= hostility =================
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

// ================= physics helpers =================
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

// ================= NPC AI =================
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

// ================= weapons =================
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
  if (src !== P) return;
  G.stats.kills++;
  const s = SYS(G.sys);
  if (e.fac === 'raider') {
    addRep(e.org, -5);
    for (const k of new Set([...s.govs, s.ally, ...s.orgs.filter(id => ORG(id).moral !== 'E')])) if (k && k !== e.org) addRep(k, 0.6);
    if (isPolity(s.owner) && ORG(s.owner).sp !== 'quiet' && ORG(s.owner).moral !== 'E') { const b = R.int(120, 380); G.p.credits += b; G.stats.earned += b; msg(`Raider destroyed. ${orgName(s.owner)} bounty: ${b} cr.`, '#ffe28a'); }
    else msg('Raider destroyed.', '#ffe28a');
    if (e.bounty) { const j = G.jobs.find(j => j.id === e.bounty); if (j) { j.left--; if (j.left <= 0) completeJob(j, `Bounty complete in ${s.name}.`); } }
  } else if (e.fac === 'fauna') { msg(`${e.name} killed.`, '#c6f06a'); }
  else {
    addRep(e.org, -12);
    for (const k of Object.keys(U.orgs)) if (k !== e.org && isPolity(k) && trueWar(k, e.org)) addRep(k, 3);
    msg(`You destroyed a vessel of ${orgName(e.org)}. They will remember.`, '#ff9a7a', true);
  }
}
function playerDie(src) {
  if (F.dead) return;
  F.dead = true; F.deadT = 0; P.armor = 0; F.spool = null;
  explode(P.x, P.y, P.size * 2, '#ffd0a0'); sfx('boom');
  msg('Hull breach. Escape pods away.', '#ff6a5a', true);
}

// ================= mutiny =================
// A crew whose morale stays under MUTINY.low for MUTINY.days days running takes the ship, the
// first moment the captain is out in open space. Morale back up to MUTINY.calm calms them.
const MUTINY = { low: 10, calm: 25, days: 3 };
function mutinyDaily(p) {
  if (crewCount() === 0 || p.morale >= MUTINY.calm) { p.grumble = 0; return; }
  if (p.morale >= MUTINY.low) return;
  p.grumble = (p.grumble || 0) + 1;
  // marines from a manned barracks hold the bridge: the ringleaders go to the brig instead
  if (p.grumble >= MUTINY.days && marines(p)) {
    p.grumble = 0; p.morale = MUTINY.calm;
    msg(`Mutiny! The marines held the bridge and put it down. The ringleaders are in the brig, and the rest of the crew have gone back to work.`, '#ffcf7a', true);
    return;
  }
  if (F.quiet || p.grumble >= MUTINY.days) return;
  if (p.grumble === 1) msg('The crew are muttering behind closed doors. Morale is at rock bottom.', '#ff9a7a', true);
  else msg('The ringleaders have stopped hiding it. Feed the crew, pay them, or lose the ship.', '#ff6a5a', true);
}
// The mutineers are decent about it: the captain goes over the side in an escape pod, and they
// fly off with the ship, its cargo and the whole crew, making for the farthest gate.
function mutiny() {
  const p = G.p, h = HULL[p.hull], s = SYS(G.sys);
  F.dead = true; F.deadT = 0; F.mutiny = true; F.spool = null; F.auto = false;
  const out = P.a + Math.PI / 2;
  F.pod = { x: P.x, y: P.y, vx: P.vx + Math.cos(out) * 40, vy: P.vy + Math.sin(out) * 40, a: P.a };
  const gates = s.locs.filter(l => l.type === 'gate'), far = gates.sort((a, b) => { const pa = locPos(a, G.day), pb = locPos(b, G.day); return hyp(pb.x - P.x, pb.y - P.y) - hyp(pa.x - P.x, pa.y - P.y); })[0];
  const e = {
    kind: 'npc', fac: 'free', org: 'mutineers', role: 'trader', h, name: `${h.name} (mutineers)`, size: h.size, mutineers: true,
    x: P.x, y: P.y, vx: P.vx - Math.cos(out) * 60, vy: P.vy - Math.sin(out) * 60, a: P.a, maxArmor: h.armor, maxShield: h.shield,
    acc: h.acc, turn: h.turn, vmax: h.vmax, cd: 1, think: 0, offT: 0, weapon: p.weapons[0] || 'pulse', cargo: null, dest: far || null
  };
  e.armor = P.armor; e.shield = P.shield;
  if (!far) e.wp = { x: P.x + Math.cos(P.a) * 8000, y: P.y + Math.sin(P.a) * 8000 };
  F.ents.push(e); if (F.target === e) F.target = null;
  sfx('boom');
  msg(`Mutiny! The crew have taken the bridge. You are sealed into an escape pod with a few days of rations and put over the side.`, '#ff6a5a', true);
  logAdd({ d: G.day, text: `Lost the ${h.name} to mutiny in ${s.name}.`, kind: 'mutiny' });
}

// ================= pickups & effects =================
function dropPick(x, y, g, q) { F.picks.push({ x, y, vx: R.range(-60, 60), vy: R.range(-60, 60), g, q, life: 90 }); }
function burst(x, y, col, n, sp, life = 0.6) { for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = R.range(0.2, 1) * sp; F.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * R.range(0.5, 1.2), max: life, col, s: R.range(1, 3) }); } }
function explode(x, y, size, col) { burst(x, y, col, 30 + size, 220, 1.1); burst(x, y, '#fff', 10, 90, 0.4); F.parts.push({ x, y, vx: 0, vy: 0, life: 0.5, max: 0.5, col: '#fff', s: size * 2.5, ring: true }); }

// ================= player actions =================
function nearestInteract() {
  const s = SYS(G.sys); let best = null, bd = Infinity;
  for (const l of s.locs) {
    if (l.type === 'anomaly' || (l.type === 'planet' && PK[l.kind].hz >= 5 && !l.settle)) continue;
    if (l.type === 'node' || l.type === 'farstar') continue;
    const p = locPos(l, G.day), d = hyp(p.x - P.x, p.y - P.y) - (l.radius || 30);
    const reach = l.type === 'gate' ? 170 : 110;
    if (d < reach && d < bd) { bd = d; best = l; }
  }
  return best;
}
function relSpeed(l) { const v = locVel(l, G.day); return hyp(P.vx - v.x, P.vy - v.y); }
function interact() {
  const l = nearestInteract(); if (!l) return;
  if (l.type === 'gate') return jump(l);
  if (l.type === 'gatehalf') {
    const i = (G.p.gatekits || []).findIndex(k => GATEKIT[k.kit].ring === 2);
    if (i < 0) return msg('Half of a medium gate, unfinished and dark. Its other half must be brought here in a worldship\'s gate cradle.', '#c9b6ff');
    const e = setDownGate(i, l); if (e) msg(e, '#ffcf7a'); return;
  }
  if (relSpeed(l) > 170) { msg('Too fast to dock. Match speed first (S: flip and burn, or your forward engine).', '#ffcf7a'); return; }
  UI.dock(l);
}
// ---- gate transit: the crossing takes its full days, for the player as for everyone else.
// The animation runs in three beats: the ship dives into the gate (IN), the throat of the gate
// with the days ticking by (TUN), then it opens onto the new system (OUT). The simulation
// jumps forward at the end of IN, hidden behind the tunnel.
// Slow enough to read the readout in the tunnel: about five and a half seconds in all.
const TRANSIT = { IN: 0.8, TUN: 3.6, OUT: 1.1 };
// A link's condition matters: worn links shake the hull, failing ones can tear a ship apart.
// A transit ward (one use) turns a total loss into heavy damage.
function jump(g, to) {
  if (!g || g.type !== 'gate' || F.transit || F.dead) return;
  if (to == null) {
    // a capital ship always gets the list, to pick a gate it fits or a hyperdrive target
    if (capOf() && !(g.links.length === 1 && fitsRing(linkRing(linkBetween(G.sys, g.links[0]))))) return UI.gatePick(g);
    if (g.links.length === 1) to = g.links[0];
    else if (G.route.length && g.links.includes(G.route[0])) to = G.route[0];
    else return UI.gatePick(g);
  }
  const from = G.sys, link = linkBetween(from, to); if (!link) return;
  if (!fitsRing(linkRing(link))) { msg(`Your ${HULL[G.p.hull].name} is too big for this ${GATECLS[linkRing(link)].sz} gate.`, '#ffcf7a'); hyperTarget(to); return; }
  const c = linkCond(link.key), dest = SYS(to), days = link.days;
  if (c <= 0.02) { msg(`The link to ${dest.name} has collapsed. The ring is dark.`, '#ff9a7a'); return; }
  if (c < 0.55 && !G.p.wards && F.gateWarn !== link.key) { F.gateWarn = link.key; msg(`Link to ${dest.name} is ${condLabel(c)} (${Math.round(c * 100)}%). A transit could destroy the ship; transit wards are sold at high-tech stations. Jump again to risk it.`, '#ffcf7a'); return; }
  F.gateWarn = null;
  // the outcome is fixed on entry and lands on arrival
  const pDmg = clamp(0.03 + (1 - c) * 0.7 + (link.cls - 1) * 0.06, 0, 0.97), pLoss = c < 0.55 ? (0.55 - c) * 0.9 * (1 + (link.cls - 1) * 0.3) : 0;
  const fail = R.chance(pLoss), rough = !fail && R.chance(pDmg);
  const gp = locPos(g, G.day);
  F.transit = { t: 0, from, to, days, d0: G.day, gx: gp.x, gy: gp.y, sx: P.x, sy: P.y, crossed: false, col: dest.owner ? orgColor(dest.owner) : '#8899aa', c, cls: link.cls, fail, rough, scrape: scrapes(linkRing(link)) };
  F.auto = false; INPUT.k = {}; INPUT.mdown = false;
  tourLeave(to);
  sfx('jump');
  const need = Math.ceil((crewCount() + paxCount()) / 4 * (hasFac('galley') ? 0.5 : 1)) * days, food = FOODS.reduce((a, f) => a + (G.p.cargo[f] || 0), 0);
  if (food < need) msg(`Warning: the crossing takes ${days} days and the galley holds ${food} of the ${need} rations the crew will eat.`, '#ffcf7a');
}
// Advances the world through the crossing and arrives at the far gate.
function crossGate(tr) {
  const p = G.p, c0 = p.credits, f0 = FOODS.reduce((a, f) => a + (p.cargo[f] || 0), 0), m0 = p.morale, k0 = { ...G.known };
  F.quiet = true;
  const end = tr.d0 + tr.days;
  while (G.day < end) { const next = Math.min(end, Math.floor(G.day) + 1); G.day = next; if (next === Math.floor(next)) dailyTick(); }
  F.quiet = false;
  tr.crossed = true;
  const dest = SYS(tr.to);
  if (tr.fail && !(p.wards > 0)) {
    msg(`The link to ${dest.name} failed mid-transit. The ship came apart in the throat of the gate.`, '#ff6a5a', true);
    playerDie(null); F.transit = null; return;
  }
  const f1 = FOODS.reduce((a, f) => a + (p.cargo[f] || 0), 0), paid = c0 - p.credits, ate = f0 - f1;
  const route = `${SYS(tr.from).name} → ${dest.name}`;
  const dd = `${tr.days} day${tr.days === 1 ? '' : 's'}`, costs = `${paid > 0 ? ` Wages ${fmt(paid)} cr.` : ''}${ate > 0 ? ` Rations eaten: ${ate}.` : ''}`;
  const how = tr.hyper ? 'Hyperdrive jump' : 'Gate transit', inside = tr.hyper ? 'in hyperspace' : 'in the gate';
  const text = `${how} ${route}: ${dd} ${inside}, day ${tr.d0.toFixed(1)} to day ${G.day.toFixed(1)}.${costs}${Math.round(p.morale) !== Math.round(m0) ? ` Morale ${Math.round(m0)} → ${Math.round(p.morale)}.` : ''}`;
  // short form on the HUD, stamped for the end of the animation so it doesn't fade while hidden
  msg(`${route}: ${dd} ${inside}, arrived day ${G.day.toFixed(1)}.${costs}`, '#c9b6ff');
  F.msgs[F.msgs.length - 1].t += Math.max(0, TRANSIT.IN + TRANSIT.TUN + TRANSIT.OUT - tr.t);
  logAdd({ d: G.day, text, kind: 'transit', hyper: !!tr.hyper, from: tr.from, to: tr.to, days: tr.days, d0: tr.d0, wages: paid, food: ate, morale: [Math.round(m0), Math.round(p.morale)] });
  enterSystem(tr.to, tr.from);
  if (!tr.hyper) gateArrival(tr.from, tr.to);
  if (tr.scrape) { const d = P.st.maxArmor * 0.03; P.armor = Math.max(1, P.armor - d); F.shake = 6; msg(`Your ${HULL[p.hull].name} only just scrapes through the medium gate (−${Math.round(d)} hull).`, '#ffcf7a'); }
  if (p.morale < m0 - 5) msg(`Morale fell to ${Math.round(p.morale)} during the crossing${f1 === 0 ? ': the galley ran empty' : ''}.`, '#ffcf7a');
  let damage = null; // what a worn or failing link did to the ship, for the top of the gate-exit panel
  if (tr.fail) {
    p.wards--; P.shield = 0; P.armor = Math.max(1, P.st.maxArmor * R.range(0.12, 0.35)); F.shake = 12;
    damage = `The link to ${dest.name} failed mid-transit. Your transit ward burned out holding the ship together. Hull critical.`;
    msg(damage, '#ff6a5a', true);
  } else if (tr.rough) {
    const d = P.st.maxArmor * clamp(0.04 + (1 - tr.c) * 0.45, 0.04, 0.6) * R.range(0.5, 1.2) * (1 + (tr.cls - 1) * 0.2);
    P.shield = Math.max(0, P.shield - d); P.armor = Math.max(1, P.armor - d * 0.6); F.shake = 8;
    damage = `Rough transit: the ${condLabel(tr.c)} link shook the hull (−${Math.round(d * 0.6)} hull).`;
    msg(damage, '#ffcf7a');
  }
  // What happened in the gate, for the gate-exit panel (and anything else that reports on it).
  const last = G.route.length ? G.route[G.route.length - 1] : null;
  tr.sum = F.lastTransit = {
    from: tr.from, to: tr.to, days: tr.days, d0: tr.d0, day: G.day, paid: Math.max(0, paid), eaten: Math.max(0, f0 - f1), food: f1,
    morale0: m0, morale: p.morale, credits: p.credits,
    damage,
    news: G.events.filter(e => G.known[e.id] != null && k0[e.id] == null).map(e => e.text),
    route: last == null ? null : { dest: last, jumps: G.route.length, days: routeDays() }
  };
  return tr.sum;
}
function transitTick(dt) {
  const tr = F.transit; tr.t += dt;
  const k = clamp(tr.t / TRANSIT.IN, 0, 1), e = k * k;
  if (!tr.crossed) {
    // dive toward the centre of the ring
    P.x = tr.sx + (tr.gx - tr.sx) * e; P.y = tr.sy + (tr.gy - tr.sy) * e;
    P.a = Math.atan2(tr.gy - tr.sy, tr.gx - tr.sx); P.thr = true; P.burn = true;
    if (R.chance(0.6)) F.parts.push({ x: P.x, y: P.y, vx: R.range(-30, 30), vy: R.range(-30, 30), life: 0.5, max: 0.5, col: '#9fe0ff', s: 3 });
    if (k >= 1) { crossGate(tr); if (F.dead) { P.thr = false; P.burn = false; return; } }
  }
  if (tr.t >= TRANSIT.IN + TRANSIT.TUN + TRANSIT.OUT) {
    F.transit = null; P.thr = false; P.burn = false; F.flash = 0.35;
    if (GATEPAUSE.on && tr.sum && !UI.open) UI.gatePause(tr.sum); // the main loop holds the world while it is open
  }
}
// Completes any transit at once (tests, and anything that must not wait for the animation). Never pauses.
function finishTransit() { const tr = F.transit; if (!tr) return; if (!tr.crossed) crossGate(tr); F.transit = null; P.thr = false; P.burn = false; }
function hail() {
  if (F.hailCD > 0) return; F.hailCD = 1.5;
  let e = F.target && !F.target.dead && F.target.kind === 'npc' && hyp(F.target.x - P.x, F.target.y - P.y) < 1800 ? F.target : null;
  if (!e) { let bd = 1600; for (const o of F.ents) { const d = hyp(o.x - P.x, o.y - P.y); if (d < bd) { bd = d; e = o; } } }
  if (!e) { msg('No one in hailing range.', '#889'); return; }
  sfx('hail');
  const sp = SP[e.fac];
  if (isPolity(e.org) && !G.codex[e.org]) { G.codex[e.org] = 1; G.codex[e.fac] = 1; msg(`First contact logged: ${orgName(e.org)}.`, sp.color, true); }
  if (e.fac === 'raider') { msgFrom(e, R.pick(sp.greet)); if (cargoUsed() === 0 && R.chance(0.2)) { e.role = 'trader'; e.dest = R.pick(SYS(G.sys).locs.filter(l => l.type === 'gate')); msgFrom(e, 'Empty hold? Not worth the ammo.'); } return; }
  if (e.fac === 'fauna') { msg(`${e.name}: ${R.pick(sp.greet)}`, sp.color); return; }
  e.hailed = true;
  if (e.hostP) {
    const ch = clamp(0.25 + P.st.xlat * 0.6 + rep(e.org) / 200 - (e.hailFails || 0) * 0.1, 0.05, 0.92);
    if (R.f() < ch) { e.hostP = false; e.enemy = null; e.offT = 12; e.warned = true; msgFrom(e, R.pick(sp.calm)); for (const o of F.ents) if (o.org === e.org && hyp(o.x - e.x, o.y - e.y) < 2200) { o.hostP = false; o.enemy = null; o.offT = 12; } }
    else { e.hailFails = (e.hailFails || 0) + 1; msg(R.pick(['Your apology translated as an insult to their grandmother.', 'The translator produced only static.', 'They heard "surrender your young". Hail failed.', 'Translation garbled. They are not listening.']), '#ff9a7a'); }
    return;
  }
  msgFrom(e, R.pick(sp.greet));
  // ships carry news from where they've been
  const unknown = G.events.filter(ev => G.known[ev.id] == null && knows(ev, G.sys) === false && G.day > ev.t + newsLag(ev.sys, G.sys) * 0.6);
  if (unknown.length && R.chance(0.5)) { const ev = R.pick(unknown); G.known[ev.id] = G.day; msg(`They pass on news: ${ev.text}`, '#9fd'); }
}
function scanStart() {
  let tgt = null;
  const st = P.st;
  if (F.target && !F.target.dead && hyp(F.target.x - P.x, F.target.y - P.y) < st.scan * 3) tgt = F.target;
  if (!tgt) {
    let bd = Infinity;
    for (const l of SYS(G.sys).locs) {
      if (l.type !== 'planet' && l.type !== 'anomaly' && l.type !== 'derelict') continue;
      const p = locPos(l, G.day), d = hyp(p.x - P.x, p.y - P.y) - l.radius;
      if (d < st.scan && d < bd) { bd = d; tgt = l; }
    }
  }
  if (!tgt) { msg(`Nothing within scan range (${Math.round(st.scan)}). Get closer to a world, anomaly, or ship.`, '#889'); return; }
  F.scan = { tgt, t: 0, need: tgt.kind === 'npc' ? 0.6 : 1.6 };
  sfx('scan');
  if (tgt.kind === 'npc' && tgt.fac === 'oru') offend(tgt, true);
}
function scanTick(dt) {
  const sc = F.scan; if (!sc) return;
  const t = sc.tgt, p = t.kind === 'npc' ? t : locPos(t, G.day);
  const range = (t.kind === 'npc' ? P.st.scan * 3 : P.st.scan) + (t.radius || 0) + 60;
  if (hyp(p.x - P.x, p.y - P.y) > range || t.dead) { F.scan = null; msg('Scan lost: out of range.', '#889'); return; }
  sc.t += dt; if (sc.t < sc.need) return;
  F.scan = null;
  const lab = hasFac('lab') ? 1.5 : 1;
  if (t.kind === 'npc') { msg(`Scan: ${t.name}, ${SP[t.fac].name} ${t.h.name || 'organism'}. Hull ${Math.round(t.armor)}/${Math.round(t.maxArmor)}, shields ${Math.round(t.shield)}. Armed: ${wpn(t.weapon).name}.`, '#bde'); return; }
  if (t.type === 'planet') {
    const prim = t.primitive ? ` Life signs: a ${t.primitive.era} civilisation of ${SP[t.primitive.sp].name}. Non-interference applies.` : '';
    if (prim && !G.codex[t.primitive.sp]) G.codex[t.primitive.sp] = 1;
    if (G.surveyed[t.id] != null) { msg(`${t.name}: already surveyed. ${locType(t)}, hazard ${t.hazard} (${PK[t.kind].ht}).${prim}`, '#bde'); return; }
    G.surveyed[t.id] = G.day; G.stats.surveys++;
    const v = Math.round((140 + t.hazard * 90 + (SYS(G.sys).owner ? 0 : 120) + (t.primitive ? 600 : 0) + (t.rogue ? 400 : 0)) * lab);
    G.p.data = (G.p.data || 0) + v;
    msg(`Survey complete: ${t.name}. ${locType(t)}, hazard ${t.hazard}: ${PK[t.kind].ht}.${prim} Data +${v} cr.`, '#ffe28a', !!prim);
    for (const j of G.jobs) if (j.type === 'survey' && j.sys === G.sys) { j.done++; if (j.done >= j.need) completeJob(j, 'Survey contract fulfilled; data transmitted.'); }
  } else if (t.type === 'anomaly') {
    if (G.scanned[t.id] != null) { msg(`${t.name}: already studied. It hums at you, reproachfully.`, '#bde'); return; }
    G.scanned[t.id] = G.day;
    const v = Math.round(R.range(1100, 2600) * lab); G.p.data = (G.p.data || 0) + v;
    const fx = R.int(0, 3);
    let extra = '';
    if (fx === 0) { G.day += 2; extra = 'Your chronometers disagree with each other. Two days have passed.'; }
    else if (fx === 1) { G.p.morale = Math.min(100, G.p.morale + 15); extra = 'The crew stood at the viewports for an hour. Morale +15.'; }
    else if (fx === 2) { const d = region(G.sys, 5, 200).map(SYS).filter(s => s.locs.some(l => l.type === 'derelict' && G.looted[l.id] == null)); if (d.length) { const s = R.pick(d); const l = s.locs.find(l => l.type === 'derelict' && G.looted[l.id] == null); G.hints[l.id] = 1; extra = `In the static: a distress beacon from ${s.name}. Marked on your map.`; } }
    else { P.shield = 0; extra = 'A surge drains your shields.'; }
    msg(`Anomaly studied: ${t.name}. Data +${v} cr. ${extra}`, '#ffe28a', true);
  } else if (t.type === 'derelict') {
    if (G.jobs.some(j => j.type === 'inspect' && j.loc === t.id)) return inspectScan(t);
    msg(`${t.name}: ${G.looted[t.id] != null ? 'already stripped.' : 'life support dead, cargo bay sealed. Board with E.'}`, '#bde');
    G.hints[t.id] = 1;
  }
}
function offend(e, byScan = false) {
  if (e.hostP || e.offT > 0) return;
  e.offT = 8;
  const sp = SP[e.fac];
  const ch = P.st.xlat * (e.warned ? 0.35 : 1);
  if (R.f() < ch) { e.warned = true; msgFrom(e, '(translated) ' + R.pick(sp.forgive)); addRep(e.org, -1); }
  else {
    e.hostP = true; addRep(e.org, -3); msgFrom(e, R.pick(sp.offend)); sfx('alarm');
    for (const o of F.ents) if (o.org === e.org && o !== e && hyp(o.x - e.x, o.y - e.y) < 1400 && R.chance(0.6)) o.hostP = true;
  }
  if (!G.etiqKnown[e.fac]) { G.etiqKnown[e.fac] = 1; msg(`Codex: ${sp.etiqText}`, '#ffe28a', true); }
}
function etiquette() {
  const sp = hyp(P.vx, P.vy);
  for (const e of F.ents) {
    if (!SP[e.fac].etiq || e.hostP || e.offT > 0 || e.dead) continue;
    const d = hyp(e.x - P.x, e.y - P.y);
    switch (SP[e.fac].etiq) {
      case 'speed': if (d < 450 && sp > 170) offend(e); break;
      case 'weapons': if (d < 800 && F.t - F.firedT < 0.3) offend(e); break;
      case 'hail': if (d < 380 && !e.hailed) offend(e); break;
      case 'proximity': if (d < 320) offend(e); break;
    }
  }
}
function cycleTarget(hostileOnly) {
  const list = F.ents.filter(e => !e.dead && hyp(e.x - P.x, e.y - P.y) < P.st.radar && (!hostileOnly || hostileTo(e, P))).sort((a, b) => hyp(a.x - P.x, a.y - P.y) - hyp(b.x - P.x, b.y - P.y));
  if (!list.length) { F.target = null; return; }
  const i = list.indexOf(F.target); F.target = hostileOnly ? list[0] : list[(i + 1) % list.length];
}
function cycleNav() {
  const s = SYS(G.sys);
  const list = s.locs.filter(l => l.settle || l.type === 'gate' || l.type === 'derelict' || l.type === 'anomaly' || (l.type === 'planet' && !l.moon)).sort((a, b) => { const pa = locPos(a, G.day), pb = locPos(b, G.day); return hyp(pa.x - P.x, pa.y - P.y) - hyp(pb.x - P.x, pb.y - P.y); });
  const i = list.indexOf(F.nav); F.nav = list[(i + 1) % list.length];
  msg(`Nav: ${locName(F.nav)} (${locType(F.nav)})`, '#9cf');
}

// Crosses into another star's system of the same multiple-star group, mid-flight: the ship
// keeps its place and speed in the shared map, now measured from the new sun. The autopilot
// carries on along the route, or brings the ship in among the new star's worlds.
function crawlInto(sid, off) {
  const from = G.sys, keep = { x: P.x - off.x, y: P.y - off.y, vx: P.vx, vy: P.vy, a: P.a }, auto = F.auto, routed = G.route[0] === sid;
  enterSystem(sid, null);
  Object.assign(P, keep);
  const s = SYS(sid);
  if (!F.nav && routed && !G.route.length) {
    // the route ends here: in to the star's main port (its biggest dock), else its innermost world
    const ports = s.locs.filter(l => l.settle && l.dock && l.type !== 'node').sort((p, q) => q.pop - p.pop);
    const worlds = s.locs.filter(l => l.type === 'planet' && !l.moon).sort((p, q) => hyp(locPos(p, G.day).x, locPos(p, G.day).y) - hyp(locPos(q, G.day).x, locPos(q, G.day).y));
    F.nav = ports[0] || worlds[0] || { type: 'waypoint', name: `${s.name} inner system`, fixed: { x: 0, y: 2 * AU }, radius: 40 };
  }
  F.auto = auto && !!F.nav;
  msg(`Crossed into the ${s.name} system on your own engines.`, '#9cf');
}

// Flip and burn, for a ship with no forward engine: hold S for FLIP_HOLD seconds and the ship
// swings 180 degrees at its own turn rate, then its main drive fires, on through a standstill
// up to top speed the other way. Let go during the swing and it stays where it had got to.
const FLIP_HOLD = 1;
const AFTERBURN_DRAIN = 78; // power a second while the afterburner fires
// Shields charge from the same power store: SHIELD_POWER power per point of shield, a quarter of
// that on a capital ship (its emitters run off the power plant). They take only what the guns and
// the afterburner leave, nothing at all while the afterburner burns, and with the store empty no
// more than the reactor makes.
const SHIELD_POWER = 2;
const shieldPower = (p = G.p) => SHIELD_POWER * (HULL[p.hull].cap ? 0.25 : 1);
const SHIELD_START = 30; // shield points' worth of power to start the emitters after switching them off
const shieldStart = (p = G.p) => SHIELD_START * shieldPower(p);
// K: switched off, the shields drop to nothing and draw no power; switching them on costs a
// lump of power to start the emitters, and they won't start without it.
function toggleShields() {
  if (F.spool || F.dead) return;
  if (!P.shOff) { P.shOff = true; P.shield = 0; P.charging = false; msg('Shields off: the reactor\'s power is all for the guns and the drive.', '#9cf'); return; }
  const cost = shieldStart();
  if (P.energy < cost) { msg(`The shields need ${cost} power to start; you have ${Math.floor(P.energy)}.`, '#ff9a7a'); return; }
  P.energy -= cost; P.shOff = false; msg(`Shields on: starting the emitters took ${cost} power.`, '#9cf');
}
function chargeShields(dt, st) {
  P.charging = false;
  if (P.shOff) { P.shield = 0; return; }
  if (P.burnHeld) return; // the afterburner comes first, even while it sputters for want of power
  // the save keeps the last hit by the old session's clock, which restarts at nought on loading:
  // a hit seemingly still to come was long ago
  const since = F.t - (P.lastHit || -9);
  if (P.burn || F.spool || (since >= 0 && since <= 1.5) || P.shield >= st.maxShield) return;
  const cost = shieldPower(), got = Math.min(st.maxShield - P.shield, st.shieldRegen * dt, Math.max(0, P.energy) / cost);
  if (got <= 0) return;
  P.shield += got; P.energy -= got * cost; F.shieldDraw = (F.shieldDraw || 0) + got * cost; P.charging = true;
}
function flipTick(dt, st) {
  const f = F.flip || (F.flip = { t: 0, want: P.a + Math.PI, burn: false });
  f.t += dt;
  if (f.t < FLIP_HOLD || f.burn) return;
  if (turnTo(P, f.want, dt, st.turn) < 1e-3) { P.a = f.want; f.burn = true; }
}

// ================= main flight update =================
function updateFlight(dt) {
  F.t += dt; F.hailCD -= dt;
  if (F.transit) {
    transitTick(dt);
    for (const q of F.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    F.parts = F.parts.filter(q => q.life > 0);
    return;
  }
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
    const burn = (K.ShiftLeft || K.ShiftRight || pad.burn) && P.energy > 5;
    const manual = K.KeyW || K.ArrowUp || K.KeyS || K.ArrowDown || K.KeyA || K.KeyD || K.ArrowLeft || K.ArrowRight || K.KeyQ || K.KeyE || pad.turn || pad.thrust || pad.back || pad.strafe;
    P.sideOn = 0; P.retroOn = false;
    if (manual && F.auto) { F.auto = false; msg('Autopilot off.', '#9cf'); }
    let thr = false;
    if (F.auto && F.nav) {
      const p0 = locPos(F.nav, G.day), p = avoidWell(p0), detour = p !== p0, v = detour ? { x: 0, y: 0 } : locVel(F.nav, G.day);
      const dx = p.x - P.x, dy = p.y - P.y, d = hyp(dx, dy), d0 = hyp(p0.x - P.x, p0.y - P.y), stopAt = (F.nav.radius || 40) + (F.nav.type === 'gate' ? 60 : 70);
      const vd = Math.min(st.vmax, Math.sqrt(2 * st.acc * 0.55 * Math.max(0, d0 - stopAt))); // the detour round a black hole doesn't stop at its waypoints
      const nearV = F.ents.some(e => e.fac === 'vashti' && !e.hostP && hyp(e.x - P.x, e.y - P.y) < 700);
      const vlim = nearV ? Math.min(vd, 150) : vd;
      const wvx = v.x + dx / (d || 1) * vlim, wvy = v.y + dy / (d || 1) * vlim;
      const ex = wvx - P.vx, ey = wvy - P.vy, ed = hyp(ex, ey);
      turnTo(P, Math.atan2(ey, ex), dt, st.turn);
      if (ed > 8) { const m = Math.min(ed, st.acc * dt); P.vx += ex / ed * m; P.vy += ey / ed * m; thr = true; }
      if (d0 < stopAt + 20 && ed < 30 && !detour) { F.auto = false; msg(`Arrived: ${locName(F.nav)}. ${F.nav.type === 'gate' ? `Press ${keyName('J')} to jump.` : F.nav.type === 'waypoint' ? '' : `Press ${keyName('F')} to dock.`}`, '#9cf'); }
      if (F.ents.some(e => hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < 1100)) { F.auto = false; msg('Autopilot off: hostile contact.', '#ff9a7a'); }
    } else {
      // S: a forward engine backs the ship off along its nose; without one, flip and burn
      const back = K.KeyS || K.ArrowDown || pad.back;
      if (!back) F.flip = null;
      else if (st.retro) { const a = st.acc * st.retro; P.vx -= Math.cos(P.a) * a * dt; P.vy -= Math.sin(P.a) * a * dt; P.retroOn = true; }
      else flipTick(dt, st);
      const flipping = F.flip && F.flip.t >= FLIP_HOLD; // the helm belongs to the flip
      if (!flipping && INPUT.mouseAim && INPUT.mx != null) { const w = screenToWorld(INPUT.mx, INPUT.my); turnTo(P, Math.atan2(w.y - P.y, w.x - P.x), dt, st.turn); }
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
    // the suns: heat, degenerate matter, neutronium, and event horizons (stellar.js)
    const ds = hyp(P.x, P.y);
    sunContact(dt); tourTick();
    // crawling across a multiple-star group's shared map: nearer another sun than this one, the
    // ship is in that star's system now
    for (const l of SYS(G.sys).locs) if (l.type === 'farstar' && hyp(P.x - l.centre.x, P.y - l.centre.y) < ds) { crawlInto(l.to, l.centre); break; }
    scanTick(dt);
    F.etiqT -= dt; if (F.etiqT <= 0) { F.etiqT = 0.2; etiquette(); }
  } else {
    F.deadT += dt;
    if (F.pod) { F.pod.x += F.pod.vx * dt; F.pod.y += F.pod.vy * dt; F.pod.a += 0.6 * dt; P.x = F.pod.x; P.y = F.pod.y; P.vx = F.pod.vx; P.vy = F.pod.vy; }
    if (F.deadT > 2.2 && !UI.open) UI.death();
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
    if (civ && ORG(civ).sp !== 'quiet' && F.ents.filter(e => s.govs.includes(e.org)).length < 3 + settlements(G.sys).length) { const e = spawnNPC(civ, R.chance(0.7) ? 'trader' : 'patrol', 'gate'); if (e.role === 'trader' && R.chance(TAC.smugglers)) smuggle(e); }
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
      if (hyp(r.x - s.x, r.y - s.y) < r.r) { s.life = 0; r.hp -= s.dmg * (s.w.mine || 1); burst(s.x, s.y, ROIDC[r.type], 4, 90, 0.3); if (r.hp <= 0) breakRoid(r, s.own === P); break; }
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
    const d = hyp(P.x - k.x, P.y - k.y);
    if (d < st.reach * 2.5) { k.vx += (P.x - k.x) / d * 500 * dt; k.vy += (P.y - k.y) / d * 500 * dt; }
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
function nearestHostile() { let b = null, bd = 1500; for (const e of F.ents) { const d = hyp(e.x - P.x, e.y - P.y); if (d < bd && hostileTo(e, P)) { bd = d; b = e; } } return b; }
function breakRoid(r, byP) {
  burst(r.x, r.y, ROIDC[r.type], 14, 150, 0.7); sfx('crack');
  if (r.r > 22) for (let i = 0; i < 2; i++) { const n = mkRoid(r.x + R.range(-8, 8), r.y + R.range(-8, 8), r.r * 0.55, r.type); n.art = false; n.vx = R.range(-40, 40); n.vy = R.range(-40, 40); F.roids.push(n); }
  const q = Math.max(1, Math.round(r.r / 12 * (r.type === 'rich' || r.type === 'crystal' ? 0.6 : 1)));
  dropPick(r.x, r.y, ROIDG[r.type], q);
  if (r.art) { r.art = false; dropPick(r.x, r.y, 'artifact', 1); if (byP) msg('Something odd was embedded in that rock...', '#ffe28a'); }
}

// ================= daily simulation =================
function dailyTick() {
  const p = G.p, st = pstats();
  // news arrives by lightlag even while you sit still
  // (nothing reaches a ship inside a gate: news waiting here is picked up on arrival)
  if (!F.quiet) for (const e of G.events) if (G.known[e.id] == null && knows(e, G.sys)) { G.known[e.id] = G.day; if (G.mode === 'fly') msg(`News arrives (${Math.round(G.day - e.t)} days old): ${e.text}`, '#9fd'); }
  while (G.day >= G.nextEvt) { pushEvent(G.nextEvt); G.nextEvt += R.range(1.2, 3); }
  G.events = G.events.filter(e => e.type === 'war' || e.type === 'peace' || G.day < e.t + (e.dur || 0) + 140);
  if (Math.floor(G.day) % 10 === 0) { const ids = new Set(G.events.map(e => e.id)); for (const k in G.known) if (!ids.has(k)) delete G.known[k]; }
  // crew upkeep
  const mouths = crewCount() + paxCount();
  let need = Math.ceil(mouths / 4 * (hasFac('galley') ? 0.5 : 1));
  for (const f of FOODS) { const take = Math.min(need, p.cargo[f] || 0); if (take) { p.cargo[f] -= take; need -= take; if (!p.cargo[f]) delete p.cargo[f]; } }
  if (need > 0) { p.morale -= 6; if (G.mode === 'fly' && !F.quiet) msg('The galley is empty. Crew are hungry (carry food staples, protein, or delicacies).', '#ffcf7a'); }
  else { const tgt = hasFac('galley') ? 80 : 60; p.morale += (tgt - p.morale) * 0.06; }
  const wages = p.crew.reduce((a, c) => a + ROLES[c.role].wage, 0) + p.hands * ROLES.hand.wage;
  if (p.credits >= wages) p.credits -= wages; else { p.morale -= 8; if (G.mode === 'fly' && !F.quiet) msg('Wages unpaid. Grumbling on the lower decks.', '#ffcf7a'); }
  p.morale = clamp(p.morale, 0, 100);
  mutinyDaily(p);
  if (hasFac('refinery') && (p.cargo.ore || 0) >= 2) { const n = Math.min(Math.floor(p.cargo.ore / 2), capOf() ? 30 : 6); p.cargo.ore -= n * 2; p.cargo.metal = (p.cargo.metal || 0) + n; if (!p.cargo.ore) delete p.cargo.ore; }
  capitalDaily(p);
  // job deadlines
  for (const j of G.jobs.slice()) if (G.day > j.deadline) { G.jobs.splice(G.jobs.indexOf(j), 1); addRep(j.owner, -4); msg(`Contract expired: ${j.desc}`, '#ff9a7a', true); }
}
function completeJob(j, text) {
  const i = G.jobs.indexOf(j); if (i < 0) return;
  if (j.quest && j.to && UI.loc && UI.loc.id === j.to) questArrive(j, UI.loc);
  G.jobs.splice(i, 1);
  let pay = j.pay;
  G.p.credits += pay; G.stats.jobs++; G.stats.earned += pay;
  addRep(j.owner, 4);
  msg(`${text} +${fmt(pay)} cr.`, '#ffe28a', true); sfx('cash');
}
