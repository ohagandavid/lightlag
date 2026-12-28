'use strict';
// A cook in the galley, one rule at a time: the Cook, a role a captain hires in a cantina, and
// what a cook adds to a Galley (js/flight/career.js and transit.js; the role itself is in
// js/catalog/crew.js). Each test is named for its rule, as tests/stories/a-cook-in-the-galley.feature
// lists them. Eight play the game with the folders up to js/flight loaded and no page; the ninth is
// about the cantina (js/port/cantina.js), so it loads the port's part, and only that test does.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn, close } = require('../rules');
const harness = require('../harness');
const g = flight(), rule = ruleIn(g);

// In the game: a crew set aboard (deckhands, officers who do nothing for food or morale, cooks, a galley or none, food, credits, morale,
// passengers), and one day of it played out.
g.run(`function scene(o) {
  G.p.hands = o.hands || 0; G.p.crew = [];
  for (let i = 0; i < (o.officers || 0); i++) G.p.crew.push(crewMember('Tamsin Okoro', 'human', 'linguist'));
  for (let i = 0; i < (o.cooks || 0); i++) G.p.crew.push(crewMember('Odile Marchetti', 'human', 'cook'));
  G.p.mods = o.galley ? ['galley'] : [];
  G.p.credits = o.credits != null ? o.credits : 1e6;
  G.p.cargo = o.food === 0 ? {} : { food: o.food != null ? o.food : 1000 };
  G.p.morale = o.morale != null ? o.morale : 50;
  G.jobs = o.pax ? [{ id: 'test-passage', type: 'passenger', pax: o.pax, owner: SYS(G.sys).govs[0], pay: 0, deadline: G.day + 99, desc: '' }] : [];
  syncP();
}
const crates = () => G.p.cargo.food || 0;
// the crew of o after one day: the crates eaten, the morale, the credits paid
function oneDay() { const f0 = crates(), c0 = G.p.credits; dailyTick(); return { eaten: f0 - crates(), morale: G.p.morale, paid: c0 - G.p.credits }; }
// a gate of this system with a sound link out of it, for a ship that fits through
function soundGate() {
  for (const gate of SYS(G.sys).locs.filter(l => l.type === 'gate')) for (const to of gate.links) {
    const L = linkBetween(G.sys, to); if (linkCond(L.key) >= 0.55 && fitsRing(linkRing(L))) return { gate, to };
  }
  throw new Error('no sound gate here');
}`);
// the same, from the tests
const day = o => g.play(o => { KIT.fresh(); scene(o); return oneDay(); }, o);
const same = (a, b, why) => { assert.equal(a.eaten, b.eaten, `${why}: food`); close(a.morale, b.morale, `${why}: morale`); };

rule('A Cook\'s usual fee is 500 cr and wage 12 cr a day, and a cook takes a berth and eats like anyone aboard', () => {
  const r = g.play(() => {
    KIT.fresh(); scene({ hands: 4 });
    const crew0 = crewCount(), free0 = pstats().berths - crewCount() - paxCount(), d0 = oneDay(); scene({ hands: 4 });
    G.p.crew.push(crewMember('Odile Marchetti', 'human', 'cook')); syncP();
    return { role: ROLES.cook, crew0, crew1: crewCount(), free0, free1: pstats().berths - crewCount() - paxCount(), d0, d1: oneDay(), handWage: ROLES.hand.wage };
  });
  assert.deepEqual([r.role.fee, r.role.wage], [500, 12]);
  assert.equal(r.crew1, r.crew0 + 1, 'a cook is one more of the crew');
  assert.equal(r.free1, r.free0 - 1, 'a cook fills a berth');
  assert.equal(r.d0.eaten, 1, 'four mouths eat one crate'); assert.equal(r.d1.eaten, 2, 'the cook is a fifth mouth');
  assert.equal(r.d0.paid, 4 * r.handWage); assert.equal(r.d1.paid, 4 * r.handWage + r.role.wage, 'the cook draws the cook\'s wage');
});

