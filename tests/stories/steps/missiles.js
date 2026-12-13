'use strict';
// Missiles and flak: launchers by hull, warheads, salvos, guidance, shooting missiles down,
// flak turrets, nuclear and antimatter blasts, the capital missile works, and the cheats.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// Puts the captain in a hull, as the shipyard would: facilities and magazine as asked.
const take = (world, hull, o = {}) => world.play((hull, o) => {
  const p = G.p, h = HULL[hull];
  p.hull = hull; p.pods = 0; p.quarters = 0; p.hands = Math.max(p.hands, h.minCrew - 1 - p.crew.length); p.cd = []; p.mods = o.mods || [];
  while (p.weapons.length > h.ws) p.weapons.pop();
  if (o.weapons) p.weapons = o.weapons;
  fitHull(hull); p.mag = o.mag || {}; p.magSize = launcher(hull).size; p.msel = MKINDS.find(k => p.mag[k]) || 'conv-u';
  if (h.cap) p.cargo.food = Math.max(p.cargo.food || 0, 400);
  syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; P.energy = P.st.energyMax;
  if (UI.open === 'dock') UI.render();
}, hull, o);
const hullId = name => ({ 'Wren Skiff': 'skiff', 'Pelican Hauler': 'pelican', 'Kestrel Interceptor': 'kestrel', 'Atlas Freighter': 'atlas', 'Ironside Cruiser': 'ironside', 'Concord Fleet Carrier': 'concord', 'Wayfarer Worldship': 'worldship' })[name];

// Out in open space, alone, at rest, nose along +x.
const openSpace = world => world.play(() => {
  STORY.undock(); F.ents = []; F.roids = []; F.mis = []; F.shots = []; F.auto = false; F.flip = null; F.spawnT = 1e9;
  P.x = 4e5; P.y = 4e5; P.vx = 0; P.vy = 0; P.a = 0; STORY.frames(2);
  P.armor = P.st.maxArmor; P.shield = P.st.maxShield; P.energy = P.st.energyMax;
});
// A raider at a bearing and distance from the captain, its guns and launcher quiet, so the
// story's own missiles are the only danger.
const raiderAt = (world, d, ang = 0, still = false) => world.play((d, ang, still) => {
  const e = spawnNPC('raider', 'raider', { x: P.x + Math.cos(ang) * d, y: P.y + Math.sin(ang) * d });
  e.x = P.x + Math.cos(ang) * d; e.y = P.y + Math.sin(ang) * d; e.vx = 0; e.vy = 0; e.a = ang + Math.PI;
  e.cd = 1e9; e.mag = 0; e.hostP = true; if (still) { e.acc = 0; e.turn = 0; }
  e.id = 'r' + F.ents.length; return F.ents.indexOf(e);
}, d, ang, still);
// Missiles fired at the captain by the first raider (or from around her, with ring).
const fireAt = (world, n, o = {}) => world.play((n, o) => {
  const e = F.ents.find(x => x.fac === 'raider'), out = [];
  for (let i = 0; i < n; i++) {
    const ang = o.ring ? i * TAU / n : Math.atan2(e.y - P.y, e.x - P.x), d = o.d || 900;
    const src = { x: P.x + Math.cos(ang) * d, y: P.y + Math.sin(ang) * d, vx: 0, vy: 0, size: 0, a: ang + Math.PI + (o.ring ? 0 : (i - (n - 1) / 2) * 0.05) + (o.off || 0) };
    const m = launchMissile(e, { size: o.size || 'light', wh: o.wh || 'conv', guided: o.guided !== false, tgt: P, a: src.a });
    m.x = src.x; m.y = src.y; m.x0 = e.x; m.y0 = e.y; out.push(m);
  }
  STORY.mem.salvo = out;
  return out.length;
}, n, o);
const mis = world => world.play(() => F.mis.map(m => ({ own: m.own === P ? 'P' : m.own.fac, guided: m.guided, wh: m.wh, size: m.size, burns: m.burns, heading: Math.atan2(m.vy - (m.own === P ? P.vy : 0), m.vx - (m.own === P ? P.vx : 0)), d: Math.hypot(m.x - P.x, m.y - P.y) })));
const hullOk = world => world.play(() => ({ armor: P.armor, max: P.st.maxArmor, shield: P.shield, maxS: P.st.maxShield }));

