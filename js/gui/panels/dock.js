'use strict';
// GUI: docked: the tabs, and the overview.
const TABN = { overview: 'Overview', market: 'Market', cantina: 'Cantina', jobs: 'Contracts', yard: 'Shipyard', outfit: 'Outfitter', services: 'Services' };
// Coming alongside something is the game's business (port/arrive.js); the GUI shows what came of it.
UI.dock = l => arrive(l);
listen('docked', () => { UI.tab = 'overview'; UI.render(); });
listen('landed', l => UI.land(l));
listen('boarded', (l, found) => UI.derelict(l, found));
listen('away', () => { if (UI.open) UI.close(); });
UI.render = function () {
  if (G.mode !== 'dock' || !PORT.loc) return;
  const l = PORT.loc, st = pstats();
  const tabs = PORT.tether ? ['overview', 'market'] : ['overview', 'market', 'cantina', 'jobs'].concat(l.yard ? ['yard'] : [], l.outfit ? ['outfit'] : [], ['services']);
  if (!tabs.includes(UI.tab)) UI.tab = 'overview';
  UI.show(`<div class="dock" style="--sp:${orgColor(l.owner)}">
    <header class="dh"><div><h2>${encLnk(ENC.ref.settlement(l.id), l.sname)}</h2><p>${encLnk(ENC.ref.kind(l.stype), locType(l))} · ${encLnk(ENC.ref.org(l.owner), orgName(l.owner))} · ${encLnk(ENC.ref.system(l.sys))} system</p></div>
      <div class="cr"><b>${fmt(G.p.credits)} cr</b><span>Cargo ${cargoUsed()}/${st.cargo} · Crew ${crewCount()}/${st.berths} · Morale ${Math.round(G.p.morale)}</span></div></header>
    <nav class="tabs">${tabs.map((t, i) => `<button data-a="tab" data-v="${t}" class="${t === UI.tab ? 'on' : ''}">${TABN[t]}<small>[${i + 1}]</small></button>`).join('')}</nav>
    ${PORT.notes.length ? `<div class="notes">${PORT.notes.slice(-4).map(n => `<p>${encTxt(n)}</p>`).join('')}</div>` : ''}
    <section class="body">${TAB[UI.tab](l, st)}</section>
    <footer><span class="day">Day ${G.day.toFixed(1)}</span><span class="fbtns">${btn('dockmap', '', 'Gate map [M]')}${btn('undock', '', 'Undock [Esc]', false, 'big')}</span></footer></div>`, 'dock', UI.tab);
};
ACT.tab = v => { UI.tab = v; UI.render(); };
ACT.undock = () => { UI.close(); PORT.castOff(); };
ACT.dockmap = () => UI.mapOpen();
const TAB = {};
TAB.overview = (l, st) => {
  const s = SYS(l.sys), o = ORG(l.owner), who = whoLives(l);
  const flavour = {
    city: 'Domes and towers spread across the surface; shuttles come and go from the orbital tether.',
    colony: 'Pressurised warrens dug into the moon\'s crust, lit like a necklace across the dark side.',
    station: 'A spinning wheel of docks, markets, and corridors that smell of recycled air.',
    oneill: 'Inside the cylinder, the land curves up to become the sky. Rivers. Farms. Weather. A city on the far side, overhead.',
    carrier: 'A ship the size of a town, still under way. You dock on the run.',
    outpost: 'Prefab domes bolted onto a hollowed rock. Everyone here is either mining or drinking.',
    concourse: 'A shirt-sleeve visitor ring built for oxygen-breathers, with viewports looking into the native habitat.',
    reef: 'Living gas-bladders lashed into a reef, drifting through storm decks at forty atmospheres.',
    rimehold: 'Halls cut deep in the ice of a world with no sun, lit only by starlight and the slow heat of its core.',
    elderhold: 'Warm, dim halls turned toward a small white sun, older than most stars in the sky. Nothing here is hurried.'
  }[l.stype] || '';
  const items = [['Population', fmt(l.pop)], ['Peoples', residentsHTML(who, l.pops || s.peoples)], ['Built by', builtByHTML(l.sp)], ['Run by', `<span style="color:${o.color}">${encLnk(ENC.ref.org(l.owner), o.name)}</span><small>${ORGKIND[o.kind]} · ${alignName(o)}${o.ally ? ` · member of the ${encLnk(ENC.ref.org(o.ally), orgName(o.ally))}` : ''}</small>`], ['Economy', encLnk(ENC.ref.econ(l.econ), ECON[l.econ].name)], ['Exports', ECON[l.econ].prod.map(g => encLnk(ENC.ref.good(g), GOOD[g].name)).join(', ')], ['Imports', ECON[l.econ].cons.map(g => encLnk(ENC.ref.good(g), GOOD[g].name)).join(', ')], ['Interior', interiorHTML(l)], ['Your standing', repLabel(rep(l.owner))]];
  const evs = G.events.filter(e => e.sys === l.sys && evtActive(e) && knows(e, l.sys));
  const rivals = s.govs.filter(g => g !== l.owner);
  return `<div class="ov"><div><p class="lead">${esc(flavour)}</p>${whoLivesHTML(who)}
    ${rivals.length ? `<p class="hint">This system is split between ${s.govs.length} governments: ${s.govs.map(g => encLnk(ENC.ref.org(g), orgName(g))).join(', ')}. Newer civilisations rarely agree on one.</p>` : ''}
    ${evs.length ? `<h3>Local situation</h3>${evs.map(e => `<p class="ev">${encTxt(e.text, ENC.aboutNews(e))}</p>`).join('')}` : ''}${l.cold ? coldCompany(l) : ''}</div>
    <dl>${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
};
function coldCompany(l) {
  const sp = SP[l.sp], who = encLnk(ENC.ref.species(l.sp), sp.name), hull = encLnk(ENC.ref.hull(G.p.hull), HULL[G.p.hull].name);
  if (G.met[l.id]) return `<h3>Cold company</h3><p class="tip">You hosted the envoys of the ${who} here on day ${G.met[l.id].toFixed(1)}. They remember you.</p>`;
  if (!roomy(G.p.hull)) return `<h3>Cold company</h3><p class="hint">The ${who} decline to meet you: your ${hull} is too small to host them. Only a large-class hull has a hold big enough to chill into a hall for their envoys.</p>`;
  return `<h3>Cold company</h3><p>The ${who} will send envoys aboard your ${hull}, if you chill a hold for them.</p>${btn('hostcold', l.id, 'Host them in a chilled hold')}`;
}
ACT.hostcold = id => { if (PORT.hostCold(id)) UI.render(); };
// The overview's "Who lives here": the count in words, then an entry for each people (rules are in js/system/residents.js).
function whoLivesHTML(who) {
  return `<h3>Who lives here</h3><p class="count">${esc(who.count)}</p>${who.rows.map(r => `<div class="res" style="--sp:${SP[r.sp].color}"><h4>${residentHeadHTML(r)}</h4><p>${esc(r.text)}</p></div>`).join('')}`;
}
// A people's entry is headed by its name, a link, and then what else the heading says.
const residentHeadHTML = r => { const t = peopleTitle(r.sp); return encLnk(ENC.ref.species(r.sp), t) + esc(r.head.slice(t.length)); };
const nameHTML = k => `<span style="color:${SP[k].color}">${encLnk(ENC.ref.species(k), peopleTitle(k))}</span>`;
const builtByHTML = k => nameHTML(k);
// Every people of a count with its share and how it came there; a port nobody has counted names its builders alone.
function peoplesHTML(pops) {
  return peoplesShown(pops || []).map(p => `<span class="pp"><span style="color:${SP[p.sp].color}">${p.shown} ${encLnk(ENC.ref.species(p.sp), SP[p.sp].name)}</span> <small>${ORIGIN[p.origin] || p.origin}</small></span>`).join('');
}
const residentsHTML = (who, pops) => who.counted ? peoplesHTML(pops) : nameHTML(who.builders);
// The Interior row: a line for each of the port's quarters (rules are in js/system/residents.js).
const interiorHTML = l => {
  const qs = quartersOf(l);
  return interiorLines(l).map((q, i) => `<span class="qt">${q.name ? encLnk(ENC.ref.species(qs[i].sp), SP[qs[i].sp].name) + esc(q.name.slice(SP[qs[i].sp].name.length)) + ': ' : ''}${esc(q.hazText)} · ${hz(q.hazard)}</span>`).join('');
};
