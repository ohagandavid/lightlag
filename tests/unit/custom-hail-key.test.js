'use strict';
// A people's custom names the hail key as the controls in her hands have it, wherever it is told
// (the last sentence of rule 3 of tests/stories/keys-in-brackets.feature). The catalogue's text holds the
// keyboard's "[H]" and does not change; customText() (js/flight/manners.js) gives it in words. The
// Tactician's line and the Encyclopedia line of a ship are tested in mind-your-distance.test.js; here are
// the 2 places in other parts of the game: a species' entry in the Encyclopedia Galactica (js/encyclopedia),
// and the cantina's word of advice (js/port). Each is read with the keyboard in her hands, and with a gamepad.
const test = require('node:test'), assert = require('node:assert/strict');
const { part } = require('../harness');

test('A people\'s custom names the hail key in the same way wherever it is told: the Etiquette field of a species\' entry, read with the keyboard and with a gamepad in her hands', () => {
  const g = part('encyclopedia'); g.run('beginCareer(21)');
  const r = g.play(() => {
    const k0 = keyName, out = {}, field = () => ENC.get('species:thalm').fields.find(f => f.label === 'Etiquette').parts.map(p => typeof p === 'string' ? p : p.text).join('');
    G.codex.thalm = 1; G.etiqKnown.thalm = 1;
    try {
      out.keyboard = field();
      keyName = k => k === 'H' ? 'B' : k; // the gamepad's hail button
      out.pad = field();
    } finally { keyName = k0; }
    out.text = SP.thalm.etiqText;
    return out;
  });
  assert.ok(r.text.includes('[H]'), 'the catalogue\'s text names the keyboard key: ' + r.text);
  assert.equal(r.keyboard, r.text);
  assert.equal(r.pad, r.text.replace('[H]', '[B]'));
});

test('A people\'s custom names the hail key in the same way wherever it is told: the cantina\'s word of advice about a people, read with the keyboard and with a gamepad in her hands', () => {
  const g = part('port'); g.run('beginCareer(21)');
  const r = g.play(() => {
    const k0 = keyName, out = {};
    const advice = () => { // every word of advice the cantina has about the Thalm, from a clean slate
      G.etiqKnown = {}; SYS(PORT.loc.sys).peoples.push({ sp: 'thalm' });
      try { return makeRumors(PORT.loc, 400).filter(x => x.k === 'tip' && x.sp === 'thalm').map(x => x.t); }
      finally { SYS(PORT.loc.sys).peoples.pop(); }
    };
    try {
      out.keyboard = advice();
      keyName = k => k === 'H' ? 'B' : k; // the gamepad's hail button
      out.pad = advice();
    } finally { keyName = k0; }
    out.text = SP.thalm.etiqText;
    return out;
  });
  assert.ok(r.text.includes('[H]'), 'the catalogue\'s text names the keyboard key: ' + r.text);
  assert.deepEqual(r.keyboard, [`A word of advice about the Thalm: ${r.text}`]);
  assert.deepEqual(r.pad, [`A word of advice about the Thalm: ${r.text.replace('[H]', '[B]')}`]);
});
