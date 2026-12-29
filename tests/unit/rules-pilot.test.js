'use strict';
// A pilot at the helm, one rule at a time (js/flight/pilot.js): how a hired pilot flies an
// engaged autopilot, burn by burn, what the afterburner is for, how a gravity well is crossed,
// and who has the helm on the far side of a gate. Each test is named for its rule, as
// tests/stories/a-pilot-at-the-helm.feature lists them, and plays it directly: a Wren Skiff in
// open space, with the folders up to js/flight loaded and no page.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn, close } = require('../rules');
const g = flight(), rule = ruleIn(g);

// In the game: a pilot signs on; the ship is put far out in open space, clear of the sun; a mark
// to steer for, so far off the bow; and the engaged autopilot flown to its end, a sixtieth of a
// second at a time, with a log of what the drive did.
g.run(`const DT = 1 / 60, STOP = 110; // a mark's stopping place: its radius of 40 and 70 more
  function signOn() { G.p.crew.push(crewMember('Tamsin Okoro', 'human', 'pilot')); syncP(); }
  function openSpace() { P.x = 4e5; P.y = 4e5; P.vx = 0; P.vy = 0; P.a = 0; P.energy = P.st.energyMax; }
  function mark(d, a = 0) { return { type: 'waypoint', name: 'Mark', fixed: { x: P.x + d * Math.cos(a), y: P.y + d * Math.sin(a) }, radius: 40 }; }
  // a mark that far out from the sun past the ship, crossing the bow at so many m/s as a port in its orbit does
  function drifting(d, across) { const r = hyp(P.x, P.y) + d; return { type: 'waypoint', name: 'Mark', sys: G.sys, orbit: { p: -1, r, a0: Math.atan2(P.y, P.x) - across * DAY_SEC / r * G.day, w: across * DAY_SEC / r }, radius: 40 }; }
  const runTo = l => { const p = locPos(l, G.day); return hyp(p.x - P.x, p.y - P.y) - STOP; };
  function fly(max, each) {
    const log = { t: 0, lit: 0, burns: 0, phases: [], top: 0 };
    let thr = false, burn = false;
    while (F.auto && log.t < (max || 600) && !F.dead) {
      const was = { x: P.x, y: P.y, vx: P.vx, vy: P.vy, a: P.a, energy: P.energy, phase: F.helm ? F.helm.phase : null };
      updateFlight(DT); log.t += DT;
      if (P.thr && !thr) log.lit++;
      if (P.burn && !burn) log.burns++;
      thr = P.thr; burn = P.burn;
      const ph = F.helm ? F.helm.phase : null;
      if (ph && log.phases[log.phases.length - 1] !== ph) log.phases.push(ph);
      log.top = Math.max(log.top, hyp(P.vx, P.vy));
      if (each) each(was, log);
    }
    return Object.assign(log, { auto: F.auto, lost: !!F.dead, said: KIT.said(), speed: hyp(P.vx, P.vy) });
  }
  // the nearest system of a class of star, entered by its first gate, with nobody else about
  function wellOfClass(cls) {
    const id = region(G.sys, 16, 6000).find(id => SYS(id).star && SYS(id).star.cls === cls), s = SYS(id);
    enterSystem(id, s.locs.find(l => l.type === 'gate').links[0]);
    F.ents = []; F.roids = []; F.msgs = []; F.spawnT = 1e9;
    return { s, ring: noGoR(wellOf(s), P.st.acc), gate: s.locs.find(l => l.type === 'gate') };
  }
  // a route of so many jumps over sound links, plotted from here; the ship carries wards and food
  function routeOf(n) {
    G.p.wards = 3; G.p.cargo.food = 40;
    for (const [to, h] of bfs(G.sys, n, 400)) {
      if (h !== n) continue;
      plotRoute(to);
      let a = G.sys, sound = G.route.length === n;
      for (const b of G.route) { sound = sound && !!gateFor(SYS(a), b) && linkCond(linkBetween(a, b).key) >= 0.55; a = b; }
      if (sound) return to;
    }
    throw new Error('no route of ' + n + ' sound jumps from here');
  }
  // through the gate the ship is beside, and out of the far side at once
  function through(gate) { F.msgs = []; jump(gate); const went = !!F.transit; finishTransit(); return went; }`);
