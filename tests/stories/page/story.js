'use strict';
// Story helpers. This file runs inside the game page, loaded after the game's own scripts
// (by jsdom for the stories, by Firefox for the screens). Step definitions call it through
// world.play(), so everything here sits next to G, U, F, P, UI and ACT and plays the game
// the way a person would where it can: pressing keys, clicking buttons, running real frames.
// Scenario state that must stay in the page (ships, events) lives in STORY.mem.
var STORY = (function () {
  const mem = {};
  const $ = id => document.getElementById(id);
  const FRAME = 1000 / 60;

  // ---------- time ----------
  // Runs the game's real main loop: n frames, ms apart.
  const frames = (n = 1, ms = FRAME) => { window.__frames(n, ms); };
  // Runs frames until pred() holds and returns how many it took.
  function framesUntil(pred, what, max = 600, ms = FRAME) {
    for (let i = 1; i <= max; i++) { window.__frames(1, ms); if (pred()) return i; }
    throw new Error(`gave up after ${max} frames waiting for ${what}`);
  }
  // Lets days pass the way the game's daily simulation does.
  function days(n) { for (let i = 0; i < n; i++) { G.day += 1; dailyTick(); } }

  // ---------- input ----------
  function key(type, code) { document.body.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })); }
  // Presses and releases a key, as the player would.
  // Backspace goes to the text box that has the focus, as it does in a browser, and deletes a letter there.
  function press(code) {
    const box = document.activeElement;
    if (code === 'Backspace' && box && box.tagName === 'INPUT' && box.type === 'text') {
      const e = new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }); box.dispatchEvent(e);
      if (!e.defaultPrevented) { box.value = box.value.slice(0, -1); box.dispatchEvent(new Event('input', { bubbles: true })); }
      return;
    }
    key('keydown', code); key('keyup', code);
  }
  // Holds a key down, or lets it go, across frames.
  const keyDown = code => key('keydown', code), keyUp = code => key('keyup', code);
  // Holds a key down for some seconds of real frames.
  function hold(code, seconds, ms = FRAME) { key('keydown', code); frames(Math.round(seconds * 1000 / ms), ms); key('keyup', code); }
  // Rolls the mouse wheel over the game, one notch: down (+1) zooms out, up (-1) zooms in.
  function wheel(dir) { $('cv').dispatchEvent(new WheelEvent('wheel', { deltaY: 100 * dir, bubbles: true, cancelable: true })); }
  // The on-screen button for an action (data-a) and value (data-v), in the panel or the map's side bar.
  function button(a, v) {
    const sel = `[data-a="${a}"]` + (v != null ? `[data-v="${String(v).replace(/["\\]/g, '\\$&')}"]` : '');
    return $('panel').querySelector(sel) || $('side').querySelector(sel);
  }
  // Clicks a button the way a player would. Fails if it is missing or greyed out.
  function click(a, v) {
    const b = button(a, v);
    if (!b) throw new Error(`there is no "${a}${v != null ? ' ' + v : ''}" button on screen (${UI.open || G && G.mode} open)`);
    if (b.disabled) throw new Error(`the "${b.textContent.trim()}" button is greyed out`);
    b.click();
  }
  // Clicks if the button is there and enabled; says whether it did.
  function tryClick(a, v) { const b = button(a, v); if (!b || b.disabled) return false; b.click(); return true; }
  // Types into a text box or moves a slider, firing the input event the game listens for.
  function type(el, value) {
    if (typeof el === 'string') el = $('panel').querySelector(el);
    el.value = String(value); el.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // ---------- careers ----------
  // A new career opens on the captain's papers: the captain reads them and presses Enter.
  function readPapers() {
    if (UI.open !== 'papers') throw new Error(`the captain's papers are not open (${UI.open || G && G.mode})`);
    press('Enter');
  }
  // From the title screen: types a galaxy seed and presses New game, and stops at the papers.
  function newGameToPapers(seed) {
    if (UI.open !== 'intro') throw new Error('the title screen is not showing');
    type('#seed', seed); click('start');
  }
  // The same, and on to the dock.
  function newCareer(seed) { newGameToPapers(seed); readPapers(); }
  // From the title screen: describes a galaxy in Advanced World Generation and starts it.
  // o: { type, age, civ, empires, upkeep, lawless, stars (a power of ten), seed (text) }
  function designGalaxy(o, start = true) {
    click('worldgen');
    for (const k of ['type', 'age', 'civ', 'empires', 'upkeep', 'lawless']) if (o[k]) click('wgset', `${k}:${o[k]}`);
    if (o.stars) type('[data-in="wgstars"]', Math.log10(o.stars));
    if (o.seed != null) type('#wgseed', o.seed);
    if (start) { click('wgstart'); readPapers(); }
  }

  // ---------- places ----------
  const here = () => SYS(G.sys);
  // Whether the captain goes aboard a port in her ship as the game says (js/port/quarters.js): through her people's quarters or any her crew can stand.
  const aboard = l => wayAboard(l, pstats().env, G.p.sp).aboard;
  // The worlds of a system that nobody has surveyed yet and a ship can set down on.
  const unsurveyed = (s = here()) => s.locs.filter(p => p.type === 'planet' && !p.settle && !p.primitive && PK[p.kind].hz < 5 && G.surveyed[p.id] == null);
  // Leaves a dock or a world's surface for open space.
  function undock() { if (UI.open === 'dock' || UI.open === 'land') press('Escape'); }
  // Travels to another system along the fastest chain of gates. The days of the crossings pass
  // the way they do in the throat of a gate (the crew eats and is paid, news spreads but none
  // reaches the ship), and the ship comes out of the last gate of the chain.
  function visit(sid) {
    if (G.sys === sid) return;
    undock();
    const L = lag(G.sys, sid), via = links(sid).find(e => Math.abs(lag(G.sys, e.to) + e.days - L) < 1e-6);
    const end = G.day + L;
    F.quiet = true;
    try { while (G.day < end) { const next = Math.min(end, Math.floor(G.day) + 1); G.day = next; if (mem.provisioned) { G.p.cargo.food = Math.max(G.p.cargo.food || 0, 400); G.p.morale = Math.max(G.p.morale, 60); G.p.credits = Math.max(G.p.credits, mem.provisioned); } if (next === Math.floor(next)) dailyTick(); } }
    finally { F.quiet = false; }
    enterSystem(sid, via ? via.to : G.sys);
  }
  // Parks the ship beside a place, matching its speed, close enough to dock, land, board or
  // jump with E or J. It tries the side away from the body the place circles first, then
  // works around it until this place, and not a neighbour, is the one E or J would reach.
  function parkBeside(l) {
    visit(l.sys);
    const p = locPos(l, G.day), v = locVel(l, G.day);
    let cx = 0, cy = 0;
    if (l.orbit && l.orbit.p >= 0) { const c = locPos(SYS(l.sys).locs[l.orbit.p], G.day); cx = c.x; cy = c.y; }
    const away = Math.hypot(p.x - cx, p.y - cy) < 1e-6 ? 0 : Math.atan2(p.y - cy, p.x - cx);
    const put = (a, gap) => { P.x = p.x + Math.cos(a) * gap; P.y = p.y + Math.sin(a) * gap; P.a = a + Math.PI; };
    let parked = false;
    for (const gap of [(l.radius || 30) + (l.type === 'gate' ? 60 : 25), (l.radius || 30) + 5]) {
      for (let k = 0; k < 16 && !parked; k++) { put(away + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, gap); parked = reaches(l); }
      if (parked) break;
    }
    if (!parked) put(away, (l.radius || 30) + 25);
    P.vx = v.x; P.vy = v.y;
    return l;
  }
  // Whether E (or J) here would reach this place rather than a neighbour.
  function reaches(l) { const n = nearestInteract(); return !!n && n.id === l.id; }
  // Holds station dx, dy from a place, moving with it.
  function hover(l, dx, dy) {
    visit(l.sys);
    const p = locPos(l, G.day), v = locVel(l, G.day);
    P.x = p.x + dx; P.y = p.y + dy; P.vx = v.x; P.vy = v.y;
    return l;
  }
  // Flies to a place and presses E: docks at a settlement, lands on a world, takes station over a
  // giant, boards a derelict.
  // The last half second of the approach runs in real frames, so the clock moves. Places can
  // crowd each other: a station circling a moon can pass behind the moon's planet, another can
  // sweep past just as the ship arrives. Then the ship holds station, for up to a couple of
  // months, until E would reach the place it came for.
  // around(go), when given, presses the key itself by calling go(): a step can load the dice for
  // just that moment.
  function dockAt(l, around) {
    undock();
    const reachable = !(l.type === 'anomaly' || l.type === 'node');
    for (let i = 0; i < 600; i++) {
      parkBeside(l);
      if (reachable && !reaches(l)) { frames(120); continue; }
      frames(30);
      if (!reachable || reaches(l)) break;
    }
    mem.c0 = G.p.credits;
    if (around) around(() => press('KeyF')); else press('KeyF');
    if (UI.open !== 'dock' && UI.open !== 'land') throw new Error(`pressing F beside ${locName(l)} did nothing: "${lastMsg()}"`);
    return l;
  }
  // Every capital of the Meridian Compact has a human O'Neill cylinder with a shipyard and outfitter.
  const cylinder = () => SYS(U.homeCiv.cap).locs.find(l => l.stype === 'oneill' && l.sp === 'human');
  // The civilisations founded round the start of a galaxy, as plain data.
  function around(cfg) {
    genUniverse(cfg); const s0 = stub(U.start);
    return { civs: U.pinned.filter(o => o.kind === 'empire').map(o => ({ id: o.id, sp: o.sp, name: o.name, color: o.color, n: o.n, ly: dist3(stub(o.cap), s0), own: o === U.homeCiv })), names: Object.values(U.orgs).map(o => o.name) };
  }
  // The capital of the civilisation nearest her own, and a port of another people nearest the start.
  const neighbourCap = () => U.pinned.filter(e => e.kind === 'empire' && e !== U.homeCiv).sort((a, b) => dist3(a, U.homeCiv) - dist3(b, U.homeCiv))[0].cap;
  // Parks at the gate to a neighbouring system, planning the route through it if the gate
  // serves several, ready to jump with J.
  function lineUpFor(to) {
    const g = gateFor(here(), to);
    if (!g) throw new Error(`no gate from ${here().name} to ${SYS(to).name}`);
    if (g.links.length > 1 && G.route[0] !== to) { G.route = [to]; G.stops = [to]; }
    return parkBeside(g);
  }
  // Waits out a gate transit in real frames. With "Pause on gate exit" on (the default) the game
  // then holds on a summary of the crossing: the captain reads it and presses Enter, unless keep.
  function crossing(max = 600, keep = false) {
    const s0 = G.sys; let n = 0, crossedAt = -1;
    while (F.transit && n < max) { window.__frames(1, FRAME); n++; if (crossedAt < 0 && G.sys !== s0) crossedAt = n; }
    if (F.transit) throw new Error('the gate transit never finished');
    const paused = UI.open === 'transit';
    if (paused && !keep) press('Enter');
    return { frames: n, crossedAt, paused };
  }
  // Jumps through the gate to a neighbouring system with J and waits out the crossing.
  function jumpTo(to, keep = false) {
    lineUpFor(to); press('KeyJ');
    if (!F.transit) throw new Error(`pressing J at the gate to ${SYS(to).name} did nothing: "${lastMsg()}"`);
    return crossing(600, keep);
  }

  // Plots a route to a system on the map and crosses each gate with J, as in play. The ship ends where
  // the chain does (in space, or dead): { arrived, dead }.
  function routeTo(to) {
    press('KeyM'); MAP.sel = to; UI.mapSide(); click('route', to); press('KeyM');
    for (let guard = 0; G.route.length && guard < 100; guard++) { parkBeside(F.nav); press('KeyJ'); crossing(); if (F.dead) break; }
    return { arrived: G.sys === to, dead: !!F.dead };
  }

  // ---------- news ----------
  // News of a kind from the game's EVT table, breaking now in a system. o overrides fields.
  function breakNews(type, sid, o = {}) {
    const E = EVT[type], s = SYS(sid), l = settlements(sid)[0];
    const text = (E.t || `News from ${s.name}.`).replace('%L', l ? l.sname : s.name).replace('%S', s.name).replace('%C', 'Raider');
    const e = Object.assign({ id: `story-${type}-${G.evSeq++}`, type, sys: sid, t: G.day, dur: E.dur, goods: E.goods || null, text }, o);
    G.events.push(e); return e;
  }

  // ---------- people ----------
  // Puts a ship of an organisation (or 'raider' / 'fauna') dx, dy from the captain.
  function near(org, role, dx, dy = 0) {
    const e = spawnNPC(MAJOR.includes(org) ? civOf(org).id : org, role, { x: P.x + dx, y: P.y + dy });
    e.x = P.x + dx; e.y = P.y + dy; return e;
  }

  // ---------- luck ----------
  // Loads the game's dice while act() runs, the way a story says "and the worst happens":
  // o.f is what every R.f() roll comes up as, and o.chance(p) answers R.chance(p) (answering
  // nothing leaves that roll to the real dice). Returns the odds R.chance was asked about.
  function dice(o, act) {
    const f = R.f, chance = R.chance, asked = [];
    if (o.f != null) R.f = () => o.f;
    if (o.chance) R.chance = p => { asked.push(p); const a = o.chance(p); return a == null ? chance(p) : a; };
    try { act(); } finally { R.f = f; R.chance = chance; }
    return asked;
  }

  // ---------- reading the game ----------
  const lastMsg = () => F.msgs.length ? F.msgs[F.msgs.length - 1].text : '';
  const msgs = () => F.msgs.map(m => m.text);
  const panelText = () => $('panel').textContent.replace(/\s+/g, ' ').trim();
  const tabs = () => [...$('panel').querySelectorAll('.tabs button')].map(b => b.dataset.v);
  // The notes a port shows above its tabs, and the lines of an expedition's report.
  const notes = () => [...$('panel').querySelectorAll('.notes p')].map(p => p.textContent);
  const report = () => [...$('panel').querySelectorAll('#expo p')].map(p => p.textContent);
  // Flags rendering slips like "undefined", "NaN" or "[object Object]" in visible HTML.
  function badText(html) {
    const text = html.replace(/<[^>]*>/g, ' ');
    const m = text.match(/\bundefined\b|\bNaN\b|\[object Object\]|\bnull\b|Infinity/);
    return m ? text.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\s+/g, ' ') : null;
  }
  // The overview of a docked port (or of one drawn into root), as plain data: its headings, the count of peoples,
  // each people's entry, the rows beside it, and the lines of its Peoples row.
  function overview(root) {
    const ov = (root || $('panel')).querySelector('.ov'), t = e => e.textContent.replace(/\s+/g, ' ').trim();
    if (!ov) throw new Error('there is no overview on screen');
    const rows = {}, lines = {};
    for (const dt of ov.querySelectorAll('dt')) { rows[t(dt)] = t(dt.nextElementSibling); lines[t(dt)] = [...dt.nextElementSibling.querySelectorAll('.pp, .qt')].map(t); }
    return { headings: [...ov.querySelectorAll('h3')].map(t), count: ov.querySelector('.count') ? t(ov.querySelector('.count')) : null,
      entries: [...ov.querySelectorAll('.res')].map(e => ({ head: t(e.querySelector('h4')), text: t(e.querySelector('p')) })), rows, lines, text: t(ov) };
  }
  // The lines of the gate map's "Peoples" section, as the side panel shows them.
  function sidePeoples() {
    const h = [...$('side').querySelectorAll('h3')].find(e => e.textContent === 'Peoples');
    return h ? [...h.nextElementSibling.querySelectorAll('.pp')].map(e => e.textContent.replace(/\s+/g, ' ').trim()) : [];
  }
  // Slips on whatever is showing: the panel and the map's side bar.
  function slips() {
    const out = [];
    for (const id of ['panel', 'side']) { const el = $(id); if (el.classList.contains('hide')) continue; const b = badText(el.innerHTML); if (b) out.push(`${id}: "${b}"`); }
    return out;
  }
  // A summary of where things stand, for checks and for failure messages.
  function state() {
    return {
      mode: G && G.mode, open: UI.open, sys: G && G.sys, day: G && G.day, dead: !!F.dead, transit: !!F.transit,
      loc: PORT.loc && PORT.loc.id, credits: G && G.p.credits, cargo: G && Object.assign({}, G.p.cargo), hull: G && G.p.hull,
      wards: G && G.p.wards, armor: P && P.armor, maxArmor: P && P.st && P.st.maxArmor, last: lastMsg()
    };
  }

  return { mem, frames, framesUntil, days, press, keyDown, keyUp, hold, wheel, button, click, tryClick, type, readPapers, newGameToPapers, newCareer, designGalaxy, here, aboard, unsurveyed, undock, visit, hover, parkBeside, reaches, dockAt, cylinder, neighbourCap, around, lineUpFor, crossing, jumpTo, routeTo, breakNews, near, dice, lastMsg, msgs, panelText, tabs, notes, report, overview, sidePeoples, badText, slips, state };
})();
