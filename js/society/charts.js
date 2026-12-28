'use strict';
// The living galaxy: what a captain's charts hold. A system she has visited is charted; one a gate
// away from it is near, and she knows its holder, its status, and its gate links; any other is
// uncharted, and she knows only where it lies. The gate map and the Encyclopedia Galactica both ask.
const CHARTS = { g: null, n: -1, near: null };
// The systems she has visited and every system one gate from them, counted afresh only when she
// has visited another system (a visit is never undone).
function nearSet() {
  const n = Object.keys(G.visited).length;
  if (CHARTS.g === G && CHARTS.u === U && CHARTS.n === n) return CHARTS.near;
  const near = new Set(Object.keys(G.visited));
  for (const v of Object.keys(G.visited)) for (const e of links(v)) near.add(e.to);
  Object.assign(CHARTS, { g: G, u: U, n, near });
  return near;
}
const isNear = sid => sid === G.sys || nearSet().has(sid);
