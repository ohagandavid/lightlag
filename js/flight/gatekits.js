'use strict';
// Flight: gates carried in a capital ship's cradle, and set down to open new links.
function buyGateKit(kit, l) {
  const K = GATEKIT[kit], h = HULL[G.p.hull], p = G.p;
  p.gatekits = p.gatekits || [];
  if (!h.gates || gateUnits(p.gatekits) + K.units > h.gates) return `Your ${h.name} has no room in its gate cradle for ${K.name.toLowerCase()}.`;
  if (p.credits < K.price) return `${K.name} costs ${fmt(K.price)} cr.`;
  p.credits -= K.price; p.gatekits.push({ kit, from: l.sys, d: G.day });
  return null;
}
// Sets down a small gate here, or joins a half-gate to the waiting half at loc.
function setDownGate(kitIdx, half) {
  const p = G.p, k = p.gatekits[kitIdx], K = GATEKIT[k.kit], s = SYS(G.sys);
  if (k.from === G.sys) return `This gate is tied to ${SYS(k.from).name}. Set it down somewhere else.`;
  if (links(G.sys).some(e => e.to === k.from)) return `${s.name} already has a gate to ${SYS(k.from).name}.`;
  let at;
  if (K.ring === 2) {
    if (!half || half.type !== 'gatehalf') return `Half of a medium gate needs its other half. Fly up to an unfinished gate and press ${keyHint('F')}.`;
    at = locPos(half, G.day);
  } else {
    if (s.locs.some(l => l.type === 'gate' && hyp(locPos(l, G.day).x - P.x, locPos(l, G.day).y - P.y) < 1500)) return 'Too close to another gate. Move at least 1,500 m clear.';
    at = { x: P.x, y: P.y };
  }
  G.gates = G.gates || [];
  G.gates.push({ a: G.sys, b: k.from, ring: K.ring, half: K.ring === 2, at: { [G.sys]: [Math.round(at.x), Math.round(at.y)] }, built: G.day });
  p.gatekits.splice(kitIdx, 1);
  rebuildLinks(G.gates);
  const e = links(G.sys).find(x => x.to === k.from), name = `${SYS(k.from).name} ${GATECLS[K.ring].sz} gate`;
  const far = { farName: `${s.name} ${GATECLS[K.ring].sz} gate`, pair: e && e.key, far: k.from, serves: [s.id] };
  if (half) Object.assign(half, far, { type: 'gate', name, links: [k.from], cls: K.ring, radius: GATECLS[K.ring].size, fixed: { x: at.x, y: at.y }, built: true });
  else s.locs.push(Object.assign({ type: 'gate', name, links: [k.from], fixed: { x: at.x, y: at.y }, radius: GATECLS[K.ring].size, cls: K.ring, built: true, id: s.id + ':' + s.locs.length, sys: s.id, idx: s.locs.length }, far));
  // the people here pay for the link, and both ends celebrate
  const pay = isPolity(s.owner) ? (K.ring === 2 ? 250000 : 60000) : 0;
  if (pay) { p.credits += pay; G.stats.earned += pay; addRep(s.owner, 10); }
  if (INHABITED.includes(s.status)) gateFestival(G.sys, k.from, K.ring, `a new ${GATECLS[K.ring].sz} gate links it to ${SYS(k.from).name}`);
  learnNews(G.sys);
  msg(`${K.ring === 2 ? 'The two halves lock together' : 'The gate unfolds'}: ${aan(GATECLS[K.ring].sz)} gate to ${SYS(k.from).name} (${e ? plural(e.days, 'day') : '? days'}) is open.${pay ? ` ${orgName(s.owner)} pay ${fmt(pay)} cr for the link and declare a festival.` : ''}`, '#ffe28a', true);
  if (pay) sfx('cash');
  return null;
}
function gateFestival(here, there, ring, why) {
  G.events.push({ id: `gate-${G.evSeq++}`, type: 'festival', sys: here, t: G.day, dur: EVT.festival.dur, goods: EVT.festival.goods || null, text: `Festival at ${SYS(here).name}: ${why}.`, gate: true });
}
// The first ship through a new gate is cheered at the far end too.
function gateArrival(from, to) {
  const g = (G.gates || []).find(g => (g.a === from && g.b === to) || (g.a === to && g.b === from));
  if (!g || g.through) return;
  g.through = G.day;
  if (INHABITED.includes(SYS(to).status)) { gateFestival(to, from, g.ring, `the first ship through the new ${GATECLS[g.ring].sz} gate from ${SYS(from).name} has arrived`); learnNews(to); msg(`${SYS(to).name} turns out to cheer the first ship through the new gate. A festival begins.`, '#ffe28a', true); }
}
