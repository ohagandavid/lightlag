'use strict';
// Cheat codes, typed into the box in the pause menu.
const { When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Opens the pause menu (from flight, or undocking first), types the code and presses Enter.
async function enter(world, code) {
  const r = await world.play(code => {
    STORY.mem.day0 = STORY.mem.day0 != null ? STORY.mem.day0 : G.day;
    if (UI.open === 'dock' || UI.open === 'land') STORY.press('Escape');
    if (UI.open) UI.close();
    STORY.press('Escape');
    if (UI.open !== 'menu') throw new Error('the pause menu did not open');
    const box = document.getElementById('cheat'); STORY.type(box, code);
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    const out = (document.getElementById('cheatout') || {}).textContent || '';
    if (UI.open === 'menu') UI.close();
    return out;
  }, code);
  world.cheatOut = r; world.cheatCode = code;
}
When('{captain} enters/enter the cheat code {string}', function (c, code) { return enter(this, code); });
When('{captain} enters/enter the cheat codes {string} and {string}', async function (c, a, b) { await enter(this, a); await enter(this, b); });

Then('her/his/their purse holds {amount} credits', async function (n) {
  assert.equal(await this.play(() => G.p.credits), n);
});
Then('her/his/their log says she/he/they cheated', async function () {
  const r = await this.play(() => ({ log: G.log.map(e => e.text), cheated: !!G.cheated }));
  assert.ok(r.cheated); assert.ok(r.log.some(t => /^Cheat code used/.test(t)), r.log.join(' | '));
});
Then('her/his/their log does not mention cheating', async function () {
  const r = await this.play(() => ({ log: G.log.map(e => e.text), cheated: !!G.cheated }));
  assert.equal(r.cheated, false); assert.ok(!r.log.some(t => /cheat/i.test(t)), r.log.join(' | '));
});
Then('the game says it doesn\'t know that code and lists the ones it does', function () {
  assert.ok(this.cheatOut.includes(`Unknown cheat code "${this.cheatCode}"`), this.cheatOut);
  for (const c of ['credits N', 'warship [NAME]', 'hull NAME', 'weapon NAME', 'standing home N', 'invincible', 'invisible', 'spawn raider', 'goto ice-hold']) assert.ok(this.cheatOut.includes(c), `missing ${c}`);
});

// ---------- ships and weapons ----------
When('{captain} docks/dock at the capital\'s shipyard and buys/buy a(n) {hull}', function (c, hull) {
  return this.play(h => { STORY.dockAt(STORY.cylinder()); STORY.click('tab', 'yard'); STORY.click('buyship', h); }, hull);
});
Then('her/his/their pulse laser is still fitted', async function () {
  assert.ok((await this.play(() => G.p.weapons)).includes('pulse'));
});
Then('a Plasma Lance is fitted in place of her/his/their pulse laser', async function () {
  assert.deepEqual(await this.play(() => G.p.weapons), ['plasma']);
});
Then('a Seeker Missiles launcher is fitted alongside the Plasma Lance', async function () {
  const r = await this.play(() => ({ w: G.p.weapons, hull: G.p.hull }));
  assert.equal(r.hull, 'lancer'); assert.deepEqual(r.w, ['plasma', 'seeker']);
});

// ---------- places ----------
Then('{captain} is/are docked at the nearest ice-hold on a rogue planet', async function (c) {
  const r = await this.play(() => ({ open: UI.open, cold: !!(PORT.loc && PORT.loc.cold), rogue: !!(PORT.loc && PORT.loc.rogue), sys: G.sys, loc: PORT.loc && PORT.loc.id }));
  assert.equal(r.open, 'dock'); assert.ok(r.cold && r.rogue, 'not an ice-hold');
  await this.play(l => { STORY.mem.place = l; }, r.loc);
});
Then('no days have passed', async function () {
  const d = await this.play(() => G.day - STORY.mem.day0);
  assert.ok(d < 0.05, `${d} days passed`);
});

// ---------- standing ----------
const homeStation = () => { for (const s of nearSystems(14, 2000)) for (const l of s.locs) if (l.settle && l.dock && l.owner === U.homeCiv.id && l.hazard <= 1) return l.id; return null; };
Then('her/his/their own civilisation thinks she/he/they is/are {word}', async function (word) {
  assert.match(await this.play(() => repLabel(rep(U.homeCiv.id))), new RegExp('^' + word, 'i'));
});
Then('one of its stations refuses to let her/him/them dock', async function () {
  const r = await this.play(src => {
    const id = (0, eval)('(' + src + ')')(); if (!id) return null; STORY.mem.homeStn = id;
    const l = locById(id); STORY.undock(); STORY.parkBeside(l); STORY.frames(2); STORY.press('KeyF');
    return { open: UI.open, last: STORY.lastMsg() };
  }, homeStation.toString());
  assert.ok(r, 'no station of her own civilisation within fourteen jumps');
  assert.notEqual(r.open, 'dock'); assert.match(r.last, /Docking refused/);
});
Then('that station lets her/him/them dock', async function () {
  assert.equal(await this.play(() => { STORY.dockAt(locById(STORY.mem.homeStn)); return UI.open; }), 'dock');
});

// ---------- invincible and invisible ----------
When('three raiders close in and fire on her/him/them for twenty seconds', function () {
  return this.play(() => {
    F.ents = []; for (let i = 0; i < 3; i++) STORY.near('raider', 'raider', 350 + i * 80, -150 + i * 120);
    STORY.mem.a0 = { armor: P.armor, shield: P.shield };
    let fired = 0; const n0 = F.shots.length;
    for (let i = 0; i < 20 * 60; i++) { STORY.frames(1); P.vx = P.vy = 0; if (F.shots.some(s => s.own !== P)) fired++; }
    STORY.mem.enemyShots = fired;
  });
});
Then('her/his/their hull and shields are untouched', async function () {
  const r = await this.play(() => ({ armor: P.armor, shield: P.shield, max: P.st.maxShield, maxA: P.st.maxArmor, a0: STORY.mem.a0, fired: STORY.mem.enemyShots, dead: F.dead }));
  if (!r.a0) { assert.equal(r.dead, false); assert.equal(r.armor, r.maxA); assert.equal(r.shield, r.max); return; } // not under fire from the cheat's raiders: whole
  assert.ok(r.fired > 0, 'the raiders never fired'); assert.equal(r.dead, false);
  assert.equal(r.armor, r.a0.armor); assert.ok(r.shield >= r.a0.shield - 1e-6, `shields ${r.shield} of ${r.a0.shield}`);
});
When('the raiders keep firing for five seconds', function () {
  return this.play(() => { STORY.mem.a1 = P.armor + P.shield; for (let i = 0; i < 5 * 60 && !F.dead; i++) { STORY.frames(1); P.vx = P.vy = 0; } });
});
Then('her/his/their hull has taken damage', async function () {
  const r = await this.play(() => ({ now: F.dead ? 0 : P.armor + P.shield, before: STORY.mem.a1 }));
  assert.ok(r.now < r.before, `${r.now} of ${r.before}`);
});
When('a raider is {int} metres away', function (d) {
  return this.play(d => { F.ents = []; F.spawnT = 1e9; STORY.mem.raider = F.ents.length; STORY.near('raider', 'raider', d, 0); P.vx = P.vy = 0; }, d);
});
Then('the raider pays her/him/them no attention for ten seconds', async function () {
  const r = await this.play(() => {
    const e = F.ents[STORY.mem.raider], a0 = P.armor + P.shield; let aimed = 0;
    for (let i = 0; i < 600; i++) { STORY.frames(1); P.vx = P.vy = 0; if (e.enemy === P) aimed++; }
    return { aimed, hit: a0 - (P.armor + P.shield) };
  });
  assert.equal(r.aimed, 0, 'the raider targeted her'); assert.ok(r.hit <= 1e-6, `took ${r.hit} damage`);
});
When('{captain} fires/fire her/his/their guns', function (c) { return this.play(() => STORY.hold('Space', 0.3)); });
Then('the raider sees her/him/them and turns on her/him/them', async function () {
  const r = await this.play(() => {
    const e = F.ents[STORY.mem.raider]; let n = 0;
    for (let i = 0; i < 180 && e.enemy !== P; i++) { STORY.frames(1); n++; }
    return { enemy: e.enemy === P, ghost: !!(G.cheat && G.cheat.ghost) };
  });
  assert.equal(r.ghost, false, 'still invisible'); assert.equal(r.enemy, true, 'the raider never turned on her');
});

// ---------- spawning ----------
Then('a raider appears within {amount} metres', async function (d) {
  const r = await this.play(() => { const e = F.ents[F.ents.length - 1]; STORY.mem.spawned = F.ents.length - 1; return { fac: e.fac, d: hyp(e.x - P.x, e.y - P.y) }; });
  assert.equal(r.fac, 'raider'); assert.ok(r.d <= 1000, `${Math.round(r.d)} m`);
});
Then('a Kesh trader appears within {amount} metres', async function (d) {
  const r = await this.play(() => { const e = F.ents[F.ents.length - 1]; STORY.mem.spawned = F.ents.length - 1; return { fac: e.fac, role: e.role, d: hyp(e.x - P.x, e.y - P.y) }; });
  assert.equal(r.fac, 'kesh'); assert.equal(r.role, 'trader'); assert.ok(r.d <= 1000, `${Math.round(r.d)} m`);
});
Then('it is hostile to her/him/them', async function () {
  assert.equal(await this.play(() => hostileTo(F.ents[STORY.mem.spawned], P)), true);
});
Then(/^it is hostile to (?:her|him|them), though the Kesh themselves are not$/, async function () {
  const r = await this.play(() => ({ ship: hostileTo(F.ents[STORY.mem.spawned], P), rep: rep(civOf('kesh').id) }));
  assert.equal(r.ship, true); assert.ok(r.rep > -30, `the Kesh trader's civilisation standing ${r.rep}`);
});
Then('a field of at least {int} asteroids surrounds her/him/them', async function (n) {
  const near = await this.play(() => F.roids.filter(r => hyp(r.x - P.x, r.y - P.y) < 800).length);
  assert.ok(near >= n, `${near} asteroids nearby`);
});
When('{captain} lines/line up on the nearest one and mines/mine it to pieces', function (c) {
  return this.play(() => {
    const ore = F.roids.filter(r => r.type === 'ore' && hyp(r.x - P.x, r.y - P.y) < 800);
    const r = ore.reduce((a, b) => hyp(b.x - P.x, b.y - P.y) < hyp(a.x - P.x, a.y - P.y) ? b : a);
    STORY.mem.ore0 = G.p.cargo.ore || 0;
    STORY.mem.roid = { x: r.x, y: r.y }; P.x = r.x - r.r - 160; P.y = r.y; P.vx = 0; P.vy = 0; P.a = 0;
    STORY.mem.picks0 = F.picks.length; STORY.keyDown('Space');
    for (let i = 0; i < 1200 && r.hp > 0; i++) { STORY.frames(1); P.vx = P.vy = 0; P.a = Math.atan2(r.y - P.y, r.x - P.x); }
    STORY.keyUp('Space'); STORY.mem.broke = r.hp <= 0;
  });
});
Then('raw ore is drifting there for her/him/them to pick up', async function () {
  const r = await this.play(() => ({ broke: STORY.mem.broke, picks: F.picks.map(k => k.g), got: (G.p.cargo.ore || 0) - STORY.mem.ore0 }));
  assert.equal(r.broke, true, 'the asteroid never broke'); assert.ok(r.picks.includes('ore') || r.got > 0, `drifting: ${r.picks.join(', ')}`);
});
