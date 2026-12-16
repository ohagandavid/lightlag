'use strict';
const $panel = document.getElementById('panel'), $toast = document.getElementById('toast');
const UI = { open: null, loc: null, tab: 'overview', notes: [], rumors: [], tether: false, sub: null };
const TABN = { overview: 'Overview', market: 'Market', cantina: 'Cantina', jobs: 'Jobs', yard: 'Shipyard', outfit: 'Outfitter', services: 'Services' };

UI.show = function (html, kind) { $panel.innerHTML = html; $panel.classList.remove('hide'); UI.open = kind; const f = $panel.querySelector('[autofocus]'); if (f) f.focus(); };
UI.close = function () { $panel.classList.add('hide'); $panel.innerHTML = ''; UI.open = null; };
UI.toast = function (text) { const d = document.createElement('div'); d.textContent = text; $toast.appendChild(d); setTimeout(() => d.remove(), 5200); };
$panel.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const fn = ACT[b.dataset.a]; if (fn) { initAudio(); fn(b.dataset.v, b); } });
$panel.addEventListener('input', e => { const fn = ACT[e.target.dataset && e.target.dataset.in]; if (fn) fn(e.target.value, e.target); });
$panel.addEventListener('change', e => { const fn = ACT[e.target.dataset && e.target.dataset.in]; if (fn) fn(e.target.value, e.target); });

const ACT = {};
const btn = (a, v, label, dis = false, cls = '') => `<button data-a="${a}" data-v="${esc(v)}" ${dis ? 'disabled' : ''} class="${cls}">${label}</button>`;
const hz = n => `<span class="hz hz${Math.min(n, 5)}">${n >= 9 ? 'No access' : HAZ[n]} (${n >= 9 ? '?' : n})</span>`;
const ago = d => { d = Math.round(d); return d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`; };

// ================= docking =================
UI.dock = function (l) {
  if (l.type === 'derelict') return UI.derelict(l);
  if (l.type === 'planet' && !l.settle) return UI.land(l);
  if (!l.dock) { msg(`${l.sname}: [ ]  No reply. The Quiet do not receive visitors.`, '#e4e4ea'); return; }
  if (rep(l.owner) < -30) { msg(`${l.sname}: Docking refused. ${cap(orgName(l.owner))} considers you hostile.`, '#ff9a7a'); return; }
  if (F.ents.some(e => hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < 900)) { msg('Docking clamps refuse to engage while you are under attack.', '#ff9a7a'); return; }
  const st = P.st;
  UI.tether = st.env < l.hazard && !dronesAboard();
  UI.drones = st.env < l.hazard && !UI.tether;
  G.mode = 'dock'; UI.loc = l; UI.tab = 'overview'; UI.notes = [];
  P.vx = P.vy = 0; F.auto = false;
  P.shield = st.maxShield; P.energy = st.energyMax; P.shOff = false; // the dock crew restart switched-off shields
  if (!UI.tether) G.p.lastDock = l.id;
  const n = learnNews(l.sys); if (n) UI.notes.push(`${n} news item${n > 1 ? 's' : ''} picked up from the local feeds.`);
  G.codex[l.owner] = 1; G.codex[l.sp] = 1;
  rememberPrices(l);
  // customs: lawful governments search holds; evil ones fine harder
  const o = ORG(l.owner);
  if (o.law === 'L' && G.p.cargo.narc && !UI.tether && R.chance(o.moral === 'E' ? 0.6 : 0.4)) {
    const q = G.p.cargo.narc, fine = (300 + q * 40) * (o.moral === 'E' ? 2 : 1); delete G.p.cargo.narc; G.p.credits = Math.max(0, G.p.credits - fine); addRep(l.owner, -5);
    UI.notes.push(`Customs found ${q} units of dreamspore. Confiscated, fined ${fmt(fine)} cr.`);
  }
  // contracts that end here
  for (const j of G.jobs.slice()) {
    if (['deliver', 'courier', 'passenger'].includes(j.type) && j.to === l.id) completeJob(j, `Contract complete at ${l.sname}.`);
    if (j.type === 'mining' && j.to === l.id && (G.p.cargo[j.good] || 0) >= j.qty) { G.p.cargo[j.good] -= j.qty; if (!G.p.cargo[j.good]) delete G.p.cargo[j.good]; completeJob(j, 'Mining contract delivered.'); }
  }
  // rumours for this visit
  UI.rumors = makeRumors(l, 2);
  if (l.cold) UI.notes.push(coldGreeting(l));
  if (l.stype === 'elderhold') UI.notes.push(`${l.sname}: "${R.pick(SP.vesper.greet)}"`);
  if (UI.drones) UI.notes.push(`Interior conditions here (${SP[l.sp].hazText}) would kill your crew, so they stay aboard: your drones go in for them, carrying the cargo and the talking.`);
  if (UI.tether) UI.notes.push(`Interior conditions here (${SP[l.sp].hazText}) exceed your environment tolerance (${st.env} of ${l.hazard} needed). You can only trade through a cargo tether, at worse prices.`);
  sfx('dock'); autosave();
  UI.render();
};
UI.render = function () {
  if (G.mode !== 'dock' || !UI.loc) return;
  const l = UI.loc, st = pstats();
  const tabs = UI.tether ? ['overview', 'market'] : ['overview', 'market', 'cantina', 'jobs'].concat(l.yard ? ['yard'] : [], l.outfit ? ['outfit'] : [], ['services']);
  if (!tabs.includes(UI.tab)) UI.tab = 'overview';
  UI.show(`<div class="dock" style="--sp:${orgColor(l.owner)}">
    <header class="dh"><div><h2>${esc(l.sname)}</h2><p>${locType(l)} · ${esc(orgName(l.owner))} · ${esc(SYS(l.sys).name)} system</p></div>
      <div class="cr"><b>${fmt(G.p.credits)} cr</b><span>Cargo ${cargoUsed()}/${st.cargo} · Crew ${crewCount()}/${st.berths} · Morale ${Math.round(G.p.morale)}</span></div></header>
    <nav class="tabs">${tabs.map((t, i) => `<button data-a="tab" data-v="${t}" class="${t === UI.tab ? 'on' : ''}">${TABN[t]}<small>${i + 1}</small></button>`).join('')}</nav>
    ${UI.notes.length ? `<div class="notes">${UI.notes.slice(-4).map(n => `<p>${esc(n)}</p>`).join('')}</div>` : ''}
    <section class="body">${TAB[UI.tab](l, st)}</section>
    <footer><span class="day">Day ${G.day.toFixed(1)}</span>${btn('undock', '', 'Undock (Esc)', false, 'big')}</footer></div>`, 'dock');
};
ACT.tab = v => { UI.tab = v; UI.render(); };
ACT.undock = () => {
  const l = UI.loc; UI.close(); G.mode = 'fly'; if (!l) return;
  const p = locPos(l, G.day), v = locVel(l, G.day), a = Math.atan2(p.y, p.x);
  P.x = p.x + Math.cos(a) * ((l.radius || 30) + 70); P.y = p.y + Math.sin(a) * ((l.radius || 30) + 70); P.vx = v.x + Math.cos(a) * 60; P.vy = v.y + Math.sin(a) * 60; P.a = a;
  UI.loc = null; autosave();
};
function note(t) { UI.notes.push(t); }

const TAB = {};
TAB.overview = (l, st) => {
  const s = SYS(l.sys), sp = SP[l.sp], o = ORG(l.owner);
  const flavour = {
    city: 'Domes and towers spread across the surface; shuttles come and go from the orbital tether.',
    colony: 'Pressurised warrens dug into the moon\'s crust, lit like a necklace across the dark side.',
    station: 'A spinning wheel of docks, markets, and corridors that smell of recycled air.',
    oneill: 'Inside the cylinder, the land curves up to become the sky. Rivers. Farms. Weather. A city on the far side, overhead.',
    carrier: 'A ship the size of a town, still under way. You dock on the run.',
    outpost: 'Prefab domes bolted onto a hollowed rock. Everyone here is either mining or drinking.',
    concourse: 'A shirt-sleeve visitor ring built for oxygen-breathers, with viewports looking into the native habitat.',
    reef: 'Living gas-bladders lashed into a reef, drifting through storm decks at forty atmospheres.',
    rimehold: 'Halls cut deep in the ice of a world with no sun, lit only by starlight and the slow heat of its core.',
    elderhold: 'Warm, dim halls turned toward a small white sun, older than most stars in the sky. Nothing here is hurried.'
  }[l.stype] || '';
  const items = [['Population', fmt(l.pop)], ['Peoples', peoplesHTML(l.pops || s.peoples)], ['Run by', `<span style="color:${o.color}">${esc(o.name)}</span><small>${ORGKIND[o.kind]} · ${alignName(o)}${o.ally ? ` · member of the ${esc(orgName(o.ally))}` : ''}</small>`], ['Economy', ECON[l.econ].name], ['Exports', ECON[l.econ].prod.map(g => GOOD[g].name).join(', ')], ['Imports', ECON[l.econ].cons.map(g => GOOD[g].name).join(', ')], ['Interior', `${esc(l.stype === 'concourse' ? 'Shirt-sleeve concourse' : sp.hazText)} · ${hz(l.hazard)}`], ['Your standing', repLabel(rep(l.owner))]];
  const evs = G.events.filter(e => e.sys === l.sys && evtActive(e) && knows(e, l.sys));
  const rivals = s.govs.filter(g => g !== l.owner);
  return `<div class="ov"><div><p class="lead">${esc(flavour)}</p><p>${esc(sp.desc)}</p>
    ${rivals.length ? `<p class="hint">This system is split between ${s.govs.length} governments: ${s.govs.map(g => esc(orgName(g))).join(', ')}. Newer civilisations rarely agree on one.</p>` : ''}
    ${evs.length ? `<h3>Local situation</h3>${evs.map(e => `<p class="ev">${esc(e.text)}</p>`).join('')}` : ''}${l.cold ? coldCompany(l) : ''}</div>
    <dl>${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
};
// ---------- cold company ----------
// The cold-loving people of a rogue planet greet anyone, but meet a stranger only aboard a
// large-class hull, where a hold can be chilled into a hall fit for their envoys.
const COLD_PAY = 2500, COLD_REP = 15;
function coldGreeting(l) {
  const sp = SP[l.sp], r = RNG(l.seed + Math.floor(G.day));
  return `${l.sname}: "${sp.greet.length ? r.pick(sp.greet) : 'Cold greetings.'}"${G.met[l.id] ? '' : roomy(G.p.hull) ? ' Their envoys would come aboard, if you chill a hold for them.' : ' They will not come aboard a ship this small.'}`;
}
function coldCompany(l) {
  const sp = SP[l.sp], who = esc(sp.name);
  if (G.met[l.id]) return `<h3>Cold company</h3><p class="tip">You hosted the envoys of the ${who} here on day ${G.met[l.id].toFixed(1)}. They remember you.</p>`;
  if (!roomy(G.p.hull)) return `<h3>Cold company</h3><p class="hint">The ${who} decline to meet you: your ${HULL[G.p.hull].name} is too small to host them. Only a large-class hull has a hold big enough to chill into a hall for their envoys.</p>`;
  return `<h3>Cold company</h3><p>The ${who} will send envoys aboard your ${HULL[G.p.hull].name}, if you chill a hold for them.</p>${btn('hostcold', l.id, 'Host them in a chilled hold')}`;
}
ACT.hostcold = id => {
  const l = locById(id);
  if (!l || !l.cold || G.met[id] || !roomy(G.p.hull)) return;
  const pay = Math.round(COLD_PAY * (hasFac('lab') ? 1.5 : 1));
  G.met[id] = G.day; G.codex[l.sp] = 1; G.codex[l.owner] = 1;
  addRep(l.owner, COLD_REP); if (EMPIRES.includes(l.sp)) addRep(l.sp, Math.round(COLD_REP / 3));
  G.p.credits += pay; G.stats.earned += pay;
  note(`The ${SP[l.sp].name} envoys spend a long, slow evening in your chilled hold. They leave frost on everything and a sense that you were heard. First-contact data: +${fmt(pay)} cr.`);
  G.log.unshift({ d: G.day, text: `Hosted the ${SP[l.sp].name} envoys of ${l.sname} aboard.` }); sfx('cash'); UI.render();
};
function peoplesHTML(pops) {
  if (!pops || !pops.length) return 'Unknown';
  return pops.slice(0, 4).map(p => `<span style="color:${SP[p.sp].color}">${Math.round(p.share * 100)}% ${esc(SP[p.sp].name)}</span> <small>${ORIGIN[p.origin] || p.origin}</small>`).join('<br>');
}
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
    const bestTxt = best ? `${fmt(Math.max(1, Math.round(best.p * diff().sellRatio)))} at ${esc(locById(best.id).sname)} <small>(${ago(G.day - best.t)})</small>` : '<small>none seen</small>';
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
  for (const e of here) { const h = hops(l.sys, e.sys); out.push({ k: 'news', t: e.text, meta: `happened ${ago(G.day - e.t)} in ${SYS(e.sys).name}, ${h} jump${h === 1 ? '' : 's'} away${e.sys === l.sys ? '' : `; reached here ${ago(G.day - (e.t + newsLag(e.sys, l.sys)))}`}` }); }
  const pool = [], near = bfs(l.sys, 4, 120), sp4 = new Set();
  for (const id of near.keys()) for (const p of SYS(id).peoples) sp4.add(p.sp);
  for (const sp of sp4) if (!G.etiqKnown[sp] && SP[sp].etiq) pool.push({ k: 'tip', sp, t: `A word of advice about the ${SP[sp].name}: ${SP[sp].etiqText}` });
  const der = [...near.keys()].map(SYS).flatMap(s => s.locs.filter(x => (x.type === 'derelict' || x.type === 'anomaly') && !G.hints[x.id] && G.looted[x.id] == null && G.scanned[x.id] == null));
  for (const d of der.slice(0, 4)) pool.push({ k: 'hint', id: d.id, t: d.type === 'derelict' ? `A prospector swears there's ${d.ruin ? 'a dead settlement' : 'a dead ship'} in the ${SYS(d.sys).name} system. "Nobody's been aboard. Yet."` : `Pilots coming through ${SYS(d.sys).name} report sensor ghosts. Something strange out there.` });
  const others = [...near].filter(([id, h]) => h <= 3 && id !== l.sys).flatMap(([id]) => settlements(id));
  for (const o of others.slice(0, 6)) { const g = R.pick(ECON[o.econ].cons); pool.push({ k: 'price', t: `They say ${o.sname} in ${SYS(o.sys).name} always pays well for ${GOOD[g].name.toLowerCase()}.` }); }
  const bad = [...near.keys()].filter(id => { const L = linkBetween(l.sys, id); return L && linkCond(L.key) < 0.55; });
  for (const id of bad.slice(0, 2)) pool.push({ k: 'tip', t: `Don't take the gate to ${SYS(id).name} without a transit ward. Nobody's kept that link up in years.` });
  const prim = [...near.keys()].map(SYS).find(s => s.primitive && G.visited[s.id] == null);
  if (prim) pool.push({ k: 'lore', t: `There's a world in ${prim.name} where the ${SP[prim.primitive].name} haven't left the ground yet. Folk say you can watch their fires from orbit.` });
  LORE.forEach(t => pool.push({ k: 'lore', t }));
  R.shuffle(pool);
  for (const r of pool.slice(0, n + extra.length)) out.push(r);
  for (const r of out) { if (r.k === 'tip') G.etiqKnown[r.sp] = 1; if (r.k === 'hint') G.hints[r.id] = 1; }
  return out;
}
function cuisine(l) { const sp = SP[l.sp]; const f = sp.food.concat(sp.drink); return l.stype === 'concourse' ? f.concat(SP.human.food.slice(0, 1), SP.human.drink.slice(0, 1)) : f; }
function crewCands(l) {
  const r = RNG(hashStr('crew' + l.id + Math.floor(G.day / 5)));
  const pops = (l.pops || SYS(l.sys).peoples).map(p => p.sp), sps = l.stype === 'concourse' ? [l.sp, 'human'] : l.sp === 'free' ? ['human', 'kesh', 'thalm', 'free', 'vashti', 'oru'] : [l.sp, ...pops, 'human'];
  return [0, 1, 2].map(i => {
    const sp = r.pick(sps.filter(s => SP[s].crewNames.length)), role = r.pick(['gunner', 'engineer', 'pilot', 'linguist', 'medic', 'tactician', sp === 'vashti' || sp === 'oru' ? 'linguist' : 'gunner']);
    return { id: `${l.id}/${Math.floor(G.day / 5)}/${i}`, name: r.pick(SP[sp].crewNames), sp, role, fee: Math.round(ROLES[role].fee * r.range(0.8, 1.4)), wage: ROLES[role].wage };
  }).filter(c => !G.taken[c.id]);
}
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
// What a cantina pays for news it hasn't heard: more the further ahead of the lightlag it is,
// full price while it is under NEWS_FRESH days old, falling to nothing at NEWS_STALE days.
const NEWS_FRESH = 30, NEWS_STALE = 90;
function newsPay(e, sid) {
  const age = G.day - e.t, ahead = e.t + newsLag(e.sys, sid) - G.day;
  if (age >= NEWS_STALE) return 0;
  const k = age <= NEWS_FRESH ? 1 : 1 - (age - NEWS_FRESH) / (NEWS_STALE - NEWS_FRESH);
  return Math.max(10, Math.round(clamp(120 + ahead * 28, 100, 1200) * k / 10) * 10);
}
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

