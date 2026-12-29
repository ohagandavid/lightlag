'use strict';
// Flight: what a ship's people expect of the captain (mannersOf), when a ship takes offence at a
// slip of etiquette (offend), and the check that finds the slip (etiquette).
// mannersOf(e) changes nothing. It is null for a people with no custom and for a ship that is her
// enemy already; else { kind, r, speed, hail, settled, now, left }. now is what the ship does now, or
// would do if she came inside its distance now: 'offence', 'asks' (and gives her ASK_SECONDS), or
// 'passes' (lets it pass). left is the seconds left of its wait while it waits, or, when it passes only
// because of her first ARRIVAL_SECONDS in the system, the seconds until those end; else null.
// Speed-shy, Duellist, and Sweep-shy ships are always 'offence'. The Hail-first and Perimeter ships
// make room where there is none to give: a friend lets it pass in close quarters, and a friend in
// open space or anyone else in close quarters asks first (the wait is the ship's own: e.waitTo, on
// the flight clock F.sysT). Her enemy, and anyone who is no friend in open space, takes offence at once.
// Close quarters: within CLOSE_QUARTERS of the middle of a gate or of a settlement with a dock, and
// everywhere for her first ARRIVAL_SECONDS in a system.
function closeQuarters() {
  const arrival = F.sysT < ARRIVAL_SECONDS;
  let near = false;
  for (const l of SYS(G.sys).locs) {
    if (l.type !== 'gate' && !(l.settle && l.dock)) continue;
    const p = locPos(l, G.day);
    if (hyp(p.x - P.x, p.y - P.y) < CLOSE_QUARTERS) { near = true; break; }
  }
  return { near, arrival, close: near || arrival };
}
// A friend: its organisation's standing with her reads Friendly or Honoured, or it is of her own
// civilisation and that standing reads neither Wary nor Hostile.
function friendOf(e) {
  const r = Math.round(rep(e.org));
  return r >= 15 || (!!U.homeCiv && e.org === U.homeCiv.id && r >= -5);
}
function mannersOf(e) {
  const m = SP[e.fac] && SP[e.fac].manners;
  if (!m || hostileTo(e, P)) return null;
  const out = { kind: m.kind, r: m.r, speed: m.speed, hail: m.kind === 'hail', settled: m.kind === 'hail' && !!e.hailed, now: 'offence', left: null };
  if (m.kind !== 'hail' && m.kind !== 'proximity') return out;
  const q = closeQuarters(), friend = friendOf(e);
  const would = friend && q.close ? 'passes' : friend || q.close ? 'asks' : 'offence';
  if (would === 'passes') { out.now = 'passes'; if (!q.near) out.left = Math.max(0, ARRIVAL_SECONDS - F.sysT); }
  else if (e.waitTo != null && !out.settled && hyp(e.x - P.x, e.y - P.y) < m.r) { out.now = 'asks'; out.left = Math.max(0, e.waitTo - F.sysT); }
  else out.now = would;
  return out;
}
// A people's custom in words, with the hail key of the controls in her hands; null for a people with none.
function customText(fac) {
  const t = SP[fac] && SP[fac].etiqText;
  return t ? t.replace('[H]', keyHint('H')) : null;
}
// Learns the people's etiquette for the Encyclopedia Galactica, once.
function learnEtiquette(e) {
  if (G.etiqKnown[e.fac]) return;
  G.etiqKnown[e.fac] = 1; msg(`Encyclopedia: ${customText(e.fac)}`, '#ffe28a', true);
}
function offend(e, byScan = false) {
  if (e.hostP || e.offT > 0) return;
  e.offT = 8;
  const sp = SP[e.fac];
  const ch = P.st.xlat * (e.warned ? 0.35 : 1);
  if (R.f() < ch) { e.warned = true; msgFrom(e, '(translated) ' + R.pick(sp.forgive)); addRep(e.org, -1); }
  else {
    e.hostP = true; addRep(e.org, -3); msgFrom(e, R.pick(sp.offend)); sfx('alarm');
    for (const o of F.ents) if (o.org === e.org && o !== e && hyp(o.x - e.x, o.y - e.y) < 1400 && R.chance(0.6)) o.hostP = true;
  }
  learnEtiquette(e);
}
// What a ship of a Hail-first or Perimeter people says: a line in its people's voice, and, when it asks, a
// row from the game with the seconds it has left to give her.
function say(e, m, which) {
  learnEtiquette(e); // first, so a busy moment (the message column keeps 7) never loses the line
  msgFrom(e, R.pick(SP[e.fac][which]));
  if (which !== 'ask') return;
  const n = Math.max(1, Math.round(e.waitTo - F.sysT)), time = `within ${n} second${n > 1 ? 's' : ''}`;
  msg(m.hail ? `Hail ${keyHint('H')} ${time}, or pull back beyond ${m.r}.` : `Pull back beyond ${m.r} ${time}.`, '#ffcf7a');
}
// The other ships of its organisation that are waiting for her answer. One of them has the voice
// (e.voiced): the one that asked. The rest wait silently, each for its own 10 seconds.
const waiting = e => F.ents.filter(o => o !== e && o.org === e.org && o.waitTo != null && !o.dead && !o.hostP);
// An answered ship is content: if it had the voice, the next one that waits asks in its place.
function endWait(e) { e.waitTo = null; e.voiced = false; }
// A ship whose wait ends in a quarrel or a warning hands its voice on, since its question still stands.
function handOver(e) { const next = e.voiced && waiting(e)[0]; if (next) next.voiced = true; endWait(e); }
// A Hail-first or Perimeter ship that is too near her: lets it pass, asks, waits, or takes offence.
function room(e, m, d) {
  if (d >= m.r || m.settled) { endWait(e); return; } // answered: by distance, or by a hail
  if (m.now === 'passes') {
    if (e.waitTo != null) { endWait(e); F.stay[e.org] = true; return; } // content at once, and says nothing more
    if (!F.stay[e.org]) { F.stay[e.org] = true; say(e, m, 'spare'); }
    return;
  }
  if (e.waitTo == null) { // where she is and whose friend she is are read now, as it begins to wait
    if (m.now === 'offence') { offend(e); return; }
    e.waitTo = F.sysT + ASK_SECONDS;
    if (!waiting(e).length) { e.voiced = true; say(e, m, 'ask'); }
  } else if (F.sysT >= e.waitTo) { handOver(e); offend(e); }
  else if (!e.voiced && !waiting(e).some(o => o.voiced)) { e.voiced = true; say(e, m, 'ask'); }
}
// One hail answers every Hail-first ship that is waiting for one, whoever it was aimed at.
function answerHail() { for (const e of F.ents) if (e.waitTo != null && SP[e.fac].manners && SP[e.fac].manners.kind === 'hail') { e.hailed = true; endWait(e); } }
// A berth, a landing, or a wreck boarded answers every ship that is waiting, and ends the stay.
function answerStay() { for (const e of F.ents) endWait(e); F.stay = {}; }
// Does this slip offend? The old table, for a ship that is her enemy already by standing.
function slip(e, m, d, sp) {
  switch (m.kind) {
    case 'speed': return d < m.r && sp > m.speed;
    case 'weapons': return d < m.r && F.t - F.firedT < 0.3;
    case 'hail': return d < m.r && !e.hailed;
    case 'proximity': return d < m.r;
  }
  return false;
}
function etiquette() {
  const sp = hyp(P.vx, P.vy);
  if (!closeQuarters().close) F.stay = {};
  for (const e of F.ents) {
    if (e.dead) continue;
    if (e.hostP) { handOver(e); continue; } // a ship that turns hostile forgets its wait
    const own = SP[e.fac] && SP[e.fac].manners;
    if (!own) continue;
    if (e.offT > 0) { endWait(e); continue; } // a quiet ship is not waiting: it begins again when the quiet ends
    const d = hyp(e.x - P.x, e.y - P.y), m = mannersOf(e);
    if (!m) { endWait(e); if (slip(e, own, d, sp)) offend(e); continue; } // her enemy by standing, hostile or not yet: as it always was
    if (m.kind === 'hail' || m.kind === 'proximity') room(e, m, d);
    else if (slip(e, m, d, sp)) offend(e);
  }
}
