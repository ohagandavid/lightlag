'use strict';
// Mind your distance, the rules of tests/stories/mind-your-distance.feature that live in js/flight (and
// the cheat code, in js/port): which ships the Tactician marks, how each kind is marked, when a mark
// turns red, what it says on its ring and on her line, and where a ring stands against the rule of
// offence. Each test is titled with its rule as the story states it, and plays it with no page: the
// folders up to js/flight, as tests/unit/rules-combat.test.js does. The rules about where things
// stand on the screen are in gui-mind-your-distance.test.js.
// Who asks, who lets closeness pass, and who takes offence is room-at-the-gate.feature's rule, which
// mannersOf now decides. So a scene is set as that story sets it (tests/gate-kit.js): S.reset() is open
// space, past her first 10 seconds, with the local government no friend of hers (a stranger's ship takes
// offence at once); S.near() brings her beside a gate or a dock, where a stranger asks first and a friend
// lets it pass; a friend in open space in her first 10 seconds lets it pass until they are over, and
// S.friend() makes the government one. Rules 17 to 19 play it so. Only a number no scene can hold still
// (a pass with 11 seconds to run, when the first 10 seconds of a system are all there are) is stood in
// for, with S.stub(ship, { now, left }).
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');
const { flight, rule: ruleIn, close } = require('../rules');
const { GATE_KIT } = require('../gate-kit');
const f = flight(), rule = ruleIn(f);
f.run(GATE_KIT);

f.run(`var S = {
  // a fresh start in open space and past her first 10 seconds in the system, the local government no
  // friend of hers (a slip offends at once), the Tactical HUD on and a Tactician aboard
  reset() {
    S.unstub(); GATE.begin(); GATE.open(); G.rep[SYS(G.sys).govs[0]] = -10;
    G.p.huds = ['tactical']; G.p.hudOff = {}; G.p.crew.push({ name: 'Tess', sp: 'human', role: 'tactician' });
  },
  // a calm ship of a people, d metres east of the captain
  ship(fac, d, over = {}) { return KIT.ship(Object.assign({ fac, hostP: false, role: 'trader', name: 'Ship ' + fac, x: P.x + d, y: P.y }, over)); },
  // the local government a friend (its ships let closeness pass), and beside a gate or a dock, 300 m from its middle
  friend() { G.rep[SYS(G.sys).govs[0]] = 20; },
  near(place) {
    for (const l of SYS(G.sys).locs.filter(l => place === 'gate' ? l.type === 'gate' : l.settle && l.dock)) {
      let p = null; try { p = GATE.spot(l, 300); } catch (err) { continue; }
      GATE.go(p.x, p.y); return l;
    }
    throw new Error('no clear ' + place);
  },
  // a ship of a stranger's people that is asking, with left seconds of its 10 to run: it began to wait 200 m from her, beside a gate or a dock
  asking(fac, place, left) { S.near(place); F.sysT = 20; const e = S.ship(fac, 200); etiquette(); F.sysT = e.waitTo - left; return e; },
  // the ship's mark, without the ship, or null
  mark(e) { const m = tacMarks().find(m => m.e === e); return m ? Object.assign({}, m, { e: undefined }) : null; },
  has: e => !!tacMarks().find(m => m.e === e),
  // mannersOf as the game has it, but a ship with .stub says now and left as that says
  stub(e, over) {
    if (!S.orig) { S.orig = mannersOf; mannersOf = x => { const m = S.orig(x); return m && x.stub ? Object.assign(m, x.stub) : m; }; }
    e.stub = over;
  },
  unstub() { if (S.orig) { mannersOf = S.orig; S.orig = null; } },
  // the captain flies at v m/s towards the east, where the ships are
  fly(v) { P.vx = v; P.vy = 0; }
};`);

rule('A ship is marked only with a Tactical HUD fitted and on, a Tactician aboard, the ship within radar range (2,600 m with stock sensors), its people keeping a custom, and the ship not hostile to the captain; a dark ship is marked like any other', () => {
  const r = f.play(() => {
    const out = { radar: null };
    const one = (fac, d, over, edit) => { S.reset(); if (edit) edit(); return S.has(S.ship(fac, d, over)); };
    out.radar = P.st.radar;
    out.marked = one('quiet', 900);
    out.near = one('quiet', 2500); out.far = one('quiet', 2700);
    out.noHud = one('quiet', 900, {}, () => { G.p.huds = []; });
    out.hudOff = one('quiet', 900, {}, () => { G.p.hudOff = { tactical: true }; });
    out.noTactician = one('quiet', 900, {}, () => { G.p.crew = G.p.crew.filter(c => c.role !== 'tactician'); });
    out.noCustom = one('human', 900);
    out.hostile = one('quiet', 900, { hostP: true });
    S.reset(); const d = S.ship('vashti', 900, { smuggler: true }); out.dark = { dark: transponder(d) === false, marked: S.has(d) };
    return out;
  });
  assert.equal(r.radar, 2600);
  assert.deepEqual([r.marked, r.near, r.far], [true, true, false], 'in range, and out of it');
  assert.deepEqual([r.noHud, r.hudOff, r.noTactician, r.noCustom, r.hostile], [false, false, false, false, false], 'no HUD, HUD off, no Tactician, no custom, hostile');
  assert.deepEqual(r.dark, { dark: true, marked: true });
});

