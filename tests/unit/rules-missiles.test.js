'use strict';
// Missiles and flak, one rule at a time (js/flight/missiles.js, flak.js, and the Seeker launcher
// in combat.js): from the launcher to the blast. Each test is named for its rule, as
// tests/stories/rules-one-at-a-time.feature lists them, and plays it directly: a ship in open
// space, with the folders up to js/flight loaded and no page.
const assert = require('node:assert/strict');
const { flight, rule: ruleIn, close } = require('../rules');
const g = flight(), rule = ruleIn(g);
const SIZES = ['light', 'medium', 'heavy'];

rule('A missile leaves the nose at its size\'s speed added to the launcher\'s own, 620 m/s light, 520 medium, and 420 heavy, with 5 seconds of fuel', () => {
  const r = g.play(sizes => {
    P.vx = 30; P.vy = -10; P.a = 0;
    return sizes.map(size => { const m = launchMissile(P, { size, wh: 'conv' }); return { vx: m.vx, vy: m.vy, life: m.life, ahead: m.x - P.x, abeam: m.y - P.y, size: P.size }; });
  }, SIZES);
  [620, 520, 420].forEach((speed, i) => {
    close(r[i].vx, speed + 30, SIZES[i]); close(r[i].vy, -10, SIZES[i]); assert.equal(r[i].life, 5);
    close(r[i].ahead, r[i].size, 'it leaves from the nose'); close(r[i].abeam, 0);
  });
});

rule('A missile does its size\'s damage of 35, 90, or 220, times 4 with a nuclear warhead and 10 with antimatter; a nuclear blast reaches 250, 340, or 450 m, and an antimatter one twice that', () => {
  const r = g.play(sizes => Object.fromEntries(['conv', 'nuke', 'anti'].map(wh => [wh, sizes.map(size => { const m = launchMissile(P, { size, wh }); return [m.dmg, m.blast]; })])), SIZES);
  assert.deepEqual(r.conv, [[35, 0], [90, 0], [220, 0]], 'conventional: no blast');
  assert.deepEqual(r.nuke, [[140, 250], [360, 340], [880, 450]], 'nuclear');
  assert.deepEqual(r.anti, [[350, 500], [900, 680], [2200, 900]], 'antimatter');
});

rule('A salvo fires one missile from each tube, or as many as the magazine still holds, 0.25, 0.35, or 0.5 seconds apart by size, and the launcher is ready 1.5, 2, or 3 seconds after the last', () => {
  const dt = 1 / 200;
  const salvo = (hull, aboard) => g.play((hull, aboard, dt) => {
    KIT.fresh(); KIT.hull(hull);
    G.p.mag = { 'conv-u': aboard }; G.p.msel = 'conv-u';
    const L = launcher(), out = { size: L.size, tubes: L.tubes, fired: fireSalvo(), atOnce: F.mis.length, left: G.p.mag['conv-u'] || 0, kept: 'conv-u' in G.p.mag, away: [0], early: null, ready: null };
    G.p.mag['conv-u'] = 99; // plenty for the next salvo: when will the launcher take it?
    for (let i = 1, flown = 1; i * dt < 8 && out.ready == null; i++) {
      missileTick(dt);
      const queued = F.launchQ.length;
      while (flown < out.fired - queued) { out.away.push(i * dt); flown++; }
      if (flown === out.fired && fireSalvo()) out.ready = i * dt; else if (flown === out.fired) out.early = i * dt;
    }
    return out;
  }, hull, aboard, dt);
  const check = (hull, aboard, size, fired, gap, reload) => {
    const s = salvo(hull, aboard), why = `${hull} with ${aboard} aboard`;
    assert.equal(s.size, size, why); assert.equal(s.fired, fired, why); assert.equal(s.atOnce, 1, `${why}: the first leaves at once`);
    assert.equal(s.left, aboard - fired, why);
    s.away.forEach((t, i) => assert.ok(Math.abs(t - i * gap) <= dt + 1e-9, `${why}: tube ${i + 1} fired at ${t} s, not ${i * gap}`));
    const last = (fired - 1) * gap;
    assert.ok(s.ready >= last + reload - 1e-9 && s.ready <= last + reload + dt + 1e-9, `${why}: ready at ${s.ready} s, not ${last + reload}`);
    return s;
  };
  assert.equal(check('skiff', 4, 'light', 1, 0.25, 1.5).tubes, 1);
  assert.equal(check('pelican', 6, 'light', 2, 0.25, 1.5).tubes, 2);
  assert.equal(check('atlas', 12, 'medium', 2, 0.35, 2).tubes, 2);
  assert.equal(check('ironside', 32, 'heavy', 4, 0.5, 3).tubes, 4);
  const short = check('ironside', 3, 'heavy', 3, 0.5, 3);
  assert.equal(short.tubes, 4); assert.equal(short.kept, false, 'a kind that has run out leaves the magazine');
});

