'use strict';
// GUI: the gate map's side panel.
// The view button names the view Tab will take the captain to.
const mapViewLabel = () => mapView() === 1 ? 'Whole galaxy [Tab]' : 'Gate network [Tab]';
// Called every map frame: the wheel and + − move the map without redrawing the side panel.
UI.mapViewButton = function () { const b = $side.querySelector('[data-a="mapview"]'), l = mapViewLabel(); if (b && b.textContent !== l) b.textContent = l; };
UI.mapSide = function () {
  UI.hideGist();
  const s = SYS(MAP.sel), vis = G.visited[s.id] != null, near = isNear(s.id);
  const known = G.events.filter(e => G.known[e.id] != null && e.sys === s.id).sort((a, b) => b.t - a.t).slice(0, 5);
  const setl = vis ? s.locs.filter(l => l.settle) : [];
  const lg = newsLag(G.sys, s.id), trip = lag(G.sys, s.id), hp = hops(G.sys, s.id), o = stub(G.sys), ly = dist3(o, s), dz = s.z - o.z;
  const jobs = G.jobs.filter(j => jobSystem(j) === s.id), offers = MAP.offers.get(s.id) || [];
  const owner = s.owner && (vis || near) ? `<span style="color:${orgColor(s.owner)}">${encLnk(ENC.ref.org(s.owner), orgName(s.owner))}${s.capital ? ' (capital)' : ''}</span>` : s.owner ? 'Unknown' : (vis ? STATUSN[s.status] : 'Unknown');
  const gl = vis || near ? links(s.id).map(e => { const c = linkCond(e.key); if (e.crawl) return `<li>${encLnk(ENC.ref.system(e.to))} <small>same map, a crawl of ${e.days} days on your own engines</small></li>`; return `<li>${encLnk(ENC.ref.system(e.to))} <small>${e.ly.toFixed(1)} ly · ${e.days} days · <span class="${c < 0.55 ? 'bad' : ''}">${condLabel(c)} ${Math.round(c * 100)}%</span>${e.cls > 1 ? ' · ' + GATECLS[e.cls].name.toLowerCase() : ''}</small></li>`; }).join('') : '';
  $side.innerHTML = `${UI.mapFrom ? `<p class="mapback">${btn('mapback', '', 'Back to port [M]', false, 'big')}</p>` : ''}<h2>${encLnk(ENC.ref.system(s.id))}</h2><p>${owner} · ${vis ? (s.star ? starLabel(s) : s.deep ? 'Deep space, no star' : 'Rogue planet') : 'uncharted'}${vis && s.nebName ? ' · ' + esc(s.nebName) : ''}${s.owner && (vis || near) ? `<small>${alignName(ORG(s.owner))}</small>` : ''}</p>${vis && s.lore ? `<p class="hint lore">${esc(s.lore)}</p>` : ''}
    <p>${sbtn('mapview', '', mapViewLabel())}</p>
    <dl><dt>Jumps from here</dt><dd>${hp}</dd><dt>Distance</dt><dd>${ly.toFixed(1)} ly, ${Math.abs(dz) < 0.5 ? 'level with you' : `${Math.abs(dz).toFixed(1)} ly ${dz > 0 ? 'above' : 'below'} your plane`}</dd><dt>Transit</dt><dd>${Math.round(trip)} ${Math.round(trip) === 1 ? 'day' : 'days'} in gates by the fastest route</dd><dt>Lightlag</dt><dd>${Math.round(lg)} ${Math.round(lg) === 1 ? 'day' : 'days'} for news to travel here from ${encLnk(ENC.ref.system(G.sys))}</dd>${s.id !== G.sys ? `<dt>Hyperdrive</dt><dd>${hyperDays(G.sys, s.id)} ${hyperDays(G.sys, s.id) === 1 ? 'day' : 'days'} at hyperlight${capOf() ? '' : ' (capital ships only)'}</dd>` : ''}${s.deep && (vis || near) ? '<dt>Deep space</dt><dd>A giant O\'Neill cylinder, far from any star</dd>' : ''}
    ${vis || near ? `<dt>Status</dt><dd>${STATUSN[s.status]}${s.govs.length > 1 ? `, ${s.govs.length} governments` : ''}</dd>` : ''}
    ${vis ? `<dt>Visited</dt><dd>day ${Math.floor(G.visited[s.id])}</dd>` : ''}${s.den && vis ? '<dt>Danger</dt><dd class="bad">Raider den</dd>' : ''}${s.ally && (vis || near) ? `<dt>Alliance</dt><dd>${encLnk(ENC.ref.org(s.ally), orgName(s.ally))}</dd>` : ''}</dl>
    <p class="mapbtns">${s.id !== G.sys ? sbtn('route', s.id, 'Plot route here') : ''}${(G.stops.length || s.id !== G.sys) && !G.stops.includes(s.id) ? sbtn('addstop', s.id, 'Add to route') : ''}${hyperBtn(s.id)}</p>
    ${UI.routeHTML()}
    ${jobs.length ? `<h3>Your contracts here</h3>${jobs.map(j => `<p>${encTxt(j.desc, ENC.aboutJob(j))}</p>`).join('')}` : ''}
    ${offers.length ? `<h3>Offered at ${esc(PORT.loc.sname)}</h3>${offers.map(offerHTML).join('')}` : ''}
    ${vis && s.peoples.length ? `<h3>Peoples</h3><p>${peoplesHTML(s.peoples)}</p>` : ''}
    ${gl ? `<h3>Gate links</h3><ul class="links">${gl}</ul>` : ''}
    <h3>News you know</h3>${known.length ? known.map(e => `<p class="ev">${encTxt(e.text, ENC.aboutNews(e))}<small>happened ${ago(G.day - e.t)}${evtActive(e) ? ', probably still going on' : e.dur ? ', probably over' : ''}</small></p>`).join('') : '<p class="muted">Nothing.</p>'}
    ${setl.length ? `<h3>Settlements</h3>${setl.map(l => `<p><b style="color:${orgColor(l.owner)}">${encLnk(ENC.ref.settlement(l.id), l.sname)}</b><small>${encLnk(ENC.ref.kind(l.stype), locType(l))} · ${encLnk(ENC.ref.econ(l.econ), ECON[l.econ].name)} · ${encLnk(ENC.ref.org(l.owner), orgName(l.owner))}${G.seen[l.id] ? ` · prices seen ${ago(G.day - G.seen[l.id].t)}` : ''}${!l.dock ? ' · no docking' : ''}</small></p>`).join('')}` : vis ? `<p class="muted">${s.status === 'abandoned' ? 'Abandoned. Only ruins remain.' : s.primitive ? `No spacefarers. A pre-spaceflight ${esc(peopleAdj(s.primitive))} world.` : 'No settlements. More stars than minds to visit them.'}</p>` : ''}`;
};
// An offer on this port's board, as the Contracts tab words it: what it is, what it pays, its deadline, and how far it is.
const offerHTML = o => `<p class="offer">${encTxt(o.job.desc, ENC.aboutJob(o.job))}<small>${o.kind} · ${fmt(o.pay)} cr · Deadline: day ${Math.floor(o.deadline)} (${plural(o.left, 'day')}) · ${o.jumps ? `${plural(o.jumps, 'jump')}, ${plural(o.days, 'day')} in transit` : 'here, in this system'}</small></p>`;
const sbtn = (a, v, l) => `<button data-a="${a}" data-v="${v}">${l}</button>`;
// With a hyperdrive, the button beside "Plot route here" sets the target and then shows it.
const hyperBtn = sid => !capOf() || sid === G.sys ? '' : G.hyper === sid ? '<button data-a="hyper" data-v="' + sid + '" class="hyperon">Hyperdrive target</button>' : sbtn('hyper', sid, 'Set hyperdrive target');
$side.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'enc') return UI.encOpen(b.dataset.v); if (b.dataset.a === 'mapback') return UI.mapClose(); if (b.dataset.a === 'route') UI.mapPlot(b.dataset.v); if (b.dataset.a === 'addstop') UI.mapAddStop(b.dataset.v); if (b.dataset.a === 'clearroute') clearRoute(); if (b.dataset.a === 'mapview') mapToggle(); if (b.dataset.a === 'hyper' && G.hyper !== b.dataset.v) UI.mapHyper(b.dataset.v); UI.mapSide(); });
