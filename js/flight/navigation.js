'use strict';
// Flight: plotting a route across the gate network. A route has stops (G.stops: the systems she
// means to call at, in her order, at most STOPS_MAX) and runs from each to the next by the
// fastest chain of gates; G.route is the plain list of systems still to enter, every leg end to end.
const STOPS_MAX = 6;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// Gate days along the plotted route.
function routeDays() { let d = 0, a = G.sys; for (const b of G.route) { const e = linkBetween(a, b); if (e) d += e.days; a = b; } return d; }
// Fastest chain of gates in gate days (every crossing costs time, wages and rations) from one system
// to another, avoiding collapsed links: the systems entered, [] when she is there, null when no safe
// chain is within reach. Searches outward a few thousand systems, and stops when it gets there.
function chain(from, to) {
  if (from === to) return [];
  const d = new Map([[from, 0]]), prev = new Map([[from, null]]), done = new Set(), h = [[0, from]];
  const push = x => { h.push(x); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
  while (h.length && done.size < 6000) {
    const [du, u] = pop(); if (done.has(u)) continue; done.add(u); if (u === to) break;
    for (const e of links(u)) if (linkCond(e.key) > 0.02 && du + e.days < (d.has(e.to) ? d.get(e.to) : Infinity)) { d.set(e.to, du + e.days); prev.set(e.to, u); push([du + e.days, e.to]); }
  }
  if (!done.has(to)) return null;
  const path = []; for (let c = to; c !== from && c != null; c = prev.get(c)) path.unshift(c);
  return path;
}
// The route a leg at a time from a system: the systems for the first n stops that a chain reaches.
function laidLegs(stops, from) {
  const route = []; let at = from;
  for (let n = 0; n < stops.length; n++) { const c = chain(at, stops[n]); if (!c) return { route, n }; route.push(...c); at = stops[n]; }
  return { route, n: stops.length };
}
// The systems from here (or `from`) through every stop, or null when a leg has no safe chain. Changes nothing.
function layRoute(stops, from = G.sys) { const r = laidLegs(stops, from); return r.n === stops.length ? r.route : null; }
// Whether the plotted route, walked from a system, crosses a link that has collapsed since (the bound chain() keeps to).
function routeBroken(from = G.sys) {
  let a = from; for (const b of G.route) { const e = linkBetween(a, b); if (!e || linkCond(e.key) <= 0.02) return true; a = b; }
  return false;
}
// Where each stop ends in G.route, as the count of systems up to and with it (each leg ends at its stop, and only there).
function stopEnds() {
  const ends = []; let at = 0;
  for (const s of G.stops) { const i = G.route.indexOf(s, at); if (i < 0) break; at = i + 1; ends.push(at); }
  return ends;
}
// A row for each stop: the jumps and gate days from the stop before (or from here), and the day she would arrive.
function routeStops() {
  const rows = [], ends = stopEnds(); let from = 0, a = G.sys, day = G.day;
  for (let k = 0; k < ends.length; k++) {
    let days = 0; for (let i = from; i < ends[k]; i++) { const e = linkBetween(a, G.route[i]); if (e) days += e.days; a = G.route[i]; }
    day += days; rows.push({ sys: G.stops[k], jumps: ends[k] - from, days, arrive: day }); from = ends[k];
  }
  return rows;
}
// Days to spare (rounded down) or days late (rounded up) of arriving on a day against a deadline.
function slack(arrive, deadline) { const d = Math.round((deadline - arrive) * 1e6) / 1e6; return d >= 0 ? { late: false, days: Math.floor(d) } : { late: true, days: Math.ceil(-d) }; }
// What the route is, in words.
const routeText = () => G.stops.length === 1 ? `Route plotted to ${SYS(G.stops[0]).name}: ${plural(G.route.length, 'jump')}, ${plural(routeDays(), 'day')} in transit.` : `Route plotted: ${plural(G.stops.length, 'stop')}, ${plural(G.route.length, 'jump')}, and ${plural(routeDays(), 'day')} in transit.`;
// Points the nav target at the route's next gate, in flight.
function navToRoute() { if (G.mode !== 'dock' && G.route.length) { const g = navFor(SYS(G.sys), G.route[0]); if (g) F.nav = g; } }
// Plots a route to 1 stop, replacing any route. { ok, text }: the route's note, or why none was plotted:
// where no safe chain of gates reaches, or she is already there, her route (if she has one) stands as it was.
function plotRoute(to) {
  const name = SYS(to).name;
  if (to === G.sys) { const j = G.jobs.find(j => j.to && locById(j.to).sys === to); if (j) F.nav = locById(j.to); return { ok: false, text: `No jump needed: you are already in the ${name} system.` }; }
  const path = chain(G.sys, to);
  if (!path) return { ok: false, text: `No safe route to ${name} found within reach.${G.stops.length ? ' Your route stands as it was.' : ''}` };
  G.route = path; G.stops = [to];
  navToRoute();
  return { ok: true, text: routeText() };
}
// Adds a further stop. { ok, text }: the note on what it made, or on why nothing was added (the route is then as it was).
function addStop(to) {
  const name = SYS(to).name;
  if (!G.stops.length) {
    if (to === G.sys) return { ok: false, text: `No jump needed: you are already in the ${name} system.` };
    return plotRoute(to);
  }
  const last = G.stops[G.stops.length - 1];
  if (to === last) return { ok: false, text: `${name} is already the last stop of your route.` };
  if (G.stops.includes(to)) return { ok: false, text: `${name} is already a stop on your route.` };
  if (G.stops.length >= STOPS_MAX) return { ok: false, text: `A route has at most ${STOPS_MAX} stops.` };
  const was = G.route[0], before = G.route;
  if (routeBroken()) { // a link has collapsed under the route: it is run afresh before it grows, or nothing is added
    const r = laidLegs(G.stops, G.sys);
    if (r.n < G.stops.length) return { ok: false, text: `No safe route to ${SYS(G.stops[r.n]).name} found within reach.` };
    G.route = r.route; // held only if the stop is then added
  }
  const way = G.route.indexOf(to);
  if (way >= 0) { // a system the route passes through: a stop where it lies, with no jump added
    const at = stopEnds().findIndex(e => e > way); G.stops.splice(at < 0 ? G.stops.length : at, 0, to);
  } else {
    const c = chain(G.route.length ? G.route[G.route.length - 1] : G.sys, to);
    if (!c) { G.route = before; return { ok: false, text: `No safe route to ${name} found within reach.` }; }
    G.route = G.route.concat(c); G.stops.push(to);
  }
  if (G.route[0] !== was) navToRoute();
  return { ok: true, text: routeText() };
}
function clearRoute() { G.route = []; G.stops = []; }
// Plots a route to a system, and in port leaves a note of how long it is, or why there is none.
function chartRoute(sid) {
  const r = plotRoute(sid);
  if (G.mode === 'dock') note(r.text); else if (!r.ok) msg(r.text, '#c9b6ff');
  return r;
}
// Adds a further stop to the route; the note in port, a message in flight.
function chartStop(sid) {
  const r = addStop(sid);
  if (G.mode === 'dock') note(r.text); else msg(r.text, '#c9b6ff');
  return r;
}
// Entering a system by gate, by hyperdrive, or across a crawl: strikes the stop, shifts the route, and when
// she came off the route, or a link ahead has collapsed, runs it afresh from here through the stops left (those no safe chain reaches are dropped).
// Gives whether a stop was struck, and sets her nav target.
function followRoute(sid, lay) {
  // on the route only the next stop is struck (a later stop passed on the way to it stays); off it, whichever stop it was
  const next = G.route[0] === sid, had = G.stops.length, i = G.stops.indexOf(sid), struck = i >= 0 && (next ? i === 0 : lay);
  if (struck) G.stops.splice(i, 1);
  if (next) G.route.shift();
  if (lay && had && (!next || routeBroken(sid))) { // off the route, or a link ahead has collapsed under it
    const r = laidLegs(G.stops, sid);
    if (r.n < G.stops.length) { const lost = SYS(G.stops[r.n]).name; G.stops.length = r.n; msg(`No safe chain of gates leads from here to ${lost}: ${lost} and the stops after it are dropped from your route.`, '#ffcf7a', true); }
    G.route = r.route;
  }
  const s = SYS(sid), j = struck ? G.jobs.find(j => j.to && jobSystem(j) === sid) : null;
  if (j) F.nav = locById(j.to);
  else if (G.route.length) { const g = navFor(s, G.route[0]); if (g) F.nav = g; }
  return struck;
}