// ---------- launchers ----------
When(/^(?:she|he|they|[A-Z][a-z]+) takes? command of an? (.+)$/, function (name) { return take(this, hullId(name)); });
Then('her/his/their launcher fires {word} missiles from {int} tube(s) with a magazine of {int}', async function (size, tubes, mag) {
  const r = await this.play(() => { const L = launcher(); UI.ship('ship'); const t = document.querySelector('#panel .mis-mag').textContent; UI.close(); return { L, t }; });
  assert.deepEqual(r.L, { size, tubes, mag });
  assert.match(r.t, new RegExp(`^${tubes} × ${size} tubes?, 0/${mag} aboard`), r.t);
});

// ---------- the outfitter ----------
const shop = world => world.play(() => {
  if (UI.open !== 'dock') STORY.dockAt(STORY.cylinder());
  STORY.click('tab', 'outfit');
  return Object.fromEntries([...document.querySelectorAll('#panel li[data-mis]')].map(li => [li.dataset.mis, { sells: !!li.querySelector('button[data-a="buymis"]'), text: li.textContent }]));
});
When('{captain} visits/visit the outfitter in her/his/their Wren Skiff', async function (c) {
  assert.equal(await this.play(() => G.p.hull), 'skiff'); this.shop = await shop(this);
});
When('{captain} buys/buy a(n) {capital} and visits/visit the outfitter', async function (c, hull) {
  await this.play(h => { STORY.click('tab', 'yard'); STORY.click('buyship', h); }, hull); this.shop = await shop(this);
});
When('{captain} buys/buy a(n) {hull} and visits/visit the outfitter', async function (c, hull) {
  await this.play(h => { STORY.click('tab', 'yard'); STORY.click('buyship', h); }, hull); this.shop = await shop(this);
});
const sells = (shop, whs) => { for (const w of ['conv', 'nuke', 'anti']) for (const g of ['g', 'u']) assert.equal(shop[`${w}-${g}`].sells, whs.includes(w), `${w}-${g}: ${shop[`${w}-${g}`].text}`); };
Then('the outfitter sells conventional missiles, guided and unguided', function () { assert.ok(this.shop['conv-g'].sells && this.shop['conv-u'].sells); });
Then('not nuclear or antimatter missiles, saying her/his/their launcher is too small', function () {
  sells(this.shop, ['conv']);
  for (const k of ['nuke-g', 'nuke-u', 'anti-g', 'anti-u']) assert.match(this.shop[k].text, /too small/);
});
Then('the outfitter sells conventional and nuclear missiles but not antimatter', function () { sells(this.shop, ['conv', 'nuke']); });
Then('the outfitter sells all three warheads', function () { sells(this.shop, ['conv', 'nuke', 'anti']); });

