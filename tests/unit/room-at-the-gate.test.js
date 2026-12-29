'use strict';
// Room at the gate, one rule at a time (tests/stories/room-at-the-gate.feature): what a ship that
// keeps a zone does when the captain is too near it, in close quarters and in open space, and
// what it says. Rules 6, 15, and 23 need a berth (room-at-the-gate-berth.test.js), and rule 24 the
// page (gui-room-at-the-gate.test.js). Each test is named for its rule and loads only the folders
// up to js/flight, with no page. A ship "holds station" beside her (tests/gate-kit.js), and the
// etiquette is checked every 0.2 seconds of flight, so each time has 0.3 seconds of slack.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn } = require('../rules');
const { GATE_KIT, LINES: L } = require('../gate-kit');
const f = flight(), rule = ruleIn(f);
f.run(GATE_KIT);
// A scene, in the game. Close quarters: the capital's own port, 200 from her. Open space: far from all, past her first 10 seconds.
f.run(`function nearPort(sp, standing, d, over) { GATE.begin(); const o = GATE.civ('T:' + sp, sp, standing); return { o, e: GATE.ship(o, d, over) }; }
  function inOpen(sp, standing, d, over) { GATE.begin(); GATE.open(); const o = GATE.civ('T:' + sp, sp, standing); return { o, e: GATE.ship(o, d, over) }; }
  const portPos = () => { const l = SYS(G.sys).locs.find(l => l.type === 'station' && l.dock); return locPos(l, G.day); };`);

rule("Close quarters are within 700 of the middle of any gate, or of any settlement with a dock, whether or not it would give her a berth now", () => {
  const r = f.play(ASK => {
    const s = SYS(G.sys), clear = list => list.filter(l => { try { GATE.spot(l, 699); GATE.spot(l, 701); return true; } catch (e) { return false; } });
    const gates = clear(s.locs.filter(l => l.type === 'gate')), ports = clear(s.locs.filter(l => l.settle && l.dock));
    // offended, and the asks heard: a stranger 300 from her, 1 second of flight, the captain d from l
    const run = (l, d, prep) => { GATE.begin(); GATE.open(); const o = GATE.civ('T:a', 'thalm'); if (prep) prep(); const p = GATE.spot(l, d); GATE.go(p.x, p.y); const e = GATE.ship(o, 300); GATE.step(1); return [GATE.offended(e), GATE.told(ASK)]; };
    const out = { gates: gates.map(l => [run(l, 699), run(l, 701)]), ports: ports.map(l => [run(l, 699), run(l, 701)]), n: [gates.length, ports.length] };
    const port = ports[0];
    out.refused = run(port, 699, () => { G.rep[port.owner] = -40; });
    port.dock = false; try { out.nodock = run(port, 699); } finally { port.dock = true; }
    return out;
  }, L.thalm.ask);
  assert.ok(r.n[0] >= 1 && r.n[1] >= 1, 'the capital has a gate and a dock with a clear place to stand');
  for (const g of r.gates) assert.deepEqual(g, [[false, 1], [true, 0]], "a gate: 699 is close quarters (asked, not offended) and 701 is not");
  for (const g of r.ports) assert.deepEqual(g, [[false, 1], [true, 0]], "a port: 699 is close quarters (asked, not offended) and 701 is not");
  assert.deepEqual(r.refused, [false, 1], "a port whose owner thinks her hostile, and would refuse her a berth, still makes close quarters");
  assert.deepEqual(r.nodock, [true, 0], "a settlement with no dock makes none");
});

