'use strict';
// Combat damage, one rule at a time (js/flight/combat.js): shields and armour, what firing on
// someone costs, what a kill earns, and what is left floating afterwards. Each test is named
// for its rule, as tests/stories/rules-one-at-a-time.feature lists them, and plays it directly:
// a ship in open space, with the folders up to js/flight loaded and no page.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn, close } = require('../rules');
const g = flight(), rule = ruleIn(g);

rule('A shield takes the shot first, at the weapon\'s rate against shields: an Ion Scrambler\'s 13 takes 28.6 from the shield and nothing from the armour', () => {
  const t = g.play(() => { const t = KIT.ship({ shield: 50, armor: 100 }); damage(t, WEAPONS.ion.dmg, WEAPONS.ion, null); return { shield: t.shield, armor: t.armor }; });
  close(50 - t.shield, 28.6); assert.equal(t.armor, 100);
});

rule('What the shield cannot stop goes on to the armour, at the weapon\'s rate against armour: a Mass Driver\'s 17 on a shield of 6 takes 9.8 from the armour', () => {
  const t = g.play(() => { const t = KIT.ship({ shield: 6, armor: 100 }); damage(t, WEAPONS.driver.dmg, WEAPONS.driver, null); return { shield: t.shield, armor: t.armor }; });
  assert.equal(t.shield, 0); close(100 - t.armor, 9.8);
  // with no shield at all, the whole shot lands at the rate against armour
  const bare = g.play(() => { const t = KIT.ship({ shield: 0, armor: 100 }); damage(t, 17, WEAPONS.driver, null); return 100 - t.armor; });
  close(bare, 17 * 1.4);
});

rule('The captain\'s own ship takes 60% of a hit on Easy, all of it on Medium, and 140% on Hard', () => {
  const lost = g.play(() => ['easy', 'medium', 'hard'].map(level => {
    difficulty = level; P.shield = 0; P.armor = 50;
    damage(P, 10, { sm: 1, am: 1 }, null);
    return 50 - P.armor;
  }));
  close(lost[0], 6, 'Easy'); close(lost[1], 10, 'Medium'); close(lost[2], 14, 'Hard');
  // nobody else's hull cares how hard the game is
  const other = g.play(() => { difficulty = 'hard'; const t = KIT.ship(); damage(t, 10, { sm: 1, am: 1 }, null); return 100 - t.armor; });
  assert.equal(other, 10);
});

rule('A hit from another ship switches the autopilot off', () => {
  const r = g.play(() => {
    const raider = KIT.raider(), out = {};
    F.auto = true; damage(P, 1, WEAPONS.pulse, null); out.rock = F.auto;      // a rock, or a rough gate: nobody fired
    damage(P, 1, WEAPONS.pulse, raider); out.ship = F.auto; out.said = KIT.said();
    return out;
  });
  assert.equal(r.rock, true, 'a knock from nobody leaves it on');
  assert.equal(r.ship, false);
  assert.ok(r.said.includes('Autopilot disengaged: taking fire.'), r.said.join(' / '));
});

rule('A ship whose armour reaches nothing is destroyed, and the captain\'s own is lost with a hull breach', () => {
  const r = g.play(() => {
    const t = KIT.ship({ armor: 8 }), out = {};
    damage(t, 7.9, { sm: 1, am: 1 }, null); out.holed = { dead: !!t.dead, armor: t.armor };
    damage(t, 0.2, { sm: 1, am: 1 }, null); out.gone = { dead: t.dead, gone: t.gone };
    damage(t, 50, { sm: 1, am: 1 }, null); out.after = t.armor; // a wreck takes no more harm
    P.shield = 0; damage(P, P.armor + 5, { sm: 1, am: 1 }, null);
    out.captain = { dead: F.dead, armor: P.armor, spool: F.spool, said: KIT.said().filter(t => /Hull breach/.test(t)).length };
    damage(P, 50, { sm: 1, am: 1 }, null); out.again = KIT.said().filter(t => /Hull breach/.test(t)).length;
    return out;
  });
  assert.equal(r.holed.dead, false); close(r.holed.armor, 0.1);
  assert.deepEqual(r.gone, { dead: true, gone: true });
  close(r.after, -0.1);
  assert.deepEqual(r.captain, { dead: true, armor: 0, spool: null, said: 1 });
  assert.equal(r.again, 1, 'a lost ship is lost once');
});

