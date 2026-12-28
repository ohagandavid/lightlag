'use strict';
// GUI: docked: services.
TAB.services = (l, st) => {
  const dmg = Math.max(0, st.maxArmor - P.armor), rc = repairCost(), data = G.p.data || 0, dmul = l.econ === 'research' ? 1.3 : 1;
  return `<ul class="shop">
    <li><b>Hull repair</b><small>${Math.round(P.armor)}/${Math.round(st.maxArmor)} integrity. Shields and power recharge free while docked.</small>${btn('repair', '', dmg > 0 ? `Repair: ${fmt(rc)} cr` : 'Hull intact', dmg <= 0 || G.p.credits < 1)}</li>
    <li><b>Cartography office</b><small>Sell exploration, survey, and anomaly data.${dmul > 1 ? ' Research stations pay 30% more.' : ''}</small>${btn('selldata', '', data ? `Sell for ${fmt(data * dmul)} cr` : 'No data to sell', !data)}</li>
    ${['hightech', 'research'].includes(l.econ) ? `<li><b>${encLnk(ENC.ref.ward(), WARD.name)}</b> <span class="pips">${G.p.wards}/${WARD.max}</span><small>${esc(WARD.desc)}</small>${btn('ward', '', G.p.wards >= WARD.max ? 'Rack full' : `Buy: ${fmt(WARD.price)} cr`, G.p.wards >= WARD.max || G.p.credits < WARD.price)}</li>` : ''}
    <li><b>Rest</b><small>Shore leave lifts morale. Time passes and news keeps arriving at lightlag speed.</small>${btn('rest', '1', 'Rest 1 day (+4 morale)')}${btn('rest', '5', 'Rest 5 days (+12 morale)')}</li>
    <li><b>Save</b><small>The game also saves automatically when you dock, undock, and jump.</small>${btn('save', '', 'Save now')}</li></ul>`;
};
ACT.repair = () => { PORT.repair(); UI.render(); };
ACT.selldata = () => { PORT.sellData(); UI.render(); };
ACT.rest = n => { PORT.rest(+n); UI.render(); };
ACT.save = () => { autosave(true); };
ACT.ward = () => { PORT.buyWard(); UI.render(); };
