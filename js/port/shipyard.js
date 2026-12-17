'use strict';
// In port: the shipyard: trade-ins, the mutiny rider, and people moving aboard.
// Halvorsen Mutual's mutiny rider: the basic policy excludes mutiny; the rider covers one hull.
const riderPrice = () => Math.round(HULL[G.p.hull].price * 0.05);
const riderOn = () => G.p.rider === G.p.hull;
function tradeIn() { const p = G.p; return Math.round(HULL[p.hull].price * 0.6 + p.pods * 450 + p.quarters * 600); }
function movedIn(k, sp, n = 1) {
  const who = SP[sp].name, r = rentOf(sp), many = FAC[k].people * n;
  return k === 'habitat' ? `${fmt(many)} ${who} residents move aboard. ${r ? `They pay ${r} cr per thousand a day in rent.` : `Theirs is a post-scarcity civilisation: they live aboard for free and pay no rent.`}`
    : `${fmt(many)} ${who} marines report aboard. ${r ? `They draw ${MARINE_PAY} cr a day each.` : `Post-scarcity volunteers: they serve for free.`}`;
}
