'use strict';
// GUI: the captain's papers, the window a new career opens on: who you are, and your ship. The
// game works them out (captainsPapers); this draws them over the docked screen.
UI.papers = function (p) {
  const who = p.people, s = p.ship, guns = s.weapons.map(w => `a ${w}`);
  const list = a => a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')}, and ${a[a.length - 1]}`;
  const facts = rows => `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  UI.show(`<div class="dock papers" style="--sp:${orgColor(locById(G.p.lastDock).owner)}">
    <header class="dh"><div><h2>Captain's papers</h2><p>${esc(p.first)}</p></div></header>
    <section class="body"><div class="cols"><div>
      <h3>Who you are</h3><p class="lead">${esc(who.proper)} (${esc(who.common)})</p><p>${esc(who.desc)}</p>
      ${facts([['Body', who.body], ['Mass', `${fmt(who.mass)} kg`], ['Size', who.size], ['Civilisation', cap(p.civ)], ['Your standing', p.standing], ['Port', p.port], ['Kind', p.kind], ['System', p.system]])}
      ${who.traits.map(t => `<p><b>${esc(t.name)}</b>: ${esc(t.desc)}</p>`).join('')}
    </div><div>
      <h3>Your ship</h3><p class="lead">${esc(s.hull)}</p><p class="corp">${esc(s.builder)}</p><p>${esc(s.desc)}</p><p>${esc(s.paid)}</p>
      ${facts([['Armour', s.armor], ['Shield', s.shield], ['Hold', s.hold], ['Weapon mounts', `${s.mounts}, fitted with ${list(guns)}`], ['Berths', `${s.berths}, with ${s.hands} deckhand${s.hands === 1 ? '' : 's'} aboard at ${s.wage} cr a day`]])}
    </div></div></section>
    <footer>${btn('todock', '', 'To the dock (Enter)', false, 'big')}</footer></div>`, 'papers');
};
// Closing them shows whatever lies beneath: the docked screen, or open space if no berth was given.
UI.closePapers = () => { if (G.mode === 'dock') UI.render(); else UI.close(); };
ACT.todock = () => UI.closePapers();
listen('papers', p => UI.papers(p));
