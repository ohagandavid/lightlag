'use strict';
// ================= Universe generation (deterministic from seed) =================
const GATE_R = 8600;
let U = null; // generated universe
let G = null; // dynamic game state (saved)

function genUniverse(seed) {
  const r = RNG(seed);
  const N = 56, sys = [];
  let tries = 0;
  while (sys.length < N && tries < 20000) {
    tries++;
    // galaxy disc-ish: denser in the middle band
    const x = r.range(70, 1530), y = r.range(70, 930);
    const ex = (x - 800) / 760, ey = (y - 500) / 460;
    if (ex * ex + ey * ey > 1) continue;
    if (sys.some(s => hyp(s.x - x, s.y - y) < 112)) continue;
    sys.push({ id: sys.length, x, y });
  }
  const names = new Set();
  for (const s of sys) {
    let n; do { n = genName(r); } while (names.has(n)); names.add(n);
    s.name = n; s.star = r.pick(STARS); s.owner = null; s.capital = false; s.locs = []; s.belts = [];
    s.neb = `hsl(${r.int(180, 330)},55%,${r.int(8, 14)}%)`;
  }
  // ---- gate network: MST + extra short non-crossing edges ----
  const pairs = [];
  for (let i = 0; i < sys.length; i++) for (let j = i + 1; j < sys.length; j++) pairs.push([i, j, hyp(sys[i].x - sys[j].x, sys[i].y - sys[j].y)]);
  pairs.sort((a, b) => a[2] - b[2]);
  const par = sys.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  const edges = [];
  const cross = (a, b) => edges.some(([c, d]) => {
    if (c === a || c === b || d === a || d === b) return false;
    const p = sys[a], q = sys[b], u = sys[c], v = sys[d];
    const o = (p1, p2, p3) => Math.sign((p2.x - p1.x) * (p3.y - p1.y) - (p2.y - p1.y) * (p3.x - p1.x));
    return o(p, q, u) !== o(p, q, v) && o(u, v, p) !== o(u, v, q);
  });
  for (const [a, b] of pairs) { if (find(a) !== find(b) && !cross(a, b)) { par[find(a)] = find(b); edges.push([a, b]); } }
  for (const [a, b] of pairs) { if (find(a) !== find(b)) { par[find(a)] = find(b); edges.push([a, b]); } } // ensure connected
  const deg = sys.map(() => 0); edges.forEach(([a, b]) => { deg[a]++; deg[b]++; });
  for (const [a, b, d] of pairs) {
    if (d > 240) break;
    if (edges.some(([c, e]) => (c === a && e === b) || (c === b && e === a))) continue;
    if (deg[a] >= 4 || deg[b] >= 4 || cross(a, b) || !r.chance(0.55)) continue;
    edges.push([a, b]); deg[a]++; deg[b]++;
  }
  const adj = sys.map(() => []);
  for (const [a, b] of edges) {
    const days = Math.round(hyp(sys[a].x - sys[b].x, sys[a].y - sys[b].y) / 17) + 2;
    adj[a].push({ to: b, days }); adj[b].push({ to: a, days });
  }
  // all-pairs lightlag (days) via Dijkstra, and hop counts via BFS
  const dd = sys.map((_, s) => {
    const d = sys.map(() => Infinity); d[s] = 0; const done = new Set();
    while (done.size < sys.length) {
      let u = -1, best = Infinity;
      for (let i = 0; i < sys.length; i++) if (!done.has(i) && d[i] < best) { best = d[i]; u = i; }
      if (u < 0) break; done.add(u);
      for (const e of adj[u]) if (d[u] + e.days < d[e.to]) d[e.to] = d[u] + e.days;
    }
    return d;
  });
  const hops = sys.map((_, s) => { const h = sys.map(() => Infinity); h[s] = 0; const q = [s]; while (q.length) { const u = q.shift(); for (const e of adj[u]) if (h[e.to] === Infinity) { h[e.to] = h[u] + 1; q.push(e.to); } } return h; });

  // ---- empires: homes by farthest-point sampling, claims limited by lightlag reach ----
  const homes = {};
  const order = r.shuffle(EMPIRES.slice());
  let first = r.int(0, sys.length - 1);
  // put humans somewhere central-ish for a friendlier start
  if (order[0] !== 'human') { order.splice(order.indexOf('human'), 1); order.unshift('human'); }
  first = sys.reduce((b, s) => hyp(s.x - 800, s.y - 500) + r.range(0, 160) < hyp(sys[b].x - 800, sys[b].y - 500) ? s.id : b, first);
  homes.human = first;
  for (const sp of order.slice(1)) {
    const cands = sys.map(s => ({ id: s.id, m: Math.min(...Object.values(homes).map(h => dd[h][s.id])) })).sort((a, b) => b.m - a.m);
    homes[sp] = r.pick(cands.slice(0, 4)).id;
  }
  for (const s of sys) {
    let best = null, bv = Infinity;
    for (const sp of EMPIRES) { const d = dd[homes[sp]][s.id]; if (d <= SP[sp].reach && d / SP[sp].reach < bv) { bv = d / SP[sp].reach; best = sp; } }
    s.owner = best;
  }
  for (const sp of EMPIRES) { sys[homes[sp]].owner = sp; sys[homes[sp]].capital = true; }
  // freeports: unclaimed systems next to empires
  const unc = r.shuffle(sys.filter(s => !s.owner && adj[s.id].some(e => sys[e.to].owner && sys[e.to].owner !== 'quiet')));
  unc.slice(0, 4).forEach(s => s.owner = 'free');
  // danger
  for (const s of sys) {
    s.pirate = !s.owner ? r.range(0.25, 0.75) : s.owner === 'free' ? r.range(0.3, 0.5) : s.owner === 'quiet' ? 0.05 : s.capital ? 0.05 : r.range(0.08, 0.25);
    s.fauna = !s.owner ? r.range(0.2, 0.9) : r.range(0, 0.2);
  }
  const dens = r.shuffle(sys.filter(s => !s.owner)).slice(0, 3); dens.forEach(s => { s.pirate = 1; s.den = true; });
  // news delay (days): news rides ordinary ships, so at every system it waits for the next departure.
  // A captain who leaves at once crosses in the same time but skips those waits.
  const wait = sys.map(s => newsWait(s));
  const nd = sys.map((_, s) => {
    const d = sys.map(() => Infinity); d[s] = 0; const done = new Set();
    while (done.size < sys.length) {
      let u = -1, best = Infinity;
      for (let i = 0; i < sys.length; i++) if (!done.has(i) && d[i] < best) { best = d[i]; u = i; }
      if (u < 0) break; done.add(u);
      for (const e of adj[u]) if (d[u] + wait[u] + e.days < d[e.to]) d[e.to] = d[u] + wait[u] + e.days;
    }
    return d;
  });
  for (const s of sys) { genBodies(s, r); populate(s, r, adj); }
  // gates
  for (const s of sys) for (const e of adj[s.id]) {
    const t = sys[e.to], a = Math.atan2(t.y - s.y, t.x - s.x);
    s.locs.push({ type: 'gate', name: `${t.name} gate`, gateTo: e.to, fixed: { x: Math.cos(a) * GATE_R, y: Math.sin(a) * GATE_R }, radius: 110 });
  }
  for (const s of sys) s.locs.forEach((l, i) => { l.id = s.id + ':' + i; l.sys = s.id; l.idx = i; });
  return { seed, sys, edges, adj, dd, nd, hops, homes };
}

