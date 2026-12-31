'use strict';
// Boarding a derelict: what the crew find, carry off, and wake up.
// Returns { stripped: true } for a wreck already picked clean, or { story, salvage, trap }.
PORT.board = function (l) {
  answerStay(); // a wreck boarded answers every waiting ship, as a berth does
  G.mode = 'dock'; PORT.loc = null; P.vx = P.vy = 0; F.auto = false;
  if (G.looted[l.id] != null) return { stripped: true };
  G.looted[l.id] = G.day; G.hints[l.id] = 1;
  const r = RNG(l.seed), out = [], t = l.tier || 1, st = pstats();
  const add = (g, q) => { q = Math.min(q, st.cargo - cargoUsed()); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`${q === 1 ? '1 crate of' : q} ${GOOD[g].name.toLowerCase()}`); } };
  const cr = r.int(300, 1500) * t; G.p.credits += cr; out.push(`${fmt(cr)} cr in a captain's strongbox`);
  add(r.pick(['mach', 'elec', 'data', 'meds']), r.int(2, 8) * t);
  if (r.chance(0.3 * t)) add('artifact', 1);
  const dv = Math.round(400 * t * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + dv; out.push(`flight recorder data worth ${dv} cr`);
  const story = l.ruin ? r.pick([`Empty corridors, ${SYS(l.sys).formerly ? 'built by ' + peopleAdj(SYS(l.sys).formerly) + ' hands' : 'built by someone'}. Whoever lived here left in a hurry, or didn't leave at all.`, 'The gate beacon still pings a schedule nobody keeps. The last arrival was logged two centuries ago.', 'Murals on every wall, all of the same star. It isn\'t this one.']) : r.pick(DERELICT_STORIES);
  let trap = '';
  if (r.chance(0.3)) { trap = 'Proximity alarm: it was bait. Raiders closing in!'; for (let i = 0; i < 2 + t; i++) spawnNPC('raider', 'raider', { x: P.x + R.range(-900, 900), y: P.y + R.range(800, 1200) }); }
  else if (r.chance(0.25)) { trap = 'Something was nesting in the hull. It is awake now.'; for (let i = 0; i < 2; i++) wakeNest(); }
  G.log.unshift({ d: G.day, text: `Boarded ${l.name} in ${SYS(l.sys).name}.` });
  sfx('pick');
  return { story, salvage: out, trap };
};
// What was nesting in a wreck wakes angry, 300 to 600 from the ship. (Ships that arrive are kept
// well clear of the captain; these were here all along.)
function wakeNest() {
  const e = spawnNPC('fauna', 'fauna'), a = R.range(0, TAU), d = R.range(300, 600);
  e.x = P.x + Math.cos(a) * d; e.y = P.y + Math.sin(a) * d; e.wp = { x: e.x, y: e.y }; e.angry = 40;
}
const DERELICT_STORIES = ['The log ends mid-sentence: "the gate is taking longer than it should—"', 'Every seat on the bridge is occupied by a suit. Every suit is empty.', 'A Kesh brood-pod, hatched and abandoned. The young left on their own.', 'The crew died of old age. The ship was still in gate transit when it happened.', 'Scratched into the airlock: WE HEARD THE WAR ENDED. TOO LATE.', 'Someone left a meal on the table, half eaten, sixty years ago.'];
