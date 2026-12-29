'use strict';
// Story helpers for the Tactician's marks. This file runs inside the game page, loaded after story.js,
// and adds STORY.marks: ships held still where a story puts them, the marks and where they stand on the
// screen, and a stand-in for mannersOf (the story of when a friend asks first decides that, not this one).
STORY.marks = (function () {
  const ship = (fac, i = 0) => F.ents.filter(e => e.fac === fac && !e.dead && !e.gone)[i];
  // Holds every calm ship where it is, so a frame does not move it or spawn another.
  function hold() {
    F.spawnT = 1e9;
    for (const e of F.ents) if (!e.hostP && e.fac !== 'fauna') { e.vmax = 0; e.vx = 0; e.vy = 0; }
  }
  const mark = e => tacMarks().find(m => m.e === e) || null;
  // Where the layout puts the mark of a ship.
  const layout = e => markLayout().find(l => l.m.e === e) || null;
  // The unit vector from the captain's ship to e, and the metres between them.
  const toward = e => { const d = hyp(e.x - P.x, e.y - P.y) || 1; return { x: (e.x - P.x) / d, y: (e.y - P.y) / d, d }; };
  // The captain flies at v m/s towards e, or away from it when v is negative.
  function fly(e, v) { const u = toward(e); P.vx = u.x * v; P.vy = u.y * v; P.a = Math.atan2(u.y, u.x); }
  // The captain's ship stands d metres from e, on the side she came from, and flies at v towards it.
  function stand(e, d, v = 0) { const u = toward(e); P.x = e.x - u.x * d; P.y = e.y - u.y * d; fly(e, v); CAM.x = P.x; CAM.y = P.y; }
  // mannersOf as the game has it, but a ship with .stub says now as that does and its seconds left as the
  // clock runs them down; the ship holds off for good, as a ship that asks or lets it pass has not yet taken offence.
  function stub(e, now, left) {
    if (!STORY.mem.mannersOf) {
      STORY.mem.mannersOf = mannersOf;
      mannersOf = x => { const m = STORY.mem.mannersOf(x); return m && x.stub ? Object.assign(m, { now: x.stub.now, left: Math.round((x.stub.until - F.t) * 10) / 10 }) : m; };
    }
    e.stub = { now, until: F.t + left }; e.offT = 1e9;
  }
  // The seconds left to run, set again.
  const rest = (e, left) => { e.stub.until = F.t + left; };
  return { ship, hold, mark, layout, toward, fly, stand, stub, rest };
})();
