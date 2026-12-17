'use strict';
// GUI: docked: the outfitter.
TAB.outfit = (l, st) => {
  const p = G.p, h = HULL[p.hull], pw = powerInfo();
  const up = Object.entries(UPG).map(([k, u]) => { const lv = p.lv[k], pr = upgPrice(k, lv); return `<li><b>${u.name}</b> <span class="pips">${'●'.repeat(lv)}${'○'.repeat(5 - lv)}</span><small>${u.desc}</small>${lv < 5 ? btn('upg', k, `Mk ${lv + 1}: ${fmt(pr)} cr`, p.credits < pr) : '<em>Maxed</em>'}</li>`; }).join('');
  const slots = Array.from({ length: h.ws }, (_, i) => p.weapons[i] ? `<li><b>${WEAPONS[p.weapons[i]].name}</b>${btn('unw', i, `Remove (+${fmt(WEAPONS[p.weapons[i]].price / 2)})`)}</li>` : '<li class="muted">Empty hardpoint</li>').join('');
  const wl = Object.entries(WEAPONS).map(([k, w]) => `<li><b>${w.name}</b><small>${w.dmg} dmg · ${(1 / w.rate).toFixed(1)}/s · range ${w.range}${w.homing ? ' · homing' : ''}${w.mine > 2 ? ' · mining' : ''}${w.sm > 1.5 ? ' · shield-breaker' : ''}${w.am > 1.3 ? ' · armor-piercing' : ''} · ${w.energy} power/shot</small>${btn('buyw', k, `${fmt(w.price)} cr`, p.weapons.length >= h.ws || p.credits < w.price)}</li>`).join('');
  const fac = Object.entries(FAC).filter(([k, f]) => !f.cap || h.cap).map(([k, f]) => f.stack ? `<li data-fac="${k}"><b>${f.name}</b>${p.mods.includes(k) ? ` <i class="t ex">${p.mods.filter(x => x === k).length} installed</i>` : ''}<small>${f.desc}</small>${btn('buyf', k, `${fmt(f.price)} cr`, p.mods.length >= freeBays(p) || p.credits < f.price)}${p.mods.includes(k) ? btn('unf', k, `Remove one (+${fmt(f.price / 2)})`) : ''}${f.people && folk(p).some(x => x.k === k && !x.sp) ? btn('recruit', k, k === 'habitat' ? 'Invite residents' : 'Recruit marines') : ''}</li>` : p.mods.includes(k) ? `<li><b>${f.name}</b> <i class="t ex">installed</i><small>${f.desc}</small>${btn('unf', k, `Remove (+${fmt(f.price / 2)})`)}</li>` : `<li><b>${f.name}</b><small>${f.desc}</small>${btn('buyf', k, `${fmt(f.price)} cr`, p.mods.length >= freeBays(p) || p.credits < f.price)}</li>`).join('');
  const podP = 900 * (p.pods + 1), qP = 1200 * (p.quarters + 1);
  return `<div class="pw"><b>Power</b> output ${pw.out.toFixed(1)} · draw ${pw.draw.toFixed(1)} · <span class="${pw.eff < 1 ? 'bad' : 'good'}">${Math.round(pw.eff * 100)}% efficiency</span><small>Below 100%, shields and weapon capacitors recharge slower. Charging shields also spends ${shieldPower()} power for each point, from the same store as the guns and the afterburner. Upgrade the reactor to feed more systems.</small></div>
  <div class="cols"><div><h3>Systems</h3><ul class="shop">${up}
    <li><b>Cargo pods</b> <span class="pips">${p.pods}/8</span><small>+10 cargo each</small>${p.pods < 8 ? btn('pod', '', `${fmt(podP)} cr`, p.credits < podP) : '<em>Maxed</em>'}</li>
    <li><b>Crew quarters</b> <span class="pips">${p.quarters}/5</span><small>+2 berths each</small>${p.quarters < 5 ? btn('quart', '', `${fmt(qP)} cr`, p.credits < qP) : '<em>Maxed</em>'}</li></ul>
    <h3>Engines</h3><ul class="shop">${engineShop(p, h)}</ul>
    <h3>HUDs</h3><ul class="shop">${hudShop(p)}</ul>
    <h3>Hardpoints (${p.weapons.length}/${h.ws})</h3><ul class="shop">${slots}</ul>
    ${missileShop(p, h)}</div>
  <div><h3>Weapons</h3><ul class="shop">${wl}</ul><h3>Facilities (${p.mods.length + thrustBays(p)}/${h.bays} bays${thrustBays(p) ? `, ${thrustBays(p)} for engines` : ''})</h3><ul class="shop">${fac}</ul></div></div>`;
};
// Heads-up displays: console fittings, no bay.
const hudShop = p => Object.entries(HUDS).map(([k, u]) => `<li data-hud="${k}"><b>${u.name}</b>${hasHud(k, p) ? ' <i class="t ex">fitted</i>' : ''}<small>${u.desc} Fitted on the console: no bay. ${u.key} turns it on and off.</small>${hasHud(k, p) ? btn('unhud', k, `Remove (+${fmt(u.price / 2)})`) : btn('buyhud', k, `${fmt(u.price)} cr`, p.credits < u.price)}</li>`).join('');
ACT.buyhud = k => { const p = G.p; if (!hasHud(k, p) && spend(HUDS[k].price)) p.huds = (p.huds || []).concat(k); UI.render(); };
ACT.unhud = k => { const p = G.p; if (hasHud(k, p)) { p.huds = p.huds.filter(x => x !== k); p.credits += HUDS[k].price / 2; } UI.render(); };
ACT.upg = k => { if (G.p.lv[k] < 5 && spend(upgPrice(k, G.p.lv[k]))) { G.p.lv[k]++; syncP(); P.shield = P.st.maxShield; if (k === 'armor') P.armor = P.st.maxArmor; } UI.render(); };
ACT.pod = () => { if (spend(900 * (G.p.pods + 1))) G.p.pods++; syncP(); UI.render(); };
ACT.quart = () => { if (spend(1200 * (G.p.quarters + 1))) G.p.quarters++; syncP(); UI.render(); };
ACT.buyw = k => { if (G.p.weapons.length < HULL[G.p.hull].ws && spend(WEAPONS[k].price)) G.p.weapons.push(k); UI.render(); };
ACT.unw = i => { const w = G.p.weapons.splice(+i, 1)[0]; if (w) G.p.credits += WEAPONS[w].price / 2; UI.render(); };
ACT.buyf = k => {
  const p = G.p, f = FAC[k];
  if (f.cap && !isCapital(p.hull)) return;
  if (p.mods.length < freeBays() && (!p.mods.includes(k) || f.stack) && spend(f.price)) {
    p.mods.push(k);
    if (f.people) { folk(p).filter(x => x.k === k && !x.sp).pop().sp = UI.loc.sp; note(movedIn(k, UI.loc.sp)); }
    if (f.drones) p.drones = dronesAboard(p) + f.drones;
  }
  syncP(); UI.render();
};
// Fills empty habitats or barracks with people from this port.
ACT.recruit = k => { const n = folk().filter(x => x.k === k && !x.sp); for (const x of n) x.sp = UI.loc.sp; if (n.length) note(movedIn(k, UI.loc.sp, n.length)); UI.render(); };
ACT.buythr = k => { const p = G.p, h = HULL[p.hull]; if (!h[THRUST[k].mount] || p[k] || (h.cap && p.mods.length >= freeBays(p))) return; if (spend(thrustPrice(k, h))) p[k] = true; syncP(); UI.render(); };
ACT.unthr = k => { const p = G.p, h = HULL[p.hull]; if (!p[k] || h.stock) return; p[k] = false; p.credits += thrustPrice(k, h) / 2; syncP(); UI.render(); };
ACT.unf = k => { const i = G.p.mods.indexOf(k); if (i >= 0) { G.p.mods.splice(i, 1); G.p.credits += FAC[k].price / 2; folk(); } syncP(); UI.render(); };
