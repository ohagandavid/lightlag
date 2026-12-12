'use strict';
const $panel = document.getElementById('panel'), $toast = document.getElementById('toast');
const UI = { open: null, loc: null, tab: 'overview', notes: [], rumors: [], tether: false, sub: null };
const TABN = { overview: 'Overview', market: 'Market', cantina: 'Cantina', jobs: 'Jobs', yard: 'Shipyard', outfit: 'Outfitter', services: 'Services' };

UI.show = function (html, kind) { $panel.innerHTML = html; $panel.classList.remove('hide'); UI.open = kind; const f = $panel.querySelector('[autofocus]'); if (f) f.focus(); };
UI.close = function () { $panel.classList.add('hide'); $panel.innerHTML = ''; UI.open = null; };
UI.toast = function (text) { const d = document.createElement('div'); d.textContent = text; $toast.appendChild(d); setTimeout(() => d.remove(), 5200); };
$panel.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const fn = ACT[b.dataset.a]; if (fn) { initAudio(); fn(b.dataset.v, b); } });

const ACT = {};
const btn = (a, v, label, dis = false, cls = '') => `<button data-a="${a}" data-v="${esc(v)}" ${dis ? 'disabled' : ''} class="${cls}">${label}</button>`;
const hz = n => `<span class="hz hz${Math.min(n, 5)}">${n >= 9 ? 'No access' : HAZ[n]} (${n >= 9 ? '?' : n})</span>`;
const ago = d => { d = Math.round(d); return d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`; };

// ================= docking =================
UI.dock = function (l) {
  if (l.type === 'derelict') return UI.derelict(l);
  if (l.type === 'planet' && !l.settle) return UI.land(l);
  if (!l.dock) { msg(`${l.sname}: [ ]  No reply. The Quiet do not receive visitors.`, '#e4e4ea'); return; }
  if (G.rep[l.owner] < -30) { msg(`${l.sname}: Docking refused. The ${SP[l.owner].polity} considers you hostile.`, '#ff9a7a'); return; }
  if (F.ents.some(e => hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < 900)) { msg('Docking clamps refuse to engage while you are under attack.', '#ff9a7a'); return; }
  const st = P.st;
  UI.tether = st.env < l.hazard;
  G.mode = 'dock'; UI.loc = l; UI.tab = 'overview'; UI.notes = [];
  P.vx = P.vy = 0; F.auto = false;
  P.shield = st.maxShield; P.energy = st.energyMax;
  if (!UI.tether) G.p.lastDock = l.id;
  const n = learnNews(l.sys); if (n) UI.notes.push(`${n} news item${n > 1 ? 's' : ''} picked up from the local feeds.`);
  if (!G.codex[l.owner] && l.owner !== 'free') G.codex[l.owner] = 1;
  rememberPrices(l);
  // customs
  if (['human', 'thalm', 'vashti', 'oru'].includes(l.owner) && G.p.cargo.narc && !UI.tether && R.chance(0.4)) {
    const q = G.p.cargo.narc, fine = 300 + q * 40; delete G.p.cargo.narc; G.p.credits = Math.max(0, G.p.credits - fine); G.rep[l.owner] -= 5;
    UI.notes.push(`Customs found ${q} units of dreamspore. Confiscated, fined ${fmt(fine)} cr.`);
  }
  // contracts that end here
  for (const j of G.jobs.slice()) {
    if (['deliver', 'courier', 'passenger'].includes(j.type) && j.to === l.id) completeJob(j, `Contract complete at ${l.sname}.`);
    if (j.type === 'mining' && j.to === l.id && (G.p.cargo[j.good] || 0) >= j.qty) { G.p.cargo[j.good] -= j.qty; if (!G.p.cargo[j.good]) delete G.p.cargo[j.good]; completeJob(j, 'Mining contract delivered.'); }
  }
  // rumours for this visit
  UI.rumors = makeRumors(l, 2);
  if (UI.tether) UI.notes.push(`Interior conditions here (${SP[l.owner].hazText}) exceed your environment tolerance (${st.env} of ${l.hazard} needed). You can only trade through a cargo tether, at worse prices.`);
  sfx('dock'); autosave();
  UI.render();
};
UI.render = function () {
  if (G.mode !== 'dock' || !UI.loc) return;
  const l = UI.loc, st = pstats();
  const tabs = UI.tether ? ['overview', 'market'] : ['overview', 'market', 'cantina', 'jobs'].concat(l.yard ? ['yard'] : [], l.outfit ? ['outfit'] : [], ['services']);
  if (!tabs.includes(UI.tab)) UI.tab = 'overview';
  UI.show(`<div class="dock" style="--sp:${SP[l.owner].color}">
    <header class="dh"><div><h2>${esc(l.sname)}</h2><p>${locType(l)} · ${SP[l.owner].polity} · ${esc(U.sys[l.sys].name)} system</p></div>
      <div class="cr"><b>${fmt(G.p.credits)} cr</b><span>Cargo ${cargoUsed()}/${st.cargo} · Crew ${crewCount()}/${st.berths} · Morale ${Math.round(G.p.morale)}</span></div></header>
    <nav class="tabs">${tabs.map((t, i) => `<button data-a="tab" data-v="${t}" class="${t === UI.tab ? 'on' : ''}">${TABN[t]}<small>${i + 1}</small></button>`).join('')}</nav>
    ${UI.notes.length ? `<div class="notes">${UI.notes.slice(-4).map(n => `<p>${esc(n)}</p>`).join('')}</div>` : ''}
    <section class="body">${TAB[UI.tab](l, st)}</section>
    <footer><span class="day">Day ${G.day.toFixed(1)}</span>${btn('undock', '', 'Undock (Esc)', false, 'big')}</footer></div>`, 'dock');
};
ACT.tab = v => { UI.tab = v; UI.render(); };
ACT.undock = () => {
  const l = UI.loc; UI.close(); G.mode = 'fly';
  const p = locPos(l, G.day), v = locVel(l, G.day), a = Math.atan2(p.y, p.x);
  P.x = p.x + Math.cos(a) * ((l.radius || 30) + 70); P.y = p.y + Math.sin(a) * ((l.radius || 30) + 70); P.vx = v.x + Math.cos(a) * 60; P.vy = v.y + Math.sin(a) * 60; P.a = a;
  UI.loc = null; autosave();
};
function note(t) { UI.notes.push(t); }

const TAB = {};
TAB.overview = (l, st) => {
  const s = U.sys[l.sys], sp = SP[l.owner];
  const flavour = {
    city: 'Domes and towers spread across the surface; shuttles come and go from the orbital tether.',
    colony: 'Pressurised warrens dug into the moon\'s crust, lit like a necklace across the dark side.',
    station: 'A spinning wheel of docks, markets and corridors that smell of recycled air.',
    oneill: 'Inside the cylinder, the land curves up to become the sky. Rivers. Farms. Weather. A city on the far side, overhead.',
    carrier: 'A ship the size of a town, still under way. You dock on the run.',
    outpost: 'Prefab domes bolted onto a hollowed rock. Everyone here is either mining or drinking.',
    concourse: 'A shirt-sleeve visitor ring built for oxygen-breathers, with viewports looking into the native habitat.',
    reef: 'Living gas-bladders lashed into a reef, drifting through storm decks at forty atmospheres.'
  }[l.stype] || '';
  const items = [['Population', fmt(l.pop)], ['Economy', ECON[l.econ].name], ['Exports', ECON[l.econ].prod.map(g => GOOD[g].name).join(', ')], ['Imports', ECON[l.econ].cons.map(g => GOOD[g].name).join(', ')], ['Interior', `${esc(l.stype === 'concourse' ? 'Shirt-sleeve concourse' : sp.hazText)} · ${hz(l.hazard)}`], ['Your standing', repLabel(G.rep[l.owner])]];
  const evs = G.events.filter(e => e.sys === l.sys && evtActive(e) && knows(e, l.sys));
  return `<div class="ov"><div><p class="lead">${esc(flavour)}</p><p>${esc(sp.desc)}</p>
    ${evs.length ? `<h3>Local situation</h3>${evs.map(e => `<p class="ev">${esc(e.text)}</p>`).join('')}` : ''}</div>
    <dl>${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
};
function repLabel(r) { r = Math.round(r); const t = r < -30 ? 'Hostile' : r < -5 ? 'Wary' : r < 15 ? 'Neutral' : r < 50 ? 'Friendly' : 'Honoured'; return `${t} (${r})`; }

// ---------- market ----------
const pm = () => UI.tether ? 1.18 : 1, smul = () => UI.tether ? 0.82 : 1;
const buyP = (l, g, d = 0) => Math.round(priceOf(l, g, d) * pm()), sellP = (l, g, d = 0) => Math.max(1, Math.round(sellPrice(l, g, d) * smul()));
TAB.market = (l, st) => {
  const m = market(l), free = st.cargo - cargoUsed(), E = ECON[l.econ];
  const rows = goodsAt(l).map(g => {
    const b = buyP(l, g), s = sellP(l, g), have = G.p.cargo[g] || 0, stock = Math.floor(m.s[g]);
    let best = null; for (const id in G.seen) { if (id === l.id) continue; const sp = G.seen[id].p[g]; if (sp && (!best || sp > best.p)) best = { p: sp, id, t: G.seen[id].t }; }
    const tag = E.prod.includes(g) ? '<i class="t ex">export</i>' : E.cons.includes(g) ? '<i class="t im">import</i>' : '';
    const ev = evtFactor(l, g) !== 1 ? '<i class="t nw">news</i>' : '';
    const bestTxt = best ? `${fmt(best.p * 0.9)} at ${esc(locById(best.id).sname)} <small>(${ago(G.day - best.t)})</small>` : '<small>none seen</small>';
    return `<tr><td>${GOOD[g].name}${tag}${ev}${GOOD[g].illegal ? '<i class="t il">illegal</i>' : ''}</td><td class="n">${fmt(b)}</td><td class="n">${fmt(s)}</td><td class="n">${stock}</td><td class="n">${have || ''}</td>
      <td class="acts">${btn('buy', g + ':1', '+1', free < 1 || G.p.credits < b || stock < 1)}${btn('buy', g + ':10', '+10', free < 1 || G.p.credits < b || stock < 1)}${btn('buy', g + ':999', 'Max', free < 1 || G.p.credits < b || stock < 1)}
      ${btn('sell', g + ':1', '−1', !have)}${btn('sell', g + ':999', 'All', !have)}</td><td class="best">${bestTxt}</td></tr>`;
  }).join('');
  const unsellable = Object.keys(G.p.cargo).filter(g => !goodsAt(l).includes(g));
  return `<p class="hint">Free hold: ${free}. Prices move as you trade. "Best known" is what you last saw elsewhere; it may be stale by the time you get there.</p>
  <div class="scroll"><table class="mk"><thead><tr><th>Goods</th><th>Buy</th><th>Sell</th><th>Stock</th><th>Hold</th><th></th><th>Best known sale elsewhere</th></tr></thead><tbody>${rows}</tbody></table></div>
  ${unsellable.length ? `<p class="hint">Not traded here: ${unsellable.map(g => GOOD[g].name).join(', ')}.</p>` : ''}`;
};
ACT.buy = v => {
  const [g, n] = v.split(':'), l = UI.loc, st = pstats(), m = market(l); let k = 0, spent = 0;
  for (let i = 0; i < +n; i++) { const p = buyP(l, g); if (G.p.credits < p || cargoUsed() >= st.cargo || m.s[g] < 1) break; G.p.credits -= p; spent += p; m.s[g]--; G.p.cargo[g] = (G.p.cargo[g] || 0) + 1; k++; }
  if (k) sfx('cash'); UI.render();
};
ACT.sell = v => {
  const [g, n] = v.split(':'), l = UI.loc, m = market(l); let k = 0, got = 0;
  for (let i = 0; i < +n; i++) { if (!G.p.cargo[g]) break; const p = sellP(l, g); G.p.credits += p; got += p; m.s[g]++; G.p.cargo[g]--; k++; if (!G.p.cargo[g]) delete G.p.cargo[g]; }
  if (k) { sfx('cash'); G.stats.earned += got; } UI.render();
};

// ---------- cantina ----------
function makeRumors(l, n, extra = []) {
  const out = [];
  const here = G.events.filter(e => knows(e, l.sys)).sort((a, b) => b.t - a.t).slice(0, 4);
  for (const e of here) out.push({ k: 'news', t: e.text, meta: `happened ${ago(G.day - e.t)} in ${U.sys[e.sys].name}, ${U.hops[l.sys][e.sys]} jump${U.hops[l.sys][e.sys] === 1 ? '' : 's'} away${e.sys === l.sys ? '' : `; reached here ${ago(G.day - (e.t + U.nd[e.sys][l.sys]))}`}` });
  const pool = [];
  for (const sp of EMPIRES) if (!G.etiqKnown[sp] && SP[sp].etiq) pool.push({ k: 'tip', sp, t: `A word of advice about the ${SP[sp].name}: ${SP[sp].etiqText}` });
  const der = U.sys.filter(s => U.hops[l.sys][s.id] <= 4).flatMap(s => s.locs.filter(x => (x.type === 'derelict' || x.type === 'anomaly') && !G.hints[x.id] && !G.looted[x.id] && !G.scanned[x.id]));
  for (const d of der.slice(0, 4)) pool.push({ k: 'hint', id: d.id, t: d.type === 'derelict' ? `A prospector swears there's a dead ship drifting in the ${U.sys[d.sys].name} system. "Nobody's been aboard. Yet."` : `Pilots coming through ${U.sys[d.sys].name} report sensor ghosts. Something strange out there.` });
  const others = U.sys.filter(s => U.hops[l.sys][s.id] <= 3 && s.id !== l.sys).flatMap(s => settlements(s.id));
  for (const o of others.slice(0, 6)) { const g = R.pick(ECON[o.econ].cons); pool.push({ k: 'price', t: `They say ${o.sname} in ${U.sys[o.sys].name} always pays well for ${GOOD[g].name.toLowerCase()}.` }); }
  LORE.forEach(t => pool.push({ k: 'lore', t }));
  R.shuffle(pool);
  for (const r of pool.slice(0, n + extra.length)) out.push(r);
  for (const r of out) { if (r.k === 'tip') G.etiqKnown[r.sp] = 1; if (r.k === 'hint') G.hints[r.id] = 1; }
  return out;
}
function cuisine(l) { const sp = SP[l.owner]; const f = sp.food.concat(sp.drink); return l.stype === 'concourse' ? f.concat(SP.human.food.slice(0, 1), SP.human.drink.slice(0, 1)) : f; }
function crewCands(l) {
  const r = RNG(hashStr('crew' + l.id + Math.floor(G.day / 5)));
  const sps = l.stype === 'concourse' ? [l.owner, 'human'] : l.owner === 'free' ? ['human', 'kesh', 'thalm', 'free', 'vashti', 'oru'] : [l.owner, l.owner, 'human'];
  return [0, 1, 2].map(i => {
    const sp = r.pick(sps.filter(s => SP[s].crewNames.length)), role = r.pick(['gunner', 'engineer', 'pilot', 'linguist', 'medic', sp === 'vashti' || sp === 'oru' ? 'linguist' : 'gunner']);
    return { id: `${l.id}/${Math.floor(G.day / 5)}/${i}`, name: r.pick(SP[sp].crewNames), sp, role, fee: Math.round(ROLES[role].fee * r.range(0.8, 1.4)), wage: ROLES[role].wage };
  }).filter(c => !G.taken[c.id]);
}
TAB.cantina = (l, st) => {
  const n = Math.max(1, crewCount());
  const menu = cuisine(l).map((f, i) => `<li><span>${esc(f[0])}${f[3] ? ' <i class="t il">unfamiliar</i>' : ''}</span><span class="n">${fmt(f[1] * n)} cr</span>${btn('eat', i, `Treat the crew (+${f[2]} morale)`, G.p.credits < f[1] * n)}</li>`).join('');
  const share = G.events.filter(e => G.known[e.id] && !knows(e, l.sys) && (e.type === 'war' || e.type === 'peace' || G.day < e.t + e.dur));
  const cands = crewCands(l), free = st.berths - crewCount() - paxCount();
  return `<div class="cols"><div>
    <h3>Kitchen &amp; bar</h3><ul class="menu">${menu || '<li>Nothing your crew can eat.</li>'}</ul>
    <h3>Gossip</h3><ul class="gossip">${UI.rumors.map(r => `<li class="${r.k}">${esc(r.t)}${r.meta ? `<small>${esc(r.meta)}</small>` : ''}</li>`).join('')}</ul>
    ${btn('drink', '', 'Buy a stranger a drink for more gossip (20 cr)', G.p.credits < 20)}
  </div><div>
    <h3>Share your news</h3>
    <p class="hint">News waits at every station for the next ship out. You didn't wait, so you got here first. Locals pay for word that hasn't reached them yet, and it changes what they believe: peace news can end a border war here.</p>
    ${share.length ? `<ul class="gossip">${share.map(e => `<li>${esc(e.text)}<small>${Math.max(1, Math.round(e.t + U.nd[e.sys][l.sys] - G.day))} days before it would arrive by lightlag</small>${btn('share', e.id, 'Tell them')}</li>`).join('')}</ul>` : '<p class="muted">You know nothing they don\'t.</p>'}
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
  const ahead = e.t + U.nd[e.sys][l.sys] - G.day;
  (G.told[l.sys] = G.told[l.sys] || {})[e.id] = G.day;
  const pay = Math.round(clamp(120 + ahead * 28, 100, 1200) / 10) * 10;
  G.p.credits += pay; G.stats.news++; G.stats.earned += pay; G.rep[l.owner] = Math.min(100, G.rep[l.owner] + 1.5);
  note(`They pay ${fmt(pay)} cr for the news${e.type === 'peace' ? ' and immediately signal the border fleets to stand down' : e.type === 'war' ? ' and put their fleets on alert' : ''}.`);
  sfx('cash'); UI.render();
};
ACT.hire = id => { const c = crewCands(UI.loc).find(c => c.id === id); if (!c || G.p.credits < c.fee) return; G.p.credits -= c.fee; G.taken[id] = 1; G.p.crew.push({ name: c.name, sp: c.sp, role: c.role }); note(`${c.name} signs on as ${ROLES[c.role].name.toLowerCase()}.`); syncP(); UI.render(); };
ACT.hand = () => { if (G.p.credits < 120) return; G.p.credits -= 120; G.p.hands++; syncP(); UI.render(); };

// ---------- jobs ----------
function jobTarget(j) { if (j.to) { const t = locById(j.to); return `${t.sname}, ${U.sys[t.sys].name}`; } if (j.sys != null) return U.sys[j.sys].name; return ''; }
TAB.jobs = (l, st) => {
  const jobs = boardJobs(l);
  const free = st.cargo - cargoUsed(), berths = st.berths - crewCount() - paxCount();
  return `<div class="cols"><div><h3>Contract board</h3>
    ${jobs.length ? `<ul class="jobs">${jobs.map(j => {
      const blocked = G.jobs.length >= 6 ? 'Too many contracts' : j.type === 'deliver' && free < j.qty ? `Needs ${j.qty} free hold` : j.type === 'passenger' && berths < j.pax ? `Needs ${j.pax} free berths` : '';
      return `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${esc(j.desc)}</p><small>Deadline: day ${Math.floor(j.deadline)} (${Math.round(j.deadline - G.day)} days)${j.hops ? ` · ${j.hops} jump${j.hops > 1 ? 's' : ''}, ${j.days} days in transit` : ''}</small>${blocked ? `<em>${blocked}</em>` : btn('accept', j.id, 'Accept')}</li>`;
    }).join('')}</ul>` : '<p class="muted">The board is empty. New postings every few days.</p>'}</div>
    <div><h3>Your contracts</h3>${activeJobs()}</div></div>`;
};
function activeJobs(abandon = false) {
  return G.jobs.length ? `<ul class="jobs">${G.jobs.map(j => `<li><b>${cap(j.type)}</b> <span class="n">${fmt(j.pay)} cr</span><p>${esc(j.desc)}</p><small>To: ${esc(jobTarget(j))} · ${Math.max(0, Math.round(j.deadline - G.day))} days left${j.type === 'survey' ? ` · ${j.done}/${j.need} surveyed` : ''}${j.type === 'bounty' && j.spawned ? ` · ${j.left} left` : ''}</small>${btn('route', j.sys != null ? j.sys : locById(j.to).sys, 'Plot route')}${abandon ? btn('abandon', j.id, 'Abandon') : ''}</li>`).join('')}</ul>` : '<p class="muted">None.</p>';
}
ACT.accept = id => {
  const j = boardJobs(UI.loc).find(j => j.id === id); if (!j) return;
  G.taken[id] = 1; G.jobs.push(j);
  note(`Accepted: ${j.desc}`); UI.render();
};
ACT.abandon = id => { const i = G.jobs.findIndex(j => j.id === id); if (i < 0) return; const j = G.jobs[i]; G.jobs.splice(i, 1); if (j.owner && G.rep[j.owner] != null) G.rep[j.owner] -= 3; UI.renderAny(); };
ACT.route = sid => { plotRoute(+sid); if (G.mode === 'dock') { note(`Route plotted to ${U.sys[+sid].name}: ${G.route.length} jump${G.route.length === 1 ? '' : 's'}, ${routeDays()} days in transit.`); } UI.renderAny(); };
// Gate days along the plotted route.
function routeDays() { let d = 0, a = G.sys; for (const b of G.route) { const e = U.adj[a].find(x => x.to === b); if (e) d += e.days; a = b; } return d; }
// Fastest route in gate days (every crossing costs time, wages and rations).
function plotRoute(to) {
  const d = U.sys.map(() => Infinity), prev = {}, done = new Set(); d[G.sys] = 0; prev[G.sys] = -1;
  while (true) {
    let u = -1; for (let i = 0; i < d.length; i++) if (!done.has(i) && d[i] < (u < 0 ? Infinity : d[u])) u = i;
    if (u < 0 || u === to) break; done.add(u);
    for (const e of U.adj[u]) if (d[u] + e.days < d[e.to]) { d[e.to] = d[u] + e.days; prev[e.to] = u; }
  }
  const path = []; let c = to; while (c !== G.sys && c != null && c !== -1) { path.unshift(c); c = prev[c]; }
  G.route = path;
  if (G.mode !== 'dock' && path.length) { const g = U.sys[G.sys].locs.find(l => l.gateTo === path[0]); if (g) F.nav = g; }
  if (!path.length && to === G.sys) { const j = G.jobs.find(j => j.to && locById(j.to).sys === to); if (j) F.nav = locById(j.to); }
}

// ---------- shipyard ----------
TAB.yard = (l, st) => {
  const corps = (SP[l.owner].corps || []).slice();
  if (l.stype === 'concourse' || l.stype === 'oneill') corps.push('halvorsen');
  if (l.owner === 'free') corps.push('halvorsen');
  const list = HULLS.filter(h => corps.includes(h.corp) && h.id !== G.p.hull);
  const trade = tradeIn();
  return `<p class="hint">Your ${HULL[G.p.hull].name} is worth ${fmt(trade)} cr in trade (hull plus fittings that don't transfer). Upgrade levels, weapons and facilities move to the new hull if they fit.</p>
  <div class="ships">${[...new Set(list)].map(h => `<article><canvas class="shipc" data-hull="${h.id}" width="120" height="80"></canvas><div><h3>${h.name}</h3><p class="corp">${CORPS[h.corp].name}: ${esc(CORPS[h.corp].blurb)}</p><p>${esc(h.desc)}</p>
    <ul class="stats"><li>Hull ${h.armor}</li><li>Shields ${h.shield}</li><li>Cargo ${h.cargo}</li><li>Berths ${h.crew} (min ${h.minCrew})</li><li>Hardpoints ${h.ws}</li><li>Facility bays ${h.bays}</li><li>Thrust ${h.acc}</li><li>Top speed ${h.vmax}</li><li>Env rating ${h.env}</li></ul>
    <p class="n">${fmt(h.price)} cr · after trade-in ${fmt(Math.max(0, h.price - trade))} cr</p>${btn('buyship', h.id, 'Buy', G.p.credits < h.price - trade)}</div></article>`).join('') || '<p class="muted">No hulls on offer here.</p>'}</div>`;
};
function tradeIn() { const p = G.p; return Math.round(HULL[p.hull].price * 0.6 + p.pods * 450 + p.quarters * 600); }
ACT.buyship = id => {
  const h = HULL[id], p = G.p, cost = h.price - tradeIn();
  if (p.credits < cost) return;
  const used = Object.values(p.cargo).reduce((a, b) => a + b, 0) + G.jobs.filter(j => j.type === 'deliver').reduce((a, j) => a + j.qty, 0);
  if (used > h.cargo) { note(`Your cargo (${used}) won't fit in the ${h.name} (${h.cargo}). Sell some first.`); return UI.render(); }
  if (crewCount() + paxCount() > h.crew) { note(`Your crew and passengers won't fit in ${h.crew} berths.`); return UI.render(); }
  p.credits -= cost;
  let refund = 0;
  while (p.weapons.length > h.ws) refund += WEAPONS[p.weapons.pop()].price * 0.5;
  while (p.mods.length > h.bays) refund += FAC[p.mods.pop()].price * 0.5;
  p.credits += Math.round(refund);
  p.hull = id; p.pods = 0; p.quarters = 0; p.armor = null; p.shield = null; p.cd = [];
  syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield;
  note(`You take the helm of your new ${h.name}.${refund ? ` Fittings that didn't fit were sold for ${fmt(refund)} cr.` : ''}`);
  G.log.unshift({ d: G.day, text: `Bought a ${h.name}.` }); sfx('cash'); UI.render();
};

// ---------- outfitter ----------
TAB.outfit = (l, st) => {
  const p = G.p, h = HULL[p.hull], pw = powerInfo();
  const up = Object.entries(UPG).map(([k, u]) => { const lv = p.lv[k], pr = upgPrice(k, lv); return `<li><b>${u.name}</b> <span class="pips">${'●'.repeat(lv)}${'○'.repeat(5 - lv)}</span><small>${u.desc}</small>${lv < 5 ? btn('upg', k, `Mk ${lv + 1}: ${fmt(pr)} cr`, p.credits < pr) : '<em>Maxed</em>'}</li>`; }).join('');
  const slots = Array.from({ length: h.ws }, (_, i) => p.weapons[i] ? `<li><b>${WEAPONS[p.weapons[i]].name}</b>${btn('unw', i, `Remove (+${fmt(WEAPONS[p.weapons[i]].price / 2)})`)}</li>` : '<li class="muted">Empty hardpoint</li>').join('');
  const wl = Object.entries(WEAPONS).map(([k, w]) => `<li><b>${w.name}</b><small>${w.dmg} dmg · ${(1 / w.rate).toFixed(1)}/s · range ${w.range}${w.homing ? ' · homing' : ''}${w.mine > 2 ? ' · mining' : ''}${w.sm > 1.5 ? ' · shield-breaker' : ''}${w.am > 1.3 ? ' · armor-piercing' : ''} · ${w.energy} power/shot</small>${btn('buyw', k, `${fmt(w.price)} cr`, p.weapons.length >= h.ws || p.credits < w.price)}</li>`).join('');
  const fac = Object.entries(FAC).map(([k, f]) => p.mods.includes(k) ? `<li><b>${f.name}</b> <i class="t ex">installed</i><small>${f.desc}</small>${btn('unf', k, `Remove (+${fmt(f.price / 2)})`)}</li>` : `<li><b>${f.name}</b><small>${f.desc}</small>${btn('buyf', k, `${fmt(f.price)} cr`, p.mods.length >= h.bays || p.credits < f.price)}</li>`).join('');
  const podP = 900 * (p.pods + 1), qP = 1200 * (p.quarters + 1);
  return `<div class="pw"><b>Power</b> output ${pw.out.toFixed(1)} · draw ${pw.draw.toFixed(1)} · <span class="${pw.eff < 1 ? 'bad' : 'good'}">${Math.round(pw.eff * 100)}% efficiency</span><small>Below 100%, shields and weapon capacitors recharge slower. Upgrade the reactor to feed more systems.</small></div>
  <div class="cols"><div><h3>Systems</h3><ul class="shop">${up}
    <li><b>Cargo pods</b> <span class="pips">${p.pods}/8</span><small>+10 cargo each</small>${p.pods < 8 ? btn('pod', '', `${fmt(podP)} cr`, p.credits < podP) : '<em>Maxed</em>'}</li>
    <li><b>Crew quarters</b> <span class="pips">${p.quarters}/5</span><small>+2 berths each</small>${p.quarters < 5 ? btn('quart', '', `${fmt(qP)} cr`, p.credits < qP) : '<em>Maxed</em>'}</li></ul>
    <h3>Hardpoints (${p.weapons.length}/${h.ws})</h3><ul class="shop">${slots}</ul></div>
  <div><h3>Weapons</h3><ul class="shop">${wl}</ul><h3>Facilities (${p.mods.length}/${h.bays} bays)</h3><ul class="shop">${fac}</ul></div></div>`;
};
const spend = n => { if (G.p.credits < n) return false; G.p.credits -= n; sfx('cash'); return true; };
ACT.upg = k => { if (G.p.lv[k] < 5 && spend(upgPrice(k, G.p.lv[k]))) { G.p.lv[k]++; syncP(); P.shield = P.st.maxShield; if (k === 'armor') P.armor = P.st.maxArmor; } UI.render(); };
ACT.pod = () => { if (spend(900 * (G.p.pods + 1))) G.p.pods++; syncP(); UI.render(); };
ACT.quart = () => { if (spend(1200 * (G.p.quarters + 1))) G.p.quarters++; syncP(); UI.render(); };
ACT.buyw = k => { if (G.p.weapons.length < HULL[G.p.hull].ws && spend(WEAPONS[k].price)) G.p.weapons.push(k); UI.render(); };
ACT.unw = i => { const w = G.p.weapons.splice(+i, 1)[0]; if (w) G.p.credits += WEAPONS[w].price / 2; UI.render(); };
ACT.buyf = k => { if (G.p.mods.length < HULL[G.p.hull].bays && !G.p.mods.includes(k) && spend(FAC[k].price)) G.p.mods.push(k); syncP(); UI.render(); };
ACT.unf = k => { const i = G.p.mods.indexOf(k); if (i >= 0) { G.p.mods.splice(i, 1); G.p.credits += FAC[k].price / 2; } syncP(); UI.render(); };

// ---------- services ----------
TAB.services = (l, st) => {
  const dmg = Math.max(0, st.maxArmor - P.armor), rc = Math.ceil(dmg * 3), data = G.p.data || 0, dmul = l.econ === 'research' ? 1.3 : 1;
  return `<ul class="shop">
    <li><b>Hull repair</b><small>${Math.round(P.armor)}/${Math.round(st.maxArmor)} integrity. Shields and power recharge free while docked.</small>${btn('repair', '', dmg > 0 ? `Repair: ${fmt(rc)} cr` : 'Hull intact', dmg <= 0 || G.p.credits < 1)}</li>
    <li><b>Cartography office</b><small>Sell exploration, survey and anomaly data.${dmul > 1 ? ' Research stations pay 30% more.' : ''}</small>${btn('selldata', '', data ? `Sell for ${fmt(data * dmul)} cr` : 'No data to sell', !data)}</li>
    <li><b>Rest</b><small>Shore leave lifts morale. Time passes and news keeps arriving at lightlag speed.</small>${btn('rest', '1', 'Rest 1 day (+4 morale)')}${btn('rest', '5', 'Rest 5 days (+12 morale)')}</li>
    <li><b>Save</b><small>The game also saves automatically when you dock, undock and jump.</small>${btn('save', '', 'Save now')}</li></ul>`;
};
ACT.repair = () => { const st = pstats(); const dmg = st.maxArmor - P.armor; const pts = Math.min(dmg, G.p.credits / 3); G.p.credits -= Math.ceil(pts * 3); P.armor += pts; sfx('cash'); UI.render(); };
ACT.selldata = () => { const v = Math.round((G.p.data || 0) * (UI.loc.econ === 'research' ? 1.3 : 1)); G.p.credits += v; G.stats.earned += v; G.p.data = 0; note(`Data sold for ${fmt(v)} cr.`); sfx('cash'); UI.render(); };
ACT.rest = n => { for (let i = 0; i < +n; i++) { G.day += 1; dailyTick(); } G.p.morale = clamp(G.p.morale + (+n === 1 ? 4 : 12), 0, 100); const k = learnNews(UI.loc.sys); note(`You rest ${n} day${+n > 1 ? 's' : ''}.${k ? ` ${k} new item${k > 1 ? 's' : ''} of news arrived.` : ''}`); UI.rumors = makeRumors(UI.loc, 2); rememberPrices(UI.loc); UI.render(); };
ACT.save = () => { autosave(true); };

// ================= landing (no settlement) =================
const EXPO = { barren: ['ore', 'iso'], frozen: ['water', 'crystal'], desert: ['ore', 'crystal'], volcanic: ['iso', 'metal'], toxic: ['iso', 'data'], temperate: ['food', 'delic', 'protein'], ocean: ['food', 'protein', 'water'] };
UI.land = function (l) {
  const st = pstats(), ok = st.env >= l.hazard, last = G.expo[l.id], ready = last == null || G.day - last > 20;
  G.mode = 'dock'; UI.loc = null; P.vx = P.vy = 0; F.auto = false;
  UI.show(`<div class="dock small" style="--sp:#9fb3c8"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${locType(l)} · ${esc(U.sys[l.sys].name)} system · uninhabited</p></div></header>
    <section class="body"><p class="lead">${esc(PK[l.kind].ht)}.</p><dl><dt>Hazard</dt><dd>${hz(l.hazard)}</dd><dt>Your tolerance</dt><dd>${st.env}</dd><dt>Surveyed</dt><dd>${G.surveyed[l.id] ? 'Yes' : 'No: scan from orbit with C'}</dd></dl>
    ${ok ? (ready ? `<p>Send a landing party to prospect the surface. It takes half a day. ${st.medic ? 'Your medical staff will stand by.' : 'Without a medic or medbay, injuries are more likely.'}</p>${btn('expedition', l.id, 'Send landing party', false, 'big')}` : '<p class="muted">Your crew already picked this site over recently.</p>')
      : `<p class="bad">Surface conditions exceed your environment tolerance (${st.env} of ${l.hazard} needed). Env-suit lockers, hardsuit bays and pressure-rated hulls raise it.</p>`}
    <div id="expo"></div></section><footer>${btn('leave', '', 'Lift off (Esc)', false, 'big')}</footer></div>`, 'land');
};
ACT.expedition = id => {
  const l = locById(id), st = pstats(), r = R;
  G.expo[id] = G.day; G.day += 0.5;
  const risk = clamp(0.08 + l.hazard * 0.07 - (st.env - l.hazard) * 0.05, 0.03, 0.5) * (st.medic ? 0.5 : 1);
  const out = [];
  if (r.f() < risk) { G.p.morale = clamp(G.p.morale - 10, 0, 100); if (G.p.hands > 0 && r.chance(0.3) && !st.medic) { G.p.hands--; out.push('A deckhand was lost in a suit breach. The crew are shaken (morale −10).'); } else out.push('A crew member was injured; they will recover (morale −10).'); }
  const free = () => st.cargo - cargoUsed();
  for (const g of EXPO[l.kind] || ['ore']) { const q = Math.min(free(), r.int(1, 6) + l.hazard); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`Recovered ${q} ${GOOD[g].name.toLowerCase()}.`); } }
  if (r.chance(0.05 + l.hazard * 0.02) && free() > 0) { G.p.cargo.artifact = (G.p.cargo.artifact || 0) + 1; out.push('The party found something buried that nobody here made. 1 xeno-artifact.'); }
  if (!G.surveyed[id]) { G.surveyed[id] = G.day; const v = Math.round((100 + l.hazard * 70) * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + v; out.push(`Ground survey data +${v} cr.`); for (const j of G.jobs) if (j.type === 'survey' && j.sys === l.sys) { j.done++; if (j.done >= j.need) completeJob(j, 'Survey contract fulfilled.'); } }
  sfx('pick');
  $panel.querySelector('#expo').innerHTML = `<h3>Expedition report</h3>${out.map(t => `<p>${esc(t)}</p>`).join('')}`;
  $panel.querySelector('[data-a=expedition]').remove();
};
ACT.leave = () => { UI.close(); G.mode = 'fly'; };

// ================= derelicts =================
UI.derelict = function (l) {
  G.mode = 'dock'; UI.loc = null; P.vx = P.vy = 0; F.auto = false;
  let body;
  if (G.looted[l.id]) body = '<p class="muted">Stripped to the frames. Someone (you) got here first.</p>';
  else {
    G.looted[l.id] = G.day; G.hints[l.id] = 1;
    const r = RNG(l.seed), out = [], t = l.tier || 1, st = pstats();
    const add = (g, q) => { q = Math.min(q, st.cargo - cargoUsed()); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`${q} ${GOOD[g].name.toLowerCase()}`); } };
    const cr = r.int(300, 1500) * t; G.p.credits += cr; out.push(`${fmt(cr)} cr in a captain's strongbox`);
    add(r.pick(['mach', 'elec', 'data', 'meds']), r.int(2, 8) * t);
    if (r.chance(0.3 * t)) add('artifact', 1);
    const dv = Math.round(400 * t * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + dv; out.push(`flight recorder data worth ${dv} cr`);
    const story = r.pick(['The log ends mid-sentence: "the gate is taking longer than it should—"', 'Every seat on the bridge is occupied by a suit. Every suit is empty.', 'A Kesh brood-pod, hatched and abandoned. The young left on their own.', 'The crew died of old age. The ship was still in gate transit when it happened.', 'Scratched into the airlock: WE HEARD THE WAR ENDED. TOO LATE.', 'Someone left a meal on the table, half eaten, sixty years ago.']);
    let trap = '';
    if (r.chance(0.3)) { trap = 'Proximity alarm: it was bait. Raiders closing in!'; for (let i = 0; i < 2 + t; i++) spawnNPC('raider', 'raider', { x: P.x + R.range(-900, 900), y: P.y + R.range(800, 1200) }); }
    else if (r.chance(0.25)) { trap = 'Something was nesting in the hull. It is awake now.'; for (let i = 0; i < 2; i++) { const e = spawnNPC('fauna', 'fauna', { x: P.x + R.range(-300, 300), y: P.y + R.range(300, 600) }); e.angry = 40; } }
    body = `<p class="lead">${esc(story)}</p><h3>Salvage</h3><p>${out.map(esc).join(' · ')}</p>${trap ? `<p class="bad">${trap}</p>` : ''}`;
    G.log.unshift({ d: G.day, text: `Boarded ${l.name} in ${U.sys[l.sys].name}.` });
    sfx('pick');
  }
  UI.show(`<div class="dock small" style="--sp:#888"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${esc(U.sys[l.sys].name)} system</p></div></header><section class="body">${body}</section><footer>${btn('leave', '', 'Cast off (Esc)', false, 'big')}</footer></div>`, 'land');
};

// ================= death =================
const deathCost = () => Math.round(HULL[G.p.hull].price * diff().deductible);
UI.death = function () {
  const l = locById(G.p.lastDock), cost = deathCost();
  UI.show(`<div class="dock small" style="--sp:#ff6a5a"><header class="dh"><div><h2>Ship lost</h2><p>Day ${G.day.toFixed(1)}</p></div></header><section class="body">
    <p class="lead">The escape pod's beacon is picked up by a passing hauler. You wake in the infirmary at ${esc(l.sname)}.</p>
    <p>Halvorsen Mutual will replace your ${HULL[G.p.hull].name} for a ${fmt(cost)} cr deductible${G.p.credits < cost ? ', which you can\'t pay. They issue you a used Wren Skiff instead' : ''}. Your cargo and any freight or passenger contracts are gone.</p></section>
    <footer>${btn('respawn', '', 'Accept the payout', false, 'big')}</footer></div>`, 'death');
};
ACT.respawn = () => {
  const l = locById(G.p.lastDock), p = G.p, cost = deathCost();
  p.cargo = {}; G.jobs = G.jobs.filter(j => j.type !== 'deliver' && j.type !== 'passenger');
  if (p.credits >= cost) p.credits -= cost; else { p.hull = 'skiff'; p.weapons = p.weapons.slice(0, 1); p.mods = p.mods.slice(0, 1); p.pods = 0; p.quarters = 0; while (crewCount() > HULL.skiff.crew) { if (p.hands) p.hands--; else p.crew.pop(); } }
  p.armor = null; p.shield = null; p.morale = clamp(p.morale - 15, 0, 100); F.dead = false;
  UI.close(); G.mode = 'fly';
  enterSystem(l.sys); const lp = locPos(l, G.day); P.x = lp.x + 150; P.y = lp.y; syncP();
  UI.dock(l);
};

// ================= galaxy map =================
const $side = document.getElementById('side');
UI.mapOpen = function () { G.mode = 'map'; MAP.sel = G.sys; UI.mapSide(); $side.classList.remove('hide'); };
UI.mapClose = function () { G.mode = 'fly'; $side.classList.add('hide'); };
UI.mapSide = function () {
  const s = U.sys[MAP.sel], vis = G.visited[s.id] != null, near = isNear(s.id);
  const known = G.events.filter(e => G.known[e.id] && e.sys === s.id).sort((a, b) => b.t - a.t).slice(0, 5);
  const setl = vis ? s.locs.filter(l => l.settle) : [];
  const lag = U.nd[G.sys][s.id], trip = U.dd[G.sys][s.id], hops = U.hops[G.sys][s.id];
  const jobs = G.jobs.filter(j => j.sys === s.id || (j.to && locById(j.to).sys === s.id));
  const owner = s.owner && (vis || near) ? `<span style="color:${SP[s.owner].color}">${SP[s.owner].polity}${s.capital ? ' (capital)' : ''}</span>` : s.owner ? 'Unknown' : (vis ? 'Unclaimed' : 'Unknown');
  $side.innerHTML = `<h2>${esc(s.name)}</h2><p>${owner} · ${vis ? s.star.n : 'uncharted'}</p>
    <dl><dt>Jumps from here</dt><dd>${hops}</dd><dt>Transit</dt><dd>${Math.round(trip)} days in gates by the fastest route</dd><dt>Lightlag</dt><dd>${Math.round(lag)} days for news to travel here from ${esc(U.sys[G.sys].name)}</dd>
    ${vis ? `<dt>Visited</dt><dd>day ${Math.floor(G.visited[s.id])}</dd>` : ''}${s.den && vis ? '<dt>Danger</dt><dd class="bad">Ashen Wake den</dd>' : ''}</dl>
    ${G.route.length && G.route[G.route.length - 1] === s.id ? sbtn('clearroute', '', 'Clear route') : s.id !== G.sys ? sbtn('route', s.id, 'Plot route here') : ''}
    ${jobs.length ? `<h3>Your contracts here</h3>${jobs.map(j => `<p>${esc(j.desc)}</p>`).join('')}` : ''}
    <h3>News you know</h3>${known.length ? known.map(e => `<p class="ev">${esc(e.text)}<small>happened ${ago(G.day - e.t)}${evtActive(e) ? ', probably still going on' : e.dur ? ', probably over' : ''}</small></p>`).join('') : '<p class="muted">Nothing.</p>'}
    ${setl.length ? `<h3>Settlements</h3>${setl.map(l => `<p><b style="color:${SP[l.owner].color}">${esc(l.sname)}</b><small>${locType(l)} · ${ECON[l.econ].name}${G.seen[l.id] ? ` · prices seen ${ago(G.day - G.seen[l.id].t)}` : ''}${!l.dock ? ' · no docking' : ''}</small></p>`).join('')}` : vis ? '<p class="muted">No settlements. More stars than minds to visit them.</p>' : ''}`;
};
const sbtn = (a, v, l) => `<button data-a="${a}" data-v="${v}">${l}</button>`;
$side.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'route') { plotRoute(+b.dataset.v); } if (b.dataset.a === 'clearroute') G.route = []; UI.mapSide(); });
UI.renderAny = function () { if (UI.open === 'dock') UI.render(); else if (UI.open === 'ship') UI.ship(UI.sub); else if (G.mode === 'map') UI.mapSide(); };

