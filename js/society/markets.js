'use strict';
// The living galaxy: stocks and prices at every settlement.
function goodsAt(l) {
  const o = ORG(l.owner), lax = o.law === 'C' || o.moral === 'E' || l.stype === 'outpost';
  return GOODS.filter(g => !g.illegal || lax).map(g => g.id);
}
function econFactor(l, g) {
  const E = ECON[l.econ]; let f = 1;
  if (E.prod.includes(g)) f *= 0.62; else if (E.cons.includes(g)) f *= 1.45;
  if ((SP[l.sp].likes || []).includes(g)) f *= 1.25;
  if (g === 'artifact' && l.econ !== 'research') f *= 0.85;
  return f;
}
function eqStock(l, g) { const E = ECON[l.econ]; if (g === 'artifact') return 4; if (g === 'narc') return 25; return E.prod.includes(g) ? 260 : E.cons.includes(g) ? 40 : 110; }
function evtFactor(l, g) {
  let f = 1; const ids = new Set();
  for (const e of G.events) if (e.sys === l.sys && e.goods && e.goods[g] && evtActive(e)) { f *= e.goods[g]; ids.add(e.id); }
  // A local incident changes its own market whether or not the captain has heard of it.
  for (const e of backgroundLocalNews(l.sys)) if (!ids.has(e.id) && e.goods && e.goods[g] && evtActive(e)) f *= e.goods[g];
  return f;
}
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