rule("Everywhere is close quarters for the first 10 seconds after she comes into a system by a gate, by the hyperdrive, by a crossing to a companion star, or in a loaded career", () => {
  const r = f.play(ASK => {
    const entries = {
      gate: () => { const s0 = G.sys, g = SYS(G.sys).locs.find(l => l.type === 'gate' && fitsRing(linkRing(linkBetween(G.sys, l.links[0])))); jump(g, g.links[0]); finishTransit(); return G.sys !== s0; },
      hyperdrive: () => { const s0 = G.sys; KIT.hull('ironside'); G.hyper = region(G.sys, 2).find(id => id !== G.sys); G.p.cargo = { food: 400 }; startHyper(); while (F.spool) spoolTick(0.005); finishTransit(); return G.sys !== s0; },
      crawl: () => { const s0 = G.sys; crawlInto(region(G.sys, 1).find(id => id !== G.sys), { x: 0, y: 0 }); return G.sys !== s0; },
      load: () => { applySave(JSON.parse(JSON.stringify(G))); return true; }
    };
    const out = {};
    for (const [how, enter] of Object.entries(entries)) {
      // a stranger 300 away, which begins to wait at this many seconds after she came in; asked, or offended?
      const run = at => {
        GATE.begin(); GATE.open(); out[how + 'In'] = enter() && !F.dead; F.ents = []; P.st.xlat = 0; R.f = () => 0.999; GATE.deep(); GATE.step(at);
        const o = GATE.civ('T:a', 'thalm'), e = GATE.ship(o, 300); GATE.step(0.5); return [GATE.offended(e), GATE.told(ASK)];
      };
      out[how] = [run(9.2), run(10.6)];
    }
    return out;
  }, L.thalm.ask);
  for (const how of ['gate', 'hyperdrive', 'crawl', 'load']) {
    assert.equal(r[how + 'In'], true, `${how}: she came in`);
    assert.deepEqual(r[how], [[false, 1], [true, 0]], `${how}: close quarters (asked) at 9.2 seconds in, and not (offended) at 10.6`);
  }
});

rule("A ship is a friend when its own organisation's standing with her reads 15 or more, or when it is of her own civilisation and that standing reads -5 or more, each rounded as its label rounds it; a ship of her species alone is no friend", () => {
  const r = f.play((SPARE, ASK) => {
    const keep = [U.homeCiv, U.species, G.p.sp];
    const trial = (standing, own, species) => {
      GATE.begin(); if (species) { U.species = species; G.p.sp = species; }
      const o = GATE.civ('T:a', 'thalm', standing); if (own) U.homeCiv = ORG(o);
      const e = GATE.ship(o, 300); GATE.step(1);
      const said = GATE.told(SPARE) ? 'passes' : GATE.told(ASK) ? 'asks' : 'nothing';
      U.homeCiv = keep[0]; U.species = keep[1]; G.p.sp = keep[2]; return said + (GATE.offended(e) ? ' and offended' : '');
    };
    try {
      return { other: [15, 14.6, 14.4, 60, 0, -20].map(s => trial(s, false)), own: [undefined, -5.4, -5.6, -20].map(s => trial(s, true)), species: trial(0, false, 'thalm') };
    } finally { U.homeCiv = keep[0]; U.species = keep[1]; G.p.sp = keep[2]; }
  }, L.thalm.spare, L.thalm.ask);
  assert.deepEqual(r.other, ['passes', 'passes', 'asks', 'passes', 'asks', 'asks'], '15, 14.6, 14.4, 60, 0, -20 with a civilisation that is not hers');
  assert.deepEqual(r.own, ['passes', 'passes', 'asks', 'asks'], 'her own civilisation at 10 (the start), -5.4, -5.6, and -20');
  assert.equal(r.species, 'asks', 'a Thalm captain is a stranger to a Thalm civilisation that is not hers');
});

rule("A ship whose organisation's standing with her is below -30, before it is rounded, is her enemy and takes offence at once, in close quarters as in open space; a ship running dark is judged as if its transponder were lit", () => {
  const r = f.play((ASK, SPARE) => {
    const close = (s, over) => { const { e } = nearPort('thalm', s, 300, over); GATE.step(1); return [GATE.offended(e), GATE.told(ASK), GATE.told(SPARE)]; };
    const open = (s, over) => { const { e } = inOpen('thalm', s, 300, over); GATE.step(1); return [GATE.offended(e), GATE.told(ASK), GATE.told(SPARE)]; };
    return { edge: close(-30), near: close(-30.4), far: open(-30.4), darkEnemy: close(-30.4, { smuggler: true, cargo: 'narc' }), dark: close(0, { smuggler: true, cargo: 'narc' }), darkFriend: close(20, { smuggler: true, cargo: 'narc' }) };
  }, L.thalm.ask, L.thalm.spare);
  assert.deepEqual(r.edge, [false, 1, 0], '-30 reads Wary, is no enemy, and is asked first');
  assert.deepEqual(r.near, [true, 0, 0], '-30.4 in close quarters');
  assert.deepEqual(r.far, [true, 0, 0], '-30.4 in open space');
  assert.deepEqual(r.darkEnemy, [true, 0, 0], 'dark, and below -30');
  assert.deepEqual(r.dark, [false, 1, 0], 'dark alone makes no enemy');
  assert.deepEqual(r.darkFriend, [false, 0, 1], 'dark, and a friend: judged as lit, it lets her pass');
});