// ================= ship / codex / menu =================
UI.ship = function (sub = 'ship') {
  UI.sub = sub; const p = G.p, h = HULL[p.hull], st = pstats(), pw = powerInfo();
  const tabs = { ship: 'Ship', cargo: 'Cargo', crew: 'Crew', jobs: 'Contracts', news: 'News', codex: 'Codex', log: 'Log' };
  let body = '';
  if (sub === 'ship') body = `<div class="cols"><div><canvas class="shipc" data-hull="${p.hull}" width="160" height="110"></canvas><h3>${h.name}</h3><p class="corp">${CORPS[h.corp].name}</p><p>${esc(h.desc)}</p>
    <h3>Weapons</h3><p>${p.weapons.map(w => WEAPONS[w].name).join(', ') || 'None'}</p><h3>Facilities</h3><p>${p.mods.map(f => FAC[f].name).join(', ') || 'None'}</p></div>
    <dl><dt>Hull</dt><dd>${Math.round(P.armor)}/${Math.round(st.maxArmor)}</dd><dt>Shields</dt><dd>${Math.round(st.maxShield)} (+${st.shieldRegen.toFixed(1)}/s)</dd><dt>Power</dt><dd>${pw.out.toFixed(0)} out / ${pw.draw.toFixed(1)} draw (${Math.round(pw.eff * 100)}%)</dd>
    <dt>Thrust / top speed</dt><dd>${Math.round(st.acc)} / ${Math.round(st.vmax)}</dd><dt>Radar / scan</dt><dd>${Math.round(st.radar)} / ${Math.round(st.scan)}</dd><dt>Cargo</dt><dd>${cargoUsed()}/${st.cargo}</dd><dt>Berths</dt><dd>${crewCount()} crew + ${paxCount()} passengers / ${st.berths}</dd>
    <dt>Environment tolerance</dt><dd>${st.env}</dd><dt>Translation</dt><dd>${Math.round(st.xlat * 100)}%</dd><dt>Exploration data</dt><dd>${fmt(p.data || 0)} cr</dd>
    <dt>Systems charted</dt><dd>${G.stats.systems} of ${U.sys.length}</dd><dt>Kills · contracts · surveys</dt><dd>${G.stats.kills} · ${G.stats.jobs} · ${G.stats.surveys}</dd></dl></div>`;
  if (sub === 'cargo') { const ks = Object.keys(p.cargo); body = ks.length ? `<ul class="shop">${ks.map(g => `<li><b>${GOOD[g].name}</b> <span class="n">${p.cargo[g]}</span>${btn('jet', g, 'Jettison all')}</li>`).join('')}</ul>` : '<p class="muted">Hold empty.</p>'; body += `<p class="hint">Food staples, synth-protein and delicacies in the hold feed your crew: about one unit per four people a day.</p>`; }
  if (sub === 'crew') body = `<p>Morale ${Math.round(p.morale)}. Low morale weakens everything; feed them, pay them, treat them at cantinas.</p><ul class="crew">${p.crew.map((c, i) => `<li><b>${esc(c.name)}</b> <span style="color:${SP[c.sp].color}">${SP[c.sp].name}</span> · ${ROLES[c.role].name}<small>${ROLES[c.role].desc} · ${ROLES[c.role].wage} cr/day</small>${btn('dismiss', i, 'Dismiss')}</li>`).join('')}<li><b>${p.hands} deckhand${p.hands === 1 ? '' : 's'}</b><small>5 cr/day each. Minimum crew for this hull: ${h.minCrew}, counting you.</small>${btn('dismisshand', '', 'Dismiss one', !p.hands)}</li></ul>`;
  if (sub === 'jobs') body = activeJobs(true);
  if (sub === 'news') { const ev = G.events.filter(e => G.known[e.id]).sort((a, b) => b.t - a.t).slice(0, 30); body = `<p class="hint">Everything here arrived at the speed of ships, or with you. Ages are from when it happened, not when you heard.</p><ul class="gossip">${ev.map(e => `<li>${esc(e.text)}<small>${U.sys[e.sys].name} · happened ${ago(G.day - e.t)} · you heard ${ago(G.day - G.known[e.id])}${e.dur ? (evtActive(e) ? ' · likely ongoing' : ' · likely over') : ''}</small></li>`).join('')}</ul>`; }
  if (sub === 'codex') body = `<ul class="codex">${['human', 'vashti', 'kesh', 'oru', 'thalm', 'quiet', 'free', 'raider', 'fauna'].map(k => G.codex[k] || k === 'raider' || k === 'fauna' ? `<li style="--sp:${SP[k].color}"><h3>${SP[k].polity || SP[k].name}</h3><p>${esc(SP[k].desc)}</p>${SP[k].etiq ? `<p class="${G.etiqKnown[k] ? 'tip' : 'muted'}">${G.etiqKnown[k] ? esc(SP[k].etiqText) : 'Etiquette: unknown. Ask around in cantinas, or learn the hard way.'}</p>` : ''}${G.rep[k] != null && k !== 'raider' ? `<small>Standing: ${repLabel(G.rep[k])}</small>` : ''}</li>` : `<li class="muted"><h3>Unknown species</h3><p>Not yet contacted.</p></li>`).join('')}</ul>`;
  if (sub === 'log') body = `<ul class="gossip">${G.log.map(l => `<li${l.kind ? ` class="${l.kind}"` : ''}>${esc(l.text)}<small>day ${l.d.toFixed(1)}</small></li>`).join('') || '<li class="muted">Empty.</li>'}</ul>`;
  UI.show(`<div class="dock"><header class="dh"><div><h2>Captain's console</h2><p>${fmt(p.credits)} cr · day ${G.day.toFixed(1)}</p></div></header>
    <nav class="tabs">${Object.entries(tabs).map(([k, v]) => `<button data-a="stab" data-v="${k}" class="${k === sub ? 'on' : ''}">${v}</button>`).join('')}</nav>
    <section class="body">${body}</section><footer>${btn('closeany', '', 'Close (Esc)', false, 'big')}</footer></div>`, 'ship');
  drawShipCanvases();
};
ACT.stab = v => UI.ship(v);
ACT.jet = g => { const q = G.p.cargo[g]; delete G.p.cargo[g]; if (G.mode === 'fly') dropPick(P.x - Math.cos(P.a) * 30, P.y - Math.sin(P.a) * 30, g, q); UI.ship('cargo'); };
ACT.dismiss = i => { G.p.crew.splice(+i, 1); syncP(); UI.ship('crew'); };
ACT.dismisshand = () => { if (G.p.hands) G.p.hands--; UI.ship('crew'); };
ACT.closeany = () => { UI.close(); };

