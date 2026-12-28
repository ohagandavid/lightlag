'use strict';
// Cryobeds and hibernation, one test for each rule of tests/stories/cryobeds-and-hibernation.feature
// (rules 1 to 17 and 22), titled with the rule's own sentence. Each loads only part('port'), with no page.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

// A new career (a Human captain in a Skiff, 1 deckhand, 12 crates of food, 3,000 cr, morale 70),
// the one-way gate of its system as `gate`, and `p` the captain's ship. `code` returns the result.
function voyage(code) {
  return part('port').run(`(() => {
    firstDay(newGame(424242));
    const START = JSON.stringify(G);
    let p = G.p, gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1);
    // back to the start, to cross again from the same gate
    const restart = () => { applySave(JSON.parse(START)); p = G.p; gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1); F.lastTransit = null; F.transit = null; };
    // beds for those crossing: cryo modules, deckhands (of the people given), officers [people, role], and passenger parties
    const scene = ({ cryo = 0, hands = [], crew = [], pax = [], sp = 'human', food = 12, morale = 70, credits = 50000 }) => {
      p.sp = sp; p.cryo = cryo; p.hands = hands.length; p.handSpecies = hands.slice();
      p.crew = crew.map(([s, role], i) => crewMember('Officer ' + i, s, role));
      G.jobs = pax.map(([n, s]) => ({ pax: n, sp: s, deadline: 1000 }));
      p.cargo = food ? { food } : {}; p.morale = morale; p.credits = credits;
    };
    // a whole crossing from the start with the ship as given: the summary of it
    const cross = extra => { restart(); scene(extra); jump(gate); finishTransit(); return F.lastTransit; };
    ${code}
  })()`);
}

// The people the beds hold and the 9 they do not, in the order of the roster.
const BLOCKED = ['ossrek', 'oru', 'thalm', 'quiet', 'gorrum', 'sulaan', 'tasseth', 'nereth', 'baruun'];
const COLD = ['vashti', 'ilsaru', 'lhum', 'ulvaar'];

test('A Cryobed Module costs 1,500 cr and sells back for 750 cr, holds 5 beds, takes no bay, and adds no berth', () => {
  const r = voyage(`scene({ credits: 10000 });
    const bays = freeBays(), berths = pstats().berths, mods = p.mods.length;
    const out = { room: [ROOM.cryo.base, ROOM.cryo.beds] };
    out.bought = PORT.addCryo(); out.paid = 10000 - p.credits; out.count = p.cryo; out.beds = sleepPlan(true).capacity;
    out.same = [freeBays() === bays, pstats().berths === berths, p.mods.length === mods, HULL[p.hull].bays - bays];
    out.sold = PORT.removeCryo(); out.back = p.credits - (10000 - out.paid); out.left = p.cryo;
    return out;`);
  assert.deepEqual(r.room, [1500, 5]);
  assert.equal(r.bought, true);
  assert.equal(r.paid, 1500);
  assert.equal(r.count, 1);
  assert.equal(r.beds, 5, 'one module holds 5 beds');
  assert.deepEqual(r.same, [true, true, true, 0], 'no bay taken, no berth added, no facility fitted');
  assert.equal(r.sold, true);
  assert.equal(r.back, 750);
  assert.equal(r.left, 0);
});

test('The first 5 Cryobed Modules take no cargo space and each one after takes 5 units of the hold, so a ship fits 5 and 1 more for every 5 units her cargo and freight leave free', () => {
  const r = voyage(`const out = {};
    const holds = n => { p.cryo = n; return pstats().cargo; };
    out.holds = [0, 5, 6, 7, 9].map(holds);
    // a Skiff's hold is 20: with 12 crates aboard she fits 6, and her hold is then 15
    scene({ cryo: 5 }); out.sixth = [PORT.addCryo(), p.cryo, pstats().cargo, PORT.addCryo(), p.cryo];
    // what freight leaves free counts as the cargo does
    const limits = [];
    for (const [food, freight] of [[0, 0], [12, 0], [12, 3], [12, 4], [10, 10], [20, 0], [21, 0]]) {
      scene({}); p.cargo = food ? { food } : {}; G.jobs = freight ? [{ type: 'deliver', qty: freight }] : [];
      limits.push([food, freight, cryoLimit()]);
    }
    out.limits = limits;
    // the beds take the hold when the hold is bare
    scene({ food: 0, credits: 100000 }); let n = 0; while (PORT.addCryo()) n++;
    out.bare = [n, p.cryo, pstats().cargo];
    return out;`);
  assert.deepEqual(r.holds, [20, 20, 15, 10, 0], 'the 5th costs nothing; each after costs 5');
  assert.deepEqual(r.sixth, [true, 6, 15, false, 6], 'with 12 crates a Skiff fits 6, and not a 7th');
  assert.deepEqual(r.limits, [[0, 0, 9], [12, 0, 6], [12, 3, 6], [12, 4, 5], [10, 10, 5], [20, 0, 5], [21, 0, 4]],
    '5 and 1 more for every 5 units free (cargo 12 with freight 3 leaves 5; with 4 it leaves 4)');
  assert.deepEqual(r.bare, [9, 9, 0], 'a bare Skiff fits 9, and then has no hold left');
});

