'use strict';
// Plan from the dock, Part 2: a route with more than one stop. These steps plot stops on the map and on the Jobs
// tab, read "Your route" in the map's side panel, and fly a route from stop to stop. A system is named as the
// stories name it ("Akux"); a place by its full name ("Akux Claim Station", "Gen-ship Zanli").
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const SYSTEM = '(Akux|Vecotal|Darorpri|Belrha|Shalo|Nezandar|Saris)';
const CAPTAIN = '(?:[A-Z][a-z]+(?: [A-Z][a-z]+)?|she|he|they)';
const PLACE = '([A-Z][A-Za-z-]+(?: [A-Z][A-Za-z-]+)*)';
const NOTE = /No safe|already|at most|Route plotted/;

// ---------- accepting runs, and plotting stops ----------
Given(new RegExp(`^${CAPTAIN} has accepted the courier runs to ${PLACE} and to ${PLACE}$`), async function (a, b) {
  await this.play((a, b) => {
    const was = UI.tab; STORY.click('tab', 'jobs');
    for (const place of [a, b]) {
      const o = PORT.offers().find(j => j.to && locById(j.to).sname === place);
      if (!o) throw new Error(`the board has no run to ${place}: ${PORT.offers().map(j => j.desc).join(' | ')}`);
      STORY.click('accept', o.id);
    }
    STORY.click('tab', was);
  }, a, b);
});
Given(new RegExp(`^${CAPTAIN} has plotted a route to ${SYSTEM} and on to ${SYSTEM}$`), function (a, b) {
  return this.play((a, b) => { plotRoute(STORY.map.sys(a)); const r = addStop(STORY.map.sys(b)); if (!r.ok) throw new Error(r.text); }, a, b);
});
Given(/^\w+ has plotted a route of (\d+) stops$/, function (n) {
  return this.play(n => {
    plotRoute(STORY.map.sys('Akux'));
    for (const name of ['Vecotal', 'Darorpri', 'Belrha', 'Shalo', 'Nezandar']) addStop(STORY.map.sys(name));
    if (G.stops.length !== +n) throw new Error(`the route has ${G.stops.length} stops: ${G.stops.map(STORY.map.name)}`);
  }, n);
});
Given(new RegExp(`^every gate of ${SYSTEM} is worn through$`), function (n) {
  return this.play(n => { for (const e of links(STORY.map.sys(n))) { const L = linkInfo(e.key); G.wear[e.key] = L.base - L.decay * Math.max(0, G.day); } }, n);
});
When(new RegExp(`^${CAPTAIN} picks? ${SYSTEM} and clicks? "([^"]+)"$`), function (n, label) {
  return this.play((n, label) => {
    STORY.map.pick(n); const b = STORY.map.button(label); if (!b) throw new Error(`no "${label}" button on the map`);
    b.click(); STORY.frames(1);
  }, n, label);
});
When(new RegExp(`^${CAPTAIN} presses M, picks a system that is not on the route, and clicks? "([^"]+)"$`), function (label) {
  return this.play(label => {
    STORY.press('KeyM'); const id = links(G.sys).map(e => e.to).find(s => !G.route.includes(s) && !G.stops.includes(s));
    MAP.sel = id; UI.mapSide(); STORY.frames(1);
    const b = STORY.map.button(label); if (!b) throw new Error(`no "${label}" button on the map`);
    b.click(); STORY.frames(1);
  }, label);
});

// ---------- the route, as the game holds it ----------
Then(/^her route has (\d+) stops?, (\w+)(?: and then (\w+))?, of (\d+) jumps? and (\d+) days in gates$/, async function (n, a, b, jumps, days) {
  const r = await this.play(() => ({ stops: G.stops.map(STORY.map.name), jumps: G.route.length, days: routeDays(), rows: routeStops().length }));
  assert.deepEqual(r.stops, b ? [a, b] : [a]); assert.equal(r.stops.length, +n);
  assert.deepEqual([r.jumps, r.days, r.rows], [+jumps, +days, +n]);
});
Then(/^her route still has (\d+) stops$/, async function (n) { assert.equal(await this.play(() => G.stops.length), +n); });
Then(/^\w+ has no route$/, async function () { assert.deepEqual(await this.play(() => [G.stops.length, G.route.length]), [0, 0]); });
Then(/^\w+ has no route, and the side panel has no "Your route"$/, async function () {
  const r = await this.play(() => ({ stops: G.stops.length, route: G.route.length, section: !!STORY.map.sections()['Your route'] }));
  assert.deepEqual(r, { stops: 0, route: 0, section: false });
});
Then(new RegExp(`^"Your route" has a "Clear route" button, though ${SYSTEM} is not on the route$`), async function (n) {
  const r = await this.play(n => ({ on: G.stops.includes(STORY.map.sys(n)), picked: MAP.sel === STORY.map.sys(n), section: !!STORY.map.sections()['Your route'], clear: !!STORY.map.button('Clear route') }), n);
  assert.deepEqual(r, { on: false, picked: true, section: true, clear: true });
});
Then(new RegExp(`^the map draws the route through ${SYSTEM} and on to ${SYSTEM}$`), async function (a, b) {
  const r = await this.play(() => ({ on: mapOn(), stops: UI.mapMarks().stops.map(STORY.map.name), route: G.route.map(STORY.map.name) }));
  assert.ok(r.on, 'the map is not open'); assert.deepEqual(r.stops, [a, b]);
  assert.ok(r.route.indexOf(a) >= 0 && r.route.indexOf(a) < r.route.indexOf(b), `the route runs ${r.route}`);
});

