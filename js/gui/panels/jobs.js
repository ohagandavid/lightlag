'use strict';
// GUI: docked: the contract board.
function jobTarget(j) { if (j.to) { const t = locById(j.to); return `${t.sname}, ${SYS(t.sys).name}`; } if (j.sys != null) return SYS(j.sys).name; return ''; }
TAB.jobs = (l, st) => {
  const jobs = boardJobs(l);
  const free = st.cargo - cargoUsed(), berths = st.berths - crewCount() - paxCount();
  return `<div class="cols"><div><h3>Contract board</h3>
    ${jobs.length ? `<ul class="jobs">${jobs.map(j => {
      const blocked = G.jobs.length >= 6 ? 'Too many contracts' : j.type === 'deliver' && free < j.qty ? `Needs ${j.qty} free hold` : j.pax && berths < j.pax ? `Needs ${j.pax} free berths` : '';
      return `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${esc(j.desc)}</p><small>Deadline: day ${Math.floor(j.deadline)} (${Math.round(j.deadline - G.day)} days)${j.hops ? ` · ${j.hops} jump${j.hops > 1 ? 's' : ''}, ${j.days} days in transit` : ''}</small>${blocked ? `<em>${blocked}</em>` : btn('accept', j.id, 'Accept')}</li>`;
    }).join('')}</ul>` : '<p class="muted">The board is empty. New postings every few days.</p>'}</div>
    <div><h3>Your contracts</h3>${activeJobs()}</div></div>`;
};
function activeJobs(abandon = false) {
  return G.jobs.length ? `<ul class="jobs">${G.jobs.map(j => `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${esc(j.desc)}</p><small>To: ${esc(jobTarget(j))} · ${Math.max(0, Math.round(j.deadline - G.day))} days left${j.type === 'survey' ? ` · ${j.done}/${j.need} surveyed` : ''}${j.type === 'bounty' && j.spawned ? ` · ${j.left} left` : ''}</small>${btn('route', j.sys != null ? j.sys : locById(j.to).sys, 'Plot route')}${abandon ? btn('abandon', j.id, 'Abandon') : ''}</li>`).join('')}</ul>` : '<p class="muted">None.</p>';
}
ACT.accept = id => {
  const j = boardJobs(UI.loc).find(j => j.id === id); if (!j) return;
  G.taken[id] = 1; G.jobs.push(j);
  note(`Accepted: ${j.desc}`); UI.render();
};
ACT.abandon = id => { const i = G.jobs.findIndex(j => j.id === id); if (i < 0) return; const j = G.jobs[i]; G.jobs.splice(i, 1); addRep(j.owner, -3); UI.renderAny(); };
ACT.route = sid => { plotRoute(sid); if (G.mode === 'dock') { note(G.route.length ? `Route plotted to ${SYS(sid).name}: ${G.route.length} jump${G.route.length === 1 ? '' : 's'}, ${routeDays()} days in transit.` : `No safe route to ${SYS(sid).name} found within reach.`); } UI.renderAny(); };