// Days news sits in a system before a ship carries it on: short in busy empire space, long where few ships go.
function newsWait(s) { return !s.owner ? 4 : s.owner === 'quiet' ? 3 : s.owner === 'free' ? 2 : s.capital ? 0.5 : 1.5; }

function genBodies(s, r) {
  let orbit = 1300 + r.range(0, 500) + s.star.r;
  const np = r.int(2, 7);
  for (let i = 0; i < np && orbit < 7600; i++) {
    const zone = orbit < 2700 ? 0 : orbit < 5000 ? 1 : 2;
    const kind = r.pick([['volcanic', 'barren', 'toxic', 'desert', 'barren'], ['temperate', 'ocean', 'desert', 'toxic', 'barren', 'temperate', 'ocean'], ['gas', 'icegiant', 'frozen', 'barren', 'gas', 'frozen']][zone]);
    const giant = kind === 'gas' || kind === 'icegiant';
    const p = {
      type: 'planet', kind, name: `${s.name} ${ROMAN[i]}`, radius: giant ? r.range(150, 240) : r.range(50, 105),
      orbit: { p: -1, r: orbit, a0: r.range(0, TAU), w: 0.32 * Math.pow(1000 / orbit, 1.5) }, ring: giant && r.chance(0.45),
      hazard: PK[kind].hz, seed: r.int(1, 1e9), tilt: r.range(0, TAU)
    };
    const pi = s.locs.length; s.locs.push(p);
    const nm = giant ? r.int(1, 3) : (r.chance(0.35) ? 1 : 0);
    for (let j = 0; j < nm; j++) {
      const mk = r.pick(['barren', 'barren', 'frozen', 'volcanic', 'toxic']);
      s.locs.push({ type: 'planet', moon: true, kind: mk, name: `${p.name}-${'abc'[j]}`, radius: r.range(16, 30), orbit: { p: pi, r: p.radius + 110 + j * 85, a0: r.range(0, TAU), w: r.range(0.6, 1.2) * (r.chance(0.5) ? 1 : -1) }, hazard: PK[mk].hz, seed: r.int(1, 1e9) });
    }
    if (r.chance(0.3) && s.belts.length < 2) { s.belts.push({ r: orbit + 600, a0: r.range(0, TAU), n: r.int(2, 4), rich: r.range(0, 1) }); orbit += 600; }
    orbit += r.range(800, 1300);
  }
  if (!s.belts.length && r.chance(0.75)) s.belts.push({ r: Math.min(orbit, 7200), a0: r.range(0, TAU), n: r.int(2, 4), rich: r.range(0, 1) });
}

