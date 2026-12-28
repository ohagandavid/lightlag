'use strict';
// What the insurer's offer says about a lent skiff (js/gui/panels/death.js, so the whole page is
// loaded): rule 4 of tests/stories/the-lent-skiff.feature. The other rules are in lent-skiff.test.js.
const test = require('node:test'), assert = require('node:assert/strict');
const { load } = require('../harness');

test('Whenever a Wren Skiff is to be lent, the insurer\'s offer says, straight after "a used Wren Skiff" and with the lost ship\'s name: "The skiff comes as the yard built it: nothing fitted to your lost Kestrel Interceptor comes with it."', () => {
  const g = load();
  g.run('startNew(21); UI.close();');
  // the offer's words when she loses this hull
  const offer = (hull, mutiny, rider, credits) => g.play((hull, mutiny, rider, credits) => {
    UI.close();
    G.p.hull = hull; fitHull(hull); syncP(); G.p.rider = rider ? hull : null; G.p.credits = credits;
    F.dead = true; F.mutiny = mutiny;
    UI.death();
    return document.getElementById('panel').textContent.replace(/\s+/g, ' ');
  }, hull, mutiny, rider, credits);
  // "instead" closes the sentence that names the skiff when she cannot pay
  const said = name => new RegExp(`a used Wren Skiff( instead)?\\. The skiff comes as the yard built it: nothing fitted to your lost ${name} comes with it\\.`);

  for (const [hull, name] of [['kestrel', 'Kestrel Interceptor'], ['ironside', 'Ironside Cruiser']]) {
    assert.match(offer(hull, true, false, 10000000), said(name), `${name}: a mutiny without the rider`);
    assert.match(offer(hull, false, false, 1), said(name), `${name}: a battle, and she cannot pay`);
    assert.match(offer(hull, true, true, 1), said(name), `${name}: a mutiny with the rider, and she cannot pay`);
  }
  for (const [how, mutiny, rider] of [['the rider covers the mutiny', true, true], ['she pays the deductible', false, false]]) {
    const text = offer('kestrel', mutiny, rider, 10000000);
    assert.match(text, /will replace your Kestrel Interceptor/, how);
    assert.doesNotMatch(text, /as the yard built it/, `${how}: no skiff, so no word of one`);
  }
});