rule('Nothing fires from an empty magazine, in port, while the hyperdrive spools, or before the launcher is ready', () => {
  const r = g.play(() => {
    const out = {}, tried = () => [fireSalvo(), F.mis.length + F.launchQ.length, magCount()]; // fired, missiles away, missiles aboard
    G.p.mag = {}; out.empty = tried(); out.said = KIT.said();
    G.p.mag = { 'conv-u': 3 };
    G.mode = 'dock'; out.port = tried(); G.mode = 'fly';
    F.spool = { t: 0 }; out.spool = tried(); F.spool = null;
    out.first = tried(); out.reloading = tried();
    return out;
  });
  assert.deepEqual(r.empty, [0, 0, 0]); assert.ok(r.said.includes('Magazine empty. Outfitters sell light missiles.'), r.said.join(' / '));
  assert.deepEqual(r.port, [0, 0, 3]); assert.deepEqual(r.spool, [0, 0, 3]);
  assert.deepEqual(r.first, [1, 1, 2], 'in open space, loaded, and ready, it fires');
  assert.deepEqual(r.reloading, [0, 1, 2]);
});

rule('A salvo of a kind that has run out uses the next kind aboard, and B steps through the kinds aboard in order', () => {
  const r = g.play(() => {
    const out = {};
    G.p.mag = { 'nuke-u': 2, 'conv-g': 1 }; G.p.msel = 'conv-u'; // the unguided conventional ones are gone
    out.fired = fireSalvo(); out.now = G.p.msel; out.missile = { wh: F.mis[0].wh, guided: F.mis[0].guided }; out.left = Object.assign({}, G.p.mag);
    G.p.mag = { 'anti-u': 3, 'conv-u': 1, 'nuke-g': 2 }; G.p.msel = 'conv-u'; F.msgs = [];
    out.steps = [1, 2, 3, 4].map(() => { cycleMissile(); return G.p.msel; }); out.said = KIT.said();
    G.p.mag = {}; F.msgs = []; cycleMissile(); out.none = KIT.said();
    return out;
  });
  assert.equal(r.fired, 1); assert.equal(r.now, 'conv-g'); assert.deepEqual(r.missile, { wh: 'conv', guided: true }); assert.deepEqual(r.left, { 'nuke-u': 2 });
  assert.deepEqual(r.steps, ['nuke-g', 'anti-u', 'conv-u', 'nuke-g']);
  assert.deepEqual(r.said.slice(0, 3), ['Missiles: guided nuclear (2 aboard).', 'Missiles: unguided antimatter (3 aboard).', 'Missiles: unguided conventional (1 aboard).']);
  assert.deepEqual(r.none, ['Magazine empty.']);
});

