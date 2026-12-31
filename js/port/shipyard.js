'use strict';
// In port: the shipyard: trade-ins, the mutiny rider, and people moving aboard.
// Halvorsen Mutual's mutiny rider: the basic policy excludes mutiny; the rider covers one hull.
const riderPrice = () => Math.round(HULL[G.p.hull].price * RIDER.share);
const riderOn = () => G.p.rider === G.p.hull;
function tradeIn() { const p = G.p; return Math.round(HULL[p.hull].price * 0.6 + p.pods * ROOM.pod.base / 2 + p.quarters * ROOM.quarters.base / 2 + (p.cryo || 0) * ROOM.cryo.base / 2); }
function movedIn(k, sp, n = 1) {
  const who = peopleAdj(sp), r = rentOf(sp), many = FAC[k].people * n;
  return k === 'habitat' ? `${fmt(many)} ${who} residents move aboard. ${r ? `They pay ${r} cr per thousand a day in rent.` : `Theirs is a post-scarcity civilisation: they live aboard for free and pay no rent.`}`
    : `${fmt(many)} ${who} marines report aboard. ${r ? `They draw ${MARINE_PAY} cr a day each.` : `Post-scarcity volunteers: they serve for free.`}`;
}
// The hulls a shipyard sells: its people's builders, plus Halvorsen where humans gather, and
// Halvorsen and Wake wherever nobody asks questions. Capital ships are built only at an
// empire's capital.
function hullsForSale(l) {
  const corps = (SP[l.sp].corps || []).slice();
  if (l.stype === 'concourse' || l.stype === 'oneill') corps.push('halvorsen');
  if (l.sp === 'free' || ORG(l.owner).law === 'C') corps.push('halvorsen', 'wake');
  return [...new Set(HULLS.filter(h => corps.includes(h.corp) && !h.cap))];
}
const capitalsForSale = l => SYS(l.sys).capital ? HULLS.filter(h => h.cap) : [];
// Trades the captain's ship in for a new hull. Fittings that fit move across; the rest are sold.
PORT.buyShip = function (id) {
  const h = HULL[id], p = G.p, cost = h.price - tradeIn();
  if (p.credits < cost) return false;
  const used = Object.values(p.cargo).reduce((a, b) => a + b, 0) + G.jobs.filter(j => j.type === 'deliver').reduce((a, j) => a + j.qty, 0);
  if (used > h.cargo) { note(`Your cargo (${used}) won't fit in the ${h.name} (${h.cargo}). Sell some first.`); return true; }
  if (crewCount() + paxCount() > h.crew) { note(`Your crew and passengers won't fit in ${h.crew} berths.`); return true; }
  p.credits -= cost;
  let refund = 0;
  while (p.weapons.length > h.ws) refund += WEAPONS[p.weapons.pop()].price * 0.5;
  const was = HULL[p.hull];
  for (const k of Object.keys(THRUST)) if (p[k] && !h[THRUST[k].mount]) { p[k] = false; if (!was.stock) refund += thrustPrice(k, was) * 0.5; }
  if (!h.cap) { for (const m of p.mods) if (FAC[m].cap) refund += FAC[m].price * 0.5; p.mods = p.mods.filter(m => !FAC[m].cap); }
  while (p.mods.length > h.bays - (h.cap ? (p.side ? 1 : 0) + (p.retro ? 1 : 0) : 0)) refund += FAC[p.mods.pop()].price * 0.5;
  folk(p);
  p.credits += Math.round(refund);
  p.hull = id; p.pods = 0; p.quarters = 0; p.cryo = 0; p.armor = null; p.shield = null; p.shOff = false; p.cd = [];
  fitHull(id); if (h.cap) p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length);
  syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield;
  note(`You take the helm of your new ${h.name}.${refund ? ` Fittings that didn't fit were sold for ${fmt(refund)} cr.` : ''}`);
  G.log.unshift({ d: G.day, text: `Bought ${aan(h.name)}.` }); sfx('cash');
  return true;
};
PORT.buyRider = function () {
  if (riderOn()) return false;
  if (spend(riderPrice())) { G.p.rider = G.p.hull; note(`Halvorsen Mutual now covers your ${HULL[G.p.hull].name} against mutiny.`); G.log.unshift({ d: G.day, text: `Bought a mutiny rider for the ${HULL[G.p.hull].name}.` }); }
  return true;
};
// A gate for the cradle, tied to this port's system; and an escort craft for the hangar.
PORT.buyGate = function (k) {
  const e = buyGateKit(k, PORT.loc);
  note(e || `${GATEKIT[k].name} loaded into your gate cradle, tied to ${SYS(PORT.loc.sys).name}.`);
  if (!e) sfx('cash');
};
PORT.buyCraft = function () {
  const h = HULL[G.p.hull]; if (!h.hangar || (G.p.craft || 0) >= h.hangar[1]) return false;
  if (spend(HULL[CRAFT[h.hangar[0]].hull].price)) G.p.craft = (G.p.craft || 0) + 1;
  return true;
};
