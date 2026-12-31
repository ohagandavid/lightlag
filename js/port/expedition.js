'use strict';
// On the ground: landing on worlds with no settlement, and the expeditions sent out there.
// Sets the ship down: the engines stop and the world waits. A giant has no ground to set down on,
// so there the ship holds station above the cloud tops instead.
PORT.land = function (l) { G.mode = 'dock'; PORT.loc = null; P.vx = P.vy = 0; F.auto = false; answerStay(); };
PORT.liftOff = function () { G.mode = 'fly'; };
// A site gives nothing more for 20 days after an expedition.
const pickedOver = l => G.expo[l.id] != null && G.day - G.expo[l.id] <= 20;
// Who may go down to l, a world with no settlement. A landing party needs ground to stand on and
// a crew that can survive it. Drones need neither, so only they go into a giant. Nobody goes
// where pre-spaceflight natives would see them, or back to a site picked over.
//   party: a landing party may go; drones: how many drones may go (0: none);
//   why: what stops a party: 'natives', 'picked', 'giant' (no surface), 'harsh' (past the crew's
//   tolerance), or null when nothing does.
PORT.ground = function (l) {
  const st = pstats(), nogr = groundless(l), natives = !!l.primitive, picked = pickedOver(l), open = !natives && !picked;
  return {
    groundless: nogr, natives, picked, party: open && !nogr && st.env >= l.hazard, drones: open ? dronesAboard() : 0,
    why: natives ? 'natives' : picked ? 'picked' : nogr ? 'giant' : st.env < l.hazard ? 'harsh' : null
  };
};
// Half a day on the surface, by the crew or by drones, or half a day's dive into a giant's clouds
// by drones alone. Returns the report, line by line.
PORT.expedition = function (id, drones) {
  const l = locById(id), st = pstats(), r = R, who = drones ? 'The drones' : 'The party', deep = groundless(l);
  if (deep && !drones) return ['No landing party can go down: there is no surface to land on.'];
  G.expo[id] = G.day; G.day += 0.5;
  // a medic halves the risk to a landing party; nobody can tend a drone from orbit
  const risk = clamp(0.08 + l.hazard * 0.07 - (st.env - l.hazard) * 0.05, 0.03, 0.5) * (st.medic && !drones ? 0.5 : 1);
  const out = [];
  if (drones) { if (r.f() < risk) { G.p.drones--; out.push(`One drone went silent ${deep ? 'in the depths' : 'on the surface'}. The crew, safe aboard, watched its feed cut out.`); } }
  else if (r.f() < risk) { G.p.morale = clamp(G.p.morale - 10, 0, 100); if (G.p.hands > 0 && r.chance(0.3) && !st.medic) { dismissHand(); out.push('A deckhand was lost in a suit breach. The crew are shaken (morale −10).'); } else out.push('A crew member was injured; they will recover (morale −10).'); }
  const free = () => st.cargo - cargoUsed();
  for (const g of EXPO[l.kind] || ['ore']) { const q = Math.min(free(), r.int(1, 6) + l.hazard); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`Recovered ${q === 1 ? '1 crate of' : q} ${GOOD[g].name.toLowerCase()}.`); } }
  if (r.chance(0.05 + l.hazard * 0.02) && free() > 0) { G.p.cargo.artifact = (G.p.cargo.artifact || 0) + 1; out.push(`${who} found something ${deep ? 'adrift in the clouds' : 'buried'} that nobody here made. 1 xeno-artifact.`); }
  if (G.surveyed[id] == null) { G.surveyed[id] = G.day; G.stats.surveys++; const v = Math.round((100 + l.hazard * 70) * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + v; out.push(`${deep ? 'Atmospheric' : 'Ground'} survey data +${v} cr.`); for (const j of G.jobs.slice()) if (j.type === 'survey' && j.sys === l.sys) { j.done++; if (j.done >= j.need) completeJob(j, 'Survey contract fulfilled.'); } }
  sfx('pick');
  return out;
};