rule("In close quarters a friend of a Hail-first or Perimeter people takes no offence at her being within 380 unhailed or within 320, and her standing moves by 0", () => {
  const r = f.play((TS, TA, ES, EA, KS, QS) => {
    GATE.begin(); GATE.ship(GATE.civ('T:k', 'kiriit', 20), 200); GATE.ship(GATE.civ('T:u', 'quiet', 20), 0, { x: P.x, y: P.y + 200 }); const a = GATE.civ('T:a', 'thalm', 20), b = GATE.civ('T:b', 'enneth', 20), a2 = GATE.civ('T:a2', 'thalm', 20), b2 = GATE.civ('T:b2', 'enneth', 20);
    const t = GATE.ship(a, 379), q = GATE.ship(b, 0, { x: P.x, y: P.y + 319 }), t2 = GATE.ship(a2, 381), q2 = GATE.ship(b2, 0, { x: P.x, y: P.y + 321 }), r0 = GATE.stands();
    GATE.step(3);
    return { off: [t, q, t2, q2].map(GATE.offended), moved: GATE.moved(r0), said: [GATE.told(TS), GATE.told(ES), GATE.told(TA), GATE.told(EA), GATE.told(KS), GATE.told(QS)] };
  }, L.thalm.spare, L.thalm.ask, L.enneth.spare, L.enneth.ask, L.kiriit.spare, L.quiet.spare);
  assert.deepEqual(r.off, [false, false, false, false]);
  assert.deepEqual(r.moved, {});
  assert.deepEqual(r.said, [1, 1, 0, 0, 1, 1], 'each people\'s let-pass line once, from the ship inside the zone and not the one outside it, and no asking');
});

rule("In open space a friend asks before it takes offence, and gives her 10 seconds", () => {
  const r = f.play((ASK, ROW) => {
    const { e } = inOpen('thalm', 20, 300); GATE.step(1);
    const out = { ask: GATE.told(ASK), row: GATE.told(ROW), early: GATE.offended(e) };
    GATE.step(8.6); out.before = GATE.offended(e); GATE.step(0.9); out.after = GATE.offended(e); return out;
  }, L.thalm.ask, L.thalm.row);
  assert.deepEqual(r, { ask: 1, row: 1, early: false, before: false, after: true }, 'asked at once, quiet to 9.6 seconds, offended by 10.5');
});

