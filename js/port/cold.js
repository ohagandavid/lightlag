'use strict';
// In port: cold company: hosting people of the ice aboard.
// The cold-loving people of a rogue planet greet anyone, but meet a stranger only aboard a
// large-class hull, where a hold can be chilled into a hall fit for their envoys.
const COLD_PAY = 2500, COLD_REP = 15;
function coldGreeting(l) {
  const sp = SP[l.sp], r = RNG(l.seed + Math.floor(G.day));
  return `${l.sname}: "${sp.greet.length ? r.pick(sp.greet) : 'Cold greetings.'}"${G.met[l.id] ? '' : roomy(G.p.hull) ? ' Their envoys would come aboard, if you chill a hold for them.' : ' They will not come aboard a ship this small.'}`;
}
// Hosts the envoys of the cold people of l aboard, once: first-contact data, and their regard.
PORT.hostCold = function (id) {
  const l = locById(id);
  if (!l || !l.cold || G.met[id] || !roomy(G.p.hull)) return false;
  const pay = Math.round(COLD_PAY * (hasFac('lab') ? 1.5 : 1));
  G.met[id] = G.day; G.codex[l.sp] = 1; G.codex[l.owner] = 1;
  addRep(l.owner, COLD_REP); if (EMPIRES.includes(l.sp)) addRep(l.sp, Math.round(COLD_REP / 3));
  G.p.credits += pay; G.stats.earned += pay;
  note(`The ${SP[l.sp].name} envoys spend a long, slow evening in your chilled hold. They leave frost on everything and a sense that you were heard. First-contact data: +${fmt(pay)} cr.`);
  G.log.unshift({ d: G.day, text: `Hosted the ${SP[l.sp].name} envoys of ${l.sname} aboard.` }); sfx('cash');
  return true;
};
