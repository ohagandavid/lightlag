'use strict';
// What a ship's people expect of the captain (js/flight/manners.js) and the ship a hail would reach
// (hailee, js/flight/actions.js), on the folders up to js/flight with no page.
const test = require('node:test'), assert = require('node:assert/strict');
const { flight, rule: ruleIn } = require('../rules');
const f = flight(), rule = ruleIn(f);

rule('mannersOf is null for a people with no custom and for a ship that is an enemy already', () => {
  const r = f.play(() => {
    const human = KIT.ship({ fac: 'human' }), thalm = KIT.ship({ fac: 'thalm', hostP: false });
    const before = mannersOf(thalm); thalm.hostP = true;
    return { human: mannersOf(human), enemy: mannersOf(thalm), before: !!before };
  });
  assert.equal(r.human, null); assert.equal(r.before, true); assert.equal(r.enemy, null);
});

rule('mannersOf reads each kind\'s distances and speed from the people\'s trait', () => {
  const r = f.play(() => {
    const out = {};
    // open space (far from every gate and dock) and past her first 10 seconds, with the local government no friend of hers: a slip offends at once
    KIT.fresh(); P.x += 1e6; F.sysT = 11; G.rep[SYS(G.sys).govs[0]] = -10;
    for (const k of ['vashti', 'kesh', 'thalm', 'quiet', 'oru']) { const m = mannersOf(KIT.ship({ fac: k, hostP: false })); out[m.kind] = [m.r, m.speed, m.hail, m.now, m.left]; }
    return out;
  });
  assert.deepEqual(r, { speed: [450, 170, false, 'offence', null], weapons: [800, null, false, 'offence', null], hail: [380, null, true, 'offence', null],
    proximity: [320, null, false, 'offence', null], scan: [null, null, false, 'offence', null] });
});

rule('A hail-first ship is settled once it is hailed, and no other kind ever is', () => {
  const r = f.play(() => {
    const t = KIT.ship({ fac: 'thalm', hostP: false }), q = KIT.ship({ fac: 'quiet', hostP: false });
    const out = { before: mannersOf(t).settled }; t.hailed = true; q.hailed = true;
    return Object.assign(out, { after: mannersOf(t).settled, quiet: mannersOf(q).settled });
  });
  assert.deepEqual(r, { before: false, after: true, quiet: false });
});

rule('hailee picks the target within 1,800 m, else the nearest ship within 1,600 m', () => {
  const r = f.play(() => {
    KIT.fresh();
    const near = KIT.ship({ x: P.x + 500 }), far = KIT.ship({ x: P.x + 1500 }), out = {};
    out.nearest = hailee() === near; F.target = far; out.target = hailee() === far;
    far.x = P.x + 1900; out.targetTooFar = hailee() === near;
    near.x = P.x + 1700; far.x = P.x + 1900; F.target = null; out.none = hailee();
    return out;
  });
  assert.deepEqual(r, { nearest: true, target: true, targetTooFar: true, none: null });
});
