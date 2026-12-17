'use strict';
// In port: cold company: hosting people of the ice aboard.
// The cold-loving people of a rogue planet greet anyone, but meet a stranger only aboard a
// large-class hull, where a hold can be chilled into a hall fit for their envoys.
const COLD_PAY = 2500, COLD_REP = 15;
function coldGreeting(l) {
  const sp = SP[l.sp], r = RNG(l.seed + Math.floor(G.day));
  return `${l.sname}: "${sp.greet.length ? r.pick(sp.greet) : 'Cold greetings.'}"${G.met[l.id] ? '' : roomy(G.p.hull) ? ' Their envoys would come aboard, if you chill a hold for them.' : ' They will not come aboard a ship this small.'}`;
}
