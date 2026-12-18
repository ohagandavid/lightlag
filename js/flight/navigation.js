'use strict';
// Flight: plotting a route across the gate network.
// Gate days along the plotted route.
function routeDays() { let d = 0, a = G.sys; for (const b of G.route) { const e = linkBetween(a, b); if (e) d += e.days; a = b; } return d; }
// Fastest route in gate days (every crossing costs time, wages and rations), avoiding collapsed
// links; searches outward a few thousand systems.
function plotRoute(to) {
  const d = new Map([[G.sys, 0]]), prev = new Map([[G.sys, null]]), done = new Set(), h = [[0, G.sys]];
  const push = x => { h.push(x); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  while (h.length && done.size < 6000) {
    const [du, u] = pop(); if (done.has(u)) continue; done.add(u); if (u === to) break;
    for (const e of links(u)) if (linkCond(e.key) > 0.02 && du + e.days < (d.has(e.to) ? d.get(e.to) : Infinity)) { d.set(e.to, du + e.days); prev.set(e.to, u); push([du + e.days, e.to]); }
  }
  const path = []; if (done.has(to)) { let c = to; while (c !== G.sys && c != null) { path.unshift(c); c = prev.get(c); } }
  G.route = path;
  if (G.mode !== 'dock' && path.length) { const g = navFor(SYS(G.sys), path[0]); if (g) F.nav = g; }
  if (!path.length && to === G.sys) { const j = G.jobs.find(j => j.to && locById(j.to).sys === to); if (j) F.nav = locById(j.to); }
}
// Plots a route to a system, and in port leaves a note of how long it is.
function chartRoute(sid) {
  plotRoute(sid);
  if (G.mode === 'dock') note(sid === G.sys ? `No jump needed: you are already in the ${SYS(sid).name} system.` : G.route.length ? `Route plotted to ${SYS(sid).name}: ${G.route.length} jump${G.route.length === 1 ? '' : 's'}, ${routeDays()} days in transit.` : `No safe route to ${SYS(sid).name} found within reach.`);
}
