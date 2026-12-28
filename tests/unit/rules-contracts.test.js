'use strict';
// Contracts, one rule at a time: what a settlement's board posts and what each contract pays
// (js/society/contracts.js), then payment and expiry (js/flight/career.js). Each test is named
// for its rule, as tests/stories/rules-one-at-a-time.feature lists them. The board is read with
// only the folders up to js/society loaded, and no ship at all; payment and expiry are played
// from a ship in open space, with those up to js/flight. Neither loads a page.
const assert = require('node:assert/strict');
const { society, flight, rule: ruleIn, close, spans } = require('../rules');
const s = society(), f = flight(), rule = ruleIn(s, f);

const tens = cr => Math.round(cr / 10) * 10;
// Every contract posted within three jumps of the start on six boards' worth of days, each with
// what the galaxy itself says of the way there (KIT.read in tests/rules.js); read once.
let posted = null;
const POSTED = () => posted || (posted = s.play(() => KIT.posted(3, [0, 5, 10, 15, 20, 25])));
const ordinary = type => { const list = POSTED().filter(j => !j.quest && j.type === type); assert.ok(list.length >= 100, `only ${list.length} ${type} contracts to check`); return list; };

rule('A board posts the same contracts whenever it is read within five days, and different ones in the next five', () => {
  const r = s.play(() => {
    // a contract's deadline counts from the day it is read: compare the days it allows instead
    const read = (l, day) => { G.day = day; return boardJobs(l).map(j => { const c = Object.assign({}, j, { allows: +(j.deadline - day).toFixed(6) }); delete c.deadline; return c; }); };
    return settlements(U.start).filter(l => !SP[l.sp].nodock).map(l => ({ board: l.id, day0: read(l, 0), again: read(l, 0), day4: read(l, 4.99), day5: read(l, 5), day9: read(l, 9.99) }));
  });
  assert.ok(r.length >= 2, `${r.length} boards in the capital system`);
  const unnamed = list => list.map(j => Object.assign({}, j, { id: null }));
  for (const b of r) {
    assert.ok(b.day0.length >= 3, b.board);
    assert.deepEqual(b.again, b.day0, b.board); assert.deepEqual(b.day4, b.day0, `${b.board}, late on the fifth day`);
    assert.deepEqual(b.day9, b.day5, `${b.board}, the next five days`);
    assert.ok(!b.day5.some(j => b.day0.some(k => k.id === j.id)), `${b.board}: the next board's contracts are new ones`);
    assert.notDeepEqual(unnamed(b.day5), unnamed(b.day0), `${b.board}: and they are different work`);
  }
});

rule('A board draws 3 to 5 contracts, and never posts one that has been taken', () => {
  const boards = new Map();
  for (const j of POSTED()) { const k = `${j.board} on day ${j.day}`; if (!boards.has(k)) boards.set(k, []); boards.get(k).push(j); }
  assert.ok(boards.size >= 300, `${boards.size} boards read`);
  const sizes = new Set();
  for (const [k, jobs] of boards) {
    const drawn = jobs.filter(j => !j.quest), quests = jobs.filter(j => j.quest);
    sizes.add(drawn.length); assert.ok(quests.length <= 1, `${k} posts ${quests.length} quests`);
    drawn.forEach(j => assert.match(j.id, new RegExp(`^${j.board.replace(/[.:]/g, '\\$&')}/${j.day / 5}/[0-4]$`), k));
  }
  assert.deepEqual([...sizes].sort(), [3, 4, 5], 'contracts on a board, as drawn');
  // sign for the second contract on a board: it goes, and the rest stay exactly as they were
  const r = s.play(() => {
    const l = settlements(U.start).find(l => !SP[l.sp].nodock), before = boardJobs(l), took = before[1];
    G.taken[took.id] = 1;
    return { before, took, after: boardJobs(l) };
  });
  assert.ok(r.before.length >= 4);
  assert.deepEqual(r.after, r.before.filter(j => j.id !== r.took.id), 'the board after one contract is taken');
  const same = j => j.type === r.took.type && j.to === r.took.to && j.sys === r.took.sys && j.pay === r.took.pay && j.desc === r.took.desc;
  assert.ok(!r.after.some(same), 'the contract taken is not offered again under another number');
});