rule('With a Galley and a cook, a day\'s food is one crate for every 16 of the crew and passengers, or part of 16', () => {
  // the cook is one of the mouths: n mouths are the cook and n - 1 deckhands
  const eaten = (mouths, pax = 0) => day({ hands: mouths - 1 - pax, cooks: 1, galley: true, pax }).eaten;
  assert.deepEqual([1, 8, 9, 16, 17, 32, 33, 40].map(n => eaten(n)), [1, 1, 1, 1, 2, 2, 3, 3], 'crew alone');
  assert.equal(eaten(17, 6), 2, 'seventeen mouths with six of them passengers');
  assert.equal(eaten(16, 4), 1, 'sixteen mouths with four of them passengers: the crew and the passengers are not rounded up apart');
  const r = g.play(() => { KIT.fresh(); scene({ hands: 5, cooks: 1, galley: true, food: 0 }); G.p.cargo = { food: 1, protein: 3, delic: 2 }; dailyTick(); return G.p.cargo; });
  assert.deepEqual(r, { protein: 3, delic: 2 }, 'the crate comes from the staples first');
});

rule('With a Galley and a cook, a fed crew\'s morale closes on 90 each day, as fast as it closes on its mark without one', () => {
  const m = (morale, o = {}) => day(Object.assign({ hands: 3, cooks: 1, galley: true, morale }, o)).morale;
  close(m(50), 52.4, 'below 90'); close(m(95), 94.7, 'above 90');
  // as fast as it closes on its mark without a cook: the share of the distance is the same
  const share = (morale, o) => { const mm = day(Object.assign({ hands: 3, galley: true, morale }, o)).morale; return (mm - morale) / ((o.cooks ? 90 : 80) - morale); };
  close(share(50, { cooks: 1 }), share(50, {}), 'the share of the distance closed');
  // and it settles there: three hundred days of fed, paid days
  const settled = g.play(() => { KIT.fresh(); scene({ hands: 3, cooks: 1, galley: true, morale: 10, food: 400 }); for (let i = 0; i < 300; i++) dailyTick(); return G.p.morale; });
  close(settled, 90, 'settled');
});

rule('A second cook adds nothing: two cooks feed and cheer a crew exactly as one does', () => {
  // two cooks, and one cook with a deckhand in the other's place: the same mouths
  for (const hands of [2, 12, 38]) {
    const two = day({ hands, cooks: 2, galley: true, morale: 40 }), one = day({ hands: hands + 1, cooks: 1, galley: true, morale: 40 });
    same(two, one, `${hands} deckhands and two cooks`);
  }
  // and the difference shows when it should: the one cook's galley is a better one than none
  const none = day({ hands: 39, cooks: 0, galley: true, morale: 40 }), two = day({ hands: 38, cooks: 2, galley: true, morale: 40 });
  assert.ok(two.eaten < none.eaten && two.morale > none.morale, 'cooks do help a galley, once');
});

rule('A cook with no Galley draws pay and eats, and food and morale go exactly as they would with one more deckhand', () => {
  for (const hands of [2, 3, 11]) {
    const cook = day({ hands, cooks: 1, galley: false, morale: 50 }), more = day({ hands: hands + 1, galley: false, morale: 50 });
    same(cook, more, `${hands} deckhands and a cook`);
    assert.equal(cook.paid - more.paid, 7, 'drawing pay: a cook\'s wage is more than a deckhand\'s');
  }
  const empty = day({ hands: 3, cooks: 1, galley: false, food: 0, morale: 50 }), emptyHand = day({ hands: 4, galley: false, food: 0, morale: 50 });
  same(empty, emptyHand, 'an empty hold');
});

rule('A hungry or an unpaid day costs a crew with a cook the same morale as a crew without one', () => {
  // what a day without food, or without wages, takes off the morale a day with both would have left
  const crew = cooks => Object.assign({ hands: 3, cooks, galley: true, morale: 70 });
  const hungry = cooks => 70 - day(Object.assign(crew(cooks), { food: 0 })).morale;
  const unpaid = cooks => day(crew(cooks)).morale - day(Object.assign(crew(cooks), { credits: 9 })).morale;
  const both = cooks => 70 - day(Object.assign(crew(cooks), { food: 0, credits: 9 })).morale;
  close(hungry(1), hungry(0), 'a hungry day'); close(unpaid(1), unpaid(0), 'an unpaid day'); close(both(1), both(0), 'a hungry and unpaid day');
  assert.ok(hungry(1) > 0 && unpaid(1) > 0, 'both days cost something');
  assert.equal(day(Object.assign(crew(1), { credits: 9 })).paid, 0, 'wages are paid in full or not at all');
});