rule('A Hail-first ship is marked with a no-go zone of 380 m, and a Perimeter ship with one of 320 m', () => {
  const r = f.play(() => {
    const out = {};
    for (const fac of ['thalm', 'kiriit', 'quiet', 'enneth']) { S.reset(); const m = S.mark(S.ship(fac, 900)); out[fac] = [m.kind, m.r, m.words]; }
    return out;
  });
  assert.deepEqual(r.thalm, ['hail', 380, 'No-go 380 m · hail first [H]']);
  assert.deepEqual(r.kiriit, ['hail', 380, 'No-go 380 m · hail first [H]']);
  assert.deepEqual(r.quiet, ['proximity', 320, 'No-go 320 m']);
  assert.deepEqual(r.enneth, ['proximity', 320, 'No-go 320 m']);
});

rule('A Speed-shy ship is marked with a slow zone of 450 m, under 170', () => {
  const r = f.play(() => {
    const out = {};
    for (const fac of ['vashti', 'pirrik']) { S.reset(); const m = S.mark(S.ship(fac, 900)); out[fac] = [m.kind, m.r, m.words]; }
    return out;
  });
  assert.deepEqual(r.vashti, ['speed', 450, 'Slow: under 170']);
  assert.deepEqual(r.pirrik, ['speed', 450, 'Slow: under 170']);
});

rule('A Duellist ship is marked with a hold-fire zone of 800 m', () => {
  const r = f.play(() => {
    const out = {};
    for (const fac of ['kesh', 'ossrek']) { S.reset(); const m = S.mark(S.ship(fac, 900)); out[fac] = [m.kind, m.r, m.words]; }
    return out;
  });
  assert.deepEqual(r.kesh, ['weapons', 800, 'Hold fire 800 m']);
  assert.deepEqual(r.ossrek, ['weapons', 800, 'Hold fire 800 m']);
});

rule('A Sweep-shy ship is marked with the words "Do not scan" and no ring, and when targeted reads "Do not scan" on a third line of its row in the target readout', () => {
  const r = f.play(() => {
    const out = {};
    for (const fac of ['oru', 'nereth']) { S.reset(); const e = S.ship(fac, 900), m = S.mark(e); out[fac] = [m.kind, m.r, m.words, m.line, m.state, m.edge, m.dist]; }
    S.reset();
    const o = S.ship('oru', 900), h = S.ship('human', 600), q = S.ship('quiet', 700);
    out.untargeted = [tacWords(o), tacRows().map(w => w.manners || null)];
    F.target = o; out.targeted = [tacWords(o), tacRows()[0].e === o, tacRows()[0].manners];
    F.target = h; out.human = [tacWords(h), tacRows()[0].manners || null];
    F.target = q; out.quiet = [tacWords(q), tacRows()[0].manners || null];
    return out;
  });
  assert.deepEqual(r.oru, ['scan', null, 'Do not scan', null, 'calm', 900, 900]);
  assert.deepEqual(r.nereth, ['scan', null, 'Do not scan', null, 'calm', 900, 900]);
  assert.deepEqual(r.untargeted, [null, [null, null, null]], 'only a targeted ship reads it');
  assert.deepEqual(r.targeted, ['Do not scan', true, 'Do not scan']);
  assert.deepEqual(r.human, [null, null]); assert.deepEqual(r.quiet, [null, null]);
});

rule('A Hail-first mark names the hail key, as the gamepad or the keyboard has it, and before it the target key when a hail would not reach that ship now and it is not her target', () => {
  const r = f.play(() => {
    const out = {}, k0 = keyName, key = e => S.mark(e).words.replace(/^.*hail first /, '');
    try {
      S.reset(); const t = S.ship('thalm', 900); out.alone = key(t);
      const h = S.ship('human', 600); out.other = key(t);
      F.target = t; out.targeted = key(t); F.target = null;
      keyName = k => k === 'H' ? 'B' : k; out.padOther = key(t); F.target = t; out.pad = key(t); F.target = null;
      keyName = k0;
      // her target 2,000 m off: a hail would not reach it, but Tab would only take her target away from it
      S.reset(); const far = S.ship('thalm', 2000); S.ship('human', 600); out.farOther = key(far); F.target = far; out.farTargeted = key(far); F.target = null;
    } finally { keyName = k0; }
    return out;
  });
  assert.deepEqual(r, { alone: '[H]', other: '[Tab], then [H]', targeted: '[H]', farOther: '[Tab], then [H]', farTargeted: '[H]', padOther: '[Tab], then [B]', pad: '[B]' });
});

rule('A hail lifts a Hail-first ship\'s zone at once', () => {
  const r = f.play(() => {
    S.reset(); const t = S.ship('thalm', 900), before = S.has(t);
    hail();
    return { before, after: S.has(t), hailed: !!t.hailed };
  });
  assert.deepEqual(r, { before: true, after: false, hailed: true });
});