const DT = 1 / 60;

rule('Engaging the autopilot needs a destination, and with a pilot aboard it says who has the helm', () => {
  const r = g.play(() => {
    const out = {}, last = () => [F.auto, KIT.said().pop()];
    openSpace();
    F.nav = null; toggleAutopilot(); out.nowhere = last();
    F.nav = mark(3000); toggleAutopilot(); out.computer = last();
    toggleAutopilot(); out.off = last();
    signOn(); toggleAutopilot(); out.pilot = last();
    toggleAutopilot(); out.offAgain = last();
    return out;
  });
  assert.deepEqual(r.nowhere, [false, 'Choose a destination with [N] or plot a route on the gate map [M].']);
  assert.deepEqual(r.computer, [true, 'Autopilot: Mark']);
  assert.deepEqual(r.off, [false, 'Autopilot off.']);
  assert.deepEqual(r.pilot, [true, 'Autopilot: Mark. Tamsin Okoro has the helm.']);
  assert.deepEqual(r.offAgain, [false, 'Autopilot off.']);
});

rule('With a pilot aboard the autopilot pushes the ship along its nose and no other way, and lights the drive only once the nose is within 0.15 radians of its burn', () => {
  const r = g.play(() => {
    signOn(); openSpace(); P.a = Math.PI / 2; // the mark is dead abeam: a quarter turn to make first
    F.nav = mark(3000); F.auto = true;
    const out = { dark: 0, off: [], askew: 0, astern: 0, pushes: 0 };
    let lit = false;
    fly(1.2, was => {
      const bearing = Math.atan2(F.nav.fixed.y - was.y, F.nav.fixed.x - was.x), off = Math.abs(angNorm(bearing - was.a));
      const dvx = P.vx - was.vx, dvy = P.vy - was.vy, dv = hyp(dvx, dvy);
      if (!lit && !P.thr) { out.dark++; out.last = off; if (dv > 0) out.askew++; }
      if (!lit && P.thr) { lit = true; out.first = off; }
      if (P.thr) {
        out.pushes++;
        // the push of this frame, set against the way the nose points now
        const across = (dvx * Math.sin(P.a) - dvy * Math.cos(P.a)) / dv, along = (dvx * Math.cos(P.a) + dvy * Math.sin(P.a)) / dv;
        if (Math.abs(across) > 1e-6) out.askew++;
        if (along <= 0) out.astern++;
      }
    });
    return out;
  });
  assert.ok(r.dark > 15, `the drive stayed dark for ${r.dark} frames while the ship came round`);
  assert.ok(r.last >= 0.15, `the last dark frame began ${r.last} radians off the burn`);
  assert.ok(r.first < 0.15, `the drive was lit ${r.first} radians off the burn`);
  assert.ok(r.pushes > 30);
  assert.deepEqual([r.askew, r.astern], [0, 0], 'pushes that were not along the nose');
});

