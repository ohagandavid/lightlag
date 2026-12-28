'use strict';
// The living galaxy: news, wars, and who has heard of them yet.
function knows(e, sid) { return G.day >= e.t + newsLag(e.sys, sid) || !!(G.told[sid] && G.told[sid][e.id] != null); }
function learnNews(sid) {
  materializeBackgroundNews(sid);
  let n = 0;
  for (const e of G.events) if (G.known[e.id] == null && knows(e, sid)) { G.known[e.id] = G.day; n++; }
  return n;
}
function evtActive(e) { return e.dur && G.day >= e.t && G.day < e.t + e.dur; }
function warState(a, b, sid) { // what system sid believes about a vs b
  if (a === b) return false;
  let st = false, t = -Infinity;
  for (const e of G.events) if ((e.type === 'war' || e.type === 'peace') && ((e.a === a && e.b === b) || (e.a === b && e.b === a)) && e.t > t && knows(e, sid)) { t = e.t; st = e.type === 'war'; }
  return st;
}
function trueWar(a, b) { let st = false, t = -Infinity; for (const e of G.events) if ((e.type === 'war' || e.type === 'peace') && ((e.a === a && e.b === b) || (e.a === b && e.b === a)) && e.t > t) { t = e.t; st = e.type === 'war'; } return st; }
// Detailed incidents happen near the captain; background-news.js supplies distant implicit history.
const NEWS_HOPS = 6;
function borders(sids) {
  const out = [];
  for (const a of sids) {
    const oa = polOf(a).owner; if (!isPolity(oa)) continue;
    for (const e of links(a)) { const ob = polOf(e.to).owner; if (isPolity(ob) && ob !== oa && (!SP[ORG(oa).sp].nodock && !SP[ORG(ob).sp].nodock || R.chance(0.2))) out.push([a, e.to, oa, ob]); }
  }
  return out;
}
function makeEvent(t) {
  const near = region(G.sys, NEWS_HOPS), inhabited = near.filter(id => INHABITED.includes(polOf(id).status) && !SP[ORG(polOf(id).owner).sp].nodock && settlements(id).length);
  let type = R.wpick(Object.fromEntries(Object.entries(EVT).map(([k, v]) => [k, v.w])));
  const e = { id: 'e' + (G.evSeq++), type, t };
  if (type === 'war') {
    const bs = borders(near).filter(([, , a, b]) => { const A = ORG(a), B = ORG(b); return R.chance(0.35 + (A.moral === 'E' || B.moral === 'E' ? 0.4 : 0) + (A.law === 'C' || B.law === 'C' ? 0.15 : 0)); });
    if (!bs.length) return null;
    const [a, , A, B] = R.pick(bs);
    e.a = A; e.b = B; e.sys = a;
    if (trueWar(A, B)) { e.type = 'peace'; e.text = `Treaty signed at ${sysName(stub(a))}: ${orgName(A)} and ${orgName(B)} have ended their war.`; }
    else e.text = `Border incident at ${sysName(stub(a))}. ${orgName(A)} and ${orgName(B)} are at war.`;
    return e;
  }
  if (!inhabited.length) return null;
  let sid = R.pick(inhabited);
  if (type === 'gatewear') { const c = near.filter(id => polOf(id).status !== 'core' && links(id).some(l => !l.crawl)); if (!c.length) return null; sid = R.pick(c); }
  const s = SYS(sid); e.sys = sid;
  const L = R.pick(settlements(sid)) || null;
  Object.assign(e, { dur: EVT[type].dur, goods: EVT[type].goods || null });
  e.text = EVT[type].t.replace('%L', L ? L.sname : s.name).replace('%S', s.name).replace('%C', cap(orgName(s.clan || 'wake')));
  if (type === 'gatewear') for (const l of links(sid)) if (!l.crawl) G.wear[l.key] = Math.min(0.6, (G.wear[l.key] || 0) + R.range(0.08, 0.2));
  return e;
}
function pushEvent(t) { const e = makeEvent(t); if (e) G.events.push(e); return e; }
