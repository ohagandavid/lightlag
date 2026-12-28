'use strict';
// Mutiny, one rule at a time (js/flight/mutiny.js, and the day's food, wages, and morale in
// career.js that push a crew towards it). Each test is named for its rule, as
// tests/stories/rules-one-at-a-time.feature lists them, and plays it directly: a ship in open
// space, with the folders up to js/flight loaded and no page.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn, close } = require('../rules');
const g = flight(), rule = ruleIn(g);

rule('A day with morale under 10 adds a day of grumbling, a day at 25 or more ends it, and a day in between does neither', () => {
  // the days of grumbling after a day at each of these morales, one after another
  const days = (...morale) => g.play(morale => { KIT.fresh(); return morale.map(m => { G.p.morale = m; mutinyDaily(G.p); return G.p.grumble; }); }, morale);
  assert.deepEqual(days(9.9, 0), [1, 2], 'under 10');
  assert.deepEqual(days(9.9, 10, 17, 24.9), [1, 1, 1, 1], 'from 10 up to 25 the grumbling neither grows nor stops');
  assert.deepEqual(days(9.9, 9.9, 25), [1, 2, 0], 'at 25 it stops');
  assert.deepEqual(days(9.9, 100), [1, 0]);
  assert.deepEqual(days(10, 24.9), [null, null], 'a crew that was not grumbling does not start in between: no day is counted');
});

rule('A captain with no crew is never grumbled about', () => {
  const r = g.play(() => {
    G.p.hands = 0; G.p.crew = []; G.p.morale = 0; G.p.grumble = 2;
    mutinyDaily(G.p); const alone = G.p.grumble;
    mutinyDaily(G.p); mutinyDaily(G.p); mutinyDaily(G.p);
    G.p.grumble = 3; updateFlight(1 / 60); // even with three days on the slate, there is nobody to take the ship
    return { alone, later: G.p.grumble, mutiny: !!F.mutiny, said: KIT.said() };
  });
  assert.equal(r.alone, 0); assert.equal(r.mutiny, false);
  assert.ok(!r.said.some(t => /muttering|ringleaders|Mutiny/.test(t)), r.said.join(' / '));
});

rule('The first day brings word that the crew are muttering, and the second that the ringleaders have stopped hiding it', () => {
  const r = g.play(() => {
    G.p.morale = 0; const out = [];
    for (let day = 1; day <= 3; day++) { F.msgs = []; mutinyDaily(G.p); out.push(KIT.said()); }
    F.quiet = true; G.p.grumble = 0; F.msgs = []; mutinyDaily(G.p); out.push(KIT.said()); // inside a gate, nothing reaches the captain
    out.push(G.log.map(e => e.text));
    return out;
  });
  assert.deepEqual(r[0], ['The crew are muttering behind closed doors. Morale is at rock bottom.']);
  assert.deepEqual(r[1], ['The ringleaders have stopped hiding it. Feed the crew, pay them, or lose the ship.']);
  assert.deepEqual(r[2], [], 'on the third day they are past talking');
  assert.deepEqual(r[3], [], 'in the gate');
  assert.ok(r[4].includes(r[0][0]) && r[4].includes(r[1][0]), 'both go in the captain\'s log');
});

rule('On the third day marines from a manned barracks put the mutiny down: the grumbling ends and morale stands at 25', () => {
  // people: who lives in the barracks (null: nobody has moved in)
  const third = people => g.play(people => {
    KIT.fresh(); KIT.hull('ironside');
    G.p.mods = ['barracks']; G.p.folk = [{ k: 'barracks', sp: people }];
    G.p.morale = 0; const out = { marines: marines(G.p), days: [] };
    for (let day = 1; day <= 3; day++) { F.msgs = []; mutinyDaily(G.p); out.days.push([G.p.grumble, G.p.morale]); }
    out.said = KIT.said(); out.taken = !!F.mutiny;
    return out;
  }, people);
  const held = third('human');
  assert.equal(held.marines, 100);
  assert.deepEqual(held.days, [[1, 0], [2, 0], [0, 25]]);
  assert.deepEqual(held.said, ['Mutiny! The marines held the bridge and put it down. The ringleaders are in the brig, and the rest of the crew have gone back to work.']);
  assert.equal(held.taken, false);
  const empty = third(null);
  assert.equal(empty.marines, 0); assert.deepEqual(empty.days, [[1, 0], [2, 0], [3, 0]], 'an empty barracks holds nothing');
});

