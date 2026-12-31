'use strict';
// GUI: opening the gate map, and putting it away. In flight it takes the screen (G.mode is 'map').
// At a berth it is a look and not a departure: G.mode stays 'dock', and UI.mapFrom remembers what she
// left, the tab or the entry with its trail (put aside in ENC) and how far each was scrolled and where the gamepad's outline stood, so that
// closing the map puts her there again. No day passes, the ship does not move, and nothing is saved.
const $side = document.getElementById('side');
UI.mapFrom = null;
// What the board at her berth offers, by the system each offer is bound for, worked out once as the map
// opens (the board is slow to read, and the map is drawn every frame). Empty in flight and on a tether.
function mapOffers() {
  const all = PORT.offers(), by = new Map();
  for (const j of all) { const sid = jobSystem(j); if (sid != null && !by.has(sid)) by.set(sid, PORT.offersFor(sid, all)); }
  return by;
}
// What the map marks: the systems her contracts are bound for (solid diamonds) and the board's offers (dotted).
UI.mapMarks = () => ({ solid: [...new Set(G.jobs.map(jobSystem))].filter(s => s != null), dotted: [...MAP.offers.keys()], stops: G.stops.slice() });
// Opens the map with sid picked (her own system by default), or picks sid if it is open. Nowhere it may not.
UI.mapOpen = function (sid = G.sys) {
  if (!PORT.mayMap()) return;
  const named = arguments.length > 0; // a button that names a system shows it in the gate network, where systems are drawn and picked
  if (!mapOn()) {
    MAP.sides = new Map(); // the sides the names stood on are forgotten when the map is opened afresh
    if (G.mode === 'dock') {
      const b = $panel.querySelector('.body');
      UI.mapFrom = { open: UI.open, encFrom: UI.encFrom, encScroll: UI.encScroll, scroll: b ? b.scrollTop : 0, pad: { panel: PAD.panel, at: PAD.focusAt } };
      ENC.setAside();
    } else G.mode = 'map';
  }
  UI.close(); // her screen is put away while she looks; an entry read over the map is closed
  if (named) { MAP.u = 1; MAP.goal = null; }
  MAP.sel = sid; MAP.cache = null; MAP.offers = mapOffers();
  UI.mapSide(); $side.classList.remove('hide');
};
// Closes it: in flight she is flying; at a berth she is back on the tab or the entry she left, scrolled where it was.
UI.mapClose = function () {
  UI.hideGist(); $side.classList.add('hide');
  const f = UI.mapFrom; UI.mapFrom = null;
  if (!f) { G.mode = 'fly'; return; }
  if (UI.open) UI.close();
  PAD.panel = f.pad.panel; PAD.focusAt = f.pad.at; PAD.focus = null; // the gamepad's outline comes back to the place she left it
  ENC.takeUp(); UI.encFrom = f.encFrom; UI.encScroll = f.encScroll;
  if (f.open === 'enc') UI.encDraw(); else if (f.open === 'papers') UI.papers(UI.papersOf); else UI.render();
  const b = $panel.querySelector('.body'); if (b) b.scrollTop = f.scroll;
};
// Sets the hyperdrive target from the map. Over the dock the words msg() leaves in the port's notes are taken back
// out and shown in a toast, as the map has no notes and a look leaves the port's notes as they were.
UI.mapHyper = function (sid) {
  const n = PORT.notes.length; hyperTarget(sid);
  if (UI.mapFrom) for (const t of PORT.notes.splice(n)) UI.toast(t);
};
// A cheat code that puts her in open space at once leaves nothing to come back to.
listen('away', () => { if (UI.mapFrom) { UI.mapFrom = null; ENC.takeUp(); $side.classList.add('hide'); } });