rule('A guided missile makes three course corrections and no more, each of at most 0.6 seconds at 3.5 radians a second, and an unguided missile makes none', () => {
  const dt = 1 / 120;
  const r = g.play(dt => {
    // the target starts dead astern of the missile, then jinks from side to side every second
    const t = KIT.raider({ x: P.x - 4000, y: P.y + 100 });
    const m = launchMissile(P, { size: 'light', wh: 'conv', guided: true, tgt: t }), heading = x => Math.atan2(x.vy, x.vx);
    const out = { had: m.burns, corrections: 0, fastest: 0, longest: 0, speed: [hyp(m.vx, m.vy)], spentAfter: null, strayed: 0 };
    let burning = 0, held = null;
    for (let i = 0; i < 120 * 9; i++) {
      if (i && i % 120 === 0) t.y = P.y + (i / 120 % 2 ? -4000 : 4000);
      const h0 = heading(m), b0 = m.burns;
      steer(m, dt);
      if (m.burns < b0) out.corrections++;
      out.fastest = Math.max(out.fastest, Math.abs(angNorm(heading(m) - h0)) / dt);
      burning = m.burnT > 0 ? burning + dt : 0; out.longest = Math.max(out.longest, burning);
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (held != null) out.strayed = Math.max(out.strayed, Math.abs(angNorm(heading(m) - held)));
      else if (m.burns === 0 && m.burnT <= 0) { held = heading(m); out.spentAfter = i * dt; }
    }
    out.speed.push(hyp(m.vx, m.vy)); out.left = m.burns;
    // an unguided missile fired past the same ship
    F.mis = []; t.x = P.x + 1500; t.y = P.y + 600;
    const u = launchMissile(P, { size: 'light', wh: 'conv', guided: false, tgt: t }), u0 = heading(u);
    out.unguided = { had: u.burns, target: u.tgt, turned: 0 };
    for (let i = 0; i < 120 * 2; i++) { missileTick(dt); out.unguided.turned = Math.max(out.unguided.turned, Math.abs(angNorm(heading(u) - u0))); }
    return out;
  }, dt);
  assert.equal(r.had, 3); assert.equal(r.corrections, 3); assert.equal(r.left, 0);
  close(r.fastest, 3.5, 'the fastest it swung, in radians a second');
  assert.ok(Math.abs(r.longest - 0.6) <= dt + 1e-9, `the longest correction took ${r.longest} s`);
  assert.ok(r.spentAfter != null && r.spentAfter < 4, 'three corrections were spent on the first three jinks');
  assert.equal(r.strayed, 0, 'after the third it flies straight on, whatever the target does');
  close(r.speed[1], r.speed[0], 'a correction turns the missile; it does not slow it');
  assert.deepEqual(r.unguided, { had: 0, target: null, turned: 0 });
});

rule('A guided missile steers for where a moving target will be, not where it is', () => {
  const r = g.play(() => {
    const out = {};
    // by the sums: a target 1,000 m abeam crossing at 300 m/s, a missile at 600 m/s
    out.lead = interceptHeading({ x: 0, y: 0 }, { x: 0, y: 1000, vx: 300, vy: 0 }, 600);
    out.still = interceptHeading({ x: 0, y: 0 }, { x: 0, y: 1000, vx: 0, vy: 0 }, 600);
    // and in flight: two missiles fired straight at a ship crossing ahead, one guided and one not
    const flown = guided => {
      KIT.fresh();
      const dt = 1 / 120, t = KIT.raider({ x: P.x + 1500, y: P.y, vx: 0, vy: 200 });
      const m = launchMissile(P, { size: 'light', wh: 'conv', dmg: 50, guided, tgt: t, a: 0 }), had = m.burns;
      for (let i = 0; i < 120 * 9 && F.mis.length; i++) { t.x += t.vx * dt; t.y += t.vy * dt; missileTick(dt); }
      return { hurt: 100 - t.armor, corrections: had - m.burns, burnt: !!m.burnt };
    };
    out.guided = flown(true); out.unguided = flown(false);
    return out;
  });
  close(r.lead, Math.PI / 3, 'it aims 30 degrees ahead of the target'); close(r.still, Math.PI / 2, 'straight at a target standing still');
  assert.deepEqual(r.guided, { hurt: 50, corrections: 1, burnt: false }, 'the guided missile met the ship, with one correction');
  assert.deepEqual(r.unguided, { hurt: 0, corrections: 0, burnt: true }, 'the unguided one passed astern and burnt out');
});

