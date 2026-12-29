'use strict';
// Tactical and mining HUDs, transponders, and the Tactician.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- the outfitter ----------
Given('{captain} docks/dock at the capital\'s outfitter', function (c) {
  return this.play(() => { STORY.dockAt(STORY.cylinder()); STORY.click('tab', 'outfit'); STORY.mem.c0 = G.p.credits; STORY.mem.bays0 = freeBays(); STORY.mem.mods0 = G.p.mods.length; });
});
When('{captain} buys/buy a Tactical HUD and a Mining HUD', function (c) {
  return this.play(() => { STORY.click('buyhud', 'tactical'); STORY.click('buyhud', 'mining'); });
});
Then('{captain} has/have paid {amount} credits', async function (c, n) {
  assert.equal(await this.play(() => STORY.mem.c0 - G.p.credits), n);
});
Then('both HUDs are fitted without using a facility bay', async function () {
  const s = await this.play(() => ({ huds: G.p.huds, bays: freeBays(), bays0: STORY.mem.bays0, mods: G.p.mods.length, mods0: STORY.mem.mods0 }));
  assert.deepEqual(s.huds, ['tactical', 'mining']);
  assert.equal(s.bays, s.bays0, 'free bays'); assert.equal(s.mods, s.mods0, 'facilities');
});
Then('the ship screen lists the Tactical HUD and the Mining HUD', async function () {
  const t = await this.play(() => { STORY.undock(); UI.ship('ship'); const t = $panel.querySelector('.huds').textContent; UI.close(); return t; });
  assert.match(t, /Tactical HUD, Mining HUD/);
});

// ---------- ships about ----------
// Places ships around the captain, held where they are put: raiders off to one side, beyond
// a patrol's reach of the patrols on the other, traders and wildlife close by.
const KINDS = { raider: ['raider', 'raider'], 'human patrol': ['human', 'patrol'], 'human trader': ['human', 'trader'], 'void-ray': ['fauna', 'fauna'] };
// Traders of the peoples that keep a custom, held where they are put: the screen @etiquette-zones.
const CALM = { Thalm: [-760, -420], Quiet: [830, 330], Vashti: [-640, 520], Kesh: [1150, -760], Oru: [120, -560] };
for (const sp of Object.keys(CALM)) KINDS[`${sp} trader`] = [sp.toLowerCase(), 'trader'];
const NUM = { a: 1, an: 1, two: 2, three: 3, four: 4 };
function place(world, list) {
  const items = list.split(/, and |, | and /).map(s => { const m = s.match(/^(a|an|two|three|four) (.+?)s?$/); if (!m || !KINDS[m[2]]) throw new Error(`no such ships: "${s}"`); return [NUM[m[1]], m[2]]; });
  return world.play((items, calm) => {
    const at = { raider: i => [1200 + 200 * i, 0], 'human patrol': i => [-1000 - 200 * i, 0], 'human trader': i => [0, -500 - 200 * i], 'void-ray': i => [0, 450 + 150 * i] };
    const K = { raider: ['raider', 'raider'], 'human patrol': ['human', 'patrol'], 'human trader': ['human', 'trader'], 'void-ray': ['fauna', 'fauna'] };
    for (const [sp, xy] of Object.entries(calm)) { at[sp + ' trader'] = () => xy; K[sp + ' trader'] = [sp.toLowerCase(), 'trader']; }
    F.ents = []; F.spawnT = 1e9; STORY.mem.ships = {};
    for (const [n, k] of items) {
      STORY.mem.ships[k] = [];
      for (let i = 0; i < n; i++) {
        const [x, y] = at[k](i), e = STORY.near(K[k][0], K[k][1], x, y);
        e.vx = P.vx; e.vy = P.vy; if (e.role !== 'trader') e.wp = { x: e.x, y: e.y }; e.angry = 0; e.smuggler = false;
        if (e.fac === 'fauna') e.name = 'Void-ray';
        if (calm[k.split(' ')[0]]) { e.vmax = 0; e.vx = 0; e.vy = 0; }
        STORY.mem.ships[k].push(e);
      }
    }
  }, items, CALM);
}
Given(/^(.+?) (?:is|are) within 2,000 m$/, function (list) { return place(this, list); });