rule('After three days of grumbling the crew take the ship at the next moment of flight, but not while the hyperdrive spools', () => {
  const r = g.play(() => {
    const out = {}, frame = () => { updateFlight(1 / 60); return !!F.mutiny; };
    G.p.morale = 0; mutinyDaily(G.p); mutinyDaily(G.p);
    out.twoDays = frame();
    mutinyDaily(G.p); out.days = G.p.grumble; out.atTheReckoning = !!F.mutiny; // the day's reckoning counts; it does not take the ship
    F.spool = { t: 0, to: G.sys, ang: P.a, shield: 0 }; out.spooling = frame();
    F.spool = null; out.next = frame(); out.lost = F.dead;
    return out;
  });
  assert.deepEqual(r, { twoDays: false, days: 3, atTheReckoning: false, spooling: false, next: true, lost: true });
});

rule('The captain is put over the side in an escape pod, pushed out abeam at 40 m/s, and the ship is lost with its autopilot and hyperdrive off', () => {
  const r = g.play(() => {
    P.a = 0.3; P.vx = 25; P.vy = -10; F.auto = true; F.spool = { t: 0 };
    const at = { x: P.x, y: P.y };
    mutiny();
    const pod = F.pod, push = { x: pod.vx - 25, y: pod.vy + 10 };
    return { lost: F.dead, mutiny: F.mutiny, auto: F.auto, spool: F.spool, from: [pod.x - at.x, pod.y - at.y], speed: hyp(push.x, push.y),
      along: push.x * Math.cos(0.3) + push.y * Math.sin(0.3), said: KIT.said() };
  });
  assert.deepEqual([r.lost, r.mutiny, r.auto, r.spool], [true, true, false, null]);
  assert.deepEqual(r.from, [0, 0], 'the pod leaves from the ship');
  close(r.speed, 40); close(r.along + 1, 1, 'straight out from the ship\'s side');
  assert.ok(r.said.includes('Mutiny! The crew have taken the bridge. You are sealed into an escape pod with a few days of rations and put over the side.'), r.said.join(' / '));
});

rule('The mutineers keep the hull\'s armour and shields as they stood, and make for the gate farthest from where they took the ship', () => {
  const r = g.play(() => {
    P.armor = 37; P.shield = 11; G.p.weapons = ['driver'];
    const gates = SYS(G.sys).locs.filter(l => l.type === 'gate').map(l => { const p = locPos(l, G.day); return { id: l.id, far: hyp(p.x - P.x, p.y - P.y) }; }).sort((a, b) => b.far - a.far);
    mutiny();
    const m = F.ents.filter(e => e.mutineers);
    return { ships: m.length, gates: gates.length, farthest: gates[0].id, dest: m[0].dest && m[0].dest.id, armor: m[0].armor, shield: m[0].shield, name: m[0].name, org: m[0].org,
      weapon: m[0].weapon, hull: m[0].h === HULL.skiff, hostile: hostileTo(m[0], P) };
  });
  assert.equal(r.ships, 1); assert.ok(r.gates >= 2, 'the capital has more than one gate to choose from');
  assert.equal(r.dest, r.farthest);
  assert.deepEqual([r.armor, r.shield], [37, 11]);
  assert.deepEqual([r.name, r.org, r.weapon, r.hull], ['Wren Skiff (mutineers)', 'mutineers', 'driver', true]);
});

