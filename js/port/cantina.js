'use strict';
// In port: the cantina: rumours (each line that tells of a place or a people carries it: sys, settle, sp), food, crew for hire, and news worth money.
function makeRumors(l, n, extra = []) {
  const out = [];
  const here = G.events.filter(e => knows(e, l.sys)).sort((a, b) => b.t - a.t).slice(0, 4);
  for (const e of here) { const h = hops(l.sys, e.sys); out.push({ k: 'news', sys: e.sys, t: e.text, meta: `happened ${ago(G.day - e.t)} in ${SYS(e.sys).name}, ${h} jump${h === 1 ? '' : 's'} away${e.sys === l.sys ? '' : `; reached here ${ago(G.day - (e.t + newsLag(e.sys, l.sys)))}`}` }); }
  const pool = [], near = bfs(l.sys, 4, 120), sp4 = new Set();
  for (const id of near.keys()) for (const p of SYS(id).peoples) sp4.add(p.sp);
  for (const sp of sp4) if (!G.etiqKnown[sp] && SP[sp].etiq) pool.push({ k: 'tip', sp, t: `A word of advice about ${peopleInText(sp)}: ${customText(sp)}` });
  const der = [...near.keys()].map(SYS).flatMap(s => s.locs.filter(x => (x.type === 'derelict' || x.type === 'anomaly') && !G.hints[x.id] && G.looted[x.id] == null && G.scanned[x.id] == null));
  for (const d of der.slice(0, 4)) pool.push({ k: 'hint', id: d.id, sys: d.sys, t: d.type === 'derelict' ? `A prospector swears there's ${d.ruin ? 'a dead settlement' : 'a dead ship'} in the ${SYS(d.sys).name} system. "Nobody's been aboard. Yet."` : `Pilots coming through ${SYS(d.sys).name} report sensor ghosts. Something strange out there.` });
  const others = [...near].filter(([id, h]) => h <= 3 && id !== l.sys).flatMap(([id]) => settlements(id));
  for (const o of others.slice(0, 6)) { const g = R.pick(ECON[o.econ].cons); pool.push({ k: 'price', sys: o.sys, settle: o.id, t: `They say ${o.sname} in ${SYS(o.sys).name} always pays well for ${GOOD[g].name.toLowerCase()}.` }); }
  const bad = [...near.keys()].filter(id => { const L = linkBetween(l.sys, id); return L && linkCond(L.key) < 0.55; });
  for (const id of bad.slice(0, 2)) pool.push({ k: 'tip', sys: id, t: `Don't take the gate to ${SYS(id).name} without a transit ward. Nobody's kept that link up in years.` });
  const prim = [...near.keys()].map(SYS).find(s => s.primitive && G.visited[s.id] == null);
  if (prim) pool.push({ k: 'lore', sys: prim.id, sp: prim.primitive, t: `There's a world in ${prim.name} where ${peopleInText(prim.primitive)} haven't left the ground yet. Folk say you can watch their fires from orbit.` });
  LORE.forEach(t => pool.push({ k: 'lore', t }));
  R.shuffle(pool);
  for (const r of pool.slice(0, n + extra.length)) out.push(r);
  for (const r of out) { if (r.k === 'tip') G.etiqKnown[r.sp] = 1; if (r.k === 'hint') G.hints[r.id] = 1; }
  return out;
}
function cuisine(l) { const sp = SP[l.sp]; const f = sp.food.concat(sp.drink); return l.stype === 'concourse' ? f.concat(SP.human.food.slice(0, 1), SP.human.drink.slice(0, 1)) : f; }
function crewCands(l) {
  const r = RNG(hashStr('crew' + l.id + Math.floor(G.day / 5)));
  const pops = (l.pops || SYS(l.sys).peoples).map(p => p.sp), sps = l.stype === 'concourse' ? [l.sp, 'human'] : l.sp === 'free' ? ['human', 'ossrek', 'kesh', 'thalm', 'free', 'burrin', 'kiriit'] : [l.sp, ...pops, 'human'];
  // Whether a berth's officer is a cook is drawn from a second generator of its own, so the first
  // is used exactly as before and every other candidate keeps the name, people, role, and fee
  // that berth had before cooks existed. A cook keeps that berth's name, people, and fee multiplier.
  const rc = RNG(hashStr('cook' + l.id + Math.floor(G.day / 5)));
  return [0, 1, 2].map(i => {
    const sp = r.pick(sps.filter(s => SP[s].crewNames.length)), was = r.pick(['gunner', 'engineer', 'pilot', 'linguist', 'medic', 'tactician', sp === 'vashti' || sp === 'oru' ? 'linguist' : 'gunner']);
    const name = r.pick(SP[sp].crewNames), k = r.range(0.8, 1.4), role = rc.chance(1 / 8) ? 'cook' : was;
    return { id: `${l.id}/${Math.floor(G.day / 5)}/${i}`, name, sp, role, fee: Math.round(ROLES[role].fee * k), wage: ROLES[role].wage };
  }).filter(c => !G.taken[c.id]);
}
// What a cantina pays for news it hasn't heard: more the further ahead of the lightlag it is,
// full price while it is under NEWS_FRESH days old, falling to nothing at NEWS_STALE days.
const NEWS_FRESH = 30, NEWS_STALE = 90;
function newsPay(e, sid) {
  const age = G.day - e.t, ahead = e.t + newsLag(e.sys, sid) - G.day;
  if (age >= NEWS_STALE) return 0;
  const k = age <= NEWS_FRESH ? 1 : 1 - (age - NEWS_FRESH) / (NEWS_STALE - NEWS_FRESH);
  return Math.max(10, Math.round(clamp(120 + ahead * 28, 100, 1200) * k / 10) * 10);
}

