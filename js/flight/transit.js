'use strict';
// Flight: gate transit, which takes its full days, and crawling between the suns of a group.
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
    if (capOf() && !(g.links.length === 1 && fitsRing(linkRing(linkBetween(G.sys, g.links[0]))))) return announce('gate-choice', g);
    if (g.links.length === 1) to = g.links[0];
    else if (G.route.length && g.links.includes(G.route[0])) to = G.route[0];
    else return announce('gate-choice', g);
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
  F.transit = { t: 0, from, to, days, d0: G.day, gx: gp.x, gy: gp.y, sx: P.x, sy: P.y, crossed: false, col: dest.owner ? orgColor(dest.owner) : '#8899aa', c, cls: link.cls, fail, rough, scrape: scrapes(linkRing(link)), watch: keepsWatch(g) };
  F.auto = false; INPUT.k = {}; INPUT.mdown = false;
  tourLeave(to);
  sfx('jump');
  const need = foodPerDay(true) * days, food = FOODS.reduce((a, f) => a + (G.p.cargo[f] || 0), 0);
  if (food < need) msg(`Warning: the crossing takes ${days} days and the galley holds ${food} of the ${need} rations the crew will eat.`, '#ffcf7a');
}
// Advances the world through the crossing and arrives at the far gate.
function crossGate(tr) {
  const p = G.p, c0 = p.credits, f0 = FOODS.reduce((a, f) => a + (p.cargo[f] || 0), 0), m0 = p.morale, k0 = { ...G.known };
  F.quiet = true;
  const sleep = sleepPlan(true), end = tr.d0 + tr.days;
  while (G.day < end) { const next = Math.min(end, Math.floor(G.day) + 1); G.day = next; if (next === Math.floor(next)) dailyTick(true); }
  F.quiet = false;
  tr.crossed = true;
  const dest = SYS(tr.to);
  if (tr.fail && !(p.wards > 0)) {
    msg(`The link to ${dest.name} failed mid-transit. The ship came apart in the throat of the gate.`, '#ff6a5a', true);
    P.x = tr.gx; P.y = tr.gy; // it never reached the far side: the pod is found at the gate it entered by
    playerDie(null); F.transit = null; return;
  }
  p.morale = clamp(p.morale + wakeMorale(sleep), 0, 100);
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
  if (p.morale < m0 - 5) msg(`Morale fell to ${Math.round(p.morale)} during the crossing${f1 === 0 && ate < sleep.rations * tr.days ? ': the galley ran empty' : ''}.`, '#ffcf7a');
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
  if (tr.watch && !F.atStop) resumeWatch(); // a pilot who had the helm at the gate flies on to the next, but not from a stop (pilot.js)
  // What happened in the gate, for the gate-exit panel (and anything else that reports on it).
  const last = G.route.length ? G.route[G.route.length - 1] : null;
  tr.sum = F.lastTransit = {
    from: tr.from, to: tr.to, days: tr.days, d0: tr.d0, day: G.day, paid: Math.max(0, paid), sleep, eaten: Math.max(0, f0 - f1), food: f1,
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
    if (tr.sum) announce('gate-exit', tr.sum); // if the GUI shows it, the main loop holds the world meanwhile
  }
}
// Completes any transit at once (tests, and anything that must not wait for the animation). Never pauses.
function finishTransit() { const tr = F.transit; if (!tr) return; if (!tr.crossed) crossGate(tr); F.transit = null; P.thr = false; P.burn = false; }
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