const targetShip = (world, k) => world.play(k => {
  const e = STORY.mem.ships[k][0];
  for (let i = 0; i < 30 && F.target !== e; i++) STORY.press('Tab');
  if (F.target !== e) throw new Error(`Tab never reached the ${k}`);
}, k);
When('{captain} targets/target the human patrol', function (c) { return targetShip(this, 'human patrol'); });
When('{captain} targets/target the void-ray', function (c) { return targetShip(this, 'void-ray'); });

// The readout as the game shows it: each row's ship (by kind and number), side, and colour.
const rows = world => world.play(() => {
  const name = e => { for (const k in STORY.mem.ships || {}) { const i = STORY.mem.ships[k].indexOf(e); if (i >= 0) return `${k} ${i + 1}`; } return e.smuggler ? 'smuggler' : e.name; };
  return readout().map(r => ({ who: name(r.e), side: r.side, col: r.col, dark: r.dark, intel: r.intel, bars: [r.e.shield / (r.e.maxShield || 1), r.e.armor / r.e.maxArmor] }));
});
const COL = { red: '#ff5b4f', blue: '#6cb6ff', green: '#c6f06a' };

Then('the target readout shows only the human patrol', async function () {
  assert.deepEqual((await rows(this)).map(r => r.who), ['human patrol 1']);
});
Then('the target readout shows only the void-ray', async function () {
  assert.deepEqual((await rows(this)).map(r => r.who), ['void-ray 1']);
});
Then('the target readout lists the void-ray first, in green', async function () {
  this.rows = await rows(this);
  assert.deepEqual([this.rows[0].who, this.rows[0].col], ['void-ray 1', COL.green]);
});
Then('then the three nearest raiders, in red', function () {
  assert.deepEqual(this.rows.slice(1, 4).map(r => [r.who, r.col]), [1, 2, 3].map(i => [`raider ${i}`, COL.red]));
});
Then('then the two human patrols and the human trader, in blue', function () {
  const rest = this.rows.slice(4);
  assert.deepEqual(rest.map(r => r.who).sort(), ['human patrol 1', 'human patrol 2', 'human trader 1']);
  for (const r of rest) assert.equal(r.col, COL.blue, r.who);
});
Then('each line shows the ship\'s hull and shields', function () {
  for (const r of this.rows) for (const b of r.bars) assert.ok(Number.isFinite(b) && b >= 0 && b <= 1, `${r.who}: ${r.bars}`);
});
Then('the fourth raider is not listed', function () {
  assert.ok(!this.rows.some(r => r.who === 'raider 4'), this.rows.map(r => r.who).join(', '));
});
Then('the game says the Tactical HUD is off', async function () { assert.match(await this.play(() => STORY.lastMsg()), /Tactical HUD off/); });
Then('the game says the Mining HUD is off', async function () { assert.match(await this.play(() => STORY.lastMsg()), /Mining HUD off/); });