rule('The day the cook goes the Galley feeds and cheers as a Galley with no cook does, and the day the Galley goes the crew fare as a crew with neither', () => {
  // a day with the cook and the Galley, then the cook goes (or the Galley does), and a second day
  const second = (o, drop) => g.play((o, drop) => {
    KIT.fresh(); scene(o); dailyTick(); const m1 = G.p.morale;
    if (drop === 'cook') G.p.crew = G.p.crew.filter(c => c.role !== 'cook'); else G.p.mods = [];
    syncP();
    return Object.assign({ m1 }, oneDay());
  }, o, drop);
  const base = { officers: 11, cooks: 1, galley: true, morale: 50 };
  const cookGone = second(base, 'cook'), galleyOnly = day({ officers: 11, galley: true, morale: cookGone.m1 });
  same(cookGone, galleyOnly, 'the cook gone');
  assert.ok(cookGone.morale > 0 && galleyOnly.eaten > 1, 'the galley is feeding at its own rate again');
  const galleyGone = second(base, 'galley'), neither = day({ officers: 11, cooks: 1, galley: false, morale: galleyGone.m1 });
  same(galleyGone, neither, 'the Galley gone');
});

rule('The ration warning on entering a gate counts the same food a day as the crew will eat', () => {
  const crew = [
    { hands: 11, cooks: 1, galley: true }, { hands: 11, galley: true }, { officers: 11, galley: true }, { officers: 5, hands: 1, galley: true }, { hands: 39, cooks: 1, galley: true },
    { hands: 2, cooks: 1, galley: true }, { hands: 11, cooks: 1, galley: false }, { hands: 20, cooks: 2, galley: true, pax: 6 }, { hands: 9, cooks: 2, galley: true, pax: 6 }
  ];
  for (const o of crew) {
    const perDay = day(o).eaten;
    const jumpWith = food => g.play((o, food) => {
      KIT.fresh(); scene(Object.assign({}, o, { food })); const s = soundGate();
      jump(s.gate, s.to); return { days: F.transit.days, said: KIT.said() };
    }, o, food);
    const none = jumpWith(0), says = none.said.map(t => /^Warning: the crossing takes (\d+) days and the galley holds (\d+) of the (\d+) rations the crew will eat\.$/.exec(t)).filter(Boolean);
    const why = JSON.stringify(o);
    assert.equal(says.length, 1, `${why}: warned with an empty hold: ${none.said.join(' / ')}`);
    assert.deepEqual(says[0].slice(1).map(Number), [none.days, 0, perDay * none.days], why);
    const other = g.play((o, n) => { KIT.fresh(); scene(o); G.p.cargo = { protein: n - 1, delic: 1 }; const s = soundGate(); jump(s.gate, s.to); return KIT.said(); }, o, perDay * none.days);
    assert.ok(!other.some(t => /^Warning: the crossing/.test(t)), `${why}: protein and delicacies are rations too: ${other.join(' / ')}`);
    const enough = jumpWith(perDay * none.days);
    assert.ok(!enough.said.some(t => /^Warning: the crossing/.test(t)), `${why}: a crate for each day it eats is enough: ${enough.said.join(' / ')}`);
  }
});

rule('With a Galley, no cook, and at least 1 deckhand aboard, a day\'s food is one crate for every 12 of the crew and passengers, or part of 12', () => {
  // one deckhand, and officers who do nothing for food for the rest of the mouths
  const eaten = (mouths, pax = 0) => day({ hands: 1, officers: mouths - 1 - pax, galley: true, pax }).eaten;
  assert.deepEqual([1, 12, 13, 24, 25, 40].map(n => eaten(n)), [1, 1, 2, 2, 3, 4], 'one deckhand and officers');
  assert.equal(eaten(13, 5), 2, 'thirteen mouths with five of them passengers');
  assert.equal(eaten(12, 5), 1, 'twelve mouths with five of them passengers: they are counted');
  assert.equal(day({ hands: 40, galley: true }).eaten, 4, 'forty deckhands');
  // on a hull that needs more than the captain, one deckhand is still enough
  assert.equal(g.play(() => { KIT.fresh(); KIT.hull('atlas'); scene({ hands: 1, officers: 11, galley: true }); return oneDay().eaten; }), 1, 'one deckhand and eleven officers on an Atlas Freighter');
});

rule('A deckhand leaves the Galley to a cook, and with no Galley aboard a deckhand feeds nobody: either way the crew eat as they would with officers in the deckhands\' berths', () => {
  for (const n of [11, 39]) {
    same(day({ hands: n, cooks: 1, galley: true, morale: 50 }), day({ officers: n, cooks: 1, galley: true, morale: 50 }), `${n} with a cook`);
    same(day({ hands: n, galley: false, morale: 50 }), day({ officers: n, galley: false, morale: 50 }), `${n} with no Galley`);
  }
});