rule('The warning time is 3 seconds, or the time the captain\'s ship needs to turn about and stop from its present speed when that is longer', () => {
  const r = f.play(() => {
    S.reset(); const out = { turn: P.st.turn, acc: P.st.acc };
    out.rest = markLead(); S.fly(100); out.slow = markLead(); S.fly(600); out.fast = markLead();
    // a no-go zone 2,000 m ahead at 600 m/s is 3.3 s from its edge: past 3 s, but inside the time she needs
    const q = S.ship('quiet', SP.quiet.manners.r + 2000); out.heavy = S.mark(q).state;
    q.x += 200; out.heavyFar = S.mark(q).state;
    return out;
  });
  close(r.rest, Math.max(3, Math.PI / r.turn)); close(r.slow, Math.max(3, Math.PI / r.turn + 100 / r.acc));
  close(r.fast, Math.PI / r.turn + 600 / r.acc);
  assert.ok(r.fast > 3 && r.rest === 3, 'the skiff turns about quickly: 3 s unless it is fast');
  assert.equal(r.heavy, 'red'); assert.equal(r.heavyFar, 'calm', 'the zone 3.7 s from its edge is beyond even that');
});

rule('A no-go zone is red while the captain is inside it, and when the two ships, on their present courses and speeds, would bring her inside it within the warning time', () => {
  const r = f.play(() => {
    const R = SP.quiet.manners.r, out = {};
    const at = (d, setup) => { S.reset(); const q = S.ship('quiet', d); if (setup) setup(q); return S.mark(q).state; };
    out.slowClose = at(R + 580, () => S.fly(100));
    out.fastClose = at(R + 580, () => S.fly(250));
    out.faraway = at(R + 900, () => S.fly(250));
    out.away = at(R + 580, () => S.fly(-250));
    out.still = at(R + 580);
    out.closesOnHer = at(R + 580, q => { q.vx = -250; });
    out.inside = at(R - 50);
    out.passesWide = at(R + 580, q => { S.fly(250); q.y = P.y + 2 * R; });
    out.passesNear = at(R + 480, q => { S.fly(250); q.y = P.y + 0.3 * R; });
    return out;
  });
  assert.deepEqual(r, { slowClose: 'calm', fastClose: 'red', faraway: 'calm', away: 'calm', still: 'calm', closesOnHer: 'red', inside: 'red', passesWide: 'calm', passesNear: 'red' });
});

rule('A slow zone is red while the captain is inside it flying over 170, and, unless the autopilot has the helm, when she is flying over 170 and the two ships\' courses would bring her inside it within the warning time', () => {
  const r = f.play(() => {
    const V = SP.vashti.manners, out = {};
    const at = (d, v, auto) => { S.reset(); const e = S.ship('vashti', d); S.fly(v); F.auto = !!auto; return S.mark(e).state; };
    out.slowClose = at(V.r + 450, V.speed - 10);
    out.fastClose = at(V.r + 450, 250);
    out.fastFar = at(V.r + 900, 250);
    out.fastAway = at(V.r + 450, -250);
    out.fastAuto = at(V.r + 450, 250, true);
    out.insideSlow = at(300, 165); out.insideAtLimit = at(300, V.speed); out.insideFast = at(300, V.speed + 5);
    out.insideFastAuto = at(300, V.speed + 5, true);
    return out;
  });
  assert.deepEqual(r, { slowClose: 'calm', fastClose: 'red', fastFar: 'calm', fastAway: 'calm', fastAuto: 'calm', insideSlow: 'calm', insideAtLimit: 'calm', insideFast: 'red', insideFastAuto: 'red' });
});

rule('A hold-fire mark and a do-not-scan mark never turn red', () => {
  const r = f.play(() => {
    S.reset(); const k = S.ship('kesh', 300), o = S.ship('oru', 100);
    S.fly(600); F.firedT = F.t; k.vx = -300;
    return { kesh: S.mark(k).state, oru: S.mark(o).state, keshLine: S.mark(k).line };
  });
  assert.equal(r.kesh, 'calm'); assert.equal(r.oru, 'calm');
});