function stationName(sp, r, base) {
  const n = base || genName(r);
  const T = {
    human: [`Port ${n}`, `${n} Station`, `New ${n}`, `${n} Ring`, `${n} Landing`, `Fort ${n}`],
    kesh: [`Hive ${n}`, `${n}-Brood Market`, `Ledger-Hall ${n}`],
    vashti: [`${n} Lattice`, `Spire of ${n}`, `${n} Resonance`],
    thalm: [`${n} Shoal`, `Choir of ${n}`, `${n} Deeps`],
    oru: [`${n} Reef`, `Drift ${n}`, `${n} Bloom`],
    free: [`Freeport ${n}`, `${n}'s Rest`, `Rusty ${n}`, `${n} Freehold`],
    quiet: [`Node ${r.int(10, 999)}`]
  };
  return r.pick(T[sp] || T.free);
}

function mkSettle(loc, sp, r, type, econ, opt = {}) {
  loc.settle = true; loc.stype = type; loc.owner = sp;
  loc.sname = opt.name || stationName(sp, r);
  loc.pop = opt.pop || Math.round(r.range(0.02, 4) * (type === 'oneill' ? 8 : type === 'city' ? 20 : 1) * 1e5);
  loc.econ = econ;
  loc.hazard = opt.hazard != null ? opt.hazard : SP[sp].hab;
  loc.yard = !!opt.yard; loc.outfit = !!opt.outfit;
  loc.dock = sp !== 'quiet';
}

