'use strict';
// After the worst: the insurer's terms, and the replacement ship.
const deathCost = () => Math.round(HULL[G.p.hull].price * diff().deductible);
// What Halvorsen Mutual will do about the lost ship: the deductible, whether the policy covers
// the loss at all (a mutiny needs the rider), and whether the captain can pay.
function insurerTerms() {
  const cost = deathCost(), covered = !F.mutiny || riderOn(), short = G.p.credits < cost;
  return { cost, covered, short, skiff: !covered || short };
}
// The lent skiff is as the yard built it: nothing fitted to the lost ship comes with it (nor the
// people who lived in its modules), and only as many of the crew as it can berth.
function lendSkiff(p) {
  Object.assign(p, yardSkiff(), { side: false, retro: false, huds: [], hudOff: {}, folk: [] });
  while (crewCount() > HULL.skiff.crew) { if (p.hands) dismissHand(); else p.crew.pop(); }
}
// The captain wakes at the port nearest where the ship was lost (PORT.wakesAt, js/port/wake.js), in the
// replacement ship or a lent skiff, and the port becomes her last port of call.
PORT.replaceShip = function () {
  const l = PORT.wakesAt(), p = G.p, cost = deathCost();
  p.cargo = {}; G.jobs = G.jobs.filter(j => j.type !== 'deliver' && !j.pax);
  p.mag = {}; // the missiles went with the ship
  const mut = F.mutiny, covered = !mut || riderOn();
  if (mut) { p.crew = []; p.hands = 0; p.handSpecies = []; p.grumble = 0; }
  if (covered && p.credits >= cost) p.credits -= cost; else lendSkiff(p);
  p.magSize = launcher(p.hull).size;
  p.armor = null; p.shield = null; p.shOff = false; p.morale = mut ? 60 : clamp(p.morale - 15, 0, 100); F.dead = false; F.mutiny = false; F.pod = null; F.lost = null;
  p.xpdr = true; // the new ship leaves port under its own name
  G.mode = 'fly';
  enterSystem(l.sys, undefined, true); const lp = locPos(l, G.day); P.x = lp.x + 150; P.y = lp.y; syncP();
  // the hauler drops you somewhere quiet: a bounty's pack is not sent away but moved out together from the dock
  movePackOut(lp);
  F.ents = F.ents.filter(e => e.bounty || !hostileTo(e, P) || hyp(e.x - P.x, e.y - P.y) > 2500);
  arrive(l);
};
