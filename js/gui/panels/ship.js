'use strict';
// GUI: the captain's console: ship, crew, cargo, contracts, news, the encyclopedia, and log.
UI.ship = function (sub = 'ship') {
  UI.sub = sub; const p = G.p, h = HULL[p.hull], st = pstats(), pw = powerInfo();
  const tabs = { ship: 'Ship', cargo: 'Cargo', crew: 'Crew', jobs: 'Contracts', news: 'News', enc: 'Encyclopedia', log: 'Log' };
  let body = '';
  if (sub === 'ship') body = `<div class="cols"><div><canvas class="shipc" data-hull="${p.hull}" width="160" height="110"></canvas><h3>${encLnk(ENC.ref.hull(p.hull), h.name)}</h3><p class="corp">${encLnk(ENC.ref.builder(h.corp), CORPS[h.corp].name)} · ${HCLASS[hullClass(h)]} class</p><p>${esc(h.desc)}</p>
    <h3>Weapons</h3><p>${p.weapons.map(w => encLnk(ENC.ref.weapon(w), WEAPONS[w].name)).join(', ') || 'None'}</p><h3>Missiles</h3><p class="mis-mag">${(() => { const L = launcher(h); return `${L.tubes} × ${MSIZE[L.size].name.toLowerCase()} tube${L.tubes > 1 ? 's' : ''}, ${magCount(p)}/${L.mag} aboard${magCount(p) ? `: ${MKINDS.filter(k => p.mag[k]).map(k => `${p.mag[k]} ${kindName(k)}`).join(', ')}` : ''}.${flakCount(p) ? ` ${flakCount(p)} flak turret${flakCount(p) > 1 ? 's' : ''}.` : ''}`; })()}</p><h3>Facilities</h3><p>${p.mods.map(f => encLnk(ENC.ref.facility(f), FAC[f].name)).join(', ') || 'None'}</p><h3>HUDs</h3><p class="huds">${(p.huds || []).map(k => `${encLnk(ENC.ref.hud(k), HUDS[k].name)}${(p.hudOff || {})[k] ? ' (off)' : ''}`).join(', ') || 'None'}. Transponder ${xpdrOn() ? 'on' : 'off'}.</p>${h.cap ? capitalPanel(p, h) : ''}</div>
    <dl><dt>Hull</dt><dd>${Math.round(P.armor)}/${Math.round(st.maxArmor)}</dd><dt>Shields</dt><dd>${Math.round(st.maxShield)} (+${st.shieldRegen.toFixed(1)}/s, drawing ${(st.shieldRegen * shieldPower()).toFixed(1)} power/s while charging)</dd><dt>Power</dt><dd>${pw.out.toFixed(0)} out / ${pw.draw.toFixed(1)} draw (${Math.round(pw.eff * 100)}%)</dd>
    <dt>Thrust / top speed</dt><dd>${Math.round(st.acc)} / ${Math.round(st.vmax)}</dd><dt>Strafe engines</dt><dd class="eng-side">${st.side ? `${pctOf(st.side)} of main drive` : h.strafe ? 'Not fitted' : 'No mount'}</dd><dt>Forward engine</dt><dd class="eng-retro">${st.retro ? `${pctOf(st.retro)} of main drive` : h.fwd ? 'Not fitted: [S] flips and burns' : 'No mount: [S] flips and burns'}</dd><dt>Insurance</dt><dd class="ins">${riderOn() ? 'Basic policy with mutiny rider' : 'Basic policy (excludes mutiny)'}</dd><dt>Radar / scan</dt><dd>${Math.round(st.radar)} / ${Math.round(st.scan)}</dd><dt>Cargo</dt><dd>${cargoUsed()}/${st.cargo}</dd><dt>Berths</dt><dd>${crewCount()} crew + ${plural(paxCount(), 'passenger')} / ${st.berths}</dd>
    <dt>Environment tolerance</dt><dd>${st.env}</dd><dt>Translation</dt><dd>${Math.round(st.xlat * 100)}%</dd><dt>Exploration data</dt><dd>${fmt(p.data || 0)} cr</dd>
    <dt>Transit wards</dt><dd>${p.wards || 0}</dd><dt>Systems charted</dt><dd>${G.stats.systems} of ${fmtBig(U.cfg.stars)} stars</dd><dt>Kills · contracts · surveys</dt><dd>${G.stats.kills} · ${G.stats.jobs} · ${G.stats.surveys}</dd></dl></div>`;
  if (sub === 'cargo') { const ks = Object.keys(p.cargo); body = ks.length ? `<ul class="shop">${ks.map(g => `<li><b>${encLnk(ENC.ref.good(g), GOOD[g].name)}</b> <span class="n">${p.cargo[g]}</span>${btn('jet', g, 'Jettison all')}</li>`).join('')}</ul>` : '<p class="muted">Hold empty.</p>'; body += `<p class="hint">Food staples, synth-protein, and delicacies in the hold feed your crew and passengers: one crate feeds ${MESS.mouths[messKind()]} a day aboard this ship.</p>`; }
  if (sub === 'crew') {
    const plan = sleepPlan(true);
    body = `<p>Morale ${Math.round(p.morale)}. Low morale weakens everything; feed them, pay them, treat them at cantinas. A crew left at rock bottom for days will mutiny.${p.grumble ? ` <b class="bad">They are talking mutiny (${p.grumble} of ${MUTINY.days} days).</b>` : ''}</p>
    <p>Next jump: ${plan.occupied} of ${plan.capacity} cryobeds in use${plan.captain ? ' (including yours)' : ''} · ${plan.hibernating} hibernating · ${plural(plan.rations, 'ration')} a day.
    <small>The lowest wages get beds first, then the captain, and then passengers.</small></p><ul class="crew">${p.crew.map((c, i) => `<li><b>${esc(c.name)}</b> ${peopleRoleHTML(c)} · ${plan.crew[i]}<small>${ROLES[c.role].desc} · ${ROLES[c.role].wage} cr/day${c.role === 'cook' && !hasFac('galley') ? '. <b class="bad">No galley aboard to cook in.</b>' : ''}</small>${btn('dismiss', i, 'Dismiss')}</li>`).join('')}<li><b>${p.hands} deckhand${p.hands === 1 ? '' : 's'}</b><small>${ROLES.hand.wage} cr/day each. Minimum crew for this hull: ${h.minCrew}, counting you.${messKind() === 'hand' ? ` One works the galley, where a crate feeds ${MESS.mouths.hand} a day.` : ''}</small>${btn('dismisshand', '', 'Dismiss one', !p.hands)}</li></ul>`;
  }
  if (sub === 'jobs') body = activeJobs(true);
  if (sub === 'news') { const ev = G.events.filter(e => G.known[e.id] != null).sort((a, b) => b.t - a.t).slice(0, 30); body = `<p class="hint">Everything here arrived with ships, with you, or (from far off) by the slow hyperlight signal. Ages are from when it happened, not when you heard.</p><ul class="gossip">${ev.map(e => `<li>${encTxt(e.text, ENC.aboutNews(e))}<small>${encLnk(ENC.ref.system(e.sys))} · happened ${ago(G.day - e.t)} · you heard ${ago(G.day - G.known[e.id])}${e.dur ? (evtActive(e) ? ' · likely ongoing' : ' · likely over') : ''}</small></li>`).join('')}</ul>`; }
  if (sub === 'enc') { if (!ENC.here()) ENC.open('index'); body = encBodyHTML(true); }
  if (sub === 'log') body = `<ul class="gossip">${G.log.map(l => `<li${l.kind ? ` class="${l.kind}"` : ''}>${encTxt(l.text)}<small>day ${l.d.toFixed(1)}</small></li>`).join('') || '<li class="muted">Empty.</li>'}</ul>`;
  UI.show(`<div class="dock"><header class="dh"><div><h2>Captain’s console</h2><p>${fmt(p.credits)} cr · day ${G.day.toFixed(1)}</p></div></header>
    <nav class="tabs">${Object.entries(tabs).map(([k, v]) => `<button data-a="stab" data-v="${k}" class="${k === sub ? 'on' : ''}">${v}</button>`).join('')}</nav>
    <section class="body">${body}</section><footer>${btn('closeany', '', 'Close [Esc]', false, 'big')}</footer></div>`, 'ship', sub === 'enc' ? 'enc ' + ENC.here() : sub);
  drawShipCanvases();
};
ACT.stab = v => { UI.encFrom = null; ENC.close(); if (v === 'enc') ENC.open('index'); UI.ship(v); };
ACT.jet = g => { jettison(g); UI.ship('cargo'); };
ACT.dismiss = i => { dismissCrew(+i); UI.ship('crew'); };
ACT.dismisshand = () => { dismissHand(); UI.ship('crew'); };
function drawShipCanvases() {
  for (const c of $panel.querySelectorAll('canvas.shipc')) {
    const h = HULL[c.dataset.hull], g = c.getContext('2d'), sc = Math.min(c.width, c.height) * 0.32;
    g.clearRect(0, 0, c.width, c.height);
    g.translate(c.width / 2, c.height / 2); g.rotate(-0.5);
    g.beginPath(); SHAPES[h.shape].forEach(([x, y], i) => i ? g.lineTo(x * sc, y * sc) : g.moveTo(x * sc, y * sc)); g.closePath();
    g.fillStyle = h.col; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
    // strafe and forward engine mounts (shown on the player's own ship only when fitted)
    const own = c.dataset.hull === G.p.hull, pods = enginePods(h, own ? !!G.p.side : h.strafe > 0, own ? !!G.p.retro : h.fwd > 0);
    for (const p of [...pods.side, pods.retro].filter(Boolean)) { g.beginPath(); p.pts.forEach(([x, y], i) => i ? g.lineTo(x * sc, y * sc) : g.moveTo(x * sc, y * sc)); g.closePath(); g.fillStyle = '#5a6070'; g.fill(); g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
const _render = UI.render;
UI.render = function () { _render(); drawShipCanvases(); };
UI.renderAny = function () { if (UI.open === 'dock') UI.render(); else if (UI.open === 'ship') UI.ship(UI.sub); else if (mapOn()) UI.mapSide(); };
