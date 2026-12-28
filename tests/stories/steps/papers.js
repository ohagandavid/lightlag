'use strict';
// Who you are: the captain's papers, the window a new career opens on. These are the only steps
// that stop at them; every other step that starts a career reads them and closes them.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');

const BUTTON = 'To the dock (Enter)';
const PAD_A = 0;

// What the papers on screen say: their text, the first line, each labelled figure, and the parts.
const readPapers = world => world.play(() => {
  const el = document.querySelector('#panel .papers');
  if (UI.open !== 'papers' || !el) throw new Error(`the captain's papers are not open (${UI.open || G && G.mode})`);
  const text = e => e.textContent.replace(/\s+/g, ' ').trim();
  const facts = {};
  for (const dt of el.querySelectorAll('dt')) facts[text(dt)] = text(dt.nextElementSibling);
  const [who, ship] = el.querySelectorAll('.cols > div');
  return {
    title: text(el.querySelector('h2')), first: text(el.querySelector('.dh p')), text: text(el), facts, who: text(who), ship: text(ship),
    button: [...el.querySelectorAll('button')].map(text), slips: STORY.slips()
  };
});
// The game's own words and figures, to check the papers against.
const truth = world => world.play(() => {
  const l = locById(G.p.lastDock), s = SP[G.p.sp];
  return {
    system: SYS(l.sys).name, civ: U.homeCiv.name, civSp: U.homeCiv.sp, sp: G.p.sp, port: l.sname, kind: locType(l), owner: orgName(l.owner),
    proper: s.proper, common: s.common, desc: s.desc, body: s.body, traits: s.traits.map(t => [TRAITS[t].name, TRAITS[t].desc]),
    hull: HULL[G.p.hull].name, hullDesc: HULL[G.p.hull].desc, seed: G.seed
  };
});
const says = (text, ...parts) => { for (const p of parts) assert.ok(text.includes(p), `"${p}" is missing from: ${text}`); };

// ---------- opening them ----------
When('{captain} starts/start a new game in galaxy {int}', function (c, seed) {
  return this.play(seed => STORY.newGameToPapers(seed), seed);
});
When('{captain} opens/open New game from the pause menu and starts/start a new game in galaxy {int}', async function (c, seed) {
  this.leftPort = await this.play(() => locById(G.p.lastDock).sname);
  await this.play(seed => { STORY.press('Escape'); STORY.click('newgame'); STORY.newGameToPapers(seed); }, seed);
});
When('{captain} names/name the seed {string}, generates/generate the galaxy, and stops/stop at her/his/their papers', function (c, seed) {
  return this.play(seed => { STORY.type('#wgseed', seed); STORY.click('wgstart'); }, seed);
});
Then('the captain\'s papers are( still) open', async function () {
  const p = await readPapers(this);
  assert.equal(p.title, 'Captain\'s papers');
  assert.deepEqual(p.slips, []);
  // the button is in reach, inside the window (only a real browser lays it out; jsdom gives zeros)
  const r = await this.play(() => {
    const b = document.querySelector('#panel .papers button').getBoundingClientRect();
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: innerWidth, height: innerHeight };
  });
  assert.ok(r.left >= 0 && r.top >= 0 && r.right <= r.width && r.bottom <= r.height, `the papers' button is outside the window: ${JSON.stringify(r)}`);
});
Then('no papers are shown', async function () {
  assert.deepEqual(await this.play(() => ({ open: UI.open === 'papers', el: !!document.querySelector('#panel .papers') })), { open: false, el: false });
});
Then('the papers are gone', async function () {
  assert.deepEqual(await this.play(() => ({ open: UI.open === 'papers', el: !!document.querySelector('#panel .papers') })), { open: false, el: false });
});

// ---------- who you are ----------
Then('they open with the first day\'s line, {string}, her system, her civilisation, and {string}', async function (day, paid) {
  const p = await readPapers(this), t = await truth(this);
  assert.equal(p.first, `${day}. ${t.system}, heart of the ${t.civ}. ${paid}`);
});
Then(/^they say she is (\w+), one of the (\w+), an? (.+?),? of (\d+) kg and (an? .+)$/, async function (proper, common, body, mass, size) {
  const p = await readPapers(this), t = await truth(this);
  assert.deepEqual([t.proper, t.common], [proper, common]);
  says(p.who, `${proper} (${common})`, t.desc, t.body);
  assert.ok(t.body.toLowerCase().startsWith(body), `${t.body} is not "${body}"`);
  assert.deepEqual({ body: p.facts.Body, mass: p.facts.Mass, size: p.facts.Size }, { body: t.body, mass: `${mass} kg`, size });
});
Then(/^they give her people's two traits, (.+) and (.+), and what each means$/, async function (a, b) {
  const p = await readPapers(this), t = await truth(this);
  assert.deepEqual(t.traits.map(x => x[0]), [a, b]);
  for (const [name, desc] of t.traits) says(p.who, `${name}: ${desc}`);
});
Then(/^they name the civilisation she belongs to, and her standing with it, (.+)$/, async function (standing) {
  const p = await readPapers(this), t = await truth(this);
  assert.equal(p.facts.Civilisation.toLowerCase(), t.civ.toLowerCase());
  assert.equal(p.facts['Your standing'], standing);
});
Then(/^they name a civilisation founded by the (\w+), and her standing with it, (.+)$/, async function (people, standing) {
  const p = await readPapers(this), t = await truth(this);
  assert.equal(t.civSp, people.toLowerCase());
  assert.equal(p.facts.Civilisation.toLowerCase(), t.civ.toLowerCase());
  assert.equal(p.facts['Your standing'], standing);
});
const namesPort = async world => {
  const p = await readPapers(world), t = await truth(world);
  assert.deepEqual({ port: p.facts.Port, kind: p.facts.Kind, system: p.facts.System }, { port: t.port, kind: t.kind, system: t.system });
  return t;
};
Then('they name the port she starts at, what kind of place it is, and its system', function () { return namesPort(this); });
Then('they name the port she starts at in galaxy {int}, not the one she left', async function (seed) {
  const t = await namesPort(this);
  assert.equal(t.seed, seed);
  assert.notEqual(t.port, this.leftPort);
});

