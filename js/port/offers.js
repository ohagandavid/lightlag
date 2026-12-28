'use strict';
// In port: where the gate map may be opened, and the offers on the board at her berth. The map
// marks the systems the board's contracts are bound for (the GUI draws them; this says which).
// The gate map opens in flight and at a berth, and nowhere else: not with a landing party or aboard
// a derelict (both have G.mode 'dock' and no berth), not in a gate crossing, and not once the
// ship is lost.
PORT.mayMap = function () {
  if (!G || F.dead || F.transit) return false;
  return G.mode === 'fly' || G.mode === 'map' || (G.mode === 'dock' && !!PORT.loc);
};
// The contracts on the board at her berth, less any she has taken, in the board's order. None in
// flight, and none on a cargo tether, where there is no board to read.
PORT.offers = function () {
  if (G.mode !== 'dock' || !PORT.loc || PORT.tether) return [];
  return boardJobs(PORT.loc).filter(j => !G.taken[j.id]);
};
// The offers bound for 1 system, in the board's order. jumps and days are the berth's own, by the
// fastest chain of gates, which a survey or a quest (with no hops of its own) has as well. A caller
// that asks for many systems passes the list of offers it has already made, since the board is slow.
PORT.offersFor = function (sid, offers = PORT.offers()) {
  const from = PORT.loc ? PORT.loc.sys : G.sys;
  return offers.filter(j => jobSystem(j) === sid).map(job => ({
    job, kind: cap(job.type), pay: job.pay, deadline: job.deadline,
    left: Math.round(job.deadline - G.day), jumps: hops(from, sid), days: lag(from, sid)
  }));
};
