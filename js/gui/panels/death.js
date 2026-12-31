'use strict';
// GUI: the ship is lost.
UI.death = function () {
  const l = PORT.wakesAt(), h = HULL[G.p.hull], { cost, covered, short, skiff } = insurerTerms();
  const at = esc(l.sname) + (l.sys !== (F.lost ? F.lost.sys : G.sys) ? `, in ${esc(SYS(l.sys).name)}` : '');
  const lead = F.mutiny
    ? `The mutineers were decent about it: a few days of rations, a working beacon, and a shove out of the airlock. Your ${h.name} is last seen making for the gate with your cargo and your crew. A passing hauler picks up the pod, and you wake in the infirmary at ${at}.`
    : `The escape pod's beacon is picked up by a passing hauler. You wake in the infirmary at ${at}.`;
  const plain = `The skiff comes as the yard built it: nothing fitted to your lost ${h.name} comes with it.`;
  const terms = !covered
    ? `Halvorsen Mutual's basic policy excludes mutiny ("barratry", in the small print), so there is no payout for the ${h.name}. Out of goodwill they lend you a used Wren Skiff. ${plain} A mutiny rider, sold at any shipyard, would have covered the loss.`
    : `${F.mutiny ? 'Your mutiny rider covers the loss. ' : ''}Halvorsen Mutual will replace your ${h.name} for ${aan(fmt(cost))} cr deductible${short ? ', which you can\'t pay. They issue you a used Wren Skiff instead' : ''}.${short ? ` ${plain}` : ''}`;
  UI.show(`<div class="dock small" style="--sp:#ff6a5a"><header class="dh"><div><h2>${F.mutiny ? 'Ship taken by mutineers' : 'Ship lost'}</h2><p>Day ${G.day.toFixed(1)}</p></div></header><section class="body">
    <p class="lead">${lead}</p>
    <p>${terms} Your cargo and any freight or passenger contracts are gone.${F.mutiny ? ' So is your crew: you will need to hire a new one.' : ''}</p></section>
    <footer>${btn('respawn', '', skiff && F.mutiny ? 'Take the skiff' : 'Accept the payout', false, 'big')}</footer></div>`, 'death');
};
ACT.respawn = () => { UI.close(); PORT.replaceShip(); };
listen('ship-lost', () => { if (!UI.open) UI.death(); });