rule('A missile strikes the first ship within 1.3 times that ship\'s size plus 6 m; a guided missile with a living target strikes only that ship, and no missile strikes its own launcher', () => {
  const r = g.play(() => {
    const out = {};
    // a Pelican is 20 across: a missile strikes it from 1.3 x 20 + 6 = 32 m
    const from = dist => {
      KIT.fresh();
      const t = KIT.raider({ hull: 'pelican', x: P.x + 2000 }), m = launchMissile(P, { size: 'light', wh: 'conv', dmg: 50 });
      m.x = t.x - dist; m.y = t.y; m.vx = 1; m.vy = 0;
      missileTick(1e-6);
      return { size: t.size, hurt: 100 - t.armor };
    };
    out.inside = from(31.9); out.outside = from(32.1);
    // a guided missile flies through a bystander on its way to its target
    const dt = 1 / 120, fly = () => { for (let i = 0; i < 120 * 9 && F.mis.length; i++) missileTick(dt); };
    KIT.fresh();
    let bystander = KIT.raider({ x: P.x + 1000 }), target = KIT.raider({ x: P.x + 2500 }), escort = KIT.ship({ escort: true, org: 'escort', role: 'escort', x: P.x + 500 });
    launchMissile(P, { size: 'light', wh: 'conv', dmg: 50, guided: true, tgt: target }); fly();
    out.guided = { bystander: 100 - bystander.armor, target: 100 - target.armor, escort: 100 - escort.armor };
    // the same shot at a target already dead: it strikes whoever is in the way
    target.dead = true;
    launchMissile(P, { size: 'light', wh: 'conv', dmg: 50, guided: true, tgt: target }); fly();
    out.orphan = { bystander: 100 - bystander.armor, escort: 100 - escort.armor };
    // a missile sits inside its launcher's own reach as it leaves the tube
    KIT.fresh();
    const launcher = KIT.raider(), m = launchMissile(launcher, { size: 'light', wh: 'conv' });
    missileTick(1e-6);
    out.own = { reach: launcher.size * 1.3 + 6, from: hyp(m.x - launcher.x, m.y - launcher.y), hurt: 100 - launcher.armor, flying: m.life > 0 && !m.dud };
    return out;
  });
  assert.equal(r.inside.size, 20);
  assert.equal(r.inside.hurt, 50, 'from 31.9 m'); assert.equal(r.outside.hurt, 0, 'from 32.1 m');
  assert.deepEqual(r.guided, { bystander: 0, target: 50, escort: 0 });
  assert.deepEqual(r.orphan, { bystander: 50, escort: 0 }, 'the captain\'s missiles never strike an escort');
  assert.ok(r.own.from < r.own.reach); assert.equal(r.own.hurt, 0); assert.equal(r.own.flying, true);
});

rule('A conventional warhead arms 60 m from where it was launched and a nuclear or antimatter one 300 m; before that it breaks up and hurts nobody', () => {
  // a missile doing 50 meets a ship this far from where it left the captain's tube
  const at = (size, wh, dist) => g.play((size, wh, dist) => {
    KIT.fresh();
    const t = KIT.raider({ x: P.x + dist, armor: 5000 }), m = launchMissile(P, { size, wh, dmg: 50 });
    m.x = t.x; m.y = t.y;
    detonate(m, t);
    return { dud: !!m.dud, hurt: 5000 - t.armor, spent: m.life <= 0, told: KIT.said().includes('The missile hadn\'t armed: it broke up harmlessly.') };
  }, size, wh, dist);
  const dud = { dud: true, hurt: 0, spent: true, told: true };
  const live = { dud: false, hurt: 50, spent: true, told: false };
  assert.deepEqual(at('light', 'conv', 59), dud); assert.deepEqual(at('light', 'conv', 61), live);
  assert.deepEqual(at('medium', 'nuke', 299), dud); assert.deepEqual(at('medium', 'nuke', 301), live);
  assert.deepEqual(at('heavy', 'anti', 299), dud); assert.deepEqual(at('heavy', 'anti', 301), live);
});

rule('A blast does its full damage to the ship it strikes, and to every other ship inside it, the launcher included, all of it at the centre down to 30% at the edge', () => {
  const r = g.play(() => {
    // a medium nuclear missile doing 400, launched from far astern and going off 100 m from
    // the captain who fired it; the other ships lie this share of the blast's reach from it
    const m = launchMissile(P, { size: 'medium', wh: 'nuke', dmg: 400 });
    m.x0 = P.x - 5000; m.x = P.x + 100; m.y = P.y;
    const at = share => KIT.raider({ x: m.x, y: m.y + share * m.blast, armor: 5000 });
    const ships = { struck: at(0), centre: at(0), half: at(0.5), rim: at(0.9999), beyond: at(1.0001) };
    P.shield = 0; P.armor = 5000;
    detonate(m, ships.struck);
    const out = { dmg: m.dmg, blast: m.blast, captain: 5000 - P.armor, lost: !!F.dead };
    for (const k in ships) out[k] = 5000 - ships[k].armor;
    return out;
  });
  assert.equal(r.dmg, 400); assert.ok(r.blast > 200, `the blast reaches ${r.blast} m`);
  close(r.struck, 400, 'the ship struck: once, in full'); close(r.centre, 400, 'beside it, at the centre');
  close(r.half, 400 * 0.65, 'half way out: 65%'); close(r.rim, 400 * (1 - 0.7 * 0.9999), 'at the edge: 30%');
  assert.ok(Math.abs(r.rim / 400 - 0.3) < 1e-4);
  assert.equal(r.beyond, 0, 'outside the blast');
  close(r.captain, 400 * (1 - 0.7 * 100 / r.blast), 'the launcher, 100 m off'); assert.equal(r.lost, false);
});