// ---------- jobs ----------
function jobTarget(j) { if (j.to) { const t = locById(j.to); return `${t.sname}, ${SYS(t.sys).name}`; } if (j.sys != null) return SYS(j.sys).name; return ''; }
TAB.jobs = (l, st) => {
  const jobs = boardJobs(l);
  const free = st.cargo - cargoUsed(), berths = st.berths - crewCount() - paxCount();
  return `<div class="cols"><div><h3>Contract board</h3>
    ${jobs.length ? `<ul class="jobs">${jobs.map(j => {
      const blocked = G.jobs.length >= 6 ? 'Too many contracts' : j.type === 'deliver' && free < j.qty ? `Needs ${j.qty} free hold` : j.pax && berths < j.pax ? `Needs ${j.pax} free berths` : '';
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
ACT.abandon = id => { const i = G.jobs.findIndex(j => j.id === id); if (i < 0) return; const j = G.jobs[i]; G.jobs.splice(i, 1); addRep(j.owner, -3); UI.renderAny(); };
ACT.route = sid => { plotRoute(sid); if (G.mode === 'dock') { note(G.route.length ? `Route plotted to ${SYS(sid).name}: ${G.route.length} jump${G.route.length === 1 ? '' : 's'}, ${routeDays()} days in transit.` : `No safe route to ${SYS(sid).name} found within reach.`); } UI.renderAny(); };
// Gate days along the plotted route.
function routeDays() { let d = 0, a = G.sys; for (const b of G.route) { const e = linkBetween(a, b); if (e) d += e.days; a = b; } return d; }
// Fastest route in gate days (every crossing costs time, wages and rations), avoiding collapsed
// links; searches outward a few thousand systems.
function plotRoute(to) {
  const d = new Map([[G.sys, 0]]), prev = new Map([[G.sys, null]]), done = new Set(), h = [[0, G.sys]];
  const push = x => { h.push(x); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  while (h.length && done.size < 6000) {
    const [du, u] = pop(); if (done.has(u)) continue; done.add(u); if (u === to) break;
    for (const e of links(u)) if (linkCond(e.key) > 0.02 && du + e.days < (d.has(e.to) ? d.get(e.to) : Infinity)) { d.set(e.to, du + e.days); prev.set(e.to, u); push([du + e.days, e.to]); }
  }
  const path = []; if (done.has(to)) { let c = to; while (c !== G.sys && c != null) { path.unshift(c); c = prev.get(c); } }
  G.route = path;
  if (G.mode !== 'dock' && path.length) { const g = navFor(SYS(G.sys), path[0]); if (g) F.nav = g; }
  if (!path.length && to === G.sys) { const j = G.jobs.find(j => j.to && locById(j.to).sys === to); if (j) F.nav = locById(j.to); }
}

// ---------- shipyard ----------
TAB.yard = (l, st) => {
  const corps = (SP[l.sp].corps || []).slice();
  if (l.stype === 'concourse' || l.stype === 'oneill') corps.push('halvorsen');
  if (l.sp === 'free' || ORG(l.owner).law === 'C') corps.push('halvorsen', 'wake');
  const list = HULLS.filter(h => corps.includes(h.corp) && h.id !== G.p.hull && !h.cap);
  const trade = tradeIn();
  return `${riderShop()}<p class="hint">Your ${HULL[G.p.hull].name} is worth ${fmt(trade)} cr in trade (hull plus fittings that don't transfer). Upgrade levels, weapons, and facilities move to the new hull if they fit.</p>
  <div class="ships">${[...new Set(list)].map(h => `<article><canvas class="shipc" data-hull="${h.id}" width="120" height="80"></canvas><div><h3>${h.name}</h3><p class="corp">${CORPS[h.corp].name}: ${esc(CORPS[h.corp].blurb)}</p><p>${esc(h.desc)}</p>
    <ul class="stats"><li class="hcls">${HCLASS[hullClass(h)]} class</li><li>Hull ${h.armor}</li><li>Shields ${h.shield}</li><li>Cargo ${h.cargo}</li><li>Berths ${h.crew} (min ${h.minCrew})</li><li>Hardpoints ${h.ws}</li><li>Facility bays ${h.bays}</li><li>Thrust ${h.acc}</li>${engineStats(h)}${missileStatsLi(h)}<li>Top speed ${h.vmax}</li><li>Env rating ${h.env}</li></ul>
    <p class="n">${fmt(h.price)} cr · after trade-in ${fmt(Math.max(0, h.price - trade))} cr</p>${btn('buyship', h.id, 'Buy', G.p.credits < h.price - trade)}</div></article>`).join('') || '<p class="muted">No hulls on offer here.</p>'}</div>${capitalYard(l, trade)}`;
};
// Capital ships are built only at an empire capital's yards; gates and escort craft are sold
// wherever there is a shipyard, to captains of ships that can carry them.
function capitalYard(l, trade) {
  const p = G.p, here = HULL[p.hull], out = [];
  if (SYS(l.sys).capital) out.push(`<h3>Capital ships</h3><p class="hint">Too big for small gates: they cross open space by hyperdrive, at hyperlight (${HYPERLIGHT} days a light-year), or squeeze through medium and large gates.</p><div class="ships capships">${HULLS.filter(h => h.cap && h.id !== p.hull).map(h => `<article><canvas class="shipc" data-hull="${h.id}" width="120" height="80"></canvas><div><h3>${h.name}</h3><p class="corp">${CORPS[h.corp].name}: ${esc(CORPS[h.corp].blurb)}</p><p>${esc(h.desc)}</p>
    <ul class="stats"><li class="hcls">${HCLASS[hullClass(h)]} class</li><li>Mass ${fmt(h.mass)} kt</li><li>Hull ${h.armor}</li><li>Shields ${h.shield}</li><li>Cargo ${h.cargo}</li><li>Berths ${h.crew}</li><li>Hardpoints ${h.ws}</li><li>Power plant +${h.power}</li>${engineStats(h)}${missileStatsLi(h)}<li>Hyperdrive</li><li>Hangar: ${h.hangar[1]} ${h.hangar[0] === 'light' ? 'light' : h.hangar[0] === 'medium' ? 'light or medium' : 'any size of'} craft</li><li>${h.works.map(w => WORKS[w].name).join(', ')}</li><li>${h.gates ? `Gate cradle: ${h.gates === 1 ? 'one small gate' : 'two small gates or half of a medium gate'}` : 'No gate cradle'}</li></ul>
    <p class="n">${fmt(h.price)} cr · after trade-in ${fmt(Math.max(0, h.price - trade))} cr</p>${btn('buyship', h.id, 'Buy', p.credits < h.price - trade)}</div></article>`).join('')}</div>`);
  if (here.gates) {
    const used = gateUnits(p.gatekits);
    out.push(`<h3>Gates (cradle ${used}/${here.gates})</h3><p class="hint">A gate bought here stays tied to ${esc(SYS(l.sys).name)}: wherever you set it down, it opens a link back here.</p><ul class="shop">${Object.entries(GATEKIT).map(([k, K]) => `<li><b>${K.name}</b><small>${esc(K.desc)}</small>${btn('buygate', k, `${fmt(K.price)} cr`, used + K.units > here.gates || p.credits < K.price)}</li>`).join('')}</ul>`);
  }
  if (here.hangar) { const short = here.hangar[1] - (p.craft || 0), C = CRAFT[here.hangar[0]], pr = HULL[C.hull].price; out.push(`<h3>Hangar (${p.craft || 0}/${here.hangar[1]} ${C.name.toLowerCase()}s)</h3><ul class="shop"><li><b>${C.name}</b><small>Launches against raiders and flies with you. Lost if it isn't back aboard when you jump.</small>${btn('buycraft', '', `${fmt(pr)} cr`, short <= 0 || p.credits < pr)}</li></ul>`); }
  return out.join('');
}
// Who lives aboard a capital ship, and what they pay or are paid.
function aboardPanel(p) {
  const rows = residents(p).map(r => { const x = rentOf(r.sp); return `<li data-folk="${r.k}"><b>${r.k === 'city' ? 'City' : 'Habitat'}: ${fmt(r.n)} ${esc(SP[r.sp].name)} residents</b><small>${x ? `Rent ${fmt(r.n / 1000 * x)} cr a day (${x} per thousand, ${esc(SP[r.sp].name)} custom).` : `${esc(SP[r.sp].name)} residents charge no rent: theirs is a post-scarcity civilisation.`}</small></li>`; })
    .concat(folk(p).filter(f => f.k === 'habitat' && !f.sp).map(() => '<li data-folk="habitat" class="muted"><b>Habitat: empty</b><small>Invite residents at an outfitter.</small></li>'))
    .concat(folk(p).filter(f => f.k === 'barracks').map(f => f.sp ? `<li data-folk="barracks"><b>Barracks: ${FAC.barracks.people} ${esc(SP[f.sp].name)} marines</b><small>${rentOf(f.sp) ? `Pay ${FAC.barracks.people * MARINE_PAY} cr a day.` : 'Post-scarcity volunteers: they serve for free.'} They hold the bridge against a mutiny.</small></li>` : '<li data-folk="barracks" class="muted"><b>Barracks: empty</b><small>Recruit marines at an outfitter.</small></li>'));
  if (droneCap(p)) rows.push(`<li data-folk="drones"><b>Drones: ${dronesAboard(p)} of ${droneCap(p)}</b><small>Piloted from aboard: they land where the crew can't and carry cargo into habitats too harsh for them.</small></li>`);
  if (!rows.length) return '';
  return `<h3>Aboard</h3><ul class="shop aboard">${rows.join('')}</ul><p class="hint">Rent collected: ${fmt(p.rentPaid || 0)} cr${p.marinePaid ? ` · marines paid: ${fmt(p.marinePaid)} cr` : ''}.</p>`;
}
function capitalPanel(p, h) {
  const kits = p.gatekits || [], half = SYS(G.sys).locs.find(l => l.type === 'gatehalf');
  return `<h3>Capital works</h3><ul class="shop">${h.works.map(w => `<li><b>${WORKS[w].name}</b><small>${WORKS[w].desc}</small></li>`).join('')}</ul>
    ${aboardPanel(p)}
    <h3>Hangar</h3><p>${p.craft || 0} of ${h.hangar[1]} ${CRAFT[h.hangar[0]].name.toLowerCase()}s aboard.</p>
    <h3>Hyperdrive</h3><p>${G.hyper ? `Target: ${esc(SYS(G.hyper).name)}, ${hyperDays(G.sys, G.hyper)} days. Press J away from the gates.` : 'No target. Pick one on the gate map (M): Set Hyperdrive Target.'}</p>
    ${h.gates ? `<h3>Gate cradle (${gateUnits(kits)}/${h.gates})</h3>${kits.length ? `<ul class="shop">${kits.map((k, i) => `<li><b>${GATEKIT[k.kit].name}</b><small>Tied to ${esc(SYS(k.from).name)}</small>${GATEKIT[k.kit].ring === 1 ? btn('setgate', i, 'Set it down here', G.mode !== 'fly' || k.from === G.sys) : `<em>${half ? 'Fly up to the unfinished gate and press F' : 'Needs a waiting half'}</em>`}</li>`).join('')}</ul>` : '<p class="muted">Empty.</p>'}` : ''}`;
}
ACT.setgate = i => { const e = setDownGate(+i, null); if (e) UI.toast(e); UI.close(); };
ACT.buygate = k => { const e = buyGateKit(k, UI.loc); note(e || `${GATEKIT[k].name} loaded into your gate cradle, tied to ${SYS(UI.loc.sys).name}.`); if (!e) sfx('cash'); UI.render(); };
ACT.buycraft = () => { const h = HULL[G.p.hull]; if (!h.hangar || (G.p.craft || 0) >= h.hangar[1]) return; if (spend(HULL[CRAFT[h.hangar[0]].hull].price)) G.p.craft = (G.p.craft || 0) + 1; UI.render(); };
// Halvorsen Mutual's mutiny rider: the basic policy excludes mutiny; the rider covers one hull.
const riderPrice = () => Math.round(HULL[G.p.hull].price * 0.05);
const riderOn = () => G.p.rider === G.p.hull;
function riderShop() {
  const h = HULL[G.p.hull], pr = riderPrice();
  return `<h3>Insurance</h3><ul class="shop"><li><b>Mutiny rider</b><small>Halvorsen Mutual's basic policy excludes mutiny. The rider covers your ${h.name} if its crew take it, for the usual deductible. It covers this hull only.</small>${riderOn() ? '<em>Covered</em>' : btn('rider', '', `${fmt(pr)} cr`, G.p.credits < pr)}</li></ul>`;
}
ACT.rider = () => { if (riderOn()) return; if (spend(riderPrice())) { G.p.rider = G.p.hull; note(`Halvorsen Mutual now covers your ${HULL[G.p.hull].name} against mutiny.`); G.log.unshift({ d: G.day, text: `Bought a mutiny rider for the ${HULL[G.p.hull].name}.` }); } UI.render(); };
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
  const was = HULL[p.hull];
  for (const k of Object.keys(THRUST)) if (p[k] && !h[THRUST[k].mount]) { p[k] = false; if (!was.stock) refund += thrustPrice(k, was) * 0.5; }
  if (!h.cap) { for (const m of p.mods) if (FAC[m].cap) refund += FAC[m].price * 0.5; p.mods = p.mods.filter(m => !FAC[m].cap); }
  while (p.mods.length > h.bays - (h.cap ? (p.side ? 1 : 0) + (p.retro ? 1 : 0) : 0)) refund += FAC[p.mods.pop()].price * 0.5;
  folk(p);
  p.credits += Math.round(refund);
  p.hull = id; p.pods = 0; p.quarters = 0; p.armor = null; p.shield = null; p.shOff = false; p.cd = [];
  fitHull(id); if (h.cap) p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length);
  syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield;
  note(`You take the helm of your new ${h.name}.${refund ? ` Fittings that didn't fit were sold for ${fmt(refund)} cr.` : ''}`);
  G.log.unshift({ d: G.day, text: `Bought a ${h.name}.` }); sfx('cash'); UI.render();
};

// Strafe and forward engine mounts, as the shipyard and outfitter describe them.
const pctOf = v => `${Math.round(v * 100)}%`;
const engineStats = h => `<li class="eng">Strafe engines ${h.strafe ? pctOf(h.strafe) : 'none'} · forward engine ${h.fwd ? pctOf(h.fwd) : 'none'}${h.stock ? ' · fitted' : ''}</li>`;
function engineShop(p, h) {
  return Object.entries(THRUST).map(([k, T]) => {
    const m = h[T.mount], pr = m ? thrustPrice(k, h) : 0, bay = h.cap ? ' Takes a facility bay; no power draw.' : ' Draws on the reactor.';
    if (!m) return `<li class="muted" data-thrust="${k}"><b>${T.name}</b><small>No mount on this hull${k === 'side' ? ': it leans on the angled output of its main drive' : ''}.</small></li>`;
    if (p[k]) return `<li data-thrust="${k}"><b>${T.name}</b> <i class="t ex">fitted</i><small>${pctOf(m)} of the main drive. ${T.desc}</small>${h.stock ? '' : btn('unthr', k, `Remove (+${fmt(pr / 2)})`)}</li>`;
    return `<li data-thrust="${k}"><b>${T.name}</b><small>${pctOf(m)} of the main drive. ${T.desc}${bay}</small>${btn('buythr', k, `${fmt(pr)} cr`, p.credits < pr || (h.cap && p.mods.length >= freeBays(p)))}</li>`;
  }).join('');
}

// ---------- missiles ----------
const missileStatsLi = h => { const L = launcher(h); return `<li class="mis">Missiles: ${L.tubes} ${MSIZE[L.size].name.toLowerCase()} tube${L.tubes > 1 ? 's' : ''}, ${L.mag} carried</li>`; };
function missileShop(p, h) {
  const L = launcher(h), n = magCount(p), S = MSIZE[L.size];
  const rows = MKINDS.map(k => {
    const { wh, guided } = kindOf(k), W = WARHEAD[wh], name = `${W.name} ${guided ? 'guided' : 'unguided'}`;
    if (!fitsWarhead(wh, L.size)) return `<li class="muted" data-mis="${k}"><b>${name}</b><small>Needs a ${WARHEAD[wh].min} launcher${wh === 'anti' ? '' : ' or bigger'}: yours is too small.</small></li>`;
    const st = missileStats(L.size, wh), pr = missilePrice(k, L.size), room = L.mag - n, five = Math.min(5, room);
    return `<li data-mis="${k}"><b>${name}</b>${p.mag[k] ? ` <i class="t ex">${p.mag[k]} aboard</i>` : ''}<small>${fmt(st.dmg)} dmg${st.blast ? ` · ${st.blast} m blast, arms ${ARM_DIST} m out` : ''} · ${guided ? `${MANOEUVRES} manoeuvres` : 'flies straight'} · ${fmt(pr)} cr each</small>${btn('buymis', `${k}:1`, `Buy 1`, room < 1 || p.credits < pr)}${five > 1 ? btn('buymis', `${k}:${five}`, `Buy ${five}: ${fmt(pr * five)} cr`, p.credits < pr * five) : ''}</li>`;
  }).join('');
  return `<h3>Missiles (${n}/${L.mag})</h3><p class="hint">Your launcher fires ${S.name.toLowerCase()} missiles from ${L.tubes} tube${L.tubes > 1 ? 's' : ''}: X fires a salvo, B picks the kind. They take ${S.hits} hit${S.hits > 1 ? 's' : ''} to shoot down.</p><ul class="shop">${rows}</ul>`;
}
ACT.buymis = v => {
  const [k, q] = v.split(':'), p = G.p, L = launcher(), pr = missilePrice(k, L.size);
  if (!fitsWarhead(kindOf(k).wh, L.size)) return;
  let got = 0;
  for (let i = 0; i < +q && magCount() < L.mag && spend(pr); i++) { p.mag[k] = (p.mag[k] || 0) + 1; got++; }
  if (got) { p.magSize = L.size; if (!p.mag[p.msel]) p.msel = k; }
  UI.render();
};

// ---------- outfitter ----------
TAB.outfit = (l, st) => {
  const p = G.p, h = HULL[p.hull], pw = powerInfo();
  const up = Object.entries(UPG).map(([k, u]) => { const lv = p.lv[k], pr = upgPrice(k, lv); return `<li><b>${u.name}</b> <span class="pips">${'●'.repeat(lv)}${'○'.repeat(5 - lv)}</span><small>${u.desc}</small>${lv < 5 ? btn('upg', k, `Mk ${lv + 1}: ${fmt(pr)} cr`, p.credits < pr) : '<em>Maxed</em>'}</li>`; }).join('');
  const slots = Array.from({ length: h.ws }, (_, i) => p.weapons[i] ? `<li><b>${WEAPONS[p.weapons[i]].name}</b>${btn('unw', i, `Remove (+${fmt(WEAPONS[p.weapons[i]].price / 2)})`)}</li>` : '<li class="muted">Empty hardpoint</li>').join('');
  const wl = Object.entries(WEAPONS).map(([k, w]) => `<li><b>${w.name}</b><small>${w.dmg} dmg · ${(1 / w.rate).toFixed(1)}/s · range ${w.range}${w.homing ? ' · homing' : ''}${w.mine > 2 ? ' · mining' : ''}${w.sm > 1.5 ? ' · shield-breaker' : ''}${w.am > 1.3 ? ' · armor-piercing' : ''} · ${w.energy} power/shot</small>${btn('buyw', k, `${fmt(w.price)} cr`, p.weapons.length >= h.ws || p.credits < w.price)}</li>`).join('');
  const fac = Object.entries(FAC).filter(([k, f]) => !f.cap || h.cap).map(([k, f]) => f.stack ? `<li data-fac="${k}"><b>${f.name}</b>${p.mods.includes(k) ? ` <i class="t ex">${p.mods.filter(x => x === k).length} installed</i>` : ''}<small>${f.desc}</small>${btn('buyf', k, `${fmt(f.price)} cr`, p.mods.length >= freeBays(p) || p.credits < f.price)}${p.mods.includes(k) ? btn('unf', k, `Remove one (+${fmt(f.price / 2)})`) : ''}${f.people && folk(p).some(x => x.k === k && !x.sp) ? btn('recruit', k, k === 'habitat' ? 'Invite residents' : 'Recruit marines') : ''}</li>` : p.mods.includes(k) ? `<li><b>${f.name}</b> <i class="t ex">installed</i><small>${f.desc}</small>${btn('unf', k, `Remove (+${fmt(f.price / 2)})`)}</li>` : `<li><b>${f.name}</b><small>${f.desc}</small>${btn('buyf', k, `${fmt(f.price)} cr`, p.mods.length >= freeBays(p) || p.credits < f.price)}</li>`).join('');
  const podP = 900 * (p.pods + 1), qP = 1200 * (p.quarters + 1);
  return `<div class="pw"><b>Power</b> output ${pw.out.toFixed(1)} · draw ${pw.draw.toFixed(1)} · <span class="${pw.eff < 1 ? 'bad' : 'good'}">${Math.round(pw.eff * 100)}% efficiency</span><small>Below 100%, shields and weapon capacitors recharge slower. Charging shields also spends ${shieldPower()} power for each point, from the same store as the guns and the afterburner. Upgrade the reactor to feed more systems.</small></div>
  <div class="cols"><div><h3>Systems</h3><ul class="shop">${up}
    <li><b>Cargo pods</b> <span class="pips">${p.pods}/8</span><small>+10 cargo each</small>${p.pods < 8 ? btn('pod', '', `${fmt(podP)} cr`, p.credits < podP) : '<em>Maxed</em>'}</li>
    <li><b>Crew quarters</b> <span class="pips">${p.quarters}/5</span><small>+2 berths each</small>${p.quarters < 5 ? btn('quart', '', `${fmt(qP)} cr`, p.credits < qP) : '<em>Maxed</em>'}</li></ul>
    <h3>Engines</h3><ul class="shop">${engineShop(p, h)}</ul>
    <h3>HUDs</h3><ul class="shop">${hudShop(p)}</ul>
    <h3>Hardpoints (${p.weapons.length}/${h.ws})</h3><ul class="shop">${slots}</ul>
    ${missileShop(p, h)}</div>
  <div><h3>Weapons</h3><ul class="shop">${wl}</ul><h3>Facilities (${p.mods.length + thrustBays(p)}/${h.bays} bays${thrustBays(p) ? `, ${thrustBays(p)} for engines` : ''})</h3><ul class="shop">${fac}</ul></div></div>`;
};
// Heads-up displays: console fittings, no bay.
const hudShop = p => Object.entries(HUDS).map(([k, u]) => `<li data-hud="${k}"><b>${u.name}</b>${hasHud(k, p) ? ' <i class="t ex">fitted</i>' : ''}<small>${u.desc} Fitted on the console: no bay. ${u.key} turns it on and off.</small>${hasHud(k, p) ? btn('unhud', k, `Remove (+${fmt(u.price / 2)})`) : btn('buyhud', k, `${fmt(u.price)} cr`, p.credits < u.price)}</li>`).join('');
ACT.buyhud = k => { const p = G.p; if (!hasHud(k, p) && spend(HUDS[k].price)) p.huds = (p.huds || []).concat(k); UI.render(); };
ACT.unhud = k => { const p = G.p; if (hasHud(k, p)) { p.huds = p.huds.filter(x => x !== k); p.credits += HUDS[k].price / 2; } UI.render(); };
const spend = n => { if (G.p.credits < n) return false; G.p.credits -= n; sfx('cash'); return true; };
ACT.upg = k => { if (G.p.lv[k] < 5 && spend(upgPrice(k, G.p.lv[k]))) { G.p.lv[k]++; syncP(); P.shield = P.st.maxShield; if (k === 'armor') P.armor = P.st.maxArmor; } UI.render(); };
ACT.pod = () => { if (spend(900 * (G.p.pods + 1))) G.p.pods++; syncP(); UI.render(); };
ACT.quart = () => { if (spend(1200 * (G.p.quarters + 1))) G.p.quarters++; syncP(); UI.render(); };
ACT.buyw = k => { if (G.p.weapons.length < HULL[G.p.hull].ws && spend(WEAPONS[k].price)) G.p.weapons.push(k); UI.render(); };
ACT.unw = i => { const w = G.p.weapons.splice(+i, 1)[0]; if (w) G.p.credits += WEAPONS[w].price / 2; UI.render(); };
ACT.buyf = k => {
  const p = G.p, f = FAC[k];
  if (f.cap && !isCapital(p.hull)) return;
  if (p.mods.length < freeBays() && (!p.mods.includes(k) || f.stack) && spend(f.price)) {
    p.mods.push(k);
    if (f.people) { folk(p).filter(x => x.k === k && !x.sp).pop().sp = UI.loc.sp; note(movedIn(k, UI.loc.sp)); }
    if (f.drones) p.drones = dronesAboard(p) + f.drones;
  }
  syncP(); UI.render();
};
// Fills empty habitats or barracks with people from this port.
ACT.recruit = k => { const n = folk().filter(x => x.k === k && !x.sp); for (const x of n) x.sp = UI.loc.sp; if (n.length) note(movedIn(k, UI.loc.sp, n.length)); UI.render(); };
function movedIn(k, sp, n = 1) {
  const who = SP[sp].name, r = rentOf(sp), many = FAC[k].people * n;
  return k === 'habitat' ? `${fmt(many)} ${who} residents move aboard. ${r ? `They pay ${r} cr per thousand a day in rent.` : `Theirs is a post-scarcity civilisation: they live aboard for free and pay no rent.`}`
    : `${fmt(many)} ${who} marines report aboard. ${r ? `They draw ${MARINE_PAY} cr a day each.` : `Post-scarcity volunteers: they serve for free.`}`;
}
ACT.buythr = k => { const p = G.p, h = HULL[p.hull]; if (!h[THRUST[k].mount] || p[k] || (h.cap && p.mods.length >= freeBays(p))) return; if (spend(thrustPrice(k, h))) p[k] = true; syncP(); UI.render(); };
ACT.unthr = k => { const p = G.p, h = HULL[p.hull]; if (!p[k] || h.stock) return; p[k] = false; p.credits += thrustPrice(k, h) / 2; syncP(); UI.render(); };
ACT.unf = k => { const i = G.p.mods.indexOf(k); if (i >= 0) { G.p.mods.splice(i, 1); G.p.credits += FAC[k].price / 2; folk(); } syncP(); UI.render(); };

// ---------- services ----------
TAB.services = (l, st) => {
  const dmg = Math.max(0, st.maxArmor - P.armor), rc = Math.ceil(dmg * 3), data = G.p.data || 0, dmul = l.econ === 'research' ? 1.3 : 1;
  return `<ul class="shop">
    <li><b>Hull repair</b><small>${Math.round(P.armor)}/${Math.round(st.maxArmor)} integrity. Shields and power recharge free while docked.</small>${btn('repair', '', dmg > 0 ? `Repair: ${fmt(rc)} cr` : 'Hull intact', dmg <= 0 || G.p.credits < 1)}</li>
    <li><b>Cartography office</b><small>Sell exploration, survey, and anomaly data.${dmul > 1 ? ' Research stations pay 30% more.' : ''}</small>${btn('selldata', '', data ? `Sell for ${fmt(data * dmul)} cr` : 'No data to sell', !data)}</li>
    ${['hightech', 'research'].includes(l.econ) ? `<li><b>Transit ward</b> <span class="pips">${G.p.wards}/${WARD.max}</span><small>${esc(WARD.desc)}</small>${btn('ward', '', G.p.wards >= WARD.max ? 'Rack full' : `Buy: ${fmt(WARD.price)} cr`, G.p.wards >= WARD.max || G.p.credits < WARD.price)}</li>` : ''}
    <li><b>Rest</b><small>Shore leave lifts morale. Time passes and news keeps arriving at lightlag speed.</small>${btn('rest', '1', 'Rest 1 day (+4 morale)')}${btn('rest', '5', 'Rest 5 days (+12 morale)')}</li>
    <li><b>Save</b><small>The game also saves automatically when you dock, undock, and jump.</small>${btn('save', '', 'Save now')}</li></ul>`;
};
ACT.repair = () => { const st = pstats(); const dmg = st.maxArmor - P.armor; const pts = Math.min(dmg, G.p.credits / 3); G.p.credits -= Math.ceil(pts * 3); P.armor += pts; sfx('cash'); UI.render(); };
ACT.selldata = () => { const v = Math.round((G.p.data || 0) * (UI.loc.econ === 'research' ? 1.3 : 1)); G.p.credits += v; G.stats.earned += v; G.p.data = 0; note(`Data sold for ${fmt(v)} cr.`); sfx('cash'); UI.render(); };
ACT.rest = n => { for (let i = 0; i < +n; i++) { G.day += 1; dailyTick(); } G.p.morale = clamp(G.p.morale + (+n === 1 ? 4 : 12), 0, 100); const k = learnNews(UI.loc.sys); note(`You rest ${n} day${+n > 1 ? 's' : ''}.${k ? ` ${k} new item${k > 1 ? 's' : ''} of news arrived.` : ''}`); UI.rumors = makeRumors(UI.loc, 2); rememberPrices(UI.loc); UI.render(); };
ACT.save = () => { autosave(true); };
const WARD = { price: 6500, max: 3, desc: 'A one-use field cage from a high-tech dealer. If a gate link fails mid-transit, it burns out holding the ship together: you arrive badly damaged instead of not at all. It does nothing for ordinary rough transits.' };
ACT.ward = () => { if (G.p.wards < WARD.max && spend(WARD.price)) { G.p.wards++; note('Transit ward racked. It will fire on its own if a link fails.'); } UI.render(); };

// ================= landing (no settlement) =================
const EXPO = { icegiant: ['water', 'iso'], barren: ['ore', 'iso'], frozen: ['water', 'crystal'], desert: ['ore', 'crystal'], volcanic: ['iso', 'metal'], toxic: ['iso', 'data'], temperate: ['food', 'delic', 'protein'], ocean: ['food', 'protein', 'water'] };
UI.land = function (l) {
  const st = pstats(), ok = st.env >= l.hazard, last = G.expo[l.id], ready = last == null || G.day - last > 20;
  G.mode = 'dock'; UI.loc = null; P.vx = P.vy = 0; F.auto = false;
  const prim = l.primitive;
  UI.show(`<div class="dock small" style="--sp:#9fb3c8"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${locType(l)} · ${esc(SYS(l.sys).name)} system · ${prim ? 'pre-spaceflight natives' : 'uninhabited'}</p></div></header>
    <section class="body"><p class="lead">${esc(PK[l.kind].ht)}${l.rogue ? '. No sun: only starlight and the heat of its own core' : ''}.</p><dl><dt>Hazard</dt><dd>${hz(l.hazard)}</dd><dt>Your tolerance</dt><dd>${st.env}</dd><dt>Surveyed</dt><dd>${G.surveyed[l.id] != null ? 'Yes' : 'No: scan from orbit with C'}</dd></dl>
    ${prim ? `<p class="bad">A ${esc(prim.era)} civilisation of ${esc(SP[prim.sp].name)} lives below. Every spacefaring power observes non-interference here; a landing party would be seen.</p>` : ok ? (ready ? `<p>Send a landing party to prospect the surface. It takes half a day. ${st.medic ? 'Your medical staff will stand by.' : 'Without a medic or medbay, injuries are more likely.'}</p>${btn('expedition', l.id, 'Send landing party', false, 'big')}` : '<p class="muted">Your crew already picked this site over recently.</p>')
      : `<p class="bad">Surface conditions exceed your environment tolerance (${st.env} of ${l.hazard} needed). Env-suit lockers, hardsuit bays, and pressure-rated hulls raise it.</p>`}
    ${!prim && ready && dronesAboard() ? `<p class="drones">Your ${dronesAboard()} drone${dronesAboard() > 1 ? 's' : ''} can go down instead, piloted from aboard: ${ok ? 'nobody leaves the ship' : 'the surface can\'t hurt the crew'}. A drone may be lost; the factory rebuilds it.</p>${btn('droneexpo', l.id, 'Send the drones down', false, 'big')}` : ''}
    <div id="expo"></div></section><footer>${btn('leave', '', 'Lift off (Esc)', false, 'big')}</footer></div>`, 'land');
};
ACT.droneexpo = id => expedition(id, true);
ACT.expedition = id => expedition(id, false);
function expedition(id, drones) {
  const l = locById(id), st = pstats(), r = R, who = drones ? 'The drones' : 'The party';
  G.expo[id] = G.day; G.day += 0.5;
  const risk = clamp(0.08 + l.hazard * 0.07 - (st.env - l.hazard) * 0.05, 0.03, 0.5) * (st.medic ? 0.5 : 1);
  const out = [];
  if (drones) { if (r.f() < risk) { G.p.drones--; out.push('One drone went silent on the surface. The crew, safe aboard, watched its feed cut out.'); } }
  else if (r.f() < risk) { G.p.morale = clamp(G.p.morale - 10, 0, 100); if (G.p.hands > 0 && r.chance(0.3) && !st.medic) { G.p.hands--; out.push('A deckhand was lost in a suit breach. The crew are shaken (morale −10).'); } else out.push('A crew member was injured; they will recover (morale −10).'); }
  const free = () => st.cargo - cargoUsed();
  for (const g of EXPO[l.kind] || ['ore']) { const q = Math.min(free(), r.int(1, 6) + l.hazard); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`Recovered ${q} ${GOOD[g].name.toLowerCase()}.`); } }
  if (r.chance(0.05 + l.hazard * 0.02) && free() > 0) { G.p.cargo.artifact = (G.p.cargo.artifact || 0) + 1; out.push(`${who} found something buried that nobody here made. 1 xeno-artifact.`); }
  if (G.surveyed[id] == null) { G.surveyed[id] = G.day; const v = Math.round((100 + l.hazard * 70) * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + v; out.push(`Ground survey data +${v} cr.`); for (const j of G.jobs) if (j.type === 'survey' && j.sys === l.sys) { j.done++; if (j.done >= j.need) completeJob(j, 'Survey contract fulfilled.'); } }
  sfx('pick');
  $panel.querySelector('#expo').innerHTML = `<h3>Expedition report</h3>${out.map(t => `<p>${esc(t)}</p>`).join('')}`;
  for (const b of $panel.querySelectorAll('[data-a=expedition], [data-a=droneexpo], .drones')) b.remove();
}
ACT.leave = () => { UI.close(); G.mode = 'fly'; };

// ================= derelicts =================
UI.derelict = function (l) {
  G.mode = 'dock'; UI.loc = null; P.vx = P.vy = 0; F.auto = false;
  let body;
  if (G.looted[l.id] != null) body = '<p class="muted">Stripped to the frames. Someone (you) got here first.</p>';
  else {
    G.looted[l.id] = G.day; G.hints[l.id] = 1;
    const r = RNG(l.seed), out = [], t = l.tier || 1, st = pstats();
    const add = (g, q) => { q = Math.min(q, st.cargo - cargoUsed()); if (q > 0) { G.p.cargo[g] = (G.p.cargo[g] || 0) + q; out.push(`${q} ${GOOD[g].name.toLowerCase()}`); } };
    const cr = r.int(300, 1500) * t; G.p.credits += cr; out.push(`${fmt(cr)} cr in a captain's strongbox`);
    add(r.pick(['mach', 'elec', 'data', 'meds']), r.int(2, 8) * t);
    if (r.chance(0.3 * t)) add('artifact', 1);
    const dv = Math.round(400 * t * (hasFac('lab') ? 1.5 : 1)); G.p.data = (G.p.data || 0) + dv; out.push(`flight recorder data worth ${dv} cr`);
    const story = l.ruin ? r.pick([`Empty corridors, ${SYS(l.sys).formerly ? 'built by ' + SP[SYS(l.sys).formerly].name + ' hands' : 'built by someone'}. Whoever lived here left in a hurry, or didn't leave at all.`, 'The gate beacon still pings a schedule nobody keeps. The last arrival was logged two centuries ago.', 'Murals on every wall, all of the same star. It isn\'t this one.']) : r.pick(['The log ends mid-sentence: "the gate is taking longer than it should—"', 'Every seat on the bridge is occupied by a suit. Every suit is empty.', 'A Kesh brood-pod, hatched and abandoned. The young left on their own.', 'The crew died of old age. The ship was still in gate transit when it happened.', 'Scratched into the airlock: WE HEARD THE WAR ENDED. TOO LATE.', 'Someone left a meal on the table, half eaten, sixty years ago.']);
    let trap = '';
    if (r.chance(0.3)) { trap = 'Proximity alarm: it was bait. Raiders closing in!'; for (let i = 0; i < 2 + t; i++) spawnNPC('raider', 'raider', { x: P.x + R.range(-900, 900), y: P.y + R.range(800, 1200) }); }
    else if (r.chance(0.25)) { trap = 'Something was nesting in the hull. It is awake now.'; for (let i = 0; i < 2; i++) { const e = spawnNPC('fauna', 'fauna', { x: P.x + R.range(-300, 300), y: P.y + R.range(300, 600) }); e.angry = 40; } }
    body = `<p class="lead">${esc(story)}</p><h3>Salvage</h3><p>${out.map(esc).join(' · ')}</p>${trap ? `<p class="bad">${trap}</p>` : ''}`;
    G.log.unshift({ d: G.day, text: `Boarded ${l.name} in ${SYS(l.sys).name}.` });
    sfx('pick');
  }
  UI.show(`<div class="dock small" style="--sp:#888"><header class="dh"><div><h2>${esc(l.name)}</h2><p>${esc(SYS(l.sys).name)} system</p></div></header><section class="body">${body}</section><footer>${btn('leave', '', 'Cast off (Esc)', false, 'big')}</footer></div>`, 'land');
};

// ================= death =================
const deathCost = () => Math.round(HULL[G.p.hull].price * diff().deductible);
UI.death = function () {
  const l = locById(G.p.lastDock), cost = deathCost(), h = HULL[G.p.hull], short = G.p.credits < cost;
  const covered = !F.mutiny || riderOn(), skiff = !covered || short;
  const lead = F.mutiny
    ? `The mutineers were decent about it: a few days of rations, a working beacon, and a shove out of the airlock. Your ${h.name} is last seen making for the gate with your cargo and your crew. A passing hauler picks up the pod, and you wake in the infirmary at ${esc(l.sname)}.`
    : `The escape pod's beacon is picked up by a passing hauler. You wake in the infirmary at ${esc(l.sname)}.`;
  const terms = !covered
    ? `Halvorsen Mutual's basic policy excludes mutiny ("barratry", in the small print), so there is no payout for the ${h.name}. Out of goodwill they lend you a used Wren Skiff. A mutiny rider, sold at any shipyard, would have covered it.`
    : `${F.mutiny ? 'Your mutiny rider covers the loss. ' : ''}Halvorsen Mutual will replace your ${h.name} for a ${fmt(cost)} cr deductible${short ? ', which you can\'t pay. They issue you a used Wren Skiff instead' : ''}.`;
  UI.show(`<div class="dock small" style="--sp:#ff6a5a"><header class="dh"><div><h2>${F.mutiny ? 'Ship taken by mutineers' : 'Ship lost'}</h2><p>Day ${G.day.toFixed(1)}</p></div></header><section class="body">
    <p class="lead">${lead}</p>
    <p>${terms} Your cargo and any freight or passenger contracts are gone.${F.mutiny ? ' So is your crew: you will need to hire a new one.' : ''}</p></section>
    <footer>${btn('respawn', '', skiff && F.mutiny ? 'Take the skiff' : 'Accept the payout', false, 'big')}</footer></div>`, 'death');
};
ACT.respawn = () => {
  const l = locById(G.p.lastDock), p = G.p, cost = deathCost();
  p.cargo = {}; G.jobs = G.jobs.filter(j => j.type !== 'deliver' && !j.pax);
  p.mag = {}; // the missiles went with the ship
  const mut = F.mutiny, covered = !mut || riderOn();
  if (mut) { p.crew = []; p.hands = 0; p.grumble = 0; }
  if (covered && p.credits >= cost) p.credits -= cost; else { p.hull = 'skiff'; p.weapons = p.weapons.slice(0, 1); p.mods = p.mods.slice(0, 1); p.pods = 0; p.quarters = 0; while (crewCount() > HULL.skiff.crew) { if (p.hands) p.hands--; else p.crew.pop(); } }
  p.magSize = launcher(p.hull).size;
  p.armor = null; p.shield = null; p.shOff = false; p.morale = mut ? 60 : clamp(p.morale - 15, 0, 100); F.dead = false; F.mutiny = false; F.pod = null;
  p.xpdr = true; // the new ship leaves port under its own name
  UI.close(); G.mode = 'fly';
  enterSystem(l.sys); const lp = locPos(l, G.day); P.x = lp.x + 150; P.y = lp.y; syncP();
  F.ents = F.ents.filter(e => !hostileTo(e, P) || hyp(e.x - P.x, e.y - P.y) > 2500); // the hauler drops you somewhere quiet
  UI.dock(l);
};

// ================= galaxy map =================
const $side = document.getElementById('side');
UI.mapOpen = function () { G.mode = 'map'; MAP.sel = G.sys; MAP.cache = null; UI.mapSide(); $side.classList.remove('hide'); };
UI.mapClose = function () { G.mode = 'fly'; $side.classList.add('hide'); };
// The view button names the view Tab will take the captain to.
const mapViewLabel = () => mapView() === 1 ? 'Whole Galaxy (Tab)' : 'Gate Network (Tab)';
// Called every map frame: the wheel and + − move the map without redrawing the side panel.
UI.mapViewButton = function () { const b = $side.querySelector('[data-a="mapview"]'), l = mapViewLabel(); if (b && b.textContent !== l) b.textContent = l; };
UI.mapSide = function () {
  const s = SYS(MAP.sel), vis = G.visited[s.id] != null, near = isNear(s.id);
  const known = G.events.filter(e => G.known[e.id] != null && e.sys === s.id).sort((a, b) => b.t - a.t).slice(0, 5);
  const setl = vis ? s.locs.filter(l => l.settle) : [];
  const lg = newsLag(G.sys, s.id), trip = lag(G.sys, s.id), hp = hops(G.sys, s.id), o = stub(G.sys), ly = dist3(o, s), dz = s.z - o.z;
  const jobs = G.jobs.filter(j => j.sys === s.id || (j.to && locById(j.to).sys === s.id));
  const owner = s.owner && (vis || near) ? `<span style="color:${orgColor(s.owner)}">${esc(orgName(s.owner))}${s.capital ? ' (capital)' : ''}</span>` : s.owner ? 'Unknown' : (vis ? STATUSN[s.status] : 'Unknown');
  const gl = vis || near ? links(s.id).map(e => { const c = linkCond(e.key); if (e.crawl) return `<li>${esc(SYS(e.to).name)} <small>same map, a crawl of ${e.days} days on your own engines</small></li>`; return `<li>${esc(SYS(e.to).name)} <small>${e.ly.toFixed(1)} ly · ${e.days} days · <span class="${c < 0.55 ? 'bad' : ''}">${condLabel(c)} ${Math.round(c * 100)}%</span>${e.cls > 1 ? ' · ' + GATECLS[e.cls].n.toLowerCase() : ''}</small></li>`; }).join('') : '';
  $side.innerHTML = `<h2>${esc(s.name)}</h2><p>${owner} · ${vis ? (s.star ? starLabel(s) : s.deep ? 'Deep space, no star' : 'Rogue planet') : 'uncharted'}${vis && s.nebName ? ' · ' + esc(s.nebName) : ''}${s.owner && (vis || near) ? `<small>${alignName(ORG(s.owner))}</small>` : ''}</p>${vis && s.lore ? `<p class="hint lore">${esc(s.lore)}</p>` : ''}
    <p>${sbtn('mapview', '', mapViewLabel())}</p>
    <dl><dt>Jumps from here</dt><dd>${hp}</dd><dt>Distance</dt><dd>${ly.toFixed(1)} ly, ${Math.abs(dz) < 0.5 ? 'level with you' : `${Math.abs(dz).toFixed(1)} ly ${dz > 0 ? 'above' : 'below'} your plane`}</dd><dt>Transit</dt><dd>${Math.round(trip)} days in gates by the fastest route</dd><dt>Lightlag</dt><dd>${Math.round(lg)} days for news to travel here from ${esc(SYS(G.sys).name)}</dd>${s.id !== G.sys ? `<dt>Hyperdrive</dt><dd>${hyperDays(G.sys, s.id)} days at hyperlight${capOf() ? '' : ' (capital ships only)'}</dd>` : ''}${s.deep && (vis || near) ? '<dt>Deep space</dt><dd>A giant O\'Neill cylinder, far from any star</dd>' : ''}
    ${vis || near ? `<dt>Status</dt><dd>${STATUSN[s.status]}${s.govs.length > 1 ? `, ${s.govs.length} governments` : ''}</dd>` : ''}
    ${vis ? `<dt>Visited</dt><dd>day ${Math.floor(G.visited[s.id])}</dd>` : ''}${s.den && vis ? '<dt>Danger</dt><dd class="bad">Raider den</dd>' : ''}${s.ally && (vis || near) ? `<dt>Alliance</dt><dd>${esc(orgName(s.ally))}</dd>` : ''}</dl>
    <p class="mapbtns">${G.route.length && G.route[G.route.length - 1] === s.id ? sbtn('clearroute', '', 'Clear route') : s.id !== G.sys ? sbtn('route', s.id, 'Plot route here') : ''}${hyperBtn(s.id)}</p>
    ${jobs.length ? `<h3>Your contracts here</h3>${jobs.map(j => `<p>${esc(j.desc)}</p>`).join('')}` : ''}
    ${vis && s.peoples.length ? `<h3>Peoples</h3><p>${peoplesHTML(s.peoples)}</p>` : ''}
    ${gl ? `<h3>Gate links</h3><ul class="links">${gl}</ul>` : ''}
    <h3>News you know</h3>${known.length ? known.map(e => `<p class="ev">${esc(e.text)}<small>happened ${ago(G.day - e.t)}${evtActive(e) ? ', probably still going on' : e.dur ? ', probably over' : ''}</small></p>`).join('') : '<p class="muted">Nothing.</p>'}
    ${setl.length ? `<h3>Settlements</h3>${setl.map(l => `<p><b style="color:${orgColor(l.owner)}">${esc(l.sname)}</b><small>${locType(l)} · ${ECON[l.econ].name} · ${esc(orgName(l.owner))}${G.seen[l.id] ? ` · prices seen ${ago(G.day - G.seen[l.id].t)}` : ''}${!l.dock ? ' · no docking' : ''}</small></p>`).join('')}` : vis ? `<p class="muted">${s.status === 'abandoned' ? 'Abandoned. Only ruins remain.' : s.primitive ? `No spacefarers. A pre-spaceflight ${esc(SP[s.primitive].name)} world.` : 'No settlements. More stars than minds to visit them.'}</p>` : ''}`;
};
const sbtn = (a, v, l) => `<button data-a="${a}" data-v="${v}">${l}</button>`;
// With a hyperdrive, the button beside "Plot route here" sets the target and then shows it.
const hyperBtn = sid => !capOf() || sid === G.sys ? '' : G.hyper === sid ? '<button data-a="hyper" data-v="' + sid + '" class="hyperon">Hyperdrive Target</button>' : sbtn('hyper', sid, 'Set Hyperdrive Target');
$side.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'route') { plotRoute(b.dataset.v); } if (b.dataset.a === 'clearroute') G.route = []; if (b.dataset.a === 'mapview') mapToggle(); if (b.dataset.a === 'hyper' && G.hyper !== b.dataset.v) hyperTarget(b.dataset.v); UI.mapSide(); });
// A gate's one destination, listed: for a capital ship, to cross where the ring fits or set a
// hyperdrive target where it is too small.
UI.gatePick = function (g) {
  const rows = g.links.map(to => { const L = linkBetween(G.sys, to), c = linkCond(L.key), t = SYS(to), vis = G.visited[to] != null, fit = fitsRing(linkRing(L)); return `<li><b>${esc(t.name)}</b> <small>${L.ly.toFixed(1)} ly · ${L.days} days · ${vis ? (t.owner ? esc(orgName(t.owner)) : STATUSN[t.status]) : 'uncharted'} · ${GATECLS[linkRing(L)].sz} gate · link <span class="${c < 0.55 ? 'bad' : ''}">${condLabel(c)} ${Math.round(c * 100)}%</span>${fit ? '' : ` · too small for your ship: ${hyperDays(G.sys, to)} days by hyperdrive`}</small>${btn('gatejump', to, fit ? 'Jump' : 'Hyperdrive target', fit && c <= 0.02)}</li>`; }).join('');
  UI.gateLoc = g;
  UI.show(`<div class="dock small" style="--sp:#c9b6ff"><header class="dh"><div><h2>${esc(g.name)}</h2><p>${GATECLS[g.cls].n} · paired with the ${esc(g.farName || 'far gate')}</p></div></header><section class="body"><p class="hint">${esc(GATECLS[g.cls].desc)} Your transit wards: ${G.p.wards}.</p><ul class="shop">${rows}</ul></section><footer>${btn('closeany', '', 'Cancel (Esc)', false, 'big')}</footer></div>`, 'gate');
};
ACT.gatejump = to => { const g = UI.gateLoc; UI.close(); jump(g, to); };
UI.renderAny = function () { if (UI.open === 'dock') UI.render(); else if (UI.open === 'ship') UI.ship(UI.sub); else if (G.mode === 'map') UI.mapSide(); };