rule('A mark that is red, is asking, or has the captain inside its zone carries no words on its ring and reads on the Tactician\'s line, 40 px under her own ship, with its people\'s name', () => {
  const r = f.play(() => {
    const R = SP.quiet.manners.r, V = SP.vashti.manners, out = { vspeed: V.speed };
    const one = (fac, d, setup) => { S.reset(); const e = S.ship(fac, d); const o = setup ? setup(e) : null; const m = S.mark(e); return [m.state, m.words, m.line, m.people]; };
    out.calm = one('quiet', R + 580);
    out.turnAway = one('quiet', R + 580, () => S.fly(250));
    out.leave = one('quiet', R - 50);
    out.hail = one('thalm', 900, () => S.fly(250));
    out.hailTab = one('thalm', 900, () => { S.fly(250); S.ship('human', 100, { y: P.y + 50 }); });
    out.slowDown = one('vashti', V.r + 450, () => S.fly(250));
    out.slowInside = one('vashti', 300, () => S.fly(164.6));
    out.holdFire = one('kesh', 300);
    out.asks = (() => { S.reset(); const e = S.asking('quiet', 'dock', 7), m = S.mark(e); return [m.state, m.words, m.line, m.people]; })();
    return out;
  });
  assert.deepEqual(r.calm.slice(0, 3).map(x => x == null), [false, false, true], 'a calm mark has words and no line');
  assert.deepEqual(r.turnAway, ['red', null, 'Turn away: Quiet no-go', 'Quiet']);
  assert.deepEqual(r.leave, ['red', null, 'Leave: Quiet no-go', 'Quiet']);
  assert.deepEqual(r.hail, ['red', null, 'Hail first: Thalm [H]', 'Thalm']);
  assert.deepEqual(r.hailTab, ['red', null, 'Hail first: Thalm [Tab], then [H]', 'Thalm']);
  assert.deepEqual(r.slowDown, ['red', null, `Slow down: Vashti, under ${r.vspeed}`, 'Vashti']);
  assert.deepEqual(r.slowInside, ['calm', null, `Vashti slow zone: 165 / ${r.vspeed}`, 'Vashti']);
  assert.deepEqual(r.holdFire, ['calm', null, 'Hold fire: Kesh', 'Kesh']);
  assert.deepEqual(r.asks, ['red', null, 'Leave: Quiet, 7 s', 'Quiet'], 'an asking mark reads on the line');
});

rule('The Tactician\'s line shows one mark, a ship that is asking before one that is red and a red one before the rest, and counts the others as "+2 more"', () => {
  const r = f.play(() => {
    const mk = (name, state, edge, over = {}) => Object.assign({ e: {}, state, edge, line: name, asks: false, left: null }, over);
    const A = mk('A', 'red', 50, { asks: true, left: 9 }), B = mk('B', 'red', 300, { asks: true, left: 4 }), C = mk('C', 'red', 10), D = mk('D', 'red', 5);
    const E = mk('E', 'calm', 1), N1 = mk('N1', 'calm', 2, { line: null }), N2 = mk('N2', 'calm', 3, { line: null });
    const pick = marks => { const l = tacLine(marks); return l ? [l.mark.line, l.text, l.red, l.more] : null; };
    const out = { all: pick([E, D, C, A, B, N1, N2]), noB: pick([E, D, C, A, N1]), noAsk: pick([E, C, D, N2]), calm: pick([N1, E, N2]), none: pick([N1, N2]), empty: tacLine([]) };
    // in the game: a ship inside her zone is red, and two more inside theirs read, with a ship outside its zone silent
    S.reset(); const q = S.ship('quiet', 200); S.ship('vashti', 300); S.ship('vashti', 350, { y: P.y + 10 }); S.ship('kesh', 2000);
    const l = tacLine(); out.live = [l.mark.people, l.red, l.more];
    S.reset(); out.nothing = tacLine(); out.noMarks = tacLine(tacMarks());
    return out;
  });
  assert.deepEqual(r.all, ['B', 'B', true, 4], 'the ship asking with the fewest seconds left, and the four others with a line');
  assert.deepEqual(r.noB, ['A', 'A', true, 3]);
  assert.deepEqual(r.noAsk, ['D', 'D', true, 2], 'a red one before the rest, nearest edge first');
  assert.deepEqual(r.calm, ['E', 'E', false, 0]);
  assert.equal(r.none, null); assert.equal(r.empty, null);
  assert.deepEqual(r.live, ['Quiet', true, 2]);
  assert.equal(r.nothing, null); assert.equal(r.noMarks, null);
});

rule('A ship that is asking shows the whole seconds she has left, "Hail or leave: Thalm, 7 s [H]" whatever ship is nearer, since 1 hail answers every ship that waits, or "Leave: Quiet, 7 s" where a hail settles nothing, and its ring is red', () => {
  const r = f.play(() => {
    const out = {};
    // a stranger's ship that began to wait, beside a gate (the Thalm) or a dock (the Quiet), with so many of its 10 seconds to run
    for (const [fac, place, left] of [['thalm', 'gate', 6.2], ['thalm', 'gate', 7], ['quiet', 'dock', 6.2], ['quiet', 'dock', 0.4]]) {
      S.reset(); const e = S.asking(fac, place, left);
      const m = S.mark(e); out[fac + left] = [m.state, m.asks, m.left, m.words, m.line];
    }
    // another ship nearer than the asking one, and no target: 1 plain hail still answers the one that asks
    S.reset(); const asker = S.asking('thalm', 'gate', 7); S.ship('human', 100); F.target = null;
    out.nearer = [S.mark(asker).line, S.mark(asker).asks];
    hail(); out.hailed = [asker.hailed === true, asker.waitTo];
    // a Thalm ship that does not ask, at the same gate with the other nearer, still needs Tab before the hail
    S.reset(); S.near('gate'); const idle = S.ship('thalm', 900); S.ship('human', 600);
    out.idle = [S.mark(idle).asks, S.mark(idle).words];
    return out;
  });
  assert.deepEqual(r.nearer, ['Hail or leave: Thalm, 7 s [H]', true], 'the hail key alone, though another ship is nearer');
  assert.deepEqual(r.hailed, [true, null], '1 hail, aimed at the nearer ship, ends the asking ship\'s wait');
  assert.equal(r.idle[0], false); assert.match(r.idle[1], /\[Tab\], then \[H\]$/, 'a ship that is not asking keeps the target key');
  assert.deepEqual(r['thalm6.2'], ['red', true, 7, null, 'Hail or leave: Thalm, 7 s [H]']);
  assert.deepEqual(r.thalm7, ['red', true, 7, null, 'Hail or leave: Thalm, 7 s [H]']);
  assert.deepEqual(r['quiet6.2'], ['red', true, 7, null, 'Leave: Quiet, 7 s']);
  assert.deepEqual(r['quiet0.4'], ['red', true, 1, null, 'Leave: Quiet, 1 s']);
});

