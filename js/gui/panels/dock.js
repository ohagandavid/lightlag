'use strict';
// GUI: docked: the tabs, and the overview.
const TABN = { overview: 'Overview', market: 'Market', cantina: 'Cantina', jobs: 'Jobs', yard: 'Shipyard', outfit: 'Outfitter', services: 'Services' };
UI.dock = function (l) {
  if (l.type === 'derelict') return UI.derelict(l);
  if (l.type === 'planet' && !l.settle) return UI.land(l);
  if (!l.dock) { msg(`${l.sname}: [ ]  No reply. The Quiet do not receive visitors.`, '#e4e4ea'); return; }
  if (rep(l.owner) < -30) { msg(`${l.sname}: Docking refused. ${cap(orgName(l.owner))} considers you hostile.`, '#ff9a7a'); return; }
  if (F.ents.some(e => hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < 900)) { msg('Docking clamps refuse to engage while you are under attack.', '#ff9a7a'); return; }
  const st = P.st;
  UI.tether = st.env < l.hazard && !dronesAboard();
  UI.drones = st.env < l.hazard && !UI.tether;
  G.mode = 'dock'; UI.loc = l; UI.tab = 'overview'; UI.notes = [];
  P.vx = P.vy = 0; F.auto = false;
  P.shield = st.maxShield; P.energy = st.energyMax; P.shOff = false; // the dock crew restart switched-off shields
  if (!UI.tether) G.p.lastDock = l.id;
  const n = learnNews(l.sys); if (n) UI.notes.push(`${n} news item${n > 1 ? 's' : ''} picked up from the local feeds.`);
  G.codex[l.owner] = 1; G.codex[l.sp] = 1;
  rememberPrices(l);
  // customs: lawful governments search holds; evil ones fine harder
  const o = ORG(l.owner);
  if (o.law === 'L' && G.p.cargo.narc && !UI.tether && R.chance(o.moral === 'E' ? 0.6 : 0.4)) {
    const q = G.p.cargo.narc, fine = (300 + q * 40) * (o.moral === 'E' ? 2 : 1); delete G.p.cargo.narc; G.p.credits = Math.max(0, G.p.credits - fine); addRep(l.owner, -5);
    UI.notes.push(`Customs found ${q} units of dreamspore. Confiscated, fined ${fmt(fine)} cr.`);
  }
  // contracts that end here
  for (const j of G.jobs.slice()) {
    if (['deliver', 'courier', 'passenger'].includes(j.type) && j.to === l.id) completeJob(j, `Contract complete at ${l.sname}.`);
    if (j.type === 'mining' && j.to === l.id && (G.p.cargo[j.good] || 0) >= j.qty) { G.p.cargo[j.good] -= j.qty; if (!G.p.cargo[j.good]) delete G.p.cargo[j.good]; completeJob(j, 'Mining contract delivered.'); }
  }
  // rumours for this visit
  UI.rumors = makeRumors(l, 2);
  if (l.cold) UI.notes.push(coldGreeting(l));
  if (l.stype === 'elderhold') UI.notes.push(`${l.sname}: "${R.pick(SP.vesper.greet)}"`);
  if (UI.drones) UI.notes.push(`Interior conditions here (${SP[l.sp].hazText}) would kill your crew, so they stay aboard: your drones go in for them, carrying the cargo and the talking.`);
  if (UI.tether) UI.notes.push(`Interior conditions here (${SP[l.sp].hazText}) exceed your environment tolerance (${st.env} of ${l.hazard} needed). You can only trade through a cargo tether, at worse prices.`);
  sfx('dock'); autosave();
  UI.render();
};
UI.render = function () {
  if (G.mode !== 'dock' || !UI.loc) return;
  const l = UI.loc, st = pstats();
  const tabs = UI.tether ? ['overview', 'market'] : ['overview', 'market', 'cantina', 'jobs'].concat(l.yard ? ['yard'] : [], l.outfit ? ['outfit'] : [], ['services']);
  if (!tabs.includes(UI.tab)) UI.tab = 'overview';
  UI.show(`<div class="dock" style="--sp:${orgColor(l.owner)}">
    <header class="dh"><div><h2>${esc(l.sname)}</h2><p>${locType(l)} · ${esc(orgName(l.owner))} · ${esc(SYS(l.sys).name)} system</p></div>
      <div class="cr"><b>${fmt(G.p.credits)} cr</b><span>Cargo ${cargoUsed()}/${st.cargo} · Crew ${crewCount()}/${st.berths} · Morale ${Math.round(G.p.morale)}</span></div></header>
    <nav class="tabs">${tabs.map((t, i) => `<button data-a="tab" data-v="${t}" class="${t === UI.tab ? 'on' : ''}">${TABN[t]}<small>${i + 1}</small></button>`).join('')}</nav>
    ${UI.notes.length ? `<div class="notes">${UI.notes.slice(-4).map(n => `<p>${esc(n)}</p>`).join('')}</div>` : ''}
    <section class="body">${TAB[UI.tab](l, st)}</section>
    <footer><span class="day">Day ${G.day.toFixed(1)}</span>${btn('undock', '', 'Undock (Esc)', false, 'big')}</footer></div>`, 'dock');
};
ACT.tab = v => { UI.tab = v; UI.render(); };
ACT.undock = () => {
  const l = UI.loc; UI.close(); G.mode = 'fly'; if (!l) return;
  const p = locPos(l, G.day), v = locVel(l, G.day), a = Math.atan2(p.y, p.x);
  P.x = p.x + Math.cos(a) * ((l.radius || 30) + 70); P.y = p.y + Math.sin(a) * ((l.radius || 30) + 70); P.vx = v.x + Math.cos(a) * 60; P.vy = v.y + Math.sin(a) * 60; P.a = a;
  UI.loc = null; autosave();
};
const TAB = {};
TAB.overview = (l, st) => {
  const s = SYS(l.sys), sp = SP[l.sp], o = ORG(l.owner);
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
  const items = [['Population', fmt(l.pop)], ['Peoples', peoplesHTML(l.pops || s.peoples)], ['Run by', `<span style="color:${o.color}">${esc(o.name)}</span><small>${ORGKIND[o.kind]} · ${alignName(o)}${o.ally ? ` · member of the ${esc(orgName(o.ally))}` : ''}</small>`], ['Economy', ECON[l.econ].name], ['Exports', ECON[l.econ].prod.map(g => GOOD[g].name).join(', ')], ['Imports', ECON[l.econ].cons.map(g => GOOD[g].name).join(', ')], ['Interior', `${esc(l.stype === 'concourse' ? 'Shirt-sleeve concourse' : sp.hazText)} · ${hz(l.hazard)}`], ['Your standing', repLabel(rep(l.owner))]];
  const evs = G.events.filter(e => e.sys === l.sys && evtActive(e) && knows(e, l.sys));
  const rivals = s.govs.filter(g => g !== l.owner);
  return `<div class="ov"><div><p class="lead">${esc(flavour)}</p><p>${esc(sp.desc)}</p>
    ${rivals.length ? `<p class="hint">This system is split between ${s.govs.length} governments: ${s.govs.map(g => esc(orgName(g))).join(', ')}. Newer civilisations rarely agree on one.</p>` : ''}
    ${evs.length ? `<h3>Local situation</h3>${evs.map(e => `<p class="ev">${esc(e.text)}</p>`).join('')}` : ''}${l.cold ? coldCompany(l) : ''}</div>
    <dl>${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
};
function coldCompany(l) {
  const sp = SP[l.sp], who = esc(sp.name);
  if (G.met[l.id]) return `<h3>Cold company</h3><p class="tip">You hosted the envoys of the ${who} here on day ${G.met[l.id].toFixed(1)}. They remember you.</p>`;
  if (!roomy(G.p.hull)) return `<h3>Cold company</h3><p class="hint">The ${who} decline to meet you: your ${HULL[G.p.hull].name} is too small to host them. Only a large-class hull has a hold big enough to chill into a hall for their envoys.</p>`;
  return `<h3>Cold company</h3><p>The ${who} will send envoys aboard your ${HULL[G.p.hull].name}, if you chill a hold for them.</p>${btn('hostcold', l.id, 'Host them in a chilled hold')}`;
}
ACT.hostcold = id => {
  const l = locById(id);
  if (!l || !l.cold || G.met[id] || !roomy(G.p.hull)) return;
  const pay = Math.round(COLD_PAY * (hasFac('lab') ? 1.5 : 1));
  G.met[id] = G.day; G.codex[l.sp] = 1; G.codex[l.owner] = 1;
  addRep(l.owner, COLD_REP); if (EMPIRES.includes(l.sp)) addRep(l.sp, Math.round(COLD_REP / 3));
  G.p.credits += pay; G.stats.earned += pay;
  note(`The ${SP[l.sp].name} envoys spend a long, slow evening in your chilled hold. They leave frost on everything and a sense that you were heard. First-contact data: +${fmt(pay)} cr.`);
  G.log.unshift({ d: G.day, text: `Hosted the ${SP[l.sp].name} envoys of ${l.sname} aboard.` }); sfx('cash'); UI.render();
};
function peoplesHTML(pops) {
  if (!pops || !pops.length) return 'Unknown';
  return pops.slice(0, 4).map(p => `<span style="color:${SP[p.sp].color}">${Math.round(p.share * 100)}% ${esc(SP[p.sp].name)}</span> <small>${ORIGIN[p.origin] || p.origin}</small>`).join('<br>');
}
function repLabel(r) { r = Math.round(r); const t = r < -30 ? 'Hostile' : r < -5 ? 'Wary' : r < 15 ? 'Neutral' : r < 50 ? 'Friendly' : 'Honoured'; return `${t} (${r})`; }