// ---------- "Your route" in the side panel ----------
const said = text => text.replace(/\s+/g, ' ').trim();
async function gives(world, name, jumps, days, day) {
  const t = await world.play(name => { const li = STORY.map.stopRow(name); return li ? li.querySelector('small').textContent : null; }, name);
  assert.ok(t, `"Your route" has no ${name}`);
  assert.equal(said(t), `${jumps} ${+jumps === 1 ? 'jump' : 'jumps'} · ${days} days · arrive day ${day}`);
}
Then(new RegExp(`^the side panel gives, under "Your route", ${SYSTEM} as (\\d+) jumps?, (\\d+) days, arrive day (\\d+)$`), function (n, j, d, day) { return gives(this, n, j, d, day); });
Then(new RegExp(`^it gives ${SYSTEM} as (\\d+) jumps?, (\\d+) days, arrive day (\\d+)$`), function (n, j, d, day) { return gives(this, n, j, d, day); });
Then(new RegExp(`^under ${SYSTEM}, the courier run to ${PLACE} with (\\d+) days to spare$`), async function (n, place, days) {
  const r = await this.play((n, place) => { const li = STORY.map.stopRow(n); return li ? [...li.querySelectorAll('.atstop')].filter(p => !p.querySelector('.tag')).map(p => p.textContent) : null; }, n, place);
  assert.ok(r, `"Your route" has no ${n}`);
  assert.ok(r.some(t => t.includes(place) && said(t).endsWith(`${days} days to spare`)), `under ${n}: ${JSON.stringify(r.map(said))}`);
});
const KINDS = { 'courier run': 'courier', delivery: 'deliver', survey: 'survey' };
async function offerUnder(world, n, kind, mark) {
  return world.play((n, type, mark) => {
    const li = STORY.map.stopRow(n); if (!li) return null;
    const jobs = (MAP.offers.get(STORY.map.sys(n)) || []).map(o => o.job).filter(j => j.type === type);
    const p = [...li.querySelectorAll('.atstop')].find(p => jobs.some(j => p.textContent.includes(j.desc)));
    return p ? { tag: p.querySelector('.tag').textContent.trim(), text: p.textContent, red: [...p.querySelectorAll('.bad')].map(x => x.textContent) } : null;
  }, n, KINDS[kind], mark);
}
Then(new RegExp(`^under ${SYSTEM}, the offer of a (courier run|delivery|survey) is marked "([^"]+)", with (\\d+) days to spare$`), async function (n, kind, mark, days) {
  const r = await offerUnder(this, n, kind, mark);
  assert.ok(r, `under ${n}: no offer of a ${kind}`); assert.equal(r.tag, mark); assert.ok(said(r.text).endsWith(`${days} days to spare`), said(r.text)); assert.deepEqual(r.red, []);
});
Then(new RegExp(`^under ${SYSTEM}, the offer of a (courier run|delivery|survey) is marked "([^"]+)", (\\d+) days late, in red$`), async function (n, kind, mark, days) {
  const r = await offerUnder(this, n, kind, mark);
  assert.ok(r, `under ${n}: no offer of a ${kind}`); assert.equal(r.tag, mark); assert.deepEqual(r.red, [`${days} days late`]);
});