test('Removing a cargo pod pays 450 cr for the pod and 750 cr for each Cryobed Module that no longer fits, sells no other module, and is refused while the cargo and freight aboard would not fit the smaller hold', () => {
  const r = voyage(`const out = {};
    // 8 modules in a hold of 30 with 12 crates (hold 15): without the pod 6 fit, so 2 are sold with it
    scene({ cryo: 8, credits: 50000 }); p.pods = 1;
    out.two = [PORT.removePod(), p.pods, p.cryo, p.credits - 50000, pstats().cargo, p.cargo.food];
    // none to sell: the pod alone pays 450, and the 6 modules stay
    scene({ cryo: 6, credits: 50000 }); p.pods = 1;
    out.none = [PORT.removePod(), p.pods, p.cryo, p.credits - 50000];
    // one module more than fits: 450 and 750
    scene({ cryo: 7, credits: 50000 }); p.pods = 1;
    out.one = [PORT.removePod(), p.cryo, p.credits - 50000];
    // cargo and freight: 20 units fit the smaller hold exactly, 21 do not
    scene({ cryo: 0, credits: 50000 }); p.pods = 1; p.cargo = { food: 12 }; G.jobs = [{ type: 'deliver', qty: 8 }];
    out.exact = [PORT.removePod(), p.pods, p.credits - 50000];
    scene({ cryo: 2, credits: 50000 }); p.pods = 1; p.cargo = { food: 12 }; G.jobs = [{ type: 'deliver', qty: 9 }];
    out.freight = [PORT.removePod(), p.pods, p.cryo, p.credits];
    scene({ cryo: 0, credits: 50000 }); p.pods = 1; p.cargo = { food: 21 };
    out.cargo = [PORT.removePod(), p.pods, p.credits];
    return out;`);
  assert.deepEqual(r.two, [true, 0, 6, 1950, 15, 12], '450 for the pod and 2 x 750; the cargo stays');
  assert.deepEqual(r.none, [true, 0, 6, 450], 'no other module is sold');
  assert.deepEqual(r.one, [true, 6, 1200]);
  assert.deepEqual(r.exact, [true, 0, 450], 'cargo and freight that just fit the smaller hold');
  assert.deepEqual(r.freight, [false, 1, 2, 50000], '21 units of cargo and freight will not fit: the pod and the modules stay');
  assert.deepEqual(r.cargo, [false, 1, 50000], 'nothing is ever put off the ship to make room');
});

test('A new hull has 0 Cryobed Modules, and the yard allows 750 cr in trade for each one on the old hull', () => {
  const buy = cryo => voyage(`scene({ cryo: ${cryo}, credits: 100000 }); const t = tradeIn(); PORT.buyShip('pelican');
    return [100000 - p.credits, t, p.hull, p.cryo, sleepPlan(true).capacity, HULL.pelican.price, HULL.skiff.price];`);
  const four = buy(4), none = buy(0);
  assert.deepEqual(none.slice(2, 5), ['pelican', 0, 0]);
  assert.deepEqual(four.slice(2, 5), ['pelican', 0, 0], 'a new hull comes with no modules');
  assert.equal(none[1], Math.round(9000 * 0.6), 'the Skiff alone, at 60%');
  assert.equal(four[1] - none[1], 4 * 750, 'the yard allows 750 cr for each module');
  assert.equal(none[0] - four[0], 3000, 'and the 4 modules take 3,000 off what the Pelican costs');
  assert.equal(four[0], 30000 - 5400 - 3000);
});

