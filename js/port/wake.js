'use strict';
// In port: where a captain who has lost her ship wakes. The hauler that picks up her pod sets her down at
// the port nearest where the ship was lost (F.lost, js/flight/combat.js), if she can walk off the ship there.
const WAKE = { jumps: 8, ly: 30 }; // how far the hauler carries her: through the gates, then by hyperdrive

// A ship in system sid on a day can leave it by a gate that stands, its own or a companion star's.
function canLeave(sid, day) {
  const seen = new Set([sid]), todo = [sid];
  while (todo.length) for (const e of links(todo.pop())) {
    if (!e.crawl) { if (linkCond(e.key, day) > 0.02) return true; } else if (!seen.has(e.to)) { seen.add(e.to); todo.push(e.to); }
  }
  return false;
}
// Whether she could walk off at port l in a ship of tolerance env.
const walksOff = (l, env, day) => rep(l.owner) >= -30 && wayAboard(l, env, G.p.sp).aboard && canLeave(l.sys, day);
// Where a hauler from system `from` comes into system sid: at its gate to that system; else, for a crawl,
// where the companion star's own mark lies seen from here (the mark sits in the map of the star she left, so
// it is that mark's point less its centre); else on the gate ring, by hyperdrive out of the dark on that side.
function comesIn(sid, from) {
  const s = SYS(sid), g = gateFor(s, from), m = SYS(from).locs.find(l => l.type === 'farstar' && l.to === sid), a = stub(from), b = stub(sid);
  return g ? g.fixed : m ? { x: m.fixed.x - m.centre.x, y: m.fixed.y - m.centre.y } : polar(s.gateR, Math.atan2(a.y - b.y, a.x - b.x));
}
// The port of system sid nearest the point `at` there that takes her, or null.
function takesHer(sid, at, env, day) {
  let best = null, bd = Infinity;
  for (const l of settlements(sid)) if (walksOff(l, env, day)) { const p = locPos(l, day), d = hyp(p.x - at.x, p.y - at.y); if (d < bd) { bd = d; best = l; } }
  return best;
}
// The port she wakes at, for a ship lost at w = { sys, x, y, day }: the nearest in the system; else in the
// nearest system by the gates (fewest jumps, then days, then light-years); else the nearest by hyperdrive.
function portNear(w) {
  const env = insurerTerms().skiff ? HULL.skiff.env : pstats().env, home = stub(w.sys);
  const here = takesHer(w.sys, w, env, w.day); if (here) return here;
  const seen = new Set([w.sys]); let front = [{ id: w.sys, days: 0 }];
  for (let h = 1; h <= WAKE.jumps && front.length; h++) {
    const next = new Map();
    for (const u of front) for (const e of links(u.id)) {
      if (seen.has(e.to) || linkCond(e.key, w.day) <= 0.02) continue;
      const days = u.days + e.days, was = next.get(e.to);
      if (!was || days < was.days) next.set(e.to, { id: e.to, days, from: u.id });
    }
    front = [...next.values()].sort((a, b) => a.days - b.days || dist3(home, stub(a.id)) - dist3(home, stub(b.id)));
    for (const n of front) { seen.add(n.id); const l = takesHer(n.id, comesIn(n.id, n.from), env, w.day); if (l) return l; }
  }
  const deep = deepNode(), dark = nodesNear(home, WAKE.ly).map(x => x[1]);
  if (deep && dist3(home, deep) <= WAKE.ly) dark.push(deep);
  for (const b of dark.sort((p, q) => dist3(home, p) - dist3(home, q))) { const l = b.id !== w.sys && takesHer(b.id, comesIn(b.id, w.sys), env, w.day); if (l) return l; }
  return locById(G.p.lastDock);
}
// The port she will wake at; it changes nothing. The world holds while the offer is open, so asking again gives the same.
PORT.wakesAt = () => portNear(F.lost || { sys: G.sys, x: P.x, y: P.y, day: G.day });