rule("In close quarters a ship that is neither her friend nor her enemy asks in the same way, and gives her 10 seconds", () => {
  const r = f.play((ASK, ROW, EASK) => {
    const { e } = nearPort('thalm', 0, 300); GATE.step(1);
    const out = { ask: GATE.told(ASK), row: GATE.told(ROW), early: GATE.offended(e) };
    GATE.step(8.6); out.before = GATE.offended(e); GATE.step(0.9); out.after = GATE.offended(e);
    // near a gate, and at the edges of the two zones: each stranger in an organisation of its own
    GATE.begin(); GATE.open(); const gate = SYS(G.sys).locs.find(l => l.type === 'gate'), p = GATE.spot(gate, 500); GATE.go(p.x, p.y);
    const ships = [['thalm', 379], ['thalm', 381], ['enneth', 319], ['enneth', 321]].map(([sp, d], i) => GATE.ship(GATE.civ('T:s' + i, sp, 0), 0, { x: P.x, y: P.y + d }));
    const g = GATE.ship(GATE.civ('T:g', 'thalm', 0), 300); GATE.step(1);
    out.gate = [GATE.told(ASK), GATE.told(EASK)]; out.gateOff = ships.map(GATE.offended).concat([GATE.offended(g)]);
    GATE.step(9.6); out.gateEnd = ships.map(GATE.offended).concat([GATE.offended(g)]);
    return out;
  }, L.thalm.ask, L.thalm.row, L.enneth.ask);
  assert.deepEqual([r.ask, r.row, r.early, r.before, r.after], [1, 1, false, false, true], 'asked at once, quiet to 9.6 seconds, offended by 10.5');
  assert.deepEqual(r.gate, [2, 1], 'near a gate: the Thalm at 379 and the one at 300 (each of its own organisation) ask, the one at 381 does not; the Enneth at 319 asks, the one at 321 does not');
  assert.deepEqual(r.gateOff, [false, false, false, false, false]);
  assert.deepEqual(r.gateEnd, [true, false, true, false, true], 'only those inside the zone run out their 10 seconds');
});

rule("In open space a ship that is not her friend takes offence at once, a Hail-first ship at 380 unhailed and a Perimeter ship at 320, as before", () => {
  const r = f.play(() => {
    const at = (sp, d) => { const { e } = inOpen(sp, 0, d); GATE.step(1); return GATE.offended(e); };
    return { hail: [at('thalm', 379), at('thalm', 381)], perimeter: [at('enneth', 319), at('enneth', 321)] };
  });
  assert.deepEqual(r.hail, [true, false], 'Hail-first: 379 and 381');
  assert.deepEqual(r.perimeter, [true, false], 'Perimeter: 319 and 321');
});

rule("Where she is and whose friend she is are read when a ship begins to wait: a wait once begun runs its own 10 seconds, wherever she then goes and however her standing moves, unless that makes her its enemy", () => {
  const r = f.play(() => {
    const out = {};
    // begun in close quarters, she then goes out into open space, where a stranger would take offence at once
    GATE.begin(); GATE.open(); let o = GATE.civ('T:a', 'thalm', 0); let p = portPos(); GATE.go(p.x + 200, p.y);
    let e = GATE.ship(o, 300); GATE.step(2); GATE.deep(); GATE.step(7.6); out.moved = [GATE.offended(e)]; GATE.step(0.9); out.moved.push(GATE.offended(e));
    // begun as a friend in open space, her standing then falls to a stranger's
    const x = inOpen('thalm', 20, 300); GATE.step(2); G.rep[x.o] = 0; GATE.step(7.6); out.fell = [GATE.offended(x.e)]; GATE.step(0.9); out.fell.push(GATE.offended(x.e));
    // at -28 two ships wait, 6 seconds apart; the first one's quarrel (3 standing) makes her their enemy, below -30
    GATE.begin(); const q = GATE.civ('T:t', 'thalm', -28), a = GATE.ship(q, 300); GATE.step(6); const b = GATE.ship(q, 0, { x: P.x, y: P.y + 300 });
    let t = 6; while (!GATE.offended(a) && t < 12) { GATE.step(0.2); t += 0.2; }
    out.enemy = { quarrelAt: t }; GATE.step(0.6); out.enemy.after = GATE.offended(b);
    return out;
  });
  assert.deepEqual(r.moved, [false, true], 'a wait begun in close quarters, run out in open space');
  assert.deepEqual(r.fell, [false, true], 'a wait begun by a friend, run out by a stranger');
  assert.ok(r.enemy.quarrelAt >= 9.9 && r.enemy.quarrelAt <= 10.5, `the first ship quarrelled at ${r.enemy.quarrelAt}`);
  assert.equal(r.enemy.after, true, 'the second ship, now her enemy by standing, takes offence at once, at about 10.6 and not at its own 16');
});

