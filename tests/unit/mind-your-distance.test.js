'use strict';
// Mind your distance, the rules of tests/stories/mind-your-distance.feature that live in js/flight (and
// the cheat code, in js/port): which ships the Tactician marks, how each kind is marked, when a mark
// turns red, what it says on its ring and on her line, and where a ring stands against the rule of
// offence. Each test is titled with its rule as the story states it, and plays it with no page: the
// folders up to js/flight, as tests/unit/rules-combat.test.js does. The rules about where things
// stand on the screen are in gui-mind-your-distance.test.js.
// A ship that asks, or lets closeness pass, is not decided by this story (mannersOf says so today:
// always 'offence'), so rules 17 to 19 stand in for mannersOf with S.stub(ship, { now, left }).
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');
const { flight, rule: ruleIn, close } = require('../rules');
const f = flight(), rule = ruleIn(f);

f.run(`var S = {
  // a fresh start, the Tactical HUD on and a Tactician aboard, and mannersOf as the game has it
  reset() {
    S.unstub(); KIT.fresh();
    G.p.huds = ['tactical']; G.p.hudOff = {}; G.p.crew.push({ name: 'Tess', sp: 'human', role: 'tactician' });
  },
  // a calm ship of a people, d metres east of the captain
  ship(fac, d, over = {}) { return KIT.ship(Object.assign({ fac, hostP: false, role: 'trader', name: 'Ship ' + fac, x: P.x + d, y: P.y }, over)); },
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
  assert.deepEqual(r.thalm, ['hail', 380, 'No-go 380 m · hail first (H)']);
  assert.deepEqual(r.kiriit, ['hail', 380, 'No-go 380 m · hail first (H)']);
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

rule('A Hail-first mark names the hail key, as the gamepad or the keyboard has it, and before it the target key when a hail would not reach that ship now', () => {
  const r = f.play(() => {
    const out = {}, k0 = keyName, key = e => S.mark(e).words.replace(/^.*hail first /, '');
    try {
      S.reset(); const t = S.ship('thalm', 900); out.alone = key(t);
      const h = S.ship('human', 600); out.other = key(t);
      F.target = t; out.targeted = key(t); F.target = null;
      keyName = k => k === 'H' ? 'B' : k; out.padOther = key(t); F.target = t; out.pad = key(t);
    } finally { keyName = k0; }
    return out;
  });
  assert.deepEqual(r, { alone: '(H)', other: '(Tab, then H)', targeted: '(H)', padOther: '(Tab, then B)', pad: '(B)' });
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
    out.asks = one('quiet', 900, e => S.stub(e, { now: 'asks', left: 7 }));
    return out;
  });
  assert.deepEqual(r.calm.slice(0, 3).map(x => x == null), [false, false, true], 'a calm mark has words and no line');
  assert.deepEqual(r.turnAway, ['red', null, 'Turn away: Quiet no-go', 'Quiet']);
  assert.deepEqual(r.leave, ['red', null, 'Leave: Quiet no-go', 'Quiet']);
  assert.deepEqual(r.hail, ['red', null, 'Hail first: Thalm (H)', 'Thalm']);
  assert.deepEqual(r.hailTab, ['red', null, 'Hail first: Thalm (Tab, then H)', 'Thalm']);
  assert.deepEqual(r.slowDown, ['red', null, `Slow down: Vashti, under ${r.vspeed}`, 'Vashti']);
  assert.deepEqual(r.slowInside, ['calm', null, `Vashti slow zone: 165 / ${r.vspeed}`, 'Vashti']);
  assert.deepEqual(r.holdFire, ['calm', null, 'Hold fire: Kesh', 'Kesh']);
  assert.equal(r.asks[1], null); assert.ok(r.asks[2], 'an asking mark reads on the line');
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

rule('A ship that is asking shows the whole seconds she has left, "Hail or leave: Thalm, 7 s (H)", or "Leave: Quiet, 7 s" where a hail settles nothing, and its ring is red', () => {
  const r = f.play(() => {
    const out = {};
    for (const [fac, left] of [['thalm', 6.2], ['thalm', 7], ['quiet', 6.2], ['quiet', 0.4]]) {
      S.reset(); const e = S.ship(fac, 900); S.stub(e, { now: 'asks', left });
      const m = S.mark(e); out[fac + left] = [m.state, m.asks, m.left, m.words, m.line];
    }
    return out;
  });
  assert.deepEqual(r['thalm6.2'], ['red', true, 7, null, 'Hail or leave: Thalm, 7 s (H)']);
  assert.deepEqual(r.thalm7, ['red', true, 7, null, 'Hail or leave: Thalm, 7 s (H)']);
  assert.deepEqual(r['quiet6.2'], ['red', true, 7, null, 'Leave: Quiet, 7 s']);
  assert.deepEqual(r['quiet0.4'], ['red', true, 1, null, 'Leave: Quiet, 1 s']);
});

rule('A ship that lets closeness pass keeps its ring 1 px thin with the words "lets you pass", and never turns red', () => {
  const r = f.play(() => {
    const R = SP.quiet.manners.r, out = {};
    const one = (d, v) => { S.reset(); const e = S.ship('quiet', d); S.stub(e, { now: 'passes', left: 30 }); S.fly(v); const m = S.mark(e); return [m.state, m.words, m.line, m.asks]; };
    out.calm = one(900, 0);
    // a place gives the pass (left null): it lasts as long as she stays, never a countdown
    const place = (d, v) => { S.reset(); const e = S.ship('quiet', d); S.stub(e, { now: 'passes', left: null }); S.fly(v); const m = S.mark(e); return [m.state, m.words, m.line, m.left]; };
    out.placeCalm = place(900, 0); out.placeClosing = place(R + 580, 250); out.placeInside = place(R - 50, 0);
    out.closing = one(R + 580, 250); out.inside = one(R - 50, 0);
    out.R = R;
    return out;
  });
  assert.deepEqual(r.calm, ['passes', `No-go ${r.R} m · lets you pass`, null, false]);
  assert.deepEqual(r.closing.slice(0, 1), ['passes'], 'closing fast on it is no warning');
  assert.deepEqual(r.inside, ['passes', null, 'Quiet no-go: lets you pass', false]);
  assert.deepEqual(r.placeCalm, ['passes', `No-go ${r.R} m · lets you pass`, null, null]);
  assert.equal(r.placeClosing[0], 'passes'); assert.equal(r.placeClosing[3], null);
  assert.deepEqual(r.placeInside, ['passes', null, 'Quiet no-go: lets you pass', null]);
});

rule('A pass with 10 seconds or less to run counts them, "No-go 320 m in 5 s", and with 3 seconds or less to run the ship is marked as if the pass were over', () => {
  const r = f.play(() => {
    const R = SP.quiet.manners.r, out = { R };
    const one = (d, left, v = 0) => { S.reset(); const e = S.ship('quiet', d); S.stub(e, { now: 'passes', left }); S.fly(v); const m = S.mark(e); return [m.state, m.words, m.line]; };
    out.ten = one(900, 10); out.five = one(900, 5); out.eleven = one(900, 11);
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

rule('A ring stands where its rule bites: a slip that gives offence 1 m inside it gives none 1 m outside it, and the seconds a ship holds off after a warning or a hail do not lift its mark', () => {
  const r = f.play(() => {
    const out = {}, slip = (fac, set, off) => {
      S.reset(); const e = S.ship(fac, 900), r = S.mark(e).r; e.x = P.x + r + off; set(e);
      etiquette(); return [r, e.offT > 0];
    };
    const sets = { thalm: () => { }, quiet: () => { }, vashti: () => S.fly(200), kesh: () => { F.firedT = F.t; } };
    for (const fac of Object.keys(sets)) out[fac] = { inside: slip(fac, sets[fac], -1), outside: slip(fac, sets[fac], 1) };
    S.reset(); const q = S.ship('quiet', 900); q.offT = 8; out.holdsOff = S.has(q);
    S.reset(); const t = S.ship('quiet', 200); etiquette(); out.offended = t.offT > 0; out.afterOffence = S.has(t) || !!t.hostP;
    return out;
  });
  for (const fac of ['thalm', 'quiet', 'vashti', 'kesh']) {
    assert.equal(r[fac].inside[1], true, `${fac}: 1 m inside its ring gives offence`);
    assert.equal(r[fac].outside[1], false, `${fac}: 1 m outside it gives none`);
  }
  assert.equal(r.holdsOff, true, 'a ship holding off keeps its mark');
});

test('The cheat code "spawn calm SPECIES" puts a calm trader of that people 650 m away, is named in the list of known codes, and with a name no people has is an unknown code', () => {
  const g = part('port');
  g.run('beginCareer(21)'); g.run('var Z = { F0: JSON.stringify(F), R0: Object.assign({}, R), G0: JSON.stringify(G) }');
  const r = g.play(() => {
    for (const k of Object.keys(F)) delete F[k];
    Object.assign(F, JSON.parse(Z.F0)); Object.assign(R, Z.R0); G = JSON.parse(Z.G0); rebuildLinks([]);
    Object.assign(PORT, { loc: null, tether: false, drones: false, notes: [], rumors: [] });
    const home = locById(G.p.lastDock); firstDay(home); PORT.loc = home; PORT.castOff();
    runCheat('hud tactical'); runCheat('crew tactician');
    let ran = null; // each of the ten peoples with a custom, spawned calm, then 10 seconds of flight
    for (const sp of MAJOR) { if (!SP[sp].manners) continue; runCheat('spawn calm ' + SP[sp].name.toLowerCase()); }
    try { for (let i = 0; i < 600; i++) updateFlight(1 / 60); ran = 'ok'; } catch (err) { ran = err.message; }
    const before = F.ents.length, reply = runCheat('spawn calm thalm'), e = F.ents[F.ents.length - 1];
    const bad = runCheat('spawn calm raider'), any = runCheat('no such code');
    return { ok: reply.ok, added: F.ents.length - before, fac: e.fac, role: e.role, d: Math.hypot(e.x - P.x, e.y - P.y), hostile: hostileTo(e, P) || !!e.hostP,
      marked: tacMarks().some(m => m.e === e), ran, badOk: bad.ok, badText: bad.text.slice(0, 20), known: any.text, entry: CHEATS.spawn[0] };
  });
  assert.equal(r.ran, 'ok', 'ten seconds of flight with every calm trader spawned'); assert.equal(r.ok, true); assert.equal(r.added, 1);
  assert.deepEqual([r.fac, r.role], ['thalm', 'trader']);
  close(r.d, 650, 'how far'); assert.equal(r.hostile, false); assert.equal(r.marked, true, 'and the Tactician marks it');
  assert.ok(r.known.includes('spawn calm SPECIES'), 'the list of known codes names it: ' + r.known);
  assert.ok(r.entry.includes('spawn calm SPECIES'));
  assert.equal(r.badOk, false); assert.equal(r.badText, 'Unknown cheat code "');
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
