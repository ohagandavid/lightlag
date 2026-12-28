'use strict';
// Flight: entering a system, and the ships met there.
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
  F.roids = genRoids(s);
  if (G.visited[sid] == null) {
    G.visited[sid] = G.day; G.stats.systems++;
    const v = Math.round((INHABITED.includes(s.status) ? 200 : s.rogue ? 900 : 600) * (hasFac('lab') ? 1.5 : 1));
    G.p.data = (G.p.data || 0) + v;
    msg(`New system charted: ${s.name}${s.rogue ? ' (rogue planet)' : ''}. Exploration data +${v} cr.`, '#ffe28a', true);
  }
  if (s.owner && !G.codex[s.owner]) { G.codex[s.owner] = 1; msg(`First contact logged: ${orgName(s.owner)} (${alignName(ORG(s.owner))}). See the Encyclopedia Galactica (${keyName('I')}).`, orgColor(s.owner), true); }
  for (const p of s.peoples) if (!G.codex[p.sp]) { G.codex[p.sp] = 1; msg(`New species logged: the ${SP[p.sp].name}.`, SP[p.sp].color, true); }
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
  announce('save');
}
// A trader turned smuggler: Dreamspore in the hold, transponder off.
function smuggle(e) { e.smuggler = true; e.cargo = 'narc'; return e; }
function npcHull(fac, role) {
  if (fac === 'quiet') return NPCH.quiet; // the Quiet keep their own hull
  if (fac === 'fauna') return R.chance(0.5) ? NPCH.ray : NPCH.worm;
  const pool = {
    human: role === 'trader' ? ['skiff', 'pelican', 'pelican', 'atlas'] : ['kestrel', 'kestrel', 'pelican'],
    free: ['skiff', 'pelican', 'corsair', 'pathfinder'], raider: ['corsair', 'corsair', 'kestrel', 'skiff']
  }[fac];
  if (pool) return HULL[R.pick(pool)];
  // a people's traders and patrols fly the hulls its own shipyards sell: its builders' (SP.corps)
  const mine = HULLS.filter(h => !h.cap && (SP[fac].corps || []).includes(h.corp)), safe = mine.length ? mine : [HULL.skiff, HULL.pelican];
  return R.pick(role === 'trader' ? safe : safe.filter(h => h.ws >= 2).concat(safe));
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
  if (fac === 'fauna') e.name = e.h.name;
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