// ================= ship / codex / menu =================
UI.ship = function (sub = 'ship') {
  UI.sub = sub; const p = G.p, h = HULL[p.hull], st = pstats(), pw = powerInfo();
  const tabs = { ship: 'Ship', cargo: 'Cargo', crew: 'Crew', jobs: 'Contracts', news: 'News', codex: 'Codex', log: 'Log' };
  let body = '';
  if (sub === 'ship') body = `<div class="cols"><div><canvas class="shipc" data-hull="${p.hull}" width="160" height="110"></canvas><h3>${h.name}</h3><p class="corp">${CORPS[h.corp].name} · ${HCLASS[hullClass(h)]} class</p><p>${esc(h.desc)}</p>
    <h3>Weapons</h3><p>${p.weapons.map(w => WEAPONS[w].name).join(', ') || 'None'}</p><h3>Missiles</h3><p class="mis-mag">${(() => { const L = launcher(h); return `${L.tubes} × ${MSIZE[L.size].name.toLowerCase()} tube${L.tubes > 1 ? 's' : ''}, ${magCount(p)}/${L.mag} aboard${magCount(p) ? `: ${MKINDS.filter(k => p.mag[k]).map(k => `${p.mag[k]} ${kindName(k)}`).join(', ')}` : ''}.${flakCount(p) ? ` ${flakCount(p)} flak turret${flakCount(p) > 1 ? 's' : ''}.` : ''}`; })()}</p><h3>Facilities</h3><p>${p.mods.map(f => FAC[f].name).join(', ') || 'None'}</p><h3>HUDs</h3><p class="huds">${(p.huds || []).map(k => `${HUDS[k].name}${(p.hudOff || {})[k] ? ' (off)' : ''}`).join(', ') || 'None'}. Transponder ${xpdrOn() ? 'on' : 'off'}.</p>${h.cap ? capitalPanel(p, h) : ''}</div>
    <dl><dt>Hull</dt><dd>${Math.round(P.armor)}/${Math.round(st.maxArmor)}</dd><dt>Shields</dt><dd>${Math.round(st.maxShield)} (+${st.shieldRegen.toFixed(1)}/s, drawing ${(st.shieldRegen * shieldPower()).toFixed(1)} power/s while charging)</dd><dt>Power</dt><dd>${pw.out.toFixed(0)} out / ${pw.draw.toFixed(1)} draw (${Math.round(pw.eff * 100)}%)</dd>
    <dt>Thrust / top speed</dt><dd>${Math.round(st.acc)} / ${Math.round(st.vmax)}</dd><dt>Strafe engines</dt><dd class="eng-side">${st.side ? `${pctOf(st.side)} of main drive` : h.strafe ? 'Not fitted' : 'No mount'}</dd><dt>Forward engine</dt><dd class="eng-retro">${st.retro ? `${pctOf(st.retro)} of main drive` : h.fwd ? 'Not fitted: S flips and burns' : 'No mount: S flips and burns'}</dd><dt>Insurance</dt><dd class="ins">${riderOn() ? 'Basic policy with mutiny rider' : 'Basic policy (excludes mutiny)'}</dd><dt>Radar / scan</dt><dd>${Math.round(st.radar)} / ${Math.round(st.scan)}</dd><dt>Cargo</dt><dd>${cargoUsed()}/${st.cargo}</dd><dt>Berths</dt><dd>${crewCount()} crew + ${paxCount()} passengers / ${st.berths}</dd>
    <dt>Environment tolerance</dt><dd>${st.env}</dd><dt>Translation</dt><dd>${Math.round(st.xlat * 100)}%</dd><dt>Exploration data</dt><dd>${fmt(p.data || 0)} cr</dd>
    <dt>Transit wards</dt><dd>${p.wards || 0}</dd><dt>Systems charted</dt><dd>${G.stats.systems} of ${fmtBig(U.cfg.stars)} stars</dd><dt>Kills · contracts · surveys</dt><dd>${G.stats.kills} · ${G.stats.jobs} · ${G.stats.surveys}</dd></dl></div>`;
  if (sub === 'cargo') { const ks = Object.keys(p.cargo); body = ks.length ? `<ul class="shop">${ks.map(g => `<li><b>${GOOD[g].name}</b> <span class="n">${p.cargo[g]}</span>${btn('jet', g, 'Jettison all')}</li>`).join('')}</ul>` : '<p class="muted">Hold empty.</p>'; body += `<p class="hint">Food staples, synth-protein, and delicacies in the hold feed your crew: about one unit per four people a day.</p>`; }
  if (sub === 'crew') body = `<p>Morale ${Math.round(p.morale)}. Low morale weakens everything; feed them, pay them, treat them at cantinas. A crew left at rock bottom for days will mutiny.${p.grumble ? ` <b class="bad">They are talking mutiny (${p.grumble} of ${MUTINY.days} days).</b>` : ''}</p><ul class="crew">${p.crew.map((c, i) => `<li><b>${esc(c.name)}</b> <span style="color:${SP[c.sp].color}">${SP[c.sp].name}</span> · ${ROLES[c.role].name}<small>${ROLES[c.role].desc} · ${ROLES[c.role].wage} cr/day</small>${btn('dismiss', i, 'Dismiss')}</li>`).join('')}<li><b>${p.hands} deckhand${p.hands === 1 ? '' : 's'}</b><small>5 cr/day each. Minimum crew for this hull: ${h.minCrew}, counting you.</small>${btn('dismisshand', '', 'Dismiss one', !p.hands)}</li></ul>`;
  if (sub === 'jobs') body = activeJobs(true);
  if (sub === 'news') { const ev = G.events.filter(e => G.known[e.id] != null).sort((a, b) => b.t - a.t).slice(0, 30); body = `<p class="hint">Everything here arrived with ships, with you, or (from far off) by the slow hyperlight signal. Ages are from when it happened, not when you heard.</p><ul class="gossip">${ev.map(e => `<li>${esc(e.text)}<small>${SYS(e.sys).name} · happened ${ago(G.day - e.t)} · you heard ${ago(G.day - G.known[e.id])}${e.dur ? (evtActive(e) ? ' · likely ongoing' : ' · likely over') : ''}</small></li>`).join('')}</ul>`; }
  if (sub === 'codex') {
    const met = Object.keys(SP).filter(k => G.codex[k] || k === 'raider' || k === 'fauna'), unmet = EMPIRES.filter(k => !G.codex[k]).length;
    const orgs = Object.keys(G.codex).filter(k => !SP[k]).map(ORG).filter(o => o.name !== 'Unknown').sort((a, b) => a.name.localeCompare(b.name));
    body = `<h3>Species</h3><ul class="codex">${met.map(k => `<li style="--sp:${SP[k].color}"><h3>${esc(SP[k].gen ? SP[k].name : SP[k].polity || SP[k].name)}</h3><p>${esc(SP[k].desc)}</p>${SP[k].hazText && !['raider', 'fauna'].includes(k) ? `<small>Habitat: ${esc(SP[k].hazText)}</small>` : ''}${SP[k].etiq ? `<p class="${G.etiqKnown[k] ? 'tip' : 'muted'}">${G.etiqKnown[k] ? esc(SP[k].etiqText) : 'Etiquette: unknown. Ask around in cantinas, or learn the hard way.'}</p>` : ''}${EMPIRES.includes(k) ? `<small>Standing: ${repLabel(rep(k))}</small>` : ''}</li>`).join('')}${unmet ? `<li class="muted"><h3>${unmet} known species not yet contacted</h3><p>And more out in the dark.</p></li>` : ''}</ul>
      ${Object.keys(G.met).length ? `<h3>Meetings</h3><ul class="codex">${Object.entries(G.met).map(([id, d]) => { const l = locById(id); return `<li style="--sp:${SP[l.sp].color}"><h3>${esc(SP[l.sp].name)} of ${esc(l.sname)}</h3><p>${l.stype === 'elderhold' ? `Heard their histories in the dim white light, day ${d.toFixed(1)}.` : `Hosted aboard in a chilled hold on day ${d.toFixed(1)}.`}</p></li>`; }).join('')}</ul>` : ''}
      <h3>Organisations</h3><ul class="codex">${orgs.map(o => `<li style="--sp:${o.color}"><h3>${esc(cap(o.name))}</h3><p>${ORGKIND[o.kind] || ''} · ${alignName(o)} · ${esc(ORGSIZE[o.size] || '')}${o.sp && SP[o.sp] ? ` · mostly ${esc(SP[o.sp].name)}` : ''}</p><small>Standing: ${repLabel(rep(o.id))}</small></li>`).join('') || '<li class="muted">None met yet.</li>'}</ul>`;
  }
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
    // strafe and forward engine mounts (shown on the player's own ship only when fitted)
    const own = c.dataset.hull === G.p.hull, pods = enginePods(h, own ? !!G.p.side : h.strafe > 0, own ? !!G.p.retro : h.fwd > 0);
    for (const p of [...pods.side, pods.retro].filter(Boolean)) { g.beginPath(); p.pts.forEach(([x, y], i) => i ? g.lineTo(x * sc, y * sc) : g.moveTo(x * sc, y * sc)); g.closePath(); g.fillStyle = '#5a6070'; g.fill(); g.stroke(); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
const _render = UI.render; UI.render = function () { _render(); drawShipCanvases(); };

UI.menu = function () {
  let has = false; try { has = !!localStorage.getItem(SAVE_KEY); } catch (e) { }
  UI.show(`<div class="dock small"><header class="dh"><div><h2>Paused</h2><p>Day ${G.day.toFixed(1)} · ${esc(SYS(G.sys).name)}</p></div></header><section class="body menu-b">
    ${btn('closeany', '', 'Resume', false, 'big')}${btn('help', '', 'Controls & how to play')}${btn('save', '', 'Save game')}${btn('loadgame', '', 'Load last save', !has)}
    ${btn('export', '', 'Export save as text')}${btn('import', '', 'Import save from text')}${btn('newgame', '', 'New game')}
    <h3>Settings</h3>${btn('mute', '', AUDIO.muted ? 'Sound: off' : 'Sound: on')}
    ${btn('difficulty', '', `Difficulty: ${diff().name}`)}
    ${btn('gatepause', '', `Pause on gate exit: ${GATEPAUSE.on ? 'on' : 'off'}`)}
    <h3>Cheat codes</h3><div class="cheat"><input id="cheat" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. credits 500000, hull atlas, weapon plasma">${btn('cheat', '', 'Enter')}</div><div id="cheatout">${G.cheated ? '<p class="hint">This career has used cheat codes.</p>' : ''}</div>
    <div id="io"></div></section></div>`, 'menu');
  const box = $panel.querySelector('#cheat'); if (box) box.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT.cheat(); } });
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
  const nm = id => esc(SYS(id).name), pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const rows = [['From', nm(t.from)], ['To', nm(t.to)], ['In transit', pl(t.days, 'day')], ['Arrived', `day ${t.day.toFixed(1)}`],
    ['Wages paid', `${fmt(t.paid)} cr`], ['Rations eaten', `${t.eaten} (${t.food} left)`],
    ['Morale', `${Math.round(t.morale)}${t.morale < t.morale0 - 0.5 ? ` <span class="bad">(was ${Math.round(t.morale0)})</span>` : ''}`],
    ['Credits', `${fmt(t.credits)} cr`]];
  if (t.route) rows.push(['Route', `${nm(t.route.dest)}: ${pl(t.route.jumps, 'jump')}, ${pl(t.route.days, 'day')} in gates`]);
  // Damage from a worn or failing link leads the news, in red, and turns the header red.
  const news = [...(t.damage ? [`<li class="damage">${esc(t.damage)}</li>`] : []), ...t.news.map(n => `<li class="news">${esc(n)}</li>`)];
  UI.show(`<div class="dock small${t.damage ? ' hurt' : ''}"><header class="dh"><div><h2>Gate transit</h2><p>${nm(t.from)} → ${nm(t.to)}</p></div></header><section class="body">
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    ${news.length ? `<h3>News on arrival</h3><ul class="gossip">${news.join('')}</ul>` : ''}
    <p class="hint">Paused. This can be turned off in the menu (Esc), under Settings.</p></section>
    <footer>${btn('closeany', '', 'Continue (Enter)', false, 'big')}</footer></div>`, 'transit');
};
ACT.difficulty = () => { const ks = Object.keys(DIFFICULTY); setDifficulty(ks[(ks.indexOf(difficulty) + 1) % ks.length]); UI.menu(); };
ACT.newgame = () => UI.intro(true);
ACT.help = () => UI.help();
UI.help = function () {
  const keys = [['W / ↑', 'Thrust'], ['A D / ← →', 'Turn (with mouse aim, A D strafe)'], ['Q E', 'Strafe (needs strafe engines)'], ['S / ↓', 'Hold: flip and burn, or fire a forward engine'], ['Shift', 'Afterburner (drains power)'], ['K', 'Shields off and on (costs power to start)'], ['Space / left click', 'Fire all weapons'], ['X', 'Fire a missile salvo'], ['B', 'Choose the missile to fire'], ['V', 'Toggle mouse aim'], ['F', 'Dock, land, or board'], ['J', 'Jump through a gate'], ['N', 'Cycle nav target'], ['Z', 'Autopilot to nav target'], ['Tab / R', 'Cycle target / nearest hostile'], ['H', 'Hail target or nearest ship'], ['C', 'Scan a world, anomaly, or ship'], ['G', 'Gravitic assist HUD (shows gates)'], ['T / O', 'Tactical HUD / mining HUD on and off (once fitted)'], ['P', 'Transponder on and off'], ['M', 'Gate map (Tab: Whole Galaxy and back)'], ['Map: drag, arrows, Q E', 'Turn the map any way round your system; Home levels it'], ['I', 'Captain\'s console'], ['Wheel or + −', 'Zoom out to the galaxy, in to your gates, and closer to your neighbours'], ['Esc', 'Menu / close']];
  const pad = [['Left stick', 'Turn; push up to thrust (harder the further), pull down to flip and burn'], ['LB RB', 'Strafe'], ['Right trigger', 'Fire all weapons'], ['Left trigger', 'Afterburner'],
    ['A', 'Dock, land, board, or jump; hyperdrive with nothing in reach'], ['B', 'Hail'], ['X', 'Missile salvo'], ['Y / right stick click', 'Next target / nearest hostile'],
    ['D-pad', 'Up autopilot, down nav target, left missile kind, right scan'], ['Right stick', 'Zoom'], ['Left stick click', 'Captain\'s console'], ['View / Menu', 'Gate map / menu'], ['View held + D-pad', 'Up tactical HUD, right mining HUD, down transponder'],
    ['In menus', 'D-pad or left stick moves the outline, A presses, B goes back, LB RB change tabs, right stick scrolls'],
    ['On the map', 'Left stick turns, right stick zooms and rolls, D-pad picks a system, A plots a route, X sets the hyperdrive target, Y switches view, B closes']];
  UI.show(`<div class="dock"><header class="dh"><div><h2>How to play</h2><p>Lightlag</p></div></header><section class="body"><div class="cols"><div>
    <h3>Controls</h3><dl class="keys">${keys.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
    <h3>Gamepad</h3><dl class="keys">${pad.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div><div>
    <h3>The lightlag</h3><p>Every ship, yours included, spends days in the throat of a gate. News rides in the holds of ordinary ships, and at every station it waits for the next one heading out. The only faster-than-light signal, hyperlight, crawls at 10 days a light-year: slower than any ship that sails the hour it hears, but it reaches places ships never go. Old news is worth nothing. So each system lives in its own out-of-date world, and famines, festivals, wars, and treaties ripple across the network over weeks.</p>
    <p>Information is cargo like any other, and the first hold to carry it sets the price. Hear about a famine, sail that hour with food. Carry word of a peace treaty to a border still fighting. Sell fresh news in cantinas. Take courier contracts. Time spent in gates is paid for: the crew eat and draw wages every day of a crossing.</p>
    <h3>Gates</h3><p>Gates are the work of high-technology civilisations. The oldest were raised billions of years ago by species long extinct and still hold; new ones are still built, and capital ships carry small ones to new systems. They are dark rings a couple of AU or more from any gravity well. You can barely see them; your gravitic-assist HUD (G) marks them. Every gate is paired with exactly one far gate. Where stars crowd they are bound into multiple-star groups sharing one big map: heavy gates in crowded regions, great gates in the core and dense nebulae, bigger, farther out, and hungry for upkeep, each beside the star facing its far gate. Between a group's stars you crawl on your own engines, for days; life crowds toward the gates, and the far stars are quiet country. Links that nobody maintains degrade. Crossing takes the same days for you as for anyone. A failing link can shake your hull apart; a transit ward from a high-tech dealer saves the ship, though not its paint job.</p>
    <h3>Getting by</h3><p>Trade goods between economies, mine asteroids (shoot them, fly over the pieces), haul contracts, hunt raiders, and survey unclaimed systems for the cartographers. Feed your crew: they eat food from your hold. A mining HUD from an outfitter tags the rich rocks and the derelicts; with superior sensors it finds the rare asteroid hiding a xeno-artifact.</p>
    <h3>Transponders</h3><p>Ships broadcast their names on transponders in normal flight. Warships switch theirs off to fight, raiders never light theirs, and smugglers fly dark, so a dark ship is read as a threat. You can fly dark too (P): hostiles are slower to notice you, but a lawful patrol will challenge you, and fire if you stay dark. A tactical HUD lists the nearest threats and every friendly transponder around you; a tactician on the crew reads their power and weapons.</p>
    <h3>Other minds</h3><p>Each species has its own etiquette, and translators don't always help. Slips can turn a friendly ship hostile. Hail (H) to apologise. Learn the customs in cantinas, or the hard way. Some habitats are too cold, wet, or crushing for you to board without environmental gear.</p></div></div></section>
    <footer>${btn(G && G.mode ? 'closeany' : 'introback', '', 'Back', false, 'big')}</footer></div>`, 'help');
};