// ---------- the Tactician ----------
Given('a raider is within 2,000 m with its guns hot', async function () {
  await place(this, 'a raider');
  await this.play(() => {
    const e = STORY.mem.ships.raider[0]; e.x = P.x + 700; e.y = P.y; cheat().god = true;
    STORY.framesUntil(() => e.firedT != null, 'the raider to open fire', 900);
  });
});
const raiderRow = world => rows(world).then(rs => rs.find(r => r.who === 'raider 1'));
Then('the raider\'s line shows no power or weapons status', async function () {
  const r = await raiderRow(this); assert.ok(r, 'the raider is not listed'); assert.equal(r.intel, null);
});
Then('the raider\'s line shows its power and its weapon, hot', async function () {
  await this.play(() => { const e = STORY.mem.ships.raider[0], t0 = e.firedT; STORY.framesUntil(() => e.firedT !== t0, 'the raider to fire again', 900); });
  const r = await raiderRow(this), w = await this.play(() => wpn(STORY.mem.ships.raider[0].weapon).name);
  assert.ok(r.intel, 'no intel');
  assert.ok(r.intel.power >= 0 && r.intel.power <= 100, `power ${r.intel.power}`);
  assert.equal(r.intel.weapon, w); assert.equal(r.intel.hot, true);
});
Then('her/his/their crew includes a Tactician drawing {int} credits a day', async function (n) {
  const c = await this.play(() => G.p.crew.filter(c => c.role === 'tactician').map(c => ROLES[c.role].wage));
  assert.deepEqual(c, [n]);
});

// ---------- sensors ----------
Given('a raider sits {amount} m away', async function (d) {
  await place(this, 'a raider');
  await this.play(d => { const e = STORY.mem.ships.raider[0]; e.x = P.x + d; e.y = P.y; e.wp = { x: e.x, y: e.y }; }, d);
});
Then('the target readout does not list the raider', async function () {
  assert.ok(!(await raiderRow(this)), 'the raider is listed');
});
Then('the target readout lists the raider, in red', async function () {
  const r = await raiderRow(this); assert.ok(r, 'the raider is not listed'); assert.equal(r.col, COL.red);
});

// ---------- warships ----------
Given('a human patrol is within 2,000 m with its transponder on', async function () {
  await place(this, 'a human patrol');
  assert.equal(await this.play(() => transponder(STORY.mem.ships['human patrol'][0])), true);
});
const patrolRow = world => rows(world).then(rs => rs.find(r => r.who === 'human patrol 1') || world.play(() => { const e = STORY.mem.ships['human patrol'][0]; return { P: [P.x, P.y, G.mode, UI.open], E: [e.x, e.y], on: hudOn('tactical'), d: hyp(e.x - P.x, e.y - P.y), radar: P.st.radar, dead: e.dead, gone: e.gone, inF: F.ents.includes(e), side: tacSide(e) }; }).then(d => assert.fail(`not listed: ${JSON.stringify(d)}`)));
Then('the patrol is listed as an ally', async function () {
  const r = await patrolRow(this); assert.ok(r, 'not listed'); assert.deepEqual([r.side, r.col, r.dark], ['ally', COL.blue, false]);
});
When('a raider attacks the patrol', function () {
  return this.play(() => {
    const p = STORY.mem.ships['human patrol'][0], e = STORY.mem.raider = STORY.near('raider', 'raider', p.x - P.x - 500, p.y - P.y);
    e.grudge = p; e.enemy = p; cheat().ghost = true;
    STORY.framesUntil(() => transponder(p) === false, 'the patrol to go dark', 600);
  });
});
Then('the patrol switches its transponder off', async function () {
  assert.equal(await this.play(() => transponder(STORY.mem.ships['human patrol'][0])), false);
});
Then('the target readout lists the patrol as a threat, transponder off', async function () {
  const r = await patrolRow(this); assert.ok(r, 'not listed'); assert.deepEqual([r.side, r.col, r.dark], ['enemy', COL.red, true]);
});
When('the raider is destroyed and {int} seconds pass', function (s) {
  return this.play(s => {
    const e = STORY.mem.raider; if (!e.dead) kill(e, STORY.mem.ships['human patrol'][0]);
    STORY.mem.darkAt = transponder(STORY.mem.ships['human patrol'][0]);
    // the patrol holds station beside the captain meanwhile
    const p = STORY.mem.ships['human patrol'][0];
    for (let i = 0; i < Math.round(s * 60) + 30; i++) { p.wp = { x: P.x - 1000, y: P.y }; STORY.frames(1); }
  }, s);
});
Then('the patrol switches its transponder on again', async function () {
  assert.equal(await this.play(() => transponder(STORY.mem.ships['human patrol'][0])), true);
});

