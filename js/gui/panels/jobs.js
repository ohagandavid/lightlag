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
      const blocked = G.jobs.length >= 6 ? 'Too many contracts' : j.type === 'deliver' && free < j.qty ? `Needs ${j.qty} free hold` : j.pax && berths < j.pax ? `Needs ${j.pax} free berths` : '';
      return `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${encTxt(j.desc, ENC.aboutJob(j))}</p><small>Deadline: day ${Math.floor(j.deadline)} (${Math.round(j.deadline - G.day)} days)${j.hops ? ` · ${j.hops} jump${j.hops > 1 ? 's' : ''}, ${j.days} days in transit` : ''}</small>${blocked ? `<em>${blocked}</em>` : btn('accept', j.id, 'Accept')}</li>`;
    }).join('')}</ul>` : '<p class="muted">The board is empty. New postings every few days.</p>'}</div>
    <div><h3>Your contracts</h3>${activeJobs()}</div></div>`;
};
function activeJobs(abandon = false) {
  return G.jobs.length ? `<ul class="jobs">${G.jobs.map(j => `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${encTxt(j.desc, ENC.aboutJob(j))}</p><small>To: ${jobTargetHTML(j)} · ${Math.max(0, Math.round(j.deadline - G.day))} days left${j.type === 'survey' ? ` · ${j.done}/${j.need} surveyed` : ''}${j.type === 'bounty' && j.spawned ? ` · ${j.left} left` : ''}</small>${btn('route', j.sys != null ? j.sys : locById(j.to).sys, 'Plot route')}${abandon ? btn('abandon', j.id, 'Abandon') : ''}</li>`).join('')}</ul>` : '<p class="muted">None.</p>';
}
ACT.accept = id => { if (PORT.accept(id)) UI.render(); };
ACT.abandon = id => { if (abandonJob(id)) UI.renderAny(); };
ACT.route = sid => { chartRoute(sid); UI.renderAny(); };