function populate(s, r, adj) {
  const sp = s.owner;
  const planets = s.locs.filter(l => l.type === 'planet');
  const addStation = (sp, type, econ, opt = {}) => {
    const host = opt.host != null ? opt.host : (planets.length ? s.locs.indexOf(r.pick(planets)) : -1);
    const hr = host >= 0 ? s.locs[host].radius : 0;
    const l = {
      type, radius: type === 'oneill' ? 70 : type === 'carrier' ? 90 : type === 'outpost' ? 40 : 34, seed: r.int(1, 1e9),
      orbit: host >= 0 && type !== 'carrier' ? { p: host, r: hr + r.range(140, 240), a0: r.range(0, TAU), w: r.range(0.5, 0.9) * (r.chance(0.5) ? 1 : -1) } : { p: -1, r: opt.orbitR || r.range(2200, 6500), a0: r.range(0, TAU), w: type === 'carrier' ? 0.12 : 0.05 }
    };
    mkSettle(l, sp, r, type, econ, opt); l.name = l.sname; s.locs.push(l); return l;
  };
  if (sp && sp !== 'quiet' && sp !== 'free') {
    let n = 0;
    for (const p of planets) {
      if (SP[sp].home.includes(p.kind) && (p.moon ? r.chance(0.3) : r.chance(0.85))) {
        const econ = { temperate: 'agri', ocean: 'agri', desert: r.pick(['industrial', 'mining']), frozen: r.pick(['mining', 'research']), volcanic: r.pick(['industrial', 'refinery']), gas: r.pick(['luxury', 'refinery', 'agri']), icegiant: 'research' }[p.kind] || 'frontier';
        mkSettle(p, sp, r, p.moon ? 'colony' : sp === 'oru' ? 'reef' : 'city', econ, { name: stationName(sp, r, p.name.split(' ')[0]), outfit: s.capital && n === 0, yard: s.capital && n === 0 });
        n++;
      } else if (p.moon && (sp === 'human' || sp === 'kesh') && r.chance(0.35)) {
        mkSettle(p, sp, r, 'colony', r.pick(['mining', 'research', 'refinery']), { name: stationName(sp, r), hazard: SP[sp].hab });
        n++;
      }
    }
    const ns = r.int(1, 2) + (s.capital ? 1 : 0);
    for (let i = 0; i < ns; i++) addStation(sp, 'station', r.pick(['industrial', 'hightech', 'research', 'refinery', 'luxury']), { outfit: r.chance(0.6) || s.capital, yard: s.capital || r.chance(0.25) });
    if (s.capital) {
      if (sp === 'human') addStation(sp, 'oneill', 'luxury', { yard: true, outfit: true, name: `${genName(r)} Cylinder`, host: -1, orbitR: r.range(3000, 5000), pop: 9e6 });
      if (sp === 'thalm') addStation(sp, 'oneill', 'hightech', { yard: true, outfit: true, name: `Great Choir-Cylinder ${s.name}`, host: -1, orbitR: 4200, pop: 6e6 });
      if (sp === 'kesh') addStation(sp, 'carrier', 'industrial', { yard: true, outfit: true, name: `Brood-Carrier ${genName(r)}`, orbitR: 5200 });
      if (sp === 'oru') addStation(sp, 'carrier', 'luxury', { yard: true, outfit: true, name: `The Great Drift`, orbitR: 4600 });
      if (sp !== 'human') addStation(sp, 'concourse', 'hightech', { hazard: 0, outfit: true, yard: true, name: `${s.name} Visitor Concourse` });
    } else if (r.chance(0.3) && sp !== 'vashti') {
      addStation(sp, 'carrier', r.pick(['luxury', 'industrial', 'frontier']), { name: `${r.pick(['Gen-ship', 'Wanderer', 'Ark'])} ${genName(r)}`, orbitR: r.range(3000, 6500), outfit: true });
    }
    if (sp !== 'human' && !s.capital && r.chance(0.35)) addStation(sp, 'concourse', 'frontier', { hazard: 0, name: `${s.name} Trade Concourse` });
    for (const b of s.belts) if (r.chance(0.55)) addOutpost(s, r, b, sp);
  } else if (sp === 'quiet') {
    for (let i = 0; i < r.int(1, 3); i++) addStation('quiet', 'node', 'hightech', { name: `Node ${r.int(10, 999)}` });
  } else if (sp === 'free') {
    addStation('free', 'station', r.pick(['luxury', 'frontier']), { yard: true, outfit: true, name: `Freeport ${s.name}` });
    if (s.belts.length) addOutpost(s, r, s.belts[0], 'free');
    if (r.chance(0.5)) addStation('free', 'carrier', 'frontier', { name: `${genName(r)}'s Floating Market`, outfit: true, orbitR: r.range(3000, 6000) });
  } else {
    if (s.belts.length && r.chance(0.3)) addOutpost(s, r, s.belts[0], 'free');
  }
  // derelicts and anomalies, mostly in the empty places
  if (r.chance(sp ? 0.15 : 0.5)) s.locs.push({ type: 'derelict', name: `Derelict ${r.pick(['hauler', 'gen-ship', 'warship', 'probe', 'liner', 'brood-pod'])}`, fixed: polar(r.range(2500, 7500), r.range(0, TAU)), radius: 40, seed: r.int(1, 1e9), tier: r.int(1, 3) });
  if (r.chance(sp ? 0.1 : 0.4)) s.locs.push({ type: 'anomaly', name: r.pick(['Gravitic lens', 'Singing void', 'Frozen light', 'Chronal eddy', 'Ghost signal', 'Dark filament']), fixed: polar(r.range(2000, 7800), r.range(0, TAU)), radius: 60, seed: r.int(1, 1e9) });
}
function polar(rad, a) { return { x: Math.cos(a) * rad, y: Math.sin(a) * rad }; }
function addOutpost(s, r, b, sp) {
  const a = b.a0 + r.range(-0.3, 0.3);
  const l = { type: 'outpost', radius: 40, fixed: polar(b.r, a), seed: r.int(1, 1e9) };
  mkSettle(l, sp, r, 'outpost', r.pick(['mining', 'frontier', 'refinery']), { name: `${genName(r)} ${r.pick(['Rock', 'Dig', 'Claim', 'Hollow'])}`, hazard: Math.min(SP[sp].hab, 1), outfit: r.chance(0.3), pop: r.int(200, 9000) });
  l.name = l.sname; s.locs.push(l);
}

