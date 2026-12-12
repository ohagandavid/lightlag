'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

function game(seed = 21) { const g = load(); g.run(`startNew(${seed})`); return g; }

test('delivery contract: accept, travel, dock, get paid', () => {
  const g = game();
  const r = g.run(`(() => { G.p.credits = 50000; G.p.pods = 8; syncP();
    let j = null;
    for (let d = 0; d < 60 && !j; d += 5) { G.day = d; j = boardJobs(UI.loc).find(x => x.type === 'deliver' || x.type === 'courier'); }
    if (!j) return { skip: true };
    ACT.accept(j.id); const accepted = G.jobs.length; ACT.undock();
    const t = locById(j.to), c0 = G.p.credits;
    enterSystem(t.sys); const p = locPos(t, G.day); P.x = p.x; P.y = p.y; UI.dock(t);
    return { accepted, left: G.jobs.length, paid: G.p.credits - c0, pay: j.pay, again: boardJobs(locById(j.from)).some(x => x.id === j.id) }; })()`);
  if (r.skip) return;
  assert.equal(r.accepted, 1); assert.equal(r.left, 0); assert.ok(r.paid >= r.pay); assert.equal(r.again, false);
});

test('expired contracts are removed with a reputation hit', () => {
  const g = game();
  const r = g.run(`(() => { const j = boardJobs(UI.loc)[0]; ACT.accept(j.id); const r0 = rep(j.owner); G.day = j.deadline + 0.5; dailyTick(); return { n: G.jobs.length, drop: r0 - rep(j.owner) }; })()`);
  assert.equal(r.n, 0); assert.ok(r.drop > 0);
});

test('bounty spawns targets on arrival and pays out when cleared', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); const s = nearSystems(4, 100).find(x => x.id !== G.sys && x.owner !== 'quiet');
    const j = { id: 'b1', type: 'bounty', sys: s.id, count: 3, pay: 3000, deadline: G.day + 20, owner: 'human', target: raiderOrg(s), desc: 'b' }; G.jobs.push(j);
    enterSystem(s.id); const targets = F.ents.filter(e => e.bounty === 'b1'); const c0 = G.p.credits;
    for (const e of targets) kill(e, P);
    return { n: targets.length, done: !G.jobs.includes(j), paid: G.p.credits - c0 }; })()`);
  assert.equal(r.n, 3); assert.equal(r.done, true); assert.ok(r.paid >= 3000);
});

test('each species etiquette slip is detected', () => {
  for (const [sp, setup] of [['vashti', 'P.vx = 400;'], ['kesh', 'F.firedT = F.t;'], ['thalm', ''], ['quiet', '']]) {
    const g = game();
    const r = g.run(`(() => { ACT.undock(); F.ents = []; G.p.mods = []; G.p.crew = []; syncP();
      const e = spawnNPC('${sp}', 'trader', { x: P.x + 200, y: P.y }); e.x = P.x + 200; e.y = P.y; ${setup}
      etiquette(); return { hostile: !!e.hostP, warned: !!e.warned, codex: !!G.etiqKnown['${sp}'] }; })()`);
    assert.ok(r.hostile || r.warned, `${sp}: no reaction ${JSON.stringify(r)}`);
    assert.ok(r.codex, `${sp}: codex not updated`);
  }
  const g = game();
  const r = g.run(`(() => { ACT.undock(); F.ents = []; const e = spawnNPC('oru', 'trader', { x: P.x + 200, y: P.y }); e.x = P.x + 200; e.y = P.y; F.target = e; scanStart(); return !!(e.hostP || e.warned); })()`);
  assert.ok(r, 'oru: scanning should offend');
});

test('hailing an angry ship can calm it; friendly hail satisfies thalm', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); F.ents = []; G.p.mods = ['xlat']; G.rep.human = 80; syncP();
    const e = spawnNPC('human', 'trader', { x: P.x + 300, y: P.y }); e.x = P.x + 300; e.y = P.y; e.hostP = true;
    let calmed = false; for (let i = 0; i < 40 && !calmed; i++) { F.hailCD = 0; hail(); calmed = !e.hostP; }
    const t = spawnNPC('thalm', 'trader', { x: P.x + 300, y: P.y }); t.x = P.x + 300; t.y = P.y; F.target = t; F.hailCD = 0; hail();
    return { calmed, hailed: !!t.hailed }; })()`);
  assert.equal(r.calmed, true); assert.equal(r.hailed, true);
});