rule('A pilot\'s run through open space is one burn out, a coast, a flip, and one burn to brake: the drive is lit twice', () => {
  // to a mark that lies still, and to one crossing the bow at 40 m/s, as a port in its orbit does
  for (const across of [0, 40]) {
    const r = g.play(across => {
      KIT.fresh(); signOn(); openSpace();
      F.nav = across ? drifting(6000, across) : mark(6000); F.auto = true;
      const v = locVel(F.nav, G.day), out = { coast: 0, flipLit: 0, flip: 0, order: [], across: hyp(v.x, v.y) };
      const log = fly(600, (was, log) => {
        const ph = F.helm ? F.helm.phase : 'done', sp = hyp(P.vx, P.vy);
        if (ph === 'out' && !P.thr && sp > 300) out.coast++;
        if (ph === 'flip') { out.flip++; if (P.thr) out.flipLit++; }
        const doing = P.thr ? 'burn' : ph === 'flip' ? 'flip' : sp > 300 ? 'coast' : 'dark';
        if (out.order[out.order.length - 1] !== doing) out.order.push(doing);
      });
      const w = locVel(F.nav, G.day);
      return Object.assign(out, { lit: log.lit, phases: log.phases, auto: log.auto, said: log.said.pop(), left: runTo(F.nav), past: hyp(P.vx - w.x, P.vy - w.y) });
    }, across);
    const what = across ? 'to a mark crossing the bow: ' : 'to a mark that lies still: ';
    close(r.across, across, what + 'the speed of the mark');
    assert.equal(r.lit, 2, what + 'times the drive was lit');
    assert.deepEqual(r.phases, ['out', 'flip', 'brake'], what);
    assert.deepEqual(r.order.filter(x => x !== 'dark'), ['burn', 'coast', 'flip', 'burn'], what);
    assert.ok(r.coast > 120, what + `coasted for ${r.coast} frames`);
    assert.ok(r.flip > 20 && r.flipLit === 0, what + `the flip took ${r.flip} frames, ${r.flipLit} of them with the drive lit`);
    assert.deepEqual([r.auto, r.said], [false, 'Arrived: Mark. '], what);
    assert.ok(Math.abs(r.left) < 20 && r.past < 30, what + `stopped ${r.left.toFixed(1)} m from its place, passing it at ${r.past.toFixed(1)} m/s`);
  }
});

rule('A pilot lights the afterburner once on a run of more than 2,500 m, on the way out, with at least half the reactor\'s power in hand, and lets go with a quarter left or at the afterburner\'s top speed', () => {
  const r = g.play(() => {
    const out = {};
    // how long a run: just under and just over
    for (const run of [2400, 2600]) { KIT.fresh(); signOn(); openSpace(); F.nav = mark(run + STOP); F.auto = true; out['run' + run] = fly(600).burns; }
    // how much power in hand as the drive is lit: the nose is on the mark already
    for (const percent of [49, 50]) {
      KIT.fresh(); signOn(); openSpace(); P.energy = percent / 100 * P.st.energyMax; F.nav = mark(6000); F.auto = true;
      updateFlight(DT); out['power' + percent] = [P.thr, P.burn];
    }
    // a whole run from full power: when it lets go, and that it never lights it again
    KIT.fresh(); signOn(); openSpace(); F.nav = mark(6000); F.auto = true;
    let burning = false;
    const log = fly(600, was => {
      if (P.burn && out.phase == null) out.phase = was.phase || F.helm.phase;
      if (burning && !P.burn && out.letGo == null) out.letGo = { power: was.energy / P.st.energyMax, speed: hyp(was.vx, was.vy) / P.st.vmax };
      if (F.helm && F.helm.phase === 'flip' && out.kept == null) out.kept = hyp(was.vx, was.vy) / P.st.vmax;
      burning = P.burn;
    });
    out.once = log.burns; out.arrived = !log.auto; out.fullAgain = P.energy > 0.5 * P.st.energyMax;
    out.drain = (AFTERBURN_DRAIN - P.st.energyRegen) * DT / P.st.energyMax;
    // a big reactor never runs down to a quarter: it lets go at the afterburner's top speed
    KIT.fresh(); signOn(); G.p.lv.reactor = 5; syncP(); openSpace(); F.nav = mark(9000); F.auto = true;
    burning = false;
    const big = fly(600, was => { if (burning && !P.burn && out.big == null) out.big = { power: was.energy / P.st.energyMax, speed: hyp(was.vx, was.vy) / P.st.vmax }; burning = P.burn; });
    out.bigOnce = big.burns;
    return out;
  });
  assert.deepEqual([r.run2400, r.run2600], [0, 1], 'afterburner burns on a run of 2,400 m and of 2,600 m');
  assert.deepEqual(r.power49, [true, false], 'with 49% of the power: the drive, the afterburner');
  assert.deepEqual(r.power50, [true, true], 'with 50% of the power: the drive, the afterburner');
  assert.equal(r.phase, 'out', 'the afterburner is lit on the way out');
  assert.ok(r.letGo.power <= 0.25 && r.letGo.power > 0.25 - r.drain * 1.01, `let go with ${r.letGo.power} of the power left`);
  assert.ok(r.letGo.speed > 1.2 && r.letGo.speed < 1.59, `let go at ${r.letGo.speed} of the engines' top speed`);
  assert.ok(Math.abs(r.kept - r.letGo.speed) < 0.01, `flipped at ${r.kept} of top speed`);
  assert.deepEqual([r.once, r.arrived, r.fullAgain], [1, true, true], 'lit once, though the power came back');
  assert.ok(r.big.speed >= 1.59 && r.big.speed <= 1.6 + 1e-9 && r.big.power > 0.8, `a big reactor let go at ${r.big.speed} of top speed with ${r.big.power} of its power`);
  assert.equal(r.bigOnce, 1);
});