// ================= positions =================
function locPos(l, day) {
  if (l.fixed) return l.fixed;
  let cx = 0, cy = 0;
  if (l.orbit.p >= 0) { const p = locPos(U.sys[l.sys].locs[l.orbit.p], day); cx = p.x; cy = p.y; }
  const a = l.orbit.a0 + l.orbit.w * day;
  return { x: cx + Math.cos(a) * l.orbit.r, y: cy + Math.sin(a) * l.orbit.r };
}
function locVel(l, day) { const a = locPos(l, day), b = locPos(l, day + 0.01); return { x: (b.x - a.x) / (0.01 * DAY_SEC), y: (b.y - a.y) / (0.01 * DAY_SEC) }; }
const DAY_SEC = 20; // real seconds per in-game day while flying
const locName = l => l.settle ? l.sname : l.name;
const locType = l => l.settle ? LOCT[l.stype] : l.type === 'planet' ? (l.moon ? 'Moon' : PK[l.kind].n) : LOCT[l.type];
const locById = id => { const [s, i] = id.split(':').map(Number); return U.sys[s].locs[i]; };
const settlements = sid => U.sys[sid].locs.filter(l => l.settle && l.dock);

// ================= news & lightlag =================
function knows(e, sid) { return G.day >= e.t + U.nd[e.sys][sid] || !!(G.told[sid] && G.told[sid][e.id] != null); }
function learnNews(sid) {
  let n = 0;
  for (const e of G.events) if (!G.known[e.id] && knows(e, sid)) { G.known[e.id] = G.day; n++; }
  return n;
}
function evtActive(e) { return e.dur && G.day >= e.t && G.day < e.t + e.dur; }
function warState(a, b, sid) { // what system sid believes about a vs b
  if (a === b) return false;
  let st = false, t = -Infinity;
  for (const e of G.events) if ((e.type === 'war' || e.type === 'peace') && ((e.a === a && e.b === b) || (e.a === b && e.b === a)) && e.t > t && knows(e, sid)) { t = e.t; st = e.type === 'war'; }
  return st;
}
function trueWar(a, b) { let st = false, t = -Infinity; for (const e of G.events) if ((e.type === 'war' || e.type === 'peace') && ((e.a === a && e.b === b) || (e.a === b && e.b === a)) && e.t > t) { t = e.t; st = e.type === 'war'; } return st; }

function makeEvent(t) {
  const inhabited = U.sys.filter(s => s.owner && s.owner !== 'quiet' && settlements(s.id).length);
  let type = R.wpick(Object.fromEntries(Object.entries(EVT).map(([k, v]) => [k, v.w])));
  const e = { id: 'e' + (G.evSeq++), type, t };
  if (type === 'war') {
    // find two empires sharing a border
    const borders = [];
    for (const [a, b] of U.edges) { const oa = U.sys[a].owner, ob = U.sys[b].owner; if (oa && ob && oa !== ob && EMPIRES.includes(oa) && EMPIRES.includes(ob)) borders.push([a, b]); }
    if (!borders.length) return null;
    const [a, b] = R.pick(borders);
    e.a = U.sys[a].owner; e.b = U.sys[b].owner; e.sys = a;
    if (trueWar(e.a, e.b)) { e.type = 'peace'; e.text = `Treaty signed at ${U.sys[a].name}: the ${SP[e.a].polity} and the ${SP[e.b].polity} have ended their war.`; }
    else e.text = `Border incident at ${U.sys[a].name}. The ${SP[e.a].polity} and the ${SP[e.b].polity} are at war.`;
    return e;
  }
  const s = R.pick(inhabited); e.sys = s.id;
  const L = R.pick(settlements(s.id)) || null;
  Object.assign(e, { dur: EVT[type].dur, goods: EVT[type].goods || null });
  e.text = EVT[type].t.replace('%L', L ? L.sname : s.name).replace('%S', s.name);
  return e;
}
function pushEvent(t) { const e = makeEvent(t); if (e) G.events.push(e); return e; }