test('killing civilians costs reputation; raiders earn it', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); const h0 = rep('human'), k0 = rep('kesh');
    kill(spawnNPC('kesh', 'trader', 'scatter'), P); const k1 = rep('kesh');
    const raider = spawnNPC('raider', 'raider', 'scatter'), hostile = hostileTo(raider, P); kill(raider, P); return { kesh: k1 - k0, human: rep('human') - h0, hostile }; })()`);
  assert.ok(r.kesh < -5); assert.ok(r.human > 0); assert.equal(r.hostile, true);
});

test('death and insurance respawn at last dock', () => {
  const g = game();
  const r = g.run(`(() => { const home = G.p.lastDock; ACT.undock(); G.p.cargo = { ore: 5 }; G.p.credits = 100000;
    damage(P, 1e6, { sm: 1, am: 1 }, null); const dead = F.dead; UI.death(); ACT.respawn();
    return { dead, alive: !F.dead, at: UI.loc && UI.loc.id === home, cargo: Object.keys(G.p.cargo).length, armor: P.armor > 0, hull: G.p.hull }; })()`);
  assert.deepEqual(r, { dead: true, alive: true, at: true, cargo: 0, armor: true, hull: 'skiff' });
});

test('broke captain gets downgraded to a skiff on respawn', () => {
  const g = game();
  const r = g.run(`(() => { G.p.credits = 1e6; ACT.buyship('pelican'); G.p.credits = 0; ACT.undock(); damage(P, 1e6, { sm: 1, am: 1 }, null); ACT.respawn(); return G.p.hull; })()`);
  assert.equal(r, 'skiff');
});

test('crew eat food, draw wages, and morale responds', () => {
  const g = game();
  const r = g.run(`(() => { G.p.hands = 4; G.p.cargo = { food: 3 }; G.p.credits = 1000; G.p.morale = 50;
    G.day += 1; dailyTick(); const fed = { food: G.p.cargo.food || 0, cr: G.p.credits, m: G.p.morale };
    G.p.cargo = {}; G.day += 1; dailyTick(); return { fed, hungry: G.p.morale }; })()`);
  assert.equal(r.fed.food, 2, "4 mouths eat 1 unit a day"); assert.equal(r.fed.cr, 980); assert.ok(r.fed.m > 50); assert.ok(r.hungry < r.fed.m);
});

test('landing tolerance gates expeditions; derelicts loot once', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); let pl = null, de = null;
    for (const s of nearSystems(8, 300)) for (const l of s.locs) { if (!pl && l.type === 'planet' && !l.settle && !l.primitive && l.hazard >= 3 && l.hazard <= 4) pl = l; if (!de && l.type === 'derelict') de = l; }
    enterSystem(pl.sys); UI.land(pl); const blocked = !els_has('expedition'); ACT.leave();
    G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP(); UI.land(pl); const allowed = els_has('expedition'); ACT.expedition(pl.id); ACT.leave();
    enterSystem(de.sys); const c0 = G.p.credits; UI.derelict(de); const c1 = G.p.credits; ACT.leave(); UI.derelict(de); ACT.leave();
    return { blocked, allowed, looted: c1 > c0, again: G.p.credits === c1, surveyed: !!G.surveyed[pl.id] };
    function els_has(a) { return document.getElementById('panel').innerHTML.includes('data-a="' + a + '"'); } })()`);
  assert.deepEqual(r, { blocked: true, allowed: true, looted: true, again: true, surveyed: true });
});