test('On a crossing the beds go to deckhands first, then to officers from the lowest wage up, then to the captain, and then to passengers, 1 bed each until the beds run out', () => {
  const r = voyage(`const out = {}, plan = () => { const s = sleepPlan(true); return [s.crew, s.captain, s.occupied, s.awake]; };
    // wages: gunner 14, pilot 15, engineer 16, xenolinguist 18. 2 deckhands and 3 of the 4 officers fill 5 beds
    scene({ cryo: 1, hands: ['human', 'human'], crew: [['human', 'engineer'], ['human', 'gunner'], ['human', 'pilot'], ['human', 'linguist']], pax: [[3, 'human']] });
    out.officers = plan();
    // the beds run out among the deckhands: no officer, captain or passenger has one
    scene({ cryo: 1, hands: ['human', 'human', 'human', 'human', 'human'], crew: [['human', 'gunner']], pax: [[2, 'human']] });
    out.hands = plan();
    // 1 deckhand and 3 officers leave 1 bed, which is the captain's and not a passenger's
    scene({ cryo: 1, hands: ['human'], crew: [['human', 'engineer'], ['human', 'gunner'], ['human', 'pilot']], pax: [[2, 'human']] });
    out.captain = plan();
    // 2 officers and the captain leave 2 beds for a party of 4: the rest of the party stays awake
    scene({ cryo: 1, hands: [], crew: [['human', 'gunner'], ['human', 'pilot']], pax: [[4, 'human']] });
    out.passengers = plan();
    // 2 modules: 3 deckhands, 3 officers, the captain, and then 3 of the 6 passengers
    scene({ cryo: 2, hands: ['human', 'human', 'human'], crew: [['human', 'engineer'], ['human', 'gunner'], ['human', 'pilot']], pax: [[6, 'human']] });
    out.ten = plan();
    return out;`);
  assert.deepEqual(r.officers, [['Cryobed', 'Cryobed', 'Cryobed', 'Awake'], false, 5, 4], 'the 2 deckhands, then the gunner, the pilot, and the engineer; not the linguist, the captain, or the party');
  assert.deepEqual(r.hands, [['Awake'], false, 5, 3], '5 deckhands take the 5 beds');
  assert.deepEqual(r.captain, [['Cryobed', 'Cryobed', 'Cryobed'], true, 5, 2], 'the captain before the passengers');
  assert.deepEqual(r.passengers, [['Cryobed', 'Cryobed'], true, 5, 2], 'a party is given the beds that are left, 1 each');
  assert.deepEqual(r.ten, [['Cryobed', 'Cryobed', 'Cryobed'], true, 10, 3], 'every deckhand, officer, and the captain, then 3 of the 6 passengers');
});

test('No cryobed holds a people taller than 2.5 m or heavier than 1,000 kg, the Ossrek, or a Heat-drinker: those 9 peoples are passed over, stay awake, and eat', () => {
  const r = voyage(`const out = { passed: [], held: [], size: [], eat: [] };
    for (const k of MAJOR) {
      // a Human captain takes the first bed; the party of 1 of this people is given the second, or passed over
      scene({ cryo: 1, pax: [[1, k]] });
      const s = sleepPlan(true), want = SP[k].height > 2.5 || SP[k].mass > 1000 || SP[k].traits.includes('heatdrinkers') || k === 'ossrek';
      (s.awake === 1 && s.occupied === 1 && !s.hibernating ? out.passed : out.held).push(k);
      out.size.push([k, want === (s.awake === 1 && s.occupied === 1 && !s.hibernating) || SP[k].hibernates]);
      if (want) out.eat.push([k, s.rations]);
      // the same people as the captain
      scene({ cryo: 1, sp: k }); if (want && sleepPlan(true).captain) out.passed.push('captain ' + k);
    }
    out.vashti = [SP.vashti.height, SP.vashti.mass, SP.thalm.height, SP.ossrek.mass];
    return out;`);
  assert.deepEqual(r.passed, BLOCKED, 'the 9, in the roster\'s order, and no captain of them has a bed');
  assert.equal(r.passed.length, 9);
  assert.equal(r.held.length, 17, 'the other 17 of the 26 are held or hibernate');
  assert.deepEqual(r.eat.map(e => e[1]), Array(9).fill(1), 'each stays awake and eats: a crate for the party of 1');
  assert.ok(r.size.every(([k, ok]) => ok), 'taller than 2.5 m, heavier than 1,000 kg, the Ossrek, and the Heat-drinkers, and no other');
  assert.deepEqual(r.vashti.slice(0, 2), [2.4, 900], 'the Vashti are large but within the limits');
});

