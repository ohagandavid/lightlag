'use strict';
// The screens: setting up each picture, and the check every picture must pass.
// (The photograph itself is taken after the scenario, in support/world.js.)
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

Given('a {int} by {int} pixel window', async function (width, height) {
  this.window = { width, height };
  await this.engine.resize(width, height);
});
Then('the screen reads cleanly', async function () {
  assert.deepEqual(await this.play(() => { STORY.frames(3); return STORY.slips(); }), []);
});

// ---------- the title screens ----------
When('{captain} opens/open How to play', function (c) { return this.play(() => STORY.click('help')); });

// ---------- flying ----------
When('{captain} thrusts/thrust for {count} seconds', function (c, s) { return this.play(s => STORY.hold('KeyW', s), s); });
When('a Kesh trader and a human patrol pass close by', function () {
  return this.play(() => { STORY.near('kesh', 'trader', -260, 200); STORY.near('human', 'patrol', 300, 180); STORY.frames(20); });
});
When('three raiders close in', function () {
  return this.play(() => { for (let i = 0; i < 3; i++) STORY.near('raider', 'raider', 350 + i * 80, -150 + i * 120); });
});
When('{captain} targets/target the nearest and holds/hold the trigger for a second and a half', function (c) {
  return this.play(() => { STORY.press('KeyR'); STORY.hold('Space', 1.5); });
});
When("{captain} travels/travel to the nearest system with an asteroid belt, in her own civilisation's space if she can", function (c) {
  return this.play(() => {
    const ns = nearSystems(4, 100), s = ns.find(x => x.belts.length && x.owner === U.homeCiv.id) || ns.find(x => x.belts.length);
    if (!s) throw new Error('no asteroid belt within four jumps');
    STORY.visit(s.id);
  });
});
When('{captain} lines/line up on an asteroid and holds/hold the trigger for a second and a half', function (c) {
  return this.play(() => { const r = F.roids[0]; P.x = r.x - 300; P.y = r.y; P.vx = 0; P.vy = 0; P.a = 0; STORY.hold('Space', 1.5); });
});
When('{captain} flies/fly close past the biggest planet in the system and zooms/zoom out a little', function (c) {
  return this.play(() => {
    const l = STORY.here().locs.filter(x => x.type === 'planet' && !x.moon).reduce((a, b) => b.radius > a.radius ? b : a);
    STORY.hover(l, l.radius + 120, 0); STORY.press('Minus'); STORY.press('Minus'); STORY.frames(4);
  });
});
When('{captain} flies/fly close past a planet with moons and a station and zooms/zoom out a little', function (c) {
  return this.play(() => {
    const locs = STORY.here().locs, around = i => locs.filter(x => x.orbit && x.orbit.p === i);
    const score = i => around(i).length + around(i).filter(x => x.type !== 'planet').length * 2;
    const ps = locs.map((l, i) => i).filter(i => locs[i].type === 'planet' && !locs[i].moon), i = ps.reduce((a, b) => score(b) > score(a) ? b : a);
    const l = locs[i]; STORY.hover(l, l.radius + 160, -120); STORY.press('Minus'); STORY.press('Minus'); STORY.press('Minus'); STORY.frames(4);
  });
});
When('{captain} flies/fly up to the capital\'s O\'Neill cylinder', function (c) {
  return this.play(() => { STORY.hover(STORY.cylinder(), 260, 120); STORY.frames(4); });
});
When('{captain} flies/fly up to a gate', function (c) {
  return this.play(() => { STORY.hover(STORY.here().locs.find(x => x.type === 'gate'), -260, 60); STORY.frames(4); });
});
When('{captain} travels/travel to the nearest rogue planet and flies/fly close past it', function (c) {
  return this.play(() => {
    const s = nearSystems(14, 2000).find(x => x.rogue); if (!s) throw new Error('no rogue planet within fourteen jumps');
    STORY.visit(s.id); F.ents = [];
    const l = s.locs.find(x => x.type === 'planet'); STORY.hover(l, l.radius + 200, 0); STORY.frames(4);
  });
});
When('{captain} travels/travel to the nearest ice-hold on a rogue planet in a(n) {hull} and docks/dock', function (c, hull) {
  return this.play(h => {
    let l = null;
    for (const s of nearSystems(16, 4000)) if (s.rogue && (l = s.locs.find(x => x.cold))) break;
    if (!l) throw new Error('no ice-hold within sixteen jumps');
    G.p.hull = h; G.p.hands = HULL[h].minCrew; G.p.cargo.food = 150; syncP(); STORY.visit(l.sys); F.ents = []; STORY.dockAt(l); STORY.frames(2);
  }, hull);
});

