'use strict';
// In port: repairs, the cartography office, transit wards, and shore leave.
const repairCost = () => Math.ceil(Math.max(0, pstats().maxArmor - P.armor) * 3);
const dataValue = l => Math.round((G.p.data || 0) * (l.econ === 'research' ? 1.3 : 1));
// Mends as much of the hull as the purse covers, at 3 cr a point.
PORT.repair = function () {
  const st = pstats(); const dmg = st.maxArmor - P.armor; const pts = Math.min(dmg, G.p.credits / 3);
  G.p.credits -= Math.ceil(pts * 3); P.armor += pts; sfx('cash');
};
PORT.sellData = function () {
  const v = dataValue(PORT.loc); G.p.credits += v; G.stats.earned += v; G.p.data = 0;
  note(`Data sold for ${fmt(v)} cr.`); sfx('cash');
};
// Shore leave: the days pass, the news catches up, and the market moves on.
PORT.rest = function (n) {
  const had = new Set(Object.keys(G.known));
  for (let i = 0; i < n; i++) { G.day += 1; dailyTick(); }
  G.p.morale = clamp(G.p.morale + (n === 1 ? 4 : 12), 0, 100);
  learnNews(PORT.loc.sys);
  const k = Object.keys(G.known).filter(id => !had.has(id)).length;
  note(`You rest ${n} day${n > 1 ? 's' : ''}.${k ? ` ${k} new item${k > 1 ? 's' : ''} of news arrived.` : ''}`);
  PORT.rumors = makeRumors(PORT.loc, 2); rememberPrices(PORT.loc);
};
PORT.buyWard = function () {
  if (G.p.wards < WARD.max && spend(WARD.price)) { G.p.wards++; note('Transit ward racked. It will fire on its own if a link fails.'); }
};
