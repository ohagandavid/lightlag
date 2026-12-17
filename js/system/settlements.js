'use strict';
// The in-system map generator: cities, stations, cylinders, outposts, and ruins.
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
  return r.pick(T[sp] || [`${n} Station`, `${n} Hold`, `${n} Haven`, `${n} Spire`, `${n} Exchange`, `${n} Roost`]);
}
function mkSettle(loc, org, sp, r, type, econ, opt = {}) {
  loc.settle = true; loc.stype = type; loc.owner = org; loc.sp = sp;
  loc.sname = opt.name || stationName(sp, r);
  loc.pop = opt.pop || Math.round(r.range(0.02, 4) * (type === 'oneill' ? 8 : type === 'city' ? 20 : 1) * 1e5);
  loc.econ = econ;
  loc.hazard = opt.hazard != null ? opt.hazard : SP[sp].hab;
  loc.yard = !!opt.yard; loc.outfit = !!opt.outfit;
  loc.dock = !SP[sp].nodock;
  if (opt.pops) loc.pops = opt.pops;
}
const govFor = (s, sp, r) => { const g = s.govs.filter(id => ORG(id).sp === sp); return g.length ? r.pick(g) : s.govs.length ? r.pick(s.govs) : s.owner; };
const pickPeople = (s, r) => s.peoples.length ? r.wpick(Object.fromEntries(s.peoples.filter(p => !SP[p.sp].nodock).map(p => [p.sp, p.share]).concat([[s.peoples[0].sp, 0.001]]))) : 'free';
function populate(s, r) {
  const st = s.status, planets = s.locs.filter(l => l.type === 'planet');
  const add = (org, sp, type, econ, opt = {}) => {
    const host = opt.host != null ? opt.host : (planets.length ? s.locs.indexOf(r.pick(planets)) : -1);
    const hr = host >= 0 ? s.locs[host].radius : 0;
    const l = {
      type, radius: type === 'oneill' ? 70 : type === 'carrier' ? 90 : type === 'outpost' ? 40 : 34, seed: r.int(1, 1e9),
      orbit: host >= 0 && type !== 'carrier' ? { p: host, r: hr + r.range(140, 240), a0: r.range(0, TAU), w: r.range(0.5, 0.9) * (r.chance(0.5) ? 1 : -1) } : { p: -1, r: opt.orbitR || r.range(2200, 6500), a0: r.range(0, TAU), w: type === 'carrier' ? 0.12 : 0.05 }
    };
    // A station circling a moon must keep clear of the planet the moon circles: if its orbit
    // would swing it into the planet, the moon (and the moons beyond it) move out to make room.
    const m = host >= 0 && type !== 'carrier' ? s.locs[host] : null;
    if (m && m.moon && m.orbit && m.orbit.p >= 0) {
      const push = s.locs[m.orbit.p].radius + l.orbit.r + l.radius + 40 - m.orbit.r;
      if (push > 0) for (const o of s.locs) if (o.moon && o.orbit && o.orbit.p === m.orbit.p && o.orbit.r >= m.orbit.r) o.orbit.r += push;
    }
    mkSettle(l, org, sp, r, type, econ, opt); l.name = l.sname; s.locs.push(l); return l;
  };
  const mix = () => s.peoples.slice(0, 3);
  if (s.deep) { const l = add(s.owner, 'human', 'oneill', 'luxury', { yard: true, outfit: true, name: stub(s.id).cylName, host: -1, pop: 4.2e7, pops: mix() }); l.orbit = null; l.fixed = { x: 0, y: 0 }; l.radius = 230; l.giant = true; return; }
  if (INHABITED.includes(st)) {
    const colony = st === 'colony', D = s.peoples[0].sp;
    if (D === 'quiet') { for (let i = 0; i < r.int(1, 3); i++) add(s.owner, 'quiet', 'node', 'hightech', { name: `Node ${r.int(10, 999)}` }); }
    else {
      let n = 0;
      for (const p of planets) {
        const res = s.peoples.filter(q => SP[q.sp].home.includes(p.kind));
        if (res.length && (p.moon ? r.chance(0.3) : r.chance((colony ? 0.4 : 0.85) * (s.town === 'country' ? 0.55 : 1)))) {
          const pops = planetPops(res, r), sp = pops[0].sp;
          const econ = { temperate: 'agri', ocean: 'agri', desert: r.pick(['industrial', 'mining']), frozen: r.pick(['mining', 'research']), volcanic: r.pick(['industrial', 'refinery']), gas: r.pick(['luxury', 'refinery', 'agri']), icegiant: 'research', toxic: r.pick(['research', 'refinery']), barren: 'mining' }[p.kind] || 'frontier';
          mkSettle(p, govFor(s, sp, r), sp, r, p.moon ? 'colony' : SP[sp].reef ? 'reef' : 'city', econ, { name: stationName(sp, r, p.name.split(' ')[0]), outfit: s.capital && n === 0, yard: s.capital && n === 0, pop: colony ? r.int(800, 60000) : null, pops });
          n++;
        } else if (p.moon && !colony && ['human', 'kesh'].concat(SP[D].gen && ['synthetic', 'mammal', 'saurian'].includes(SP[D].arch) ? [D] : []).includes(D) && r.chance(0.35)) {
          mkSettle(p, govFor(s, D, r), D, r, 'colony', r.pick(['mining', 'research', 'refinery']), { name: stationName(D, r) });
          n++;
        }
      }
      const ns = s.town === 'country' ? r.int(0, colony ? 0 : 1) : (colony ? r.int(0, 1) : r.int(1, 2) + (s.capital ? 1 : 0)) + (s.town === 'town' ? 1 : 0);
      for (let i = 0; i < ns; i++) { const sp = pickPeople(s, r); add(govFor(s, sp, r), sp, 'station', r.pick(['industrial', 'hightech', 'research', 'refinery', 'luxury']), { outfit: r.chance(0.6) || s.capital, yard: s.capital || r.chance(0.25), pops: mix() }); }
      if (s.capital) {
        const o = s.owner;
        if (D === 'human') add(o, D, 'oneill', 'luxury', { yard: true, outfit: true, name: `${genName(r)} Cylinder`, host: -1, orbitR: r.range(3000, 5000), pop: 9e6 });
        else if (D === 'thalm') add(o, D, 'oneill', 'hightech', { yard: true, outfit: true, name: `Great Choir-Cylinder ${s.name}`, host: -1, orbitR: 4200, pop: 6e6 });
        else if (D === 'kesh') add(o, D, 'carrier', 'industrial', { yard: true, outfit: true, name: `Brood-Carrier ${genName(r)}`, orbitR: 5200 });
        else if (D === 'oru') add(o, D, 'carrier', 'luxury', { yard: true, outfit: true, name: `The Great Drift`, orbitR: 4600 });
        else if (D !== 'vashti') add(o, D, r.chance(0.5) ? 'oneill' : 'carrier', r.pick(['luxury', 'hightech']), { yard: true, outfit: true, name: `${genName(r)} ${r.pick(['Ark', 'Cylinder', 'Throne-Ship'])}`, host: -1, orbitR: r.range(3000, 5200), pop: 4e6 });
      } else if (!colony && r.chance(0.3) && D !== 'vashti') {
        const sp = pickPeople(s, r); add(govFor(s, sp, r), sp, 'carrier', r.pick(['luxury', 'industrial', 'frontier']), { name: `${r.pick(['Gen-ship', 'Wanderer', 'Ark'])} ${genName(r)}`, orbitR: r.range(3000, 6500), outfit: true });
      }
      if (SP[D].hab > 0 && !colony && (s.capital || r.chance(0.4))) add(s.owner, D, 'concourse', s.capital ? 'hightech' : 'frontier', { hazard: 0, outfit: true, yard: s.capital, name: `${s.name} ${s.capital ? 'Visitor' : 'Trade'} Concourse` });
      for (const b of s.belts) if (r.chance(colony ? 0.3 : 0.55)) { const sp = pickPeople(s, r); addOutpost(s, r, b, govFor(s, sp, r), sp); }
      if (!s.locs.some(l => l.settle && l.dock)) add(s.owner, D, 'station', 'frontier', { outfit: true, name: `${s.name} ${colony ? 'Colony Hub' : 'Station'}`, pops: mix() });
    }
  } else if (st === 'claimed') {
    const sp = ORG(s.owner).sp;
    if (s.belts.length && sp !== 'quiet') addOutpost(s, r, s.belts[0], s.owner, sp, { name: `${s.name} Claim Station`, pop: r.int(20, 400) });
    else if (sp !== 'quiet') add(s.owner, sp, 'outpost', 'frontier', { name: `${s.name} Claim Beacon`, pop: r.int(10, 200) });
  } else if (st === 'abandoned') {
    const was = pickSpecies(stub(s.id), r); s.formerly = was;
    for (let i = r.int(1, 3); i > 0; i--) s.locs.push({ type: 'derelict', ruin: true, name: `Ruins of ${stationName(was, r)}`, fixed: polar(r.range(2200, 7000), r.range(0, TAU)), radius: 44, seed: r.int(1, 1e9), tier: r.int(2, 3) });
  } else if (st === 'primitive') {
    const cands = planets.filter(p => !p.moon && pickable().some(k => SP[k].home.includes(p.kind)));
    if (cands.length) { const p = r.pick(cands), sp = pickSpecies(stub(s.id), r, k => SP[k].home.includes(p.kind)); p.primitive = { sp, era: r.pick(['stone-age', 'bronze-age', 'iron-age', 'early industrial', 'atomic-age']) }; s.primitive = sp; }
    else s.status = 'wild';
  } else if (st === 'outpost' || (st === 'wild' && r.chance(0.3 * U.lawless))) {
    const o = s.orgs.find(id => ORG(id).kind === 'pirate') || s.orgs.find(id => ORG(id).kind === 'lone') || s.clan;
    if (o) { const b = s.belts[0]; if (b) addOutpost(s, r, b, o, 'free'); else add(o, 'free', 'outpost', r.pick(['frontier', 'research']), { host: planets.length ? 0 : -1, name: `${genName(r)} ${r.pick(['Hideaway', 'Hermitage', 'Listening Post'])}`, outfit: r.chance(0.5), pop: r.int(20, 900) }); }
  }
  const empty = !INHABITED.includes(s.status);
  if (r.chance(empty ? 0.45 : 0.15)) s.locs.push({ type: 'derelict', name: `Derelict ${r.pick(['hauler', 'gen-ship', 'warship', 'probe', 'liner', 'brood-pod'])}`, fixed: polar(r.range(2500, 7500), r.range(0, TAU)), radius: 40, seed: r.int(1, 1e9), tier: r.int(1, 3) });
  if (r.chance(empty ? 0.4 : 0.1) || (s.nebName && r.chance(0.3))) s.locs.push({ type: 'anomaly', name: r.pick(['Gravitic lens', 'Singing void', 'Frozen light', 'Chronal eddy', 'Ghost signal', 'Dark filament']), fixed: polar(r.range(2000, 7800), r.range(0, TAU)), radius: 60, seed: r.int(1, 1e9) });
}
function addOutpost(s, r, b, org, sp, opt = {}) {
  const a = b.a0 + r.range(-0.3, 0.3);
  const l = { type: 'outpost', radius: 40, fixed: polar(b.r, a), seed: r.int(1, 1e9) };
  mkSettle(l, org, sp, r, 'outpost', r.pick(['mining', 'frontier', 'refinery']), { name: opt.name || `${genName(r)} ${r.pick(['Rock', 'Dig', 'Claim', 'Hollow'])}`, hazard: Math.min(SP[sp].hab, 1), outfit: r.chance(0.3), pop: opt.pop || r.int(200, 9000) });
  l.name = l.sname; s.locs.push(l);
}
