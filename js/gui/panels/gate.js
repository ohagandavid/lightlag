'use strict';
// GUI: choosing where a gate leads, and the summary on leaving one.
// A gate's one destination, listed: for a capital ship, to cross where the ring fits or set a
// hyperdrive target where it is too small.
UI.gatePick = function (g) {
  const rows = g.links.map(to => { const L = linkBetween(G.sys, to), c = linkCond(L.key), t = SYS(to), vis = G.visited[to] != null, fit = fitsRing(linkRing(L)); return `<li><b>${esc(t.name)}</b> <small>${L.ly.toFixed(1)} ly · ${plural(L.days, 'day')} · ${vis ? (t.owner ? esc(orgName(t.owner)) : STATUSN[t.status]) : 'uncharted'} · ${GATECLS[linkRing(L)].sz} gate · link <span class="${c < 0.55 ? 'bad' : ''}">${condLabel(c)} ${Math.round(c * 100)}%</span>${fit ? '' : ` · too small for your ship: ${plural(hyperDays(G.sys, to), 'day')} by hyperdrive`}</small>${btn('gatejump', to, fit ? 'Jump' : 'Set hyperdrive target', fit && c <= 0.02)}</li>`; }).join('');
  UI.gateLoc = g;
  UI.show(`<div class="dock small" style="--sp:#c9b6ff"><header class="dh"><div><h2>${esc(g.name)}</h2><p>${GATECLS[g.cls].name} · paired with the ${esc(g.farName || 'far gate')}</p></div></header><section class="body"><p class="hint">${esc(GATECLS[g.cls].desc)} Your transit wards: ${G.p.wards}.</p><ul class="shop">${rows}</ul></section><footer>${btn('closeany', '', 'Cancel [Esc]', false, 'big')}</footer></div>`, 'gate');
};
ACT.gatejump = to => { const g = UI.gateLoc; UI.close(); jump(g, to); };
// Shown when the ship emerges from a gate (if the setting is on); the world waits until it closes.
UI.gatePause = function (t) {
  const nm = id => esc(SYS(id).name), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const rows = [['From', nm(t.from)], ['To', nm(t.to)], ['In transit', pl(t.days, 'day')], ['Arrived', `day ${t.day.toFixed(1)}`],
    ['Wages paid', `${fmt(t.paid)} cr`], ['Rations eaten', `${t.eaten} (${t.food} left)`],
    ['Morale', `${Math.round(t.morale)}${t.morale < t.morale0 - 0.5 ? ` <span class="bad">(was ${Math.round(t.morale0)})</span>` : ''}`],
    ['Credits', `${fmt(t.credits)} cr`]];
  if (t.sleep?.occupied || t.sleep?.hibernating) rows.push(['Sleep', `${t.sleep.occupied} in cryobeds · ${t.sleep.hibernating} hibernating`]);
  if (t.route) rows.push(['Route', `${nm(t.route.dest)}: ${pl(t.route.jumps, 'jump')}, ${pl(t.route.days, 'day')} in gates`]);
  // Damage from a worn or failing link leads the news, in red, and turns the header red.
  const news = [...(t.damage ? [`<li class="damage">${esc(t.damage)}</li>`] : []), ...t.news.map(n => `<li class="news">${esc(n)}</li>`)];
  UI.show(`<div class="dock small${t.damage ? ' hurt' : ''}"><header class="dh"><div><h2>Gate transit</h2><p>${nm(t.from)} → ${nm(t.to)}</p></div></header><section class="body">
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${news.length ? `<h3>News on arrival</h3><ul class="gossip">${news.join('')}</ul>` : ''}
    <p class="hint">To skip this pause, open the menu [Esc] and turn off “Pause on gate exit” under Settings.</p></section>
    <footer>${btn('closeany', '', 'Continue [Enter]', false, 'big')}</footer></div>`, 'transit');
};
listen('gate-choice', g => UI.gatePick(g));
listen('gate-exit', sum => { if (GATEPAUSE.on && !UI.open) UI.gatePause(sum); });