test('The Burrin and the Tirrim hibernate through a crossing: they take no bed, eat nothing, and wake with no change to morale', () => {
  const r = voyage(`const out = {};
    for (const sp of ['burrin', 'tirrim']) for (const cryo of [0, 1]) {
      restart(); scene({ sp, cryo, hands: [sp], food: 0, morale: 70, credits: 2000 });
      const plan = sleepPlan(true);
      jump(gate); const warned = F.msgs.some(m => String(m.text).includes('rations')); finishTransit();
      const t = F.lastTransit;
      out[sp + cryo] = [plan.hibernating, plan.occupied, plan.awake, plan.rations, t.eaten, t.morale, t.morale0, p.morale, t.sleep.hibernating, t.sleep.occupied, warned];
    }
    return out;`);
  for (const sp of ['burrin', 'tirrim']) for (const cryo of [0, 1])
    assert.deepEqual(r[sp + cryo], [2, 0, 0, 0, 0, 70, 70, 70, 2, 0, false], `${sp} with ${cryo} modules: the captain and the deckhand hibernate in no bed, eat nothing, and arrive as they left`);
});

test('On a crossing a day\'s food is one crate for every 4 of the crew and passengers awake, or part of 4, and the captain is not counted', () => {
  const r = voyage(`const out = {};
    const rations = (pax, extra = {}) => { scene({ pax: pax ? [[pax, 'human']] : [], ...extra }); return sleepPlan(true).rations; };
    out.pax = [0, 1, 4, 5, 8, 9, 12, 13].map(n => [n, rations(n, { food: 0 })]);
    // officers and deckhands are counted as passengers are: 2 deckhands and 2 officers are 4, and the 5th makes 2 crates
    out.crew = [rations(0, { hands: ['human', 'human'], crew: [['human', 'gunner'], ['human', 'pilot']] }), rations(1, { hands: ['human', 'human'], crew: [['human', 'gunner'], ['human', 'pilot']] })];
    // those asleep are not counted: 3 deckhands and the captain and a passenger take the 5 beds, and 5 of the 9 are left awake
    out.asleep = [rations(6, { cryo: 1, hands: ['human', 'human', 'human'] }), sleepPlan(true).awake, rations(6, { hands: ['human', 'human', 'human'] })];
    // what the galley eats is what it takes out of the hold on a crossing
    scene({ pax: [[5, 'human']], food: 10 }); dailyTick(true); out.ate = p.cargo.food;
    scene({ pax: [[5, 'human']], food: 10, cryo: 1 }); dailyTick(true); out.ateAsleep = p.cargo.food;
    return out;`);
  assert.deepEqual(r.pax, [[0, 0], [1, 1], [4, 1], [5, 2], [8, 2], [9, 3], [12, 3], [13, 4]], 'the captain alone eats nothing from the ration; 4 are 1 crate, and 5 are 2');
  assert.deepEqual(r.crew, [1, 2]);
  assert.deepEqual(r.asleep, [2, 5, 3], '5 awake need 2 crates, and 9 awake would need 3');
  assert.equal(r.ate, 8, '5 awake eat 2 crates');
  assert.equal(r.ateAsleep, 9, 'the captain and 4 of the 5 sleep, and 1 awake eats 1 crate');
});

test('With a Galley a crate feeds 8 of those awake on a crossing, 12 with a deckhand aboard, and 16 with a cook aboard, whether that deckhand or cook sleeps or not', () => {
  const r = voyage(`const out = {};
    const galley = (extra, cooks) => { scene(extra); if (!p.mods.includes('galley')) p.mods.push('galley'); return [messKind(), sleepPlan(true).awake, foodPerDay(true), sleepPlan(true).rations]; };
    const noGalley = extra => { scene(extra); p.mods = p.mods.filter(m => m !== 'galley'); return [messKind(), sleepPlan(true).awake, foodPerDay(true)]; };
    // the Galley alone: a crate feeds 8 awake
    out.alone = [galley({ pax: [[17, 'human']] }), galley({ cryo: 1, pax: [[17, 'human']] })];
    // a deckhand aboard: 12, awake or asleep
    out.hand = [galley({ hands: ['human'], pax: [[13, 'human']] }), galley({ cryo: 1, hands: ['human'], pax: [[13, 'human']] })];
    // a cook aboard: 16, awake or asleep, whether or not there is a deckhand as well
    out.cook = [galley({ crew: [['human', 'cook']], pax: [[16, 'human']] }), galley({ cryo: 1, crew: [['human', 'cook']], pax: [[16, 'human']] }),
      galley({ cryo: 1, hands: ['human'], crew: [['human', 'cook']], pax: [[16, 'human']] })];
    // with no Galley neither a deckhand nor a cook cooks, and a crate feeds 4
    out.none = [noGalley({ cryo: 1, hands: ['human'], crew: [['human', 'cook']], pax: [[13, 'human']] }), noGalley({ pax: [[17, 'human']] })];
    return out;`);
  assert.deepEqual(r.alone, [['galley', 17, 3, 3], ['galley', 13, 2, 2]], '17 awake at 8 are 3 crates; with the captain and 4 passengers asleep, 13 at 8 are 2');
  assert.deepEqual(r.hand, [['hand', 14, 2, 2], ['hand', 10, 1, 1]], '14 awake at 12 are 2 crates; the deckhand asleep, 10 at 12 are 1 (not 2, as at 8)');
  assert.deepEqual(r.cook, [['cook', 17, 2, 2], ['cook', 13, 1, 1], ['cook', 14, 1, 1]], 'the cook asleep still cooks: 13 at 16 are 1 (not 2, as at 12 or 8)');
  assert.deepEqual(r.none, [['none', 11, 3], ['none', 17, 5]], 'no Galley, no meal made: a crate feeds 4');
});