rule('A ship that lets closeness pass keeps its ring 1 px thin with the words "lets you pass", and never turns red', () => {
  const r = f.play(() => {
    const R = SP.quiet.manners.r, out = { R };
    // a friend's ship, with her beside a gate: it lets it pass for as long as she stays, never a countdown
    const one = (d, v) => { S.reset(); S.friend(); S.near('gate'); const e = S.ship('quiet', d); S.fly(v); const m = S.mark(e); return [m.state, m.words, m.line, m.left]; };
    out.calm = one(900, 0); out.closing = one(R + 580, 250); out.inside = one(R - 50, 0);
    return out;
  });
  assert.deepEqual(r.calm, ['passes', `No-go ${r.R} m · lets you pass`, null, null]);
  assert.deepEqual(r.closing.slice(0, 1), ['passes'], 'closing fast on it is no warning'); assert.equal(r.closing[3], null);
  assert.deepEqual(r.inside, ['passes', null, 'Quiet no-go: lets you pass', null]);
});

rule('A pass with 10 seconds or less to run counts them, "No-go 320 m in 5 s", and with 3 seconds or less to run the ship is marked as if the pass were over', () => {
  const r = f.play(() => {
    const R = SP.quiet.manners.r, out = { R };
    // a friend's ship in open space in her first 10 seconds in the system: the pass ends with them
    const one = (d, left, v = 0) => { S.reset(); S.friend(); F.sysT = ARRIVAL_SECONDS - left; const e = S.ship('quiet', d); S.fly(v); const m = S.mark(e); return [m.state, m.words, m.line]; };
    out.ten = one(900, 10); out.five = one(900, 5);
    // no scene has a pass of 11 seconds to run (her first 10 seconds are all there are), so it is stood in for
    S.reset(); const e = S.ship('quiet', 900); S.stub(e, { now: 'passes', left: 11 }); const m = S.mark(e); out.eleven = [m.state, m.words, m.line];
    out.insideFive = one(R - 50, 5);
    out.insideFour = one(R - 50, 4);
    out.insideThree = one(R - 50, 3);
    out.outsideThree = one(900, 3);
    out.closingThree = one(R + 580, 3, 250);
    return out;
  });
  assert.deepEqual(r.ten, ['passes', `No-go ${r.R} m in 10 s`, null]);
  assert.deepEqual(r.five, ['passes', `No-go ${r.R} m in 5 s`, null]);
  assert.deepEqual(r.eleven, ['passes', `No-go ${r.R} m · lets you pass`, null]);
  assert.deepEqual(r.insideFive, ['passes', null, 'Quiet no-go in 5 s']);
  assert.equal(r.insideFour[0], 'passes', 'with 4 seconds to run it still passes');
  assert.deepEqual(r.insideThree, ['red', null, 'Leave: Quiet no-go']);
  assert.deepEqual(r.outsideThree, ['calm', `No-go ${r.R} m`, null], 'as if over, and she is outside');
  assert.deepEqual(r.closingThree, ['red', null, 'Turn away: Quiet no-go']);
});

rule('A ship that turns hostile loses its mark, and one talked down by a hail gets it back, unless it is Hail-first: that hail has settled it', () => {
  const r = f.play(() => {
    const out = {};
    for (const fac of ['quiet', 'thalm']) {
      S.reset(); const e = S.ship(fac, 900), seq = [S.has(e)];
      e.hostP = true; seq.push(S.has(e));
      e.hostP = false; e.hailed = true; e.offT = 12; e.warned = true; seq.push(S.has(e));
      out[fac] = seq;
    }
    return out;
  });
  assert.deepEqual(r.quiet, [true, false, true]);
  assert.deepEqual(r.thalm, [true, false, false]);
});

