'use strict';
// Damage from a worn or failing gate link leads the Gate Transit window's news, in red,
// and turns the window's header gradient red.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Wears the link to condition cond, fixes the dice for the outcome, jumps with J and waits
// out the crossing, keeping the Gate Transit window open.
const crossWith = (cond, outcome) => function () {
  return this.play((cond, outcome) => {
    const m = STORY.mem, key = linkBetween(G.sys, m.to).key, L = linkInfo(key);
    G.wear[key] = L.base - L.decay * Math.max(0, G.day) - cond;
    // jump() rolls loss first, then damage
    const rolls = { sound: [false, false], rough: [false, true], fail: [true, true] }[outcome];
    const chance = R.chance; let i = 0; R.chance = () => rolls[Math.min(i++, rolls.length - 1)];
    try { STORY.press('KeyJ'); } finally { R.chance = chance; }
    if (!F.transit) throw new Error(`pressing J did nothing: "${STORY.lastMsg()}"`);
    STORY.crossing(600, true);
    if (UI.open !== 'transit') throw new Error(`no Gate Transit window (${UI.open || 'nothing'} open)`);
  }, cond, outcome);
};
When('the link is worn rough and {captain} jumps/jump through it', function (c) { return crossWith(0.4, 'rough').call(this); });
When('the link gives way as {captain} jumps/jump through it', function (c) { return crossWith(0.1, 'fail').call(this); });
When('the link is sound and {captain} jumps/jump through it', function (c) { return crossWith(1, 'sound').call(this); });

const panel = w => w.play(() => {
  const dock = document.querySelector('.dock'), first = dock.querySelector('ul.gossip li');
  const sp = getComputedStyle(dock.querySelector('.dh')).getPropertyValue('--sp').trim();
  return { hurt: dock.classList.contains('hurt'), sp, first: first ? { cls: first.className, text: first.textContent } : null,
    damage: [...dock.querySelectorAll('ul.gossip li.damage')].length };
});
Then('the Gate Transit window\'s first news is the hull damage, in red', async function () {
  const p = await panel(this);
  assert.ok(p.first, 'no news on the window'); assert.equal(p.first.cls, 'damage');
  assert.match(p.first.text, /Rough transit: .* link shook the hull \(−\d+ hull\)/);
});
Then('the Gate Transit window\'s first news says the ward burned out and the hull is critical, in red', async function () {
  const p = await panel(this);
  assert.ok(p.first, 'no news on the window'); assert.equal(p.first.cls, 'damage');
  assert.match(p.first.text, /transit ward burned out.*Hull critical/);
});
Then('the Gate Transit window has no damage news', async function () {
  assert.equal((await panel(this)).damage, 0);
});
Then('the window\'s header gradient is red', async function () {
  const p = await panel(this); assert.equal(p.hurt, true);
  if (p.sp) assert.equal(p.sp.toLowerCase(), '#ff4a3d');
});
Then('the window\'s header gradient is the usual lilac-blue', async function () {
  const p = await panel(this); assert.equal(p.hurt, false);
  if (p.sp) assert.equal(p.sp.toLowerCase(), '#6cc4ff');
});