UI.intro = function (fromMenu = false) {
  let has = false; try { has = !!localStorage.getItem(SAVE_KEY); } catch (e) { }
  UI.show(`<div class="intro"><h1>Lightlag</h1><p class="sub">A space trading and combat game among gates, other minds, and slow news</p>
    <p>Gates thread the galaxy, a couple of AU out from every gravity well. Crossing one takes days, held in the throat of the gate while the universe moves on.</p>
    <p>No signal is faster than a ship, so news crawls between stars in cargo holds, waiting at every station for the next ride out. Leave the moment you hear something and you'll arrive ahead of it.</p>
    <div class="row">${has && !fromMenu ? btn('continue', '', 'Continue', false, 'big') : ''}${btn('start', '', 'New game', false, has && !fromMenu ? '' : 'big')}${btn('worldgen', '', 'Advanced World Generation')}<label>Galaxy seed <input id="seed" inputmode="numeric" placeholder="random"></label>${btn('help', '', 'How to play')}${fromMenu ? btn('closeany', '', 'Cancel') : ''}</div>
    <p class="hint">New game: a ${GALTYPE[GEN_DEFAULT.type].n.toLowerCase()} galaxy of ${fmtBig(GEN_DEFAULT.stars)} stars. Advanced World Generation lets you choose the galaxy's type, age, size, and more.</p>
    ${has && fromMenu ? '<p class="bad">Starting a new game overwrites your autosave when you next dock or jump.</p>' : ''}</div>`, 'intro');
};
const seedOf = v => v ? (/^\d+$/.test(v) ? +v : hashStr(v)) : (Math.random() * 1e9) >>> 0;
ACT.continue = () => { if (loadGame()) UI.close(); };
ACT.start = () => startNew(seedOf($panel.querySelector('#seed').value.trim()));
ACT.introback = () => UI.intro();

