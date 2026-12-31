'use strict';
// Story helpers for the Encyclopedia Galactica. This file runs inside the game page, loaded after
// story.js, and adds STORY.enc: what a person does at the encyclopedia (opens it, types in the box,
// follows a link, steps Back) and what she reads off the page.
STORY.enc = (function () {
  const panel = () => document.getElementById('panel');
  const showing = () => encShowing();
  // The page the trail is on: 'index', 'list:<kind>', or an entry's ref.
  const page = () => ENC.here();
  const text = () => panel().textContent.replace(/\s+/g, ' ').trim();
  const box = () => panel().querySelector('#encbox');
  // Opens the encyclopedia the way a captain does: I, and in flight the console's Encyclopedia tab.
  function open() {
    if (showing()) return;
    if (UI.open !== 'ship') STORY.press('KeyI'); // with the console already open, I would close it
    if (UI.open === 'ship') STORY.click('stab', 'enc');
    if (!showing()) throw new Error(`I did not open the encyclopedia (${UI.open || G.mode})`);
  }
  // Types in the box, which she chooses first.
  function type(value) { open(); const b = box(); b.focus(); STORY.type(b, value); return listed(); }
  // The rows the box lists: { ref, label }.
  const listed = () => [...panel().querySelectorAll('#encfound [data-a="enc"]')].map(b => ({ ref: b.dataset.v, label: b.textContent }));
  // Chooses an entry from the box's list: the row whose label is the name, or begins with it.
  function choose(name, rows = listed()) {
    const row = rows.find(r => r.label === name) || rows.find(r => r.label.startsWith(name));
    if (!row) throw new Error(`the box does not list "${name}": ${JSON.stringify(rows.map(r => r.label))}`);
    STORY.click('enc', row.ref); return row.ref;
  }
  // Looks a name up as a captain does: opens the encyclopedia, types it in the box, and chooses it.
  function lookUp(name) { const rows = type(name); return choose(name, rows); }
  // The terms and buttons on the page that open an entry, with the words on them.
  const terms = () => [...panel().querySelectorAll('[data-a="enc"]')].map(e => ({ el: e, ref: e.dataset.v, text: e.textContent.trim(), link: e.classList.contains('lnk') }));
  // Presses the link (or button) whose words are these.
  function follow(words) {
    const hits = terms().filter(t => t.text === words), t = hits.find(h => h.link) || hits[0];
    if (!t) throw new Error(`there is no link on "${words}" on the page: ${JSON.stringify(terms().map(x => x.text))}`);
    t.el.click(); return t.ref;
  }
  // The entry now open, read off the page: its title, gist, kind line, and each field's label and words.
  function entry() {
    const a = panel().querySelector('.enc-entry'); if (!a) return null;
    return { title: a.querySelector('h3').textContent, kind: a.querySelector('.enc-kind').textContent, gist: a.querySelector('.enc-gist').textContent,
      fields: [...a.querySelectorAll('dt')].map(dt => ({ label: dt.textContent, text: dt.nextElementSibling.textContent, links: [...dt.nextElementSibling.querySelectorAll('.lnk')].map(l => l.dataset.v) })),
      see: [...a.querySelectorAll('.enc-see [data-a="enc"]')].map(b => b.dataset.v), text: a.textContent.replace(/\s+/g, ' ') };
  }
  // A link somewhere in the game to an entry she cannot reach by the index: opens the page if need be, and follows it.
  function goTo(ref) { open(); ACT.enc(ref); }
  // Follows a link a panel draws to a people: the cantina's advice line about them is put where the panel reads it, the
  // cantina is opened, and the link on their name is pressed. Where no cantina is open to her, the page's own link is used.
  function followLinkTo(k) {
    if (showing()) STORY.click('encclose');
    if (G.mode !== 'dock' || !PORT.loc) return goTo(`species:${k}`);
    PORT.rumors = [{ k: 'tip', sp: k, t: `A word of advice about the ${SP[k].name}: mind your manners.` }];
    UI.render(); STORY.click('tab', 'cantina');
    const l = linksTo(`species:${k}`).find(x => x.textContent === SP[k].name);
    if (!l) throw new Error(`the cantina draws no link to the ${SP[k].name}`);
    l.click(); return `species:${k}`;
  }
  // Meets a people as the game does: by entering a system where they live (first contact is logged there).
  function meet(k) {
    const id = [...bfs(G.sys, 12, 800).keys()].find(i => SYS(i).peoples.some(p => p.sp === k));
    if (id != null) contactPeoples(SYS(id)); else G.codex[k] = 1;
  }
  // The name the box finds for what a step says: "the Kesh", "the capital's system", "that people".
  function nameOf(what) {
    return what === 'the capital\'s system' ? sysName(stub(U.homeCiv.cap)) : what === 'her people' ? SP[G.p.sp].name : what === 'that people' ? SP[STORY.mem.metPeople].name : what.replace(/^the /, '');
  }
  // Moves the gamepad's outline to a button on the page, and presses A on the pad.
  function outlineTo(words, under) {
    const root = under ? [...panel().querySelectorAll('h4')].find(h => h.textContent === under).parentElement : panel();
    const b = [...root.querySelectorAll('button')].find(x => x.textContent.trim() === words && !x.disabled);
    if (!b) throw new Error(`there is no button "${words}" for the outline to move to`);
    padSet(b);
  }
  // ---------- links on the other screens ----------
  const ref = ENC.ref, dest = js => js.flatMap(j => j.to ? [ref.settlement(j.to), ref.system(locById(j.to).sys)] : j.sys != null ? [ref.system(j.sys)] : []);
  // What each docked tab, and each page of the console, must link: the story's tables, in code.
  const TABS = {
    overview: l => [ref.settlement(l.id), ref.system(l.sys), ref.org(l.owner), ...(l.pops || SYS(l.sys).peoples).slice(0, 4).map(p => ref.species(p.sp)), ref.econ(l.econ), ref.kind(l.stype)],
    market: l => goodsAt(l).map(ref.good), cantina: l => crewCands(l).flatMap(c => [ref.species(c.sp), ref.role(c.role)]), jobs: l => dest(boardJobs(l)),
    yard: l => [...hullsForSale(l), ...capitalsForSale(l)].filter(h => h.id !== G.p.hull).flatMap(h => [ref.hull(h.id), ref.builder(h.corp)]),
    outfit: () => [...Object.keys(WEAPONS).map(ref.weapon), ...Object.entries(FAC).filter(([, f]) => !f.cap || HULL[G.p.hull].cap).map(([k]) => ref.facility(k))],
    services: l => ['hightech', 'research'].includes(l.econ) ? [ref.ward()] : []
  };
  const PAGES = {
    ship: () => [ref.hull(G.p.hull), ref.builder(HULL[G.p.hull].corp), ...G.p.weapons.map(ref.weapon), ...G.p.mods.map(ref.facility)],
    cargo: () => Object.keys(G.p.cargo).map(ref.good), crew: () => G.p.crew.flatMap(c => [ref.species(c.sp), ref.role(c.role)]), jobs: () => dest(G.jobs),
    news: () => G.events.filter(e => G.known[e.id] != null).sort((a, b) => b.t - a.t).slice(0, 30).map(e => ref.system(e.sys)),
    log: () => G.log.flatMap(l => ENC.link(l.text).filter(p => typeof p !== 'string').map(p => p.ref))
  };
  const linksTo = (r, root = '#panel') => [...document.querySelectorAll(`${root} .lnk`)].filter(x => x.dataset.v === r);
  // What is wrong with the page's links to these refs: one that is missing, one worded unlike its entry, one that does not open it.
  function checkLinks(refs, reopen, root) {
    const bad = [];
    for (const r of new Set(refs)) {
      const els = linksTo(r, root), e = ENC.get(r);
      if (!els.length) { bad.push(`no link to ${r}`); continue; }
      // a people before a noun is named by its adjective: "Human · Engineer" links to the entry "Humans"
      const reads = x => !!e && (x.textContent === e.title || (r.startsWith('species:') && x.textContent === peopleAdj(r.slice(8))));
      if (!e || !els.some(reads)) { bad.push(`${r}: the link reads "${els[0].textContent}", the entry "${e && e.title}"`); continue; }
      els.find(reads).click();
      if (ENC.here() !== r || !entry()) bad.push(`${r} did not open`);
      reopen();
    }
    return bad;
  }
  // Where a port has quarters for several peoples, each line of its Interior row names its people as a link: the check docks at such a port.
  function checkInterior(reopen) {
    const l = PORT.loc;
    if (quartersOf(l).length < 2) return [`the port ${l.sname || l.id} has ${quartersOf(l).length} interior, not several`];
    const qs = quartersOf(l), shown = [...document.querySelectorAll('#panel .qt')].filter(q => q.querySelector('.lnk'));
    const bad = checkLinks(qs.map(q => ref.species(q.sp)), reopen, '#panel .qt');
    if (shown.length !== qs.length) bad.push(`${shown.length} of ${qs.length} Interior lines name their people as a link`);
    return bad;
  }
  // The links of a docked tab (kind 'tab') or a console page (kind 'page'), and what is wrong with them.
  function checkScreen(kind, name) {
    const reopen = () => { if (kind === 'tab') { ENC.close(); UI.render(); STORY.click('tab', name); } else { ENC.close(); if (UI.open !== 'ship') STORY.press('KeyI'); STORY.click('stab', name); } };
    reopen();
    const want = (kind === 'tab' ? TABS : PAGES)[name](PORT.loc);
    const bad = checkLinks(want, reopen);
    if (kind === 'tab' && name === 'overview') bad.push(...checkInterior(reopen));
    return { n: want.length, bad };
  }
  // The pointer comes to rest on a term: the gist shows above it.
  function rest(el) { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return document.getElementById('gist'); }
  return { checkScreen, checkLinks, linksTo, rest, showing, page, text, box, open, type, listed, choose, lookUp, terms, follow, entry, goTo, followLinkTo, meet, nameOf, outlineTo };
})();