function drawShipCanvases() {
  for (const c of $panel.querySelectorAll('canvas.shipc')) {
    const h = HULL[c.dataset.hull], g = c.getContext('2d'), sc = Math.min(c.width, c.height) * 0.32;
    g.clearRect(0, 0, c.width, c.height);
    g.translate(c.width / 2, c.height / 2); g.rotate(-0.5);
    g.beginPath(); SHAPES[h.shape].forEach(([x, y], i) => i ? g.lineTo(x * sc, y * sc) : g.moveTo(x * sc, y * sc)); g.closePath();
    g.fillStyle = h.col; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
const _render = UI.render; UI.render = function () { _render(); drawShipCanvases(); };

UI.menu = function () {
  let has = false; try { has = !!localStorage.getItem(SAVE_KEY); } catch (e) { }
  UI.show(`<div class="dock small"><header class="dh"><div><h2>Paused</h2><p>Day ${G.day.toFixed(1)} · ${esc(U.sys[G.sys].name)}</p></div></header><section class="body menu-b">
    ${btn('closeany', '', 'Resume', false, 'big')}${btn('help', '', 'Controls & how to play')}${btn('save', '', 'Save game')}${btn('loadgame', '', 'Load last save', !has)}
    ${btn('export', '', 'Export save as text')}${btn('import', '', 'Import save from text')}${btn('newgame', '', 'New game')}
    <h3>Settings</h3>${btn('mute', '', AUDIO.muted ? 'Sound: off' : 'Sound: on')}
    ${btn('difficulty', '', `Difficulty: ${diff().name}`)}
    ${btn('gatepause', '', `Pause on gate exit: ${GATEPAUSE.on ? 'on' : 'off'}`)}
    <div id="io"></div></section></div>`, 'menu');
};
ACT.loadgame = () => { if (loadGame()) UI.close(); };
ACT.export = () => { const t = btoa(unescape(encodeURIComponent(JSON.stringify(G)))); $panel.querySelector('#io').innerHTML = `<p class="hint">Copy this text somewhere safe. Paste it into Import on any machine.</p><textarea readonly rows="5">${t}</textarea>${btn('copy', '', 'Copy')}`; };
ACT.copy = () => { const ta = $panel.querySelector('textarea'); ta.select(); navigator.clipboard && navigator.clipboard.writeText(ta.value).then(() => UI.toast('Copied.'), () => UI.toast('Select the text and copy it manually.')); };
ACT.import = () => { $panel.querySelector('#io').innerHTML = `<textarea rows="5" placeholder="Paste exported save text"></textarea>${btn('doimport', '', 'Load this save')}`; };
ACT.doimport = () => { try { const t = $panel.querySelector('textarea').value.trim(); const g = JSON.parse(decodeURIComponent(escape(atob(t)))); applySave(g); UI.close(); UI.toast('Save imported.'); } catch (e) { UI.toast('That doesn\'t look like a Lightlag save.'); } };
ACT.mute = () => { setSound(AUDIO.muted); UI.menu(); };
ACT.gatepause = () => { GATEPAUSE.on = !GATEPAUSE.on; try { localStorage.setItem('lightlag.gatepause', GATEPAUSE.on ? '1' : '0'); } catch (e) { } UI.menu(); };
// Shown when the ship emerges from a gate (if the setting is on); the world waits until it closes.
UI.gatePause = function (t) {
  const nm = id => esc(U.sys[id].name), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const rows = [['From', nm(t.from)], ['To', nm(t.to)], ['In transit', pl(t.days, 'day')], ['Arrived', `day ${t.day.toFixed(1)}`],
    ['Wages paid', `${fmt(t.paid)} cr`], ['Rations eaten', `${t.eaten} (${t.food} left)`],
    ['Morale', `${Math.round(t.morale)}${t.morale < t.morale0 - 0.5 ? ` <span class="bad">(was ${Math.round(t.morale0)})</span>` : ''}`],
    ['Credits', `${fmt(t.credits)} cr`]];
  if (t.route) rows.push(['Route', `${nm(t.route.dest)}: ${pl(t.route.jumps, 'jump')}, ${pl(t.route.days, 'day')} in gates`]);
  UI.show(`<div class="dock small"><header class="dh"><div><h2>Gate transit</h2><p>${nm(t.from)} → ${nm(t.to)}</p></div></header><section class="body">
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${t.news.length ? `<h3>News on arrival</h3><ul class="gossip">${t.news.map(n => `<li class="news">${esc(n)}</li>`).join('')}</ul>` : ''}
    <p class="hint">Paused. This can be turned off in the menu (Esc), under Settings.</p></section>
    <footer>${btn('closeany', '', 'Continue (Enter)', false, 'big')}</footer></div>`, 'gate');
};
ACT.difficulty = () => { const ks = Object.keys(DIFFICULTY); setDifficulty(ks[(ks.indexOf(difficulty) + 1) % ks.length]); UI.menu(); };
ACT.newgame = () => UI.intro(true);
ACT.help = () => UI.help();
UI.help = function () {
  const keys = [['W / ↑', 'Thrust'], ['A D / ← →', 'Turn'], ['S / ↓', 'Brake'], ['Shift', 'Afterburner (drains power)'], ['Space / left click', 'Fire all weapons'], ['V', 'Toggle mouse aim'], ['E', 'Dock, land or board'], ['J', 'Jump through a gate'], ['N', 'Cycle nav target'], ['Z', 'Autopilot to nav target'], ['Tab / R', 'Cycle target / nearest hostile'], ['H', 'Hail target or nearest ship'], ['C', 'Scan a world, anomaly or ship'], ['M', 'Gate map'], ['I', 'Captain\'s console'], ['Wheel or + −', 'Zoom'], ['Esc', 'Menu / close']];
  UI.show(`<div class="dock"><header class="dh"><div><h2>How to play</h2><p>Lightlag</p></div></header><section class="body"><div class="cols"><div>
    <h3>Controls</h3><dl class="keys">${keys.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div><div>
    <h3>The lightlag</h3><p>Every ship, yours included, spends days in the throat of a gate. There is no faster signal: news rides in the holds of ordinary ships, and at every station it waits for the next one heading out. So each system lives in its own out-of-date world, and famines, festivals, wars and treaties ripple across the network over weeks.</p>
    <p>A captain who leaves at once beats the news. Hear about a famine, sail that hour with food. Carry word of a peace treaty to a border still fighting. Sell fresh news in cantinas. Take courier contracts. Time spent in gates is paid for: the crew eat and draw wages every day of a crossing.</p>
    <h3>Getting by</h3><p>Trade goods between economies, mine asteroids (shoot them, fly over the pieces), haul contracts, hunt raiders, and survey unclaimed systems for the cartographers. Feed your crew: they eat food from your hold.</p>
    <h3>Other minds</h3><p>Each species has its own etiquette, and translators don't always help. Slips can turn a friendly ship hostile. Hail (H) to apologise. Learn the customs in cantinas, or the hard way. Some habitats are too cold, wet or crushing for you to board without environment gear.</p></div></div></section>
    <footer>${btn(G && G.mode ? 'closeany' : 'introback', '', 'Back', false, 'big')}</footer></div>`, 'help');
};

UI.intro = function (fromMenu = false) {
  let has = false; try { has = !!localStorage.getItem(SAVE_KEY); } catch (e) { }
  UI.show(`<div class="intro"><h1>Lightlag</h1><p class="sub">A space trading and combat game among gates, other minds, and slow news</p>
    <p>Gates ring every star. Crossing one takes days, held in the throat of the gate while the universe moves on.</p>
    <p>No signal is faster than a ship, so news crawls between stars in cargo holds, waiting at every station for the next ride out. Leave the moment you hear something and you'll arrive ahead of it.</p>
    <div class="row">${has && !fromMenu ? btn('continue', '', 'Continue', false, 'big') : ''}${btn('start', '', 'New game', false, has && !fromMenu ? '' : 'big')}<label>Galaxy seed <input id="seed" inputmode="numeric" placeholder="random"></label>${btn('help', '', 'How to play')}${fromMenu ? btn('closeany', '', 'Cancel') : ''}</div>
    ${has && fromMenu ? '<p class="bad">Starting a new game overwrites your autosave when you next dock or jump.</p>' : ''}</div>`, 'intro');
};
ACT.continue = () => { if (loadGame()) UI.close(); };
ACT.start = () => { const v = $panel.querySelector('#seed').value.trim(); const seed = v ? (/^\d+$/.test(v) ? +v : hashStr(v)) : (Math.random() * 1e9) >>> 0; startNew(seed); };
ACT.introback = () => UI.intro();
