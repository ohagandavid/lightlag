'use strict';
// In port: which quarters a captain goes aboard through. Every people at a port have quarters there (quartersOf,
// js/system/residents.js). A captain goes aboard wherever her own people built the port or live there, or wherever the
// mildest quarters are within her ship's environment tolerance. This changes nothing and reads neither P nor G.
// env is the ship's tolerance and own the captain's people. Returns { aboard, through, mildest, halls, several }.
//   mildest: the quarters of the lowest hazard (of two equal, the first in the order of "Who lives here").
//   halls: the builders' quarters. several: whether more than one people have quarters here.
//   through: the quarters she goes in by where the builders' halls are past env and she is not one of the builders
//   (her own people's if they live there, otherwise the first that her crew can stand), else null.
function wayAboard(l, env, own) {
  const qs = quartersOf(l), halls = qs.find(q => q.builders) || qs[0];
  const mildest = qs.reduce((m, q) => q.hazard < m.hazard ? q : m, qs[0]);
  const aboard = qs.some(q => q.sp === own) || mildest.hazard <= env;
  const through = !aboard || halls.hazard <= env || halls.sp === own ? null
    : qs.find(q => q.sp === own) || qs.find(q => q.hazard <= env) || null;
  return { aboard, through, mildest, halls, several: qs.length > 1 };
}
// What the captain is told of the interior on arriving: the quarters she goes aboard through (her own people's are
// called so only where her crew could not stand them), or, on a tether or by drone, the mildest quarters there are.
function quartersNotes(st, way) {
  const { through, mildest, halls, several } = way;
  if (through) {
    const own = through.sp === G.p.sp && through.hazard > st.env ? ', your own people\'s' : '';
    return [`The halls here (${halls.hazText}) would kill your crew. You go aboard through the ${peopleAdj(through.sp)} quarters${own}: ${through.hazText}.`];
  }
  const lead = `${several ? 'The mildest quarters' : 'Interior conditions'} here (${mildest.hazText})`;
  if (PORT.drones) return [`${lead} would kill your crew, so they stay aboard: your drones go in for them, carrying the cargo and the talking.`];
  if (PORT.tether) return [`${lead} exceed your environment tolerance (${st.env} of ${mildest.hazard} needed). You can only trade through a cargo tether, at worse prices.`];
  return [];
}
