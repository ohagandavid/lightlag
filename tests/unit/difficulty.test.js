'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

function game(pre) { const g = load(); if (pre) g.run(pre); g.run('startNew(21)'); return g; }

test('difficulty defaults to medium, and medium is the original balance', () => {
  const g = game();
  assert.equal(g.run('difficulty'), 'medium');
  assert.deepEqual(g.run('diff()'), { name: 'Medium', dmgTaken: 1, raiders: 1, deductible: 0.12, sellRatio: 0.9 });
  const r = g.run(`(() => { const l = PORT.loc, gd = goodsAt(l)[0];
    const sell = sellPrice(l, gd), orig = Math.max(1, Math.round(priceOf(l, gd) * 0.9));
    ACT.undock(); F.ents = []; G.p.armor = null; G.p.shield = null; syncP(); P.shield = 0; const a0 = P.armor;
    damage(P, 10, { sm: 1, am: 1 }, null);
    return { sell, orig, lost: a0 - P.armor, cost: deathCost(), orig2: Math.round(HULL[G.p.hull].price * 0.12) }; })()`);
  assert.equal(r.sell, r.orig); assert.equal(r.lost, 10); assert.equal(r.cost, r.orig2);
  assert.match(g.run('UI.menu(), document.getElementById("panel").innerHTML'), /<h3>Settings<\/h3>[\s\S]*Difficulty: Medium/);
});

test('invalid or missing stored difficulty falls back to medium', () => {
  for (const v of ['', 'nightmare', 'constructor', 'toString', 'MEDIUM']) {
    const g = load(); g.store['lightlag.difficulty'] = v;
    // re-run the startup read against the seeded store
    g.run(`difficulty = 'medium'; try { const d = localStorage.getItem(DIFF_KEY); if (validDiff(d)) difficulty = d; } catch (e) { }`);
    assert.equal(g.run('difficulty'), 'medium', v);
  }
  const g = load(); g.run('setDifficulty("bogus")'); assert.equal(g.run('difficulty'), 'medium');
});

test('easy and hard move each lever the right way', () => {
  const g = game();
  const at = lvl => g.run(`(() => { setDifficulty('${lvl}'); const l = locById(G.p.lastDock), gd = goodsAt(l)[0];
    ACT.undock(); G.p.armor = null; G.p.shield = null; syncP(); P.shield = 0; const a0 = P.armor;
    damage(P, 10, { sm: 1, am: 1 }, null); const lost = a0 - P.armor;
    // raider presence on arrival, averaged over many entries into a pirate-heavy system nearby: the worst
    // one where even Hard leaves a raid short of certain (raider dens, at a chance of 1, are always raided)
    const s = nearSystems(8, 300).filter(x => x.pirate * DIFFICULTY.hard.raiders < 1).reduce((a, b) => b.pirate > a.pirate ? b : a); let raiders = 0;
    for (let i = 0; i < 300; i++) { enterSystem(s.id); raiders += F.ents.filter(e => e.fac === 'raider' && !e.bounty).length; }
    enterSystem(l.sys); UI.dock(l);
    return { lost, raiders, cost: deathCost(), sell: sellPrice(l, gd), buy: priceOf(l, gd) }; })()`);
  const e = at('easy'), m = at('medium'), h = at('hard');
  assert.ok(e.lost < m.lost && m.lost < h.lost, `damage ${e.lost} ${m.lost} ${h.lost}`);
  assert.ok(e.raiders < m.raiders && m.raiders < h.raiders, `raiders ${e.raiders} ${m.raiders} ${h.raiders}`);
  assert.ok(e.cost < m.cost && m.cost < h.cost, `deductible ${e.cost} ${m.cost} ${h.cost}`);
  assert.ok(e.sell / e.buy > m.sell / m.buy && m.sell / m.buy > h.sell / h.buy, 'sell spread');
});

test('menu button cycles easy -> medium -> hard, persists, and takes effect mid-game', () => {
  const g = game();
  const seq = g.run(`(() => { ACT.undock(); const out = [];
    for (let i = 0; i < 3; i++) { ACT.difficulty(); out.push([difficulty, localStorage.getItem('lightlag.difficulty'), /Difficulty: (\\w+)/.exec(document.getElementById('panel').innerHTML)[1]]); }
    return out; })()`);
  assert.deepEqual(seq, [['hard', 'hard', 'Hard'], ['easy', 'easy', 'Easy'], ['medium', 'medium', 'Medium']]);
  // a fresh page load reads the stored value
  const g2 = load(); g2.store['lightlag.difficulty'] = 'easy';
  g2.run(`try { const d = localStorage.getItem(DIFF_KEY); if (validDiff(d)) difficulty = d; } catch (e) { }`);
  assert.equal(g2.run('diff().name'), 'Easy');
  // not stored in the save: saves load as before and keep the current setting
  g.run(`setDifficulty('hard'); autosave(); setDifficulty('easy'); loadGame();`);
  assert.equal(g.run('difficulty'), 'easy');
  assert.equal(g.run('"difficulty" in G'), false);
});

test('startup read survives a throwing localStorage', () => {
  const g = load();
  g.run(`localStorage.getItem = () => { throw new Error('denied'); }; localStorage.setItem = () => { throw new Error('denied'); };
    difficulty = 'medium'; try { const d = localStorage.getItem(DIFF_KEY); if (validDiff(d)) difficulty = d; } catch (e) { }
    setDifficulty('hard');`);
  assert.equal(g.run('difficulty'), 'hard');
});
