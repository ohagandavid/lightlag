'use strict';
// Keys in square brackets (tests/stories/keys-in-brackets.feature): the rules that need no page, rules 2 and 4 to 6.
// Rules 4 and 5 play js/flight (keyHint, the scan, and the one call a key makes to dock, land, or board). Rules 2
// and 6 read the scripts under js/ as text: what a script says to the captain is its string literals and the
// fixed parts of its template literals, and neither a comment nor what stands between ${ and } is text.
// Rules 1, 3, and 7 to 10 need the page and are in gui-keys-in-brackets.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { flight, rule } = require('../rules');
const layout = require('../layout');
const { code, WORDINGS, problems, namedWrong } = require('../wordings');

const g = flight();

test('No text in a script under js/ names a key alone in round brackets, or bare after "press", "hold", or "with": a key is 1 capital letter, 1 digit, Esc, Escape, Enter, Tab, Space, Shift, Home, or an arrow, and neither a comment nor what stands between ${ and } is text', () => {
  assert.ok(layout.files().length > 100, 'the scripts of js/ were found');
  const bad = namedWrong('round').concat(namedWrong('bare'));
  assert.deepEqual(bad, [], 'texts that name a key in round brackets or bare');
});

rule(g)('Each button of a combination stands in brackets of its own, joined by a plus sign: [View]+[↑], and never [View+↑]', () => {
  const r = g.play(() => {
    keyName = k => ({ T: 'View+↑', O: 'View+→', P: 'View+↓', F: 'A' })[k] || k;
    const out = { T: keyHint('T'), O: keyHint('O'), P: keyHint('P'), F: keyHint('F'), M: keyHint('M') };
    keyName = k => k;
    return out;
  });
  assert.deepEqual(r, { T: '[View]+[↑]', O: '[View]+[→]', P: '[View]+[↓]', F: '[A]', M: '[M]' });
});

rule(g)('F is the 1 key that docks, lands, and boards, and the scan of a derelict not yet stripped ends "Board with [F]."', () => {
  const r = g.play(() => {
    const wreck = { id: 'test:wreck', type: 'derelict', name: 'Derelict hauler', sys: G.sys, fixed: { x: P.x + 80, y: P.y }, radius: 40, seed: 1, tier: 1 };
    SYS(G.sys).locs.push(wreck);
    try {
      const alongside = []; listen('alongside', l => alongside.push(l.id));
      interact(); // what the key calls: the 1 call that docks, lands, or boards
      F.msgs = []; scanStart(); scanTick(5);
      return { alongside, said: F.msgs.map(m => m.text), looted: G.looted[wreck.id] != null };
    } finally { SYS(G.sys).locs.pop(); }
  });
  assert.deepEqual(r.alongside, ['test:wreck'], 'the call a key makes brings her alongside the wreck, to be boarded');
  assert.equal(r.said.length, 1, 'the scan says 1 thing');
  assert.match(r.said[0], /^Derelict hauler: life support dead, cargo bay sealed\. Board with \[F\]\.$/, 'the scan ends "Board with [F]."');
  // the keyboard: interact() is called from 1 key only, F, and E (which strafes) calls nothing that boards
  const keyboard = code('js/gui/input/keyboard.js');
  const callers = [...keyboard.matchAll(/case '(\w+)':[^\n]*?\binteract\(\)/g)].map(m => m[1]);
  assert.deepEqual(callers, ['KeyF'], 'F is the 1 key that calls interact()');
  assert.equal(/case 'KeyE'/.test(keyboard), false, 'E has no case of its own to board with');
});

// ---------- rule 6: the wordings that changed, each where it stands ----------
test('Each of the 24 wordings in this story\'s table reads as the table gives it, and the place it stands in no longer reads the old one', () => {
  assert.equal(WORDINGS.length, 24, 'the table has 24 wordings');
  const bad = problems();
  assert.deepEqual(bad, []);
});
