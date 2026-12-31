'use strict';
// Flight: a new career, each day's upkeep aboard, and contracts paid off.
// What a Wren Skiff carries as the yard builds it: a new captain's, and one Halvorsen Mutual lends.
const yardSkiff = () => ({
  hull: 'skiff', lv: { armor: 0, shield: 0, reactor: 0, engine: 0, sensor: 0 }, pods: 0, quarters: 0, cryo: 0,
  weapons: ['pulse'], mods: [], wards: 0, craft: 0, gatekits: []
});
function newGame(cfgOrSeed) {
  genUniverse(cfgOrSeed);
  const home = U.homeCiv.cap;
  G = {
    v: CAREER_SCHEMA, gen: U.cfg, seed: U.cfg.seed, day: 0, sys: home, evSeq: 1, events: [], known: {}, markets: {}, seen: {}, visited: {}, surveyed: {}, looted: {}, scanned: {}, hints: {}, taken: {}, told: {}, wear: {}, mode: 'fly',
    jobs: [], route: [], stops: [], rep: {}, grav: true, gates: [], hyper: null,
    codex: { [U.species]: 1 }, met: {}, etiqKnown: {}, log: [], expo: {}, stats: { kills: 0, jobs: 0, systems: 0, surveys: 0, earned: 0, news: 0 }, nextEvt: 1, lastFood: 0,
    p: {
      sp: U.species, credits: 3000, ...yardSkiff(),
      mag: {}, magSize: 'light', msel: 'conv-u', cargo: { food: 12 }, crew: [], hands: 1, handSpecies: [], morale: 70, armor: null, shield: null, energy: 100, x: 0, y: 0, vx: 0, vy: 0, a: 0, lastDock: null
    }
  };
  rebuildLinks([]);
  // history of news already in flight across the network
  for (let t = -70; t < 0; t += R.range(1.5, 3.5)) pushEvent(t);
  // Start somewhere the crew can step aboard: a dockable settlement whose interior the starting
  // hull's environment tolerance can take, a station if there is one.
  const env = HULL[G.p.hull].env, board = l => l.settle && l.dock && l.hazard <= env, setl = settlements(home);
  // (a port of her own species first: its air is hers, and she is never held to a tether there)
  // (any kind of her people's settlement will do: a reef, a city, a node, as well as a station)
  const own = l => l.sp === G.p.sp && l.dock && l.settle;
  const st = setl.find(l => own(l) && l.yard && l.outfit && ['station', 'oneill', 'concourse'].includes(l.stype)) || setl.find(l => own(l) && l.yard && l.outfit) || setl.find(l => own(l) && board(l)) || setl.find(own) || setl.find(l => board(l) && l.stype === 'station') || setl.find(board) || SYS(home).locs.find(l => l.settle && l.stype === 'station') || setl[0];
  G.p.lastDock = st.id;
  learnNews(home);
  G.visited[home] = 0; G.stats.systems = 1;
  return st;
}
function dailyTick(jumping = false) {
  const p = G.p, st = pstats();
  // news arrives by lightlag even while you sit still
  // (nothing reaches a ship inside a gate: news waiting here is picked up on arrival)
  if (!F.quiet) materializeBackgroundNews(G.sys);
  if (!F.quiet) for (const e of G.events) if (G.known[e.id] == null && knows(e, G.sys)) { G.known[e.id] = G.day; if (G.mode === 'fly') msg(`News arrives (${plural(Math.round(G.day - e.t), 'day')} old): ${e.text}`, '#9fd'); }
  while (G.day >= G.nextEvt) { pushEvent(G.nextEvt); G.nextEvt += R.range(1.2, 3); }
  G.events = G.events.filter(e => e.type === 'war' || e.type === 'peace' || G.day < e.t + (e.dur || 0) + 140);
  if (Math.floor(G.day) % 10 === 0) { const ids = new Set(G.events.map(e => e.id)); for (const k in G.known) if (!ids.has(k)) delete G.known[k]; }
  // crew upkeep
  // (asleep in a cryobed or in hibernation, they skip their rations for the crossing)
  const plan = sleepPlan(jumping);
  let need = plan.rations;
  for (const f of FOODS) { const take = Math.min(need, p.cargo[f] || 0); if (take) { p.cargo[f] -= take; need -= take; if (!p.cargo[f]) delete p.cargo[f]; } }
  if (need > 0) { p.morale -= 6; if (G.mode === 'fly' && !F.quiet) msg('The galley is empty. Crew are hungry (carry food staples, protein, or delicacies).', '#ffcf7a'); }
  else if (!jumping || plan.awake) { p.morale += (moraleMark() + (plan.cold ? 10 : 0) - p.morale) * 0.06; }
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
  if (j.quest && j.to && PORT.loc && PORT.loc.id === j.to) questArrive(j, PORT.loc);
  G.jobs.splice(i, 1);
  let pay = j.pay;
  G.p.credits += pay; G.stats.jobs++; G.stats.earned += pay;
  addRep(j.owner, 4);
  msg(`${text} +${fmt(pay)} cr.`, '#ffe28a', true); sfx('cash');
}
// Walks away from a contract: the client remembers.
function abandonJob(id) {
  const i = G.jobs.findIndex(j => j.id === id); if (i < 0) return false;
  const j = G.jobs[i]; G.jobs.splice(i, 1); addRep(j.owner, -3);
  return true;
}
// Takes up a saved career where it left off.
function applySave(raw) {
  const g = migrateCareerSave(raw);
  const before = { u: U, g: G, p: P, flight: { ...F }, port: { ...PORT } };
  try {
    G = g; genUniverse(g.gen); rebuildLinks(g.gates);
    // Resolve the saved system before entry, and reject a galaxy that cannot identify it.
    // (and every system her route and stops name: a well-formed id of no system refuses the save)
    stub(g.sys);
    for (const id of g.route.concat(g.stops)) stub(id);
    G.mode = 'fly'; F.dead = false; F.lost = null; F.mutiny = false; F.pod = null; F.msgs = [];
    F.transit = null; F.quiet = false; PORT.loc = null; PORT.notes = []; PORT.rumors = [];
    const x = G.p.x, y = G.p.y, a = G.p.a;
    enterSystem(G.sys, null, false, false);
    G.p.x = x; G.p.y = y; G.p.a = a; G.p.vx = 0; G.p.vy = 0; G.p.cd = [];
    syncP();
    msg(`Welcome back, captain. Day ${G.day.toFixed(1)}, ${SYS(G.sys).name}.`, '#9cf');
  } catch (e) {
    U = before.u; G = before.g; P = before.p;
    for (const [target, snapshot] of [[F, before.flight], [PORT, before.port]]) {
      for (const k of Object.keys(target)) if (!saveHas(snapshot, k)) delete target[k];
      Object.assign(target, snapshot);
    }
    throw e;
  }
  // The GUI writes only after successful activation, with any needed migration backup.
  return g;
}
// The first day's own line, in the log and at the head of the captain's papers.
const firstDayLine = () => `Day 0. ${SYS(G.sys).name}, heart of the ${U.homeCiv.name}. Your Wren Skiff is paid off. Mostly.`;
// The first morning of a career: the Wren Skiff lies beside the capital, with one deckhand aboard.
function firstDay(st) {
  F.msgs = []; F.dead = false; F.lost = null; F.mutiny = false; F.pod = null;
  enterSystem(G.sys);
  const p = locPos(st, G.day); P.x = p.x + 200; P.y = p.y; syncP();
  G.p.hands = 1;
  const g = U.gal;
  msg(firstDayLine(), '#9cf', true);
  msg(`${cap(aan(GALAGE[g.cfg.age].name.toLowerCase()))} ${GALTYPE[g.cfg.type].name.toLowerCase()} galaxy of ${fmtBig(g.N)} stars. Seed ${g.cfg.seed}.`, '#9cf', true);
  msg(`Dock ${keyHint('F')} to trade, find contracts, and hear the news. ${keyHint('M')} Gate map · ${keyHint('I')} Captain’s console`, '#9cf');
}