rule('The first time a people\'s zone is marked, the Tactician says the custom once if the captain does not know it yet, and the encyclopedia keeps it', () => {
  const r = f.play(() => {
    S.reset(); const out = { said: null }, say = () => KIT.said().filter(t => /^Tactician: /.test(t));
    out.text = SP.vashti.etiqText; out.known0 = !!G.etiqKnown.vashti;
    S.ship('vashti', 900); teachManners();
    out.first = say(); out.known1 = !!G.etiqKnown.vashti;
    teachManners(); S.ship('vashti', 1000); teachManners(); out.again = say().length;
    G.etiqKnown.kesh = 1; S.ship('kesh', 900); teachManners(); out.kesh = say().length;
    S.ship('oru', 900); teachManners(); out.oru = say().slice(-1);
    out.oruText = SP.oru.etiqText;
    // a ship she does not mark teaches nothing
    S.reset(); S.ship('thalm', 3000); S.ship('oru', 900, { hostP: true }); G.p.huds = []; S.ship('quiet', 900); teachManners(); out.unmarked = say().length + Object.keys(G.etiqKnown).length;
    // in the game's own tick she speaks before the slip is checked, so the slip finds the custom known
    S.reset(); const v = S.ship('vashti', 200); v.dest = SYS(G.sys).locs.find(l => l.type === 'gate'); S.fly(200); G.mode = 'fly'; F.etiqT = 0; updateFlight(0.05);
    out.tick = { said: say(), encyclopedia: KIT.said().filter(t => /^Encyclopedia:/.test(t)).length, slip: v.offT > 0 };
    return out;
  });
  assert.equal(r.known0, false);
  assert.deepEqual(r.first, [`Tactician: ${r.text}`]); assert.equal(r.known1, true);
  assert.equal(r.again, 1, 'once'); assert.equal(r.kesh, 1, 'nothing said of a custom she knows');
  assert.deepEqual(r.oru, [`Tactician: ${r.oruText}`]);
  assert.equal(r.unmarked, 0);
  assert.deepEqual(r.tick, { said: [`Tactician: ${r.text}`], encyclopedia: 0, slip: true }, 'in the same 0.2 s tick, before etiquette()');
});

rule('The Tactician says the hail key of the device in use, and the encyclopedia keeps the people\'s own text', () => {
  const r = f.play(() => {
    const k0 = keyName, say = () => KIT.said().filter(t => /^Tactician: /.test(t)), out = {};
    try {
      keyName = k => k === 'H' ? 'B' : k; // the gamepad's hail button
      S.reset(); S.ship('thalm', 900); S.ship('vashti', 1000); teachManners(); out.pad = say();
    } finally { keyName = k0; }
    S.reset(); S.ship('thalm', 900); teachManners(); out.keyboard = say();
    out.thalm = SP.thalm.etiqText; out.vashti = SP.vashti.etiqText;
    return out;
  });
  assert.ok(r.thalm.includes('[H]'), 'the encyclopedia\'s text names the keyboard key: ' + r.thalm);
  assert.deepEqual(r.pad, [`Tactician: ${r.thalm.replace('[H]', '[B]')}`, `Tactician: ${r.vashti}`], 'with the gamepad she says its button, and a custom with no key is as it was');
  assert.deepEqual(r.keyboard, [`Tactician: ${r.thalm}`]);
});

rule('A people\'s custom names the hail key in the same way wherever it is told: customText() gives it in words, with the key of the controls in her hands, and null for a people with none; and the Encyclopedia line a ship that lets it pass or asks says is told so', () => {
  const r = f.play(() => {
    const k0 = keyName, out = {}, said = () => KIT.said().filter(t => /^Encyclopedia: /.test(t));
    const learn = fac => { S.reset(); G.etiqKnown = {}; F.msgs = []; learnEtiquette(S.ship(fac, 900)); return said(); };
    try {
      out.keyboard = [customText('thalm'), learn('thalm')];
      keyName = k => k === 'H' ? 'B' : k; // the gamepad's hail button
      out.pad = [customText('thalm'), learn('thalm'), customText('vashti'), learn('vashti')];
    } finally { keyName = k0; }
    out.none = [customText('human'), customText('fauna'), typeof SP.thalm.etiqText];
    out.thalm = SP.thalm.etiqText; out.vashti = SP.vashti.etiqText;
    return out;
  });
  assert.ok(r.thalm.includes('[H]'), 'the catalogue\'s text names the keyboard key, and stays so');
  assert.deepEqual(r.keyboard, [r.thalm, [`Encyclopedia: ${r.thalm}`]]);
  assert.deepEqual(r.pad, [r.thalm.replace('[H]', '[B]'), [`Encyclopedia: ${r.thalm.replace('[H]', '[B]')}`], r.vashti, [`Encyclopedia: ${r.vashti}`]]);
  assert.deepEqual(r.none.slice(0, 2), [null, null], 'a people with no custom has no words');
});