// ================= advanced world generation =================
UI.gen = null;
UI.worldgen = function () {
  const c = UI.gen || (UI.gen = Object.assign({}, GEN_DEFAULT, { seedText: '' }));
  const opts = (key, table) => `<div class="opts">${Object.entries(table).map(([k, v]) => `<button data-a="wgset" data-v="${key}:${k}" class="${c[key] === k ? 'on' : ''}">${esc(v.n || v[0])}</button>`).join('')}</div>`;
  UI.show(`<div class="dock wg"><header class="dh"><div><h2>Advanced World Generation</h2><p>Shape the galaxy before you fly it. Everything is generated as you explore, so size costs nothing.</p></div></header>
    <section class="body"><div class="cols"><div>
      <h3>Galaxy type</h3>${opts('type', GALTYPE)}<p class="hint">${esc(GALTYPE[c.type].desc)}</p>
      <h3>Age</h3>${opts('age', GALAGE)}<p class="hint">${esc(GALAGE[c.age].yrs)}. ${esc(GALAGE[c.age].desc)}</p>
      <h3>Stars: <b id="wgN">${fmtBig(c.stars)}</b></h3><input type="range" min="4" max="12" step="0.05" value="${Math.log10(c.stars).toFixed(2)}" data-in="wgstars" aria-label="Number of stars">
      <p class="hint">From a 10 thousand star cluster-galaxy to a trillion-star giant. Bigger galaxies are wider; local stellar density, and so play, is similar.</p>
      ${Object.entries(GENOPT).map(([k, [label, t]]) => `<h3>${label}</h3>${opts(k, t)}`).join('')}
      <h3>Seed</h3><input id="wgseed" data-in="wgseed" value="${esc(c.seedText)}" placeholder="random" aria-label="Seed">
    </div><div>
      <canvas id="wgprev" width="440" height="440"></canvas>
      <div id="wgstats"></div>
    </div></div></section>
    <footer>${btn('introback', '', 'Back')}${btn('wgstart', '', 'Generate galaxy and start', false, 'big')}</footer></div>`, 'intro');
  drawGenPreview();
};
ACT.worldgen = () => UI.worldgen();
ACT.wgset = v => { const [k, val] = v.split(':'); UI.gen[k] = val; UI.worldgen(); };
ACT.wgstars = v => { UI.gen.stars = Math.round(Math.pow(10, +v) / Math.pow(10, Math.floor(+v) - 1)) * Math.pow(10, Math.floor(+v) - 1); const el = $panel.querySelector('#wgN'); if (el) el.textContent = fmtBig(UI.gen.stars); drawGenPreview(); };
ACT.wgseed = v => { UI.gen.seedText = v; drawGenPreview(); };
ACT.wgstart = () => { const c = Object.assign({}, UI.gen); c.seed = seedOf(c.seedText.trim()); delete c.seedText; startNew(c); };
// Preview: a face-on and an edge-on view of the galaxy, plus its expected star mix.
function drawGenPreview() {
  const cv2 = $panel.querySelector('#wgprev'); if (!cv2 || !cv2.getContext) return;
  const c = UI.gen, seed = c.seedText ? seedOf(c.seedText.trim()) : 1, g = makeGalaxy(Object.assign({}, c, { seed })), pts = sampleGalaxy(g, 4000, RNG(seed + 1));
  const x = cv2.getContext('2d'), W = cv2.width, H = cv2.height, top = H * 0.72, k = W * 0.42 / (g.R * 1.1);
  x.fillStyle = '#03040a'; x.fillRect(0, 0, W, H);
  for (const p of pts) { x.globalAlpha = p.b * 0.7; x.fillStyle = p.c; x.fillRect(W / 2 + p.x * k, top / 2 + p.y * k, 1.4, 1.4); x.fillRect(W / 2 + p.x * k, top + (H - top) / 2 - p.z * k, 1.2, 1.2); }
  x.globalAlpha = 1; x.fillStyle = '#9aa3b5'; x.font = '700 12px "LL Figures","Alegreya Sans",system-ui,sans-serif'; x.fillText('Face-on', 8, 16); x.fillText('Edge-on', 8, top + 14);
  x.strokeStyle = 'rgba(150,170,210,0.25)'; x.beginPath(); x.moveTo(0, top); x.lineTo(W, top); x.stroke();
  // expected star mix and metallicity over the sampled points
  const w = {}; let feh = 0, n = 0;
  for (const p of pts.slice(0, 600)) {
    const q = compAt(g, p.x / g.R, p.y / g.R, p.z / g.R), tot = q.tot || 1e-30, young = clamp(g.A.young * (q.disk + q.sf) / tot + g.T.sf * 0.5 * (q.sf + q.disk * q.arm * 0.8) / tot, 0, 0.92);
    for (const kk in STARCLASS) { const S = STARCLASS[kk]; w[kk] = (w[kk] || 0) + S.w * (kk === 'RG' || kk === 'WD' || kk === 'NS' ? g.A.oldMul : 1) * (1 - young) + S.wy * young; }
    feh += g.A.feh + (c.type === 'elliptical' ? 0.25 - 0.5 * Math.hypot(p.x, p.y, p.z) / g.R : 0.2 - 0.6 * Math.hypot(p.x, p.y) / g.R) + 0.1 * q.bulge / tot - 0.9 * q.halo / tot; n++;
  }
  const tw = Object.values(w).reduce((a, b) => a + b, 0), mix = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k2, v]) => `${STARCLASS[k2].n} ${(v / tw * 100).toFixed(v / tw < 0.01 ? 1 : 0)}%`).join(' · ');
  const el = $panel.querySelector('#wgstats');
  if (el) el.innerHTML = `<dl><dt>Diameter</dt><dd>about ${fmt(g.R * 2)} light-years</dd><dt>Stars</dt><dd>${fmtBig(c.stars)}</dd><dt>Mean metallicity</dt><dd>[Fe/H] ${(feh / n >= 0 ? '+' : '') + (feh / n).toFixed(2)} ${feh / n < -0.4 ? '(metal-poor: fewer planets)' : feh / n > 0.05 ? '(metal-rich: many planets)' : ''}</dd><dt>Star mix</dt><dd>${mix}</dd></dl>`;
}