// ---------- smugglers ----------
Then('a trader carrying Dreamspore is within 2,000 m with its transponder off', async function () {
  const s = await this.play(() => { const e = F.ents.find(e => e.smuggler); return e && { role: e.role, cargo: e.cargo, d: hyp(e.x - P.x, e.y - P.y), xp: transponder(e) }; });
  assert.ok(s, 'no smuggler'); assert.equal(s.role, 'trader'); assert.equal(s.cargo, 'narc'); assert.ok(s.d < 2000, `${s.d} m`); assert.equal(s.xp, false);
});
Then('the target readout lists the smuggler as a threat, transponder off', async function () {
  const r = (await rows(this)).find(r => r.who === 'smuggler');
  assert.ok(r, 'not listed'); assert.deepEqual([r.side, r.col, r.dark], ['enemy', COL.red, true]);
});

// ---------- flying dark ----------
Then('her/his/their transponder is off and the HUD says so', async function () {
  const s = await this.play(() => ({ on: xpdrOn(), status: xpdrStatus() }));
  assert.equal(s.on, false); assert.match(s.status, /Transponder off/);
});
Then('a raider {amount} m away does not notice her/him/them', async function (d) {
  const noticed = await this.play(d => {
    const e = STORY.near('raider', 'raider', -d, 0); e.wp = { x: e.x, y: e.y }; e.vx = P.vx; e.vy = P.vy; STORY.mem.lurker = e;
    STORY.frames(60); return e.enemy === P;
  }, d);
  assert.equal(noticed, false);
});
When('a human patrol comes within {amount} m', function (d) {
  return this.play(d => {
    const e = STORY.mem.patrol = STORY.near('human', 'patrol', d - 300, 0); e.wp = { x: e.x, y: e.y }; e.vx = P.vx; e.vy = P.vy; cheat().god = true;
    STORY.frames(5);
  }, d);
});
Then('the patrol challenges her/him/them to light her/his/their transponder', async function () {
  const m = await this.play(() => { STORY.framesUntil(() => STORY.mem.patrol.chal != null, 'a challenge', 120); return STORY.msgs().join(' | '); });
  assert.match(m, /light your transponder/);
});
Then('after {int} seconds still dark the patrol treats her/him/them as hostile', async function (s) {
  const r = await this.play(s => { const e = STORY.mem.patrol; const before = hostileTo(e, P); STORY.frames(Math.round(s * 60) + 10); return { before, after: hostileTo(e, P) }; }, s);
  assert.deepEqual(r, { before: false, after: true });
});
Then('her/his/their transponder is on', async function () { assert.equal(await this.play(() => xpdrOn()), true); });
Then('her/his/their transponder is off', async function () { assert.equal(await this.play(() => xpdrOn()), false); });
Then('the patrol stands down', async function () {
  const r = await this.play(() => ({ hostile: hostileTo(STORY.mem.patrol, P), said: STORY.msgs().some(m => /Standing down/.test(m)) }));
  assert.deepEqual(r, { hostile: false, said: true });
});

