'use strict';
// Flight: cryobeds: where each of her people sleeps through a jump, how much hold the racks take
// (the first racks have dedicated space, further racks displace cargo), and the crates the awake eat.
function cryoSpace(n) {
  return Math.max(0, n - ROOM.cryo.free) * ROOM.cryo.space;
}
function cryoLimit(pods = G.p.pods) {
  const free = HULL[G.p.hull].cargo + pods * ROOM.pod.cargo - cargoUsed();
  return ROOM.cryo.free + Math.floor(free / ROOM.cryo.space);
}

// Deckhands draw the lowest wage. Older saves and hands supplied with a hull
// have no home port recorded, so count them among the captain's people.
function sleepPlan(jumping) {
  const p = G.p, capacity = (p.cryo || 0) * ROOM.cryo.beds;
  const plan = { capacity, occupied: 0, cold: 0, waking: 0, hibernating: 0, awake: 0, captain: false, crew: [] };
  function assign(sp, count, captain = false) {
    const s = SP[sp] || SP[p.sp];
    if (jumping && s.hibernates) {
      plan.hibernating += count;
      return 'Hibernating';
    }
    const beds = s.cryoBlock || (!jumping && !s.cold) ? 0 : Math.min(count, capacity - plan.occupied);
    plan.occupied += beds;
    if (s.cold) plan.cold += beds;
    else if (!captain) plan.waking += beds;
    // The captain has never drawn from the crew ration allowance.
    if (captain) plan.captain = !!beds;
    else plan.awake += count - (jumping ? beds : 0);
    return beds ? 'Cryobed' : 'Awake';
  }
  for (let i = 0; i < p.hands; i++) assign(p.handSpecies?.[i] || p.sp, 1);
  const order = p.crew.map((c, i) => i);
  order.sort((a, b) => ROLES[p.crew[a].role].wage - ROLES[p.crew[b].role].wage);
  for (const i of order) plan.crew[i] = assign(p.crew[i].sp, 1);
  assign(p.sp, 1, true);
  for (const j of G.jobs) if (j.pax) assign(j.sp || p.sp, j.pax);
  // Whoever works the galley has cooked ahead, so a crate goes as far when they sleep.
  plan.rations = Math.ceil(plan.awake / MESS.mouths[messKind()]);
  return plan;
}

// Morale belongs to the whole ship. Charge once at arrival, never per day.
function wakeMorale(plan) {
  return (plan.waking ? -2 : 0) + (plan.cold ? 1 : 0) + (plan.captain ? 1 : 0);
}
