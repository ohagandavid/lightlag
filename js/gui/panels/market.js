'use strict';
// GUI: docked: the market.
TAB.market = (l, st) => {
  const m = market(l), free = st.cargo - cargoUsed(), E = ECON[l.econ];
  const rows = goodsAt(l).map(g => {
    const b = buyP(l, g), s = sellP(l, g), have = G.p.cargo[g] || 0, stock = Math.floor(m.s[g]);
    let best = null; for (const id in G.seen) { if (id === l.id) continue; const sp = G.seen[id].p[g]; if (sp && (!best || sp > best.p)) best = { p: sp, id, t: G.seen[id].t }; }
    const tag = E.prod.includes(g) ? '<i class="t ex">export</i>' : E.cons.includes(g) ? '<i class="t im">import</i>' : '';
    const ev = evtFactor(l, g) !== 1 ? '<i class="t nw">news</i>' : '';
    const bestTxt = best ? `${fmt(Math.max(1, Math.round(best.p * diff().sellRatio)))} at ${encLnk(ENC.ref.settlement(best.id), locById(best.id).sname)} <small>(${ago(G.day - best.t)})</small>` : '<small>none seen</small>';
    return `<tr><td>${encLnk(ENC.ref.good(g), GOOD[g].name)}${tag}${ev}${GOOD[g].illegal ? '<i class="t il">illegal</i>' : ''}</td><td class="n">${fmt(b)}</td><td class="n">${fmt(s)}</td><td class="n">${stock}</td><td class="n">${have || ''}</td>
      <td class="acts">${btn('buy', g + ':1', '+1', free < 1 || G.p.credits < b || stock < 1)}${btn('buy', g + ':10', '+10', free < 1 || G.p.credits < b || stock < 1)}${btn('buy', g + ':999', 'Max', free < 1 || G.p.credits < b || stock < 1)}
      ${btn('sell', g + ':1', '−1', !have)}${btn('sell', g + ':999', 'All', !have)}</td><td class="best">${bestTxt}</td></tr>`;
  }).join('');
  const unsellable = Object.keys(G.p.cargo).filter(g => !goodsAt(l).includes(g));
  return `<p class="hint">Free hold: ${free}. Prices move as you trade. "Best known" is what you last saw elsewhere; it may be stale by the time you get there.</p>
  <div class="scroll"><table class="mk"><thead><tr><th>Goods</th><th>Buy</th><th>Sell</th><th>Stock</th><th>Hold</th><th></th><th>Best known sale elsewhere</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${unsellable.length ? `<p class="hint">Not traded here: ${unsellable.map(g => encLnk(ENC.ref.good(g), GOOD[g].name)).join(', ')}.</p>` : ''}`;
};
ACT.buy = v => { const [g, n] = v.split(':'); PORT.buy(g, +n); UI.render(); };
ACT.sell = v => { const [g, n] = v.split(':'); PORT.sell(g, +n); UI.render(); };