rule('A delivery of 4 to 25 crates goes 1 to 4 jumps and pays 150 cr, 140 a jump, and a quarter of the cargo\'s base price; it is due in the gate days there plus 2.5 days a jump plus 4', () => {
  const list = ordinary('deliver');
  spans(list.map(j => j.qty), 4, 25, 'crates'); spans(list.map(j => j.jumps), 1, 4, 'jumps');
  for (const j of list) {
    assert.equal(j.hops, j.jumps, j.id);
    assert.equal(j.pay, tens(150 + 140 * j.jumps + j.qty * j.base * 0.25), `${j.id}: ${j.qty} crates of ${j.goodName}, ${j.jumps} jumps`);
    close(j.deadline - j.day, j.gateDays + 2.5 * j.jumps + 4, `${j.id}: days allowed`);
  }
});

rule('A courier run goes 2 to 6 jumps and pays 300 cr, 170 a jump, and 12 for each day the mail would take; it is due in the gate days there plus 1.8 days a jump plus 3', () => {
  const list = ordinary('courier');
  spans(list.map(j => j.jumps), 2, 6, 'jumps');
  for (const j of list) {
    assert.equal(j.hops, j.jumps, j.id); assert.equal(j.lag, j.mailDays, `${j.id}: the mail's days`);
    assert.equal(j.pay, tens(300 + 170 * j.jumps + 12 * j.mailDays), `${j.id}: ${j.jumps} jumps, ${j.mailDays} days by mail`);
    close(j.deadline - j.day, j.gateDays + 1.8 * j.jumps + 3, `${j.id}: days allowed`);
  }
});

rule('A passage for 1 to 4 passengers goes 1 to 4 jumps, pays 200 cr and 260 for each passenger for each jump, and is due when a delivery would be', () => {
  const list = ordinary('passenger');
  spans(list.map(j => j.pax), 1, 4, 'passengers'); spans(list.map(j => j.jumps), 1, 4, 'jumps');
  for (const j of list) {
    assert.equal(j.hops, j.jumps, j.id);
    assert.equal(j.pay, tens(200 + 260 * j.pax * j.jumps), `${j.id}: ${j.pax} passengers, ${j.jumps} jumps`);
    close(j.deadline - j.day, j.gateDays + 2.5 * j.jumps + 4, `${j.id}: days allowed`);
  }
});

rule('Deliveries, courier runs, and passages go only to systems where someone other than a people with Closed ports has settled', () => {
  // the boards within three jumps of the Quiet's home: most have a system of the Quiet alone in reach
  const r = s.play(() => {
    const quietAlone = id => { const there = SYS(id).locs.filter(x => x.settle); return there.length > 0 && there.every(x => SP[x.sp].nodock); };
    const out = { boards: 0, tempted: 0, jobs: [] };
    for (const sid of region(U.homeworld.quiet.id, 3, 200)) for (const l of settlements(sid)) {
      if (SP[l.sp].nodock) continue;
      out.boards++;
      if ([...bfs(l.sys, 6, 400)].some(([id, h]) => h >= 1 && h <= 4 && quietAlone(id))) out.tempted++;
      for (const day of [0, 5, 10, 15, 20, 25]) { G.day = day; for (const j of boardJobs(l)) if (!j.quest && ['deliver', 'courier', 'passenger'].includes(j.type)) out.jobs.push(KIT.read(l, j)); }
    }
    return out;
  });
  assert.ok(r.tempted >= 5, `${r.tempted} of ${r.boards} boards have a system of the Quiet alone within four jumps`);
  assert.ok(r.jobs.length >= 100, `${r.jobs.length} contracts to check`);
  for (const j of r.jobs.concat(POSTED().filter(j => !j.quest && ['deliver', 'courier', 'passenger'].includes(j.type)))) {
    assert.ok(j.toPeoples.some(sp => sp !== 'quiet'), `${j.id} goes to ${j.toSys}, settled by ${j.toPeoples.join(', ')}`);
  }
});

