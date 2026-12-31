'use strict';
// Flight: the quests of the strange stars: tours, researchers, pilgrims, and derelict logs.
// Arriving in a tour's system: note the way in. Leaving it: paid if every sun was seen and the
// way out is a different gate; otherwise the stargazers grumble and wait for another pass.
function tourEnter(sid, from) { for (const j of G.jobs) if (j.type === 'tour' && j.sys === sid) { j.inFrom = from == null ? null : from; j.seen = []; } }
function tourLeave(to) {
  for (const j of G.jobs.slice()) if (j.type === 'tour' && j.sys === G.sys) {
    if (j.seen.length >= j.suns && to !== j.inFrom) completeJob(j, `The stargazers file off, still talking about the suns of ${SYS(j.sys).name}.`);
    else if (j.seen.length < j.suns) msg(`The stargazers are disappointed: they saw ${j.seen.length} of the ${j.suns} suns of ${SYS(j.sys).name}. They want another pass.`, '#ffcf7a', true);
    else msg('The stargazers wanted to cross the system, not go back the way they came.', '#ffcf7a', true);
  }
}
function tourTick() {
  const s = SYS(G.sys);
  for (const j of G.jobs) if (j.type === 'tour' && j.sys === G.sys) s.suns.forEach((u, i) => {
    if (j.seen.includes(i)) return;
    const c = sunPos(u, G.day);
    if (hyp(P.x - c.x, P.y - c.y) < SUN_VIEW) { j.seen.push(i); const sun = `the ${u.st.name.toLowerCase()}`; msg(MARVEL[j.seen.length - 1].replace(/(^|[.!?] )%S/, (m, a) => a + cap(sun)).replace('%S', sun) + ` (${j.seen.length} of ${j.suns} suns)`, '#ffe28a', true); }
  });
}
// Quests that end on docking: the researcher joins the station, the historian meets the elders.
function questArrive(j, l) {
  if (j.quest === 'well') { addRep(l.owner, 6); note(`${j.who} goes aboard ${l.sname}, already arguing about tidal data. The station's people thank you.`); }
  if (j.quest === 'elders') {
    G.met[l.id] = G.day; G.codex.vesper = 1; G.codex[l.owner] = 1; addRep(l.owner, 8);
    note(`The elders of ${l.sname} receive ${j.who} in the dim white light. They tell of their sun when it was young: a yellow star, and green worlds round it, long before it swelled and burned and shrank to an ember. They stayed. The Encyclopedia Galactica records the meeting.`);
  }
}
function inspectScan(t) {
  for (const j of G.jobs.slice()) if (j.type === 'inspect' && j.loc === t.id) {
    G.scanned[t.id] = G.day;
    msg(`${t.name}: ${DERELICT_LOGS[t.seed % DERELICT_LOGS.length]}`, '#bde', true);
    completeJob(j, 'Derelict inspected; the record is yours to hand over.');
  }
}
