'use strict';
// GUI: docked: the outfitter.
TAB.outfit = (l, st) => {
  const p = G.p, h = HULL[p.hull], pw = powerInfo();
  const up = Object.entries(UPG).map(([k, u]) => { const lv = p.lv[k], pr = upgPrice(k, lv); return `<li><b>${encLnk(ENC.ref.upgrade(k), u.name)}</b> <span class="pips">${'●'.repeat(lv)}${'○'.repeat(5 - lv)}</span><small>${u.desc}</small>${lv < 5 ? btn('upg', k, `Mk ${lv + 1}: ${fmt(pr)} cr`, p.credits < pr) : '<em>Maxed</em>'}</li>`; }).join('');
  const slots = Array.from({ length: h.ws }, (_, i) => p.weapons[i] ? `<li><b>${encLnk(ENC.ref.weapon(p.weapons[i]), WEAPONS[p.weapons[i]].name)}</b>${btn('unw', i, `Remove (+${fmt(WEAPONS[p.weapons[i]].price / 2)})`)}</li>` : '<li class="muted">Empty hardpoint</li>').join('');
  const wl = Object.entries(WEAPONS).map(([k, w]) => `<li><b>${encLnk(ENC.ref.weapon(k), w.name)}</b><small>${w.dmg} dmg · ${(1 / w.rate).toFixed(1)}/s · range ${w.range}${w.homing ? ' · homing' : ''}${w.mine > 2 ? ' · mining' : ''}${w.sm > 1.5 ? ' · shield-breaker' : ''}${w.am > 1.3 ? ' · armor-piercing' : ''} · ${w.energy} power/shot</small>${btn('buyw', k, `${fmt(w.price)} cr`, p.weapons.length >= h.ws || p.credits < w.price)}</li>`).join('');
  const fac = Object.entries(FAC).filter(([k, f]) => !f.cap || h.cap).map(([k, f]) => f.stack ? `<li data-fac="${k}"><b>${encLnk(ENC.ref.facility(k), f.name)}</b>${p.mods.includes(k) ? ` <i class="t ex">${p.mods.filter(x => x === k).length} installed</i>` : ''}<small>${f.desc}</small>${btn('buyf', k, `${fmt(f.price)} cr`, p.mods.length >= freeBays(p) || p.credits < f.price)}${p.mods.includes(k) ? btn('unf', k, `Remove one (+${fmt(f.price / 2)})`) : ''}${f.people && folk(p).some(x => x.k === k && !x.sp) ? btn('recruit', k, k === 'habitat' ? 'Invite residents' : 'Recruit marines') : ''}</li>` : p.mods.includes(k) ? `<li><b>${encLnk(ENC.ref.facility(k), f.name)}</b> <i class="t ex">installed</i><small>${f.desc}</small>${btn('unf', k, `Remove (+${fmt(f.price / 2)})`)}</li>` : `<li><b>${encLnk(ENC.ref.facility(k), f.name)}</b><small>${f.desc}</small>${btn('buyf', k, `${fmt(f.price)} cr`, p.mods.length >= freeBays(p) || p.credits < f.price)}</li>`).join('');
  const podP = podPrice(), qP = quartersPrice(), sale = podRemoval(), rack = ROOM.cryo;
  return `<div class="pw"><b>Power</b> output ${pw.out.toFixed(1)} · draw ${pw.draw.toFixed(1)} · <span class="${pw.eff < 1 ? 'bad' : 'good'}">${Math.round(pw.eff * 100)}% efficiency</span><small>Below 100%, shields and weapon capacitors recharge slower. Charging shields also spends ${shieldPower()} power for each point, from the same store as the guns and the afterburner. Upgrade the reactor to feed more systems.</small></div>
  <div class="cols"><div><h3>Systems</h3><ul class="shop">${up}
    <li><b>${encLnk(ENC.ref.room('pod'), ROOM.pod.name)}</b> <span class="pips">${p.pods}/${ROOM.pod.max}</span><small>${ROOM.pod.desc}</small>${p.pods < ROOM.pod.max ? btn('pod', '', `${fmt(podP)} cr`, p.credits < podP) : '<em>Maxed</em>'}</li>
    ${p.pods ? `<li><small>${!sale ? 'Unload cargo before removing a pod.' : sale.racks ? `Also sells ${plural(sale.racks, 'cryobed module')}.` : ''}</small>${btn('unpod', '', sale ? `Remove pod (+${fmt(sale.refund)})` : 'Remove pod', !sale)}</li>` : ''}
    <li><b>${encLnk(ENC.ref.room('cryo'), rack.name)}</b> <span class="pips">${p.cryo}/${cryoLimit()}</span><small>${rack.desc}</small>${btn('cryo', '', `${fmt(rack.base)} cr`, p.cryo >= cryoLimit() || p.credits < rack.base)}${p.cryo ? btn('uncryo', '', `Remove (+${fmt(rack.base / 2)})`) : ''}</li>
    <li><b>${encLnk(ENC.ref.room('quarters'), ROOM.quarters.name)}</b> <span class="pips">${p.quarters}/${ROOM.quarters.max}</span><small>${ROOM.quarters.desc}</small>${p.quarters < ROOM.quarters.max ? btn('quart', '', `${fmt(qP)} cr`, p.credits < qP) : '<em>Maxed</em>'}</li></ul>
    <h3>Engines</h3><ul class="shop">${engineShop(p, h)}</ul>
    <h3>HUDs</h3><ul class="shop">${hudShop(p)}</ul>
    <h3>Hardpoints (${p.weapons.length}/${h.ws})</h3><ul class="shop">${slots}</ul>
    ${missileShop(p, h)}</div>
  <div><h3>Weapons</h3><ul class="shop">${wl}</ul><h3>Facilities (${p.mods.length + thrustBays(p)}/${h.bays} bays${thrustBays(p) ? `, ${thrustBays(p)} for engines` : ''})</h3><ul class="shop">${fac}</ul></div></div>`;
};
// Heads-up displays: console fittings, no bay.
const hudShop = p => Object.entries(HUDS).map(([k, u]) => `<li data-hud="${k}"><b>${encLnk(ENC.ref.hud(k), u.name)}</b>${hasHud(k, p) ? ' <i class="t ex">fitted</i>' : ''}<small>${u.desc} Fitted on the console: no bay. [${u.key}] turns it on and off.</small>${hasHud(k, p) ? btn('unhud', k, `Remove (+${fmt(u.price / 2)})`) : btn('buyhud', k, `${fmt(u.price)} cr`, p.credits < u.price)}</li>`).join('');
ACT.buyhud = k => { PORT.buyHud(k); UI.render(); };
ACT.unhud = k => { PORT.sellHud(k); UI.render(); };
ACT.upg = k => { PORT.upgrade(k); UI.render(); };
ACT.pod = () => { PORT.addPod(); UI.render(); };
ACT.unpod = () => { PORT.removePod(); UI.render(); };
ACT.cryo = () => { PORT.addCryo(); UI.render(); };
ACT.uncryo = () => { PORT.removeCryo(); UI.render(); };
ACT.quart = () => { PORT.addQuarters(); UI.render(); };
ACT.buyw = k => { PORT.buyWeapon(k); UI.render(); };
ACT.unw = i => { PORT.sellWeapon(+i); UI.render(); };
ACT.buyf = k => { PORT.buyFacility(k); UI.render(); };
ACT.recruit = k => { PORT.recruit(k); UI.render(); };
ACT.buythr = k => { PORT.buyEngine(k); UI.render(); };
ACT.unthr = k => { PORT.sellEngine(k); UI.render(); };
ACT.unf = k => { PORT.sellFacility(k); UI.render(); };