// ---------- salvos ----------
Given('{captain} flies/fly an Atlas Freighter with {int} unguided conventional and {int} guided nuclear missiles', function (c, a, b) {
  return take(this, 'atlas', { mag: { 'conv-u': a, 'nuke-g': b } });
});
// The ripple: the remaining tubes of a salvo, still to fire.
const rippled = world => world.play(() => { const t = []; STORY.framesUntil(() => !F.launchQ.length, 'the salvo\'s last tube to fire', 600); return F.mis.map(m => m.t0); });
const gaps = t0 => t0.slice(1).map((t, i) => t - t0[i]);
Then('{int} unguided conventional missiles fly straight out along her/his/their nose, the second {float} seconds after the first', async function (n, gap) {
  const first = await this.play(() => F.mis.length);
  assert.equal(first, 1, 'the tubes fired together');
  const t0 = await rippled(this), a = await this.play(() => P.a), ms = (await mis(this)).filter(m => m.own === 'P');
  assert.equal(ms.length, n);
  for (const g of gaps(t0)) assert.ok(Math.abs(g - gap) < 0.02, `tubes ${gaps(t0)} s apart`);
  for (const m of ms) { assert.equal(m.guided, false); assert.equal(m.wh, 'conv'); assert.ok(Math.abs(Math.atan2(Math.sin(m.heading - a), Math.cos(m.heading - a))) < 0.01, `heading ${m.heading} vs nose ${a}`); }
});
Then('her/his/their magazine holds {int} unguided conventional and {int} guided nuclear missiles', async function (a, b) {
  const mag = await this.play(() => G.p.mag);
  assert.deepEqual(mag, { 'conv-u': a, 'nuke-g': b });
});
When('{captain} presses/press B and then X', function (c) {
  return this.play(() => { STORY.press('KeyB'); STORY.framesUntil(() => F.mcd <= 0, 'the launcher to reload'); STORY.press('KeyX'); STORY.framesUntil(() => !F.launchQ.length, 'the salvo\'s last tube to fire', 600); });
});
Then('{int} guided nuclear missiles are in flight', async function (n) {
  assert.equal((await mis(this)).filter(m => m.own === 'P' && m.guided && m.wh === 'nuke').length, n);
});

// ---------- guidance ----------
Given('a raider fires a guided conventional missile at her/him/them from {int} m away', async function (d) {
  if (!(await this.play(() => G.p.hull === 'kestrel'))) await openSpace(this);
  await raiderAt(this, d, 0);
  // off the rail a little to one side of her: the missile turns to her as it leaves
  await fireAt(this, 1, { d, off: this.facing ? 0 : 0.35 });
  this.hull0 = await hullOk(this);
});
When('{captain} dodges/dodge sideways three times as it closes', async function (c) {
  this.dodge = await this.play(() => {
    const m = STORY.mem.salvo[0], log = [];
    STORY.framesUntil(() => m.burnT <= 0 && m.burns < 3, 'the missile to turn onto her off the rail', 120);
    for (let i = 0; i < 3; i++) {
      const v = P.st.vmax * (i % 2 ? -1 : 1); P.vx = 0; P.vy = v; // a hard sideways jink
      const before = m.burns; STORY.frames(2);
      // with fuel left it corrects onto her again; with none, it can't
      if (before) STORY.framesUntil(() => m.life <= 0 || (m.burns < before && m.burnT <= 0), 'the missile to correct', 120);
      log.push({ burns: m.burns, d: Math.hypot(m.x - P.x, m.y - P.y), life: m.life });
    }
    return log;
  });
});
Then('the missile has spent all three manoeuvres', async function () {
  const m = await this.play(() => ({ burns: STORY.mem.salvo[0].burns, life: STORY.mem.salvo[0].life }));
  assert.equal(m.burns, 0, JSON.stringify(this.dodge)); assert.ok(m.life > 0, 'it is still flying');
});
Then('it flies on in a straight line and burns out without hitting her/him/them', async function () {
  const r = await this.play(() => {
    const m = STORY.mem.salvo[0], a0 = Math.atan2(m.vy, m.vx);
    STORY.framesUntil(() => m.life <= 0, 'the missile to burn out', 600);
    return { burnt: !!m.burnt, a: Math.atan2(m.vy, m.vx) - a0 };
  });
  assert.ok(r.burnt, 'it hit something'); assert.ok(Math.abs(r.a) < 1e-9, 'it turned again');
  assert.deepEqual(await hullOk(this), this.hull0);
});

