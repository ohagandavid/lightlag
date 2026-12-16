'use strict';
// ================= capital ships =================
// Capital ships are too big for small gates. Every one has a hyperdrive that crosses open
// space at hyperlight (HYPERLIGHT days a light-year, galaxy.js). Jumping takes a 2-second
// spool-up with the shields cut and the helm locked while the ship swings round to face the
// jump. They carry hangars of escort craft, works that make goods every day, and the two
// biggest can carry gates and set them down to open new links.
// Far out in the dark hangs a giant O'Neill cylinder (U.deep) served by ten small gates and
// half of a medium one.

const SPOOL = 2; // seconds of hyperdrive spool-up

// ---------- the giant cylinder in the dark ----------
// It hangs 22 to 32 ly from the start in a pocket of empty space DEEP_GAP ly across: no gated
// system lies that close (the generator leaves the pocket dark). Its ten gates reach the ten
// nearest systems beyond, at least one of them within six jumps of the start. No capital,
// den or start system is ever swallowed by the dark.
const DEEP_GAP = 12;
function nodesNear(p, R) {
  const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), cz = Math.floor(p.z / CELL), out = [];
  for (let ring = 0; ring <= Math.ceil(R / CELL); ring++) forShell(cx, cy, cz, ring, b => { const d = dist3(p, b); if (d <= R) out.push([d, b]); });
  return out.sort((a, b) => a[0] - b[0]);
}
function placeDeep(r) {
  U.deep = {}; U.deepId = null; U.void = null;
  regOrg({ id: 'escort', kind: 'lone', name: 'Your hangar', law: 'N', moral: 'N', sp: 'human', color: '#ffffff', size: 'lone', desc: 'Escort craft from your own hangar.' });
  const s0 = stub(U.start), keep = new Set([U.start, ...Object.values(U.homes), ORG('wake').home].filter(Boolean)), near = bfs(U.start, 5, 1500);
  for (let t = 0; t < 200; t++) {
    const d = r.range(22, 32), ang = r.range(0, TAU), p = { x: s0.x + Math.cos(ang) * d, y: s0.y + Math.sin(ang) * d, z: s0.z + r.range(-1.5, 1.5) };
    const inside = nodesNear(p, DEEP_GAP).map(x => x[1]);
    if (inside.some(n => keep.has(n.id))) continue;
    const beyond = nodesNear(p, DEEP_GAP + 26).filter(x => x[0] >= DEEP_GAP && !x[1].rogue).slice(0, 10).map(x => x[1]);
    if (beyond.length < 10 || !beyond.some(b => near.has(b.id))) continue;
    // carve the dark: those systems were never there
    U.void = { x: p.x, y: p.y, z: p.z, R: DEEP_GAP };
    for (const n of inside) n.voided = true;
    for (const c of U.cells.values()) for (const n of c) { for (const k of ['nn', 'links', 'glinks', 'rlinks', 'nsKeep', 'sn', 'isH', 'hubId', 'mem', 'anch', 'lay']) delete n[k]; }
    U.bfsC.clear(); U.lagC.clear(); U.newsC = null; U.sys.clear();
    const id = 'deep.0', name = genName(r) + ' Deep';
    const a = { id, deep: true, x: p.x, y: p.y, z: p.z, cell: null, rogue: false, cls: 1, cap: DEEP_GAP + 26, k: 10, seed: r.int(1, 2e9), star: null, name, cylName: `${genName(r)} Cylinder`, halfAng: r.range(0, TAU), ten: beyond.map(b => b.id) };
    const gov = regOrg({ id: 'g:' + id, kind: 'govt', name: `The ${name} Commonwealth`, sp: 'human', law: 'L', moral: 'G', home: id, size: 'local', color: '#9fe6c8', desc: `The people of the giant O'Neill cylinder in the dark at ${name}, far from any star.` });
    a.pol = { status: 'settled', owner: gov.id, govs: [gov.id], ally: null, civAge: 0.6 };
    U.deep[id] = a; U.deepId = id;
    return a;
  }
  return null;
}
const deepNode = () => U.deepId ? U.deep[U.deepId] : null;
// Extra gate links: the cylinder's ten, and gates captains have set down (G.gates entries:
// { a, b, ring, half, at: { sysId: [x, y] }, built }).
function rebuildLinks(gates) {
  const xl = new Map(), add = (a, b, ring, o = {}) => {
    const A = stub(a), B = stub(b);
    for (const [p, q] of [[A, B], [B, A]]) { if (!xl.has(p.id)) xl.set(p.id, []); xl.get(p.id).push(Object.assign(mkLink(p, q, ring), { ring, extra: true }, o)); }
  };
  const d = deepNode(); if (d) for (const b of d.ten) add(d.id, b, 1);
  for (const g of gates || []) add(g.a, g.b, g.ring, { half: !!g.half, at: g.at, built: g.built });
  const touched = new Set([...(U.xl ? U.xl.keys() : []), ...xl.keys()]);
  U.xl = xl;
  U.bfsC.clear(); U.lagC.clear(); U.newsC = null;
  for (const id of touched) if (!G || id !== G.sys) U.sys.delete(id);
  if (typeof MAP !== 'undefined') MAP.cache = null;
}
const deepHalfDone = a => ((U.xl && U.xl.get(a.id)) || []).some(e => e.half);
// The ring a link passes through: the smaller of the two systems' rings, or its own size.
const linkRing = e => e.ring != null ? e.ring : e.cls;
const capOf = (h = G.p.hull) => HULL[h].cap || 0;
const fitsRing = (ring, h = G.p.hull) => !capOf(h) || ring >= 2;
const scrapes = (ring, h = G.p.hull) => capOf(h) === 3 && ring === 2;

