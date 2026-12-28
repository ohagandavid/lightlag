'use strict';
// Cold company: size classes of hulls, and the cold-loving people of rogue planets who meet
// strangers only aboard a large-class ship.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- size classes ----------
When('{captain} looks/look over the hulls at the shipyard', async function (c) {
  this.yard = await this.play(() => {
    const l = STORY.mem.place ? locById(STORY.mem.place) : STORY.cylinder(); if (!(UI.open === 'dock' && PORT.loc === l)) { STORY.visit(l.sys); F.ents = []; STORY.dockAt(l); } STORY.click('tab', 'yard');
    return {
      listed: [...document.querySelectorAll('#panel .ships:not(.capships) article')].map(a => ({ name: a.querySelector('h3').textContent, cls: (a.querySelector('.hcls') || {}).textContent || '' })),
      classes: Object.fromEntries(HULLS.filter(h => !h.cap).map(h => [h.name, hullClass(h)])) // capital ships have classes of their own
    };
  });
});
Then('each hull is listed as light, medium or large', function () {
  const { listed, classes } = this.yard;
  assert.ok(listed.length > 0, 'no hulls on offer');
  for (const h of listed) assert.match(h.cls, /^(Light|Medium|Large) class$/, `${h.name}: "${h.cls}"`);
  for (const [name, cls] of Object.entries(classes)) assert.ok(['light', 'medium', 'large'].includes(cls), `${name}: ${cls}`);
});
Then('the {hull} is large-class', async function (hull) {
  assert.equal(await this.play(h => hullClass(h), hull), 'large');
});

// ---------- cold aliens on rogue planets ----------
Given('a rogue planet with a cold-loving people lies within twelve jumps', async function () {
  const found = await this.play(() => {
    for (const s of nearSystems(12, 4000)) if (s.rogue) { const l = s.locs.find(l => l.cold); if (l) { STORY.mem.place = l.id; return { sys: s.name, hops: hops(G.sys, s.id) }; } }
    return null;
  });
  assert.ok(found, 'no rogue planet with a cold-loving people within twelve jumps');
  this.cold = found;
});
Then('the planet has no star', async function () {
  const r = await this.play(() => { const l = locById(STORY.mem.place), s = SYS(l.sys); return { star: s.star, rogue: !!(s.rogue && l.rogue), type: locType(l) }; });
  assert.equal(r.star, null); assert.equal(r.rogue, true); assert.equal(r.type, 'Ice-hold');
});
Then('its settlement belongs to a species at home on frozen worlds', async function () {
  const r = await this.play(() => { const l = locById(STORY.mem.place); return { settle: l.settle, dock: l.dock, home: SP[l.sp].home, owner: ORG(l.owner).kind }; });
  assert.equal(r.settle, true); assert.equal(r.dock, true); assert.ok(r.home.includes('frozen'), r.home.join(', ')); assert.equal(r.owner, 'govt');
});

Given('{captain} flies/fly a(n) {hull}, a large-class ship', function (c, hull) {
  return this.play(h => { G.p.hull = h; syncP(); P.armor = P.st.maxArmor; P.shield = P.st.maxShield; UI.renderAny(); }, hull);
});

// Plots a route on the map and crosses each gate with J, as in play.
async function travelThere(world) {
  world.trip = await world.play(() => {
    const l = locById(STORY.mem.place), to = l.sys, d0 = G.day, promised = lag(G.sys, to);
    STORY.press('KeyM'); MAP.sel = to; UI.mapSide(); STORY.click('route', to); STORY.press('KeyM');
    let guard = 0;
    while (G.route.length && guard++ < 100) { STORY.parkBeside(F.nav); STORY.press('KeyJ'); STORY.crossing(); if (F.dead) break; }
    const arrived = G.sys === to, elapsed = G.day - d0;
    if (arrived) { F.ents = []; STORY.dockAt(l); }
    return { arrived, elapsed, promised, dead: !!F.dead, open: UI.open, hull: G.p.hull };
  });
  assert.equal(world.trip.dead, false, 'lost on the way'); assert.equal(world.trip.arrived, true, 'never arrived');
  assert.equal(world.trip.open, 'dock');
}
When('{captain} travels/travel there gate by gate in her/his/their {hull} and docks/dock', async function (c, hull) {
  assert.equal(await this.play(() => G.p.hull), hull);
  await travelThere(this);
});
When('{captain} travels/travel there gate by gate and docks/dock', async function (c) { await travelThere(this); });

Then('the cold aliens greet her/him/them', async function () {
  const r = await this.play(() => { const l = locById(STORY.mem.place); return { notes: PORT.notes.join(' | '), name: l.sname }; });
  assert.ok(r.notes.includes(`${r.name}: "`), `no greeting: ${r.notes}`);
});
Then(/^they decline to meet (?:her|him|them), because (?:her|his|their) ship is too small to host them$/, async function () {
  const r = await this.play(() => ({ host: !!STORY.button('hostcold'), text: STORY.panelText() }));
  assert.equal(r.host, false, 'offered to host them anyway'); assert.match(r.text, /too small to host them/);
});
Then('{captain} arrives/arrive only after the gate days have passed', function (c) {
  assert.ok(this.trip.promised > 0, 'no gate days at all');
  assert.ok(this.trip.elapsed >= this.trip.promised - 1e-6, `${this.trip.elapsed} days for a ${this.trip.promised}-day trip`);
});
Then('{captain} can host the cold aliens aboard', async function (c) {
  assert.ok(await this.play(() => { const b = STORY.button('hostcold'); return !!b && !b.disabled; }), 'no way to host them');
});
When('{captain} hosts/host them( in a chilled hold)( again)', async function (c) {
  this.host = await this.play(() => {
    const l = locById(STORY.mem.place), before = { credits: G.p.credits, rep: rep(l.owner) };
    STORY.tryClick('hostcold', l.id);
    return { before, after: { credits: G.p.credits, rep: rep(l.owner) }, met: G.met[l.id] != null, button: !!STORY.button('hostcold') };
  });
});
Then('{captain} has/have met them, and her/his/their encyclopedia records the meeting', async function (c) {
  assert.equal(this.host.met, true);
  // on the entry of the people met
  const entry = await this.play(() => { STORY.press('Escape'); STORY.enc.lookUp(SP[locById(STORY.mem.place).sp].name); const t = STORY.panelText(); UI.close(); STORY.dockAt(locById(STORY.mem.place)); return t; });
  assert.match(entry, /Meeting/); assert.match(entry, /Hosted aboard in a chilled hold/);
});
Then('their people think better of her/him/them', function () {
  assert.ok(this.host.after.rep > this.host.before.rep, `standing ${this.host.before.rep} -> ${this.host.after.rep}`);
});
Then('{captain} is/are paid for the first-contact data', function (c) {
  assert.ok(this.host.after.credits > this.host.before.credits, 'not paid');
});
Then('nothing more is gained: they have already met her/him/them', async function () {
  const h = this.host;
  assert.equal(h.button, false, 'offered again');
  assert.deepEqual(h.after, h.before);
  assert.match(await this.play(() => STORY.panelText()), /They remember you/);
});