rule("A ship that is waiting, and would now let it pass because she is its friend and in close quarters, is content at once and says nothing more", () => {
  const r = f.play((SPARE, ASK) => {
    const out = {};
    const a = nearPort('thalm', 0, 300); GATE.step(1.5); G.rep[a.o] = 20; GATE.step(1); GATE.step(12);
    out.rose = { off: GATE.offended(a.e), spare: GATE.told(SPARE), ask: GATE.told(ASK) };
    const b = inOpen('thalm', 20, 300); GATE.step(1.5); const p = portPos(); GATE.go(p.x + 200, p.y); GATE.step(1); GATE.step(12);
    out.came = { off: GATE.offended(b.e), spare: GATE.told(SPARE), ask: GATE.told(ASK) };
    return out;
  }, L.thalm.spare, L.thalm.ask);
  assert.deepEqual(r.rose, { off: false, spare: 0, ask: 1 }, 'her standing rose to a friend\'s');
  assert.deepEqual(r.came, { off: false, spare: 0, ask: 1 }, 'she came into close quarters');
});

rule("A Hail-first ship that has asked is answered by a hail or by her being beyond 380 of it, whichever of them moved, and a Perimeter ship only by her being beyond 320", () => {
  const r = f.play((ASK, EASK) => {
    // offended 9.1 seconds after the act (10.6 from the first ask: a wait begun afresh at the act would still run), asks heard, and offended 12 seconds after the act
    const trial = (sp, d0, act) => { const { e } = nearPort(sp, 0, d0); GATE.step(1.5); act(e); GATE.step(9.1); const a = GATE.offended(e); const n = GATE.told(sp === 'thalm' ? ASK : EASK); GATE.step(2.9); return [a, n, GATE.offended(e)]; };
    const hailIt = e => { F.target = e; hail(); }, away = d => e => GATE.at(e, d), back = d => e => { P.x -= d - (e.x - P.x); };
    return {
      hailFirst: { hail: trial('thalm', 300, hailIt), ship379: trial('thalm', 300, away(379)), ship381: trial('thalm', 300, away(381)), she379: trial('thalm', 300, back(379)), she381: trial('thalm', 300, back(381)) },
      perimeter: { hail: trial('enneth', 250, hailIt), ship319: trial('enneth', 250, away(319)), ship321: trial('enneth', 250, away(321)), she321: trial('enneth', 250, back(321)) }
    };
  }, L.thalm.ask, L.enneth.ask);
  const gone = [true, 1, true], kept = [false, 1, false];
  assert.deepEqual(r.hailFirst, { hail: kept, ship379: gone, ship381: kept, she379: gone, she381: kept });
  assert.deepEqual(r.perimeter, { hail: gone, ship319: gone, ship321: kept, she321: kept });
});

rule("A ship that is answered is content and her standing moves by 0; answered by a hail it stays greeted, as before, and answered by distance it asks afresh at a later approach, with 10 seconds of its own", () => {
  const r = f.play(ASK => {
    const out = {};
    let s = nearPort('thalm', 0, 300); GATE.step(1.5); let r0 = GATE.stands(); F.target = s.e; hail(); GATE.step(12);
    out.hailed = { off: GATE.offended(s.e), moved: GATE.moved(r0) };
    GATE.at(s.e, 450); GATE.step(1); GATE.at(s.e, 300); GATE.step(12); out.hailed.again = [GATE.told(ASK), GATE.offended(s.e)];
    s = nearPort('thalm', 0, 300); GATE.step(1.5); r0 = GATE.stands(); GATE.at(s.e, 450); GATE.step(1);
    out.away = { off: GATE.offended(s.e), moved: GATE.moved(r0) };
    GATE.at(s.e, 300); GATE.step(1); out.away.asks = GATE.told(ASK); GATE.step(8.6); out.away.before = GATE.offended(s.e); GATE.step(0.9); out.away.after = GATE.offended(s.e);
    return out;
  }, L.thalm.ask);
  assert.deepEqual(r.hailed, { off: false, moved: {}, again: [1, false] }, 'a hail: content, no standing moved, and no asking afresh');
  assert.deepEqual(r.away, { off: false, moved: {}, asks: 2, before: false, after: true }, 'distance: content, then asks afresh, with 10 seconds from then');
});

