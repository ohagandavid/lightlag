'use strict';
// In port: the outfitter: systems, cargo pods, quarters, weapons, facilities, engines, HUDs,
// and missiles. Each returns nothing: the captain's purse and ship show what happened.
const podPrice = () => ROOM.pod.base * (G.p.pods + 1);
const quartersPrice = () => ROOM.quarters.base * (G.p.quarters + 1);
PORT.upgrade = function (k) {
  if (G.p.lv[k] < 5 && spend(upgPrice(k, G.p.lv[k]))) { G.p.lv[k]++; syncP(); P.shield = P.st.maxShield; if (k === 'armor') P.armor = P.st.maxArmor; }
};
PORT.addPod = function () { if (spend(podPrice())) G.p.pods++; syncP(); };
PORT.addQuarters = function () { if (spend(quartersPrice())) G.p.quarters++; syncP(); };
PORT.buyWeapon = function (k) { if (G.p.weapons.length < HULL[G.p.hull].ws && spend(WEAPONS[k].price)) G.p.weapons.push(k); };
PORT.sellWeapon = function (i) { const w = G.p.weapons.splice(i, 1)[0]; if (w) G.p.credits += WEAPONS[w].price / 2; };
PORT.buyFacility = function (k) {
  const p = G.p, f = FAC[k];
  if (f.cap && !isCapital(p.hull)) return;
  if (p.mods.length < freeBays() && (!p.mods.includes(k) || f.stack) && spend(f.price)) {
    p.mods.push(k);
    if (f.people) { folk(p).filter(x => x.k === k && !x.sp).pop().sp = PORT.loc.sp; note(movedIn(k, PORT.loc.sp)); }
    if (f.drones) p.drones = dronesAboard(p) + f.drones;
  }
  syncP();
};
PORT.sellFacility = function (k) {
  const i = G.p.mods.indexOf(k);
  if (i >= 0) { G.p.mods.splice(i, 1); G.p.credits += FAC[k].price / 2; folk(); }
  syncP();
};
// Fills empty habitats or barracks with people from this port.
PORT.recruit = function (k) {
  const n = folk().filter(x => x.k === k && !x.sp);
  for (const x of n) x.sp = PORT.loc.sp;
  if (n.length) note(movedIn(k, PORT.loc.sp, n.length));
};
PORT.buyEngine = function (k) {
  const p = G.p, h = HULL[p.hull];
  if (!h[THRUST[k].mount] || p[k] || (h.cap && p.mods.length >= freeBays(p))) return;
  if (spend(thrustPrice(k, h))) p[k] = true;
  syncP();
};
PORT.sellEngine = function (k) {
  const p = G.p, h = HULL[p.hull];
  if (!p[k] || h.stock) return;
  p[k] = false; p.credits += thrustPrice(k, h) / 2; syncP();
};
PORT.buyHud = function (k) { const p = G.p; if (!hasHud(k, p) && spend(HUDS[k].price)) p.huds = (p.huds || []).concat(k); };
PORT.sellHud = function (k) { const p = G.p; if (hasHud(k, p)) { p.huds = p.huds.filter(x => x !== k); p.credits += HUDS[k].price / 2; } };
// Buys up to q missiles of one kind: as many as the magazine and the purse allow.
PORT.buyMissiles = function (k, q) {
  const p = G.p, L = launcher(), pr = missilePrice(k, L.size);
  if (!fitsWarhead(kindOf(k).wh, L.size)) return 0;
  let got = 0;
  for (let i = 0; i < q && magCount() < L.mag && spend(pr); i++) { p.mag[k] = (p.mag[k] || 0) + 1; got++; }
  if (got) { p.magSize = L.size; if (!p.mag[p.msel]) p.msel = k; }
  return got;
};

PORT.addCryo = function () {
  if (G.p.cryo >= cryoLimit() || !spend(ROOM.cryo.base)) return false;
  G.p.cryo++;
  syncP();
  return true;
};
PORT.removeCryo = function () {
  if (!G.p.cryo) return false;
  G.p.cryo--;
  G.p.credits += ROOM.cryo.base / 2;
  syncP();
  return true;
};
// Sell only racks that no longer fit. Never eject cargo or freight.
function podRemoval() {
  const limit = cryoLimit(G.p.pods - 1);
  if (!G.p.pods || limit < ROOM.cryo.free) return null;
  const racks = Math.max(0, G.p.cryo - limit);
  return { racks, refund: (ROOM.pod.base + racks * ROOM.cryo.base) / 2 };
}
PORT.removePod = function () {
  const sale = podRemoval();
  if (!sale) return false;
  G.p.pods--;
  G.p.cryo -= sale.racks;
  G.p.credits += sale.refund;
  syncP();
  return true;
};