rule('Firing on a peaceful ship costs 4 standing and turns it hostile, with every ship of its organisation within 2,200 m', () => {
  const r = g.play(() => {
    const org = SYS(G.sys).govs[0], other = SYS(G.sys).orgs.find(id => id !== org);
    const a = KIT.ship({ x: P.x + 500 }), inside = KIT.ship({ x: a.x + 2199 }), outside = KIT.ship({ x: a.x - 2201 }), stranger = KIT.ship({ x: a.x + 100, org: other });
    const before = rep(org); F.target = a;
    damage(a, 1, WEAPONS.pulse, P);
    return { cost: before - rep(org), a: !!a.hostP, inside: !!inside.hostP, outside: !!outside.hostP, stranger: !!stranger.hostP, said: KIT.said() };
  });
  close(r.cost, 4);
  assert.deepEqual([r.a, r.inside, r.outside, r.stranger], [true, true, false, false], 'who turned hostile');
  assert.ok(r.said.some(t => /You fired on us! Weapons free!/.test(t)), r.said.join(' / '));
});

rule('A stray shot at a peaceful ship that was not the target is let off once with a warning, for 1 standing: 15 times in 100, and 30 with a Translator Matrix', () => {
  // dice: what the game's dice roll for the crew's translation; matrix: a Translator Matrix fitted;
  // aimed: the ship hit was the captain's target
  const shot = (dice, matrix, aimed) => g.play((dice, matrix, aimed) => {
    KIT.fresh();
    if (matrix) { G.p.mods.push('xlat'); syncP(); }
    const org = SYS(G.sys).govs[0], t = KIT.ship(), before = rep(org);
    F.target = aimed ? t : null; R.f = () => dice;
    damage(t, 1, WEAPONS.pulse, P);
    const first = { warned: !!t.warned, hostile: !!t.hostP, cost: +(before - rep(org)).toFixed(6), said: KIT.said().some(x => /Watch your fire, captain\. Once is an accident\./.test(x)) };
    R.f = () => 0; damage(t, 1, WEAPONS.pulse, P); // the same ship, hit again, with the kindest dice there are
    return { first, second: !!t.hostP };
  }, dice, matrix, aimed);
  const letOff = { warned: true, hostile: false, cost: 1, said: true };
  assert.deepEqual(shot(0.149, false, false).first, letOff, 'under 15 in 100');
  assert.equal(shot(0.151, false, false).first.hostile, true, 'over 15 in 100');
  assert.deepEqual(shot(0.299, true, false).first, letOff, 'under 30 in 100 with the matrix');
  assert.equal(shot(0.301, true, false).first.hostile, true, 'over 30 in 100 with the matrix');
  assert.equal(shot(0, false, true).first.hostile, true, 'a shot at the target is no accident');
  assert.equal(shot(0.149, false, false).second, true, 'once is an accident; twice is not');
});

rule('A beast shot at turns on the captain for 40 seconds, and shooting beasts or raiders costs no standing', () => {
  const r = g.play(() => {
    const beast = KIT.beast(), raider = KIT.raider({ x: P.x - 500 }), rep0 = KIT.standings();
    damage(beast, 1, WEAPONS.pulse, P); damage(raider, 1, WEAPONS.pulse, P);
    return { angry: beast.angry, hostile: hostileTo(beast, P), moved: KIT.moved(rep0), flagged: [!!beast.hostP, !!raider.hostP] };
  });
  assert.equal(r.angry, 40); assert.equal(r.hostile, true);
  assert.deepEqual(r.moved, {}); assert.deepEqual(r.flagged, [false, false]);
});

rule('A ship hit by another ship holds a grudge against it', () => {
  const r = g.play(() => {
    const a = KIT.ship(), b = KIT.raider({ x: P.x - 500 }), c = KIT.ship({ x: P.x + 900 }), out = {};
    damage(a, 1, WEAPONS.pulse, null); out.rock = a.grudge == null;
    damage(a, 1, WEAPONS.pulse, b); out.ship = a.grudge === b; out.fights = hostileTo(a, b);
    F.target = c; damage(c, 1, WEAPONS.pulse, P); out.captain = c.grudge == null; // the captain is remembered another way
    return out;
  });
  assert.deepEqual(r, { rock: true, ship: true, fights: true, captain: true });
});