rule("1 hail answers every ship that is waiting for one, whoever the hail was aimed at, even within the 1.5 seconds after another hail", () => {
  const r = f.play(() => {
    GATE.begin(); const o = GATE.civ('T:a', 'thalm', 0), h = GATE.civ('T:h', 'human', 0);
    const a = GATE.ship(o, 300), b = GATE.ship(o, 200), x = GATE.ship(h, 500);
    GATE.step(1.5); F.target = x; hail();
    const d = GATE.ship(o, 340); GATE.step(0.4); hail(); // the second hail, within the 1.5 seconds
    GATE.step(12); return [a, b, d].map(GATE.offended);
  });
  assert.deepEqual(r, [false, false, false]);
});

rule("When the 10 seconds run out unanswered, the ship takes offence as it always has: a warning for 1 standing by the translator's odds, or else it turns hostile for 3 standing, and each ship of its organisation within 1,400 joins it 6 times in 10", () => {
  const r = f.play(() => {
    const run = (xlat, dice, extra) => {
      const { o, e } = nearPort('thalm', 0, 300); P.st.xlat = xlat; R.f = () => dice; R.chance = p => dice < p;
      const others = (extra || []).map(([org, dx]) => GATE.ship(org || o, 0, { x: e.x + dx, y: e.y }));
      const r0 = GATE.stands(); GATE.step(10.5);
      return { warned: !!e.warned, hostile: !!e.hostP, moved: GATE.moved(r0)[o], joined: others.map(x => !!x.hostP) };
    };
    const other = GATE.civ('T:z', 'thalm', 0);
    return { warn: run(0.5, 0.49), hostile: run(0.5, 0.51), joins: run(0, 0.59, [[null, 1399], [null, 1401], [other, 1000]]), stays: run(0, 0.61, [[null, 1399]]) };
  });
  assert.deepEqual([r.warn.warned, r.warn.hostile, r.warn.moved], [true, false, -1], 'a warning costs 1');
  assert.deepEqual([r.hostile.warned, r.hostile.hostile, r.hostile.moved], [false, true, -3], 'a quarrel costs 3');
  assert.deepEqual(r.joins.joined, [true, false, false], '6 in 10 at 0.59: the ship of its organisation at 1,399 joins, not 1,401, not another organisation\'s');
  assert.deepEqual(r.stays.joined, [false], '6 in 10 at 0.61');
});

