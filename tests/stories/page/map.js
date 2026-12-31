'use strict';
// Story helpers for the gate map. This file runs inside the game page, loaded after story.js, and adds
// STORY.map: what a person does at the map (opens it, picks a system, reads its side panel) and what she
// reads off it (what it marks, its legend). Systems are named as the stories name them: "Akux", "Vecotal".
STORY.map = (function () {
  const $ = id => document.getElementById(id);
  // The id of the system with this name, within ten jumps of her own.
  function sys(name) {
    const id = [...bfs(G.sys, 10, 900).keys()].find(i => sysName(stub(i)) === name);
    if (id == null) throw new Error(`no system called ${name} within ten jumps`);
    return id;
  }
  // The name of a system, as the map writes it.
  const name = id => sysName(stub(id));
  // Presses M, and says what came of it.
  function open() { STORY.press('KeyM'); if (!mapOn()) throw new Error(`the map did not open (${UI.open || G.mode})`); STORY.frames(1); }
  // Picks a system by name, as a click on it does: it is the one the side panel is about.
  function pick(n) { if (!mapOn()) open(); MAP.sel = sys(n); UI.mapSide(); STORY.frames(1); return MAP.sel; }
  // The text of the side panel's sections: { heading: [the paragraphs under it] }, and the paragraphs before any heading.
  function sections() {
    const out = {}; let cur = '';
    for (const e of $('side').children) {
      if (e.tagName === 'H3') { cur = e.textContent.trim(); out[cur] = out[cur] || []; } else if (cur) out[cur].push(e.textContent.replace(/\s+/g, ' ').trim());
    }
    return out;
  }
  // The side panel's paragraph that follows a heading, as the elements, for the links in them.
  const under = heading => { const h = [...$('side').querySelectorAll('h3')].find(x => x.textContent.trim() === heading); const out = []; for (let e = h && h.nextElementSibling; e && e.tagName !== 'H3'; e = e.nextElementSibling) out.push(e); return out; };
  // What the map marks, read off one drawn frame: the systems with a solid diamond (a contract she holds, 10 px) and a
  // dotted one (an offer on the board, 14 px), by name. The diamonds are caught as the map draws them.
  function marks() {
    const draw = poly, seen = []; poly = (...a) => { seen.push(a); return draw(...a); };
    try { STORY.frames(1); } finally { poly = draw; }
    const at = (x, y) => (MAP.proj.find(p => p.x === x && p.y === y) || {}).id;
    const by = r => [...new Set(seen.filter(a => a[4] === r).map(a => at(a[1], a[2])).filter(i => i != null))].map(name).sort();
    return { solid: by(10), dotted: by(14) };
  }
  // The legend the map draws under its heading, caught on one frame: the lines after the first. A real page measures a letter
  // of the help at about 0.39 of its size, and jsdom measures every word as 50 px, so a line is given its short form where
  // the longer one would not fit, as it is in a browser.
  function legend() {
    const was = mapTextW; mapTextW = (font, text) => text.length * 0.39 * (+(/(\d+(?:\.\d+)?)px/.exec(font) || [0, 11])[1]); MAP_TW.clear(); MAP.clear = null;
    try { STORY.frames(1); } finally { mapTextW = was; MAP_TW.clear(); MAP.clear = null; }
    return MAP.help.length ? MAP.help.slice(1) : null;
  }
  // The button of the side panel or the panel with these words, or null.
  const button = text => [...document.querySelectorAll('#panel button, #side button')].find(b => b.textContent.trim() === text) || null;
  // What the docked screen shows: its tab, and how far the tab's body is scrolled.
  const dockLook = () => { const b = document.querySelector('#panel .body'); return { open: UI.open, tab: UI.tab, scroll: b ? b.scrollTop : null }; };
  // The row of "Your route" for a stop, by the system's name.
  const stopRow = n => [...document.querySelectorAll('#side ol.route > li')].find(li => li.querySelector('.lnk').textContent.trim() === n);
  return { stopRow, sys, name, open, pick, sections, under, marks, legend, button, dockLook };
})();
