'use strict';
// Long randomized play sessions: flies, fights, mines, jumps, docks and draws,
// checking that nothing throws and no state goes NaN or grows without bound.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');
const SEEDS = (process.env.SOAK_SEEDS || '1,2,3').split(',').map(Number);
const JUMPS = +process.env.SOAK_JUMPS || 25;

for (const seed of SEEDS) test(`soak: seed ${seed}, ${JUMPS} systems`, { timeout: 300000 }, () => {
  const g = load({ seed });
  const cfg = JSON.stringify([{}, { type: 'barred', stars: 1e12 }, { type: 'irregular', age: 'young', stars: 1e4 }, { type: 'elliptical', age: 'ancient' }][seed % 4]);
  const r = g.run(`(() => {
    const errs = [], K = INPUT.k, keys = ['KeyW','KeyA','KeyD','KeyS','Space','ShiftLeft'];
    const check = where => {
      for (const e of [P, ...F.ents]) for (const f of ['x','y','vx','vy','a','armor']) if (!isFinite(e[f])) errs.push(where + ': ' + (e.name || 'player') + '.' + f + '=' + e[f]);
      if (!isFinite(G.p.credits) || !isFinite(G.day) || !isFinite(G.p.morale)) errs.push(where + ': bad credits/day/morale');
      if (F.ents.length > 60) errs.push(where + ': ' + F.ents.length + ' NPCs');
      if (F.shots.length > 800 || F.parts.length > 950) errs.push(where + ': runaway shots/particles');
      for (const k in G.p.cargo) if (!(G.p.cargo[k] > 0)) errs.push(where + ': cargo ' + k + '=' + G.p.cargo[k]);
    };
    startNew(Object.assign({ seed: ${seed} }, ${cfg})); ACT.undock(); let deaths = 0, docks = 0;
    for (let j = 0; j < ${JUMPS} && errs.length < 10; j++) {
      const where = 'jump ' + j + ' ' + SYS(G.sys).name;
      for (let i = 0; i < 900; i++) {
        if (i % 25 === 0) for (const k of keys) K[k] = Math.random() < 0.4;
        if (i % 200 === 50) { hail(); scanStart(); cycleTarget(true); }
        if (i % 300 === 100) { cycleNav(); F.auto = true; }
        updateFlight(1 / 30);
        if (i % 30 === 0) { drawWorld(); drawHUD(); }
        if (F.dead) { deaths++; UI.death(); ACT.respawn(); if (UI.open === 'dock') ACT.undock(); }
      }
      check(where);
      const l = R.pick(settlements(G.sys));
      if (l && rep(l.owner) > -30 && l.hazard <= pstats().env) { F.ents = F.ents.filter(e => !hostileTo(e, P)); UI.dock(l); if (UI.open === 'dock') { docks++; ACT.buy(R.pick(goodsAt(l)) + ':3'); ACT.undock(); } }
      K.Space = false; const gt = R.pick(SYS(G.sys).locs.filter(x => x.type === 'gate')), to = gt && R.pick(gt.links.filter(t => linkCond(linkBetween(G.sys, t).key) > 0.02)); if (to) { jump(gt, to); if (!F.transit && !F.dead) jump(gt, to); for (let i = 0; i < 80 && F.transit; i++) { updateFlight(1 / 30); drawWorld(); drawHUD(); drawTransit(); } if (F.transit) errs.push(where + ': transit never finished'); } if (F.dead) { deaths++; UI.death(); ACT.respawn(); ACT.undock(); }
      check(where + ' after jump');
    }
    return { errs, deaths, docks, day: G.day, visited: Object.keys(G.visited).length };
  })()`);
  assert.deepEqual(r.errs, []);
  assert.ok(r.visited > 3, `only visited ${r.visited} systems`);
  assert.ok(r.docks > 0, 'never managed to dock');
});
