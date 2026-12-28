'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

function voyage(code) {
  return part('port').run(`(() => {
    firstDay(newGame(424242));
    const p = G.p, gate = SYS(G.sys).locs.find(x => x.type === 'gate' && x.links.length === 1);
    ${code}
  })()`);
}

test('The lowest paid fit first, skipping incompatible and hibernating people without changing the roster', () => {
  const plan = voyage(`p.cryo = 1; p.hands = 4;
    p.crew = [['human','engineer'], ['oru','gunner'], ['human','pilot'], ['burrin','gunner'], ['gorrum','gunner']]
      .map(([sp, role]) => crewMember(sp, sp, role));
    G.jobs = [{ pax: 2, sp: 'tirrim' }, { pax: 1, sp: 'human' }];
    return sleepPlan(true);`);
  assert.deepEqual(plan.crew, ['Awake', 'Awake', 'Cryobed', 'Hibernating', 'Awake']);
  assert.equal(plan.occupied, 5);
  assert.equal(plan.hibernating, 3);
  assert.equal(plan.awake, 4);
  assert.equal(plan.rations, 1);
  assert.equal(plan.captain, false);
});

test('Crew, passengers, and captain wake once, wages continue, and ordinary meals resume', () => {
  const r = voyage(`p.cryo = 1; p.cargo = {}; G.jobs = [{ pax: 3, sp: 'human', deadline: 1000 }];
    jump(gate); finishTransit();
    const summary = F.lastTransit;
    p.cargo.food = 2; dailyTick();
    return [summary.sleep.occupied, summary.sleep.captain, summary.morale, summary.eaten,
      summary.paid === summary.days * ROLES.hand.wage, p.cargo.food, F.msgs.some(m => String(m.text).includes('rations'))];`);
  assert.deepEqual(r, [5, true, 69, 0, true, 1, false]);
});

test('Natural hibernation needs no module and cold bunks lift morale outside transit', () => {
  assert.deepEqual(voyage(`p.sp = 'burrin'; jump(gate); finishTransit();
    const t = F.lastTransit;
    p.sp = 'lhum'; p.cryo = 1; p.morale = 60; dailyTick();
    return [t.morale, t.eaten, t.sleep.hibernating, p.morale > 60, sleepPlan(false).rations, wakeMorale(sleepPlan(true)) > 0];`),
    [70, 0, 2, true, 1, true]);
});

test('Extra racks use free hold space and are sold with a pod without displacing freight or quarters', () => {
  const r = voyage(`p.credits = 50000; PORT.addQuarters(); const berths = pstats().berths;
    G.jobs = [{ type: 'deliver', qty: 8 }];
    for (let i = 0; i < 5; i++) PORT.addCryo();
    const full = PORT.addCryo();
    PORT.addPod(); PORT.addCryo(); PORT.addCryo();
    const expanded = [p.cryo, pstats().cargo]; PORT.removePod();
    const sold = [p.cryo, p.pods, pstats().cargo, cargoUsed(), pstats().berths === berths];
    PORT.addPod(); p.cargo.food++; const blocked = PORT.removePod();
    return [full, expanded, sold, blocked, p.pods, PORT.removeCryo(), p.cryo];`);
  assert.deepEqual(r, [false, [7, 20], [5, 0, 20, 20, true], false, 1, true, 4]);
});

test('Old careers can fit beds and retain deckhand origins after saving and dismissing', () => {
  const r = voyage(`delete p.cryo; delete p.handSpecies;
    applySave(JSON.parse(JSON.stringify(G)));
    const before = sleepPlan(true).awake;
    PORT.loc = { sp: 'burrin' }; PORT.hireHand(); PORT.addCryo();
    applySave(JSON.parse(JSON.stringify(G)));
    const after = sleepPlan(true); dismissHand();
    return [before, after.hibernating, after.occupied, sleepPlan(true).hibernating];`);
  assert.deepEqual(r, [1, 1, 2, 0]);
});

test('Whoever works the galley counts as working it asleep: on a jump a crate feeds 16 with a cook, 12 with a deckhand, and 8 with the galley alone, and 4 with none', () => {
  // 48 people awake: the captain is no ration, a deckhand is 1, and 47 passengers make up the rest
  const r = voyage(`const awake = () => { G.jobs = [{ pax: 47, sp: 'human', deadline: 1000 }]; return sleepPlan(true); };
    p.cryo = 0; p.crew = []; p.hands = 1; p.mods = p.mods.filter(m => m !== 'galley');
    const out = { awake: awake().awake, none: foodPerDay(true) };
    p.mods.push('galley');
    p.crew = [crewMember('human', 'human', 'cook')]; p.hands = 0; G.jobs = [{ pax: 47, sp: 'human', deadline: 1000 }];
    out.cook = [messKind(), foodPerDay(true)];
    p.crew = []; p.hands = 1; G.jobs = [{ pax: 47, sp: 'human', deadline: 1000 }];
    out.hand = [messKind(), foodPerDay(true)];
    p.hands = 0; G.jobs = [{ pax: 48, sp: 'human', deadline: 1000 }];
    out.alone = [messKind(), foodPerDay(true)];
    out.same = foodPerDay(true) === sleepPlan(true).rations;
    return out;`);
  assert.equal(r.awake, 48);
  assert.equal(r.none, 12, '48 awake at 4 a crate');
  assert.deepEqual(r.cook, ['cook', 3], '48 at 16');
  assert.deepEqual(r.hand, ['hand', 4], '48 at 12');
  assert.deepEqual(r.alone, ['galley', 6], '48 at 8');
  assert.equal(r.same, true, 'foodPerDay(true) is the plan\'s rations');
});