// ---------- her ship ----------
const herShip = async function (hull, builder) {
  const p = await readPapers(this);
  says(p.ship, hull, builder, 'Paid off. Mostly.', (await truth(this)).hullDesc);
};
Then(/^the captain's papers say her ship is a (.+), built by (.+), and paid off, mostly$/, herShip);
Then(/^they say her ship is a (.+), built by (.+), and paid off, mostly$/, herShip);
Then('they give it {int} armour, {int} shield, and a hold of {int}', async function (armor, shield, hold) {
  const f = (await readPapers(this)).facts;
  assert.deepEqual([f.Armour, f.Shield, f.Hold], [String(armor), String(shield), String(hold)]);
});
Then('they give it {int} weapon mount, fitted with a Pulse Laser', async function (n) {
  assert.equal((await readPapers(this)).facts['Weapon mounts'], `${n}, fitted with a Pulse Laser`);
});
Then('they give it {int} berths, with {int} deckhand aboard at {int} credits a day', async function (berths, hands, wage) {
  assert.equal((await readPapers(this)).facts.Berths, `${berths}, with ${hands} deckhand aboard at ${wage} cr a day`);
});
Then('the captain\'s papers do not give her credits, her cargo, or the galaxy\'s seed', async function () {
  const p = await readPapers(this);
  const held = await this.play(() => ({ credits: fmt(G.p.credits), cargo: Object.keys(G.p.cargo).map(k => GOOD[k].name) }));
  for (const not of [held.credits, ...held.cargo, 'Credits', 'Cargo', 'Seed', 'seed']) assert.ok(!p.text.includes(not), `the papers say "${not}"`);
});
Then('their button reads {string}', async function (label) {
  assert.deepEqual((await readPapers(this)).button, [label]);
});

// ---------- closing them ----------
When('{captain} presses/press the papers\' button, {string}', async function (c, label) {
  this.papers = await readPapers(this);
  assert.deepEqual(this.papers.button, [label]);
  await this.play(() => STORY.click('todock'));
});
When('{captain} presses/press {int}, which would open the Market from the docked screen', function (c, n) {
  return this.play(n => STORY.press('Digit' + n), n);
});
When('{captain} presses/press Esc again', function (c) { return this.play(() => STORY.press('Escape')); });
Then('{captain} is/are docked at the capital, on the Overview', async function (c) {
  const s = await this.play(() => ({
    open: UI.open, tab: UI.tab, mode: G.mode, loc: PORT.loc && PORT.loc.id, start: G.p.lastDock, sys: G.sys, cap: U.homeCiv.cap,
    on: (document.querySelector('#panel .tabs button.on') || { dataset: {} }).dataset.v
  }));
  assert.deepEqual({ open: s.open, tab: s.tab, on: s.on, mode: s.mode, loc: s.loc, sys: s.sys }, { open: 'dock', tab: 'overview', on: 'overview', mode: 'dock', loc: s.start, sys: s.cap });
});
Then('the port and the civilisation in the docked screen\'s header are the ones her papers named', async function () {
  const header = await this.play(() => document.querySelector('#panel .dh').textContent.replace(/\s+/g, ' '));
  says(header.toLowerCase(), this.papers.facts.Port.toLowerCase(), this.papers.facts.Civilisation.toLowerCase());
});
Then('it is day {int}, and she has {amount} credits', async function (day, credits) {
  assert.deepEqual(await this.play(() => ({ day: G.day, credits: G.p.credits })), { day, credits });
});
Then('the captain\'s log opens with the Day {int} line and the galaxy\'s line with seed {int}, as it always has', async function (day, seed) {
  // the log is kept newest first, so its Log tab opens with the last two lines of the first morning
  const [galaxy, first] = await this.play(() => G.log.slice(0, 2).map(x => x.text));
  says(first, `Day ${day}.`, 'Your Wren Skiff is paid off. Mostly.');
  says(galaxy, 'galaxy of', `Seed ${seed}.`);
});

// ---------- the press that made them ----------
// Holds Enter the way a browser plays it: the first keydown clicks the focused button unless the
// game prevents it, and so does every repeat, a thirtieth of a second apart.
When('{captain} holds/hold Enter down on the New game button, and keeps/keep it held for a second', async function (c) {
  await this.play(() => {
    const down = repeat => {
      const on = document.activeElement || document.body;
      const e = new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', repeat, bubbles: true, cancelable: true });
      on.dispatchEvent(e);
      if (!e.defaultPrevented && on.tagName === 'BUTTON' && on.isConnected) on.click();
    };
    document.querySelector('#panel [data-a="start"]').focus();
    down(false);
    for (let i = 0; i < 30; i++) { STORY.frames(2); down(true); }
  });
});
When('{captain} holds/hold A on the gamepad until a career has begun, and keeps/keep it held for a second', async function (c) {
  const begun = await this.play(i => {
    window.__padSet(i, 1);
    for (let k = 0; k < 10 && UI.open === 'intro'; k++) STORY.frames(1);
    const begun = UI.open !== 'intro';
    STORY.frames(60);
    return begun;
  }, PAD_A);
  assert.ok(begun, 'holding A never began a career');
});
When('{captain} lets/let {word} go and presses/press it again', function (c, what) {
  return this.play((what, i) => {
    if (what === 'Enter') { STORY.keyUp('Enter'); STORY.frames(3); STORY.press('Enter'); }
    else if (what === 'A') { window.__padSet(i, 0); STORY.frames(3); window.__padPress(i); }
    else throw new Error(`nothing called ${what} is held`);
  }, what, PAD_A);
});

// ---------- where else it is all found ----------
When('{captain} notes/note what her papers say, and goes/go to the dock', async function (c) {
  this.papers = await readPapers(this);
  await this.play(() => STORY.press('Enter'));
});
When('{captain} casts/cast off and presses/press I', function (c) {
  return this.play(() => { STORY.undock(); STORY.press('KeyI'); });
});
Then('the ship console gives the same hull, armour, shield, hold, and crew as her papers', async function () {
  const con = await this.play(() => {
    if (UI.open !== 'ship') throw new Error('the ship console is not open');
    const facts = {};
    for (const dt of document.querySelectorAll('#panel dt')) facts[dt.textContent.trim()] = dt.nextElementSibling.textContent.trim();
    return { hull: document.querySelector('#panel .body h3').textContent, builder: document.querySelector('#panel .corp').textContent, facts };
  });
  const f = this.papers.facts;
  says(this.papers.ship, con.hull, con.builder.split(' · ')[0]);
  assert.equal(con.facts.Hull.split('/')[1], f.Armour, 'armour');
  assert.equal(con.facts.Shields.split(' ')[0], f.Shield, 'shield');
  assert.equal(con.facts.Cargo.split('/')[1], f.Hold, 'hold');
  assert.equal(con.facts.Berths.split('/ ')[1], f.Berths.split(',')[0], 'berths');
  const crew = con.facts.Berths.match(/^(\d+) crew/)[1];
  assert.ok(f.Berths.includes(`with ${crew} deckhand aboard`), `${crew} crew aboard, the papers say ${f.Berths}`);
});
When('{captain} opens/open the codex page', function (c) { return this.play(() => STORY.click('stab', 'codex')); });
Then('the codex describes her people in the same words, and with the same size, as her papers', async function () {
  const t = await truth(this);
  const entry = await this.play(() => [...document.querySelectorAll('#panel .codex li')].map(li => li.textContent.replace(/\s+/g, ' ')).find(x => x.startsWith(`${SP[G.p.sp].proper} (`)));
  const size = this.papers.facts.Size.match(/[\d.]+ m/)[0];
  says(entry, `${t.proper} (${t.common})`, t.desc, this.papers.facts.Body, `Mass ${this.papers.facts.Mass}`, size);
});
Then('it gives the same standing with her own civilisation', async function () {
  const own = await this.play(() => [...document.querySelectorAll('#panel .codex li')].map(li => li.textContent.replace(/\s+/g, ' ')).find(x => x.includes('your own')));
  says(own.toLowerCase(), this.papers.facts.Civilisation.toLowerCase(), `standing: ${this.papers.facts['Your standing']}`.toLowerCase());
});

// ---------- when they stay shut ----------
When('{captain} opens/open the game afresh and presses/press Continue on the title screen', function (c) {
  return this.play(() => { G = null; UI.close(); UI.intro(); STORY.click('continue'); });
});
Then('{captain} is/are flying, in the same system on the same day', async function (c) {
  assert.deepEqual(await this.play(() => ({ mode: G.mode, open: UI.open, sys: G.sys, day: G.day })), Object.assign({ mode: 'fly', open: null }, this.saved));
});
When('{captain} casts/cast off and docks/dock at the capital again', function (c) {
  return this.play(() => { const l = locById(G.p.lastDock); STORY.undock(); STORY.dockAt(l); });
});
