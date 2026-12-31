'use strict';
// GUI: docked: the cantina.
// A hand's people and role, each a link.
const peopleRoleHTML = c => `<span style="color:${SP[c.sp].color}">${encLnk(ENC.ref.species(c.sp), peopleAdj(c.sp))}</span> · ${encLnk(ENC.ref.role(c.role), ROLES[c.role].name)}`;
// A line of gossip, with what it tells of as links, and the small print under it read as one text with the line.
const rumorHTML = r => { const [t, m] = encTxtPair(r.t, r.meta, ENC.aboutGossip(r)); return `<li class="${r.k}">${t}${r.meta ? `<small>${m}</small>` : ''}</li>`; };
TAB.cantina = (l, st) => {
  const n = Math.max(1, crewCount());
  const menu = cuisine(l).map((f, i) => `<li><span>${esc(f[0])}${f[3] ? ' <i class="t il">unfamiliar</i>' : ''}</span><span class="n">${fmt(f[1] * n)} cr</span>${btn('eat', i, `Treat the crew (+${f[2]} morale)`, G.p.credits < f[1] * n)}</li>`).join('');
  const share = G.events.filter(e => G.known[e.id] != null && !knows(e, l.sys) && (e.type === 'war' || e.type === 'peace' || G.day < e.t + Math.max(e.dur || 0, NEWS_STALE + 30)));
  const cands = crewCands(l), free = st.berths - crewCount() - paxCount();
  return `<div class="cols"><div>
    <h3>Kitchen &amp; bar</h3><ul class="menu">${menu || '<li>Nothing your crew can eat.</li>'}</ul>
    <h3>Gossip</h3><ul class="gossip">${PORT.rumors.map(rumorHTML).join('')}</ul>
    ${btn('drink', '', 'Buy a stranger a drink for more gossip (20 cr)', G.p.credits < 20)}
  </div><div>
    <h3>Share your news</h3>
    <p class="hint">News waits at every station for the next ship out. You didn't wait, so you got here first. Locals pay for word that hasn't reached them yet, and it changes what they believe: peace news can end a border war here.</p>
    ${share.length ? `<ul class="gossip">${share.map(e => `<li>${encTxt(e.text, ENC.aboutNews(e))}<small>${plural(Math.max(1, Math.round(e.t + newsLag(e.sys, l.sys) - G.day)), 'day')} before it would arrive by lightlag${newsPay(e, l.sys) ? '' : ` · ${Math.round(G.day - e.t)} days old: too stale to be worth anything`}</small>${newsPay(e, l.sys) ? btn('share', e.id, 'Tell them') : ''}</li>`).join('')}</ul>` : '<p class="muted">You know nothing they don\'t.</p>'}
    <h3>Hire crew</h3><p class="hint">Free berths: ${free}. Wages are paid daily.</p>
    <ul class="crew">${cands.map(c => `<li><b>${esc(c.name)}</b> ${peopleRoleHTML(c)}<small>${ROLES[c.role].desc}. Fee ${fmt(c.fee)} cr, ${c.wage} cr/day.</small>${btn('hire', c.id, 'Hire', free < 1 || G.p.credits < c.fee)}</li>`).join('')}
    <li><b>${encLnk(ENC.ref.role('hand'), 'Deckhand')}</b><small>Fills a bunk, pulls a shift. Fee ${ROLES.hand.fee} cr, ${ROLES.hand.wage} cr/day.</small>${btn('hand', '', 'Hire', free < 1 || G.p.credits < ROLES.hand.fee)}</li></ul>
  </div></div>`;
};
ACT.eat = i => { if (PORT.eat(+i)) UI.render(); };
ACT.drink = () => { if (PORT.drink()) UI.render(); };
ACT.share = id => { if (PORT.share(id)) UI.render(); };
ACT.hire = id => { if (PORT.hire(id)) UI.render(); };
ACT.hand = () => { if (PORT.hireHand()) UI.render(); };
