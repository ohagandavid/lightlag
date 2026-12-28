'use strict';
// GUI: "Your route" in the gate map's side panel: each stop in order with the jumps and gate days from the
// one before and the day she would arrive, the contracts she holds there and (docked) the board's offers there,
// each with the days to spare against its deadline or the days late, in red and in words.
const spareHTML = (arrive, deadline) => { const s = slack(arrive, deadline); return s.late ? `<span class="bad">${plural(s.days, 'day')} late</span>` : `${plural(s.days, 'day')} to spare`; };
const stopHTML = r => {
  const held = G.jobs.filter(j => jobSystem(j) === r.sys), offers = MAP.offers.get(r.sys) || [];
  return `<li><b>${encLnk(ENC.ref.system(r.sys))}</b> <small>${plural(r.jumps, 'jump')} · ${plural(r.days, 'day')} · arrive day ${Math.floor(r.arrive)}</small>
    ${held.map(j => `<p class="atstop">${encTxt(j.desc, ENC.aboutJob(j))} <small>${spareHTML(r.arrive, j.deadline)}</small></p>`).join('')}${offers.map(o => `<p class="atstop"><span class="tag">offer</span> ${encTxt(o.job.desc, ENC.aboutJob(o.job))} <small>${spareHTML(r.arrive, o.deadline)}</small></p>`).join('')}</li>`;
};
// The section, or nothing with no route.
UI.routeHTML = function () {
  const rows = routeStops(); if (!rows.length) return '';
  return `<h3>Your route</h3><ol class="route">${rows.map(stopHTML).join('')}</ol><p class="total">${plural(rows.length, 'stop')} · ${plural(G.route.length, 'jump')} · ${plural(routeDays(), 'day')} in gates</p><p class="mapbtns">${sbtn('clearroute', '', 'Clear route')}</p>`;
};
// Adds a system as a further stop, and tells her what came of it.
UI.mapAddStop = function (sid) { const r = addStop(sid); UI.toast(r.text); UI.mapSide(); return r; };
// Plots a route to 1 stop, and when none is plotted tells her why, in a toast.
UI.mapPlot = function (sid) { const r = plotRoute(sid); if (!r.ok) UI.toast(r.text); UI.mapSide(); return r; };