rule('The autopilot, the computer\'s or a hired pilot\'s, has slowed her to 170 before she comes within 450 m of a peaceful Speed-shy ship, even one flying at her', () => {
  const r = f.play(() => {
    const V = SP.vashti.manners, DT = 1 / 60, fails = [], seen = [];
    for (const helm of ['computer', 'pilot']) for (const hull of ['skiff', 'kestrel', 'lancer', 'atlas']) for (const engine of [0, 5]) for (const [closing, navd, off] of [[0, 9000, 150], [250, 9000, 150], [0, 4300, 250], [0, 4800, 250]]) {
      S.reset(); KIT.hull(hull); G.p.lv.engine = engine;
      if (helm === 'pilot') G.p.crew.push(crewMember('Tamsin Okoro', 'human', 'pilot'));
      syncP(); P.energy = P.st.energyMax;
      // the ship 4,500 m ahead, a little off her course, still or flying at her; and a mark to steer for, 9,000 m ahead, or a stopping place short of the ship or just beyond it
      const e = S.ship('vashti', 4500, { y: P.y + off, vx: -closing, vy: 0, acc: 1e-9, wp: { x: P.x + 4500, y: P.y + 5000 } });
      F.nav = { type: 'waypoint', name: 'Beyond', fixed: { x: P.x + navd, y: P.y }, radius: 40 }; F.auto = true;
      let top = 0, over = 0, nearest = 1e9;
      for (let t = 0; t < 240 && F.auto && !e.hostP && !(e.offT > 0) && P.x < e.x + 600; t += DT) {
        e.vx = -closing; e.vy = 0;
        updateFlight(DT);
        const d = hyp(e.x - P.x, e.y - P.y), v = hyp(P.vx, P.vy); nearest = Math.min(nearest, d); top = Math.max(top, v);
        if (d < V.r) over = Math.max(over, v);
      }
      seen.push({ helm, hull, engine, closing, navd, nearest: Math.round(nearest), top: Math.round(top) });
      if (e.offT > 0 || e.hostP || over > V.speed + 0.5) fails.push(`${helm} ${hull} engine ${engine} ${closing ? 'flying at her' : 'lying still'}, mark ${navd} m ahead: offended ${e.offT > 0 || !!e.hostP}, ${Math.round(over)} m/s inside ${V.r} m (top ${Math.round(top)})`);
    }
    return { fails, ran: seen.length, closest: Math.min(...seen.map(x => x.nearest)), speed: V.speed, r: V.r };
  });
  assert.equal(r.ran, 64); assert.equal(r.speed, 170); assert.equal(r.r, 450);
  assert.ok(r.closest < r.r, 'every run came within the zone: ' + r.closest);
  assert.deepEqual(r.fails, [], 'no offence, and never over 170 inside 450 m');
});

rule('A ring stands where its rule bites: a slip that gives offence 1 m inside it gives none 1 m outside it, and the seconds a ship holds off after a warning or a hail do not lift its mark', () => {
  const r = f.play(() => {
    const out = {}, slip = (fac, set, off) => {
      S.reset(); const e = S.ship(fac, 900), r = S.mark(e).r; e.x = P.x + r + off; set(e);
      etiquette(); return [r, e.offT > 0];
    };
    const sets = { thalm: () => { }, quiet: () => { }, vashti: () => S.fly(200), kesh: () => { F.firedT = F.t; } };
    for (const fac of Object.keys(sets)) out[fac] = { inside: slip(fac, sets[fac], -1), outside: slip(fac, sets[fac], 1) };
    S.reset(); const q = S.ship('quiet', 900); q.offT = 8; out.holdsOff = S.has(q);
    // a slip that is a warning (her translator forgives it), not a quarrel: the ship holds off, and keeps its mark
    S.reset(); P.st.xlat = 1; const t = S.ship('quiet', 200); etiquette(); out.offended = t.offT > 0; out.afterOffence = S.has(t); out.warned = [!!t.warned, !!t.hostP];
    return out;
  });
  for (const fac of ['thalm', 'quiet', 'vashti', 'kesh']) {
    assert.equal(r[fac].inside[1], true, `${fac}: 1 m inside its ring gives offence`);
    assert.equal(r[fac].outside[1], false, `${fac}: 1 m outside it gives none`);
  }
  assert.equal(r.holdsOff, true, 'a ship holding off keeps its mark');
  assert.equal(r.offended, true, 'the slip gave offence'); assert.deepEqual(r.warned, [true, false], 'a warning, not a quarrel');
  assert.equal(r.afterOffence, true, 'and the seconds it holds off after the warning do not lift its mark');
});

