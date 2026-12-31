'use strict';
// GUI: docked: the contract board.
// Where a contract is bound, as links: its port and its system, or just the system.
function jobTargetHTML(j) {
  if (j.to) { const t = locById(j.to); return `${encLnk(ENC.ref.settlement(j.to))}, ${encLnk(ENC.ref.system(t.sys))}`; }
  return j.sys != null ? encLnk(ENC.ref.system(j.sys)) : '';
}
TAB.jobs = (l, st) => {
  const jobs = boardJobs(l);
  const free = st.cargo - cargoUsed(), berths = st.berths - crewCount() - paxCount();
  return `<div class="cols"><div><h3>Contract board</h3>
    ${jobs.length ? `<ul class="jobs">${jobs.map(j => {
      const blocked = G.jobs.length >= 6 ? 'Too many contracts' : j.type === 'deliver' && free < j.qty ? `Needs ${j.qty} free hold` : j.pax && berths < j.pax ? `Needs ${plural(j.pax, 'free berth')}` : '';
      return `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${encTxt(j.desc, ENC.aboutJob(j))}</p><small>Deadline: day ${Math.floor(j.deadline)} (${plural(Math.round(j.deadline - G.day), 'day')})${j.hops ? ` · ${plural(j.hops, 'jump')}, ${plural(j.days, 'day')} in transit` : ''}</small>${onRouteHTML(j)}${blocked ? `<em>${blocked}</em>` : btn('accept', j.id, 'Accept')}${mapJobBtn(j)}</li>`;
    }).join('')}</ul>` : '<p class="muted">The board is empty. New postings every few days.</p>'}</div>
    <div><h3>Your contracts</h3>${activeJobs(false, true)}</div></div>`;
};
// Under a contract or an offer bound for one of the route's stops: when she would arrive, and the days to spare or late.
const onRouteHTML = j => { const r = routeStops().find(r => r.sys === jobSystem(j)); return r ? `<small class="onroute">On your route: arrive day ${Math.floor(r.arrive)}, ${spareHTML(r.arrive, j.deadline)}</small>` : ''; };
// The button that opens the gate map with the system a contract is bound for picked (on the Contracts tab alone).
const mapJobBtn = j => jobSystem(j) != null ? btn('mapjob', jobSystem(j), 'Show on gate map') : '';
function activeJobs(abandon = false, onMap = false) {
  return G.jobs.length ? `<ul class="jobs">${G.jobs.map(j => `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${encTxt(j.desc, ENC.aboutJob(j))}</p><small>To: ${jobTargetHTML(j)} · ${plural(Math.max(0, Math.round(j.deadline - G.day)), 'day')} left${j.type === 'survey' ? ` · ${j.done}/${j.need} surveyed` : ''}${j.type === 'bounty' && j.spawned ? ` · ${j.left} left` : ''}</small>${onRouteHTML(j)}${btn('route', jobSystem(j), 'Plot route')}${btn('addstop', jobSystem(j), 'Add to route')}${onMap ? mapJobBtn(j) : ''}${abandon ? btn('abandon', j.id, 'Abandon') : ''}</li>`).join('')}</ul>` : '<p class="muted">None.</p>';
}
ACT.accept = id => { if (PORT.accept(id)) UI.render(); };
ACT.abandon = id => { if (abandonJob(id)) UI.renderAny(); };
ACT.mapjob = sid => UI.mapOpen(sid);
ACT.route = sid => { chartRoute(sid); UI.renderAny(); };
ACT.addstop = sid => { chartStop(sid); UI.renderAny(); };