test('The ration warning on entering a gate counts only the food those awake will eat', () => {
  const r = voyage(`const out = {}, days = linkBetween(G.sys, gate.links[0]).days;
    const warned = (food, extra) => { restart(); scene({ food, ...extra }); jump(gate);
      const m = F.msgs.find(m => String(m.text).includes('rations')); return m ? String(m.text) : null; };
    out.days = days;
    // 5 awake eat 2 crates a day
    const awake = { pax: [[5, 'human']] };
    out.fed = warned(2 * days, awake);
    out.short = warned(2 * days - 1, awake);
    // everyone asleep or hibernating: nothing to eat, and no warning with an empty hold
    out.asleep = warned(0, { cryo: 1, pax: [[3, 'human']], hands: ['human'] });
    out.hibernate = warned(0, { sp: 'burrin', hands: ['burrin'] });
    // 8 passengers: 8 awake eat 2 crates a day, and with a bed each for the captain and 4 of them, 4 awake eat 1
    out.noBeds = warned(days, { pax: [[8, 'human']] });
    out.beds = [warned(days, { cryo: 1, pax: [[8, 'human']] }), warned(days - 1, { cryo: 1, pax: [[8, 'human']] })];
    return out;`);
  assert.equal(r.fed, null, '2 crates a day for the crossing, held: no warning');
  assert.match(r.short, new RegExp(`the crossing takes ${r.days} days and the galley holds ${2 * r.days - 1} of the ${2 * r.days} rations`));
  assert.equal(r.asleep, null);
  assert.equal(r.hibernate, null);
  assert.match(r.noBeds, new RegExp(`holds ${r.days} of the ${2 * r.days} rations`), 'awake, the 8 would need 2 a day');
  assert.equal(r.beds[0], null, 'with the beds, 1 a day is enough');
  assert.match(r.beds[1], new RegExp(`holds ${r.days - 1} of the ${r.days} rations`));
});

test('Wages are paid in full for every day of a crossing, to those asleep as to those awake', () => {
  const r = voyage(`const out = {}, days = linkBetween(G.sys, gate.links[0]).days;
    const crossing = cryo => { const t = cross({ cryo, credits: 5000, food: 100, hands: ['human', 'human'], crew: [['human', 'gunner'], ['human', 'engineer']] }); return [t.paid, 5000 - p.credits, t.sleep.occupied]; };
    out.days = days; out.awake = crossing(0); out.asleep = crossing(1);
    return out;`);
  const wages = 2 * 5 + 14 + 16;
  assert.deepEqual(r.awake, [r.days * wages, r.days * wages, 0], 'those awake draw 40 cr a day');
  assert.deepEqual(r.asleep, [r.days * wages, r.days * wages, 5], 'those in cryobeds draw the same, for every day');
});

test('While every deckhand, officer, and passenger sleeps, a crossing leaves morale where it was until the ship arrives', () => {
  const r = voyage(`const out = {};
    // the captain (an Oru) has no bed; her 2 deckhands, an officer, and a passenger all sleep
    scene({ sp: 'oru', cryo: 1, hands: ['human', 'human'], crew: [['human', 'gunner']], pax: [[1, 'human']], morale: 50 });
    out.plan = [sleepPlan(true).awake, sleepPlan(true).captain, sleepPlan(true).occupied];
    const days = []; for (let i = 0; i < 4; i++) { dailyTick(true); days.push(p.morale); }
    out.asleep = days;
    // one passenger awake, and morale settles toward its mark (60) as it does
    scene({ sp: 'oru', cryo: 1, hands: ['human', 'human'], crew: [['human', 'gunner']], pax: [[1, 'human'], [1, 'oru']], morale: 50 });
    dailyTick(true); out.awake = p.morale;
    // and the arrival changes it once: the waking deckhands and officer and passenger are 2 lower
    const t = cross({ sp: 'oru', cryo: 1, hands: ['human', 'human'], crew: [['human', 'gunner']], pax: [[1, 'human']], morale: 50, food: 0 });
    out.arrived = [t.morale0, t.morale];
    return out;`);
  assert.deepEqual(r.plan, [0, false, 4]);
  assert.deepEqual(r.asleep, [50, 50, 50, 50], 'morale stays where it was, day after day');
  assert.ok(Math.abs(r.awake - 50.6) < 1e-9, 'with 1 awake it settles 6% of the way to its mark: ' + r.awake);
  assert.deepEqual(r.arrived, [50, 48], 'it changes on arrival only');
});