// ---------- hull changes ----------
// Called whenever the captain takes a new hull: refills the hangar, drops gates it can't carry.
function fitHull(h) {
  const p = G.p; h = HULL[h];
  p.craft = h.hangar ? h.hangar[1] : 0;
  // strafe and forward engines: refit to the new hull's mounts, or off if it has none
  if (h.stock) { p.side = !!h.strafe; p.retro = !!h.fwd; }
  if (!h.strafe) p.side = false;
  if (!h.fwd) p.retro = false;
  p.gatekits = p.gatekits || [];
  fitMagazine(p, h);
  while (gateUnits(p.gatekits) > (h.gates || 0)) p.gatekits.pop();
}
const gateUnits = list => (list || []).reduce((a, k) => a + GATEKIT[k.kit].units, 0);

// ---------- daily works ----------
function capitalDaily(p) {
  const h = HULL[p.hull]; if (!h.cap) return;
  const w = h.works || [], free = () => pstats().cargo - cargoUsed();
  // a missile works keeps the metals back while it has machinery to build with and room in
  // the magazine; with no machinery aboard, the factory makes some
  const keep = w.includes('missiles') && (p.cargo.mach || 0) >= 1 ? 2 * Math.max(0, launcher(h).mag - magCount(p)) : 0, metal = Math.max(0, (p.cargo.metal || 0) - keep);
  if (w.includes('factory') && metal >= 2) { const n = Math.min(Math.floor(metal / 2), 10); p.cargo.metal -= n * 2; p.cargo.mach = (p.cargo.mach || 0) + n; if (!p.cargo.metal) delete p.cargo.metal; }
  if (w.includes('farm')) { const n = Math.max(0, Math.min(h.cap === 3 ? 30 : 8, free())); if (n) p.cargo.food = (p.cargo.food || 0) + n; }
  peopleDaily(p);
}