rule('A light missile is shot down by 1 hit, a medium by 3, and a heavy by 8, and a missile shot down does no damage', () => {
  const r = g.play(sizes => {
    const raider = KIT.raider({ x: P.x + 3000 }), out = {};
    out.hits = sizes.map(size => { const m = launchMissile(raider, { size, wh: 'conv' }); let n = 0; while (!m.down && n < 20) { hitMissile(m); n++; } return n; });
    // one more, brought down an instant before it strikes the captain
    F.mis = []; P.shield = 0; P.armor = 60;
    const m = launchMissile(raider, { size: 'light', wh: 'conv', dmg: 50, guided: true, tgt: P });
    m.x = P.x + 5; m.y = P.y; m.vx = -1; m.vy = 0;
    out.broke = hitMissile(m); missileTick(1e-6);
    out.after = { armor: P.armor, flying: F.mis.length, more: hitMissile(m) };
    // and the same missile left alone
    const live = launchMissile(raider, { size: 'light', wh: 'conv', dmg: 50, guided: true, tgt: P });
    live.x = P.x + 5; live.y = P.y; live.vx = -1; live.vy = 0; missileTick(1e-6);
    out.struck = 60 - P.armor;
    return out;
  }, SIZES);
  assert.deepEqual(r.hits, [1, 3, 8]);
  assert.equal(r.broke, true); assert.deepEqual(r.after, { armor: 60, flying: 0, more: false });
  assert.equal(r.struck, 50, 'left alone, it would have struck');
});

rule('A shot from the captain or an escort that meets someone else\'s missile, within 8, 12, or 16 m by size, is spent on it; nobody else\'s shots stop missiles', () => {
  const r = g.play(sizes => {
    const raider = KIT.raider({ x: P.x + 3000 }), patrol = KIT.ship({ x: P.x - 3000 }), escort = KIT.ship({ escort: true, org: 'escort', role: 'escort', y: P.y + 3000 });
    // a shot of this ship's passes this far from a missile of that ship's
    const meet = (shooter, owner, size, dist) => {
      F.mis = []; const m = launchMissile(owner, { size, wh: 'conv' }), had = m.hits, s = { x: m.x + dist, y: m.y, life: 1, own: shooter };
      return [shotHitsMissile(s), s.life, had - m.hits]; // met it, what is left of the shot, hits on the missile
    };
    const out = { near: sizes.map((size, i) => meet(P, raider, size, [7.9, 11.9, 15.9][i])), wide: sizes.map((size, i) => meet(P, raider, size, [8.1, 12.1, 16.1][i])) };
    out.escort = meet(escort, raider, 'light', 2);
    out.others = { raiderAtCaptains: meet(raider, P, 'light', 2), patrolAtRaiders: meet(patrol, raider, 'light', 2), captainAtOwn: meet(P, P, 'light', 2), captainAtEscorts: meet(P, escort, 'light', 2), escortAtCaptains: meet(escort, P, 'light', 2) };
    return out;
  }, SIZES);
  assert.deepEqual(r.near, [[true, 0, 1], [true, 0, 1], [true, 0, 1]], 'inside 8, 12, and 16 m: the shot is spent and the missile takes a hit');
  assert.deepEqual(r.wide, [[false, 1, 0], [false, 1, 0], [false, 1, 0]], 'outside them the shot flies on');
  assert.deepEqual(r.escort, [true, 0, 1]);
  for (const [who, met] of Object.entries(r.others)) assert.deepEqual(met, [false, 1, 0], who);
});

rule('A missile out of fuel burns out without detonating', () => {
  const dt = 1 / 100;
  const r = g.play(dt => {
    // the ship ahead lies 60 m past where the missile's fuel will take it
    const m = launchMissile(P, { size: 'light', wh: 'conv' }), fuel = m.life, reach = m.vx * fuel, t = KIT.raider({ x: P.x + reach + 60 });
    let time = 0; while (F.mis.length && time < 30) { missileTick(dt); time += dt; }
    return { time, fuel, reach, burnt: !!m.burnt, dud: !!m.dud, flew: m.x - P.x, hurt: 100 - t.armor, flying: F.mis.length };
  }, dt);
  assert.ok(r.fuel > 1 && Math.abs(r.time - r.fuel) <= dt + 1e-9, `with ${r.fuel} s of fuel it flew for ${r.time} s`);
  assert.equal(r.burnt, true); assert.equal(r.dud, false); assert.equal(r.flying, 0); assert.equal(r.hurt, 0);
  assert.ok(r.flew > r.reach && r.flew < r.reach + 25, `it flew ${r.flew} m`);
});