rule('A pilot flips once the room left is what the ship needs to turn about and stop at 85% of its thrust, and arrives within 20 m of its stopping place at under 30 m/s', () => {
  const r = g.play(() => {
    signOn(); openSpace();
    F.nav = mark(2000 + STOP); F.auto = true; // too short a run for the afterburner
    const out = {};
    const log = fly(600, was => {
      if (F.helm && F.helm.phase === 'flip' && !out.flip) {
        const p = F.nav.fixed, w = hyp(was.vx, was.vy);
        out.flip = { room: hyp(p.x - was.x, p.y - was.y) - STOP, w, turn: P.st.turn, acc: P.st.acc };
      }
    });
    return Object.assign(out, { room: runTo(F.nav), speed: log.speed, auto: log.auto, said: log.said.pop(), burns: log.burns });
  });
  const f = r.flip, needs = f.w * (Math.PI / f.turn + 0.3) + f.w * f.w / (2 * 0.85 * f.acc); // half a turn and 0.3 s over, then the stop
  assert.equal(r.burns, 0);
  assert.ok(f.room <= needs && f.room > needs - f.w * DT * 1.5, `flipped with ${f.room} m left at ${f.w} m/s; the ship needs ${needs} m`);
  assert.ok(Math.abs(r.room) < 20, `stopped ${r.room} m from its stopping place`);
  assert.ok(r.speed < 30, `arrived at ${r.speed} m/s`);
  assert.deepEqual([r.auto, r.said], [false, 'Arrived: Mark. ']);
});

rule('In a gravity well a pilot leans the nose into the pull by just enough to hold the line, and keeps the drive lit instead of coasting', () => {
  const r = g.play(() => {
    const out = {};
    // across the pull at top speed, two and a half times the no-go ring's radius out; and the
    // same course in open space
    for (const where of ['well', 'open']) {
      KIT.fresh(); signOn();
      const y0 = where === 'well' ? wellOfClass('BH').ring * 2.5 : 4e5;
      P.x = 0; P.y = y0; P.vx = P.st.vmax; P.vy = 0; P.a = 0;
      F.nav = { type: 'waypoint', name: 'Mark', fixed: { x: 40000, y: y0 }, radius: 40 }; F.auto = true;
      const o = out[where] = { lit: 0, frames: 0, lean: [], drift: 0 };
      fly(4, (was, log) => {
        if (log.t < 1) return; // a second to settle
        o.frames++; if (P.thr) o.lit++;
        const h = wellHere(), d = hyp(P.x, P.y), pull = h ? wellPull(h.w, d) : 0;
        const bearing = Math.atan2(F.nav.fixed.y - P.y, F.nav.fixed.x - P.x);
        // the pull across the course, and the sine of the nose's lean off the course, away from the hole
        const across = pull * (P.x / d * Math.sin(bearing) - P.y / d * Math.cos(bearing));
        o.lean.push([Math.sin(angNorm(P.a - bearing)), -across / P.st.acc]);
        o.drift = Math.max(o.drift, Math.abs(P.y - y0));
      });
      o.pull = wellHere() ? wellPull(wellHere().w, y0) / P.st.acc : 0;
    }
    return out;
  });
  assert.equal(r.well.lit, r.well.frames, 'frames with the drive lit in the well');
  assert.equal(r.open.lit, 0, 'frames with the drive lit in open space, at top speed already');
  assert.ok(r.well.pull > 0.15 && r.well.pull < 0.17, `the pull there is ${r.well.pull} of the thrust`);
  for (const [lean, pull] of r.well.lean) assert.ok(lean > 0.1 && Math.abs(lean - pull) < 0.02, `leaned ${lean} against a pull of ${pull} of the thrust`);
  for (const [lean] of r.open.lean) assert.ok(Math.abs(lean) < 0.005, `leaned ${lean} with no pull at all`);
  assert.ok(r.well.drift < 12, `pulled ${r.well.drift} m off the line in three seconds`); // left alone it would fall 90 m
});

