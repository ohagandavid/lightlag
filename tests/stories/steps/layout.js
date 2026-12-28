'use strict';
// A place for everything: the code is held to its plan (js/README.md). Some steps read the
// scripts without running them (tests/layout.js), some load a few folders into a bare
// JavaScript context with no page (harness.bare), and the catalogue steps look at the real game.
const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const harness = require('../../harness'), layout = require('../../layout');
const { ROOT, SCRIPTS, FOLDERS } = harness;
const text = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const none = (list, what) => assert.equal(list.length, 0, `${what}:\n  ${list.slice(0, 12).join('\n  ')}${list.length > 12 ? `\n  and ${list.length - 12} more` : ''}`);
const GUI_SIDE = ['js/render', 'js/gui', 'js/main.js'];

// ---------- the folders ----------
Then(/^the game's scripts are kept in these folders, and nowhere else but js\/main\.js$/, function (table) {
  this.folders = table.hashes().map(r => r.folder);
  const all = layout.files();
  none(all.filter(f => f !== 'js/main.js' && !this.folders.includes(layout.folderOf(f))), 'Scripts outside the planned folders');
  none(this.folders.filter(d => !all.some(f => layout.folderOf(f) === d)), 'Planned folders with no script in them');
  assert.ok(all.includes('js/main.js'), 'js/main.js is missing');
  assert.deepEqual(FOLDERS.map(d => `js/${d}`), this.folders, 'the page loads the folders in the order of the plan');
});
Then('the page loads every one of them, each folder after the folders it builds on', function () {
  const order = this.folders.concat('js/main.js'), at = f => order.indexOf(layout.folderOf(f));
  assert.deepEqual([...SCRIPTS].sort(), layout.files(), 'index.html loads exactly the scripts under js/, each once');
  none(SCRIPTS.filter((f, i) => i && at(f) < at(SCRIPTS[i - 1])).map(f => `${f} is loaded after a later folder's script`), 'Scripts loaded out of folder order');
  assert.equal(SCRIPTS[SCRIPTS.length - 1], 'js/main.js', 'js/main.js is loaded last');
  // "builds on": a script uses only names from its own folder and the folders loaded before it
  const { scripts, owner } = layout.plan(), wrong = [];
  for (const s of scripts) for (const [name, lines] of s.uses) {
    const from = owner.get(name);
    if (from && at(from) > at(s.file)) wrong.push(`${s.file}:${lines[0]} uses ${name}, which ${from} declares`);
  }
  none(wrong, 'Scripts that build on a folder loaded after their own');
});
Then(/^no script is longer than (\d+) lines$/, function (max) {
  none(layout.files().map(f => [f, layout.lineCount(f)]).filter(([, n]) => n > +max).map(([f, n]) => `${f} has ${n} lines`), `Scripts longer than ${max} lines`);
});