rule('The missile works builds one heavy guided conventional missile every 20 seconds from 2 Refined Metals and 1 Machinery, until the magazine is full, and says so once when it has not the materials', () => {
  const r = g.play(() => {
    const now = () => ({ mag: Object.assign({}, G.p.mag), metal: G.p.cargo.metal || 0, mach: G.p.cargo.mach || 0, size: G.p.magSize });
    const run = secs => { for (let i = 0; i < secs * 4; i++) missileTick(0.25); return now(); };
    const idle = () => KIT.said().filter(t => /^Missile works idle/.test(t));
    const out = { names: [GOOD.metal.name, GOOD.mach.name] };
    KIT.hull('ironside'); G.p.mag = {}; G.p.cargo = { metal: 5, mach: 2 };
    out.t19 = run(19.75); out.t20 = run(0.25); out.said = KIT.said(); out.t40 = run(20);
    out.t60 = run(20); out.idle60 = idle(); out.t120 = run(60); out.idle120 = idle();
    // a full magazine, with materials to spare
    KIT.fresh(); KIT.hull('ironside'); out.holds = launcher().mag; G.p.mag = { 'conv-u': out.holds }; G.p.cargo = { metal: 20, mach: 20 };
    out.full = run(45);
    // one short of full
    G.p.mag = { 'conv-u': out.holds - 1 }; F.mwT = 0; out.oneShort = run(45);
    // a ship with no missile works
    KIT.fresh(); KIT.hull('worldship'); G.p.mag = {}; G.p.cargo = { metal: 20, mach: 20 }; out.none = run(45);
    return out;
  });
  assert.deepEqual(r.names, ['Refined Metals', 'Machinery']);
  assert.deepEqual(r.t19, { mag: {}, metal: 5, mach: 2, size: 'heavy' }, 'not before 20 s');
  assert.deepEqual(r.t20, { mag: { 'conv-g': 1 }, metal: 3, mach: 1, size: 'heavy' });
  assert.ok(r.said.includes('Missile works: a heavy guided missile is ready (1/32).'), r.said.join(' / '));
  assert.deepEqual(r.t40, { mag: { 'conv-g': 2 }, metal: 1, mach: 0, size: 'heavy' });
  assert.deepEqual(r.t60, r.t40, 'nothing to build with');
  assert.deepEqual(r.idle60, ['Missile works idle: it needs 2 refined metals and 1 machinery in the hold for each missile.']);
  assert.deepEqual(r.t120, r.t40); assert.equal(r.idle120.length, 1, 'said once');
  assert.equal(r.holds, 32);
  assert.deepEqual(r.full, { mag: { 'conv-u': 32 }, metal: 20, mach: 20, size: 'heavy' });
  assert.deepEqual(r.oneShort, { mag: { 'conv-u': 31, 'conv-g': 1 }, metal: 18, mach: 19, size: 'heavy' }, 'it builds the last one and stops');
  assert.deepEqual(r.none.mag, {}); assert.equal(r.none.metal, 20);
});

rule('A raider with a launcher fires a guided conventional missile at a target 220 to 1,100 m away and within 0.6 radians of its nose, then waits 5 to 8 seconds', () => {
  // the raider's target lies this far off, this far off its nose (in radians)
  const tried = (dist, off, over) => g.play((dist, off, over) => {
    KIT.fresh();
    const e = KIT.raider(Object.assign({ mag: 2, mcd: 0 }, over)), t = KIT.ship({ x: e.x + dist });
    let asked = null; R.range = (a, b) => { asked = [a, b]; return a; };
    npcMissiles(e, t, dist, off, 1 / 60);
    const m = F.mis[0];
    return { fired: F.mis.length, left: e.mag, wait: asked, next: e.mcd, missile: m ? { size: m.size, wh: m.wh, guided: m.guided, atTarget: m.tgt === t, own: m.own === e } : null };
  }, dist, off, over || {});
  const shot = tried(600, 0.1);
  assert.equal(shot.fired, 1); assert.equal(shot.left, 1);
  assert.deepEqual(shot.missile, { size: 'light', wh: 'conv', guided: true, atTarget: true, own: true });
  assert.deepEqual(shot.wait, [5, 8]); assert.equal(shot.next, 5);
  assert.equal(tried(1100, 0).fired, 1); assert.equal(tried(1100.5, 0).fired, 0, 'too far');
  assert.equal(tried(220, 0).fired, 1); assert.equal(tried(219.5, 0).fired, 0, 'too close');
  assert.equal(tried(600, 0.6).fired, 1); assert.equal(tried(600, 0.61).fired, 0, 'too far off the nose');
  assert.equal(tried(600, 0, { mag: 0 }).fired, 0, 'nothing in the launcher');
  assert.equal(tried(600, 0, { mcd: 1 }).fired, 0, 'still waiting');
  assert.equal(tried(600, 0, { msize: 'medium' }).missile.size, 'medium');
});