rule("A ship that has only warned her is quiet for 8 seconds, and one whose organisation has accepted her apology for 12, as before; then it begins again as if she had just come near", () => {
  const r = f.play(ASK => {
    const { o, e } = nearPort('thalm', 0, 300); P.st.xlat = 1; R.f = () => 0; // every offence is only a warning
    let t = 0; while (!e.warned && t < 12) { GATE.step(0.1); t += 0.1; }
    const out = { warnedAt: t, rep: [rep(o)], ask: [GATE.told(ASK)] };
    GATE.step(7.7); out.ask.push(GATE.told(ASK)); GATE.step(0.9); out.ask.push(GATE.told(ASK));
    GATE.step(9.1); out.rep.push(rep(o)); GATE.step(1.2); out.rep.push(rep(o));
    return out;
  }, L.thalm.ask);
  assert.ok(r.warnedAt >= 9.9 && r.warnedAt <= 10.5, `the warning came at ${r.warnedAt}`);
  assert.deepEqual(r.ask, [1, 1, 2], 'silent for 7.7 seconds after the warning, and asking again by 8.6');
  assert.deepEqual(r.rep, [-1, -1, -2], 'a second warning, and only then, when the new 10 seconds have run out');
  // an apology accepted: a quarrel forgiven by a hail, with two Enneth strangers that began to wait 6 seconds apart
  const h = f.play(EASK => {
    const out = {};
    GATE.begin(); const o = GATE.civ('T:e', 'enneth', 0), a = GATE.ship(o, 250); GATE.step(6); const b = GATE.ship(o, 0, { x: P.x, y: P.y + 250 });
    let t = 6; while (!a.hostP && t < 12) { GATE.step(0.2); t += 0.2; }
    out.quarrelAt = t; GATE.step(0.2); F.target = a; R.f = () => 0; F.hailCD = 0; hail(); R.f = () => 0.999;
    out.forgiven = !a.hostP; const r0 = GATE.stands(), n0 = GATE.told(EASK);
    GATE.step(12.6); out.quiet = [GATE.moved(r0), GATE.told(EASK) - n0, b.hostP];
    GATE.step(8.9); out.still = GATE.moved(r0);
    GATE.step(1.7); out.after = Object.keys(GATE.moved(r0)).length > 0;
    return out;
  }, L.enneth.ask);
  assert.ok(h.quarrelAt >= 9.9 && h.quarrelAt <= 10.5, `the first quarrel came at ${h.quarrelAt}`);
  assert.equal(h.forgiven, true, 'the hail was accepted');
  assert.deepEqual(h.quiet, [{}, 1, false], 'quiet for 12 seconds, no ship takes offence unasked, and one asks again aloud, as if she had just come near');
  assert.deepEqual(h.still, {}, 'and the second ship has 10 seconds of its own from then, not what was left of its old wait');
  assert.equal(h.after, true, 'which it takes offence at when they run out');
  // answered by distance inside those 12 seconds, and then she comes near again
  const d = f.play(EASK => {
    const out = {};
    GATE.begin(); const o = GATE.civ('T:e', 'enneth', 0);
    const a = GATE.ship(o, 0, { x: P.x, y: P.y + 900, hostP: true }), b = GATE.ship(o, 250);
    GATE.step(1); F.target = a; R.f = () => 0; F.hailCD = 0; hail(); R.f = () => 0.999;
    GATE.at(b, 600); GATE.step(10.5); const r0 = GATE.stands(), n0 = GATE.told(EASK); GATE.at(b, 250); GATE.step(2.5);
    out.back = [GATE.offended(b), GATE.told(EASK) - n0, GATE.moved(r0)];
    return out;
  }, L.enneth.ask);
  assert.deepEqual(d.back, [false, 1, {}], 'a ship that was answered by distance while it was quiet asks afresh when she comes back, and has not taken offence');
});

rule("A Speed-shy ship (over 170 within 450), a Duellist (guns within 800), and a Sweep-shy ship (any scan) take offence as before, in close quarters and from a friend", () => {
  const r = f.play(() => {
    const slip = (sp, d, act, standing = 20) => { const { e } = nearPort(sp, standing, d); act(e); etiquette(); return GATE.offended(e); };
    const fast = v => () => { P.vx = v; P.vy = 0; }, fired = () => { F.firedT = F.t; }, scan = e => { F.target = e; scanStart(); };
    return { speed: [slip('pirrik', 449, fast(171)), slip('pirrik', 451, fast(171)), slip('pirrik', 449, fast(169))], guns: [slip('kesh', 799, fired), slip('kesh', 801, fired)], scan: slip('oru', 600, scan), stranger: [slip('pirrik', 449, fast(171), 0), slip('kesh', 799, fired, 0), slip('oru', 600, scan, 0)] };
  });
  assert.deepEqual(r.speed, [true, false, false], '171 within 449, 171 at 451, and 169 within 449');
  assert.deepEqual(r.guns, [true, false], 'guns at 799 and at 801');
  assert.equal(r.scan, true, 'a scan');
  assert.deepEqual(r.stranger, [true, true, true], 'the same from a stranger in close quarters');
});

rule("A ship that is already hostile stays hostile in close quarters, whatever her standing", () => {
  const r = f.play(SPARE => {
    const { e } = nearPort('thalm', 20, 300, { hostP: true }); GATE.step(8);
    return { hostile: e.hostP, spare: GATE.told(SPARE) };
  }, L.thalm.spare);
  assert.deepEqual(r, { hostile: true, spare: 0 });
});

rule("A ship that asks says 1 line in its people's voice, and the game adds 1 row naming the key for a hail, the distance to pull back beyond, and the 10 seconds", () => {
  const r = f.play(() => {
    const out = {};
    for (const sp of ['thalm', 'kiriit', 'enneth', 'quiet']) { nearPort(sp, 0, 300); GATE.step(1); out[sp] = GATE.said().filter(t => !t.startsWith('Encyclopedia')); }
    return out;
  });
  for (const sp of Object.keys(L)) {
    assert.equal(r[sp].length, 2, `${sp}: one line and one row`);
    assert.ok(r[sp][0].endsWith(`: ${L[sp].ask}`), `${sp}: ${r[sp][0]}`);
    assert.equal(r[sp][1], L[sp].row, `${sp}'s row`);
  }
});