rule('Destroying a raider earns 0.6 standing with each local government and every organisation there that is not evil, and a bounty of 120 to 380 cr from a ruling polity that is neither evil nor founded by a people with Closed ports', () => {
  // dice: 'least' or 'most', what the game's dice give when asked for a whole number in a range
  const kill = (dice, where) => g.play((dice, where) => {
    KIT.fresh();
    if (where === 'lawless') G.sys = region(G.sys, 6, 400).find(id => { const o = SYS(id).owner; return !isPolity(o) || ORG(o).moral === 'E' || SP[ORG(o).sp].nodock; });
    const s = SYS(G.sys), e = KIT.raider({ armor: 1 }), rep0 = KIT.standings(), c0 = G.p.credits, e0 = G.stats.earned, k0 = G.stats.kills;
    R.int = dice === 'least' ? (a => a) : ((a, b) => b);
    damage(e, 5, { sm: 1, am: 1 }, P);
    return { dead: e.dead, moved: KIT.moved(rep0), paid: G.p.credits - c0, earned: G.stats.earned - e0, kills: G.stats.kills - k0, clan: e.org,
      govs: s.govs, kind: s.orgs.filter(id => ORG(id).moral !== 'E'), evil: s.orgs.filter(id => ORG(id).moral === 'E'), owner: s.owner || null, said: KIT.said() };
  }, dice, where);
  const home = kill('least', 'home');
  assert.equal(home.dead, true); assert.equal(home.kills, 1);
  const thanked = [...new Set([...home.govs, ...home.kind])].filter(id => id !== home.clan);
  assert.ok(home.govs.length >= 1 && home.kind.length >= 1 && home.evil.length >= 1, 'the capital has a government, an honest company, and a crooked one');
  assert.deepEqual(home.moved, Object.fromEntries(thanked.map(id => [id, 0.6])));
  for (const id of home.evil) assert.ok(!(id in home.moved), `${id} is evil and does not care`);
  assert.equal(home.paid, 120, 'the least bounty'); assert.equal(home.earned, 120);
  assert.ok(home.said.some(t => /Raider destroyed\. .* bounty: 120 cr\./.test(t)), home.said.join(' / '));
  assert.equal(kill('most', 'home').paid, 380, 'the most bounty');
  const lawless = kill('most', 'lawless');
  assert.equal(lawless.dead, true); assert.equal(lawless.paid, 0, `no bounty where ${lawless.owner || 'nobody'} rules`);
  assert.ok(lawless.said.includes('Raider destroyed.'), lawless.said.join(' / '));
});

rule('Destroying any other crewed ship costs 12 standing with its organisation, and earns 3 with every polity at war with it', () => {
  const r = g.play(() => {
    const org = SYS(G.sys).govs[0], [foe, bystander] = Object.keys(U.orgs).filter(k => k !== org && isPolity(k));
    G.events.push({ id: 'test-war', type: 'war', a: foe, b: org, t: G.day - 1, sys: G.sys, text: '' });
    const t = KIT.ship({ armor: 1, hostP: true }), rep0 = KIT.standings(), k0 = G.stats.kills; // hostile already: no shot is the first
    damage(t, 5, { sm: 1, am: 1 }, P);
    return { dead: t.dead, moved: KIT.moved(rep0), org, foe, bystander, kills: G.stats.kills - k0, said: KIT.said() };
  });
  assert.equal(r.dead, true); assert.equal(r.kills, 1);
  assert.deepEqual(r.moved, { [r.org]: -12, [r.foe]: 3 });
  assert.ok(!(r.bystander in r.moved));
  assert.ok(r.said.some(t => /^You destroyed a vessel of .*\. They will remember\.$/.test(t)), r.said.join(' / '));
});

rule('The last raider of a bounty contract completes the contract', () => {
  const r = g.play(() => {
    const client = SYS(G.sys).govs[0], job = { id: 'test-bounty', type: 'bounty', owner: client, sys: G.sys, pay: 2500, left: 2, count: 2, deadline: G.day + 30, desc: 'Destroy a pack of 2 raiders.' };
    G.jobs.push(job);
    const a = KIT.raider({ armor: 1, bounty: job.id }), b = KIT.raider({ armor: 1, bounty: job.id, x: P.x - 500 }), stray = KIT.raider({ armor: 1, x: P.x + 900 });
    R.int = () => 0; // the dice give nothing: no bounty a head from the government, and nothing spilt
    const c0 = G.p.credits, out = {};
    damage(stray, 5, { sm: 1, am: 1 }, P); out.stray = { open: G.jobs.includes(job), left: job.left };
    damage(a, 5, { sm: 1, am: 1 }, P); out.first = { open: G.jobs.includes(job), left: job.left };
    damage(b, 5, { sm: 1, am: 1 }, P); out.last = { open: G.jobs.includes(job), done: G.stats.jobs, paid: G.p.credits - c0, said: KIT.said() };
    return out;
  });
  assert.deepEqual(r.stray, { open: true, left: 2 }, 'a raider who is not of the pack does not count');
  assert.deepEqual(r.first, { open: true, left: 1 });
  assert.equal(r.last.open, false); assert.equal(r.last.done, 1); assert.equal(r.last.paid, 2500);
  assert.ok(r.last.said.some(t => /^Bounty complete in .*\. \+2,500 cr\.$/.test(t)), r.last.said.join(' / '));
});

