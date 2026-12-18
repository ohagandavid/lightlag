'use strict';
// The difficulty button in the Esc menu, and the setting this browser remembers (js/gui, so the
// whole page is loaded). What the three levels change in play is tests/unit/difficulty.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

function game(pre) { const g = load(); if (pre) g.run(pre); g.run('startNew(21)'); return g; }

test('the menu lists the difficulty under Settings, and it is Medium to begin with', () => {
  const g = game(); g.run('ACT.undock()');
  assert.equal(g.run('difficulty'), 'medium');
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