// ---------- shooting missiles down ----------
Given('{captain} flies/fly a Kestrel Interceptor with Pulse Lasers', async function (c) {
  await take(this, 'kestrel', { weapons: ['pulse', 'pulse', 'pulse'] }); await openSpace(this); this.facing = true;
});
When('{captain} turns/turn to face it and fires/fire', async function (c) {
  await this.play(() => {
    const m = STORY.mem.salvo[0];
    STORY.keyDown('Space');
    for (let i = 0; i < 300 && m.life > 0; i++) { turnTo(P, Math.atan2(m.y - P.y, m.x - P.x), 1 / 60, P.st.turn); STORY.frames(1); }
    STORY.keyUp('Space');
  });
});
Then('the missile is shot down without detonating', async function () {
  const m = await this.play(() => ({ down: !!STORY.mem.salvo[0].down, life: STORY.mem.salvo[0].life }));
  assert.deepEqual(m, { down: true, life: 0 });
});
Given('a heavy conventional missile is flying at her/him/them', async function () {
  await openSpace(this); await raiderAt(this, 2500, 0); await fireAt(this, 1, { d: 2500, size: 'heavy' });
});
// A pulse laser shot of hers, meeting the missile where it is.
const shoot = (world, n) => world.play(n => {
  const m = STORY.mem.salvo[0];
  for (let i = 0; i < n; i++) { F.shots.push({ x: m.x, y: m.y, vx: 0, vy: 0, life: 0.5, dmg: 8, w: WEAPONS.pulse, own: P, col: WEAPONS.pulse.col }); STORY.frames(1); }
  return { life: m.life, hits: m.hits, down: !!m.down };
}, n);
When('one pulse laser shot hits it', async function () { this.m = await shoot(this, 1); });
When('seven more hit it', async function () { this.m = await shoot(this, 7); });
Then('it is still flying', function () { assert.ok(this.m.life > 0 && this.m.hits === 7, JSON.stringify(this.m)); });
Then('it is shot down', function () { assert.ok(this.m.down && this.m.life <= 0, JSON.stringify(this.m)); });

// ---------- flak ----------
Given('{captain} flies/fly a(n) {hull} with a flak turret fitted', async function (c, hull) { await take(this, hull, { mods: ['flak'] }); await openSpace(this); });
Given('{captain} flies/fly a(n) {hull} with {int} flak turrets fitted', async function (c, hull, n) { await take(this, hull, { mods: Array(n).fill('flak') }); await openSpace(this); });
Given('a raider fires a salvo of {int} guided conventional missiles at her/him/them from {int} m away', async function (n, d) {
  await raiderAt(this, d, 0); await fireAt(this, n, { d }); this.hull0 = await hullOk(this);
});
When('{captain} flies/fly on without firing', async function (c) {
  this.flak = await this.play(() => {
    const ms = STORY.mem.salvo;
    STORY.framesUntil(() => ms.every(m => m.life <= 0), 'the salvo to be gone', 600);
    const e = F.ents.find(x => x.fac === 'raider');
    return { down: ms.filter(m => m.down).length, hit: ms.filter(m => !m.down && !m.burnt).length, power: F.flak.power, bursts: F.flak.bursts, raider: e ? { armor: e.armor, max: e.maxArmor, shield: e.shield, maxS: e.maxShield } : null };
  });
});
Then('the flak turret shoots down all {int} missiles before they reach her/him/them', async function (n) {
  assert.equal(this.flak.down, n, JSON.stringify(this.flak)); assert.equal(this.flak.hit, 0);
  assert.deepEqual(await hullOk(this), this.hull0);
});
Then('the turret drew power while it fired', function () { assert.ok(this.flak.power > 0 && this.flak.power === this.flak.bursts * 3, JSON.stringify(this.flak)); });
Then('it never fired at the raider', function () {
  const r = this.flak.raider; assert.ok(r, 'the raider is gone'); assert.equal(r.armor, r.max); assert.equal(r.shield, r.maxS);
});
Given('{int} guided conventional missiles are fired at her/him/them at once from {int} m away', async function (n, d) {
  await raiderAt(this, 3000, 0, true); this.ring = { n, d };
});
Then('the turrets shoot down more of them than one turret alone', async function () {
  const run = async () => {
    await this.play(() => { F.mis = []; P.x = 4e5; P.y = 4e5; P.vx = 0; P.vy = 0; P.armor = P.st.maxArmor; P.shield = P.st.maxShield; P.energy = P.st.energyMax; P.flakCD = []; });
    await fireAt(this, this.ring.n, { d: this.ring.d, ring: true });
    return this.play(() => { const ms = STORY.mem.salvo; STORY.framesUntil(() => ms.every(m => m.life <= 0), 'the missiles to be gone', 600); return ms.filter(m => m.down).length; });
  };
  const two = await run();
  await this.play(() => { G.p.mods = ['flak']; syncP(); });
  const one = await run();
  assert.ok(two > one, `two turrets: ${two}, one turret: ${one}`);
});