rule('Seeker Missiles fire a light guided conventional missile with the weapon\'s own damage, speed, and range', () => {
  const r = g.play(() => {
    R.f = () => 0.5; // no scatter
    const t = KIT.raider(), W = WEAPONS.seeker;
    G.p.weapons = ['seeker']; fire(P, 'seeker', t);
    const m = F.mis[0];
    return { shots: F.shots.length, missiles: F.mis.length, size: m.size, wh: m.wh, guided: m.guided, atTarget: m.tgt === t, steers: m.burns > 0, blast: m.blast,
      dmg: m.dmg, speed: hyp(m.vx, m.vy), reach: hyp(m.vx, m.vy) * m.life, weapon: { dmg: W.dmg, speed: W.speed, range: W.range } };
  });
  assert.equal(r.shots, 0); assert.equal(r.missiles, 1);
  assert.deepEqual([r.size, r.wh, r.guided, r.atTarget, r.steers, r.blast], ['light', 'conv', true, true, true, 0]);
  assert.deepEqual(r.weapon, { dmg: 42, speed: 480, range: 1400 });
  close(r.dmg, 42); close(r.speed, 480); close(r.reach, 1400);
});

rule('A flak turret fires at the nearest missile threatening its ship within 450 m, once every 0.15 seconds; on the captain\'s ship each burst takes 3 power, and with less the turret holds fire', () => {
  const r = g.play(() => {
    const raider = KIT.raider({ x: P.x + 3000 }), patrol = KIT.ship({ x: P.x - 3000 });
    const at = (who, d) => { const m = launchMissile(raider, { size: 'light', wh: 'conv', guided: true, tgt: who }); m.x = who.x + d; m.y = who.y; m.vx = m.vy = 0; return m; };
    R.f = () => 0; // every burst is a hit
    const out = { log: [] }, cds = [];
    let near = at(P, 200), far = at(P, 400), beyond = at(P, 451);
    P.energy = 50;
    for (const dt of [0.01, 0.1, 0.04, 0.02, 0.2]) { // 0.01, 0.11, 0.15, 0.17, and 0.37 s on
      const e0 = P.energy, b0 = F.flak.bursts; flakFrom(P, cds, 1, dt, true);
      out.log.push([F.flak.bursts - b0, +(e0 - P.energy).toFixed(6), !!near.down, !!far.down, !!beyond.down]);
    }
    out.drawn = F.flak.power; out.tracers = F.tracers.length;
    // short of power
    F.mis = []; near = at(P, 200);
    P.energy = 2.9; flakFrom(P, [], 1, 0.01, true); out.short = [P.energy, !!near.down];
    P.energy = 3; flakFrom(P, [], 1, 0.01, true); out.enough = [P.energy, !!near.down];
    // a patrol's turret is fed by the patrol
    F.mis = []; const atPatrol = at(patrol, 200); P.energy = 0;
    flakFrom(patrol, [], 1, 0.01, false); out.patrol = [P.energy, !!atPatrol.down];
    return out;
  });
  assert.deepEqual(r.log, [
    [1, 3, true, false, false],   // the nearest, at 200 m
    [0, 0, true, false, false],   // 0.1 s later: too soon
    [0, 0, true, false, false],   // 0.14 s: too soon
    [1, 3, true, true, false],    // 0.16 s: the next nearest, at 400 m
    [0, 0, true, true, false]     // the one at 451 m is out of reach
  ]);
  assert.equal(r.drawn, 6); assert.equal(r.tracers, 2);
  assert.deepEqual(r.short, [2.9, false]); assert.deepEqual(r.enough, [0, true]);
  assert.deepEqual(r.patrol, [0, true]);
});

