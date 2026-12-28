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
test('incompatible galaxies, future versions and malformed shapes are refused', () => {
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
