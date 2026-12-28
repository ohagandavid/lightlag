'use strict';
// Flight: the captain's ship, what it can do, and what it carries.
function crewCount() { return G.p.crew.length + G.p.hands; }
function paxCount() { return G.jobs.filter(j => j.pax).reduce((a, j) => a + j.pax, 0); }
function nRole(r) { return G.p.crew.filter(c => c.role === r).length; }
function hasFac(f) { return G.p.mods.includes(f) || (HULL[G.p.hull].works || []).includes(f); }
// How the crew is fed: 'cook' for a Galley with a cook aboard (a second adds nothing), 'hand' for a
// Galley with no cook and a deckhand to work it, 'galley' for a Galley alone, 'none' otherwise
// (a cook or a deckhand with no Galley cooks nothing). Keys of MESS.
function messKind() { return !hasFac('galley') ? 'none' : nRole('cook') > 0 ? 'cook' : G.p.hands > 0 ? 'hand' : 'galley'; }
// The crates of food the crew and passengers eat in a day, rounded up to whole crates.
// Between jumps, or on a crossing, when those asleep eat nothing (js/flight/cryo.js).
function foodPerDay(jumping = false) { return sleepPlan(jumping).rations; }
// The morale a fed crew settles at.
function moraleMark() { return MESS.morale[messKind()]; }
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
    cargo: h.cargo + p.pods * ROOM.pod.cargo - cryoSpace(p.cryo || 0), berths: h.crew + p.quarters * ROOM.quarters.berths,
    env: h.env + (hasFac('env1') ? 1 : 0) + (hasFac('env2') ? 2 : 0),
    dmg: (1 + 0.12 * Math.min(4, nRole('gunner'))) * mf,
    xlat: clamp(0.25 + (hasFac('xlat') ? 0.25 : 0) + 0.12 * nRole('linguist'), 0, 0.9),
    medic: hasFac('medbay') || nRole('medic') > 0
  };
}
let P = null; // player entity view
function syncP() {
  const st = pstats();
  P = G.p; P.fac = 'player'; P.size = st.size; P.st = st;
  if (P.armor == null || P.armor > st.maxArmor) P.armor = st.maxArmor;
  if (P.shield == null || P.shield > st.maxShield) P.shield = st.maxShield;
  P.maxArmor = st.maxArmor; P.maxShield = st.maxShield;
  if (!P.cd) P.cd = [];
}

// Capital ships have the power to run engines on all four sides, but each set takes a bay.
const thrustBays = (p = G.p) => HULL[p.hull].cap ? (p.side ? 1 : 0) + (p.retro ? 1 : 0) : 0;
const freeBays = (p = G.p) => HULL[p.hull].bays - thrustBays(p);
const capOf = (h = G.p.hull) => HULL[h].cap || 0;
const fitsRing = (ring, h = G.p.hull) => !capOf(h) || ring >= 2;
const scrapes = (ring, h = G.p.hull) => capOf(h) === 3 && ring === 2;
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
const magCount = (p = G.p) => Object.values(p.mag || {}).reduce((a, b) => a + b, 0);
const flakCount = (p = G.p) => p.mods.filter(f => f === 'flak').length;
// A new hull keeps the missiles that fit its launcher; the rest go back at half price.
function fitMagazine(p, h) {
  const L = launcher(h); p.mag = p.mag || {};
  let refund = 0;
  for (const k of Object.keys(p.mag)) {
    if (p.magSize && p.magSize !== L.size || !fitsWarhead(kindOf(k).wh, L.size)) { refund += missilePrice(k, p.magSize || L.size) * p.mag[k] * 0.5; delete p.mag[k]; }
  }
  while (magCount(p) > L.mag) { const k = MKINDS.slice().reverse().find(x => p.mag[x]); p.mag[k]--; refund += missilePrice(k, L.size) * 0.5; if (!p.mag[k]) delete p.mag[k]; }
  p.magSize = L.size; p.credits += Math.round(refund);
  return Math.round(refund);
}
