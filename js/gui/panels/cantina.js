'use strict';
// GUI: docked: the cantina.
TAB.cantina = (l, st) => {
  const n = Math.max(1, crewCount());
  const menu = cuisine(l).map((f, i) => `<li><span>${esc(f[0])}${f[3] ? ' <i class="t il">unfamiliar</i>' : ''}</span><span class="n">${fmt(f[1] * n)} cr</span>${btn('eat', i, `Treat the crew (+${f[2]} morale)`, G.p.credits < f[1] * n)}</li>`).join('');
  const share = G.events.filter(e => G.known[e.id] != null && !knows(e, l.sys) && (e.type === 'war' || e.type === 'peace' || G.day < e.t + Math.max(e.dur || 0, NEWS_STALE + 30)));
  const cands = crewCands(l), free = st.berths - crewCount() - paxCount();
  return `<div class="cols"><div>
    <h3>Kitchen &amp; bar</h3><ul class="menu">${menu || '<li>Nothing your crew can eat.</li>'}</ul>
    <h3>Gossip</h3><ul class="gossip">${UI.rumors.map(r => `<li class="${r.k}">${esc(r.t)}${r.meta ? `<small>${esc(r.meta)}</small>` : ''}</li>`).join('')}</ul>
    ${btn('drink', '', 'Buy a stranger a drink for more gossip (20 cr)', G.p.credits < 20)}
  </div><div>
    <h3>Share your news</h3>
    <p class="hint">News waits at every station for the next ship out. You didn't wait, so you got here first. Locals pay for word that hasn't reached them yet, and it changes what they believe: peace news can end a border war here.</p>
    ${share.length ? `<ul class="gossip">${share.map(e => `<li>${esc(e.text)}<small>${Math.max(1, Math.round(e.t + newsLag(e.sys, l.sys) - G.day))} days before it would arrive by lightlag${newsPay(e, l.sys) ? '' : ` · ${Math.round(G.day - e.t)} days old: too stale to be worth anything`}</small>${newsPay(e, l.sys) ? btn('share', e.id, 'Tell them') : ''}</li>`).join('')}</ul>` : '<p class="muted">You know nothing they don\'t.</p>'}
    <h3>Hire crew</h3><p class="hint">Free berths: ${free}. Wages are paid daily.</p>
    <ul class="crew">${cands.map(c => `<li><b>${esc(c.name)}</b> <span style="color:${SP[c.sp].color}">${SP[c.sp].name}</span> · ${ROLES[c.role].name}<small>${ROLES[c.role].desc}. Fee ${fmt(c.fee)} cr, ${c.wage} cr/day.</small>${btn('hire', c.id, 'Hire', free < 1 || G.p.credits < c.fee)}</li>`).join('')}
    <li><b>Deckhand</b><small>Fills a bunk, pulls a shift. Fee 120 cr, 5 cr/day.</small>${btn('hand', '', 'Hire', free < 1 || G.p.credits < 120)}</li></ul>
  </div></div>`;
};
ACT.eat = i => {
  const l = UI.loc, f = cuisine(l)[+i], n = Math.max(1, crewCount()), cost = f[1] * n;
  if (G.p.credits < cost) return; G.p.credits -= cost;
  if (f[3] && !pstats().medic && R.chance(0.35)) { G.p.morale = clamp(G.p.morale - f[2], 0, 100); note(R.pick([`The ${f[0].toLowerCase()} did not agree with human biology. Morale −${f[2]}. A medic would have helped.`, `Two of the crew spent the night in the head. The ${f[0].toLowerCase()} was "an experience". Morale −${f[2]}.`])); }
  else { G.p.morale = clamp(G.p.morale + f[2], 0, 100); note(`The crew enjoy ${f[0].toLowerCase()}. Morale +${f[2]}.`); UI.rumors.push(...makeRumors(l, 1).slice(-1)); }
  sfx('cash'); UI.render();
};
ACT.drink = () => { if (G.p.credits < 20) return; G.p.credits -= 20; const r = makeRumors(UI.loc, 1).slice(-1); UI.rumors.push(...r); UI.render(); };
ACT.share = id => {
  const e = G.events.find(x => x.id === id), l = UI.loc; if (!e) return;
  const pay = newsPay(e, l.sys); if (!pay) return;
  (G.told[l.sys] = G.told[l.sys] || {})[e.id] = G.day;
  G.p.credits += pay; G.stats.news++; G.stats.earned += pay; addRep(l.owner, 1.5);
  note(`They pay ${fmt(pay)} cr for the news${e.type === 'peace' ? ' and immediately signal the border fleets to stand down' : e.type === 'war' ? ' and put their fleets on alert' : ''}.`);
  sfx('cash'); UI.render();
};
ACT.hire = id => { const c = crewCands(UI.loc).find(c => c.id === id); if (!c || G.p.credits < c.fee) return; G.p.credits -= c.fee; G.taken[id] = 1; G.p.crew.push({ name: c.name, sp: c.sp, role: c.role }); note(`${c.name} signs on as ${ROLES[c.role].name.toLowerCase()}.`); syncP(); UI.render(); };
ACT.hand = () => { if (G.p.credits < 120) return; G.p.credits -= 120; G.p.hands++; syncP(); UI.render(); };