rule('A flak burst hits 9 times in 10 within 300 m and 7 in 10 beyond, and a hit hurts every threatening missile within 30 m of the one aimed at', () => {
  // dice: what the game's dice roll for the burst; dist: how far off the missile is
  const burst = (dist, dice) => g.play((dist, dice) => {
    KIT.fresh();
    const raider = KIT.raider({ x: P.x + 3000 }), m = launchMissile(raider, { size: 'medium', wh: 'conv', guided: true, tgt: P });
    m.x = P.x + dist; m.y = P.y; m.vx = m.vy = 0;
    const had = m.hits; R.f = () => dice; P.energy = 50; flakFrom(P, [], 1, 0.01, true);
    return [F.flak.bursts, had - m.hits]; // bursts fired, hits on the missile
  }, dist, dice);
  assert.deepEqual(burst(299, 0.89), [1, 1]); assert.deepEqual(burst(299, 0.91), [1, 0], 'inside 300 m, one burst in ten misses');
  assert.deepEqual(burst(301, 0.69), [1, 1]); assert.deepEqual(burst(301, 0.71), [1, 0], 'beyond it, three in ten');
  const r = g.play(() => {
    const raider = KIT.raider({ x: P.x + 3000 });
    const put = (own, x, y, tgt) => { const m = launchMissile(own, { size: 'medium', wh: 'conv', guided: !!tgt, tgt }); m.x = P.x + x; m.y = P.y + y; m.vx = m.vy = 0; return m; };
    const aimed = put(raider, 200, 0, P), beside = put(raider, 229, 0, P), apart = put(raider, 231, 0, P), friend = put(P, 200, 10, null), had = aimed.hits;
    R.f = () => 0; P.energy = 50; flakFrom(P, [], 1, 0.01, true);
    return [aimed, beside, apart, friend].map(m => had - m.hits);
  });
  assert.deepEqual(r, [1, 1, 0, 0], 'the missile aimed at, one 29 m from it, one 31 m from it, and the captain\'s own 10 m from it');
});

rule('Flak leaves alone its own ship\'s missiles and the missiles of ships that mean it no harm, unless one is aimed at it', () => {
  const r = g.play(() => {
    const raider = KIT.raider({ x: P.x + 3000 }), patrol = KIT.ship({ x: P.x - 3000 }), angry = KIT.ship({ x: P.x - 3000, y: P.y + 500, hostP: true }), escort = KIT.ship({ escort: true, org: 'escort', role: 'escort', y: P.y + 3000 });
    const m = (own, tgt) => launchMissile(own, { size: 'light', wh: 'conv', guided: !!tgt, tgt }), spent = x => { x.life = 0; return x; };
    const out = {
      captain: { own: threatens(m(P, raider), P), escorts: threatens(m(escort, raider), P), peaceful: threatens(m(patrol, raider), P), peacefulAtHer: threatens(m(patrol, P), P),
        raiders: threatens(m(raider, patrol), P), raidersUnguided: threatens(m(raider, null), P), spent: threatens(spent(m(raider, P)), P) },
      patrol: { own: threatens(m(patrol, raider), patrol), captains: threatens(m(P, raider), patrol), captainsAtIt: threatens(m(P, patrol), patrol), raiders: threatens(m(raider, P), patrol) },
      angry: { captains: threatens(m(P, raider), angry) }, raider: { captains: threatens(m(P, null), raider), own: threatens(m(raider, P), raider) }
    };
    // with only harmless missiles close by, the turrets stay quiet
    F.mis = []; F.tracers = []; P.energy = 50;
    for (const [own, who] of [[P, P], [escort, P], [patrol, P], [patrol, patrol], [P, patrol]]) { const x = m(own, raider); x.x = who.x + 100; x.y = who.y; x.vx = x.vy = 0; }
    flakFrom(P, [], 2, 0.01, true); flakFrom(patrol, [], 2, 0.01, false);
    out.quiet = [F.flak.bursts, P.energy, F.tracers.length];
    return out;
  });
  assert.deepEqual(r.captain, { own: false, escorts: false, peaceful: false, peacefulAtHer: true, raiders: true, raidersUnguided: true, spent: false });
  assert.deepEqual(r.patrol, { own: false, captains: false, captainsAtIt: true, raiders: true });
  assert.deepEqual(r.angry, { captains: true }, 'a ship the captain has made an enemy of');
  assert.deepEqual(r.raider, { captains: true, own: false });
  assert.deepEqual(r.quiet, [0, 50, 0]);
});