rule('A pilot keeps twice the no-go ring\'s radius from a black hole or a neutron star where there is room, and the computer 1.3 times', () => {
  const r = g.play(() => {
    const out = {};
    // from the far side of the star to a gate, straight through the middle if nothing steered round
    const across = (cls, pilot, to) => {
      KIT.fresh(); if (pilot) signOn();
      const w = wellOfClass(cls), gp = locPos(w.gate, G.day);
      P.x = -gp.x; P.y = -gp.y; P.vx = 0; P.vy = 0; P.a = 0;
      F.nav = to ? to(w) : w.gate; F.auto = true;
      let min = Infinity;
      const log = fly(900, () => { min = Math.min(min, hyp(P.x, P.y)); });
      return { nearest: min / w.ring, arrived: !log.auto && !log.lost && /^Arrived: /.test(log.said.pop()) };
    };
    out.pilotBH = across('BH', true); out.pilotNS = across('NS', true); out.computerBH = across('BH', false);
    // no room: a mark one and a half ring radii from the hole, on the far side of it
    out.tight = across('BH', true, w => { const d = hyp(P.x, P.y); return { type: 'waypoint', name: 'Mark', fixed: { x: -P.x / d * w.ring * 1.5, y: -P.y / d * w.ring * 1.5 }, radius: 40 }; });
    return out;
  });
  for (const k of ['pilotBH', 'pilotNS']) { assert.ok(r[k].nearest >= 1.98 && r[k].nearest < 2.3, `${k}: came within ${r[k].nearest} ring radii`); assert.ok(r[k].arrived, k); }
  assert.ok(r.computerBH.nearest >= 1.28 && r.computerBH.nearest < 1.4, `the computer came within ${r.computerBH.nearest} ring radii`);
  assert.ok(r.computerBH.arrived);
  assert.ok(r.tight.nearest > 1.04 && r.tight.nearest < 1.6, `with no room: within ${r.tight.nearest} ring radii`);
  assert.ok(r.tight.arrived, 'reached the mark near the ring');
});