rule('A deckhand working the Galley leaves a fed crew\'s morale closing on the same mark as a Galley alone, and still draws pay, eats, and counts toward the hull\'s minimum crew', () => {
  for (const morale of [50, 95]) {
    same(day({ hands: 3, galley: true, morale }), day({ officers: 3, galley: true, morale }), `from ${morale}`);
  }
  // draws pay: a deckhand's wage, and no more than an officer's
  const pay = day({ hands: 3, galley: true });
  assert.equal(pay.paid, 3 * g.run('ROLES.hand.wage'));
  // counts toward the minimum crew: on a hull that needs more than the captain, a deckhand makes up the crew as an officer does
  const acc = o => g.play(o => { KIT.fresh(); KIT.hull('atlas'); scene(o); return pstats().acc; }, o);
  close(acc({ hands: 1, galley: true }), acc({ officers: 1, galley: true }), 'one short of the minimum');
  close(acc({ hands: 2, galley: true }), acc({ officers: 2, galley: true }), 'at the minimum');
  assert.ok(acc({ hands: 2, galley: true }) > acc({ hands: 1, galley: true }), 'the second deckhand lifts a short crew to its minimum');
});

rule('The day the last deckhand leaves, a Galley with no cook feeds as one with only officers aboard, and the day one signs on it feeds as one with a deckhand', () => {
  // a day, then the deckhands change, and a second day
  const second = (o, hands) => g.play((o, hands) => {
    KIT.fresh(); scene(o); dailyTick(); const m1 = G.p.morale;
    G.p.hands = hands; syncP();
    return Object.assign({ m1 }, oneDay());
  }, o, hands);
  const left = second({ hands: 2, officers: 10, galley: true, morale: 50 }, 0);
  same(left, day({ officers: 10, galley: true, morale: left.m1 }), 'the last deckhand gone');
  const came = second({ officers: 11, galley: true, morale: 50 }, 1);
  same(came, day({ hands: 1, officers: 11, galley: true, morale: came.m1 }), 'a deckhand signed on');
  assert.ok(left.eaten > came.eaten, 'the crew with no deckhand eat the more');
});

