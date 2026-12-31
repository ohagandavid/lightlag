'use strict';
// GUI: the captain's papers, the window a new career opens on: who you are, and your ship. The
// game works them out (captainsPapers); this draws them over the docked screen.
UI.papers = function (p) {
  UI.papersOf = p;
  const who = p.people, s = p.ship, me = SP[G.p.sp], port = locById(G.p.lastDock);
  // the names she can look up are links: her people and its traits, her civilisation, her port, its kind and system, her hull, its builder, and each weapon
  const guns = s.weapons.map((w, i) => [article(w) + ' ', encLnk(ENC.ref.weapon(G.p.weapons[i]), w)]);
  const list = a => a.length < 3 ? a.flatMap((x, i) => i ? [' and ', x] : [x]).flat() : a.flatMap((x, i) => i === a.length - 1 ? [', and ', x] : i ? [', ', x] : [x]).flat();
  const facts = rows => `<dl>${rows.map(([k, v, html]) => `<dt>${k}</dt><dd>${html ? v : esc(v)}</dd>`).join('')}</dl>`;
  UI.show(`<div class="dock papers" style="--sp:${orgColor(locById(G.p.lastDock).owner)}">
    <header class="dh"><div><h2>Captain's papers</h2><p>${esc(p.first)}</p></div></header>
    <section class="body"><div class="cols"><div>
      <h3>Who you are</h3><p class="lead">${encLnk(ENC.ref.species(G.p.sp), who.proper)} (${esc(who.common)})</p><p>${esc(who.desc)}</p>
      ${facts([['Body', who.body], ['Mass', `${fmt(who.mass)} kg`], ['Size', who.size], ['Civilisation', encLnk(ENC.ref.org(U.homeCiv.id), cap(p.civ)), 1], ['Your standing', p.standing], ['Port', encLnk(ENC.ref.settlement(port.id), p.port), 1], ['Kind', encLnk(ENC.ref.kind(port.stype), p.kind), 1], ['System', encLnk(ENC.ref.system(port.sys), p.system), 1]])}
      ${who.traits.map((t, i) => `<p><b>${encLnk(ENC.ref.trait(me.traits[i]), t.name)}</b>: ${esc(t.desc)}</p>`).join('')}
    </div><div>
      <h3>Your ship</h3><p class="lead">${encLnk(ENC.ref.hull(G.p.hull), s.hull)}</p><p class="corp">${encLnk(ENC.ref.builder(HULL[G.p.hull].corp), s.builder)}</p><p>${esc(s.desc)}</p><p>${esc(s.paid)}</p>
      ${facts([['Armour', s.armor], ['Shield', s.shield], ['Hold', s.hold], ['Weapon mounts', `${s.mounts}, fitted with ${list(guns).join('')}`, 1], ['Berths', `${s.berths}, with ${s.hands} deckhand${s.hands === 1 ? '' : 's'} aboard at ${s.wage} cr a day`]])}
    </div></div></section>
    <footer>${btn('todock', '', 'Continue to dock [Enter]', false, 'big')}</footer></div>`, 'papers');
};
// Closing them shows whatever lies beneath: the docked screen, or open space if no berth was given.
UI.closePapers = () => { if (G.mode === 'dock') UI.render(); else UI.close(); };
ACT.todock = () => UI.closePapers();
listen('papers', p => UI.papers(p));