rule("While 1 ship of an organisation is waiting for an answer, another of that organisation that begins to wait says nothing, and has 10 seconds of its own; when the ship that spoke is answered and another still waits, that one says the line", () => {
  const r = f.play(ASK => {
    const out = {}, quiet = () => { R.chance = () => false; };
    let s = nearPort('thalm', 0, 300); quiet(); GATE.step(6);
    const b = GATE.ship(s.o, 0, { x: P.x, y: P.y + 300 }); GATE.step(1); out.silent = GATE.told(ASK);
    GATE.step(3.6); out.first = GATE.offended(s.e); out.second = [GATE.offended(b)]; // 10.6 seconds
    GATE.step(5.1); out.second.push(GATE.offended(b)); GATE.step(0.9); out.second.push(GATE.offended(b)); // 15.7 and 16.6
    s = nearPort('thalm', 0, 300); quiet(); GATE.step(4);
    GATE.ship(s.o, 0, { x: P.x, y: P.y + 300 }); GATE.step(1); out.before = GATE.told(ASK);
    GATE.at(s.e, 450); GATE.step(1); out.after = GATE.told(ASK);
    out.left = GATE.said().filter(t => /^Hail \[H\] within/.test(t)); // the second began at 4 seconds, and speaks at 5: 9 are left
    // the first has only warned her, or has quarrelled: a ship that comes when nobody waits any more asks aloud
    s = nearPort('thalm', 0, 300); quiet(); GATE.step(10.5); out.warned = [GATE.offended(s.e), GATE.told(ASK)];
    GATE.ship(s.o, 0, { x: P.x, y: P.y + 300 }); GATE.step(1); out.warned.push(GATE.told(ASK));
    // but one that comes while another still waits, silent, on the first one's question says nothing
    s = nearPort('thalm', 0, 300); quiet(); GATE.step(6); GATE.ship(s.o, 0, { x: P.x, y: P.y + 300 }); GATE.step(5);
    GATE.ship(s.o, 0, { x: P.x, y: P.y - 300 }); GATE.step(1); out.still = [GATE.offended(s.e), GATE.told(ASK)];
    return out;
  }, L.thalm.ask);
  assert.equal(r.silent, 1, 'the second ship says nothing');
  assert.equal(r.first, true, 'the first one has run out its 10 seconds');
  assert.deepEqual(r.second, [false, false, true], 'the second has 10 seconds of its own, from its own beginning');
  assert.deepEqual([r.before, r.after], [1, 2], 'the one still waiting says the line when the first is answered');
  assert.deepEqual(r.left, [L.thalm.row, L.thalm.row.replace('10 seconds', '9 seconds')], 'and the game names the seconds that one has left');
  assert.deepEqual(r.warned, [true, 1, 2], 'nobody waits once the first has taken offence, so the next ship asks aloud');
  assert.deepEqual(r.still, [true, 1], 'nothing more is said while a ship still waits on the first one\'s question');
});

rule("A ship that lets it pass, or asks, fills in its people's etiquette in the Encyclopedia Galactica, and her standing moves by 0", () => {
  const r = f.play(() => {
    const run = standing => {
      GATE.begin(); const o = GATE.civ('T:a', 'thalm', standing); const known = !!G.etiqKnown.thalm; GATE.ship(o, 300); const r0 = GATE.stands(); GATE.step(1);
      return { known, now: !!G.etiqKnown.thalm, said: GATE.said().includes('Encyclopedia: ' + SP.thalm.etiqText), moved: GATE.moved(r0) };
    };
    return { passes: run(20), asks: run(0) };
  });
  for (const k of ['passes', 'asks']) assert.deepEqual(r[k], { known: false, now: true, said: true, moved: {} }, k);
});
