'use strict';
// GUI: the ship is lost.
UI.death = function () {
  const l = locById(G.p.lastDock), cost = deathCost(), h = HULL[G.p.hull], short = G.p.credits < cost;
  const covered = !F.mutiny || riderOn(), skiff = !covered || short;
  const lead = F.mutiny
    ? `The mutineers were decent about it: a few days of rations, a working beacon, and a shove out of the airlock. Your ${h.name} is last seen making for the gate with your cargo and your crew. A passing hauler picks up the pod, and you wake in the infirmary at ${esc(l.sname)}.`
    : `The escape pod's beacon is picked up by a passing hauler. You wake in the infirmary at ${esc(l.sname)}.`;
  const terms = !covered
    ? `Halvorsen Mutual's basic policy excludes mutiny ("barratry", in the small print), so there is no payout for the ${h.name}. Out of goodwill they lend you a used Wren Skiff. A mutiny rider, sold at any shipyard, would have covered it.`
    : `${F.mutiny ? 'Your mutiny rider covers the loss. ' : ''}Halvorsen Mutual will replace your ${h.name} for a ${fmt(cost)} cr deductible${short ? ', which you can\'t pay. They issue you a used Wren Skiff instead' : ''}.`;
  UI.show(`<div class="dock small" style="--sp:#ff6a5a"><header class="dh"><div><h2>${F.mutiny ? 'Ship taken by mutineers' : 'Ship lost'}</h2><p>Day ${G.day.toFixed(1)}</p></div></header><section class="body">
    <p class="lead">${lead}</p>
    <p>${terms} Your cargo and any freight or passenger contracts are gone.${F.mutiny ? ' So is your crew: you will need to hire a new one.' : ''}</p></section>
    <footer>${btn('respawn', '', skiff && F.mutiny ? 'Take the skiff' : 'Accept the payout', false, 'big')}</footer></div>`, 'death');
};
ACT.respawn = () => {
  const l = locById(G.p.lastDock), p = G.p, cost = deathCost();
  p.cargo = {}; G.jobs = G.jobs.filter(j => j.type !== 'deliver' && !j.pax);
  p.mag = {}; // the missiles went with the ship
  const mut = F.mutiny, covered = !mut || riderOn();
  if (mut) { p.crew = []; p.hands = 0; p.grumble = 0; }
  if (covered && p.credits >= cost) p.credits -= cost; else { p.hull = 'skiff'; p.weapons = p.weapons.slice(0, 1); p.mods = p.mods.slice(0, 1); p.pods = 0; p.quarters = 0; while (crewCount() > HULL.skiff.crew) { if (p.hands) p.hands--; else p.crew.pop(); } }
  p.magSize = launcher(p.hull).size;
  p.armor = null; p.shield = null; p.shOff = false; p.morale = mut ? 60 : clamp(p.morale - 15, 0, 100); F.dead = false; F.mutiny = false; F.pod = null;
  p.xpdr = true; // the new ship leaves port under its own name
  UI.close(); G.mode = 'fly';
  enterSystem(l.sys); const lp = locPos(l, G.day); P.x = lp.x + 150; P.y = lp.y; syncP();
  F.ents = F.ents.filter(e => !hostileTo(e, P) || hyp(e.x - P.x, e.y - P.y) > 2500); // the hauler drops you somewhere quiet
  UI.dock(l);
};
