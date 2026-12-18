'use strict';
// The six rules that tests/stories/the-small-print.feature changed, each played on its own with
// no page: the flight rules with the folders up to js/flight, the port rules with js/port added.
// Each test is titled with its rule as the story's header states it. The story plays the same
// rules as a captain would, through the screens.
const test = require('node:test'), assert = require('node:assert/strict');
const { bare, FOLDERS } = require('../harness');

const upTo = d => FOLDERS.slice(0, FOLDERS.indexOf(d) + 1);
const parts = {};
// One context for each part, and a fresh career in galaxy 21 for each test: a Wren Skiff in
// flight beside the capital, or (with js/port) docked there.
function career(part) {
  const g = parts[part] = parts[part] || bare(upTo(part));
  g.run(part === 'port' ? 'beginCareer(21); PORT.notes = []; F.msgs = [];' : 'firstDay(newGame(21)); F.msgs = [];');
  return g;
}
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b} (give or take ${tol})`);

// ---------- js/flight ----------

test('Jettisoned cargo is pushed clear astern; the ship\'s own tractor never draws it back, and its scoop leaves it alone for 10 seconds', () => {
  const g = career('flight');
  const r = g.play(() => {
    const out = {}, astern = k => (P.x - k.x) * Math.cos(P.a) + (P.y - k.y) * Math.sin(P.a), food = () => G.p.cargo.food || 0;
    let k;
    // n seconds pass; with a distance, the ship is held that far from the crates, both at rest
    const secs = (n, off) => { for (let i = 0; i < n * 60; i++) { if (off != null) { k.vx = k.vy = 0; P.x = k.x + off; P.y = k.y; P.vx = P.vy = 0; } updateFlight(1 / 60); } };
    F.ents = []; P.vx = P.vy = 0; P.a = 0.7; G.p.cargo = { food: 12 };
    jettison('food'); k = F.picks[F.picks.length - 1];
    out.held = food(); out.crates = k.q; out.start = astern(k); out.clear = P.size + 30;
    out.push = (P.vx - k.vx) * Math.cos(P.a) + (P.vy - k.vy) * Math.sin(P.a);
    out.reach = pstats().reach * 2.5; out.scoop = P.size + 10;
    secs(1); out.after1 = astern(k); out.held1 = food();
    // one to three seconds: she lies 80 from the crates, inside her tractor's reach; then two seconds on top of them
    const x0 = k.x, y0 = k.y;
    secs(2, 80); out.drawnEarly = Math.hypot(k.x - x0, k.y - y0);
    secs(2, 0); out.early = food();
    // five to eleven seconds: 80 away again, past the scoop's ten-second wait
    secs(6, 80); out.drawnLate = Math.hypot(k.x - x0, k.y - y0); out.held11 = food();
    // an ordinary loose crate at the same distance is drawn in
    dropPick(P.x - 80, P.y, 'ore', 1); const loose = F.picks[F.picks.length - 1]; loose.vx = loose.vy = 0; updateFlight(1 / 60); out.looseDrawn = Math.hypot(loose.vx, loose.vy); F.picks.splice(F.picks.indexOf(loose), 1);
    secs(0.1, 0); out.late = food();
    return out;
  });
  assert.equal(r.held, 0, 'crates still aboard after the order');
  assert.equal(r.crates, 12, 'crates over the side');
  near(r.start, r.clear, 0.01, 'distance astern when dropped (her own length and 30)');
  near(r.push, 240, 0.01, 'speed astern of the ship');
  assert.ok(r.after1 > r.start + 100, `one second on they are ${Math.round(r.after1)} astern, from ${Math.round(r.start)}`);
  assert.equal(r.held1, 0, 'crates back aboard within a second');
  assert.ok(80 < r.reach && 80 > r.scoop, `80 is inside the tractor's reach (${r.reach}) and outside the scoop's (${r.scoop})`);
  assert.equal(r.drawnEarly, 0, 'distance the tractor drew the crates in their first 10 seconds');
  assert.equal(r.early, 0, 'crates scooped inside their first 10 seconds');
  assert.equal(r.drawnLate, 0, 'distance the tractor drew the crates after 10 seconds');
  assert.equal(r.held11, 0, 'crates aboard before she flew over them');
  assert.ok(r.looseDrawn > 0, 'an ordinary loose crate at that distance was not drawn in');
  assert.equal(r.late, 12, 'crates scooped by flying over them after 10 seconds');
});

test('Plotting a route to a contract in the system the ship is already in notes that no jump is needed', () => {
  const g = career('flight');
  const r = g.play(() => {
    G.mode = 'dock'; PORT.notes = [];
    chartRoute(G.sys);
    const here = PORT.notes.slice(), far = links(G.sys)[0].to;
    PORT.notes = []; chartRoute(far);
    return { here, jumps: G.route.length, there: PORT.notes, name: SYS(G.sys).name, far: SYS(far).name };
  });
  assert.deepEqual(r.here, [`No jump needed: you are already in the ${r.name} system.`]);
  assert.equal(r.there.length, 1); assert.match(r.there[0], new RegExp(`^Route plotted to ${r.far}: 1 jump, `), 'a neighbouring system still gets its route');
});

// Two survey contracts for the system the ship is in, each wanting one more survey.
const twoContracts = () => { for (const pay of [900, 700]) G.jobs.push({ id: 'survey-' + pay, type: 'survey', sys: G.sys, need: 2, done: 1, pay, owner: SYS(G.sys).owner, deadline: G.day + 30, desc: `Survey 2 worlds for ${pay} cr` }); };

test('Every survey contract for a system counts each new survey there, so one survey can pay off two contracts: scanned from orbit', () => {
  const g = career('flight');
  const r = g.play((twoContracts) => {
    eval(`(${twoContracts})`)();
    const w = SYS(G.sys).locs.find(l => l.type === 'planet' && G.surveyed[l.id] == null), p = locPos(w, G.day), c0 = G.p.credits;
    P.x = p.x + (w.radius || 0) + 20; P.y = p.y; P.st = pstats();
    F.scan = { tgt: w, t: 0, need: 1.6 }; scanTick(2);
    return { open: G.jobs.map(j => j.id), paid: G.p.credits - c0, surveyed: G.surveyed[w.id] != null };
  }, String(twoContracts));
  assert.ok(r.surveyed, 'the scan did not finish');
  assert.deepEqual(r.open, [], 'contracts still open after the scan');
  assert.equal(r.paid, 1600, 'fees paid');
});

// ---------- js/port ----------

test('Every survey contract for a system counts each new survey there, so one survey can pay off two contracts: surveyed on foot', () => {
  const g = career('port');
  const r = g.play((twoContracts) => {
    eval(`(${twoContracts})`)();
    const w = SYS(G.sys).locs.find(l => l.type === 'planet' && G.surveyed[l.id] == null), c0 = G.p.credits;
    const f = R.f; R.f = () => 0.999; try { PORT.expedition(w.id, false); } finally { R.f = f; }
    return { open: G.jobs.map(j => j.id), paid: G.p.credits - c0 };
  }, String(twoContracts));
  assert.deepEqual(r.open, [], 'contracts still open after the landing');
  assert.equal(r.paid, 1600, 'fees paid');
});

test('What nests in a wreck wakes 300 to 600 from the ship', () => {
  const g = career('port');
  const r = g.play(() => {
    PORT.castOff();
    const made = RNG, out = [];
    // twenty wrecks, each with its own dice loaded: no bait (three chances in ten), a nest (one in four)
    RNG = seed => { const r = made(seed); r.chance = p => p === 0.3 ? false : p === 0.25 ? true : false; return r; };
    try {
      for (let i = 0; i < 20; i++) {
        F.ents = []; G.mode = 'fly'; P.x = 4000 + i * 37; P.y = -2500;
        const got = PORT.board({ id: 'wreck-' + i, name: 'The Long Wait', sys: G.sys, seed: 100 + i, tier: 2 });
        out.push({ trap: got.trap, at: F.ents.map(e => ({ fac: e.fac, d: Math.hypot(e.x - P.x, e.y - P.y), angry: e.angry, stays: Math.hypot(e.wp.x - e.x, e.wp.y - e.y) })) });
      }
    } finally { RNG = made; }
    return out;
  });
  for (const w of r) {
    assert.equal(w.trap, 'Something was nesting in the hull. It is awake now.');
    assert.equal(w.at.length, 2, 'creatures woken');
    for (const e of w.at) {
      assert.equal(e.fac, 'fauna');
      assert.ok(e.d >= 300 && e.d <= 600, `a creature woke ${Math.round(e.d)} from the ship`);
      assert.equal(e.angry, 40, 'seconds it stays angry');
      assert.equal(e.stays, 0, 'it was sent off somewhere else');
    }
  }
});

// The risk of a mishap is whatever the dice must roll under. Loads the dice for one expedition.
const mishap = (world, drones, roll) => {
  const f = R.f, hands = G.p.hands, morale = G.p.morale; G.p.drones = 3;
  R.f = () => roll;
  try { PORT.expedition(world, drones); } finally { R.f = f; }
  const lost = drones ? G.p.drones < 3 : G.p.morale < morale;
  G.p.hands = hands; G.p.morale = morale; G.p.cargo = {}; delete G.expo[world];
  return lost;
};

test('A medic halves the risk to a landing party, and does nothing for drones', () => {
  const g = career('port');
  const r = g.play((mishap) => {
    mishap = eval(`(${mishap})`);
    const st = pstats(), w = SYS(G.sys).locs.filter(l => l.type === 'planet').sort((a, b) => b.hazard - a.hazard)[0];
    const risk = Math.min(0.5, Math.max(0.03, 0.08 + w.hazard * 0.07 - (st.env - w.hazard) * 0.05)), out = { risk, hazard: w.hazard, env: st.env };
    const both = () => ({ party: [mishap(w.id, false, risk / 2 - 0.004), mishap(w.id, false, risk / 2 + 0.004), mishap(w.id, false, risk - 0.004), mishap(w.id, false, risk + 0.004)],
      drones: [mishap(w.id, true, risk / 2 + 0.004), mishap(w.id, true, risk - 0.004), mishap(w.id, true, risk + 0.004)] });
    out.alone = both();
    G.p.crew.push(crewMember('Odile Marsh', 'human', 'medic')); syncP();
    out.medic = pstats().medic; out.tended = both();
    return out;
  }, String(mishap));
  assert.ok(r.risk >= 0.03 && r.risk <= 0.5 && r.medic, `risk ${r.risk} at hazard ${r.hazard}, tolerance ${r.env}; medic aboard: ${r.medic}`);
  // rolls just under half the risk, just over half, just under the whole, just over the whole
  assert.deepEqual(r.alone.party, [true, true, true, false], 'a landing party with no medic');
  assert.deepEqual(r.tended.party, [true, false, false, false], 'a landing party with a medic aboard');
  // rolls just over half the risk, just under the whole, just over the whole
  assert.deepEqual(r.alone.drones, [true, true, false], 'drones with no medic');
  assert.deepEqual(r.tended.drones, [true, true, false], 'drones with a medic aboard');
});

test('A world first surveyed on foot counts in the captain\'s tally of surveys', () => {
  const g = career('port');
  const r = g.play(() => {
    const w = SYS(G.sys).locs.find(l => l.type === 'planet' && G.surveyed[l.id] == null), n0 = G.stats.surveys;
    PORT.expedition(w.id, false); const first = G.stats.surveys - n0;
    G.day += 30; PORT.expedition(w.id, false);
    return { first, again: G.stats.surveys - n0, surveyed: G.surveyed[w.id] != null };
  });
  assert.ok(r.surveyed, 'the world was not surveyed');
  assert.equal(r.first, 1, 'surveys counted for the first landing');
  assert.equal(r.again, 1, 'surveys counted after landing there a second time');
});