rule('The loss goes in the captain\'s log, with the hull and the system', () => {
  const r = g.play(() => { G.day = 12.5; mutiny(); return { entry: G.log[0], system: SYS(G.sys).name }; });
  assert.deepEqual(r.entry, { d: 12.5, text: `Lost the Wren Skiff to mutiny in ${r.system}.`, kind: 'mutiny' });
});

rule('A day\'s food is one crate for every four of the crew and passengers, or part of four, and one for every eight with a Galley and no deckhand or cook to work it', () => {
  // crates eaten in one day by this many crew and passengers
  const eaten = (crew, passengers, galley) => g.play((crew, passengers, galley) => {
    KIT.fresh();
    G.p.hands = crew; G.p.credits = 1e6; G.p.cargo = { food: 50 };
    if (passengers) G.jobs.push({ id: 'test-passage', type: 'passenger', pax: passengers, owner: SYS(G.sys).govs[0], pay: 0, deadline: G.day + 99, desc: '' });
    // a Galley with officers aboard and no deckhand to work it
    if (galley) { G.p.mods = ['galley']; G.p.hands = 0; G.p.crew = Array.from({ length: crew }, () => crewMember('Tamsin Okoro', 'human', 'linguist')); }
    dailyTick();
    return 50 - (G.p.cargo.food || 0);
  }, crew, passengers, !!galley);
  assert.deepEqual([0, 1, 4, 5, 8, 9].map(n => eaten(n, 0)), [0, 1, 1, 2, 2, 3], 'crew alone');
  assert.equal(eaten(2, 3), 2, 'two crew and three passengers are five mouths');
  assert.deepEqual([1, 8, 9, 16, 17].map(n => eaten(n, 0, true)), [1, 1, 2, 2, 3], 'with a Galley');
  const r = g.play(() => { KIT.fresh(); G.p.hands = 5; G.p.credits = 1e6; G.p.cargo = { food: 1, protein: 3, delic: 2 }; dailyTick(); return G.p.cargo; });
  assert.deepEqual(r, { protein: 2, delic: 2 }, 'staples first, then protein, and the delicacies last');
});

rule('A day without food costs 6 morale and a day without wages 8; a fed crew\'s morale closes 6% of its distance to 60 each day, or to 80 with a Galley', () => {
  const day = (morale, fed, paid, galley) => g.play((morale, fed, paid, galley) => {
    KIT.fresh();
    G.p.hands = 2; G.p.morale = morale; G.p.cargo = fed ? { food: 5 } : {}; G.p.credits = paid ? 1000 : 9;
    if (galley) { G.p.mods = ['galley']; G.p.hands = 0; G.p.crew = Array.from({ length: 2 }, () => crewMember('Tamsin Okoro', 'human', 'linguist')); }
    dailyTick();
    return { morale: G.p.morale, paid: (paid ? 1000 : 9) - G.p.credits, said: KIT.said() };
  }, morale, fed, paid, !!galley);
  close(day(50, true, true).morale, 50.6, 'fed and paid, below 60'); close(day(90, true, true).morale, 88.2, 'fed and paid, above 60');
  close(day(50, true, true, true).morale, 51.8, 'with a Galley');
  const hungry = day(70, false, true);
  close(hungry.morale, 64); assert.ok(hungry.said.some(t => /^The galley is empty\./.test(t)), hungry.said.join(' / '));
  const unpaid = day(60, true, false);
  close(unpaid.morale, 52); assert.equal(unpaid.paid, 0, 'wages are paid in full or not at all'); assert.ok(unpaid.said.includes('Wages unpaid. Grumbling on the lower decks.'), unpaid.said.join(' / '));
  close(day(70, false, false).morale, 56, 'neither');
  assert.equal(day(50, true, true).paid, 10, 'two deckhands at 5 cr a day');
  assert.equal(day(3, false, false).morale, 0, 'morale stops at nothing'); assert.equal(day(100, true, true, true).morale, 98.8);
});
