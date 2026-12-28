'use strict';
// In port: coming alongside, docking, and casting off.
// The ship has come alongside l: a derelict is boarded, a world with no settlement is landed
// on, and a settlement is asked for a berth. The GUI hears which, and shows it.
function arrive(l) {
  if (l.type === 'derelict') return announce('boarded', l, PORT.board(l));
  if (l.type === 'planet' && !l.settle) { PORT.land(l); return announce('landed', l); }
  if (PORT.berth(l)) announce('docked', l);
}
listen('alongside', arrive);

// Asks l for a berth. Refused (the captain is told why), or docked: shields and power topped up,
// the local news learnt, customs done, and the contracts that end here paid off.
PORT.berth = function (l) {
  if (!l.dock) { msg(`${l.sname}: [ ]  No reply. ${SP[l.sp].name} do not receive visitors.`, SP[l.sp].color); return false; }
  if (rep(l.owner) < -30) { msg(`${l.sname}: Docking refused. ${cap(orgName(l.owner))} considers you hostile.`, '#ff9a7a'); return false; }
  if (F.ents.some(e => hostileTo(e, P) && hyp(e.x - P.x, e.y - P.y) < 900)) { msg('Docking clamps refuse to engage while you are under attack.', '#ff9a7a'); return false; }
  const st = P.st;
  // a habitat's hazard is measured from a shirt-sleeve crew, except at a port of the captain's own people
  const harsh = st.env < l.hazard && l.sp !== G.p.sp;
  PORT.tether = harsh && !dronesAboard();
  PORT.drones = harsh && !PORT.tether;
  G.mode = 'dock'; PORT.loc = l; PORT.notes = [];
  P.vx = P.vy = 0; F.auto = false;
  P.shield = st.maxShield; P.energy = st.energyMax; P.shOff = false; // the dock crew restart switched-off shields
  if (!PORT.tether) G.p.lastDock = l.id;
  const n = learnNews(l.sys); if (n) PORT.notes.push(`${n} news item${n > 1 ? 's' : ''} picked up from the local feeds.`);
  G.codex[l.owner] = 1; G.codex[l.sp] = 1;
  rememberPrices(l);
  // customs: lawful governments search holds; evil ones fine harder
  const o = ORG(l.owner);
  if (o.law === 'L' && G.p.cargo.narc && !PORT.tether && R.chance(o.moral === 'E' ? 0.6 : 0.4)) {
    const q = G.p.cargo.narc, fine = (300 + q * 40) * (o.moral === 'E' ? 2 : 1); delete G.p.cargo.narc; G.p.credits = Math.max(0, G.p.credits - fine); addRep(l.owner, -5);
    PORT.notes.push(`Customs found ${q} units of dreamspore. Confiscated, fined ${fmt(fine)} cr.`);
  }
  // contracts that end here
  for (const j of G.jobs.slice()) {
    if (['deliver', 'courier', 'passenger'].includes(j.type) && j.to === l.id) completeJob(j, `Contract complete at ${l.sname}.`);
    if (j.type === 'mining' && j.to === l.id && (G.p.cargo[j.good] || 0) >= j.qty) { G.p.cargo[j.good] -= j.qty; if (!G.p.cargo[j.good]) delete G.p.cargo[j.good]; completeJob(j, 'Mining contract delivered.'); }
  }
  // rumours for this visit
  PORT.rumors = makeRumors(l, 2);
  if (l.cold) PORT.notes.push(coldGreeting(l));
  if (l.stype === 'elderhold') PORT.notes.push(`${l.sname}: "${R.pick(SP.vesper.greet)}"`);
  if (PORT.drones) PORT.notes.push(`Interior conditions here (${SP[l.sp].hazText}) would kill your crew, so they stay aboard: your drones go in for them, carrying the cargo and the talking.`);
  if (PORT.tether) PORT.notes.push(`Interior conditions here (${SP[l.sp].hazText}) exceed your environment tolerance (${st.env} of ${l.hazard} needed). You can only trade through a cargo tether, at worse prices.`);
  sfx('dock'); announce('save');
  return true;
};
// Casts off from the berth: the ship is set just clear of the settlement, moving with it.
PORT.castOff = function () {
  const l = PORT.loc; G.mode = 'fly'; if (!l) return;
  const p = locPos(l, G.day), v = locVel(l, G.day), a = Math.atan2(p.y, p.x);
  P.x = p.x + Math.cos(a) * ((l.radius || 30) + 70); P.y = p.y + Math.sin(a) * ((l.radius || 30) + 70); P.vx = v.x + Math.cos(a) * 60; P.vy = v.y + Math.sin(a) * 60; P.a = a;
  PORT.loc = null; announce('save');
};
// Back in open space at once, from wherever the ship was (a cheat code's doing).
PORT.away = function () { announce('away'); G.mode = 'fly'; PORT.loc = null; };

// Pays n credits if the captain has them.
const spend = n => { if (G.p.credits < n) return false; G.p.credits -= n; sfx('cash'); return true; };
// A new career: a galaxy made, the first morning, a berth at the capital, and the captain's papers
// (posted whether or not the berth was given).
function beginCareer(cfgOrSeed) { const st = newGame(cfgOrSeed); firstDay(st); arrive(st); announce('papers', captainsPapers()); return st; }