// ================= markets =================
function goodsAt(l) {
  return GOODS.filter(g => !g.illegal || ['free', 'kesh'].includes(l.owner) || l.stype === 'outpost').map(g => g.id);
}
function econFactor(l, g) {
  const E = ECON[l.econ]; let f = 1;
  if (E.prod.includes(g)) f *= 0.62; else if (E.cons.includes(g)) f *= 1.45;
  if ((SP[l.owner].likes || []).includes(g)) f *= 1.25;
  if (g === 'artifact' && l.econ !== 'research') f *= 0.85;
  return f;
}
function eqStock(l, g) { const E = ECON[l.econ]; if (g === 'artifact') return 4; if (g === 'narc') return 25; return E.prod.includes(g) ? 260 : E.cons.includes(g) ? 40 : 110; }
function evtFactor(l, g) { let f = 1; for (const e of G.events) if (e.sys === l.sys && e.goods && e.goods[g] && evtActive(e)) f *= e.goods[g]; return f; }
function market(l) {
  let m = G.markets[l.id];
  if (!m) { m = { t: G.day, s: {} }; for (const g of goodsAt(l)) m.s[g] = Math.round(eqStock(l, g) * R.range(0.6, 1.3)); G.markets[l.id] = m; }
  const dt = G.day - m.t;
  if (dt > 0.05) { const k = 1 - Math.pow(0.92, dt); for (const g in m.s) m.s[g] += (eqStock(l, g) - m.s[g]) * k; m.t = G.day; }
  return m;
}
function priceOf(l, g, delta = 0) {
  const m = market(l), eq = eqStock(l, g), st = Math.max(1, (m.s[g] || 0) - delta);
  const p = GOOD[g].base * econFactor(l, g) * evtFactor(l, g) * clamp(Math.pow(eq / st, 0.3), 0.6, 2.3);
  return Math.max(1, Math.round(p));
}
const sellPrice = (l, g, delta = 0) => Math.max(1, Math.round(priceOf(l, g, -delta) * diff().sellRatio));
function rememberPrices(l) { const p = {}; for (const g of goodsAt(l)) p[g] = priceOf(l, g); G.seen[l.id] = { t: G.day, p }; }