test('environment tolerance forces tether-only trading', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); let l = null; for (const s of nearSystems(8, 300)) for (const x of s.locs) if (!l && x.settle && x.dock && x.hazard >= 2) l = x;
    enterSystem(l.sys); G.rep[l.owner] = 0; UI.dock(l); const t = UI.tether, html = document.getElementById('panel').innerHTML; ACT.undock();
    return { t, cantina: html.includes('data-v="cantina"') }; })()`);
  assert.deepEqual(r, { t: true, cantina: false });
});

test('save, reload and export round-trip', () => {
  const g = game();
  const r = g.run(`(() => { G.p.credits = 12345; G.p.cargo = { iso: 3 }; ACT.undock(); autosave(); const day = G.day, sys = G.sys;
    G.p.credits = 0; loadGame(); const a = [G.p.credits, G.p.cargo.iso, G.sys === sys, G.day === day];
    ACT.export(); const txt = btoa(unescape(encodeURIComponent(JSON.stringify(G)))); G.p.credits = 1;
    applySave(JSON.parse(decodeURIComponent(escape(atob(txt))))); return a.concat([G.p.credits]); })()`);
  assert.deepEqual(r, [12345, 3, true, true, 12345]);
});

test('route plotting takes the fastest gate route to the destination', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); G.p.wards = 99; G.p.cargo.food = 500; const to = [...bfs(G.sys, 5, 300)].pop()[0];
    plotRoute(to); const n = G.route.length, h = hops(G.sys, to), days = routeDays(), best = lag(G.sys, to), d0 = G.day; let guard = 0;
    while (G.route.length && guard++ < 100) { jump(F.nav); finishTransit(); if (F.dead) return { dead: true }; }
    return { n, h, days, best, arrived: G.sys === to, elapsed: Math.round(G.day - d0) }; })()`);
  assert.ok(r.n >= r.h, 'route length ' + r.n + ' for ' + r.h + ' hops'); assert.equal(r.arrived, true);
  assert.ok(r.days >= r.best && r.days <= r.best + 6, `route ${r.days} days, fastest ${r.best}`); assert.equal(r.elapsed, r.days);
});

test('gate transits: collapsed links refuse, failing links can destroy a ship, wards save it', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); const from = G.sys, gate = SYS(from).locs.find(l => l.type === 'gate'), to = gate.links[0], key = linkBetween(from, to).key, base = linkCond(key);
    const out = {};
    G.wear[key] = base; jump(gate, to); out.collapsedStays = !F.transit && G.sys === from; 
    G.wear[key] = base - 0.1; G.p.wards = 0; F.gateWarn = null; jump(gate, to); out.warned = !F.transit && G.sys === from && F.gateWarn === key;
    const old = R.chance; R.chance = () => true;
    jump(gate, to); finishTransit(); out.diedWithoutWard = F.dead;
    F.dead = false; syncP(); P.armor = P.st.maxArmor; G.p.wards = 1; enterSystem(from); F.gateWarn = key;
    jump(gate, to); finishTransit(); out.survivedWithWard = !F.dead && G.sys === to && G.p.wards === 0 && P.armor < P.st.maxArmor * 0.4;
    R.chance = old; return out; })()`);
  assert.deepEqual(r, { collapsedStays: true, warned: true, diedWithoutWard: true, survivedWithWard: true });
});

test('great gates and clusters ask where to go; wards are sold by high-tech dealers', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); let s = null, gate = null;
    for (const x of nearSystems(10, 500)) { gate = x.locs.find(l => l.type === 'gate' && l.links.length > 1); if (gate) { s = x; break; } }
    const out = {};
    if (gate) { enterSystem(s.id); G.route = []; jump(gate); out.picker = UI.open === 'gate' && document.getElementById('panel').innerHTML.includes('data-a="gatejump"'); UI.close(); }
    else out.picker = 'none';
    let l = null; for (const x of nearSystems(8, 300)) for (const y of x.locs) if (!l && y.settle && y.dock && ['hightech', 'research'].includes(y.econ) && y.hazard === 0) l = y;
    enterSystem(l.sys); G.rep[l.owner] = 10; F.ents = []; UI.dock(l); G.p.credits = 50000; UI.tab = 'services'; UI.render(); ACT.ward(); ACT.ward(); out.wards = G.p.wards; out.paid = 50000 - G.p.credits;
    return out; })()`);
  assert.ok(r.picker === true || r.picker === 'none', 'multi-destination gate should open a picker');
  assert.equal(r.wards, 2); assert.equal(r.paid, 13000);
});

test('gravitic assist HUD toggles and gates sit a couple of AU out', () => {
  const g = game();
  const r = g.run(`(() => { ACT.undock(); const s = SYS(G.sys); const d = s.locs.filter(l => l.type === 'gate').map(l => hyp(l.fixed.x, l.fixed.y) / AU);
    const on = G.grav; G.grav = false; drawWorld(); drawHUD(); G.grav = true; return { on, minAU: Math.min(...d) }; })()`);
  assert.equal(r.on, true); assert.ok(r.minAU >= 2, 'gate at ' + r.minAU + ' AU');
});
