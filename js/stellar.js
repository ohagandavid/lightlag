'use strict';
// ================= black holes, neutron stars, white dwarfs, and multiple suns =================
// In flight: the pull of a black hole or neutron star, what touching a sun does, the autopilot's
// detour round a no-go ring, and the quests these places post (universe.js makes the places).

// ---------- gravity ----------
// The pull at the ship's position (in-system units a second, squared), and the no-go ring for
// this ship: where the pull equals its own thrust without the afterburner.
function wellHere() { const s = SYS(G.sys), w = wellOf(s); return w ? { w, ring: noGoR(w, P.st.acc), cls: s.star.cls } : null; }
function gravityTick(dt) {
  const h = wellHere(); if (!h) return;
  const d = hyp(P.x, P.y), g = wellPull(h.w, d);
  P.vx -= P.x / (d || 1) * g * dt; P.vy -= P.y / (d || 1) * g * dt;
}
// Touching a sun: a black hole swallows the ship, a neutron star's neutronium destroys it in a
// flash (no cheat saves either), a white dwarf's degenerate matter tears the hull through the
// shields, and any sun's heat drains the shields and then the hull.
function sunContact(dt) {
  const s = SYS(G.sys), god = G.cheat && G.cheat.god;
  for (const u of s.suns || []) {
    const c = sunPos(u, G.day), d = hyp(P.x - c.x, P.y - c.y), st = u.st, touch = st.r + P.size * 0.5;
    if (st.cls === 'BH') { if (d < touch) { msg('The ship slides through the event horizon. Nothing more is heard from it.', '#ff6a5a', true); swallowed(c, '#000'); return; } continue; }
    if (st.cls === 'NS') { if (d < touch) { msg('Contact with the neutronium: the ship vanishes in a blinding flash.', '#ff6a5a', true); swallowed(c, '#e8fbff'); return; } continue; }
    if (st.cls === 'WD' && d < touch && !god) {
      P.armor -= 60 * dt; P.hitT = 0.2;
      if (F.t % 1 < dt) msg('Degenerate matter tearing at the hull!', '#ff6a5a');
      if (P.armor <= 0) { playerDie(null); return; }
    }
    if (d < st.r * 1.7) {
      P.shield = Math.max(0, P.shield - 30 * dt); if (P.shield <= 0) P.armor -= 12 * dt;
      if (F.t % 1 < dt) msg('Hull temperature critical!', '#ff6a5a');
      if (P.armor <= 0) { playerDie(null); return; }
    }
  }
}
function swallowed(c, col) {
  if (F.dead) return;
  explode(P.x, P.y, P.size * 4, col === '#000' ? '#ffb070' : col); burst(c.x, c.y, '#fff', 40, 500, 0.8);
  F.shake = 12; F.pod = null; playerDie(null);
}

// ---------- the autopilot's detour ----------
// Where the autopilot should head for target p: p itself, or, if the straight line would cross
// the no-go ring (with a margin), the point where the ship's path grazes the ring on the side
// nearer the target. Inside the margin it climbs out first.
function avoidWell(p) {
  const h = wellHere(); if (!h) return p;
  const K = Math.min(h.ring * 1.3, Math.max(h.ring * 1.04, hyp(p.x, p.y) - 300)), dP = hyp(P.x, P.y);
  const ex = p.x - P.x, ey = p.y - P.y, L2 = ex * ex + ey * ey || 1, t = clamp(-(P.x * ex + P.y * ey) / L2, 0, 1);
  if (hyp(P.x + ex * t, P.y + ey * t) >= K) return p;
  const aP = Math.atan2(P.y, P.x), side = angNorm(Math.atan2(p.y, p.x) - aP) >= 0 ? 1 : -1;
  if (dP < K * 1.02) return polar(K * 1.3, aP + side * 0.4);
  return polar(K * 1.08, aP + side * (Math.acos(K / dP) + 0.08));
}

// ---------- quests ----------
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
  if (c.k === 'inspect') Object.assign(j, { type: 'inspect', sys: s.id, loc: c.t.id, pay: 1700 + 300 * h, deadline: G.day + j.days + 14, desc: `A ${c.t.name.replace(/^Derelict /, '')} is adrift close to the neutron star at ${s.name}. Fly within scanning range, staying clear of the star's pull, and scan it (C).` });
  if (c.k === 'tour') {
    const n = s.suns.length, kind = n === 3 ? 'ternary' : 'binary';
    Object.assign(j, { type: 'tour', sys: s.id, suns: n, seen: [], pax: r.int(1, 2), pay: 600 + 450 * n + 260 * h, deadline: G.day + j.days + h * 2 + 10 });
    j.desc = `Fly ${j.pax} stargazers across the ${kind} system ${s.name}: in by one gate, past each of its ${n} suns within ${SUN_VIEW / AU} AU, and out by a different gate. Needs ${j.pax} free berths.`;
  }
  j.pay = Math.round(j.pay / 10) * 10;
  return j;
}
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
const MARVEL = ['The stargazers crowd the viewports, silent, as %S fills the sky.', 'Someone in the hold starts to sing. %S burns on, indifferent and beautiful.', 'The stargazers watch %S wheel past its companion and forget to breathe.'];
function tourTick() {
  const s = SYS(G.sys);
  for (const j of G.jobs) if (j.type === 'tour' && j.sys === G.sys) s.suns.forEach((u, i) => {
    if (j.seen.includes(i)) return;
    const c = sunPos(u, G.day);
    if (hyp(P.x - c.x, P.y - c.y) < SUN_VIEW) { j.seen.push(i); msg(MARVEL[j.seen.length - 1].replace('%S', `the ${u.st.n.toLowerCase()}`) + ` (${j.seen.length} of ${j.suns} suns)`, '#ffe28a', true); }
  });
}
// Quests that end on docking: the researcher joins the station, the historian meets the elders.
function questArrive(j, l) {
  if (j.quest === 'well') { addRep(l.owner, 6); UI.notes.push(`${j.who} goes aboard ${l.sname}, already arguing about tidal data. The station's people thank you.`); }
  if (j.quest === 'elders') {
    G.met[l.id] = G.day; G.codex.vesper = 1; G.codex[l.owner] = 1; addRep(l.owner, 8);
    UI.notes.push(`The elders of ${l.sname} receive ${j.who} in the dim white light. They tell of their sun when it was young: a yellow star, and green worlds round it, long before it swelled and burned and shrank to an ember. They stayed. The codex records the meeting.`);
  }
}
const DERELICT_LOGS = [
  'Last entry: "Drive failed on approach. Too close to the cinder to burn out. We took the boat toward the gate. Tell them we tried."',
  'Last entry: "Radiation alarms for nine days now. The captain says the readings were worth it. Abandoning ship in the boats."',
  'Last entry: "The pull is worse than the charts said. Crew transferred to the tender. Leaving her to drift."'
];
function inspectScan(t) {
  for (const j of G.jobs.slice()) if (j.type === 'inspect' && j.loc === t.id) {
    G.scanned[t.id] = G.day;
    msg(`${t.name}: ${DERELICT_LOGS[t.seed % DERELICT_LOGS.length]}`, '#bde', true);
    completeJob(j, 'Derelict inspected; the record is yours to hand over.');
  }
}