test('Waking changes morale once, on arrival: 2 lower if anyone but the captain woke from a bed and is not of a cold people, 1 higher if anyone of a cold people slept in one, and 1 higher if the captain did', () => {
  const r = voyage(`const out = {};
    // all asleep or hibernating or awake without eating: morale 70 on leaving; the arrival moves it
    const arrive = extra => cross({ cryo: 1, food: 0, morale: 70, ...extra }).morale;
    // a Human captain and her Human deckhand, both frozen: 2 lower and 1 higher
    out.both = arrive({ hands: ['human'] });
    // the deckhand alone (the captain is an Oru, with no bed): 2 lower
    out.hand = arrive({ sp: 'oru', hands: ['human'] });
    // many wake, and morale falls once
    out.many = arrive({ sp: 'oru', hands: ['human', 'human'], crew: [['human', 'gunner']], pax: [[1, 'human']] });
    // the captain alone: 1 higher
    out.captain = arrive({});
    // a cold deckhand alone, the captain an Oru: 1 higher, and no 2 lower
    out.cold = arrive({ sp: 'oru', hands: ['lhum'] });
    // 2 cold sleepers: still 1 higher
    out.colds = arrive({ sp: 'oru', hands: ['lhum', 'vashti'] });
    // a cold captain: 1 higher for the cold and 1 for the captain
    out.coldCaptain = arrive({ sp: 'lhum' });
    // a cold deckhand and a Human one: the 2 lower and the 1 higher
    out.mixed = arrive({ sp: 'oru', hands: ['human', 'lhum'] });
    // a Human woken and a cold captain: the 2 lower, the 1 and the 1
    out.mixedCaptain = arrive({ sp: 'lhum', hands: ['human'] });
    // the hibernating do not wake sour, and a Burrin deckhand next to a sleeper changes nothing more
    out.hibernating = arrive({ sp: 'oru', hands: ['burrin'] });
    // no bed, no waking: the Human deckhand has none and nobody sleeps
    out.nobody = arrive({ cryo: 0, hands: ['human'] });
    return out;`);
  assert.equal(r.both, 69, '1 lower');
  assert.equal(r.hand, 68, '2 lower');
  assert.equal(r.many, 68, '2 lower once, and not for each who woke');
  assert.equal(r.captain, 71, '1 higher');
  assert.equal(r.cold, 71, '1 higher');
  assert.equal(r.colds, 71, '1 higher, however many are cold');
  assert.equal(r.coldCaptain, 72, '1 for the cold and 1 for the captain');
  assert.equal(r.mixed, 69, '2 lower, 1 higher');
  assert.equal(r.mixedCaptain, 70, '2 lower, 1 higher, and 1 higher');
  assert.equal(r.hibernating, 70, 'those who hibernate arrive as they left');
});

