'use strict';
// Sound setting in the Esc menu (js/gui, so the whole page is loaded): on by default, toggles,
// persists in localStorage.
const test = require('node:test'), assert = require('node:assert/strict');
const { load, panelHTML } = require('../harness');

const soundBtn = g => (panelHTML(g).match(/data-a="mute"[^>]*>([^<]*)</) || [])[1];

test('sound defaults to on and the menu lists it under Settings', () => {
  const g = load(); g.run('startNew(9); ACT.undock(); UI.menu()');
  assert.equal(g.run('AUDIO.muted'), false);
  assert.match(panelHTML(g), /<h3>Settings<\/h3>/);
  assert.equal(soundBtn(g), 'Sound: on');
});

test('sound toggle persists and is read back at startup', () => {
  const g = load(); g.run('startNew(9); ACT.undock(); UI.menu()');
  g.run('ACT.mute()');
  assert.equal(g.run('AUDIO.muted'), true);
  assert.equal(soundBtn(g), 'Sound: off');
  assert.equal(g.store['lightlag.mute'], '1');
  g.run('AUDIO.muted = false; loadSoundSetting()');
  assert.equal(g.run('AUDIO.muted'), true, 'stored off is read back');

  g.run('ACT.mute()');
  assert.equal(soundBtn(g), 'Sound: on');
  g.run('AUDIO.muted = true; loadSoundSetting()');
  assert.equal(g.run('AUDIO.muted'), false, 'stored on is read back');
});

test('muted sound plays nothing', () => {
  const g = load(); g.run('startNew(9)');
  g.run(`var made = 0; AUDIO.ctx = { currentTime: 1, destination: {}, suspend() { }, resume() { },
    createGain() { made++; return { connect() { }, gain: { value: 0, setValueAtTime() { }, exponentialRampToValueAtTime() { } } }; },
    createOscillator() { made++; return { connect() { }, start() { }, stop() { }, frequency: { setValueAtTime() { }, exponentialRampToValueAtTime() { } } }; } }`);
  g.run("setSound(false); sfx('zap'); sfx('cash')");
  assert.equal(g.run('made'), 0);
  g.run("setSound(true); sfx('zap')");
  assert.ok(g.run('made') > 0);
});
