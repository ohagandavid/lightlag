'use strict';
// The Encyclopedia Galactica, Part 1: where a star is, what is uncharted, what the ships are,
// a meeting kept on an entry, a civilisation not yet met, and the gamepad.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const entry = world => world.play(() => STORY.enc.entry());
const field = (e, label) => e.fields.find(f => f.label === label);

// ---------- where a star is ----------
// The five figures of the system now open, as the game works them out, and the entry's words.
const where = world => world.play(() => { const e = STORY.enc.entry(), id = ENC.here().slice(7), w = ENC.get(ENC.here()).where; return { text: e.text, w, id, here: G.sys }; });
const saysWhere = async function () {
  const r = await where(this), w = r.w;
  assert.ok(r.text.includes(`${w.jumps} jump`), `jumps: ${r.text}`); assert.ok(r.text.includes(`${w.ly.toFixed(1)} ly`), 'light-years');
  assert.match(r.text, /above your plane|below your plane|level with you/);
  const d = n => `${n} ${n === 1 ? 'day' : 'days'}`;
  assert.ok(r.text.includes(`${d(w.days)} in gates`) && r.text.includes(`${d(w.lag)} of lightlag`), r.text);
};
Then('the entry says how many jumps away it lies, how many light-years, and whether above or below her plane', saysWhere);
Then('it says how many jumps away it lies, how many light-years, and whether above or below her plane', saysWhere);
Then('it gives the days in gates by the fastest route, and the days of lightlag', saysWhere);
Then('its star\'s class, its holder, its peoples, its settlements, and its gate links are links', async function () {
  const e = await entry(this);
  for (const l of ['Star', 'Held by', 'Peoples', 'Settlements', 'Gate links']) assert.ok(field(e, l) && field(e, l).links.length > 0, `"${l}" has no link: ${JSON.stringify(e.fields.map(f => [f.label, f.links]))}`);
});
Then('the capital\'s system is the one picked', async function () {
  assert.equal(await this.play(() => MAP.sel), await this.play(() => U.homeCiv.cap));
});
When('{captain} closes/close the map', function (c) { return this.play(() => STORY.press('KeyM')); });
Then('the entry is marked {string}', async function (mark) {
  const e = await entry(this), shown = await this.play(() => (document.querySelector('#panel .enc-mark') || {}).textContent);
  assert.equal(shown, mark, e.kind);
});
Then('the entry for that system is open, marked {string}', async function (mark) {
  const r = await this.play(() => ({ page: ENC.here(), want: 'system:' + STORY.mem.picked, mark: (document.querySelector('#panel .enc-mark') || {}).textContent }));
  assert.equal(r.page, r.want); assert.equal(r.mark, mark);
});
Then('it says it is the homeworld of the Kesh', async function () { assert.match((await entry(this)).text, /The homeworld of the Kesh/); });
Then('it names no star, no holder, no other people, and no settlements', async function () {
  const labels = (await entry(this)).fields.map(f => f.label);
  for (const l of ['Star', 'Held by', 'Peoples', 'Settlements', 'Gate links']) assert.ok(!labels.includes(l), `a "${l}" field`);
});
Then('it names no star, no peoples, and no settlements', async function () {
  const labels = (await entry(this)).fields.map(f => f.label);
  for (const l of ['Star', 'Peoples', 'Settlements']) assert.ok(!labels.includes(l), `a "${l}" field`);
});
When('{captain} opens/open the map and picks/pick a system one gate from the capital that she/he/they has/have not visited', function (c) {
  return this.play(() => {
    const id = links(G.sys).map(e => e.to).find(t => G.visited[t] == null && SYS(t).owner); if (!id) throw new Error('every neighbour of the capital is visited');
    STORY.press('KeyM'); MAP.sel = id; UI.mapSide(); STORY.mem.picked = id;
  });
});
Then('it names its holder, its status, and its gate links, as the map\'s side panel does', async function () {
  const r = await this.play(() => ({ e: STORY.enc.entry(), side: document.getElementById('side').textContent, id: STORY.mem.picked, owner: orgName(SYS(STORY.mem.picked).owner), gates: links(STORY.mem.picked).map(e => SYS(e.to).name) }));
  const held = field(r.e, 'Held by'), status = field(r.e, 'Status'), gates = field(r.e, 'Gate links');
  assert.ok(held && held.text.includes(r.owner) && r.side.includes(r.owner), 'holder'); assert.ok(status, 'status');
  assert.ok(gates && r.gates.every(g => gates.text.includes(g) && r.side.includes(g)), 'gate links');
});
Then('the gate map is open, with the same system picked', async function () {
  assert.deepEqual(await this.play(() => [G.mode, MAP.sel, STORY.mem.picked]), ['map', await this.play(() => STORY.mem.picked), await this.play(() => STORY.mem.picked)]);
});
Then('the button reads {string}, and is greyed', async function (label) {
  const b = await this.play(() => { const x = STORY.button('encmap'); return x && { text: x.textContent, disabled: x.disabled }; });
  assert.deepEqual(b, { text: label, disabled: true });
});