// ================= jobs =================
function boardJobs(l) {
  const bucket = Math.floor(G.day / 5);
  const r = RNG(hashStr(l.id + '/' + bucket + '/' + U.seed));
  const jobs = [];
  const n = r.int(3, 5);
  const near = (min, max, pred) => U.sys.filter(s => U.hops[l.sys][s.id] >= min && U.hops[l.sys][s.id] <= max && pred(s));
  for (let i = 0; i < n; i++) {
    const id = `${l.id}/${bucket}/${i}`;
    if (G.taken[id]) continue;
    const type = r.wpick({ deliver: 3, courier: 2.2, bounty: 1.4, mining: l.econ === 'industrial' || l.econ === 'refinery' || l.econ === 'hightech' ? 1.5 : 0.4, survey: 1, passenger: 1.2 });
    const j = { id, type, from: l.id, owner: l.owner };
    if (type === 'deliver' || type === 'courier' || type === 'passenger') {
      const cands = near(type === 'courier' ? 2 : 1, type === 'courier' ? 6 : 4, s => settlements(s.id).some(x => x.owner !== 'quiet'));
      if (!cands.length) continue;
      const ts = r.pick(cands), tl = r.pick(settlements(ts.id)), h = U.hops[l.sys][ts.id];
      j.to = tl.id; j.hops = h; j.lag = U.nd[l.sys][ts.id]; j.days = U.dd[l.sys][ts.id];
      if (type === 'deliver') { j.good = r.pick(['mach', 'food', 'meds', 'textile', 'elec', 'metal', 'data']); j.qty = r.int(4, 25); j.pay = 140 * h + j.qty * GOOD[j.good].base * 0.25 + 150; j.deadline = G.day + j.days + h * 2.5 + 4; j.desc = `Haul ${j.qty} crates of sealed ${GOOD[j.good].name.toLowerCase()} to ${tl.sname} (${ts.name}).`; }
      if (type === 'courier') { j.pay = 300 + 170 * h + j.lag * 12; j.deadline = G.day + j.days + h * 1.8 + 3; j.desc = `Carry a sealed message to ${tl.sname} (${ts.name}). Waiting for the mail runs it would take ${Math.round(j.lag)} days; leave now and it gets there about ${Math.round(j.lag - j.days)} days sooner.`; }
      if (type === 'passenger') { j.pax = r.int(1, 4); j.pay = 260 * j.pax * h + 200; j.deadline = G.day + j.days + h * 2.5 + 4; const who = r.pick(['pilgrims', 'refugees', 'surveyors', 'a touring choir', 'brood-auditors', 'honeymooners', 'a very quiet diplomat']); j.desc = `Transport ${j.pax} passenger${j.pax > 1 ? 's' : ''} (${who}) to ${tl.sname} (${ts.name}). Needs ${j.pax} free berth${j.pax > 1 ? 's' : ''}.`; }
    } else if (type === 'bounty') {
      const cands = near(0, 3, s => s.pirate > 0.2 && s.owner !== 'quiet');
      if (!cands.length) continue;
      const ts = r.pick(cands); j.sys = ts.id; j.count = r.int(2, 5); j.pay = 1200 + 650 * j.count; j.deadline = G.day + U.dd[l.sys][ts.id] + 12;
      j.desc = `Destroy an Ashen Wake pack of ${j.count} operating in ${ts.name}. They\'ll find you when you arrive.`;
    } else if (type === 'mining') {
      j.good = r.pick(['ore', 'ore', 'water', 'crystal', 'iso']); j.qty = j.good === 'iso' || j.good === 'crystal' ? r.int(3, 8) : r.int(10, 30);
      j.pay = Math.round(j.qty * GOOD[j.good].base * 1.9); j.deadline = G.day + 15; j.to = l.id;
      j.desc = `Deliver ${j.qty} units of ${GOOD[j.good].name.toLowerCase()} here. Mining it yourself is encouraged.`;
    } else if (type === 'survey') {
      const cands = near(1, 4, s => s.owner !== 'quiet' && s.locs.filter(p => p.type === 'planet' && !G.surveyed[p.id]).length >= 2);
      if (!cands.length) continue;
      const ts = r.pick(cands); j.sys = ts.id; j.need = Math.min(3, ts.locs.filter(p => p.type === 'planet' && !G.surveyed[p.id]).length);
      j.pay = 700 + 420 * j.need + (ts.owner ? 0 : 500); j.deadline = G.day + U.dd[l.sys][ts.id] + 16; j.done = 0;
      j.desc = `Survey ${j.need} unscanned worlds in ${ts.name}${ts.owner ? '' : ' (unclaimed space)'}. Scan with C.`;
    }
    j.pay = Math.round(j.pay / 10) * 10;
    jobs.push(j);
  }
  return jobs;
}

// ================= new game state =================
function newGame(seed) {
  U = genUniverse(seed);
  const home = U.homes.human;
  G = {
    v: 1, seed, day: 0, sys: home, evSeq: 1, events: [], known: {}, markets: {}, seen: {}, visited: {}, surveyed: {}, looted: {}, scanned: {}, hints: {}, taken: {}, told: {}, mode: 'fly',
    jobs: [], route: [], rep: { human: 10, vashti: 0, kesh: 0, oru: 0, thalm: 0, quiet: -10, free: 0, raider: -100 },
    codex: { human: 1 }, etiqKnown: {}, log: [], expo: {}, stats: { kills: 0, jobs: 0, systems: 0, surveys: 0, earned: 0, news: 0 }, nextEvt: 1, lastFood: 0,
    p: {
      credits: 3000, hull: 'skiff', lv: { armor: 0, shield: 0, reactor: 0, engine: 0, sensor: 0 }, pods: 0, quarters: 0, weapons: ['pulse'], mods: [],
      cargo: { food: 12 }, crew: [], hands: 1, morale: 70, armor: null, shield: null, energy: 100, x: 0, y: 0, vx: 0, vy: 0, a: 0, lastDock: null
    }
  };
  // history of news already in flight across the network
  for (let t = -70; t < 0; t += R.range(1.5, 3.5)) pushEvent(t);
  const st = U.sys[home].locs.find(l => l.settle && l.stype === 'station') || settlements(home)[0];
  G.p.lastDock = st.id;
  learnNews(home);
  G.visited[home] = 0; G.stats.systems = 1;
  return st;
}