// ---------- people and drones aboard ----------
// p.folk pairs each Habitat and Barracks module with the people living in it:
// { k: 'habitat' | 'barracks', sp } (sp null: standing empty). Kept in step with p.mods.
function folk(p = G.p) {
  p.folk = p.folk || [];
  for (const k of ['habitat', 'barracks']) {
    const n = p.mods.filter(m => m === k).length, mine = p.folk.filter(f => f.k === k);
    for (let i = mine.length; i > n; i--) p.folk.splice(p.folk.lastIndexOf(mine[i - 1]), 1);
    for (let i = mine.length; i < n; i++) p.folk.push({ k, sp: null });
  }
  return p.folk;
}
// Everyone living aboard who could pay rent: habitats, and a worldship's city (Guild humans).
function residents(p = G.p) {
  const out = folk(p).filter(f => f.k === 'habitat' && f.sp).map(f => ({ sp: f.sp, n: FAC.habitat.people, k: 'habitat' }));
  if ((HULL[p.hull].works || []).includes('city')) out.unshift({ sp: 'human', n: HULL[p.hull].city, k: 'city' });
  return out;
}
const marineUnits = (p = G.p) => folk(p).filter(f => f.k === 'barracks' && f.sp);
const marines = (p = G.p) => marineUnits(p).length * FAC.barracks.people;
const rentDue = (p = G.p) => residents(p).reduce((a, r) => a + r.n / 1000 * rentOf(r.sp), 0);
const marinePay = (p = G.p) => marineUnits(p).reduce((a, f) => a + (rentOf(f.sp) ? FAC.barracks.people * MARINE_PAY : 0), 0);
const droneCap = (p = G.p) => p.mods.filter(m => m === 'drones').length * FAC.drones.drones;
const dronesAboard = (p = G.p) => { if (p.drones == null || p.drones > droneCap(p)) p.drones = droneCap(p); return p.drones; };
// Each day: residents pay rent, marines draw pay (or walk off), the drone factories rebuild.
function peopleDaily(p) {
  const rent = Math.round(rentDue(p));
  if (rent) { p.credits += rent; G.stats.earned += rent; }
  p.rentPaid = (p.rentPaid || 0) + rent;
  const pay = marinePay(p);
  if (pay) {
    if (p.credits >= pay) { p.credits -= pay; p.marinePaid = (p.marinePaid || 0) + pay; }
    else { for (const f of marineUnits(p)) if (rentOf(f.sp)) f.sp = null; if (!F.quiet) msg('Payday missed: the marines have quit. The barracks stand empty until you recruit at an outfitter.', '#ff9a7a', true); }
  }
  const cap = droneCap(p);
  if (dronesAboard(p) < cap) { p.drones++; if (G.mode === 'fly' && !F.quiet) msg(`The drone factory has built a replacement drone (${p.drones}/${cap}).`, '#9cf'); }
}

