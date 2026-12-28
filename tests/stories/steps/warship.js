'use strict';
// The "warship" cheat code: what the ship carries afterwards, read back from the game.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const num = w => NUM[w] || +w;
const ROLE_WORDS = { gunner: 'gunner', engineer: 'engineer', pilot: 'pilot', tactician: 'tactician', medic: 'medic', xenolinguist: 'linguist' };
const WARHEADS = { conventional: 'conv', nuclear: 'nuke', antimatter: 'anti' };
const ship = world => world.play(() => ({
  hull: G.p.hull, armor: P.armor, maxArmor: P.st.maxArmor, shield: P.shield, maxShield: P.st.maxShield, energy: P.energy, maxEnergy: P.st.energyMax,
  shOff: !!P.shOff, lv: G.p.lv, side: !!G.p.side, retro: !!G.p.retro, mods: G.p.mods.slice(), weapons: G.p.weapons.slice(), mag: Object.assign({}, G.p.mag),
  magSize: G.p.magSize, msel: G.p.msel, craft: G.p.craft, wards: G.p.wards, huds: (G.p.huds || []).slice(), hudOn: hudOn('tactical'),
  crew: G.p.crew.map(c => Object.assign({}, c)), hands: G.p.hands, sp: G.p.sp, cargo: Object.assign({}, G.p.cargo)
}));
const tally = list => list.reduce((a, k) => (a[k] = (a[k] || 0) + 1, a), {});

Given('{int} light guided missiles are in her/his/their old ship\'s magazine', function (n) {
  return this.play(n => { G.p.mag = { 'conv-g': n }; G.p.magSize = 'light'; }, n);
});
Then('{captain} flies/fly a(n) {capital} with a sound hull', async function (c, hull) {
  const s = await ship(this); assert.equal(s.hull, hull); assert.equal(s.armor, s.maxArmor, 'hull integrity');
});
Then('all five of its systems are at Mk {int}', async function (mk) {
  assert.deepEqual((await ship(this)).lv, { armor: mk, shield: mk, reactor: mk, engine: mk, sensor: mk });
});
Then(/^it has strafe engines, a forward engine, (three|a) flak turrets?, and a galley$/, async function (n) {
  const s = await ship(this);
  assert.ok(s.side && s.retro, 'strafe and forward engines'); assert.deepEqual(tally(s.mods), { flak: num(n), galley: 1 });
});
Then(/^the game says (?:she|he|they) flies (an?) (.+), with a crew paid ([\d,]+) credits a day$/, function (art, name, pay) {
  assert.ok(this.cheatOut.includes(`fly ${art} ${name},`), this.cheatOut); assert.ok(this.cheatOut.includes(`${pay} credits a day`), this.cheatOut);
});
Then(/^her hardpoints hold (.+)$/, async function (list) {
  const want = {}, names = await this.play(() => Object.entries(WEAPONS).map(([k, w]) => [k, w.name]));
  for (const item of list.split(/, (?:and )?| and /)) {
    const m = item.match(/^(a|an|two|three) (.+?)(?: launcher)?$/), id = m && (names.find(([, n]) => m[2] === n || m[2] === n + 's' || m[2] === n.replace(/e?$/, 'es')) || [])[0];
    assert.ok(id, `no weapon in "${item}"`); want[id] = num(m[1]);
  }
  assert.deepEqual(tally((await ship(this)).weapons), want);
});
Then(/^her magazine holds (\d+) (light|medium|heavy) guided missiles(?:: (.+)|, all conventional)$/, async function (n, size, list) {
  const s = await ship(this), want = {};
  if (!list) want['conv-g'] = +n;
  else for (const m of list.matchAll(/(\d+) (conventional|nuclear|antimatter)/g)) want[WARHEADS[m[2]] + '-g'] = +m[1];
  assert.deepEqual(s.mag, want); assert.equal(s.magSize, size);
});
Then('a conventional missile is chosen to fire first', async function () { assert.equal((await ship(this)).msel, 'conv-g'); });
Then('both Kestrel escorts are in her/his/their hangar', async function () { assert.equal((await ship(this)).craft, 2); });
Then('{int} transit wards are racked', async function (n) { assert.equal((await ship(this)).wards, n); });
Then('her/his/their Tactical HUD is fitted and on', async function () {
  const s = await ship(this); assert.ok(s.huds.includes('tactical')); assert.equal(s.hudOn, true);
});
const crewList = list => {
  const want = {};
  for (const item of list.split(/, (?:and )?| and /)) {
    const m = item.match(/^(a|an|\d+) (\w+?)s?$/); assert.ok(m && ROLE_WORDS[m[2]], `no role in "${item}"`); want[ROLE_WORDS[m[2]]] = num(m[1]);
  }
  return want;
};
Then(/^her crew numbers (.+?)(, with her deckhand in the third berth)?$/, async function (list, third) {
  const s = await ship(this); assert.deepEqual(tally(s.crew.map(c => c.role)), crewList(list));
  if (third) assert.equal(s.hands, 1);
});
Then('her crew still numbers {int} specialists, with nobody signed on twice', async function (n) {
  assert.equal((await ship(this)).crew.length, n);
});
Then('all {int} of them are human, as she/he/they is/are', async function (n) {
  const s = await ship(this); assert.equal(s.sp, 'human'); assert.equal(s.crew.length, n); assert.ok(s.crew.every(c => c.sp === 'human'));
});
Then('her/his/their deckhand is still aboard', async function () { assert.equal((await ship(this)).hands, 1); });
Then('both deckhands are still aboard', async function () { assert.equal((await ship(this)).hands, 2); });
Then('one of the gunners is the Kesh who was already aboard', async function () {
  assert.ok((await ship(this)).crew.some(c => c.role === 'gunner' && c.sp === 'kesh' && c.name === 'Tik-Arrak'));
});
Then('her/his/their hold has {inventory}', async function (inv) {
  const s = await ship(this);
  for (const g in inv.cargo) assert.equal(s.cargo[g] || 0, inv.cargo[g], g);
});
When('her/his/their hull is down to half, half her/his/their missiles are spent, and one of her/his/their escorts is lost', function () {
  return this.play(() => {
    P.armor = P.st.maxArmor / 2; G.p.craft--;
    for (const k in G.p.mag) G.p.mag[k] = Math.floor(G.p.mag[k] / 2);
  });
});
Then('her/his/their hull, shields, and power are full', async function () {
  const s = await ship(this); assert.equal(s.armor, s.maxArmor); assert.equal(s.shield, s.maxShield); assert.equal(s.energy, s.maxEnergy);
});
When('{captain} flies/fly up to a small gate, presses/press J and picks/pick a destination', async function (c) {
  const r = await this.play(() => {
    const g = STORY.here().locs.find(l => l.type === 'gate' && l.links.every(to => linkRing(linkBetween(G.sys, to)) < 2));
    if (!g) return null;
    STORY.parkBeside(g); STORY.frames(5); STORY.mem.to = g.links[0]; STORY.press('KeyJ');
    if (UI.open === 'gate') STORY.click('gatejump', STORY.mem.to);
    if (!F.transit) return { transit: false, msgs: STORY.msgs().join(' | ') };
    STORY.crossing(); return { transit: true };
  });
  assert.ok(r, 'no small gate at the capital'); assert.ok(r.transit, `no transit: ${r.msgs}`);
});
