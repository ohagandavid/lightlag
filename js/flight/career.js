'use strict';
// Flight: a new career, each day's upkeep aboard, and contracts paid off.
// What the game says of a career saved before the peoples were redrawn (it cannot be loaded).
const OLD_SAVE = 'This career is from a galaxy as it was before its peoples were redrawn. It cannot be loaded.';
// What a Wren Skiff carries as the yard builds it: a new captain's, and one Halvorsen Mutual lends.
const yardSkiff = () => ({
  hull: 'skiff', lv: { armor: 0, shield: 0, reactor: 0, engine: 0, sensor: 0 }, pods: 0, quarters: 0,
  weapons: ['pulse'], mods: [], wards: 0, craft: 0, gatekits: []
});
function newGame(cfgOrSeed) {
  genUniverse(cfgOrSeed);
  const home = U.homeCiv.cap;
  G = {
    v: 2, gen: U.cfg, seed: U.cfg.seed, day: 0, sys: home, evSeq: 1, events: [], known: {}, markets: {}, seen: {}, visited: {}, surveyed: {}, looted: {}, scanned: {}, hints: {}, taken: {}, told: {}, wear: {}, mode: 'fly',
    jobs: [], route: [], stops: [], rep: {}, grav: true, gates: [], hyper: null,
    codex: { [U.species]: 1 }, met: {}, etiqKnown: {}, log: [], expo: {}, stats: { kills: 0, jobs: 0, systems: 0, surveys: 0, earned: 0, news: 0 }, nextEvt: 1, lastFood: 0,
    p: {
      sp: U.species, credits: 3000, ...yardSkiff(),
      mag: {}, magSize: 'light', msel: 'conv-u', cargo: { food: 12 }, crew: [], hands: 1, morale: 70, armor: null, shield: null, energy: 100, x: 0, y: 0, vx: 0, vy: 0, a: 0, lastDock: null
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
function dailyTick() {
  const p = G.p, st = pstats();
  // news arrives by lightlag even while you sit still
  // (nothing reaches a ship inside a gate: news waiting here is picked up on arrival)
  if (!F.quiet) for (const e of G.events) if (G.known[e.id] == null && knows(e, G.sys)) { G.known[e.id] = G.day; if (G.mode === 'fly') msg(`News arrives (${Math.round(G.day - e.t)} days old): ${e.text}`, '#9fd'); }
  while (G.day >= G.nextEvt) { pushEvent(G.nextEvt); G.nextEvt += R.range(1.2, 3); }
  G.events = G.events.filter(e => e.type === 'war' || e.type === 'peace' || G.day < e.t + (e.dur || 0) + 140);
  if (Math.floor(G.day) % 10 === 0) { const ids = new Set(G.events.map(e => e.id)); for (const k in G.known) if (!ids.has(k)) delete G.known[k]; }
  // crew upkeep
  let need = foodPerDay();
  for (const f of FOODS) { const take = Math.min(need, p.cargo[f] || 0); if (take) { p.cargo[f] -= take; need -= take; if (!p.cargo[f]) delete p.cargo[f]; } }
  if (need > 0) { p.morale -= 6; if (G.mode === 'fly' && !F.quiet) msg('The galley is empty. Crew are hungry (carry food staples, protein, or delicacies).', '#ffcf7a'); }
  else { p.morale += (moraleMark() - p.morale) * 0.06; }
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
function applySave(g) {
  if (g && g.v === 2 && g.gen && !g.gen.species) throw new Error(OLD_SAVE);
  if (!g || !g.p || g.v !== 2 || !g.gen) throw new Error('bad save');
  genUniverse(g.gen); G = g; rebuildLinks(G.gates || []);
  const d = { told: {}, hints: {}, taken: {}, expo: {}, scanned: {}, looted: {}, seen: {}, markets: {}, etiqKnown: {}, log: [], route: [], wear: {}, rep: {}, met: {}, gates: [] };
  if (G.grav == null) G.grav = true; if (G.p.wards == null) G.p.wards = 0; if (G.p.craft == null) G.p.craft = HULL[G.p.hull].hangar ? HULL[G.p.hull].hangar[1] : 0; if (!G.p.gatekits) G.p.gatekits = []; if (!G.p.mag) { G.p.mag = {}; G.p.magSize = launcher(G.p.hull).size; }
  for (const k in d) if (G[k] == null) G[k] = d[k];
  if (!Array.isArray(G.stops)) G.stops = G.route.length ? [G.route[G.route.length - 1]] : [];
  G.mode = 'fly'; F.dead = false; F.lost = null; F.mutiny = false; F.pod = null; F.msgs = [];
  const x = G.p.x, y = G.p.y, a = G.p.a;
  enterSystem(G.sys);
  G.p.x = x; G.p.y = y; G.p.a = a; G.p.vx = 0; G.p.vy = 0; G.p.cd = [];
  syncP();
  msg(`Welcome back, captain. Day ${G.day.toFixed(1)}, ${SYS(G.sys).name}.`, '#9cf');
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
  msg(`A ${GALAGE[g.cfg.age].name.toLowerCase()} ${GALTYPE[g.cfg.type].name.toLowerCase()} galaxy of ${fmtBig(g.N)} stars. Seed ${g.cfg.seed}.`, '#9cf', true);
  msg(`Dock (${keyName('F')}) to trade, find contracts, and hear the news. Press ${keyName('M')} for the gate map, ${keyName('I')} for your ship.`, '#9cf');
}