// ---------- a civilisation heard of but not met ----------
When('{captain} jumps/jump to a system next to Yrco', async function (c) {
  const r = await this.play(() => {
    const yrco = [...bfs(G.sys, 8, 600)].filter(([id]) => SYS(id).name === 'Yrco').map(([id]) => id)[0]; if (!yrco) throw new Error('no Yrco within eight jumps');
    const next = links(yrco).map(e => e.to).filter(t => hops(G.sys, t) < hops(G.sys, yrco)).sort((a, b) => hops(G.sys, a) - hops(G.sys, b))[0];
    STORY.mem.yrco = yrco; STORY.visit(next); return { yrco, at: G.sys === next };
  });
  assert.ok(r.at, 'did not arrive');
});
When('{captain} opens/open the map, picks/pick Yrco, and presses/press the link on its holder\'s name', function (c) {
  // the entry of the system picked opens with I; its holder is a link there
  return this.play(() => { STORY.press('KeyM'); MAP.sel = STORY.mem.yrco; UI.mapSide(); STORY.press('KeyI'); STORY.enc.follow(orgName(SYS(STORY.mem.yrco).owner)); });
});
Then('the entry gives the civilisation\'s name, its kind, and the species that founded it', async function () {
  const e = await entry(this), r = await this.play(() => { const o = ORG(SYS(STORY.mem.yrco).owner); return { name: o.name, kind: ORGKIND[o.kind], by: SP[o.sp].name, met: !!G.codex[o.id] }; });
  assert.equal(r.met, false); assert.equal(e.title, r.name); assert.ok(field(e, 'Kind').text === r.kind && field(e, 'Founded by').text === r.by, JSON.stringify(e.fields));
});
Then('it says they have not been contacted', async function () { assert.match((await entry(this)).text, /not (yet )?(been )?contacted/i); });
Then('it gives no alignment, no capital, and no standing', async function () {
  const labels = (await entry(this)).fields.map(f => f.label);
  for (const l of ['Alignment', 'Capital', 'Standing']) assert.ok(!labels.includes(l), l);
});

// ---------- a meeting ----------
Given('{captain} has/have hosted the envoys of a cold people aboard', async function (c) {
  const r = await this.play(() => {
    for (const s of nearSystems(12, 4000)) if (s.rogue) { const l = s.locs.find(l => l.cold); if (l) { G.day = 12.4; G.met[l.id] = G.day; G.codex[l.sp] = G.codex[l.owner] = 1; STORY.mem.metPeople = l.sp; STORY.mem.meetingAt = l.id; return l.id; } }
    return null;
  });
  assert.ok(r, 'no cold people within twelve jumps');
});
Then('the entry records the meeting, with its day and its settlement as a link', async function () {
  const e = await entry(this), at = await this.play(() => STORY.mem.meetingAt);
  assert.match(e.text, /Hosted aboard in a chilled hold on day 12\.4/); assert.ok(e.fields.some(f => f.links.includes('settlement:' + at)), 'no link to the settlement');
});
Then('its entry records the meeting too', async function () { assert.match((await entry(this)).text, /Hosted aboard in a chilled hold on day 12\.4/); });

// ---------- what the ships are ----------
Then('the entry gives its builder, its class, its description, and its figures', async function () {
  const e = await entry(this), r = await this.play(() => ({ h: HULL.kestrel, corp: CORPS[HULL.kestrel.corp].name }));
  assert.ok(field(e, 'Builder').text === r.corp && /class$/.test(field(e, 'Class').text) && e.text.includes(r.h.desc), e.text);
  assert.ok(field(e, 'Figures').text.includes(r.h.armor) && field(e, 'Figures').text.includes('Price'), 'figures');
});
Then('it lists the peoples whose yards sell it, as links', async function () {
  const f = field(await entry(this), 'Sold by'); assert.ok(f && f.links.filter(l => l.startsWith('species:')).length >= 2, JSON.stringify(f));
});
Then('the 12 hulls a yard sells, the 3 capital ships, the 3 hulls only others fly, and the 3 escort craft are listed', async function () {
  const refs = (await this.play(() => STORY.enc.terms().map(t => t.ref).filter(r => r.startsWith('ships.')))), n = p => refs.filter(r => r.startsWith(p)).length;
  assert.deepEqual([n('ships.hulls'), n('ships.capitals'), n('ships.wild'), n('ships.craft')], [12, 3, 3, 3]);
});
Then('the Quiet vessel, the Void-ray, and the Lithovore are among them', async function () {
  const names = await this.play(() => STORY.enc.terms().map(t => t.text));
  for (const n of ['Quiet vessel', 'Void-ray', 'Lithovore']) assert.ok(names.includes(n), n);
});

// ---------- with a gamepad ----------
const A = 0, L3 = 10;
When('{captain} presses/press the left stick in on the gamepad', function (c) { return this.play(i => window.__padPress(i), L3); });
When('{captain} opens/open the map and presses/press the left stick in on the gamepad', function (c) { return this.play(i => { STORY.press('KeyM'); window.__padPress(i); }, L3); });
When(/^(\w+) moves the outline to ([^"]+?) and presses A on the gamepad$/, function (c, what) { return this.play((w, a) => { STORY.enc.outlineTo(w.replace(/^the /, '')); window.__padPress(a); }, what, A); });
When(/^(\w+) moves the outline to ([^"]+?) under "([^"]+)" and presses A on the gamepad$/, function (c, what, under) { return this.play((w, u, a) => { STORY.enc.outlineTo(w.replace(/^the /, ''), u); window.__padPress(a); }, what, under, A); });
