'use strict';
// The long haul: random flying across many systems, watching for anything going wrong.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

Given('a restless captain in galaxy {int}, a(n) {shape} of {stars} stars', async function (seed, shape, stars) {
  this.cast = { names: [] }; // nameless: the story calls them "they"
  await this.play(o => STORY.designGalaxy(o), { ...shape, stars, seed: String(seed) });
  const g = await this.play(() => G.gen);
  assert.deepEqual({ type: g.type, age: g.age, stars: g.stars, seed: g.seed }, { ...shape, stars, seed });
});

When('they fly at random through {int} systems', { timeout: 30 * 60 * 1000 }, async function (jumps) {
  this.haul = await this.play(n => {
    const errs = [], keys = ['KeyW', 'KeyA', 'KeyD', 'KeyS', 'Space', 'ShiftLeft'], FR = 1000 / 30;
    let deaths = 0, docks = 0;
    const check = where => {
      for (const e of [P, ...F.ents]) for (const f of ['x', 'y', 'vx', 'vy', 'a', 'armor']) if (!isFinite(e[f])) errs.push(`${where}: ${e.name || 'the captain'}.${f} = ${e[f]}`);
      if (!isFinite(G.p.credits) || !isFinite(G.day) || !isFinite(G.p.morale)) errs.push(`${where}: credits ${G.p.credits}, day ${G.day}, morale ${G.p.morale}`);
      if (F.ents.length > 60) errs.push(`${where}: ${F.ents.length} ships in the system`);
      if (F.shots.length > 800 || F.parts.length > 950) errs.push(`${where}: ${F.shots.length} shots and ${F.parts.length} particles`);
      for (const k in G.p.cargo) if (!(G.p.cargo[k] > 0)) errs.push(`${where}: ${G.p.cargo[k]} crates of ${k}`);
    };
    const letGo = () => { for (const k of keys) STORY.keyUp(k); };
    // After a loss: wait for the insurer, take the payout and cast off again.
    const respawn = () => {
      deaths++; letGo();
      STORY.framesUntil(() => UI.open === 'death', 'the insurance offer', 400, FR);
      STORY.click('respawn'); STORY.undock();
    };
    STORY.undock();
    for (let j = 0; j < n && errs.length < 10; j++) {
      const where = `jump ${j}, ${SYS(G.sys).name}`;
      // thirty seconds of mashing the controls, with a hail, a scan and a target now and then
      for (let i = 0; i < 900; i++) {
        if (i % 25 === 0) for (const k of keys) Math.random() < 0.4 ? STORY.keyDown(k) : STORY.keyUp(k);
        if (i % 200 === 50) { STORY.press('KeyH'); STORY.press('KeyC'); STORY.press('KeyR'); }
        if (i % 300 === 100) { STORY.press('KeyN'); if (!F.auto) STORY.press('KeyZ'); }
        STORY.frames(1, FR);
        if (F.dead) respawn();
      }
      letGo(); check(where);
      // dock somewhere that will have them and buy something
      const l = R.pick(settlements(G.sys));
      if (l && rep(l.owner) > -30 && l.hazard <= pstats().env) {
        F.ents = F.ents.filter(e => !hostileTo(e, P));
        try { STORY.dockAt(l); } catch (e) { /* turned away: fly on */ }
        if (UI.open === 'dock') {
          docks++;
          if (STORY.tryClick('tab', 'market')) { const b = R.pick([...document.querySelectorAll('#panel [data-a="buy"]:not([disabled])')]); if (b) b.click(); }
        }
        STORY.undock();
      }
      // and on through a gate picked at random
      const g = R.pick(SYS(G.sys).locs.filter(x => x.type === 'gate'));
      const to = g && R.pick(g.links.filter(t => linkCond(linkBetween(G.sys, t).key) > 0.02));
      if (to) {
        G.route = g.links.length > 1 ? [to] : []; G.stops = G.route.slice(); STORY.parkBeside(g); STORY.press('KeyJ');
        if (!F.transit && !F.dead) STORY.press('KeyJ'); // a worn link only warns the first time
        if (F.transit) try { STORY.crossing(); } catch (e) { errs.push(`${where}: ${e.message}`); }
      }
      if (F.dead) respawn();
      check(`${where}, after the jump`);
    }
    return { errs, deaths, docks, day: G.day, charted: Object.keys(G.visited).length };
  }, +process.env.SOAK_JUMPS || jumps);
});
Then('nothing went wrong along the way', function () {
  assert.deepEqual(this.haul.errs, []);
});
Then('they charted more than three systems and docked at least once', function () {
  const h = this.haul;
  this.log(`${h.charted} systems charted, ${h.docks} docks, ${h.deaths} ships lost, ${Math.round(h.day)} days`);
  assert.ok(this.haul.charted > 3, `charted only ${this.haul.charted} systems`);
  assert.ok(this.haul.docks > 0, 'never managed to dock');
});