// ---------- blasts ----------
Given('{captain} flies/fly an Atlas Freighter with guided nuclear missiles', async function (c) {
  await take(this, 'atlas', { mag: { 'nuke-g': 6 } }); await openSpace(this);
});
Given('three raiders fly in a tight group {int} m ahead of her/him/them', async function (d) {
  for (const dy of [-50, 0, 50]) await this.play((d, dy) => {
    const e = spawnNPC('raider', 'raider', { x: P.x + d, y: P.y + dy }); e.x = P.x + d; e.y = P.y + dy; e.vx = 0; e.vy = 0; e.acc = 0; e.turn = 0; e.cd = 1e9; e.mag = 0; e.hostP = true;
  }, d, dy);
  this.group = await this.play(() => F.ents.filter(e => e.fac === 'raider').map(e => ({ armor: e.armor, max: e.maxArmor })));
});
When('{captain} fires/fire a nuclear missile at the middle raider', async function (c) {
  this.blast = await this.play(() => {
    const rs = F.ents.filter(e => e.fac === 'raider'); F.target = rs[1];
    STORY.press('KeyX'); STORY.framesUntil(() => !F.mis.length && !F.launchQ.length, 'the missiles to land', 600);
    return rs.map(e => ({ dead: !!e.dead, armor: e.armor, max: e.maxArmor }));
  });
});
Then('the blast hurts all three raiders', function () {
  assert.equal(this.blast.length, 3);
  for (const r of this.blast) assert.ok(r.dead || r.armor < r.max, JSON.stringify(this.blast));
});
When('a raider closes to {int} m and she/he/they fires/fire another', async function (d) {
  await this.play(() => { F.ents = F.ents.filter(e => !e.dead); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; P.x += 2000; });
  const i = await raiderAt(this, d, 0, true);
  this.close = await this.play(i => {
    const e = F.ents[i]; F.target = e; P.a = 0;
    STORY.framesUntil(() => F.mcd <= 0, 'the launcher to reload'); STORY.press('KeyX'); const seen = new Set(F.mis);
    STORY.framesUntil(() => { F.mis.forEach(m => seen.add(m)); return !F.mis.length && !F.launchQ.length; }, 'the missiles to land', 600); const ms = [...seen];
    return { duds: ms.filter(m => m.dud).length, n: ms.length, raider: e.armor === e.maxArmor && e.shield === e.maxShield };
  }, i);
});
Then('the missile does not arm and her/his/their ship is unharmed', async function () {
  assert.ok(this.close.n > 0 && this.close.duds === this.close.n, JSON.stringify(this.close));
  assert.ok(this.close.raider, 'the raider was hurt');
  const h = await hullOk(this); assert.equal(h.armor, h.max); assert.equal(h.shield, h.maxS);
});
Then('an antimatter missile\'s blast reaches twice as far as a nuclear one\'s', async function () {
  this.am = await this.play(() => { const L = launcher(); return { size: L.size, anti: missileStats(L.size, 'anti'), nuke: missileStats(L.size, 'nuke'), conv: missileStats(L.size, 'conv') }; });
  assert.equal(this.am.size, 'heavy');
  assert.ok(this.am.nuke.blast > 0); assert.equal(this.am.anti.blast, 2 * this.am.nuke.blast);
});
Then('does ten times a conventional missile\'s damage', function () { assert.equal(this.am.anti.dmg, 10 * this.am.conv.dmg); });

