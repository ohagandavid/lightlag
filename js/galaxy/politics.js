'use strict';
// The galaxy creator: who holds each system (cheap: no planets needed).
// status: core (empire capital), settled, colony (newly settled), claimed (held but
// uninhabited), abandoned, primitive (pre-spaceflight natives), outpost (rogue planet
// hideaway) or wild (nobody).
function politics(a) {
  if (a.pol) return a.pol;
  const r = RNG(hash32(a.seed, 'pol')), st = starOf(a), feh = fehOf(a);
  // life crowds toward the gates: town stars of a multiple-star group fill up, far stars stay country
  const tc = townOf(a), townK = tc === 'town' ? 1.5 : tc === 'country' ? 0.35 : 1;
  const civP = Math.min(0.95, U.civP * (st ? STARHAB[st.cls] : 0.4) * (feh < -0.8 ? 0.65 : feh < -0.4 ? 0.85 : 1) * townK);
  const pol = { status: 'wild', owner: null, govs: [], ally: null, civAge: clamp(U.gal.A.civAge + r.range(-0.3, 0.3), 0, 1) };
  const E = claimOf(a);
  if (E) {
    if (E.cap === a.id) pol.status = 'core';
    else if (a.rogue) pol.status = r.chance(0.25) ? 'claimed' : 'wild';
    else pol.status = r.wpick({ settled: 62 * civP, colony: 8 + 16 * (1 - E.age), claimed: 12 / townK, abandoned: 3 + 12 * E.age * U.gal.A.oldMul });
    if (pol.status !== 'wild') { pol.owner = E.id; pol.govs = [E.id]; }
    pol.civAge = E.age;
  } else if (a.rogue) pol.status = r.chance(0.05 + 0.12 * U.lawless) ? 'outpost' : 'wild';
  else if (r.chance(civP)) {
    pol.status = 'settled';
    const n = r.chance(0.08 + 0.5 * (1 - pol.civAge)) ? +r.wpick({ 2: 5, 3: 2, 4: 1 }) : 1, al = allianceOf(a), base = pickSpecies(a, r), names = new Set();
    for (let i = 0; i < n; i++) {
      const sp = i === 0 || r.chance(0.45) ? base : pickSpecies(a, r), ag = rollAlign(r);
      let name = r.pick(GOVNAMES[ag.law + ag.moral]).replace('%S', sysName(a)); if (names.has(name)) name = `${peopleAdj(sp)} ${name}`; names.add(name);
      pol.govs.push(regOrg({ id: 'g:' + a.id + (i ? ':' + i : ''), kind: 'govt', name, sp, ...ag, home: a.id, ally: al ? al.id : null, size: 'local', color: orgColorFor(r, n === 1 ? sp : null), desc: n > 1 ? `One of ${n} rival governments sharing the ${sysName(a)} system.` : `The government of the ${sysName(a)} system.` }).id);
    }
    pol.owner = pol.govs[0]; pol.ally = al ? al.id : null;
  } else pol.status = r.wpick({ wild: 4, abandoned: 2 + 3 * U.gal.A.oldMul, primitive: 3 });
  // a homeworld is lived on by its own people, or lost to ruin (homeworlds.js)
  const H = homeOf(a.id);
  if (H && H.lost) { pol.status = 'abandoned'; if (!E) { pol.owner = null; pol.govs = []; } }
  else if (H) {
    if (pol.status !== 'core') pol.status = 'settled';
    if (!pol.owner && E) { pol.owner = E.id; pol.govs = [E.id]; }
    if (!pol.owner) {
      const ag = rollAlign(r), name = r.pick(GOVNAMES[ag.law + ag.moral]).replace('%S', sysName(a));
      pol.govs = [regOrg({ id: 'g:' + a.id, kind: 'govt', name, sp: H.sp, ...ag, home: a.id, ally: pol.ally, size: 'local', color: orgColorFor(r, H.sp), desc: `The government of the ${sysName(a)} system.` }).id];
      pol.owner = pol.govs[0];
    }
  }
  // no world evolves life round a stellar cinder, and few settle beside a black hole
  if (st && (st.cls === 'BH' || st.cls === 'NS') && pol.status === 'primitive') pol.status = 'abandoned';
  if (st && st.cls === 'BH' && pol.status !== 'core' && INHABITED.includes(pol.status) && RNG(hash32(a.seed, 'holepol')).chance(0.8)) {
    pol.status = 'abandoned'; if (!E) { pol.owner = null; pol.govs = []; }
  }
  return (a.pol = pol);
}
const polOf = id => politics(stub(id));
const INHABITED = ['core', 'settled', 'colony'];
