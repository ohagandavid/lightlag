'use strict';
// The living galaxy: the contracts a settlement posts on its board.
// The 7 kinds of passenger, each in the words for 1 of them and the words for several.
const PAX_KINDS = [['a pilgrim', 'pilgrims'], ['a refugee', 'refugees'], ['a surveyor', 'surveyors'], ['a touring singer', 'a touring choir'], ['a brood-auditor', 'brood-auditors'], ['a honeymooner', 'honeymooners'], ['a very quiet diplomat', 'very quiet diplomats']];
// The 1 system a contract is bound for: the one it names, or else the system of its port. A
// place's id reads "<system>:<place>", so the system is what stands before the last ":", worked
// out from the id alone, without generating the system. A contract with neither is bound nowhere.
function jobSystem(j) {
  if (j.sys != null) return j.sys;
  return j.to ? j.to.slice(0, j.to.lastIndexOf(':')) : null;
}
function boardJobs(l) {
  const bucket = Math.floor(G.day / 5);
  const r = RNG(hashStr(l.id + '/' + bucket + '/' + U.seed));
  const jobs = [];
  const n = r.int(3, 5), reach = bfs(l.sys, 6, 400);
  const near = (min, max, pred) => [...reach].filter(([id, h]) => h >= min && h <= max && pred(SYS(id))).map(([id]) => SYS(id));
  for (let i = 0; i < n; i++) {
    const id = `${l.id}/${bucket}/${i}`;
    const type = r.wpick({ deliver: 3, courier: 2.2, bounty: 1.4, mining: l.econ === 'industrial' || l.econ === 'refinery' || l.econ === 'hightech' ? 1.5 : 0.4, survey: 1, passenger: 1.2 });
    const j = { id, type, from: l.id, owner: l.owner };
    if (type === 'deliver' || type === 'courier' || type === 'passenger') {
      const cands = near(type === 'courier' ? 2 : 1, type === 'courier' ? 6 : 4, s => settlements(s.id).some(x => !SP[x.sp].nodock));
      if (!cands.length) continue;
      const ts = r.pick(cands), tl = r.pick(settlements(ts.id)), h = hops(l.sys, ts.id);
      j.to = tl.id; j.hops = h; j.lag = newsLag(l.sys, ts.id); j.days = lag(l.sys, ts.id);
      if (type === 'deliver') { j.good = r.pick(['mach', 'food', 'meds', 'textile', 'elec', 'metal', 'data']); j.qty = r.int(4, 25); j.pay = 140 * h + j.qty * GOOD[j.good].base * 0.25 + 150; j.deadline = G.day + j.days + h * 2.5 + 4; j.desc = `Haul ${j.qty} crates of sealed ${GOOD[j.good].name.toLowerCase()} to ${tl.sname} (${ts.name}).`; }
      if (type === 'courier') { j.pay = 300 + 170 * h + j.lag * 12; j.deadline = G.day + j.days + h * 1.8 + 3; j.desc = `Carry a sealed message to ${tl.sname} (${ts.name}). Waiting for the mail runs it would take ${plural(Math.round(j.lag), 'day')}; leave now and it gets there about ${plural(Math.max(1, Math.round(j.lag - j.days)), 'day')} sooner.`; }
      if (type === 'passenger') { j.pax = r.int(1, 4); j.pay = 260 * j.pax * h + 200; j.deadline = G.day + j.days + h * 2.5 + 4; const who = r.pick(PAX_KINDS)[j.pax > 1 ? 1 : 0]; j.desc = `Transport ${plural(j.pax, 'passenger')} (${who}) to ${tl.sname} (${ts.name}). Needs ${plural(j.pax, 'free berth')}.`; }
    } else if (type === 'bounty') {
      const cands = near(0, 3, s => s.pirate > 0.2 && !(s.owner && SP[ORG(s.owner).sp].nodock));
      if (!cands.length) continue;
      const ts = r.pick(cands); j.sys = ts.id; j.count = r.int(2, 5); j.pay = 1200 + 650 * j.count; j.deadline = G.day + lag(l.sys, ts.id) + 12; j.target = raiderOrg(ts);
      j.desc = `Destroy a pack of ${j.count} raiders from ${orgName(j.target)} operating in ${ts.name}. They'll find you when you ${ts.id === l.sys ? 'leave the dock' : 'arrive'}.`;
    } else if (type === 'mining') {
      j.good = r.pick(['ore', 'ore', 'water', 'crystal', 'iso']); j.qty = j.good === 'iso' || j.good === 'crystal' ? r.int(3, 8) : r.int(10, 30);
      j.pay = Math.round(j.qty * GOOD[j.good].base * 1.9); j.deadline = G.day + 15; j.to = l.id;
      j.desc = `Deliver ${j.qty} units of ${GOOD[j.good].name.toLowerCase()} here. Mining it yourself is encouraged.`;
    } else if (type === 'survey') {
      const cands = near(1, 4, s => !(s.owner && SP[ORG(s.owner).sp].nodock) && s.locs.filter(p => p.type === 'planet' && G.surveyed[p.id] == null).length >= 2);
      if (!cands.length) continue;
      const ts = r.pick(cands); j.sys = ts.id; j.need = Math.min(3, ts.locs.filter(p => p.type === 'planet' && G.surveyed[p.id] == null).length);
      j.pay = 700 + 420 * j.need + (ts.owner ? 0 : 500); j.deadline = G.day + lag(l.sys, ts.id) + 16; j.done = 0;
      j.desc = `Survey ${j.need} unscanned worlds in ${ts.name}${ts.owner ? '' : ' (unclaimed space)'}. Scan with [C].`;
    }
    j.pay = Math.round(j.pay / 10) * 10;
    if (!G.taken[id]) jobs.push(j); // a contract taken is still drawn, so those after it stay as they were
  }
  const q = questJob(l, bucket, reach); if (q) jobs.push(q); // a quest to a stellar cinder or a multiple star
  return jobs;
}

