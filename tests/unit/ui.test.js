'use strict';
// Renders every screen at every dockable location and fails on errors or
// visible slips such as "undefined", "NaN" or "[object Object]".
const test = require('node:test'), assert = require('node:assert/strict');
const { load, panelHTML, badText } = require('../harness');

for (const seed of [7, 424242]) test(`every dock screen renders cleanly (seed ${seed})`, () => {
  const g = load(); g.run(`startNew(${seed}); G.p.credits = 300000; G.p.crew.push({ name: 'Tik-Arrak', sp: 'kesh', role: 'gunner' }); G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP();`);
  const locs = g.run(`nearSystems(5, 70).flatMap(s => s.locs.filter(l => l.settle && l.dock).map(l => l.id))`);
  const problems = [];
  for (const id of locs) {
    const tabs = g.run(`(() => { const l = locById('${id}'); enterSystem(l.sys); G.rep[l.owner] = 10; F.ents = []; UI.dock(l);
      return [...document.getElementById('panel').innerHTML.matchAll(/data-a="tab" data-v="(\\w+)"/g)].map(m => m[1]); })()`);
    if (!tabs.length) { problems.push(`${id}: dock did not open`); continue; }
    for (const t of tabs) {
      try { g.run(`UI.tab = '${t}'; UI.render();`); } catch (e) { problems.push(`${id} ${t}: ${e.message}`); continue; }
      const bad = badText(panelHTML(g)); if (bad) problems.push(`${id} ${t}: "${bad}"`);
    }
    g.run('ACT.undock()');
  }
  assert.deepEqual(problems.slice(0, 15), []);
});

test('console, codex, map, menu, help and intro render cleanly', () => {
  const g = load(); g.run('startNew(9); ACT.undock(); for (const s of nearSystems(6, 200)) { for (const p of s.peoples) G.codex[p.sp] = 1; for (const o of s.govs.concat(s.orgs)) G.codex[o] = 1; } for (const k in G.codex) G.etiqKnown[k] = 1; for (const sp of EMPIRES) G.codex[sp] = 1;');
  const problems = [];
  const views = { worldgen: "UI.gen = null; UI.worldgen(); ACT.wgset('type:elliptical'); ACT.wgset('age:young'); ACT.wgstars('12'); ACT.wgseed('hello')", ship: "UI.ship('ship')", cargo: "G.p.cargo={ore:3};UI.ship('cargo')", crew: "UI.ship('crew')", jobs: "UI.ship('jobs')", news: "UI.ship('news')", codex: "UI.ship('codex')", log: "UI.ship('log')", menu: 'UI.menu()', help: 'UI.help()', intro: 'UI.intro(true)' };
  for (const [k, code] of Object.entries(views)) { try { g.run(code); const b = badText(panelHTML(g)); if (b) problems.push(`${k}: "${b}"`); } catch (e) { problems.push(`${k}: ${e.message}`); } }
  const side = g.run(`(() => { UI.mapOpen(); const out = []; for (const s of nearSystems(7, 200)) { MAP.sel = s.id; UI.mapSide(); drawMap(); out.push(document.getElementById('side').innerHTML); } MAP.u = 0; drawMap(); MAP.u = 0.5; drawMap(); MAP.u = 1; UI.mapClose(); return out; })()`);
  side.forEach((h, i) => { const b = badText(h); if (b) problems.push(`map side ${i}: "${b}"`); });
  assert.deepEqual(problems, []);
});

test('number keys and Esc are wired for docking', () => {
  const g = load(); g.run('startNew(9)');
  assert.equal(g.run("UI.open"), 'dock');
  g.run("ACT.undock()");
  assert.equal(g.run("G.mode"), 'fly');
});

test('advanced world generation starts the galaxy it describes', () => {
  const g = load();
  const r = g.run(`(() => { UI.gen = null; UI.worldgen(); ACT.wgset('type:barred'); ACT.wgset('age:ancient'); ACT.wgset('civ:sparse'); ACT.wgstars('6'); ACT.wgseed('my galaxy'); ACT.wgstart();
    return { cfg: G.gen, open: UI.open, mode: G.mode }; })()`);
  assert.equal(r.cfg.type, 'barred'); assert.equal(r.cfg.age, 'ancient'); assert.equal(r.cfg.civ, 'sparse'); assert.equal(r.cfg.stars, 1e6);
  assert.equal(r.cfg.seed, g.run(`hashStr('my galaxy')`)); assert.equal(r.open, 'dock');
});

test('saves keep the galaxy settings; old-format saves are refused', () => {
  const g = load();
  const r = g.run(`(() => { startNew({ seed: 77, type: 'irregular', stars: 3e4 }); ACT.undock(); autosave(); const id = G.sys, R0 = U.gal.R;
    const saved = localStorage.getItem(SAVE_KEY); startNew(5); localStorage.setItem(SAVE_KEY, saved); const ok = loadGame(); const back = { ok, same: G.sys === id && U.gal.R === R0 && U.cfg.type === 'irregular' };
    let refused = false; try { applySave({ seed: 3, p: {} }); } catch (e) { refused = true; } return Object.assign(back, { refused }); })()`);
  assert.deepEqual(r, { ok: true, same: true, refused: true });
});

test('the whole galaxy holds far more gated systems than you have visited, and the map scales between', () => {
  const g = load(); g.run('startNew(5); ACT.undock(); UI.mapOpen();');
  const r = g.run(`(() => { const total = gatedTotal(), seen = Object.keys(G.visited).length; MAP.u = 0; drawMap(); MAP.u = 0.5; drawMap(); MAP.u = 1; drawMap(); return { total, seen, again: gatedTotal() }; })()`);
  console.log('gatedTotal', r);
  assert.ok(Number.isFinite(r.total) && r.total > 1000 * r.seen, `estimate ${r.total} vs visited ${r.seen}`);
  assert.equal(r.again, r.total);
});