// ---------- the missile works ----------
Given('{captain} flies/fly a(n) {capital} with an empty magazine', function (c, hull) { return take(this, hull); });
Given('her/his/their hold carries {int} refined metals and {int} machinery', function (metal, mach) {
  return this.play((metal, mach) => { G.p.cargo = { food: 400, metal, mach }; }, metal, mach);
});
Given('{captain} has/have cast off with a raider attacking', async function (c) {
  await this.play(() => { STORY.undock(); F.ents = []; F.mwT = 0; const e = spawnNPC('raider', 'raider', { x: P.x + 700, y: P.y }); e.x = P.x + 700; e.y = P.y; e.hostP = true; e.mag = 0; });
});
const pass = (world, s) => world.play(s => { STORY.undock(); STORY.frames(Math.round(s * 60) + 3); return { mag: Object.assign({}, G.p.mag), cargo: Object.assign({}, G.p.cargo), msgs: STORY.msgs() }; }, s);
When('{int} seconds pass in flight', async function (s) { this.works = await pass(this, s); });
When('{int} more seconds pass', async function (s) { this.works0 = this.works; this.works = await pass(this, s); });
Then('her/his/their missile works has built {int} heavy conventional missiles', async function (n) {
  assert.deepEqual(this.works.mag, { 'conv-g': n });
  assert.equal(await this.play(() => G.p.magSize), 'heavy');
});
Then('her/his/their hold has {int} refined metals and no machinery left', function (metal) {
  assert.equal(this.works.cargo.metal, metal); assert.equal(this.works.cargo.mach || 0, 0);
});
Then('no more missiles have been built, for lack of machinery', function () {
  assert.deepEqual(this.works.mag, this.works0.mag);
  assert.ok(this.works.msgs.some(m => /Missile works idle/.test(m)), this.works.msgs.slice(-5).join(' | '));
});
Then('her/his/their magazine is still empty', function () { assert.deepEqual(this.works.mag, {}); });

// ---------- cheats ----------
When('{captain} enters/enter the cheat code {string} in an Atlas Freighter', async function (c, code) {
  await take(this, 'atlas');
  await this.play(code => {
    if (UI.open === 'dock') STORY.press('Escape');
    STORY.press('Escape'); const box = document.getElementById('cheat'); STORY.type(box, code);
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    if (UI.open === 'menu') UI.close();
  }, code);
});
Then('her/his/their magazine holds {int} guided nuclear missiles', async function (n) {
  assert.deepEqual(await this.play(() => G.p.mag), { 'nuke-g': n });
});
When('{captain} casts/cast off and enters/enter the cheat code {string}', async function (c, code) {
  await this.play(code => {
    if (UI.open === 'dock') STORY.press('Escape');
    F.mis = []; STORY.press('Escape'); const box = document.getElementById('cheat'); STORY.type(box, code);
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    if (UI.open === 'menu') UI.close();
  }, code);
});
Then('the raider fires {int} guided conventional missiles at her/him/them from {int} m away, a quarter of a second apart', async function (n, d) {
  const t0 = await rippled(this);
  const ms = await this.play(() => F.mis.map(m => ({ own: m.own.fac, guided: m.guided, wh: m.wh, d: Math.hypot(m.x0 - P.x, m.y0 - P.y) })));
  assert.equal(ms.filter(m => m.own === 'raider' && m.guided && m.wh === 'conv').length, n);
  for (const m of ms) assert.ok(Math.abs(m.d - d) < 60, `launched ${m.d} m away`);
  for (const g of gaps(t0)) assert.ok(Math.abs(g - 0.25) < 0.02, `launched ${gaps(t0)} s apart`);
});

// ---------- the screen ----------
Given('a flak turret is fitted to her/his/their ship', function () { return this.play(() => { G.p.mods.push('flak'); syncP(); }); });
When('{captain} presses/press X and waits/wait most of a second', function (c) {
  return this.play(() => { const e = F.ents.find(x => x.fac === 'raider'); if (e) F.target = e; STORY.press('KeyX'); STORY.frames(48); });
});
Given('no other ships are about', function () { return this.play(() => { F.ents = []; F.spawnT = 1e9; }); });
