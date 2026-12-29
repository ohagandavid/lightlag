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
  // Moves the captain, every ship, and the camera together, so that the captain stands at (x, y).
  function shift(x, y) {
    const dx = x - P.x, dy = y - P.y;
    P.x = x; P.y = y; CAM.x = x; CAM.y = y;
    for (const e of F.ents) { e.x += dx; e.y += dy; if (e.wp) { e.wp.x += dx; e.wp.y += dy; } }
  }
  // Beside the port she cast off from, 300 m from its middle: close quarters, where a stranger asks first and a friend lets it pass.
  function beside() { const p = locPos(locById(G.p.lastDock), G.day); shift(p.x + 300, p.y); }
  // Far from every gate and dock of the system, with the seconds of her first ARRIVAL_SECONDS in it that are left to run: open space.
  function open(left) {
    let far = 0; for (const l of SYS(G.sys).locs) { const p = locPos(l, G.day); far = Math.max(far, hyp(p.x, p.y) + (l.radius || 0)); }
    shift(far + 4000, 0); F.sysT = ARRIVAL_SECONDS - left;
  }
  return { ship, hold, mark, layout, toward, fly, stand, shift, beside, open };
})();
