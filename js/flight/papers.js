'use strict';
// Flight: the captain's papers, the facts a new career is told about its captain and her ship.
// The GUI draws them; working them out changes nothing in the career.
function captainsPapers() {
  const sp = SP[G.p.sp], h = HULL[G.p.hull], st = pstats(), l = locById(G.p.lastDock);
  // the size as the codex gives it: a note that only restates the height as another measurement
  // stands alone, and any other follows the height
  const restated = /^an? [a-z -]+ of ([\d.]+) m$/.exec(sp.sizeNote || '');
  const size = restated && +restated[1] === sp.height ? sp.sizeNote : `a height of ${sp.height} m${sp.sizeNote ? ` (${sp.sizeNote})` : ''}`;
  return {
    first: firstDayLine(),
    people: {
      proper: sp.proper, common: sp.common, desc: sp.desc, body: sp.body, mass: sp.mass, size,
      traits: sp.traits.map(t => ({ name: TRAITS[t].name, desc: TRAITS[t].desc }))
    },
    civ: U.homeCiv.name, standing: repLabel(rep(U.homeCiv.id)),
    port: l.sname, kind: locType(l), system: SYS(l.sys).name,
    ship: {
      hull: h.name, builder: CORPS[h.corp].name, desc: h.desc, paid: 'Paid off. Mostly.',
      armor: st.maxArmor, shield: st.maxShield, hold: st.cargo, mounts: h.ws, weapons: G.p.weapons.map(w => WEAPONS[w].name),
      berths: st.berths, hands: G.p.hands, wage: ROLES.hand.wage
    }
  };
}
