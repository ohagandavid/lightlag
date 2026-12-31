'use strict';
// Flight: the ways back from a deep hyperdrive jump, and the galley's warning.
// A captain far from home has at most 2 ways back: home, the capital her career began at, and the system her
// last hyperdrive jump left from. The map points to them (js/gui/map/arrows.js); nothing here is saved, as the
// log already records each crossing with the system it left.
// The system her last hyperdrive jump left from: the newest hyperdrive crossing among the log's entries, or null.
function jumpedFrom() {
  const e = G.log.find(x => x.kind === 'transit' && x.hyper && x.from != null);
  return e ? e.from : null;
}
// The ways back, home first: [{ sys, marks }], marks being ['home'], ['jumped'], or both for one system.
// The system she is in is never one.
function waysBack() {
  const home = U.homeCiv.cap, from = jumpedFrom(), out = [];
  if (home !== G.sys) out.push({ sys: home, marks: ['home'] });
  if (from != null && from !== G.sys) {
    const same = out.find(w => w.sys === from);
    if (same) same.marks.push('jumped'); else out.push({ sys: from, marks: ['jumped'] });
  }
  return out;
}
// What a gate and the hyperdrive say when a crossing is longer than the galley will last, in the same words:
// what the crossing is called ("the crossing", "the jump"), its days, and the crates the awake eat each day.
// Returns '' when the food in the hold lasts. Sleepers in cryobeds eat nothing (sleepPlan).
function galleyWarning(what, days) {
  const need = foodPerDay(true) * days, food = FOODS.reduce((a, f) => a + (G.p.cargo[f] || 0), 0);
  return food < need ? `Warning: ${what} takes ${plural(days, 'day')} and the galley holds ${food} of the ${plural(need, 'ration')} the crew will eat.` : '';
}