test('Between crossings only the 4 cold peoples sleep in the beds, the Vashti, the Ilsaru, the Lhum, and the Ulvaar, in the same order, and they eat as if awake', () => {
  const r = voyage(`const out = {};
    out.captains = MAJOR.filter(k => { scene({ cryo: 1, sp: k }); return sleepPlan(false).captain; });
    out.never = MAJOR.filter(k => { scene({ cryo: 1, sp: k, hands: [k] }); return sleepPlan(false).occupied === 0; }).length;
    // 6 sleepers want 5 beds: the deckhands, then the officers from the lowest wage, then the captain, then the party
    scene({ cryo: 1, hands: ['human', 'lhum', 'vashti'], crew: [['human', 'gunner'], ['ulvaar', 'pilot'], ['ilsaru', 'engineer']], pax: [[3, 'vashti']] });
    const s = sleepPlan(false);
    out.plan = [s.crew, s.captain, s.occupied, s.cold, s.awake, s.rations, foodPerDay(false), s.hibernating];
    // a cold party of 1 more than the beds hold: the extra stays awake but eats the same
    scene({ cryo: 1, hands: ['lhum', 'lhum', 'lhum', 'lhum', 'lhum'], pax: [[1, 'vashti']] });
    out.full = [sleepPlan(false).occupied, sleepPlan(false).rations];
    // the Burrin and the Tirrim have no hibernating between crossings, and a Human captain has no bed
    scene({ cryo: 1, sp: 'burrin', hands: ['tirrim'] }); out.hibernators = [sleepPlan(false).hibernating, sleepPlan(false).occupied, sleepPlan(false).rations];
    // a day's food is eaten as if awake
    restart(); scene({ cryo: 1, sp: 'lhum', hands: ['lhum', 'lhum', 'lhum', 'lhum', 'lhum'], food: 10 }); out.bunked = sleepPlan(false).occupied; dailyTick(); out.ate = p.cargo.food;
    return out;`);
  assert.deepEqual(r.captains, COLD, 'the Vashti, the Ilsaru, the Lhum, and the Ulvaar, and no other');
  assert.equal(r.never, 22, 'the other 22 peoples sleep in no bed between crossings');
  assert.deepEqual(r.plan, [['Awake', 'Cryobed', 'Cryobed'], false, 5, 5, 9, 3, 3, 0],
    'the Lhum and Vashti deckhands, the Ulvaar pilot, the Ilsaru engineer, 1 of the Vashti party; all 9 eat: 3 crates');
  assert.deepEqual(r.full, [5, 2]);
  assert.deepEqual(r.hibernators, [0, 0, 1], 'hibernation is for a crossing');
  assert.equal(r.bunked, 5);
  assert.equal(r.ate, 8, '5 deckhands in their bunks eat 2 crates, as the 5 awake do');
});

