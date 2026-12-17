'use strict';
// On the ground: expeditions to worlds with no settlement.
function expedition(id, drones) {
  const l = locById(id), st = pstats(), r = R, who = drones ? 'The drones' : 'The party';
  G.expo[id] = G.day; G.day += 0.5;
  const risk = clamp(0.08 + l.hazard * 0.07 - (st.env - l.hazard) * 0.05, 0.03, 0.5) * (st.medic ? 0.5 : 1);
  const out = [];
  if (drones) { if (r.f() < risk) { G.p.drones--; out.push('One drone went silent on the surface. The crew, safe aboard, watched its feed cut out.'); } }
  else if (r.f() < risk) { G.p.morale = clamp(G.p.morale - 10, 0, 100); if (G.p.hands > 0 && r.chance(0.3) && !st.medic) { G.p.hands--; out.push('A deckhand was lost in a suit breach. The crew are shaken (morale −10).'); } else out.push('A crew member was injured; they will recover (morale −10).'); }
  const free = () => st.cargo - cargoUsed();
  for (const g of EXPO[l.kind] || ['ore']) { const q = Math.min(free(), r.int(1, 6) + l.hazard); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`Recovered ${q} ${GOOD[g].name.toLowerCase()}.`); } }
  if (r.chance(0.05 + l.hazard * 0.02) && free() > 0) { G.p.cargo.artifact = (G.p.cargo.artifact || 0) + 1; out.push(`${who} found something buried that nobody here made. 1 xeno-artifact.`); }
  if (G.surveyed[id] == null) { G.surveyed[id] = G.day; const v = Math.round((100 + l.hazard * 70) * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + v; out.push(`Ground survey data +${v} cr.`); for (const j of G.jobs) if (j.type === 'survey' && j.sys === l.sys) { j.done++; if (j.done >= j.need) completeJob(j, 'Survey contract fulfilled.'); } }
  sfx('pick');
  $panel.querySelector('#expo').innerHTML = `<h3>Expedition report</h3>${out.map(t => `<p>${esc(t)}</p>`).join('')}`;
  for (const b of $panel.querySelectorAll('[data-a=expedition], [data-a=droneexpo], .drones')) b.remove();
}