rule('A pilot slows to 150 m/s before coming within 700 m of a peaceful Vashti ship', () => {
  const r = g.play(() => {
    const out = {};
    for (const mood of ['peaceful', 'hostile']) {
      KIT.fresh(); signOn(); openSpace();
      // a Vashti ship lying still, 250 m off the course and 5 km along it
      const v = KIT.ship({ fac: 'vashti', x: P.x + 5000, y: P.y + 250, hostP: mood === 'hostile', acc: 0, vmax: 0, think: 1e9, cd: 1e9 });
      const rep0 = rep(v.org);
      F.nav = mark(12000); F.auto = true;
      const o = out[mood] = { fastest: 0, near: 0, before: 0, after: 0, slowed: null, past: null };
      const log = fly(mood === 'hostile' ? 8 : 600, was => {
        v.x = F.nav.fixed.x - 7000; v.y = F.nav.fixed.y + 250; v.vx = 0; v.vy = 0; // it lies still
        const d = hyp(v.x - P.x, v.y - P.y), sp = hyp(P.vx, P.vy);
        if (d < 700) { o.near++; o.fastest = Math.max(o.fastest, sp); }
        else if (P.x < v.x) o.before = Math.max(o.before, sp); else o.after = Math.max(o.after, sp);
        // where it turned about to slow down, and how fast it was going; and where it sped up again
        if (!o.slowed && F.helm && F.helm.shed) o.slowed = { from: hyp(v.x - was.x, v.y - was.y), speed: hyp(was.vx, was.vy) };
        if (o.slowed && !o.past && P.x > v.x && sp > 151) o.past = hyp(v.x - was.x, v.y - was.y);
      });
      // the room the pilot's own sums say the ship needs to turn about and come down to 150 m/s
      const sp = o.slowed ? o.slowed.speed : 0;
      o.sheds = sp * (Math.PI / P.st.turn + PILOT.slack) + (sp * sp - 150 * 150) / (2 * PILOT.margin * P.st.acc);
      Object.assign(o, { offended: !!v.hostP, standing: rep(v.org) - rep0, arrived: !log.auto && !log.lost, vmax: P.st.vmax });
    }
    return out;
  });
  const p = r.peaceful;
  assert.ok(p.before > p.vmax, `made ${p.before} m/s on the way there`);
  assert.ok(p.near > 60 && p.fastest <= 150 + 1e-6, `passed within 700 m at up to ${p.fastest} m/s`);
  // it began to slow 700 m and its slowing room away, and picked up speed again 700 m past
  assert.ok(p.slowed.from < 700 + p.sheds && p.slowed.from > 700 + p.sheds - p.slowed.speed * DT * 1.5, `turned about ${p.slowed.from} m away at ${p.slowed.speed} m/s; its slowing room is ${p.sheds} m`);
  assert.ok(p.past >= 700 - 150 * DT * 1.5 && p.past < 700 + 150 * DT * 1.5, `sped up again ${p.past} m past`);
  assert.ok(p.after > 300, `made ${p.after} m/s once past`);
  assert.deepEqual([p.offended, p.standing, p.arrived], [false, 0, true]);
  // a hostile one is owed no manners: the autopilot is off at 1,100 m, long before
  assert.equal(r.hostile.near, 0);
});

rule('Without a pilot the autopilot flies on its manoeuvring jets as before, pushing the ship whichever way its sums point', () => {
  const r = g.play(() => {
    openSpace(); P.a = Math.PI; // nose dead astern of the mark
    F.nav = { type: 'waypoint', name: 'Mark', fixed: { x: P.x + 3000, y: P.y + 400 }, radius: 40 }; F.auto = true;
    const out = { at: {}, helm: 0, burns: 0 };
    for (let i = 1; i <= 90; i++) {
      updateFlight(DT);
      if (F.helm) out.helm++;
      if (P.burn) out.burns++;
      if (i === 1 || i === 30 || i === 90) out.at[i] = [P.x - 4e5, P.y - 4e5, P.vx, P.vy, P.a];
    }
    out.switched = fly(600).lit;
    return out;
  });
  // the ship moves off toward the mark in the first frame, with its nose still pointing away
  const was = {
    1: [0.0633284492068924, 0.008443793223705143, 3.799706952616766, 0.5066275936822356, 3.081592653589793],
    30: [29.447728882776573, 3.926363851001952, 113.99120857850289, 15.19882781046784, 1.3415926535897915],
    90: [259.3299995160778, 34.57733326876769, 341.9736257355081, 45.596483431407876, 0.13255153229672284]
  };
  for (const i of [1, 30, 90]) was[i].forEach((n, k) => close(r.at[i][k], n, `frame ${i}, ${['x', 'y', 'vx', 'vy', 'heading'][k]}`));
  assert.deepEqual([r.helm, r.burns], [0, 0], 'frames with a pilot\'s hand on the helm, and with the afterburner lit');
  assert.ok(r.switched > 20, `the computer lit the drive ${r.switched} more times before it arrived`);
});