// ---------- gates ----------
When('the crossing is a little past halfway through the tunnel', function () {
  return this.play(() => STORY.framesUntil(() => F.transit && F.transit.t >= TRANSIT.IN + TRANSIT.TUN * 0.6, 'the middle of the crossing'));
});
When('{captain} travels/travel to the nearest great gate in a multiple-star group and zooms/zoom out', async function (c) {
  const ok = await this.play(() => {
    let g = null;
    for (const s of nearSystems(12, 800)) { if (groupOf(s.id).length < 2) continue; g = s.locs.find(l => l.type === 'gate' && l.cls === 3) || g; if (g && g.cls === 3) break; }
    if (!g) return false;
    STORY.visit(g.sys); F.ents = []; G.route = []; STORY.parkBeside(g); for (let i = 0; i < 6; i++) STORY.press('Minus'); STORY.frames(4);
    return true;
  });
  assert.ok(ok, 'no gate in a multiple-star group within twelve jumps');
});
When('{captain} crawls/crawl halfway to a neighbouring star of a multiple-star group', async function (c) {
  const ok = await this.play(() => {
    const s = nearSystems(8, 400).find(x => groupOf(x.id).length > 1); if (!s) return false;
    STORY.visit(s.id); const f = STORY.here().locs.find(l => l.type === 'farstar');
    F.ents = []; F.shots = []; P.x = f.centre.x * 0.42; P.y = f.centre.y * 0.42; P.a = Math.atan2(f.centre.y, f.centre.x); P.vx = Math.cos(P.a) * 300; P.vy = Math.sin(P.a) * 300;
    F.nav = f; F.auto = true; STORY.frames(4);
    return F.miniView === 'group';
  });
  assert.ok(ok, 'no multiple-star group within eight jumps, or the minimap did not show the group');
});
When('{captain} jumps/jump through four gates picked at random', function (c) {
  return this.play(() => {
    for (let i = 0; i < 4; i++) {
      const g = R.pick(STORY.here().locs.filter(x => x.type === 'gate')), to = R.pick(g.links);
      G.route = g.links.length > 1 ? [to] : []; G.stops = G.route.slice(); STORY.parkBeside(g); STORY.press('KeyJ');
      if (F.transit) STORY.crossing();
    }
  });
});

// (the map's steps are in map.js)

// ---------- docked ----------
When('{captain} opens/open the {word} tab', function (c, tab) { return this.play(tab => tab === 'Encyclopedia' ? STORY.click('stab', 'enc') : STORY.click('tab', tab === 'contracts' ? 'jobs' : tab), tab); });
When('{captain} opens/open the cantina tab and buys/buy a stranger a drink', function (c) {
  return this.play(() => { STORY.click('tab', 'cantina'); STORY.click('drink'); });
});
When('{captain} docks/dock at the nearest port of another people', function (c) {
  return this.play(() => {
    const l = [SYS(G.sys)].concat(nearSystems(14, 2000)).flatMap(s => s.locs).find(x => x.settle && x.dock && x.sp !== U.species && x.sp !== 'free' && x.hazard <= pstats().env && rep(x.owner) > -30);
    if (!l) throw new Error('no port of another people near');
    STORY.visit(l.sys); F.ents = []; STORY.dockAt(l);
  });
});

// ---------- worlds ----------
When('{captain} travels/travel to the nearest world with a primitive people and lands/land', function (c) {
  return this.play(() => {
    let l = null; for (const s of nearSystems(14, 2000)) { l = s.locs.find(x => x.primitive && PK[x.kind].hz < 5); if (l) break; } // a world a ship can land on
    if (!l) throw new Error('no primitive people within fourteen jumps');
    STORY.visit(l.sys); F.ents = []; STORY.dockAt(l);
  });
});
When('{captain} sends/send a landing party', function (c) { return this.play(() => STORY.click('expedition', STORY.mem.place)); });

// ---------- the console ----------
When('{captain} presses/press I and opens/open the {word} page', function (c, page) {
  return this.play(page => { STORY.press('KeyI'); STORY.click('stab', page); }, page);
});
Given('{captain} has/have met every civilisation and learnt Vashti and Kesh etiquette', function (c) {
  return this.play(() => { for (const o of U.pinned) G.codex[o.id] = G.codex[o.sp] = 1; G.codex.vashti = G.codex.kesh = G.etiqKnown.vashti = G.etiqKnown.kesh = 1; }); // etiquette is learnt from a people she has met
});

When('{captain} switches/switch to Classic graphics in flight', async function (c) {
  const mode = await this.play(() => { STORY.press('KeyL'); return localStorage.getItem('lightlag.graphics'); });
  assert.equal(mode, 'classic');
});
