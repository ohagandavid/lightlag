'use strict';
// GUI: docked: services.
TAB.services = (l, st) => {
  const dmg = Math.max(0, st.maxArmor - P.armor), rc = Math.ceil(dmg * 3), data = G.p.data || 0, dmul = l.econ === 'research' ? 1.3 : 1;
  return `<ul class="shop">
    <li><b>Hull repair</b><small>${Math.round(P.armor)}/${Math.round(st.maxArmor)} integrity. Shields and power recharge free while docked.</small>${btn('repair', '', dmg > 0 ? `Repair: ${fmt(rc)} cr` : 'Hull intact', dmg <= 0 || G.p.credits < 1)}</li>
    <li><b>Cartography office</b><small>Sell exploration, survey, and anomaly data.${dmul > 1 ? ' Research stations pay 30% more.' : ''}</small>${btn('selldata', '', data ? `Sell for ${fmt(data * dmul)} cr` : 'No data to sell', !data)}</li>
    ${['hightech', 'research'].includes(l.econ) ? `<li><b>Transit ward</b> <span class="pips">${G.p.wards}/${WARD.max}</span><small>${esc(WARD.desc)}</small>${btn('ward', '', G.p.wards >= WARD.max ? 'Rack full' : `Buy: ${fmt(WARD.price)} cr`, G.p.wards >= WARD.max || G.p.credits < WARD.price)}</li>` : ''}
    <li><b>Rest</b><small>Shore leave lifts morale. Time passes and news keeps arriving at lightlag speed.</small>${btn('rest', '1', 'Rest 1 day (+4 morale)')}${btn('rest', '5', 'Rest 5 days (+12 morale)')}</li>
    <li><b>Save</b><small>The game also saves automatically when you dock, undock, and jump.</small>${btn('save', '', 'Save now')}</li></ul>`;
};
ACT.repair = () => { const st = pstats(); const dmg = st.maxArmor - P.armor; const pts = Math.min(dmg, G.p.credits / 3); G.p.credits -= Math.ceil(pts * 3); P.armor += pts; sfx('cash'); UI.render(); };
ACT.selldata = () => { const v = Math.round((G.p.data || 0) * (UI.loc.econ === 'research' ? 1.3 : 1)); G.p.credits += v; G.stats.earned += v; G.p.data = 0; note(`Data sold for ${fmt(v)} cr.`); sfx('cash'); UI.render(); };
ACT.rest = n => { for (let i = 0; i < +n; i++) { G.day += 1; dailyTick(); } G.p.morale = clamp(G.p.morale + (+n === 1 ? 4 : 12), 0, 100); const k = learnNews(UI.loc.sys); note(`You rest ${n} day${+n > 1 ? 's' : ''}.${k ? ` ${k} new item${k > 1 ? 's' : ''} of news arrived.` : ''}`); UI.rumors = makeRumors(UI.loc, 2); rememberPrices(UI.loc); UI.render(); };
ACT.save = () => { autosave(true); };
ACT.ward = () => { if (G.p.wards < WARD.max && spend(WARD.price)) { G.p.wards++; note('Transit ward racked. It will fire on its own if a link fails.'); } UI.render(); };