// ---------- the plan, written down ----------
Then(/^js\/README\.md says what each folder holds and what it may build on$/, function () {
  const rows = text('js/README.md').split('\n').filter(l => /^\| `js\/\w+`/.test(l)).map(l => l.split('|').slice(1, 4).map(c => c.trim().replace(/`/g, '')));
  assert.deepEqual(rows.map(r => r[0]), FOLDERS.map(d => `js/${d}`), 'js/README.md lists the folders in the order the page loads them');
  rows.forEach(([dir, holds, on], i) => {
    assert.ok(holds.length > 15, `js/README.md does not say what ${dir} holds`);
    const may = on === 'nothing' ? [] : on.split(/,\s*/);
    assert.deepEqual(may, FOLDERS.slice(0, i), `${dir} may build on exactly the folders loaded before it`);
  });
});
Then(/^CLAUDE\.md sends every new task there before it adds a script$/, function () {
  const t = text('CLAUDE.md');
  assert.match(t, /js\/README\.md/, 'CLAUDE.md does not point to js/README.md');
  assert.match(t, /Read it before you add a script/, 'CLAUDE.md does not say to read it before adding a script');
});

// ---------- parts that run on their own ----------
const loaded = part => `loaded: ${[...new Set(part.scripts.map(layout.folderOf))].join(', ')}`;
Given('the toolbox, the catalogue, and the galaxy creator, with nothing else and no page', function () {
  this.part = harness.bare(['core', 'catalog', 'galaxy']);
  assert.deepEqual([...new Set(this.part.scripts.map(layout.folderOf))], ['js/core', 'js/catalog', 'js/galaxy'], loaded(this.part));
});
Given('the toolbox, the catalogue, the galaxy creator, and the in-system map generator, with nothing else and no page', function () {
  this.part = harness.bare(['core', 'catalog', 'galaxy', 'system']);
  assert.deepEqual([...new Set(this.part.scripts.map(layout.folderOf))], ['js/core', 'js/catalog', 'js/galaxy', 'js/system'], loaded(this.part));
});
Given(/^every folder but js\/render and js\/gui, with no page$/, function () {
  this.part = harness.bare(FOLDERS.filter(d => d !== 'render' && d !== 'gui'));
  none(this.part.scripts.filter(f => GUI_SIDE.includes(layout.folderOf(f))), 'GUI-side scripts that were loaded');
  none(['document', 'window', 'localStorage', 'navigator', 'requestAnimationFrame', 'UI', 'ACT', 'MAP', 'CAM'].filter(n => this.part.run(`typeof ${n}`) !== 'undefined'), 'Page and GUI names that exist here');
});

// The start, the empires, and the gates of the galaxy in U, out to four jumps from the start.
const galaxy = () => ({
  start: U.start, stars: U.gal.N, homes: U.homeCiv.cap,
  empires: U.pinned.map(e => ({ id: e.id, name: e.name, capital: e.cap, reach: e.reach })),
  gates: region(U.start, 4, 800).map(id => ({ id, links: links(id).map(e => ({ to: e.to, key: e.key, days: e.days, ring: e.ring, ly: e.ly, crawl: !!e.crawl })) }))
});
// The map of the starting system and of every system within three jumps of it.
const maps = () => region(U.start, 3, 800).map(id => {
  const s = SYS(id), sun = st => st && { cls: st.cls, name: st.name, comps: (st.comps || []).map(c => c.cls) };
  return {
    id, name: s.name, sun: sun(s.star), suns: (s.suns || []).length, belts: s.belts.length, owner: s.owner || null,
    locs: s.locs.map(l => ({
      type: l.type, name: l.name, kind: l.kind || null, moon: !!l.moon, settle: !!l.settle, stype: l.stype || null, sname: l.sname || null,
      sp: l.sp || null, owner: l.owner || null, econ: l.econ || null, pop: l.pop || 0, hazard: l.hazard == null ? null : l.hazard,
      cls: l.cls || null, links: l.links || null, radius: l.radius, orbit: l.orbit || null, fixed: l.fixed || null, what: locType(l)
    }))
  };
});
When(/^they create galaxy (\d+)$/, function (seed) {
  this.part.run(`genUniverse(${+seed})`);
  this.made = this.part.play(galaxy);
});
Then(/^it is the galaxy the whole game makes from seed (\d+): the same start, the same empires, and the same gates$/, async function (seed) {
  await this.play(s => STORY.newCareer(s), +seed);
  const whole = await this.play(galaxy), made = this.made;
  assert.equal(made.start, whole.start, 'the start');
  assert.equal(made.stars, whole.stars, 'the number of stars');
  assert.deepEqual(made.homes, whole.homes, 'the home systems');
  assert.ok(made.empires.length >= 6, `only ${made.empires.length} empires`);
  assert.deepEqual(made.empires, whole.empires, 'the empires');
  assert.ok(made.gates.length > 20 && made.gates.every(g => g.links.length), `${made.gates.length} gated systems within four jumps`);
  assert.deepEqual(made.gates, whole.gates, 'the gates');
});
When(/^they map the starting system of galaxy (\d+) and every system within three jumps$/, function (seed) {
  this.seed = +seed;
  this.part.run(`genUniverse(${+seed})`);
  this.made = this.part.play(maps);
});
Then('every map has the suns, worlds, settlements, and gates the whole game gives it', async function () {
  await this.play(s => STORY.newCareer(s), this.seed);
  const whole = await this.play(maps), made = this.made;
  assert.ok(made.length > 10, `only ${made.length} systems within three jumps`);
  assert.deepEqual(made.map(m => m.id), whole.map(m => m.id), 'the systems within three jumps');
  for (const [i, m] of made.entries()) assert.deepEqual(m, whole[i], `the map of ${m.name}`);
  const seen = k => made.some(m => m.locs.some(k));
  assert.ok(made.some(m => m.sun) && seen(l => l.type === 'planet') && seen(l => l.settle) && seen(l => l.type === 'gate'), 'suns, worlds, settlements, and gates were all mapped');
});

When(/^a new captain in galaxy (\d+) docks at the capital, buys (\d+) crates of food staples, signs on a deckhand, casts off, and flies for a minute$/, function (seed, crates) {
  this.crates = +crates;
  this.voyage = this.part.play((seed, crates) => {
    const now = () => ({ mode: G.mode, at: PORT.loc && PORT.loc.id, food: G.p.cargo.food || 0, hands: G.p.hands, credits: G.p.credits, day: G.day });
    const place = beginCareer(seed), out = { place: place.id, capital: SYS(place.sys).capital === true || !!SYS(place.sys).capital, home: place.sys === U.homeCiv.cap, docked: now() };
    out.got = PORT.buy('food', crates); out.bought = now();
    out.signed = PORT.hireHand(); out.hired = now();
    PORT.castOff(); out.away = now();
    for (let i = 0; i < 60 * 60; i++) updateFlight(1 / 60); // a minute, a sixtieth of a second at a time
    return Object.assign(out, { end: now(), fee: ROLES.hand.fee, daySec: DAY_SEC });
  }, +seed, +crates);
});
Then('the hold, the crew, the purse, and the calendar all show it', function () {
  const v = this.voyage;
  assert.ok(v.capital && v.home, 'the career starts in the capital system');
  assert.equal(v.docked.mode, 'dock'); assert.equal(v.docked.at, v.place, 'docked at the capital');
  assert.equal(v.got, this.crates); assert.equal(v.bought.food, v.docked.food + this.crates, 'the hold');
  assert.ok(v.bought.credits < v.docked.credits, 'the food was paid for');
  assert.equal(v.signed, true); assert.equal(v.hired.hands, v.bought.hands + 1, 'the crew');
  assert.equal(v.hired.credits, v.bought.credits - v.fee, 'the deckhand\'s fee');
  assert.equal(v.away.mode, 'fly'); assert.equal(v.away.at, null, 'cast off');
  assert.ok(Math.abs(v.end.day - v.away.day - 60 / v.daySec) < 0.01, `the calendar: day ${v.end.day}`);
  assert.ok(v.end.credits < v.hired.credits, 'wages were paid on the way');
  assert.ok(v.end.food < v.bought.food, 'the crew ate on the way');
});

// ---------- only the GUI touches the page ----------
Then(/^no script outside js\/gui, js\/render, and js\/main\.js touches the page, the canvas, the speakers, or the browser's storage$/, function () {
  const { scripts, owner } = layout.plan(), wrong = [];
  // outside the GUI side, every name a script uses is the game's own or the language's
  for (const s of scripts.filter(s => !GUI_SIDE.includes(s.folder))) for (const [name, lines] of s.uses) {
    if (!owner.has(name) && !layout.LANGUAGE.has(name)) wrong.push(`${s.file}:${lines[0]} uses ${name}`);
  }
  none(wrong, 'Scripts that reach outside the game and the language');
  const page = new Set(scripts.filter(s => GUI_SIDE.includes(s.folder)).flatMap(s => [...s.uses.keys()]).filter(n => !owner.has(n) && !layout.LANGUAGE.has(n)));
  for (const n of ['document', 'localStorage', 'requestAnimationFrame']) assert.ok(page.has(n), `the GUI side no longer uses ${n}: is this step still looking?`);
});
Then('none of them calls a panel, the gate map, or the camera by name: they post to the notice board, and the GUI reads it', function () {
  const { scripts, owner } = layout.plan(), outside = scripts.filter(s => !GUI_SIDE.includes(s.folder)), wrong = [];
  for (const n of ['UI', 'ACT', 'TAB', 'MAP', 'CAM']) {
    assert.ok(owner.has(n) && GUI_SIDE.includes(layout.folderOf(owner.get(n))), `${n} is declared on the GUI side`);
    for (const s of outside) if (s.uses.has(n)) wrong.push(`${s.file}:${s.uses.get(n)[0]} uses ${n}`);
  }
  none(wrong, 'Scripts that call the GUI by name');
  // the notice board: every notice the game posts has a listener, and every listener a notice
  const named = (fn, list) => new Set(list.flatMap(s => [...text(s.file).matchAll(new RegExp(`\\b${fn}\\('([a-z-]+)'`, 'g'))].map(m => m[1])));
  const posted = named('announce', scripts), heard = named('listen', scripts), fromGame = named('announce', outside), byGui = named('listen', scripts.filter(s => s.folder === 'js/gui'));
  assert.ok(fromGame.size >= 8, `the game posts only ${fromGame.size} kinds of notice`);
  none([...posted].filter(n => !heard.has(n)), 'Notices nobody listens for');
  none([...heard].filter(n => !posted.has(n)), 'Listeners for a notice nobody posts');
  for (const n of ['docked', 'landed', 'boarded', 'gate-choice', 'gate-exit', 'ship-lost', 'sound', 'save']) assert.ok(fromGame.has(n) && byGui.has(n), `"${n}" is posted by the game and heard by the GUI`);
});

// ---------- the catalogue ----------
// What is on the shelves of one family: { shelf: [ids] }.
const shelves = family => Object.fromEntries(Object.entries(CATALOG[family]).map(([k, v]) => [k, Object.keys(v)]));
async function lists(world, family, want) {
  const have = await world.play(shelves, family);
  none(want.filter(k => !have[k] || !have[k].length), `Shelves missing from the ${family} catalogue`);
  return have;
}
// Entries of a family that lack something: fields is [[what to call it, test source]].
const lacking = (family, only, fields) => {
  const out = [];
  for (const [shelf, entries] of Object.entries(CATALOG[family])) if (!only || only.includes(shelf)) for (const [id, e] of Object.entries(entries)) {
    const miss = fields.filter(([, test]) => !(0, eval)(`(${test})`)(e)).map(([what]) => what);
    if (e.id == null || String(e.id) !== id) miss.unshift('id');
    if (miss.length) out.push(`${family}.${shelf}.${id} has no ${miss.join(', ')}`);
  }
  return out;
};
const NAME = ['name', 'e => typeof e.name === "string" && e.name.length > 1'];

Then('the ship catalogue lists the builders, the hulls for sale, the capital ships, the alien and wild hulls, and the hangar craft', async function () {
  const have = await lists(this, 'ships', ['builders', 'hulls', 'capitals', 'wild', 'craft']);
  const known = await this.play(() => Object.keys(HULL).concat(Object.keys(NPCH)));
  none(known.filter(id => ![...have.hulls, ...have.capitals, ...have.wild].includes(id)), 'Hulls the game flies that are on no shelf');
});
Then('every hull has a name, a size class, an outline, armour, shields, thrust, a turn rate, and a top speed', async function () {
  none(await this.play(lacking, 'ships', ['hulls', 'capitals', 'wild'], [NAME,
    ['size class', 'h => !!HCLASS[hullClass(h)]'], ['outline', 'h => Array.isArray(SHAPES[h.shape]) && SHAPES[h.shape].length > 2'],
    ['armour', 'h => h.armor > 0'], ['shields', 'h => h.shield >= 0'], ['thrust', 'h => h.acc > 0'], ['turn rate', 'h => h.turn > 0'], ['top speed', 'h => h.vmax > 0']]), 'Hulls with something missing');
});
Then('every hull for sale also has a builder, a price, engine mounts, and a missile launcher', async function () {
  none(await this.play(lacking, 'ships', ['hulls', 'capitals'], [
    ['builder', 'h => !!CATALOG.ships.builders[h.corp]'], ['price', 'h => h.price > 0'],
    ['engine mounts', 'h => h.strafe >= 0 && h.fwd >= 0 && typeof h.stock === "boolean"'],
    ['missile launcher', 'h => { const L = launcher(h); return !!CATALOG.items.missiles[L.size] && L.tubes > 0 && L.mag > 0; }']]), 'Hulls for sale with something missing');
  none(await this.play(lacking, 'ships', ['craft'], [NAME, ['hull', 'c => !!CATALOG.ships.hulls[c.hull]']]), 'Hangar craft with something missing');
});
Then(/^every ship met in the starting system of galaxy (\d+) and every system within three jumps flies a hull from the catalogue$/, async function (seed) {
  const r = await this.play(s => {
    STORY.newCareer(s); STORY.undock();
    const hulls = [].concat(...['hulls', 'capitals', 'wild'].map(k => Object.values(CATALOG.ships[k]))), out = { ships: 0, systems: 0, strangers: [], flown: {} };
    for (const id of region(G.sys, 3, 800)) {
      enterSystem(id); out.systems++;
      for (const e of F.ents) { out.ships++; if (hulls.includes(e.h)) out.flown[e.h.id] = 1; else out.strangers.push(`${e.name} in ${SYS(id).name}`); }
    }
    return out;
  }, +seed);
  assert.ok(r.systems > 10 && r.ships > 50, `${r.ships} ships in ${r.systems} systems`);
  none(r.strangers, 'Ships flying a hull that is not in the catalogue');
  assert.ok(Object.keys(r.flown).length >= 8, `only ${Object.keys(r.flown)} were met`);
});

Then('the item catalogue lists trade goods, weapons, upgrades, facilities and modules, engines, missiles, warheads, HUDs, transit wards, and gate kits', async function () {
  await lists(this, 'items', ['goods', 'weapons', 'upgrades', 'facilities', 'engines', 'missiles', 'warheads', 'huds', 'wards', 'gatekits']);
});
Then('every item has a name and a price to start from', async function () {
  // a price in credits, a base the price grows from, or (insurance) a share of the hull's price
  none(await this.play(lacking, 'items', null, [NAME, ['price', 'e => e.price > 0 || e.base > 0 || e.share > 0']]), 'Items with something missing');
});
Then(/^everything for sale on the market, at the outfitter, and in the shipyard of galaxy (\d+)'s capital is in the catalogue$/, async function (seed) {
  const r = await this.play(s => {
    STORY.newCareer(s);
    const I = CATALOG.items, S = CATALOG.ships, part = v => v.split(':')[0];
    // each button that sells something, and the catalogue entry it sells
    const SOLD = {
      buy: v => I.goods[part(v)], upg: v => I.upgrades[v], pod: () => I.rooms.pod, quart: () => I.rooms.quarters, cryo: () => I.rooms.cryo, buyw: v => I.weapons[v], buyf: v => I.facilities[v],
      buythr: v => I.engines[v], buyhud: v => I.huds[v], buymis: v => I.warheads[kindOf(part(v)).wh] && I.missiles[launcher().size],
      rider: () => I.policies.rider, buyship: v => S.hulls[v] || S.capitals[v], buygate: v => I.gatekits[v], buycraft: () => S.craft[HULL[G.p.hull].hangar[0]]
    };
    const OTHER = ['tab', 'undock', 'dockmap', 'sell', 'unw', 'unf', 'unthr', 'unhud', 'unpod', 'uncryo', 'recruit']; // moving about, and selling back
    const out = { sold: {}, strangers: [], tabs: [] };
    const look = () => {
      for (const tab of ['market', 'outfit', 'yard']) {
        STORY.click('tab', tab); out.tabs.push(tab);
        for (const b of document.querySelectorAll('#panel button[data-a]')) {
          const a = b.dataset.a, v = b.dataset.v;
          if (OTHER.includes(a)) continue;
          const e = SOLD[a] && SOLD[a](v);
          if (e && e.name) out.sold[a] = (out.sold[a] || 0) + 1; else out.strangers.push(`${tab}: ${a} ${v} (${b.textContent})`);
        }
      }
    };
    look();
    // and again from the bridge of a capital ship, which is offered modules, gates, and hangar craft
    runCheat('hull worldship'); look();
    return out;
  }, +seed);
  none(r.strangers, 'Things for sale that are not in the catalogue');
  for (const a of ['buy', 'upg', 'pod', 'quart', 'cryo', 'buyw', 'buyf', 'buythr', 'buyhud', 'buymis', 'rider', 'buyship', 'buygate', 'buycraft']) assert.ok(r.sold[a] > 0, `nothing was offered by a "${a}" button`);
});

Then('the celestial catalogue lists star classes, gravity wells, planet kinds, asteroid kinds, gate sizes, and the kinds of settlement and structure', async function () {
  await lists(this, 'celestial', ['stars', 'wells', 'planets', 'asteroids', 'gates', 'settlements', 'structures']);
});
Then('every one of them has a name', async function () {
  none(await this.play(lacking, 'celestial', null, [NAME]), 'Celestial kinds with something missing');
});
Then(/^every sun, world, moon, asteroid, gate, settlement, and structure in the starting system of galaxy (\d+) and every system within three jumps is of a kind in the catalogue$/, async function (seed) {
  const r = await this.play(s => {
    STORY.newCareer(s);
    const C = CATALOG.celestial, all = [].concat(...Object.values(C).map(Object.values)), out = { seen: {}, strangers: [] };
    const check = (what, kind, where) => { if (kind && all.includes(kind)) out.seen[what] = (out.seen[what] || 0) + 1; else out.strangers.push(`${what}: ${where}`); };
    for (const id of region(G.sys, 3, 800)) {
      const m = SYS(id);
      for (const st of (m.suns && m.suns.length ? m.suns.map(u => u.st) : [m.star]).filter(Boolean)) check('sun', C.stars[st.cls], `${st.cls} at ${m.name}`);
      if (wellOf(m)) check('well', wellOf(m), m.name);
      for (const l of m.locs) {
        const what = l.type === 'gate' ? 'gate' : l.settle ? 'settlement' : l.type === 'planet' ? (l.moon ? 'moon' : 'world') : 'structure';
        check(what, locKind(l), `${l.name} at ${m.name}`);
        if (l.type === 'planet') check('world kind', C.planets[l.kind], `${l.name} at ${m.name}`);
        if (l.type === 'farstar') check('sun', C.stars[l.sun.cls], `${l.name} from ${m.name}`);
      }
      for (const a of genRoids(m)) check('asteroid', C.asteroids[a.type], `a ${a.type} rock at ${m.name}`);
    }
    return out;
  }, +seed);
  none(r.strangers, 'Things in space that are of no kind in the catalogue');
  for (const what of ['sun', 'world', 'moon', 'asteroid', 'gate', 'settlement', 'structure']) assert.ok(r.seen[what] > 0, `no ${what} was found within three jumps`);
});

Then('the crew catalogue lists the gunner, engineer, pilot, xenolinguist, tactician, medic, cook, deckhand, marine, and resident', async function () {
  const names = await this.play(() => [].concat(...Object.values(CATALOG.crew).map(Object.values)).map(e => e.name.toLowerCase()));
  assert.deepEqual(names.sort(), ['gunner', 'engineer', 'pilot', 'xenolinguist', 'tactician', 'medic', 'cook', 'deckhand', 'marine', 'resident'].sort());
});
Then('every one of them has a name, what they do aboard, and what they cost or pay each day', async function () {
  none(await this.play(lacking, 'crew', null, [NAME, ['account of what they do aboard', 'e => typeof e.desc === "string" && e.desc.length > 8'],
    ['daily wage or rent', 'e => e.wage > 0 || (typeof e.rent === "string" && e.rent.length > 8)']]), 'Crew with something missing');
});
Then(/^everyone offered for hire in the cantina of galaxy (\d+)'s capital has a name, a people, and a role from the catalogue$/, async function (seed) {
  const r = await this.play(s => {
    STORY.newCareer(s); STORY.click('tab', 'cantina');
    const offered = crewCands(PORT.loc), shown = [...document.querySelectorAll('#panel button[data-a=hire]')].map(b => b.dataset.v);
    return { n: offered.length, shown, ids: offered.map(c => c.id), odd: offered.filter(c => !(typeof c.name === 'string' && c.name && SP[c.sp] && CATALOG.crew.hired[c.role])).map(c => JSON.stringify(c)) };
  }, +seed);
  assert.ok(r.n > 0, 'nobody is offered for hire');
  assert.deepEqual(r.shown, r.ids, 'the cantina shows the people on offer');
  none(r.odd, 'Candidates without a name, a people, or a catalogued role');
});
Then('everyone signed on there, or by cheat code, is the same kind of record', async function () {
  const crew = await this.play(() => {
    G.p.quarters = 1; syncP(); // a second bunk, so two can sign on
    STORY.click('hire', crewCands(PORT.loc)[0].id);
    const told = runCheat('crew gunner');
    return { crew: G.p.crew, told, roles: Object.keys(CATALOG.crew.hired), made: crewMember('Ilse', 'human', 'pilot') };
  });
  assert.ok(crew.told.ok, crew.told.text);
  assert.equal(crew.crew.length, 2, 'one hired in the cantina, one by cheat code');
  for (const c of crew.crew) {
    assert.deepEqual(Object.keys(c).sort(), Object.keys(crew.made).sort(), `${c.name} is a crew record like any other`);
    assert.ok(crew.roles.includes(c.role), `${c.name}'s role is in the catalogue`);
  }
});
