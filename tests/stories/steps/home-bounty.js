'use strict';
// Bounties on the system the captain is in, and a pack that is still there when she comes back
// (tests/stories/raiders-close-to-home.feature). The raiders are marked with the bounty's id.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

// ---------- a bounty on the port's own system ----------
Given(/^.+ docks at (.+), a port in the capital's system$/, async function (name) {
  const r = await this.play(name => {
    const l = settlements(U.homeCiv.cap).find(x => x.sname === name); if (!l) return null;
    F.ents = F.ents.filter(e => e.bounty || !hostileTo(e, P)); // a stray raider would keep the clamps shut
    STORY.dockAt(l); return { open: UI.open, at: PORT.loc && PORT.loc.sname };
  }, name);
  assert.ok(r, `no port called ${name} in the capital's system`); assert.deepEqual(r, { open: 'dock', at: name });
});
Given('its contract board offers a bounty on {int} raiders in that same system, due in {int} days', async function (n, days) {
  const r = await this.play((n, days) => {
    const j = boardJobs(PORT.loc).find(x => x.type === 'bounty' && x.sys === PORT.loc.sys && x.count === n);
    if (!j) return null;
    STORY.mem.job = j; STORY.click('tab', 'jobs');
    return { left: Math.round(j.deadline - G.day), shown: document.getElementById('panel').textContent.includes(j.desc) };
  }, n, days);
  assert.ok(r, 'the board offered no such bounty on this day'); assert.ok(r.shown, 'the contract board on screen does not show the bounty'); assert.equal(r.left, days);
});
Then('a note says the bounty target is located in this system, waiting for her to leave the dock', async function () {
  const r = await this.play(() => ({ notes: STORY.notes(), want: `Bounty target located in ${SYS(G.sys).name}, waiting for you to leave the dock. Marked red on radar.` }));
  assert.ok(r.notes.includes(r.want), r.notes.join(' / '));
});
// What the contract list says of the bounties in hand, read off the page. In flight it is the console's
// Jobs tab; docked, the board's Contracts tab, which lists them beside the postings.
const listed = world => world.play(() => {
  let root;
  if (G.mode === 'fly') { STORY.press('KeyI'); STORY.click('stab', 'jobs'); root = document.querySelector('#panel .jobs'); }
  else { STORY.click('tab', 'jobs'); root = document.getElementById('panel'); }
  const rows = [...root.querySelectorAll('li')].filter(li => li.querySelector('b').textContent === 'Bounty').map(li => ({ desc: li.querySelector('p').textContent, small: li.querySelector('small').textContent }));
  if (G.mode === 'fly') STORY.press('Escape');
  return rows;
});
Then('her contracts list shows {int} left', async function (n) {
  const r = await listed(this);
  assert.ok(r.some(x => x.small.includes(` · ${n} left`)), r.map(x => x.small).join(' / '));
});
Then('that bounty ends {string}', async function (end) {
  const r = await listed(this);
  assert.ok(r.some(x => x.desc.endsWith(end)), r.map(x => x.desc).join(' / '));
});
Then(/^the bounty on (.+)'s board, on raiders in (.+), ends "(.+)"$/, async function (board, sys, end) {
  const r = await this.play((board, sys) => {
    const l = nearSystems(4, 100).flatMap(x => settlements(x.id)).find(x => x.sname === board);
    const j = l && boardJobs(l).find(x => x.type === 'bounty' && SYS(x.sys).name === sys);
    return j ? j.desc : null;
  }, board, sys);
  assert.ok(r, `${board}'s board posts no bounty on ${sys} today`); assert.ok(r.endsWith(end), r);
});