rule('Each officer for hire has a 1 in 8 chance of being a cook, drawn apart from the rest, so every other candidate keeps the name, people, role, and fee they would have had', () => {
  // the cantina is a part of the port: this one test loads that part, and no page
  const p = harness.part('port');
  p.play(() => { newGame(21); });
  // Today's game, recorded from the unchanged game before the cook: for 13 ports (the start's
  // system and those a jump away) on days 0, 5, and 10, each candidate as "name,people,role,fee".
  const WAS = [
  ['-2388.510.0.2:0', ['Ellu Longstep,tasseth,pilot,626 | Kes-Kes Stilt,tasseth,medic,791 | Priya Nair,human,gunner,714', 'Kes-Kes Stilt,tasseth,gunner,523 | Mirrah of Noon,tasseth,engineer,944 | Mirrah of Noon,tasseth,gunner,661', 'Tass of the High Sail,tasseth,medic,848 | Mirrah of Noon,tasseth,pilot,876 | Mirrah of Noon,tasseth,tactician,764']],
  ['-2388.510.0.2:1', ['Ines Vidal,human,pilot,803 | Kkreth,kesh,tactician,1059 | Ines Vidal,human,gunner,709', 'Yuki Tanabe,human,linguist,1038 | Ixxa,kesh,linguist,812 | Kofi Mensah,human,engineer,685', 'Mmorrik the Lesser,kesh,linguist,784 | Ixxa,kesh,linguist,1013 | Mira Halvorsen,human,gunner,591']],
  ['-2388.510.0.2:2', ['Mmorrik the Lesser,kesh,linguist,1008 | Kofi Mensah,human,engineer,901 | Tik-Arrak,kesh,engineer,770', 'Mirrah of Noon,tasseth,medic,951 | Ixxa,kesh,medic,670 | Mirrah of Noon,tasseth,tactician,909', 'Mirrah of Noon,tasseth,medic,1048 | Tik-Arrak,kesh,linguist,1143 | Mmorrik the Lesser,kesh,gunner,800']],
  ['-2388.510.0.2:3', ['Vatch-Tk,kesh,linguist,1030 | Ellu Longstep,tasseth,linguist,737 | Kofi Mensah,human,gunner,531', 'Mmorrik the Lesser,kesh,linguist,922 | Ines Vidal,human,tactician,937 | Tik-Arrak,kesh,tactician,1010', 'Orrin Sunreader,tasseth,medic,910 | Yuki Tanabe,human,gunner,756 | Wen Li,human,pilot,780']],
  ['-2388.510.0.2:4', ['Yuki Tanabe,human,gunner,624 | Wen Li,human,linguist,894 | Teodor Brandt,human,gunner,560', 'Kes-Kes Stilt,tasseth,linguist,1182 | Kes-Kes Stilt,tasseth,pilot,722 | Mirrah of Noon,tasseth,gunner,567', 'Kes-Kes Stilt,tasseth,linguist,1218 | Ssaval of Brood Ninth,kesh,gunner,544 | Noor Haddad,human,gunner,639']],
  ['-2389.509.0.1:0', ['Ada Okafor,human,gunner,759 | Ada Okafor,human,gunner,549 | Lars Eck,human,engineer,829', 'Mira Halvorsen,human,gunner,822 | Lars Eck,human,engineer,938 | Mira Halvorsen,human,gunner,770', 'Kofi Mensah,human,gunner,486 | Noor Haddad,human,engineer,673 | Yuki Tanabe,human,pilot,667']],
  ['-2389.509.0.1:7', ['Ada Okafor,human,medic,744 | Priya Nair,human,pilot,695 | Mira Halvorsen,human,tactician,961', 'Teodor Brandt,human,pilot,542 | Lars Eck,human,linguist,918 | Priya Nair,human,engineer,835', 'Jun Park,human,medic,718 | Ada Okafor,human,pilot,649 | Teodor Brandt,human,tactician,1108']],
  ['-2388.510.0.1:0', ['Noor Haddad,human,engineer,782 | Ellu Longstep,tasseth,pilot,803 | Yuki Tanabe,human,linguist,1227', 'Yuki Tanabe,human,tactician,1098 | Kes-Kes Stilt,tasseth,medic,830 | Kes-Kes Stilt,tasseth,medic,645', 'Wen Li,human,medic,807 | Ellu Longstep,tasseth,linguist,1154 | Lars Eck,human,tactician,741']],
  ['-2388.510.0.1:1', ['Tass of the High Sail,tasseth,gunner,533 | Priya Nair,human,gunner,567 | Kofi Mensah,human,tactician,1160', 'Ines Vidal,human,linguist,1219 | Sable-and-Sable,dvae,tactician,1069 | Sable-and-Sable,dvae,pilot,635', 'Kofi Mensah,human,gunner,768 | Riss of the Grass Sea,dvae,gunner,597 | Keth and Kethan,dvae,linguist,1075']],
  ['-2388.510.0.1:2', ['Priya Nair,human,pilot,552 | Tass of the High Sail,tasseth,medic,841 | Mira Halvorsen,human,medic,615', 'Tass of the High Sail,tasseth,engineer,973 | Vael Brightsail,tasseth,gunner,695 | Teodor Brandt,human,linguist,904', 'Mirrah of Noon,tasseth,medic,823 | Mira Halvorsen,human,gunner,835 | Vael Brightsail,tasseth,gunner,695']],
  ['-2388.510.0.1:10', ['Vael Brightsail,tasseth,medic,813 | Priya Nair,human,tactician,685 | Kes-Kes Stilt,tasseth,medic,996', 'Lars Eck,human,linguist,1145 | Jun Park,human,medic,717 | Wen Li,human,linguist,1186', 'Yuki Tanabe,human,gunner,746 | Ada Okafor,human,tactician,875 | Wen Li,human,tactician,1171']],
  ['-2388.510.0.1:11', ['Wen Li,human,pilot,829 | Mirrah of Noon,tasseth,linguist,969 | Priya Nair,human,tactician,928', 'Mira Halvorsen,human,medic,700 | Yuki Tanabe,human,gunner,530 | Dvae-Ull and Hoof,dvae,linguist,1074', 'Keth and Kethan,dvae,gunner,766 | Tam and Tamer,dvae,gunner,733 | Orro Windrider,dvae,linguist,1182']],
  ['-2388.510.0.1:12', ['Priya Nair,human,pilot,611 | Yuki Tanabe,human,gunner,778 | Wen Li,human,linguist,784', 'Wen Li,human,engineer,729 | Sol Reyes,human,gunner,547 | Sol Reyes,human,engineer,856', 'Orro Windrider,dvae,gunner,486 | Sable-and-Sable,dvae,gunner,670 | Jun Park,human,pilot,906']],
  ];
  // The share: 66 ports within three jumps of the start, on 40 five-day spells (2,640 lists of
  // officers). The draw is seeded, so this never varies; the room allowed is 3 standard deviations
  // of a fair 1 in 8.
  const all = p.play(() => {
    const ports = []; for (const sid of region(U.start, 3, 400)) for (const l of settlements(sid)) ports.push(l);
    const out = { ports: ports.length, n: 0, cooks: 0, fees: [], wages: [], spells: [], first: 0, own: 0 };
    for (let spell = 0; spell < 40; spell++) {
      G.day = spell * 5; let firsts = 0;
      for (const l of ports) for (const c of crewCands(l)) {
        out.n++;
        if (c.role === 'cook') { out.cooks++; out.fees.push(c.fee); out.wages.push(c.wage); if (c.id.endsWith('/0')) { firsts++; out.first++; if (c.sp === l.sp) out.own++; } }
      }
      out.spells.push(firsts);
    }
    G.day = 0; return out;
  });
  assert.equal(all.ports, 66); assert.ok(all.n > 7000, `officers offered: ${all.n}`);
  const mean = all.n / 8, sd = Math.sqrt(all.n * (1 / 8) * (7 / 8));
  assert.ok(Math.abs(all.cooks - mean) <= 3 * sd, `${all.cooks} cooks of ${all.n} officers; one in eight is ${mean} give or take ${Math.round(3 * sd)}`);
  // the draw looks at the port: each spell, some ports have a cook in the first berth and not all
  assert.ok(all.spells.every(n => n > 0 && n < all.ports), `ports with a cook in the first berth, by spell: ${all.spells.join(' ')}`);
  // and it has a seed of its own: the first-berth cooks are not the port's own people alone
  assert.ok(all.own < 0.8 * all.first, `${all.own} of ${all.first} first-berth cooks are the port's own people`);
  assert.ok(all.fees.every(f => f >= Math.round(p.run('ROLES.cook.fee') * 0.8) && f <= Math.round(p.run('ROLES.cook.fee') * 1.4)), 'a cook\'s fee is the usual fee varied from 0.8 to 1.4 times, as any officer\'s is');
  assert.deepEqual([...new Set(all.wages)], [p.run('ROLES.cook.wage')]);
  // Nobody else changed: the same lists, candidate for candidate.
  const now = p.play(ids => ids.map(([id, days]) => days.map((_, k) => { G.day = k * 5; return crewCands(locById(id)).map(c => [c.name, c.sp, c.role, c.fee].join(',')).join(' | '); })), WAS.map(([id, days]) => [id, days]));
  // a berth is the same all through a five-day spell
  const spell = p.play(ids => [5, 6, 9.5].map(d => { G.day = d; return ids.map(id => crewCands(locById(id))); }), WAS.map(([id]) => id));
  assert.deepEqual(spell[1], spell[0], 'day 6 is day 5'); assert.deepEqual(spell[2], spell[0], 'day 9.5 is day 5');
  // each berth has its own draw: some lists have one cook, or two, not all or none alike
  const share = now.flat().map(list => list.split(' | ').filter(c => c.split(',')[2] === 'cook').length);
  assert.ok(share.some(n => n === 1 || n === 2), `cooks in each list: ${share.join(' ')}`);
  let held = 0, cooks = 0;
  WAS.forEach(([id, days], i) => days.forEach((was, k) => {
    const wasList = was.split(' | '), nowList = now[i][k].split(' | ');
    assert.equal(nowList.length, wasList.length, `${id} on day ${k * 5}: the same number of officers`);
    wasList.forEach((w, n) => {
      const [name, sp, role, fee] = nowList[n].split(','), [wname, wsp] = w.split(',');
      assert.deepEqual([name, sp], [wname, wsp], `${id} on day ${k * 5}, berth ${n}: the name and people`);
      if (role === 'cook') {
        cooks++;
        // the officer who would have stood there, at the cook's usual fee in the same proportion
        const [, , wrole, wfee] = w.split(','), usual = p.run('ROLES.cook.fee'), was = p.run(`ROLES.${wrole}.fee`);
        assert.ok(Math.abs(+fee - usual * +wfee / was) <= 1, `${id} on day ${k * 5}, berth ${n}: a cook's fee ${fee}, the officer's was ${wfee} of ${was}`);
      } else assert.equal(nowList[n], w, `${id} on day ${k * 5}, berth ${n}: role and fee`);
      held++;
    });
  }));
  assert.ok(held >= 100, `${held} candidates held`);
  assert.ok(cooks < held / 2, 'most of those held are not cooks');
});