rule('A wreck spills 2 to 5 lots of cargo from a trader, 1 to 3 from a beast, and up to 3 from any other ship', () => {
  const r = g.play(() => {
    const lots = make => { const seen = new Set(); for (let i = 0; i < 300; i++) { F.picks = []; F.parts = []; kill(make(), null); seen.add(F.picks.length); } return [...seen].sort(); };
    return { trader: lots(() => KIT.ship({ role: 'trader', cargo: 'food' })), beast: lots(() => KIT.beast()), other: lots(() => KIT.ship()), raider: lots(() => KIT.raider()) };
  });
  assert.deepEqual(r.trader, [2, 3, 4, 5]); assert.deepEqual(r.beast, [1, 2, 3]);
  assert.deepEqual(r.other, [0, 1, 2, 3]); assert.deepEqual(r.raider, [0, 1, 2, 3]);
});

rule('A shot leaves at the weapon\'s speed added to the ship\'s own and flies for its range; it does the weapon\'s damage, 12% more for each gunner up to four, 110% from a patrol, and 80% from any other ship', () => {
  const r = g.play(() => {
    R.f = () => 0.5; // the guns' scatter, at its middle: dead ahead
    const W = WEAPONS.pulse, out = {};
    const shot = (src, gunners) => {
      if (gunners != null) { G.p.crew = Array.from({ length: gunners }, (_, i) => crewMember(`Gunner ${i}`, 'human', 'gunner')); syncP(); }
      F.shots = []; fire(src, 'pulse', null); return F.shots[0];
    };
    P.vx = 30; P.vy = -20; P.a = 0;
    const s = shot(P, 0);
    out.captain = { vx: s.vx, vy: s.vy, life: s.life, dmg: s.dmg, x: s.x - P.x, y: s.y - P.y, own: s.own === P };
    out.gunners = [1, 2, 4, 5].map(n => shot(P, n).dmg);
    out.patrol = shot(KIT.ship({ role: 'patrol' })).dmg; out.trader = shot(KIT.ship({ role: 'trader' })).dmg; out.raider = shot(KIT.raider()).dmg;
    out.weapon = { dmg: W.dmg, speed: W.speed, range: W.range, size: P.size };
    return out;
  });
  const W = r.weapon;
  close(r.captain.vx, W.speed + 30); close(r.captain.vy, -20); close(r.captain.life, W.range / W.speed);
  close(r.captain.x, W.size, 'it leaves from the nose'); close(r.captain.y, 0); assert.equal(r.captain.own, true);
  close(r.captain.dmg, W.dmg, 'no gunner');
  [1.12, 1.24, 1.48, 1.48].forEach((m, i) => close(r.gunners[i], W.dmg * m, `${[1, 2, 4, 5][i]} gunners`));
  close(r.patrol, W.dmg * 1.1, 'a patrol'); close(r.trader, W.dmg * 0.8, 'a trader'); close(r.raider, W.dmg * 0.8, 'a raider');
});

rule('A broken rock gives one unit of its ore for every 12 m of its radius, 0.6 of that from rich and crystal rock, and a rock with a radius over 22 m splits in two', () => {
  const broken = (radius, type) => g.play((radius, type) => {
    KIT.fresh();
    const rock = mkRoid(P.x + 900, P.y, radius, type); rock.art = false; F.roids = [rock];
    breakRoid(rock, true);
    return { picks: F.picks.map(k => [k.g, k.q]), pieces: F.roids.filter(x => x !== rock).map(x => ({ r: x.r, type: x.type })) };
  }, radius, type);
  assert.deepEqual(broken(36, 'ore').picks, [['ore', 3]]);
  assert.deepEqual(broken(36, 'ice').picks, [['water', 3]]);
  assert.deepEqual(broken(33, 'rich').picks, [['iso', 2]], '0.6 of 2.75 is 1.65, rounded up');
  assert.deepEqual(broken(66, 'crystal').picks, [['crystal', 3]], '0.6 of 5.5 is 3.3, rounded down');
  assert.deepEqual(broken(18, 'ore').picks, [['ore', 2]], '1.5, rounded up');
  assert.deepEqual(broken(4, 'rich').picks, [['iso', 1]], 'never less than one');
  const big = broken(22.5, 'ore').pieces, small = broken(22, 'ore').pieces;
  assert.equal(big.length, 2); for (const p of big) { close(p.r, 22.5 * 0.55); assert.equal(p.type, 'ore'); }
  assert.equal(small.length, 0, 'a rock of 22 m breaks up for good');
});

rule('An escort destroyed comes off the hangar\'s count', () => {
  const r = g.play(() => {
    KIT.hull('ironside');
    const before = G.p.craft, e = KIT.ship({ escort: true, org: 'escort', role: 'escort', name: 'Kestrel escort 1' });
    kill(e, null);
    return { before, after: G.p.craft, said: KIT.said() };
  });
  assert.equal(r.before, 2); assert.equal(r.after, 1);
  assert.ok(r.said.includes('Kestrel escort 1 is lost.'), r.said.join(' / '));
});