rule('A bounty is on 2 to 5 raiders, in a system within 3 jumps where raiders are common; it pays 1,200 cr and 650 a raider, and is due in the gate days there plus 12', () => {
  const list = ordinary('bounty');
  spans(list.map(j => j.count), 2, 5, 'raiders');
  assert.equal(Math.max(...list.map(j => j.jumps)), 3, 'the farthest pack');
  for (const j of list) {
    assert.ok(j.jumps <= 3, j.id); assert.ok(j.toPirate > 0.2, `${j.id}: raiders in ${j.toSys} are not common (${j.toPirate})`);
    assert.equal(j.toQuiet, false, `${j.id}: the Quiet keep their own peace`); assert.equal(j.target, j.toRaiders, `${j.id}: the local raiders`);
    assert.equal(j.pay, 1200 + 650 * j.count, j.id);
    close(j.deadline - j.day, j.gateDays + 12, `${j.id}: days allowed`);
  }
});

rule('A bounty on the board\'s own system ends "They\'ll find you when you leave the dock.", and any other ends "They\'ll find you when you arrive."', () => {
  const list = ordinary('bounty'), own = list.filter(j => j.sys === j.boardSys), other = list.filter(j => j.sys !== j.boardSys);
  assert.ok(own.length >= 1 && other.length >= 1, `${own.length} bounties on the board's own system, ${other.length} on another`);
  for (const j of own) assert.match(j.desc, /They'll find you when you leave the dock\.$/, `${j.id}: on its own system`);
  for (const j of other) assert.match(j.desc, /They'll find you when you arrive\.$/, `${j.id}: on another system`);
});

rule('A mining contract asks for 10 to 30 units of Raw Ore or Water Ice, or 3 to 8 of Lattice Crystal or Rare Isotopes, brought to the board that posted it within 15 days, and pays 1.9 times their base price', () => {
  const list = ordinary('mining'), common = list.filter(j => ['Raw Ore', 'Water Ice'].includes(j.goodName)), rare = list.filter(j => ['Lattice Crystal', 'Rare Isotopes'].includes(j.goodName));
  assert.equal(common.length + rare.length, list.length, [...new Set(list.map(j => j.goodName))].join(', '));
  assert.deepEqual([...new Set(list.map(j => j.goodName))].sort(), ['Lattice Crystal', 'Rare Isotopes', 'Raw Ore', 'Water Ice']);
  spans(common.map(j => j.qty), 10, 30, 'units of ore or water'); spans(rare.map(j => j.qty), 3, 8, 'units of crystal or isotopes');
  for (const j of list) {
    assert.equal(j.to, j.board, `${j.id}: brought back to the board`);
    assert.equal(j.pay, tens(Math.round(j.qty * j.base * 1.9)), `${j.id}: ${j.qty} of ${j.goodName}`);
    close(j.deadline - j.day, 15, `${j.id}: days allowed`);
  }
});

rule('A survey asks for 2 or 3 unscanned worlds in a system 1 to 4 jumps away; it pays 700 cr, 420 a world, and 500 more in unclaimed space, and is due in the gate days there plus 16', () => {
  const list = ordinary('survey');
  spans(list.map(j => j.need), 2, 3, 'worlds'); spans(list.map(j => j.jumps), 1, 4, 'jumps');
  assert.ok(list.some(j => !j.toOwner) && list.some(j => j.toOwner), 'surveys in claimed space and in unclaimed space');
  for (const j of list) {
    assert.equal(j.need, Math.min(3, j.toUnscanned), `${j.id}: ${j.toUnscanned} unscanned worlds there`);
    assert.equal(j.pay, tens(700 + 420 * j.need + (j.toOwner ? 0 : 500)), `${j.id}: ${j.need} worlds, ${j.toOwner ? 'claimed' : 'unclaimed'}`);
    close(j.deadline - j.day, j.gateDays + 16, `${j.id}: days allowed`);
  }
  // scan all but one of a survey's worlds, and no board asks for that system again
  const one = list.find(j => j.day === 0);
  const after = s.play(one => {
    const worlds = SYS(one.sys).locs.filter(p => p.type === 'planet');
    worlds.slice(1).forEach(p => { G.surveyed[p.id] = 0; });
    return { worlds: worlds.length, asked: KIT.posted(3, [0]).filter(j => j.type === 'survey' && j.sys === one.sys).length };
  }, one);
  assert.ok(after.worlds >= 2); assert.equal(after.asked, 0, `${one.sys} has one unscanned world left`);
});

rule('Every contract\'s pay is rounded to the nearest 10 cr', () => {
  const all = POSTED();
  assert.ok(all.length > 1500 && all.some(j => j.quest), `${all.length} contracts`);
  for (const j of all) assert.ok(j.pay > 0 && j.pay % 10 === 0, `${j.id} pays ${j.pay}`);
});

rule('A board within 6 jumps of a black hole\'s station, a derelict adrift by a neutron star, the Vesperi\'s hall, or a multiple star with two gates posts a quest there on 7 boards in 10, and always the same quest', () => {
  const BOARDS = 60; // five days each: 300 days of postings
  const r = s.play(n => {
    const out = [];
    for (const sid of region(U.start, 3, 400)) for (const l of settlements(sid)) {
      const reach = bfs(l.sys, 6, 400), seen = [];
      for (let b = 0; b < n; b++) { const j = questJob(l, b, reach); if (j) seen.push({ id: j.id === `${l.id}/${b}/q`, what: `${j.quest} at ${j.to || j.loc || j.sys}`, jumps: hops(l.sys, j.to ? locById(j.to).sys : j.sys), own: (j.to ? locById(j.to).sys : j.sys) === l.sys }); }
      out.push({ board: l.id, seen });
    }
    // shown the galaxy out to eight jumps, the capital's boards still post nothing beyond six
    let beyond = 0;
    for (const sid of region(U.start, 1, 400)) for (const l of settlements(sid)) {
      const wide = bfs(l.sys, 8, 4000);
      for (let b = 0; b < 12; b++) { const j = questJob(l, b, wide); if (j && hops(l.sys, j.to ? locById(j.to).sys : j.sys) > 6) beyond++; }
    }
    // a quest taken is not posted again, and the board's ordinary contracts stay as they were
    const l = settlements(U.start).find(l => boardJobs(l).some(j => j.quest)), before = boardJobs(l), q = before.find(j => j.quest);
    G.taken[q.id] = 1;
    return { boards: out, beyond, before, after: boardJobs(l), took: q.id };
  }, BOARDS);
  const quested = r.boards.filter(b => b.seen.length);
  assert.ok(quested.length >= 50, `${quested.length} of ${r.boards.length} boards have a quest to post`);
  let posted = 0;
  for (const b of quested) {
    posted += b.seen.length;
    assert.equal(new Set(b.seen.map(q => q.what)).size, 1, `${b.board} posts ${[...new Set(b.seen.map(q => q.what))].join(' and ')}`);
    for (const q of b.seen) { assert.ok(q.id); assert.ok(q.jumps >= 1 && q.jumps <= 6 && !q.own, `${b.board}: ${q.what} is ${q.jumps} jumps off`); }
  }
  assert.equal(Math.max(...quested.map(b => b.seen[0].jumps)), 6, 'the farthest quest'); assert.equal(r.beyond, 0, 'quests more than six jumps off');
  const share = posted / (quested.length * BOARDS);
  assert.ok(Math.abs(share - 0.7) < 0.03, `${(share * 100).toFixed(1)}% of ${quested.length * BOARDS} boards carried the quest`);
  assert.deepEqual(r.after, r.before.filter(j => j.id !== r.took));
});

rule('A quest pays 1,500 cr and 380 a jump to carry a researcher to a black hole\'s station, 1,300 and 340 to carry a historian to the Vesperi, 1,700 and 300 to inspect a derelict, and 600, 450 a sun, and 260 a jump for a tour of a multiple star', () => {
  // the nearest place of each kind within sixteen jumps of the start, and a board that posts its quest
  const r = s.play(() => {
    const place = {
      well: [a => starOf(a) && starOf(a).cls === 'BH', sy => sy.locs.some(x => x.well)],
      inspect: [a => starOf(a) && starOf(a).cls === 'NS', sy => sy.locs.some(x => x.drift)],
      elders: [a => starOf(a) && starOf(a).cls === 'WD', sy => sy.locs.some(x => x.stype === 'elderhold')],
      tour: [a => starOf(a) && !!starOf(a).comps, sy => sy.suns.length > 1 && sy.locs.filter(x => x.type === 'gate').length >= 2]
    };
    const board = (kind, target) => {
      for (const [near, h] of bfs(target, 6, 400)) if (h >= 1) for (const l of settlements(near)) {
        const reach = bfs(l.sys, 6, 400);
        for (let b = 0; b < 12; b++) { G.day = b * 5; const j = questJob(l, b, reach); if (!j) continue; if (j.quest !== kind) break; return KIT.read(l, j); } // a board keeps to one quest: if it is another, try the next board
      }
      return null;
    };
    const out = {};
    for (const [id] of bfs(U.start, 16, 4000)) for (const kind in place) {
      if (out[kind] || !place[kind][0](stub(id)) || !place[kind][1](SYS(id))) continue;
      out[kind] = board(kind, id);
    }
    G.day = 0;
    return out;
  });
  for (const kind of ['well', 'elders', 'inspect', 'tour']) assert.ok(r[kind], `no board within sixteen jumps of the start posts the ${kind} quest`);
  const { well, elders, inspect, tour } = r;
  assert.equal(well.pay, tens(1500 + 380 * well.jumps), `a researcher, ${well.jumps} jumps`); assert.equal(well.type, 'passenger'); assert.match(well.desc, /a researcher, to .* in orbit round the black hole/);
  assert.equal(elders.pay, tens(1300 + 340 * elders.jumps), `a historian, ${elders.jumps} jumps`); assert.equal(elders.type, 'passenger'); assert.match(elders.desc, /a historian, to .* to hear the ancient Vesperi/);
  assert.equal(inspect.pay, tens(1700 + 300 * inspect.jumps), `a derelict, ${inspect.jumps} jumps`); assert.equal(inspect.type, 'inspect');
  assert.equal(tour.suns, tour.toSuns); assert.ok(tour.suns === 2 || tour.suns === 3);
  assert.equal(tour.pay, tens(600 + 450 * tour.suns + 260 * tour.jumps), `a tour of ${tour.suns} suns, ${tour.jumps} jumps`); assert.equal(tour.type, 'tour');
  for (const j of [well, elders, inspect, tour]) assert.equal(j.hops, j.jumps, j.id);
});

rule('A completed contract pays in full, earns 4 standing with its client, and is counted among the contracts done', () => {
  const r = f.play(() => {
    const client = SYS(G.sys).govs[0], job = { id: 'test-run', type: 'courier', owner: client, pay: 1990, deadline: G.day + 30, desc: 'Carry a sealed message.' };
    const other = { id: 'test-other', type: 'courier', owner: client, pay: 500, deadline: G.day + 30, desc: 'Another.' }, stranger = Object.assign({}, job);
    G.jobs.push(job, other);
    const before = { credits: G.p.credits, standing: rep(client), done: G.stats.jobs, earned: G.stats.earned };
    completeJob(stranger, 'Not on the books.'); const untouched = G.p.credits === before.credits && G.jobs.length === 2; // only a contract the captain holds
    completeJob(job, 'Contract complete at the far end.');
    return { untouched, paid: G.p.credits - before.credits, standing: rep(client) - before.standing, done: G.stats.jobs - before.done, earned: G.stats.earned - before.earned,
      left: G.jobs.map(j => j.id), said: KIT.said(), log: G.log[0].text };
  });
  assert.equal(r.untouched, true);
  assert.deepEqual([r.paid, r.done, r.earned], [1990, 1, 1990]); close(r.standing, 4);
  assert.deepEqual(r.left, ['test-other']);
  assert.ok(r.said.includes('Contract complete at the far end. +1,990 cr.'), r.said.join(' / ')); assert.equal(r.log, 'Contract complete at the far end. +1,990 cr.');
});

rule('A contract past its deadline is struck off at the next day\'s reckoning, and costs 4 standing with its client', () => {
  const r = f.play(() => {
    const client = SYS(G.sys).govs[0], job = { id: 'test-late', type: 'deliver', owner: client, good: 'food', qty: 2, pay: 720, deadline: G.day + 3, desc: 'Haul 2 crates of sealed food staples.' };
    G.jobs.push(job); G.p.credits = 1000; G.p.cargo = { food: 20 };
    const standing = rep(client), out = {};
    G.day = job.deadline; dailyTick(); out.onTheDay = { held: G.jobs.includes(job), standing: rep(client) - standing };
    G.day = job.deadline + 0.5; out.between = G.jobs.includes(job); // nothing is struck off between reckonings
    G.day = job.deadline + 1; dailyTick();
    out.after = { held: G.jobs.includes(job), standing: rep(client) - standing, paid: G.p.credits > 1000, said: KIT.said(), log: G.log.map(e => e.text) };
    return out;
  });
  assert.deepEqual(r.onTheDay, { held: true, standing: 0 }, 'on the day itself there is still time'); assert.equal(r.between, true);
  assert.equal(r.after.held, false); close(r.after.standing, -4); assert.equal(r.after.paid, false);
  const told = 'Contract expired: Haul 2 crates of sealed food staples.';
  assert.ok(r.after.said.includes(told), r.after.said.join(' / ')); assert.ok(r.after.log.includes(told));
});

// ---------- a bounty's pack, in the flight (js/flight/arrive.js, combat.js) ----------
// A bounty on the system one gate from the ship, with `left` of its raiders still owed. A job
// from a board carries no mark of ours: the game keeps its own count of the pack it has put out.
f.run(`const BOUNTY = {
  job(over = {}) {
    const sid = links(G.sys)[0].to, j = Object.assign({ id: 'test-bounty', type: 'bounty', owner: SYS(G.sys).govs[0], sys: sid, count: 5, left: 5, pay: 4450,
      deadline: G.day + 30, target: raiderOrg(SYS(sid)), desc: 'Destroy a pack of 5 raiders.' }, over);
    G.jobs.push(j); return j;
  },
  pack: j => F.ents.filter(e => e.bounty === j.id)
};`);

rule('Every entry to a bounty\'s system puts out the raiders still owed, 2,500 to 5,000 from the system\'s centre and with their armour whole', () => {
  const r = f.play(() => {
    const j = BOUNTY.job({ left: 3 }), from = G.sys, out = [];
    for (let i = 0; i < 12; i++) {
      enterSystem(j.sys, from);
      out.push(BOUNTY.pack(j).map(e => ({ d: Math.hypot(e.x, e.y), whole: e.armor === e.maxArmor && e.armor > 0 && e.shield === e.maxShield })));
      if (i === 5) j.left = 2; // one was destroyed meanwhile: the next entry owes two
    }
    return out;
  });
  assert.deepEqual(r.map(p => p.length), [3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2], 'raiders out on each entry');
  const all = r.flat(), far = all.map(e => e.d);
  assert.ok(Math.min(...far) >= 2500, `the nearest raider is ${Math.min(...far).toFixed(0)} from the centre`);
  assert.ok(Math.max(...far) <= 5000, `the farthest raider is ${Math.max(...far).toFixed(0)} from the centre`);
  assert.ok(all.every(e => e.whole), 'every raider has its armour whole');
});

rule('The first time a pack is put out on arrival the note reads "Bounty target located in <system>. Marked red on radar.", and every time after it reads "Bounty target still in <system>: N left. Marked red on radar."', () => {
  const r = f.play(() => {
    const j = BOUNTY.job({ left: 3 }), from = G.sys, name = SYS(j.sys).name, said = [];
    F.msgs = []; enterSystem(j.sys, from); said.push(KIT.said());
    j.left = 2; F.msgs = []; enterSystem(j.sys, from); said.push(KIT.said());
    return { name, said };
  });
  const bounty = list => list.filter(t => /^Bounty target/.test(t));
  assert.deepEqual(bounty(r.said[0]), [`Bounty target located in ${r.name}. Marked red on radar.`], 'the first entry');
  assert.deepEqual(bounty(r.said[1]), [`Bounty target still in ${r.name}: 2 left. Marked red on radar.`], 'the next');
});

rule('A bounty that is done, abandoned, or lapsed puts out no raiders', () => {
  const r = f.play(() => {
    const from = G.sys, sid = links(G.sys)[0].to, out = {};
    const done = BOUNTY.job({ id: 'done', left: 1 }); completeJob(done, 'done'); // paid, and off the list
    const gone = BOUNTY.job({ id: 'gone' }); abandonJob('gone');
    const late = BOUNTY.job({ id: 'late', deadline: G.day - 0.5 }); // past its deadline, and not yet struck off at the day's reckoning
    enterSystem(sid, from);
    for (const j of [done, gone, late]) out[j.id] = BOUNTY.pack(j).length;
    return { out, held: G.jobs.map(j => j.id) };
  });
  assert.deepEqual(r.held, ['late'], 'the lapsed one is still on the list when the ship arrives');
  assert.deepEqual(r.out, { done: 0, gone: 0, late: 0 }, 'raiders out for each');
});

rule('A marked raider destroyed by any ship takes 1 off what its bounty still owes, and the last one completes the contract', () => {
  const r = f.play(() => {
    const j = BOUNTY.job({ left: 3, count: 3, sys: G.sys }), patrol = KIT.ship({ x: P.x + 900 }), out = {};
    const raider = () => KIT.raider({ armor: 1, bounty: j.id, x: P.x - 900 });
    const a = raider(), b = raider(), c = raider();
    damage(a, 5, { sm: 1, am: 1 }, patrol); out.patrol = { dead: a.dead, left: j.left, open: G.jobs.includes(j) };
    damage(b, 5, { sm: 1, am: 1 }, P); out.captain = { dead: b.dead, left: j.left, open: G.jobs.includes(j) };
    damage(c, 5, { sm: 1, am: 1 }, patrol); out.last = { dead: c.dead, open: G.jobs.includes(j), done: G.stats.jobs };
    return out;
  });
  assert.deepEqual(r.patrol, { dead: true, left: 2, open: true }, 'destroyed by a patrol');
  assert.deepEqual(r.captain, { dead: true, left: 1, open: true }, 'destroyed by the captain');
  assert.deepEqual(r.last, { dead: true, open: false, done: 1 }, 'the last, by a patrol');
});
