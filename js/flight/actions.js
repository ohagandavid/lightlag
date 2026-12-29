'use strict';
// Flight: what the captain does: dock, hail, scan, mind their manners, and pick targets.
// The nearest place in reach that F (or J, at a gate) does something at. A giant nobody lives on
// counts: there is no landing on it, but a ship can hold station above its clouds.
function nearestInteract() {
  const s = SYS(G.sys); let best = null, bd = Infinity;
  for (const l of s.locs) {
    if (l.type === 'anomaly' || l.type === 'farstar') continue;
    const p = locPos(l, G.day), d = hyp(p.x - P.x, p.y - P.y) - (l.radius || 30);
    const reach = l.type === 'gate' ? 170 : 110;
    if (d < reach && d < bd) { bd = d; best = l; }
  }
  return best;
}
function relSpeed(l) { const v = locVel(l, G.day); return hyp(P.vx - v.x, P.vy - v.y); }
function interact() {
  const l = nearestInteract(); if (!l) return;
  if (l.type === 'gate') return jump(l);
  if (l.type === 'gatehalf') {
    const i = (G.p.gatekits || []).findIndex(k => GATEKIT[k.kit].ring === 2);
    if (i < 0) return msg('Half of a medium gate, unfinished and dark. Its other half must be brought here in a worldship\'s gate cradle.', '#c9b6ff');
    const e = setDownGate(i, l); if (e) msg(e, '#ffcf7a'); return;
  }
  if (relSpeed(l) > 170) { msg(`Too fast to dock. Hold ${keyHint('S')} to match speed with a flip and burn or your forward engine.`, '#ffcf7a'); return; }
  announce('alongside', l);
}
function hail() {
  if (F.hailCD > 0) return; F.hailCD = 1.5;
  let e = F.target && !F.target.dead && F.target.kind === 'npc' && hyp(F.target.x - P.x, F.target.y - P.y) < 1800 ? F.target : null;
  if (!e) { let bd = 1600; for (const o of F.ents) { const d = hyp(o.x - P.x, o.y - P.y); if (d < bd) { bd = d; e = o; } } }
  if (!e) { msg('No one in hailing range.', '#889'); return; }
  sfx('hail');
  const sp = SP[e.fac];
  if (isPolity(e.org) && !G.codex[e.org]) { G.codex[e.org] = 1; G.codex[e.fac] = 1; msg(`First contact logged: ${orgName(e.org)}.`, sp.color, true); }
  if (e.fac === 'raider') { msgFrom(e, R.pick(sp.greet)); if (cargoUsed() === 0 && R.chance(0.2)) { e.role = 'trader'; e.dest = R.pick(SYS(G.sys).locs.filter(l => l.type === 'gate')); msgFrom(e, 'Empty hold? Not worth the ammo.'); } return; }
  if (e.fac === 'fauna') { msg(`${e.name}: ${R.pick(sp.greet)}`, sp.color); return; }
  e.hailed = true;
  if (e.hostP) {
    const ch = clamp(0.25 + P.st.xlat * 0.6 + rep(e.org) / 200 - (e.hailFails || 0) * 0.1, 0.05, 0.92);
    if (R.f() < ch) { e.hostP = false; e.enemy = null; e.offT = 12; e.warned = true; msgFrom(e, R.pick(sp.calm)); for (const o of F.ents) if (o.org === e.org && hyp(o.x - e.x, o.y - e.y) < 2200) { o.hostP = false; o.enemy = null; o.offT = 12; } }
    else { e.hailFails = (e.hailFails || 0) + 1; msg(R.pick(['Your apology translated as an insult to their grandmother.', 'The translator produced only static.', 'They heard "surrender your young". Hail failed.', 'Translation garbled. They are not listening.']), '#ff9a7a'); }
    return;
  }
  msgFrom(e, R.pick(sp.greet));
  // ships carry news from where they've been
  const unknown = G.events.filter(ev => G.known[ev.id] == null && knows(ev, G.sys) === false && G.day > ev.t + newsLag(ev.sys, G.sys) * 0.6);
  if (unknown.length && R.chance(0.5)) { const ev = R.pick(unknown); G.known[ev.id] = G.day; msg(`They pass on news: ${ev.text}`, '#9fd'); }
}
function scanStart() {
  let tgt = null;
  const st = P.st;
  if (F.target && !F.target.dead && hyp(F.target.x - P.x, F.target.y - P.y) < st.scan * 3) tgt = F.target;
  if (!tgt) {
    let bd = Infinity;
    for (const l of SYS(G.sys).locs) {
      if (l.type !== 'planet' && l.type !== 'anomaly' && l.type !== 'derelict') continue;
      const p = locPos(l, G.day), d = hyp(p.x - P.x, p.y - P.y) - l.radius;
      if (d < st.scan && d < bd) { bd = d; tgt = l; }
    }
  }
  if (!tgt) { msg(`Nothing within scan range (${Math.round(st.scan)}). Get closer to a world, anomaly, or ship.`, '#889'); return; }
  F.scan = { tgt, t: 0, need: tgt.kind === 'npc' ? 0.6 : 1.6 };
  sfx('scan');
  if (tgt.kind === 'npc' && SP[tgt.fac].etiq === 'scan') offend(tgt, true); // a sweep is an assault on a Sweep-shy people
}
function scanTick(dt) {
  const sc = F.scan; if (!sc) return;
  const t = sc.tgt, p = t.kind === 'npc' ? t : locPos(t, G.day);
  const range = (t.kind === 'npc' ? P.st.scan * 3 : P.st.scan) + (t.radius || 0) + 60;
  if (hyp(p.x - P.x, p.y - P.y) > range || t.dead) { F.scan = null; msg('Scan lost: out of range.', '#889'); return; }
  sc.t += dt; if (sc.t < sc.need) return;
  F.scan = null;
  const lab = hasFac('lab') ? 1.5 : 1;
  if (t.kind === 'npc') { msg(`Scan: ${t.name}, ${SP[t.fac].name} ${t.h.name || 'organism'}. Hull ${Math.round(t.armor)}/${Math.round(t.maxArmor)}, shields ${Math.round(t.shield)}. Armed: ${wpn(t.weapon).name}.`, '#bde'); return; }
  if (t.type === 'planet') {
    const prim = t.primitive ? ` Life signs: a ${t.primitive.era} civilisation of ${SP[t.primitive.sp].name}. Non-interference applies.` : '';
    if (prim && !G.codex[t.primitive.sp]) G.codex[t.primitive.sp] = 1;
    if (G.surveyed[t.id] != null) { msg(`${t.name}: already surveyed. ${locType(t)}, hazard ${t.hazard} (${PK[t.kind].ht}).${prim}`, '#bde'); return; }
    G.surveyed[t.id] = G.day; G.stats.surveys++;
    const v = Math.round((140 + t.hazard * 90 + (SYS(G.sys).owner ? 0 : 120) + (t.primitive ? 600 : 0) + (t.rogue ? 400 : 0)) * lab);
    G.p.data = (G.p.data || 0) + v;
    msg(`Survey complete: ${t.name}. ${locType(t)}, hazard ${t.hazard}: ${PK[t.kind].ht}.${prim} Data +${v} cr.`, '#ffe28a', !!prim);
    for (const j of G.jobs.slice()) if (j.type === 'survey' && j.sys === G.sys) { j.done++; if (j.done >= j.need) completeJob(j, 'Survey contract fulfilled; data transmitted.'); }
  } else if (t.type === 'anomaly') {
    if (G.scanned[t.id] != null) { msg(`${t.name}: already studied. It hums at you, reproachfully.`, '#bde'); return; }
    G.scanned[t.id] = G.day;
    const v = Math.round(R.range(1100, 2600) * lab); G.p.data = (G.p.data || 0) + v;
    const fx = R.int(0, 3);
    let extra = '';
    if (fx === 0) { G.day += 2; extra = 'Your chronometers disagree with each other. Two days have passed.'; }
    else if (fx === 1) { G.p.morale = Math.min(100, G.p.morale + 15); extra = 'The crew stood at the viewports for an hour. Morale +15.'; }
    else if (fx === 2) { const d = region(G.sys, 5, 200).map(SYS).filter(s => s.locs.some(l => l.type === 'derelict' && G.looted[l.id] == null)); if (d.length) { const s = R.pick(d); const l = s.locs.find(l => l.type === 'derelict' && G.looted[l.id] == null); G.hints[l.id] = 1; extra = `In the static: a distress beacon from ${s.name}. Marked on your map.`; } }
    else { P.shield = 0; extra = 'A surge drains your shields.'; }
    msg(`Anomaly studied: ${t.name}. Data +${v} cr. ${extra}`, '#ffe28a', true);
  } else if (t.type === 'derelict') {
    if (G.jobs.some(j => j.type === 'inspect' && j.loc === t.id)) return inspectScan(t);
    msg(`${t.name}: ${G.looted[t.id] != null ? 'already stripped.' : `life support dead, cargo bay sealed. Board with ${keyHint('F')}.`}`, '#bde');
    G.hints[t.id] = 1;
  }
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
  if (!G.etiqKnown[e.fac]) { G.etiqKnown[e.fac] = 1; msg(`Encyclopedia: ${sp.etiqText}`, '#ffe28a', true); }
}
function etiquette() {
  const sp = hyp(P.vx, P.vy);
  for (const e of F.ents) {
    if (!SP[e.fac].etiq || e.hostP || e.offT > 0 || e.dead) continue;
    const d = hyp(e.x - P.x, e.y - P.y);
    switch (SP[e.fac].etiq) {
      case 'speed': if (d < 450 && sp > 170) offend(e); break;
      case 'weapons': if (d < 800 && F.t - F.firedT < 0.3) offend(e); break;
      case 'hail': if (d < 380 && !e.hailed) offend(e); break;
      case 'proximity': if (d < 320) offend(e); break;
    }
  }
}
function cycleTarget(hostileOnly) {
  const list = F.ents.filter(e => !e.dead && hyp(e.x - P.x, e.y - P.y) < P.st.radar && (!hostileOnly || hostileTo(e, P))).sort((a, b) => hyp(a.x - P.x, a.y - P.y) - hyp(b.x - P.x, b.y - P.y));
  if (!list.length) { F.target = null; return; }
  const i = list.indexOf(F.target); F.target = hostileOnly ? list[0] : list[(i + 1) % list.length];
}
function cycleNav() {
  const s = SYS(G.sys);
  const list = s.locs.filter(l => l.settle || l.type === 'gate' || l.type === 'derelict' || l.type === 'anomaly' || (l.type === 'planet' && !l.moon)).sort((a, b) => { const pa = locPos(a, G.day), pb = locPos(b, G.day); return hyp(pa.x - P.x, pa.y - P.y) - hyp(pb.x - P.x, pb.y - P.y); });
  const i = list.indexOf(F.nav); F.nav = list[(i + 1) % list.length];
  msg(`Destination: ${locName(F.nav)} (${locType(F.nav)})`, '#9cf');
}