test('The cheat code "spawn calm SPECIES" puts a calm trader of that people 650 m away, in no hurry, is named in the list of known codes, and with a name no people has is an unknown code', () => {
  const g = part('port');
  g.run('beginCareer(21)'); g.run('var Z = { F0: JSON.stringify(F), R0: Object.assign({}, R), G0: JSON.stringify(G) }');
  const r = g.play(() => {
    for (const k of Object.keys(F)) delete F[k];
    Object.assign(F, JSON.parse(Z.F0)); Object.assign(R, Z.R0); G = JSON.parse(Z.G0); rebuildLinks([]);
    Object.assign(PORT, { loc: null, tether: false, drones: false, notes: [], rumors: [] });
    const home = locById(G.p.lastDock); firstDay(home); PORT.loc = home; PORT.castOff();
    runCheat('hud tactical'); runCheat('crew tactician');
    // each of the ten peoples with a custom, by the name its encyclopedia page gives (two or three words), spawned calm
    const spawned = [];
    for (const sp of MAJOR) {
      if (!SP[sp].manners) continue;
      const before = F.ents.length, reply = runCheat('spawn calm ' + SP[sp].name.toLowerCase()), e = F.ents[F.ents.length - 1];
      spawned.push({ sp, people: peopleAdj(sp), ok: reply.ok, text: reply.text, added: F.ents.length - before, fac: e && e.fac, role: e && e.role, name: e && e.name,
        d: e && Math.hypot(e.x - P.x, e.y - P.y), vmax: e && e.vmax, hostile: !!e && (hostileTo(e, P) || !!e.hostP), e });
    }
    let ran = null; // then 10 seconds of flight with all of them about
    try { for (let i = 0; i < 600; i++) updateFlight(1 / 60); ran = 'ok'; } catch (err) { ran = err.message; }
    for (const x of spawned) { x.marked = tacMarks().some(m => m.e === x.e); x.e = undefined; }
    const bad = runCheat('spawn calm raider'), any = runCheat('no such code'), noName = runCheat('spawn calm the');
    // a people whose civilisation counts her an enemy: nothing is put down, and the reply says so, and raising her standing mends it
    const out = { enemy: [] };
    for (const sp of MAJOR) {
      if (!SP[sp].manners) continue;
      const civ = civOf(sp), was = G.rep[civ.id]; G.rep[civ.id] = -50;
      const n = F.ents.length, reply = runCheat('spawn calm ' + SP[sp].name.toLowerCase());
      const row = { sp, ok: reply.ok, text: reply.text, added: F.ents.length - n, empire: civ.kind === 'empire', want: `The ${civ.name.replace(/^The /, '')} count you an enemy, so no ship of theirs is calm. Raise your standing with them first.` };
      if (reply.ok) { out.enemy.push(row); continue; }
      if (row.empire) { // a civilisation the "standing" cheat can name
        const fix = runCheat(`standing ${civ.name.toLowerCase()} 0`), again = runCheat('spawn calm ' + SP[sp].name.toLowerCase());
        Object.assign(row, { fix: fix.ok, again: again.ok, hostileAfter: hostileTo(F.ents[F.ents.length - 1], P) });
      }
      out.enemy.push(row); G.rep[civ.id] = was;
    }
    const known = any.text, entry = CHEATS.spawn[0];
    return Object.assign(out, { spawned, ran, badOk: bad.ok, badText: bad.text.slice(0, 20), noNameOk: noName.ok, known, entry });
  });
  assert.equal(r.spawned.length, 10, 'ten peoples keep a custom');
  assert.equal(r.ran, 'ok', 'ten seconds of flight with every calm trader spawned');
  for (const x of r.spawned) {
    assert.equal(x.ok, true, `${x.sp}: ${x.text}`); assert.equal(x.added, 1, x.sp);
    assert.deepEqual([x.fac, x.role], [x.sp, 'trader'], x.sp);
    close(x.d, 650, x.sp + ': how far'); assert.equal(x.hostile, false, x.sp + ' is calm');
    assert.equal(x.vmax, 30, x.sp + ': in no hurry, a top speed of 30 m/s');
    assert.equal(x.text, `${x.name} (${x.people}), a calm trader in no hurry, is 650 m away.`, x.sp);
    assert.equal(x.marked, true, x.sp + ': after 10 seconds the Tactician still marks it');
  }
  assert.ok(r.known.includes('spawn calm SPECIES'), 'the list of known codes names it: ' + r.known);
  assert.ok(r.entry.includes('spawn calm SPECIES'));
  assert.equal(r.badOk, false); assert.equal(r.badText, 'Unknown cheat code "'); assert.equal(r.noNameOk, false);
  assert.equal(r.enemy.length, 10);
  for (const x of r.enemy) {
    assert.equal(x.ok, false, `${x.sp}: nothing is put down for an enemy`); assert.equal(x.added, 0, x.sp);
    assert.equal(x.text, x.want, x.sp); assert.ok(!/^The The /.test(x.text), x.sp + ': no doubled The');
  }
  const named = r.enemy.filter(x => x.empire);
  assert.ok(named.length >= 1, 'a people with a civilisation of its own that "standing" names');
  for (const x of named) {
    assert.deepEqual([x.fix, x.again, x.hostileAfter], [true, true, false], `${x.sp}: raising her standing mends it`);
  }
});

rule('Only the 3 rings whose edges are nearest the captain\'s ship carry words, and of two whose words would overlap only the nearer; "Do not scan" is always shown', () => {
  const r = f.play(() => {
    S.reset();
    const q = [500, 600, 700, 1200].map(d => S.ship('quiet', d)), k = S.ship('kesh', 850), o = S.ship('oru', 2000);
    const words = e => S.mark(e).words;
    return { quiet: q.map(words), kesh: words(k), oru: words(o), edge: S.mark(k).edge, keshR: SP.kesh.manners.r };
  });
  assert.deepEqual(r.quiet.map(w => w !== null), [true, true, false, false], 'the 3 nearest rings: the Kesh, and the Quiet at 500 and 600 m');
  assert.match(r.kesh, /^Hold fire \d+ m$/); assert.equal(r.edge, 850 - r.keshR, 'the Kesh ring is 50 m from her');
  assert.equal(r.oru, 'Do not scan');
  assert.match(r.quiet[0], /^No-go \d+ m$/);
});