// ---------- hyperdrive ----------
function hyperTarget(sid) {
  if (sid === G.sys) return;
  G.hyper = sid;
  const d = dist3(stub(G.sys), stub(sid));
  msg(capOf() ? `Hyperdrive target: ${SYS(sid).name}, ${d.toFixed(1)} ly, ${hyperDays(G.sys, sid)} days. Away from the gates, press J to jump.` : `Target set: ${SYS(sid).name}. Only capital ships have a hyperdrive.`, '#c9b6ff');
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

// ---------- hangar escorts ----------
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

// ---------- gates in the cradle ----------
function buyGateKit(kit, l) {
  const K = GATEKIT[kit], h = HULL[G.p.hull], p = G.p;
  p.gatekits = p.gatekits || [];
  if (!h.gates || gateUnits(p.gatekits) + K.units > h.gates) return `Your ${h.name} has no room in its gate cradle for ${K.name.toLowerCase()}.`;
  if (p.credits < K.price) return `${K.name} costs ${fmt(K.price)} cr.`;
  p.credits -= K.price; p.gatekits.push({ kit, from: l.sys, d: G.day });
  return null;
}
// Sets down a small gate here, or joins a half-gate to the waiting half at loc.
function setDownGate(kitIdx, half) {
  const p = G.p, k = p.gatekits[kitIdx], K = GATEKIT[k.kit], s = SYS(G.sys);
  if (k.from === G.sys) return `This gate is tied to ${SYS(k.from).name}. Set it down somewhere else.`;
  if (links(G.sys).some(e => e.to === k.from)) return `${s.name} already has a gate to ${SYS(k.from).name}.`;
  let at;
  if (K.ring === 2) {
    if (!half || half.type !== 'gatehalf') return 'Half of a medium gate needs its other half. Fly up to an unfinished gate and press F.';
    at = locPos(half, G.day);
  } else {
    if (s.locs.some(l => l.type === 'gate' && hyp(locPos(l, G.day).x - P.x, locPos(l, G.day).y - P.y) < 1500)) return 'Too close to another gate. Move at least 1,500 m clear.';
    at = { x: P.x, y: P.y };
  }
  G.gates = G.gates || [];
  G.gates.push({ a: G.sys, b: k.from, ring: K.ring, half: K.ring === 2, at: { [G.sys]: [Math.round(at.x), Math.round(at.y)] }, built: G.day });
  p.gatekits.splice(kitIdx, 1);
  rebuildLinks(G.gates);
  const e = links(G.sys).find(x => x.to === k.from), name = `${SYS(k.from).name} ${GATECLS[K.ring].sz} gate`;
  const far = { farName: `${s.name} ${GATECLS[K.ring].sz} gate`, pair: e && e.key, far: k.from, serves: [s.id] };
  if (half) Object.assign(half, far, { type: 'gate', name, links: [k.from], cls: K.ring, radius: GATECLS[K.ring].size, fixed: { x: at.x, y: at.y }, built: true });
  else s.locs.push(Object.assign({ type: 'gate', name, links: [k.from], fixed: { x: at.x, y: at.y }, radius: GATECLS[K.ring].size, cls: K.ring, built: true, id: s.id + ':' + s.locs.length, sys: s.id, idx: s.locs.length }, far));
  // the people here pay for the link, and both ends celebrate
  const pay = isPolity(s.owner) ? (K.ring === 2 ? 250000 : 60000) : 0;
  if (pay) { p.credits += pay; G.stats.earned += pay; addRep(s.owner, 10); }
  if (INHABITED.includes(s.status)) gateFestival(G.sys, k.from, K.ring, `a new ${GATECLS[K.ring].sz} gate links it to ${SYS(k.from).name}`);
  learnNews(G.sys);
  msg(`${K.ring === 2 ? 'The two halves lock together' : 'The gate unfolds'}: a ${GATECLS[K.ring].sz} gate to ${SYS(k.from).name} (${e ? e.days : '?'} days) is open.${pay ? ` ${orgName(s.owner)} pay ${fmt(pay)} cr for the link and declare a festival.` : ''}`, '#ffe28a', true);
  if (pay) sfx('cash');
  return null;
}

function gateFestival(here, there, ring, why) {
  G.events.push({ id: `gate-${G.evSeq++}`, type: 'festival', sys: here, t: G.day, dur: EVT.festival.dur, goods: EVT.festival.goods || null, text: `Festival at ${SYS(here).name}: ${why}.`, gate: true });
}
// The first ship through a new gate is cheered at the far end too.
function gateArrival(from, to) {
  const g = (G.gates || []).find(g => (g.a === from && g.b === to) || (g.a === to && g.b === from));
  if (!g || g.through) return;
  g.through = G.day;
  if (INHABITED.includes(SYS(to).status)) { gateFestival(to, from, g.ring, `the first ship through the new ${GATECLS[g.ring].sz} gate from ${SYS(from).name} has arrived`); learnNews(to); msg(`${SYS(to).name} turns out to cheer the first ship through the new gate. A festival begins.`, '#ffe28a', true); }
}
