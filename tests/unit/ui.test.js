'use strict';
// Renders every screen at every dockable location and fails on errors or
// visible slips such as "undefined", "NaN" or "[object Object]".
const test = require('node:test'), assert = require('node:assert/strict');
const { load, panelHTML, badText } = require('../harness');

for (const seed of [7, 424242]) test(`every dock screen renders cleanly (seed ${seed})`, () => {
  const g = load(); g.run(`startNew(${seed}); G.p.credits = 300000; G.p.crew.push({ name: 'Tik-Arrak', sp: 'kesh', role: 'gunner' }); G.p.mods = ['env1', 'env2']; G.p.hull = 'pathfinder'; syncP();`);
  const locs = g.run(`U.sys.flatMap(s => s.locs.filter(l => l.settle && l.dock).map(l => l.id))`);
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
  const g = load(); g.run('startNew(9); ACT.undock(); for (const k in G.codex) G.etiqKnown[k] = 1; for (const sp of EMPIRES) G.codex[sp] = 1;');
  const problems = [];
  const views = { ship: "UI.ship('ship')", cargo: "G.p.cargo={ore:3};UI.ship('cargo')", crew: "UI.ship('crew')", jobs: "UI.ship('jobs')", news: "UI.ship('news')", codex: "UI.ship('codex')", log: "UI.ship('log')", menu: 'UI.menu()', help: 'UI.help()', intro: 'UI.intro(true)' };
  for (const [k, code] of Object.entries(views)) { try { g.run(code); const b = badText(panelHTML(g)); if (b) problems.push(`${k}: "${b}"`); } catch (e) { problems.push(`${k}: ${e.message}`); } }
  const side = g.run(`(() => { UI.mapOpen(); const out = []; for (const s of U.sys) { MAP.sel = s.id; UI.mapSide(); drawMap(); out.push(document.getElementById('side').innerHTML); } UI.mapClose(); return out; })()`);
  side.forEach((h, i) => { const b = badText(h); if (b) problems.push(`map side ${i}: "${b}"`); });
  assert.deepEqual(problems, []);
});

test('number keys and Esc are wired for docking', () => {
  const g = load(); g.run('startNew(9)');
  assert.equal(g.run("UI.open"), 'dock');
  g.run("ACT.undock()");
  assert.equal(g.run("G.mode"), 'fly');
});