// ---------- the contract list ----------
async function besideRun(world, label, place) {
  const r = await world.play((label, place) => {
    const li = [...document.querySelectorAll('#panel ul.jobs li')].find(li => li.textContent.includes(place) && [...li.querySelectorAll('button')].some(b => b.textContent.trim() === label));
    if (!li) return false;
    [...li.querySelectorAll('button')].find(b => b.textContent.trim() === label).click(); STORY.frames(1); return true;
  }, label, place);
  assert.ok(r, `no "${label}" beside the run to ${place}`);
}
When(new RegExp(`^${CAPTAIN} clicks? "([^"]+)" beside the run to ${PLACE}( again)?$`), function (label, place, again) { return besideRun(this, label, place); });
Then(/^a note gives the route as (\d+) stops, (\d+) jumps, and (\d+) days in transit$/, async function (s, j, d) {
  const notes = await this.play(() => STORY.notes()); assert.ok(notes.includes(`Route plotted: ${s} stops, ${j} jumps, and ${d} days in transit.`), JSON.stringify(notes));
});
Then(new RegExp(`^the run to ${PLACE} reads "([^"]+)"$`), async function (place, text) {
  const r = await this.play(place => [...document.querySelectorAll('#panel ul.jobs li')].filter(li => li.textContent.includes(place)).map(li => [...li.querySelectorAll('.onroute')].map(s => s.textContent)).flat(), place);
  assert.ok(r.some(t => said(t) === text), `it reads ${JSON.stringify(r)}`);
});
Then(new RegExp(`^a note says ${SYSTEM} is already the route's last stop$`), async function (n) {
  const notes = await this.play(() => STORY.notes()); assert.ok(notes.some(t => t.includes(n) && /already the last stop/.test(t)), JSON.stringify(notes));
});
Then(/^a note says a route has at most (\d+) stops$/, async function (n) {
  const t = await this.play(() => [...document.querySelectorAll('#toast div')].map(d => d.textContent).concat(STORY.notes()));
  assert.ok(t.some(x => x.includes(`at most ${n} stops`)), JSON.stringify(t));
});

// ---------- flying it ----------
const gateTo = () => !!F.nav && F.nav.type === 'gate' && G.route.length > 0 && F.nav.links.includes(G.route[0]);
Then('her destination is the gate to the first system of her route', async function () { assert.equal(await this.play(gateTo), true); });
Then(new RegExp(`^her destination is the gate to ${SYSTEM}$`), async function (n) {
  const r = await this.play(n => ({ gate: !!F.nav && F.nav.type === 'gate' && F.nav.links.includes(STORY.map.sys(n)), nav: F.nav && F.nav.type }), n); assert.equal(r.gate, true, `the destination is ${r.nav}`);
});
When(new RegExp(`^${CAPTAIN} follows her route to ${SYSTEM}$`), function (n) {
  return this.play(n => {
    const to = STORY.map.sys(n);
    G.p.cargo.food = Math.max(G.p.cargo.food || 0, 400); G.p.credits = Math.max(G.p.credits, 20000); // fed and paid, so the long crossings end in a mutiny of no one
    for (let guard = 0; G.sys !== to && guard < 20; guard++) {
      F.ents = []; STORY.parkBeside(F.nav); STORY.press('KeyJ');
      if (!F.transit) throw new Error(`J at the gate did nothing: ${STORY.lastMsg()}`);
      STORY.crossing(); if (F.dead) throw new Error('the ship was lost');
    }
    if (G.sys !== to) throw new Error(`she is in ${SYS(G.sys).name}`);
  }, n);
});
When(new RegExp(`^${CAPTAIN} jumps through the gate to ${SYSTEM}, which is not on her route$`), function (n) {
  return this.play(n => {
    const to = STORY.map.sys(n); if (G.route.includes(to)) throw new Error(`${n} is on her route`);
    F.ents = []; STORY.parkBeside(gateFor(SYS(G.sys), to)); STORY.press('KeyJ');
    if (!F.transit) throw new Error(`J at the gate did nothing: ${STORY.lastMsg()}`); STORY.crossing();
  }, n);
});
Then(new RegExp(`^the autopilot is off, and her destination is ${PLACE}$`), async function (place) {
  const r = await this.play(() => ({ auto: F.auto, nav: F.nav && (F.nav.sname || F.nav.name) })); assert.deepEqual(r, { auto: false, nav: place });
});
When(new RegExp(`^${CAPTAIN} docks there$`), function () {
  return this.play(() => { const l = F.nav; F.ents = []; STORY.mem.c0 = G.p.credits; STORY.mem.job = G.jobs.find(j => j.to === l.id); STORY.dockAt(l); });
});

// ---------- a career saved before stops ----------
Given(new RegExp(`^that save holds a route to ${SYSTEM} as a career saved before this change would$`), function (n) {
  return this.play(n => {
    const g = JSON.parse(localStorage.getItem(SAVE_KEY)); g.route = layRoute([STORY.map.sys(n)], g.sys); g.v = 2; delete g.stops;
    localStorage.setItem(SAVE_KEY, JSON.stringify(g));
  }, n);
});
When(new RegExp(`^${CAPTAIN} loads the last save from the menu and opens the map$`), function () {
  return this.play(() => { STORY.press('Escape'); STORY.click('loadgame'); if (UI.open) throw new Error(`the ${UI.open} panel stayed open after loading`); STORY.map.open(); });
});