rule('An autopilot that brought the ship to a gate under a pilot is engaged again on the far side, for the next gate of the route', () => {
  const r = g.play(() => {
    signOn();
    const out = { to: routeOf(2) }, first = G.route[0], gate = F.nav;
    toggleAutopilot();
    const log = fly(600);
    out.arrived = [log.auto, log.said.pop(), runTo(gate) - (gate.radius + 60 - STOP) < 20];
    out.went = through(gate);
    const next = navFor(SYS(G.sys), G.route[0]);
    Object.assign(out, { in: G.sys === first, left: G.route.length, auto: F.auto, nav: F.nav === next && next.type === 'gate', name: locName(next), said: KIT.said() });
    return out;
  });
  assert.deepEqual(r.arrived.slice(0, 1), [false]);
  assert.match(r.arrived[1], /^Arrived: .+ gate\. Press \[J\] to jump\.$/);
  assert.ok(r.arrived[2], 'stopped at the gate');
  assert.deepEqual([r.went, r.in, r.left], [true, true, 1], 'through the first gate, with one jump to go');
  assert.deepEqual([r.auto, r.nav], [true, true], 'engaged again, for the next gate');
  assert.ok(r.said.includes(`Tamsin Okoro has the helm: making for ${r.name}.`), r.said.join(' / '));
});

rule('After a gate the autopilot stays off when the captain flew to the gate by hand, when no pilot is aboard, and when the route ends there', () => {
  const r = g.play(() => {
    const out = {};
    const beside = gate => { const p = locPos(gate, G.day); P.x = p.x - gate.radius - 60; P.y = p.y; P.vx = 0; P.vy = 0; };
    const after = () => ({ auto: F.auto, nav: F.nav ? F.nav.type : null, left: G.route.length, helm: KIT.said().some(t => /has the helm/.test(t)) });
    // by hand: a pilot aboard, but the captain brought her to the gate
    KIT.fresh(); signOn(); routeOf(2);
    let gate = F.nav; beside(gate); through(gate); out.byHand = after();
    // the autopilot brought her there, and then the captain touched the helm
    KIT.fresh(); signOn(); routeOf(2);
    gate = F.nav; toggleAutopilot(); fly(600);
    INPUT.k.KeyA = true; updateFlight(DT); INPUT.k = {};
    through(gate); out.touched = after();
    // nobody aboard is a pilot
    KIT.fresh(); routeOf(2);
    gate = F.nav; toggleAutopilot(); fly(600); through(gate); out.noPilot = after();
    // the route ends on the far side
    KIT.fresh(); signOn(); routeOf(1);
    gate = F.nav; toggleAutopilot(); fly(600); through(gate); out.ends = after();
    return out;
  });
  const off = { auto: false, nav: 'gate', left: 1, helm: false };
  assert.deepEqual(r.byHand, off); assert.deepEqual(r.touched, off); assert.deepEqual(r.noPilot, off);
  assert.deepEqual(r.ends, { auto: false, nav: null, left: 0, helm: false });
});

rule('The captain\'s hand on the helm or a hostile ship within 1,100 m switches a pilot\'s autopilot off, as it does the computer\'s', () => {
  const r = g.play(() => {
    const out = {};
    for (const who of ['pilot', 'computer']) {
      const start = () => { KIT.fresh(); if (who === 'pilot') signOn(); openSpace(); F.nav = mark(9000); F.auto = true; fly(0.5); F.msgs = []; };
      const o = out[who] = {};
      for (const key of ['KeyW', 'KeyA', 'KeyS', 'KeyE']) { start(); INPUT.k[key] = true; updateFlight(DT); o[key] = [F.auto, KIT.said()[0], !!F.helm]; }
      // a raider lying still abeam: just outside 1,100 m, then just inside
      for (const d of [1110, 1090]) { start(); KIT.raider({ x: P.x, y: P.y + d, acc: 0, vmax: 0, think: 1e9, cd: 1e9 }); updateFlight(DT); o[d] = [F.auto, KIT.said().pop() || null]; }
    }
    return out;
  });
  for (const who of ['pilot', 'computer']) {
    for (const key of ['KeyW', 'KeyA', 'KeyS', 'KeyE']) assert.deepEqual(r[who][key], [false, 'Autopilot off.', false], `${who}, ${key}`);
    assert.deepEqual(r[who][1110], [true, null], `${who}, a raider at 1,110 m`);
    assert.deepEqual(r[who][1090], [false, 'Autopilot off: hostile contact.'], `${who}, a raider at 1,090 m`);
  }
});