// Everything below returns whether it happened: false when the captain can't pay or there is
// nothing to do.
// Treats the crew to dish i of the local kitchen: morale up, unless it disagrees with them.
PORT.eat = function (i) {
  const l = PORT.loc, f = cuisine(l)[i], n = Math.max(1, crewCount()), cost = f[1] * n;
  if (G.p.credits < cost) return false; G.p.credits -= cost;
  if (f[3] && !pstats().medic && R.chance(0.35)) { G.p.morale = clamp(G.p.morale - f[2], 0, 100); note(R.pick([`The ${f[0].toLowerCase()} did not agree with human biology. Morale −${f[2]}. A medic would have helped.`, `Two of the crew spent the night in the head. The ${f[0].toLowerCase()} was "an experience". Morale −${f[2]}.`])); }
  else { G.p.morale = clamp(G.p.morale + f[2], 0, 100); note(`The crew enjoy ${f[0].toLowerCase()}. Morale +${f[2]}.`); PORT.rumors.push(...makeRumors(l, 1).slice(-1)); }
  sfx('cash');
  return true;
};
// Buys a stranger a drink, for one more piece of gossip.
PORT.drink = function () { if (G.p.credits < 20) return false; G.p.credits -= 20; const r = makeRumors(PORT.loc, 1).slice(-1); PORT.rumors.push(...r); return true; };
// Sells the locals a piece of news that has not reached them yet. They believe it from now on.
PORT.share = function (id) {
  const e = G.events.find(x => x.id === id), l = PORT.loc; if (!e || !l || G.known[e.id] == null || knows(e, l.sys)) return false;
  const pay = newsPay(e, l.sys); if (!pay) return false;
  (G.told[l.sys] = G.told[l.sys] || {})[e.id] = G.day;
  G.p.credits += pay; G.stats.news++; G.stats.earned += pay; addRep(l.owner, 1.5);
  note(`They pay ${fmt(pay)} cr for the news${e.type === 'peace' ? ' and immediately signal the border fleets to stand down' : e.type === 'war' ? ' and put their fleets on alert' : ''}.`);
  sfx('cash');
  return true;
};
// Signs on one of the cantina's candidates, for their fee.
PORT.hire = function (id) { const c = crewCands(PORT.loc).find(c => c.id === id); if (!c || G.p.credits < c.fee) return false; G.p.credits -= c.fee; G.taken[id] = 1; G.p.crew.push(crewMember(c.name, c.sp, c.role)); note(`${c.name} signs on as ${ROLES[c.role].name.toLowerCase()}.`); syncP(); return true; };
// Signs on a deckhand.
PORT.hireHand = function () { if (G.p.credits < ROLES.hand.fee) return false; G.p.credits -= ROLES.hand.fee; G.p.handSpecies[G.p.hands++] = PORT.loc?.sp || G.p.sp; syncP(); return true; };