// Each job board within QUEST_HOPS of one of these places may post its quest: a researcher for
// a black hole's station, a derelict to inspect beside a neutron star, a historian for the
// ancient Vesperi, or stargazers to fly across a binary or ternary system.
const QUEST_HOPS = 6, QUEST_CHANCE = 0.7, SUN_VIEW = 2 * AU;
function questJob(l, bucket, reach) {
  const id = `${l.id}/${bucket}/q`; if (G.taken[id]) return null;
  const r = RNG(hashStr(id + '/' + U.seed)); if (!r.chance(QUEST_CHANCE)) return null;
  const cands = [];
  for (const [sid, h] of reach) {
    if (h > QUEST_HOPS || sid === l.sys) continue;
    const st = starOf(stub(sid)); if (!st) continue;
    if (!['BH', 'NS', 'WD'].includes(st.cls) && !st.comps) continue;
    const s = SYS(sid);
    const well = s.locs.find(x => x.well), der = s.locs.find(x => x.drift && G.looted[x.id] == null && G.scanned[x.id] == null), hall = s.locs.find(x => x.stype === 'elderhold');
    if (well) cands.push({ k: 'well', s, h, t: well });
    if (der) cands.push({ k: 'inspect', s, h, t: der });
    if (hall) cands.push({ k: 'elders', s, h, t: hall });
    if (s.suns.length > 1 && s.locs.filter(x => x.type === 'gate').length >= 2) cands.push({ k: 'tour', s, h });
  }
  if (!cands.length) return null;
  // each board keeps to one quest, posted now and then
  const c = RNG(hashStr(l.id + '/quest/' + U.seed)).pick(cands), s = c.s, h = c.h, j = { id, from: l.id, owner: l.owner, quest: c.k, hops: h, lag: newsLag(l.sys, s.id), days: lag(l.sys, s.id) };
  const name = r.pick(['Dr. Imre Tal', 'Professor Ama Quaye', 'Senior Fellow Ruo Wen', 'Dr. Ilse Varga', 'Archivist Tomé Sá']);
  if (c.k === 'well') Object.assign(j, { type: 'passenger', pax: 1, to: c.t.id, who: name, pay: 1500 + 380 * h, deadline: G.day + j.days + h * 2.5 + 6, desc: `Carry ${name}, a researcher, to ${c.t.sname} in orbit round the black hole at ${s.name}. Keep outside the no-go ring your gravitic-assist HUD marks: inside it your engines can't climb out.` });
  if (c.k === 'elders') Object.assign(j, { type: 'passenger', pax: 1, to: c.t.id, who: name, pay: 1300 + 340 * h, deadline: G.day + j.days + h * 2.5 + 8, desc: `Carry ${name}, a historian, to ${c.t.sname} at the white dwarf ${s.name}, to hear the ancient Vesperi tell their histories.` });
  if (c.k === 'inspect') Object.assign(j, { type: 'inspect', sys: s.id, loc: c.t.id, pay: 1700 + 300 * h, deadline: G.day + j.days + 14, desc: `${cap(aan(c.t.name.replace(/^Derelict /, '')))} is adrift close to the neutron star at ${s.name}. Fly within scanning range, staying clear of the star's pull, and scan it [C].` });
  if (c.k === 'tour') {
    const n = s.suns.length, kind = n === 3 ? 'ternary' : 'binary';
    Object.assign(j, { type: 'tour', sys: s.id, suns: n, seen: [], pax: r.int(1, 2), pay: 600 + 450 * n + 260 * h, deadline: G.day + j.days + h * 2 + 10 });
    j.desc = `Fly ${plural(j.pax, 'stargazer')} across the ${kind} system ${s.name}: in by one gate, past each of its ${n} suns within ${SUN_VIEW / AU} AU, and out by a different gate. Needs ${plural(j.pax, 'free berth')}.`;
  }
  j.pay = Math.round(j.pay / 10) * 10;
  return j;
}