// ---------- the pack ----------
When('{captain} destroys/destroy one of them', function (c) {
  return this.play(() => { STORY.mem.c0 = G.p.credits; kill(F.ents.find(e => e.bounty === STORY.mem.job.id && !e.dead), P); });
});
When('a human patrol destroys one of the marked raiders', function () {
  return this.play(() => {
    STORY.mem.c0 = G.p.credits; STORY.mem.rep = JSON.stringify(G.rep);
    const p = STORY.near('human', 'patrol', 600, 0); kill(F.ents.find(e => e.bounty === STORY.mem.job.id && !e.dead), p);
  });
});
Then('she has been paid nothing for it, and her standing is as it was', async function () {
  const r = await this.play(() => ({ paid: G.p.credits - STORY.mem.c0, same: JSON.stringify(G.rep) === STORY.mem.rep }));
  assert.equal(r.paid, 0); assert.ok(r.same, 'her standing changed');
});
Then(/^she is docked at ([A-Z][^.]*)$/, async function (name) {
  assert.deepEqual(await this.play(() => ({ open: UI.open, at: PORT.loc && PORT.loc.sname })), { open: 'dock', at: name });
});
Then('none of them is within {amount} of the dock', async function (m) {
  const d = await this.play(() => { const l = locPos(locById(G.p.lastDock), G.day); return F.ents.filter(e => e.bounty === STORY.mem.job.id && !e.dead).map(e => Math.hypot(e.x - l.x, e.y - l.y)); });
  assert.ok(d.length > 0 && d.every(x => x >= m), d.map(Math.round).join(', '));
});
Then('no marked raiders are waiting for her', async function () {
  assert.equal(await this.play(() => F.ents.filter(e => e.bounty === STORY.mem.job.id && !e.dead).length), 0);
});

// ---------- a hunt left part done ----------
Given(/^.+ has signed a bounty on (\d+) raiders in (.+), (\d+) gate days away$/, async function (n, name, days) {
  const r = await this.play((n, name) => {
    const s = nearSystems(12, 100).find(x => x.name === name); if (!s) return null;
    const j = STORY.mem.job = { id: 'story-bounty', type: 'bounty', sys: s.id, count: n, pay: 1200 + 650 * n, deadline: G.day + lag(G.sys, s.id) + 12, owner: 'human', target: raiderOrg(s), desc: `Destroy ${n} raiders in ${s.name}.` };
    G.jobs.push(j); return { lag: lag(G.sys, s.id), id: s.id };
  }, +n, name);
  assert.ok(r, `no system called ${name} nearby`); assert.equal(Math.round(r.lag), +days);
});
When('{captain} saves/save the game from the menu', async function (c) {
  this.saved = await this.play(() => { STORY.press('Escape'); STORY.click('save'); STORY.press('Escape'); return { sys: G.sys, day: G.day, open: UI.open }; });
  assert.equal(this.saved.open, null); delete this.saved.open;
});
When(/^.+ jumps through (.+)'s (\d+)-day gate and back$/, function (name, days) {
  return this.play((name, days) => {
    const sid = STORY.mem.job.sys, e = links(sid).find(e => e.days === days);
    if (!e) throw new Error(`no ${days}-day link from ${name}`);
    STORY.jumpTo(e.to); STORY.jumpTo(sid);
  }, name, +days);
});
When('{captain} jumps/jump through a gate to a neighbouring system and back', function (c) {
  return this.play(() => {
    const sid = G.sys, e = links(sid).slice().sort((a, b) => a.days - b.days)[0];
    STORY.mem.rep0 = rep(STORY.mem.job.owner); STORY.jumpTo(e.to); STORY.jumpTo(sid);
  });
});
When('{captain} abandons/abandon the bounty from the console', function (c) {
  return this.play(() => { STORY.press('KeyI'); STORY.click('stab', 'jobs'); STORY.click('abandon', STORY.mem.job.id); STORY.press('Escape'); });
});
Then('it is day {int}, and the bounty has {int} days left', async function (day, left) {
  const r = await this.play(() => ({ day: Math.round(G.day), left: Math.round(STORY.mem.job.deadline - G.day) }));
  assert.deepEqual(r, { day, left });
});
Then('a note says the bounty target is still in that system, with {int} left', async function (n) {
  const r = await this.play(N => ({ msgs: STORY.msgs(), want: `Bounty target still in ${SYS(STORY.mem.job.sys).name}: ${N} left. Marked red on radar.` }), n);
  assert.ok(r.msgs.includes(r.want), r.msgs.slice(-6).join(' / '));
});
