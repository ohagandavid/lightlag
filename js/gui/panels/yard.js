'use strict';
// GUI: docked: the shipyard.
TAB.yard = (l, st) => {
  const list = hullsForSale(l).filter(h => h.id !== G.p.hull);
  const trade = tradeIn();
  return `${riderShop()}<p class="hint">Your ${HULL[G.p.hull].name} is worth ${fmt(trade)} cr in trade (hull plus fittings that don't transfer). Upgrade levels, weapons, and facilities move to the new hull if they fit.</p>
  <div class="ships">${[...new Set(list)].map(h => `<article><canvas class="shipc" data-hull="${h.id}" width="120" height="80"></canvas><div><h3>${encLnk(ENC.ref.hull(h.id), h.name)}</h3><p class="corp">${encLnk(ENC.ref.builder(h.corp), CORPS[h.corp].name)}: ${esc(CORPS[h.corp].blurb)}</p><p>${esc(h.desc)}</p>
    <ul class="stats"><li class="hcls">${HCLASS[hullClass(h)]} class</li><li>Hull ${h.armor}</li><li>Shields ${h.shield}</li><li>Cargo ${h.cargo}</li><li>Berths ${h.crew} (min ${h.minCrew})</li><li>Hardpoints ${h.ws}</li><li>Facility bays ${h.bays}</li><li>Thrust ${h.acc}</li>${engineStats(h)}${missileStatsLi(h)}<li>Top speed ${h.vmax}</li><li>Env rating ${h.env}</li></ul>
    <p class="n">${fmt(h.price)} cr · after trade-in ${fmt(Math.max(0, h.price - trade))} cr</p>${btn('buyship', h.id, 'Buy', G.p.credits < h.price - trade)}</div></article>`).join('') || '<p class="muted">No hulls on offer here.</p>'}</div>${capitalYard(l, trade)}`;
};
// Capital ships are built only at an empire capital's yards; gates and escort craft are sold
// wherever there is a shipyard, to captains of ships that can carry them.
function capitalYard(l, trade) {
  const p = G.p, here = HULL[p.hull], out = [];
  if (capitalsForSale(l).length) out.push(`<h3>Capital ships</h3><p class="hint">Too big for small gates: they cross open space by hyperdrive, at hyperlight (${HYPERLIGHT} days a light-year), or squeeze through medium and large gates.</p><div class="ships capships">${capitalsForSale(l).filter(h => h.id !== p.hull).map(h => `<article><canvas class="shipc" data-hull="${h.id}" width="120" height="80"></canvas><div><h3>${encLnk(ENC.ref.hull(h.id), h.name)}</h3><p class="corp">${encLnk(ENC.ref.builder(h.corp), CORPS[h.corp].name)}: ${esc(CORPS[h.corp].blurb)}</p><p>${esc(h.desc)}</p>
    <ul class="stats"><li class="hcls">${HCLASS[hullClass(h)]} class</li><li>Mass ${fmt(h.mass)} kt</li><li>Hull ${h.armor}</li><li>Shields ${h.shield}</li><li>Cargo ${h.cargo}</li><li>Berths ${h.crew}</li><li>Hardpoints ${h.ws}</li><li>Power plant +${h.power}</li>${engineStats(h)}${missileStatsLi(h)}<li>Hyperdrive</li><li>Hangar: ${h.hangar[1]} ${h.hangar[0] === 'light' ? 'light' : h.hangar[0] === 'medium' ? 'light or medium' : 'any size of'} craft</li><li>${h.works.map(w => WORKS[w].name).join(', ')}</li><li>${h.gates ? `Gate cradle: ${h.gates === 1 ? 'one small gate' : 'two small gates or half of a medium gate'}` : 'No gate cradle'}</li></ul>
    <p class="n">${fmt(h.price)} cr · after trade-in ${fmt(Math.max(0, h.price - trade))} cr</p>${btn('buyship', h.id, 'Buy', p.credits < h.price - trade)}</div></article>`).join('')}</div>`);
  if (here.gates) {
    const used = gateUnits(p.gatekits);
    out.push(`<h3>Gates (cradle ${used}/${here.gates})</h3><p class="hint">A gate bought here stays tied to ${encLnk(ENC.ref.system(l.sys))}: wherever you set it down, it opens a link back here.</p><ul class="shop">${Object.entries(GATEKIT).map(([k, K]) => `<li><b>${encLnk(ENC.ref.gatekit(k), K.name)}</b><small>${esc(K.desc)}</small>${btn('buygate', k, `${fmt(K.price)} cr`, used + K.units > here.gates || p.credits < K.price)}</li>`).join('')}</ul>`);
  }
  if (here.hangar) { const short = here.hangar[1] - (p.craft || 0), C = CRAFT[here.hangar[0]], pr = HULL[C.hull].price; out.push(`<h3>Hangar (${p.craft || 0}/${here.hangar[1]} ${C.name.toLowerCase()}s)</h3><ul class="shop"><li><b>${C.name}</b><small>Launches against raiders and flies with you. Lost if it isn't back aboard when you jump.</small>${btn('buycraft', '', `${fmt(pr)} cr`, short <= 0 || p.credits < pr)}</li></ul>`); }
  return out.join('');
}
// Who lives aboard a capital ship, and what they pay or are paid.
function aboardPanel(p) {
  const rows = residents(p).map(r => { const x = rentOf(r.sp); return `<li data-folk="${r.k}"><b>${r.k === 'city' ? 'City' : 'Habitat'}: ${fmt(r.n)} ${esc(peopleAdj(r.sp))} residents</b><small>${x ? `Rent ${fmt(r.n / 1000 * x)} cr a day (${x} per thousand, ${esc(peopleAdj(r.sp))} custom).` : `${esc(peopleAdj(r.sp))} residents charge no rent: theirs is a post-scarcity civilisation.`}</small></li>`; })
    .concat(folk(p).filter(f => f.k === 'habitat' && !f.sp).map(() => '<li data-folk="habitat" class="muted"><b>Habitat: empty</b><small>Invite residents at an outfitter.</small></li>'))
    .concat(folk(p).filter(f => f.k === 'barracks').map(f => f.sp ? `<li data-folk="barracks"><b>Barracks: ${FAC.barracks.people} ${esc(peopleAdj(f.sp))} marines</b><small>${rentOf(f.sp) ? `Pay ${FAC.barracks.people * MARINE_PAY} cr a day.` : 'Post-scarcity volunteers: they serve for free.'} They hold the bridge against a mutiny.</small></li>` : '<li data-folk="barracks" class="muted"><b>Barracks: empty</b><small>Recruit marines at an outfitter.</small></li>'));
  if (droneCap(p)) rows.push(`<li data-folk="drones"><b>Drones: ${dronesAboard(p)} of ${droneCap(p)}</b><small>Piloted from aboard: they land where the crew can't, dive into gas giants and ice giants, and carry cargo into habitats too harsh for them.</small></li>`);
  if (!rows.length) return '';
  return `<h3>Aboard</h3><ul class="shop aboard">${rows.join('')}</ul><p class="hint">Rent collected: ${fmt(p.rentPaid || 0)} cr${p.marinePaid ? ` · marines paid: ${fmt(p.marinePaid)} cr` : ''}.</p>`;
}
function capitalPanel(p, h) {
  const kits = p.gatekits || [], half = SYS(G.sys).locs.find(l => l.type === 'gatehalf');
  return `<h3>Capital works</h3><ul class="shop">${h.works.map(w => `<li><b>${WORKS[w].name}</b><small>${WORKS[w].desc}</small></li>`).join('')}</ul>
    ${aboardPanel(p)}
    <h3>Hangar</h3><p>${p.craft || 0} of ${h.hangar[1]} ${CRAFT[h.hangar[0]].name.toLowerCase()}s aboard.</p>
    <h3>Hyperdrive</h3><p>${G.hyper ? `Target: ${encLnk(ENC.ref.system(G.hyper))}, ${plural(hyperDays(G.sys, G.hyper), 'day')}. Press [J] away from the gates.` : 'Open the gate map [M], choose a system and select “Set hyperdrive target”.'}</p>
    ${h.gates ? `<h3>Gate cradle (${gateUnits(kits)}/${h.gates})</h3>${kits.length ? `<ul class="shop">${kits.map((k, i) => `<li><b>${encLnk(ENC.ref.gatekit(k.kit), GATEKIT[k.kit].name)}</b><small>Tied to ${encLnk(ENC.ref.system(k.from))}</small>${GATEKIT[k.kit].ring === 1 ? btn('setgate', i, 'Set it down here', G.mode !== 'fly' || k.from === G.sys) : `<em>${half ? 'Fly up to the unfinished gate and press [F]' : 'Needs a waiting half'}</em>`}</li>`).join('')}</ul>` : '<p class="muted">Empty.</p>'}` : ''}`;
}
ACT.setgate = i => { const e = setDownGate(+i, null); if (e) UI.toast(e); UI.close(); };
ACT.buygate = k => { PORT.buyGate(k); UI.render(); };
ACT.buycraft = () => { if (PORT.buyCraft()) UI.render(); };
function riderShop() {
  const h = HULL[G.p.hull], pr = riderPrice();
  return `<h3>Insurance</h3><ul class="shop"><li><b>${encLnk(ENC.ref.rider(), RIDER.name)}</b><small>Halvorsen Mutual's basic policy excludes mutiny. The rider covers your ${h.name} if its crew take it, for the usual deductible. It covers this hull only.</small>${riderOn() ? '<em>Covered</em>' : btn('rider', '', `${fmt(pr)} cr`, G.p.credits < pr)}</li></ul>`;
}
ACT.rider = () => { if (PORT.buyRider()) UI.render(); };
ACT.buyship = id => { if (PORT.buyShip(id)) UI.render(); };
// Strafe and forward engine mounts, as the shipyard and outfitter describe them.
const pctOf = v => `${Math.round(v * 100)}%`;
const engineStats = h => `<li class="eng">Strafe engines ${h.strafe ? pctOf(h.strafe) : 'none'} · forward engine ${h.fwd ? pctOf(h.fwd) : 'none'}${h.stock ? ' · fitted' : ''}</li>`;
function engineShop(p, h) {
  return Object.entries(THRUST).map(([k, T]) => {
    const m = h[T.mount], pr = m ? thrustPrice(k, h) : 0, bay = h.cap ? ' Takes a facility bay; no power draw.' : ' Draws on the reactor.';
    if (!m) return `<li class="muted" data-thrust="${k}"><b>${encLnk(ENC.ref.engine(k), T.name)}</b><small>No mount on this hull${k === 'side' ? ': it leans on the angled output of its main drive' : ''}.</small></li>`;
    if (p[k]) return `<li data-thrust="${k}"><b>${encLnk(ENC.ref.engine(k), T.name)}</b> <i class="t ex">fitted</i><small>${pctOf(m)} of the main drive. ${T.desc}</small>${h.stock ? '' : btn('unthr', k, `Remove (+${fmt(pr / 2)})`)}</li>`;
    return `<li data-thrust="${k}"><b>${encLnk(ENC.ref.engine(k), T.name)}</b><small>${pctOf(m)} of the main drive. ${T.desc}${bay}</small>${btn('buythr', k, `${fmt(pr)} cr`, p.credits < pr || (h.cap && p.mods.length >= freeBays(p)))}</li>`;
  }).join('');
}
const missileStatsLi = h => { const L = launcher(h); return `<li class="mis">Missiles: ${L.tubes} ${MSIZE[L.size].name.toLowerCase()} tube${L.tubes > 1 ? 's' : ''}, ${L.mag} carried</li>`; };
function missileShop(p, h) {
  const L = launcher(h), n = magCount(p), S = MSIZE[L.size];
  const rows = MKINDS.map(k => {
    const { wh, guided } = kindOf(k), W = WARHEAD[wh], name = `${W.name} ${guided ? 'guided' : 'unguided'}`;
    if (!fitsWarhead(wh, L.size)) return `<li class="muted" data-mis="${k}"><b>${name}</b><small>Needs ${aan(WARHEAD[wh].min)} launcher${wh === 'anti' ? '' : ' or bigger'}: yours is too small.</small></li>`;
    const st = missileStats(L.size, wh), pr = missilePrice(k, L.size), room = L.mag - n, five = Math.min(5, room);
    return `<li data-mis="${k}"><b>${name}</b>${p.mag[k] ? ` <i class="t ex">${p.mag[k]} aboard</i>` : ''}<small>${fmt(st.dmg)} dmg${st.blast ? ` · ${st.blast} m blast, arms ${ARM_DIST} m out` : ''} · ${guided ? `${MANOEUVRES} manoeuvres` : 'flies straight'} · ${fmt(pr)} cr each</small>${btn('buymis', `${k}:1`, `Buy 1`, room < 1 || p.credits < pr)}${five > 1 ? btn('buymis', `${k}:${five}`, `Buy ${five}: ${fmt(pr * five)} cr`, p.credits < pr * five) : ''}</li>`;
  }).join('');
  return `<h3>Missiles (${n}/${L.mag})</h3><p class="hint">Your launcher fires ${S.name.toLowerCase()} missiles from ${L.tubes} tube${L.tubes > 1 ? 's' : ''}: [X] fires a salvo, [B] picks the kind. They take ${S.hits} hit${S.hits > 1 ? 's' : ''} to shoot down.</p><ul class="shop">${rows}</ul>`;
}
ACT.buymis = v => { const [k, q] = v.split(':'); PORT.buyMissiles(k, +q); UI.render(); };