test('While anyone of a cold people has a bed, a fed crew\'s morale settles 10 higher than its mark, between crossings and on one', () => {
  const r = voyage(`const out = {}, settle = (extra, jumping) => { scene({ morale: 50, ...extra }); dailyTick(jumping); return p.morale; };
    // between crossings: the mark with no Galley is 60, so 50 climbs 6% of 10, or of 20 with a cold bed
    out.humans = settle({ cryo: 1, hands: ['human'] }, false);
    out.cold = settle({ cryo: 1, hands: ['lhum'] }, false);
    out.coldCaptain = settle({ cryo: 1, sp: 'ilsaru' }, false);
    out.noBed = settle({ cryo: 0, hands: ['lhum'] }, false);
    // on a crossing, with someone awake to eat: the same ten
    out.crossHumans = settle({ cryo: 1, sp: 'oru', hands: ['oru'], pax: [[1, 'human']] }, true);
    out.crossCold = settle({ cryo: 1, sp: 'oru', hands: ['oru'], pax: [[1, 'lhum']] }, true);
    // a hungry crew is not fed, and its mark does not matter: 6 lower
    out.hungry = settle({ cryo: 1, hands: ['lhum'], food: 0 }, false);
    // the mark is the Galley's, and 10 above it: 80 with the Galley and a deckhand
    scene({ morale: 50, cryo: 1, hands: ['lhum'] }); p.mods.push('galley'); dailyTick(false); out.galley = p.morale;
    return out;`);
  const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why}: ${a} is not ${b}`);
  near(r.humans, 50.6, 'Human beds');
  near(r.cold, 51.2, 'a cold deckhand\'s bed: mark 70');
  near(r.coldCaptain, 51.2, 'a cold captain\'s bed');
  near(r.noBed, 50.6, 'no module: no bed');
  near(r.galley, 50 + (90 - 50) * 0.06, 'mark 80, and 10 above it');
  near(r.crossHumans, 50.6, 'on a crossing');
  near(r.crossCold, 51.2, 'on a crossing, 10 higher');
  assert.equal(r.hungry, 44, 'a hungry crew loses 6, whatever its bunks');
});

test('A deckhand is of the people of the port that signs them on, a party of passengers of the people of the port where their contract was signed, and the last deckhand signed on is the first to go', () => {
  const r = voyage(`const out = {};
    scene({ cryo: 1, hands: [] }); p.hands = 1; p.handSpecies = [];
    p.credits = 5000;
    PORT.loc = { sp: 'burrin' }; out.hire1 = PORT.hireHand();
    PORT.loc = { sp: 'lhum' }; out.hire2 = PORT.hireHand();
    out.species = p.handSpecies.slice(1); out.hands = p.hands;
    const crossing = sleepPlan(true), between = sleepPlan(false);
    out.nights = [crossing.hibernating, crossing.occupied, between.cold, between.occupied];
    // the last signed on is the first to go
    dismissHand(); out.afterOne = [p.hands, p.handSpecies.slice(1), sleepPlan(true).hibernating, sleepPlan(false).cold];
    dismissHand(); out.afterTwo = [p.hands, p.handSpecies.slice(1), sleepPlan(true).hibernating];
    // a party takes the people of the port where the contract is signed
    const board = { id: 'job-x', type: 'passenger', pax: 3, deadline: 1000, desc: 'x' };
    PORT.loc = { id: 'x', sys: G.sys, sp: 'tirrim' }; boardJobs = () => [board];
    out.accepted = PORT.accept('job-x'); out.party = G.jobs.map(j => [j.pax, j.sp]);
    return out;`);
  assert.deepEqual([r.hire1, r.hire2], [true, true]);
  assert.deepEqual(r.species, ['burrin', 'lhum'], 'each is of the people of the port that signed them on');
  assert.equal(r.hands, 3);
  assert.deepEqual(r.nights, [1, 3, 1, 1], 'on a crossing the Burrin hibernates and the Human deckhand, the Lhum, and the captain have beds; between crossings only the Lhum does');
  assert.deepEqual(r.afterOne, [2, ['burrin'], 1, 0], 'the Lhum goes first');
  assert.deepEqual(r.afterTwo, [1, [], 0], 'then the Burrin');
  assert.equal(r.accepted, true);
  assert.deepEqual(r.party, [[3, 'tirrim']], 'a party of the people of the port where the contract was signed');
});

test('A career saved before cryobeds loads with 0 Cryobed Modules and its deckhands of the captain\'s people, and may fit modules and sign on deckhands of other peoples', () => {
  const r = voyage(`const out = {};
    p.sp = 'lhum'; p.hands = 2; p.credits = 20000; p.cargo = { food: 12 };
    delete p.cryo; delete p.handSpecies;
    applySave(JSON.parse(JSON.stringify(G)));
    out.loaded = [G.p.cryo, G.p.handSpecies.slice(), G.p.hands];
    out.nobeds = sleepPlan(false).capacity;
    // it may fit modules; the deckhands who came with the hull are of the captain's people (Lhum, cold)
    out.fitted = PORT.addCryo();
    const own = sleepPlan(false); out.own = [own.occupied, own.cold, own.hibernating];
    // and sign on deckhands of other peoples
    PORT.loc = { sp: 'burrin' }; out.hired = PORT.hireHand();
    applySave(JSON.parse(JSON.stringify(G)));
    const plan = sleepPlan(true); out.after = [plan.hibernating, plan.occupied, G.p.cryo, G.p.hands];
    dismissHand(); out.dismissed = [sleepPlan(true).hibernating, sleepPlan(true).occupied, G.p.hands];
    return out;`);
  assert.deepEqual(r.loaded, [0, [], 2], '0 modules, and no record of where the deckhands came from');
  assert.equal(r.nobeds, 0);
  assert.equal(r.fitted, true);
  assert.deepEqual(r.own, [3, 3, 0], 'the captain and her 2 deckhands, all Lhum, in the bunks');
  assert.equal(r.hired, true);
  assert.deepEqual(r.after, [1, 3, 1, 3], 'the Burrin hibernates, and the Lhum captain and her 2 Lhum deckhands have the beds');
  assert.deepEqual(r.dismissed, [0, 3, 2], 'the last signed on is the first to go');
});

test('A fall in morale on a crossing is laid to an empty galley only when those awake went short of food', () => {
  const r = voyage(`const out = {}, days = linkBetween(G.sys, gate.links[0]).days;
    const said = extra => { const t = cross(extra); const m = F.msgs.map(m => String(m.text)).find(t => t.startsWith('Morale fell')); return { said: m || null, food: t.food, eaten: t.eaten }; };
    out.days = days;
    // asleep the whole way, an empty hold, and nothing to pay with: no ration was needed
    out.asleep = said({ cryo: 1, hands: ['human'], food: 0, credits: 0, morale: 70 });
    // awake with no food, and paid: the galley ran empty
    out.hungry = said({ hands: ['human'], food: 0, credits: 50000, morale: 100 });
    // awake, the last crate eaten on the last day, and unpaid: the food did not fall short
    out.fed = said({ hands: ['human'], food: days, credits: 0, morale: 100 });
    return out;`);
  assert.match(r.asleep.said, /^Morale fell to \d+ during the crossing\.$/, JSON.stringify(r.asleep));
  assert.match(r.hungry.said, /during the crossing: the galley ran empty\.$/, JSON.stringify(r.hungry));
  assert.equal(r.fed.food, 0, 'the last crate went');
  assert.match(r.fed.said, /^Morale fell to \d+ during the crossing\.$/, JSON.stringify(r.fed));
});