// ---------- mining ----------
Then('every isotope-rich and crystal asteroid in radar range is tagged', async function () {
  const s = await this.play(() => {
    const tagged = new Set(mineTags().filter(t => t.roid).map(t => t.roid));
    const want = F.roids.filter(r => (r.type === 'rich' || r.type === 'crystal') && hyp(r.x - P.x, r.y - P.y) < P.st.radar);
    return { want: want.length, missed: want.filter(r => !tagged.has(r)).length };
  });
  assert.ok(s.want > 0, 'no rich or crystal asteroid nearby'); assert.equal(s.missed, 0);
});
Then('no plain ore or ice asteroid is tagged', async function () {
  assert.deepEqual(await this.play(() => mineTags().filter(t => t.roid && (t.roid.type === 'ore' || t.roid.type === 'ice')).map(t => t.roid.type)), []);
});
Then('every unlooted derelict in the system is tagged with its distance', async function () {
  const s = await this.play(() => {
    const want = SYS(G.sys).locs.filter(l => l.type === 'derelict' && G.looted[l.id] == null).map(l => l.id);
    const tags = mineTags().filter(t => t.loc);
    return { want, got: tags.map(t => t.loc.id), labels: tags.map(t => t.label) };
  });
  assert.deepEqual(s.got.sort(), s.want.sort());
  for (const l of s.labels) assert.match(l, / · [\d,]+ m$/);
});
Then('nothing is tagged', async function () { assert.equal(await this.play(() => mineTags().length), 0); });
Given('a crystal asteroid hiding a xeno-artifact drifts {int} m away', function (d) {
  return this.play(d => { const r = STORY.mem.roid = mkRoid(P.x + d, P.y, 30, 'crystal'); r.art = true; r.vx = r.vy = 0; F.roids.push(r); }, d);
});
const roidTag = world => world.play(() => { const t = mineTags().find(t => t.roid === STORY.mem.roid); return t && { label: t.label, col: t.col }; });
Then('the asteroid is tagged as crystal, not as an artifact', async function () {
  assert.deepEqual(await roidTag(this), { label: 'Crystal', col: '#b48cff' });
});
Then('the asteroid is tagged as an artifact, in gold', async function () {
  assert.deepEqual(await roidTag(this), { label: 'Artifact', col: '#ffd24a' });
});
When('{captain} breaks/break the asteroid', function (c) {
  return this.play(() => { const r = STORY.mem.roid; r.hp = 0; breakRoid(r, true); STORY.frames(2); });
});
Then('a xeno-artifact drifts among the pieces', async function () {
  assert.ok(await this.play(() => F.picks.some(k => k.g === 'artifact')));
});
When('a field of asteroids drifts in, one hiding a xeno-artifact', function () {
  return this.play(() => {
    runCheat('spawn asteroids');
    const r = mkRoid(P.x + 260, P.y - 140, 34, 'crystal'); r.art = true; r.vx = r.vy = r.va = 0; F.roids.push(r);
    const q = mkRoid(P.x - 300, P.y + 120, 30, 'rich'); q.vx = q.vy = q.va = 0; F.roids.push(q);
    STORY.frames(3);
  });
});

// ---------- gamepad ----------
const BTN = { up: 12, right: 15, down: 13, left: 14 };
When('{captain} holds/hold View and presses/press {word} on the D-pad', function (c, d) {
  return this.play(i => {
    if (!window.__padSet) {
      const pad = window.__pad = { id: 'Story pad (STANDARD GAMEPAD)', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
      window.__padSet = (i, v) => { pad.buttons[i] = { pressed: v > 0.5, value: v }; };
      STORY.frames(3);
    }
    window.__padSet(8, 1); STORY.frames(3);
    window.__padSet(i, 1); STORY.frames(3); window.__padSet(i, 0); STORY.frames(3);
    window.__padSet(8, 0); STORY.frames(3);
  }, BTN[d]);
});
Then('the Tactical HUD is off', async function () { assert.deepEqual(await this.play(() => [hasHud('tactical'), hudOn('tactical')]), [true, false]); });
Then('the Mining HUD is off', async function () { assert.deepEqual(await this.play(() => [hasHud('mining'), hudOn('mining')]), [true, false]); });
Then('the map did not open', async function () { assert.equal(await this.play(() => G.mode), 'fly'); });
Then('the key strip names View with the D-pad for the HUDs and the transponder', async function () {
  assert.equal(await this.play(() => hudHints()), '[View]+[↑] Toggle tactical HUD · [View]+[→] Toggle mining HUD · [View]+[↓] Toggle transponder');
});
