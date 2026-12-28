'use strict';
// Migrations and activation are flight rules and do not need a browser.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');
const g = part('flight');
g.run('newGame(21)');
test('a compatible legacy career migrates without mutating the original or losing progress', () => {
  const r = g.run(`(() => {
    const old = JSON.parse(JSON.stringify(G)); old.v = 2;
    old.p.credits = 12345; old.p.cargo = { food: 12, iso: 3 };
    old.extraField = { kept: true }; old.log = [{ d: 2, text: 'A voyage.' }];
    delete old.told; delete old.p.mag; delete old.p.magSize; delete old.p.wards;
    const before = JSON.stringify(old), now = migrateCareerSave(old);
    return { untouched: before === JSON.stringify(old), version: now.v, credits: now.p.credits,
      cargo: now.p.cargo, log: now.log, extra: now.extraField, told: now.told, mag: now.p.mag,
      wards: now.p.wards, same: JSON.stringify(now) === JSON.stringify(migrateCareerSave(now)) };
  })()`);
  assert.deepEqual(r, { untouched: true, version: 3, credits: 12345, cargo: { food: 12, iso: 3 },
    log: [{ d: 2, text: 'A voyage.' }], extra: { kept: true }, told: {}, mag: {}, wards: 0, same: true });
});
test('missing legacy log and gate data get explicit defaults', () => {
  const r = g.run(`(() => {
    const old = JSON.parse(JSON.stringify(G)); old.v = 2;
    delete old.log; delete old.gates; delete old.p.gatekits; delete old.grav;
    const now = migrateCareerSave(old);
    return { log: now.log, gates: now.gates, kits: now.p.gatekits, grav: now.grav };
  })()`);
  assert.deepEqual(r, { log: [], gates: [], kits: [], grav: true });
});
test('incompatible galaxies, future versions, and malformed shapes are refused', () => {
  const r = g.run(`(() => {
    const error = edit => { const raw = JSON.parse(JSON.stringify(G)); edit(raw);
      try { migrateCareerSave(raw); return null; } catch (e) { return e.message; } };
    return { old: error(x => { x.v = 2; delete x.gen.species; }) === OLD_SAVE,
      future: error(x => { x.v = CAREER_SCHEMA + 1; }) === FUTURE_SAVE,
      v1: error(x => { x.v = 1; }) === BAD_SAVE,
      hull: error(x => { x.p.hull = 'missing'; }) === BAD_SAVE,
      log: error(x => { x.log = {}; }) === BAD_SAVE,
      keys: error(x => { x.known = JSON.parse('{"__proto__":{}}'); }) === BAD_SAVE };
  })()`);
  assert.deepEqual(r, { old: true, future: true, v1: true, hull: true, log: true, keys: true });
});
test('an activation failure restores the previous galaxy and career', () => {
  const r = g.run(`(() => {
    const prevU = U, prevG = G, prevP = P, prevFlight = JSON.stringify(F);
    const raw = JSON.parse(JSON.stringify(G)); raw.sys = 'deep.999999';
    let rejected = false;
    try { applySave(raw); } catch (e) { rejected = true; }
    return { rejected, same: U === prevU && G === prevG && P === prevP && JSON.stringify(F) === prevFlight };
  })()`);
  assert.deepEqual(r, { rejected: true, same: true });
});
test('a career with background reports in its news loads with every report as it was', () => {
  const r = g.run(`(() => {
    newGame(21); G.p.credits = 1e6;
    for (let d = 1; d <= 200 && !G.events.some(e => e.id.startsWith('bg:')); d++) { G.day = d; G.p.cargo.food = 50; dailyTick(); }
    const text = JSON.stringify(G), had = G.events.filter(e => e.id.startsWith('bg:')).length, same = [];
    for (const v of [3, 2]) {
      applySave({ ...JSON.parse(text), v }); const was = JSON.parse(text);
      same.push(G.v === 3 && JSON.stringify(G.events) === JSON.stringify(was.events) && JSON.stringify(G.known) === JSON.stringify(was.known));
    }
    return { had, same };
  })()`);
  assert.ok(r.had > 0, 'the career never received a background report');
  assert.deepEqual(r.same, [true, true]);
});
test('a v 2 career whose credits were saved as null loads with 0 credits', () => {
  const r = g.run(`(() => {
    newGame(21);
    const old = JSON.parse(JSON.stringify(G)); old.v = 2; old.p.credits = null;
    return { now: migrateCareerSave(old).p.credits };
  })()`);
  assert.equal(r.now, 0);
});
test('the credits cheat with a number of 310 digits leaves finite credits that load again', () => {
  const p = part('port'); p.run('beginCareer(21)');
  const r = p.run(`(() => {
    runCheat('credits ' + '9'.repeat(310));
    const credits = G.p.credits, raw = JSON.parse(JSON.stringify(G));
    let loaded = true; try { applySave(raw); } catch (e) { loaded = false; }
    return { finite: Number.isFinite(credits), safe: credits <= Number.MAX_SAFE_INTEGER, loaded, after: G.p.credits };
  })()`);
  assert.deepEqual(r, { finite: true, safe: true, loaded: true, after: Number.MAX_SAFE_INTEGER });
  assert.ok(Number.isFinite(r.after), 'the loaded career has finite credits');
});
test('a failure late in the load leaves the captain docked where she was, with the same ships about her', () => {
  const p = part('port'); p.run('beginCareer(21)');
  const r = p.run(`(() => {
    const loc = PORT.loc, notes = PORT.notes, ents = F.ents, u = U, g = G, pl = P, raw = JSON.parse(JSON.stringify(G)), enter = bountyPacks;
    let rejected = false; bountyPacks = () => { throw new Error('late'); };
    try { applySave(raw); } catch (e) { rejected = true; } finally { bountyPacks = enter; }
    return { rejected, docked: !!loc && PORT.loc === loc, notes: PORT.notes === notes, ships: F.ents === ents, world: U === u && G === g && P === pl };
  })()`);
  assert.deepEqual(r, { rejected: true, docked: true, notes: true, ships: true, world: true });
});
test('a failure early in the load also leaves the captain docked where she was', () => {
  const p = part('port'); p.run('beginCareer(21)');
  const r = p.run(`(() => {
    const loc = PORT.loc, notes = PORT.notes, ents = F.ents, u = U, g = G, pl = P, raw = JSON.parse(JSON.stringify(G));
    raw.sys = 'deep.999999'; let rejected = false;
    try { applySave(raw); } catch (e) { rejected = true; }
    return { rejected, docked: !!loc && PORT.loc === loc, notes: PORT.notes === notes, ships: F.ents === ents, world: U === u && G === g && P === pl };
  })()`);
  assert.deepEqual(r, { rejected: true, docked: true, notes: true, ships: true, world: true });
});
test('a missing stops, cryo, or handSpecies gets its default, in a v 2 save and in a v 3 save', () => {
  const r = g.run(`(() => {
    newGame(21); const out = {};
    for (const v of [2, 3]) {
      const plain = () => { const o = JSON.parse(JSON.stringify(G)); o.v = v; delete o.stops; delete o.p.cryo; delete o.p.handSpecies; return o; };
      const none = migrateCareerSave(plain());
      const way = plain(); way.route = ['0.0.0.1', '0.0.0.2'];
      const routed = migrateCareerSave(way);
      const kept = plain(); kept.route = ['0.0.0.1', '0.0.0.2']; kept.stops = ['0.0.0.1']; kept.p.cryo = 2; kept.p.handSpecies = ['a'];
      const same = migrateCareerSave(kept);
      out['v' + v] = { noRoute: none.stops, cryo: none.p.cryo, hands: none.p.handSpecies, routed: routed.stops, keptStops: same.stops, keptCryo: same.p.cryo, keptHands: same.p.handSpecies };
    }
    return out;
  })()`);
  for (const v of ['v2', 'v3']) assert.deepEqual(r[v], { noRoute: [], cryo: 0, hands: [], routed: ['0.0.0.2'], keptStops: ['0.0.0.1'], keptCryo: 2, keptHands: ['a'] }, v);
});
test('stops that are not system ids, or name no system, refuse the save and leave the career in play untouched', () => {
  const r = g.run(`(() => {
    newGame(21);
    const prevU = U, prevG = G, prevP = P, before = JSON.stringify(G), out = {};
    for (const stops of [[42, 43], ['x'], ['99999.0.0.0'], 'home']) {
      const raw = JSON.parse(JSON.stringify(G)); raw.stops = stops;
      let rejected = false; try { applySave(raw); } catch (e) { rejected = true; }
      out[JSON.stringify(stops)] = rejected && U === prevU && G === prevG && P === prevP && JSON.stringify(G) === before;
    }
    return out;
  })()`);
  assert.deepEqual(Object.values(r), [true, true, true, true], JSON.stringify(r));
});
test('a route that names no system is refused too', () => {
  const r = g.run(`(() => {
    newGame(21); const prevG = G, raw = JSON.parse(JSON.stringify(G)); raw.route = ['99999.0.0.0'];
    let rejected = false; try { applySave(raw); } catch (e) { rejected = true; }
    return { rejected, same: G === prevG };
  })()`);
  assert.deepEqual(r, { rejected: true, same: true });
});
test('a cryo that is not a whole number of 0 or more, or a handSpecies that is not a list, is refused', () => {
  const r = g.run(`(() => {
    newGame(21);
    const bad = edit => { const raw = JSON.parse(JSON.stringify(G)); edit(raw); try { migrateCareerSave(raw); return false; } catch (e) { return e.message === BAD_SAVE; } };
    const ok = edit => { const raw = JSON.parse(JSON.stringify(G)); edit(raw); try { migrateCareerSave(raw); return true; } catch (e) { return false; } };
    return {
      cryo: [-1, 1.5, '2', null, NaN].map(c => bad(x => { x.p.cryo = c; })),
      hands: ['a', {}, null, 3].map(h => bad(x => { x.p.handSpecies = h; })),
      holes: ok(x => { x.p.handSpecies = [null, 'a']; }), whole: ok(x => { x.p.cryo = 0; })
    };
  })()`);
  assert.deepEqual(r, { cryo: [true, true, true, true, true], hands: [true, true, true, true], holes: true, whole: true });
});
