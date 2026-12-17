'use strict';
// In port: buying and selling on the market.
const pm = () => PORT.tether ? 1.18 : 1, smul = () => PORT.tether ? 0.82 : 1;
const buyP = (l, g, d = 0) => Math.round(priceOf(l, g, d) * pm()), sellP = (l, g, d = 0) => Math.max(1, Math.round(sellPrice(l, g, d) * smul()));
// Buys up to n crates of g here, one at a time, since the price climbs as the stock falls.
// Stops when the money, the hold, or the stock runs out. Returns how many were bought.
PORT.buy = function (g, n) {
  const l = PORT.loc, st = pstats(), m = market(l); let k = 0, spent = 0;
  for (let i = 0; i < n; i++) { const p = buyP(l, g); if (G.p.credits < p || cargoUsed() >= st.cargo || m.s[g] < 1) break; G.p.credits -= p; spent += p; m.s[g]--; G.p.cargo[g] = (G.p.cargo[g] || 0) + 1; k++; }
  if (k) sfx('cash');
  return k;
};
// Sells up to n crates of g here. Returns how many were sold.
PORT.sell = function (g, n) {
  const l = PORT.loc, m = market(l); let k = 0, got = 0;
  for (let i = 0; i < n; i++) { if (!G.p.cargo[g]) break; const p = sellP(l, g); G.p.credits += p; got += p; m.s[g]++; G.p.cargo[g]--; k++; if (!G.p.cargo[g]) delete G.p.cargo[g]; }
  if (k) { sfx('cash'); G.stats.earned += got; }
  return k;
};
